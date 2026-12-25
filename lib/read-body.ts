/**
 * Reads a request body as text with a hard size cap, so that a large (or endless)
 * upload is refused after `maxBytes`, not parsed whole. `Request.json()` reads
 * everything the client sends; for a chat question of 500 characters that is an
 * open door for memory and CPU.
 *
 * Plain Web API (no Next types), so the checks can run it.
 */
export type BodyRead = { ok: true; text: string } | { ok: false; reason: 'too_large' | 'unreadable' };

export async function readLimitedText(req: Request, maxBytes: number): Promise<BodyRead> {
  // An honest client says how big its body is: refuse at once, without reading a byte.
  const declared = Number(req.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, reason: 'too_large' };

  const body = req.body;
  if (!body) return { ok: true, text: '' };
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        // A body with no (or a false) Content-Length: stop reading, the rest is never looked at.
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: 'too_large' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  const all = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return { ok: true, text: new TextDecoder('utf-8').decode(all) };
}
