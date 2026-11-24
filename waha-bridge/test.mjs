import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { createBridge } from './server.mjs'

const calls = []
let resendStatus = 200
const fakeFetch = async (url, init) => {
  calls.push({ url, init })
  return { ok: url.includes('resend') ? resendStatus === 200 : true, status: url.includes('resend') ? resendStatus : 200 }
}
const cfg = {
  wahaUrl: 'http://waha', wahaKey: 'K', session: 'default', hookSecret: 'hs', bridgeToken: 'bt',
  resendKey: 'rk', resendFrom: 'a@b.c', notifyTo: 'x@y.z', fetch: fakeFetch,
}
const server = createBridge(cfg).listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const base = `http://127.0.0.1:${server.address().port}`

const sign = (raw) => crypto.createHmac('sha512', 'hs').update(raw).digest('hex')
const hook = (obj, sig) => {
  const raw = JSON.stringify(obj)
  return fetch(base + '/webhook', { method: 'POST', headers: { 'x-webhook-hmac': sig ?? sign(raw) }, body: raw })
}
const msg = (id, extra = {}) => ({ event: 'message', payload: { id, from: '60123456789@c.us', body: 'hi <b>', fromMe: false, _data: { notifyName: 'Ann' }, ...extra } })

// bad / missing signature
assert.equal((await hook(msg('1'), 'deadbeef')).status, 401)
assert.equal((await fetch(base + '/webhook', { method: 'POST', body: '{}' })).status, 401)
assert.equal(calls.length, 0)

// good message -> email, html-escaped
assert.equal((await hook(msg('1'))).status, 200)
assert.equal(calls.length, 1)
assert.ok(JSON.parse(calls[0].init.body).html.includes('hi &lt;b&gt;'))

// duplicate ignored
assert.deepEqual(await (await hook(msg('1'))).json(), { duplicate: true })
assert.equal(calls.length, 1)

// own messages, groups ignored
assert.deepEqual(await (await hook(msg('2', { fromMe: true }))).json(), { ignored: true })
assert.deepEqual(await (await hook(msg('3', { from: '1@g.us' }))).json(), { ignored: true })
assert.equal(calls.length, 1)

// sink failure -> 502, and retry is accepted
resendStatus = 500
assert.equal((await hook(msg('4'))).status, 502)
resendStatus = 200
assert.equal((await hook(msg('4'))).status, 200)

// /send auth + validation + forwarding
const post = (body, token = 'bt') => fetch(base + '/send', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
assert.equal((await post({ to: '60123', text: 'x' }, 'wrong')).status, 401)
assert.equal((await post({ to: '12', text: 'x' })).status, 400)
assert.equal((await post({ to: '60123456789', text: '' })).status, 400)
const before = calls.length
assert.equal((await post({ to: '+60 12-345 6789', text: 'hello' })).status, 200)
const c = calls[before]
assert.equal(c.url, 'http://waha/api/sendText')
assert.equal(c.init.headers['X-Api-Key'], 'K')
assert.deepEqual(JSON.parse(c.init.body), { session: 'default', chatId: '60123456789@c.us', text: 'hello' })

assert.equal((await fetch(base + '/healthz')).status, 200)
server.close()
console.log('all tests passed')
