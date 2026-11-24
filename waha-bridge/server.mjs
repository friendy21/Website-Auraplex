// WAHA bridge: no dependencies, Node 22+.
//
//   POST /webhook   WAHA -> bridge. Verifies the HMAC, drops duplicates, then
//                   hands the message to the sink (email via Resend).
//   POST /send      caller -> bridge -> WAHA. Bearer BRIDGE_TOKEN required.
//                   body: { "to": "60123456789", "text": "hello" }
//   GET  /healthz   liveness.
//
// Config (env):
//   PORT, WAHA_URL, WAHA_API_KEY, WAHA_SESSION, WAHA_HOOK_SECRET,
//   BRIDGE_TOKEN, RESEND_API_KEY, RESEND_FROM, NOTIFY_TO

import http from 'node:http'
import crypto from 'node:crypto'

const env = (k, d) => process.env[k] ?? d
const need = (k) => {
  const v = process.env[k]
  if (!v) throw new Error(`missing env ${k}`)
  return v
}

export function createBridge(cfg) {
  const seen = new Map() // message id -> expiry, de-dupes WAHA webhook retries
  const remember = (id) => {
    const now = Date.now()
    for (const [k, exp] of seen) if (exp < now) seen.delete(k)
    if (seen.has(id)) return false
    seen.set(id, now + 10 * 60_000)
    return true
  }

  const safeEq = (a, b) => {
    const x = Buffer.from(a)
    const y = Buffer.from(b)
    return x.length === y.length && crypto.timingSafeEqual(x, y)
  }

  const verifyHmac = (raw, header) => {
    if (!header) return false
    const expected = crypto.createHmac('sha512', cfg.hookSecret).update(raw).digest('hex')
    return safeEq(expected, header)
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

  // Sink: replace this function to deliver somewhere else (e.g. a Huly issue).
  async function sink(msg) {
    const subject = `WhatsApp from ${msg.name || msg.phone}`
    const res = await cfg.fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: cfg.resendFrom,
        to: cfg.notifyTo.split(',').map((s) => s.trim()),
        subject,
        html: `<p><b>${esc(msg.name || '')}</b> (+${esc(msg.phone)})</p><p>${esc(msg.text || '(no text)')}</p>${
          msg.hasMedia ? '<p><i>Message has an attachment; open it in WhatsApp.</i></p>' : ''
        }`,
      }),
    })
    if (!res.ok) throw new Error(`resend ${res.status}`)
  }

  function parse(body) {
    if (body?.event !== 'message') return null
    const p = body.payload
    if (!p || p.fromMe) return null
    if (typeof p.from !== 'string' || !p.from.endsWith('@c.us')) return null // skip groups, status, channels
    return {
      id: p.id,
      phone: p.from.replace('@c.us', ''),
      name: p._data?.notifyName || p._data?.pushName || '',
      text: p.body || '',
      hasMedia: !!p.hasMedia,
    }
  }

  const readBody = (req, limit = 1_000_000) =>
    new Promise((resolve, reject) => {
      const chunks = []
      let size = 0
      req.on('data', (c) => {
        size += c.length
        if (size > limit) {
          reject(Object.assign(new Error('too large'), { status: 413 }))
          req.destroy()
        } else chunks.push(c)
      })
      req.on('end', () => resolve(Buffer.concat(chunks)))
      req.on('error', reject)
    })

  const send = (res, status, obj) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(obj))
  }

  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'GET' && req.url === '/healthz') return send(res, 200, { ok: true })

      if (req.method === 'POST' && req.url === '/webhook') {
        const raw = await readBody(req)
        if (!verifyHmac(raw, req.headers['x-webhook-hmac'])) return send(res, 401, { error: 'bad signature' })
        let body
        try {
          body = JSON.parse(raw.toString('utf8'))
        } catch {
          return send(res, 400, { error: 'bad json' })
        }
        const msg = parse(body)
        if (!msg) return send(res, 200, { ignored: true })
        if (msg.id && !remember(msg.id)) return send(res, 200, { duplicate: true })
        try {
          await sink(msg)
        } catch (e) {
          // forget the id so WAHA's retry gets another attempt
          seen.delete(msg.id)
          console.error('sink failed:', e.message)
          return send(res, 502, { error: 'sink failed' })
        }
        return send(res, 200, { ok: true })
      }

      if (req.method === 'POST' && req.url === '/send') {
        const auth = req.headers.authorization || ''
        if (!safeEq(auth, `Bearer ${cfg.bridgeToken}`)) return send(res, 401, { error: 'unauthorized' })
        let body
        try {
          body = JSON.parse((await readBody(req)).toString('utf8'))
        } catch {
          return send(res, 400, { error: 'bad json' })
        }
        const digits = String(body?.to ?? '').replace(/\D/g, '')
        const text = typeof body?.text === 'string' ? body.text.trim() : ''
        if (digits.length < 8 || digits.length > 15 || !text || text.length > 4096)
          return send(res, 400, { error: 'need "to" (phone digits) and "text" (<=4096 chars)' })
        const r = await cfg.fetch(`${cfg.wahaUrl}/api/sendText`, {
          method: 'POST',
          headers: { 'X-Api-Key': cfg.wahaKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ session: cfg.session, chatId: `${digits}@c.us`, text }),
        })
        if (!r.ok) {
          console.error('waha sendText failed:', r.status)
          return send(res, 502, { error: `waha ${r.status}` })
        }
        return send(res, 200, { ok: true })
      }

      send(res, 404, { error: 'not found' })
    } catch (e) {
      console.error(e)
      send(res, e.status || 500, { error: 'internal' })
    }
  })
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('server.mjs')) {
  const cfg = {
    wahaUrl: need('WAHA_URL').replace(/\/$/, ''),
    wahaKey: need('WAHA_API_KEY'),
    session: env('WAHA_SESSION', 'default'),
    hookSecret: need('WAHA_HOOK_SECRET'),
    bridgeToken: need('BRIDGE_TOKEN'),
    resendKey: need('RESEND_API_KEY'),
    resendFrom: need('RESEND_FROM'),
    notifyTo: need('NOTIFY_TO'),
    fetch,
  }
  const port = Number(env('PORT', '3900'))
  createBridge(cfg).listen(port, '127.0.0.1', () => console.log(`waha-bridge listening on 127.0.0.1:${port}`))
}
