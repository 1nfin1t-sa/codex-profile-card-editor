import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { check, InputError } from './model.js'
import { MAX_IMAGE } from './images.js'

export const HOST = '127.0.0.1'
export const PORT = 48760
export const urlFor = port => 'http://' + HOST + ':' + port
export const fingerprint = key => createHash('sha256').update(key).digest('hex')

const files = new Map([
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/app.js', ['app.js','text/javascript; charset=utf-8']],
  ['/style.css', ['style.css','text/css; charset=utf-8']]
])
const policy = [
  "default-src 'none'", "style-src 'self'", "script-src 'self'", "img-src 'self' blob:",
  "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'", "object-src 'none'"
].join('; ')

async function body(req, limit) {
  check(Number(req.headers['content-length'] ?? 0) <= limit, 'The file is too large.')
  const chunks = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    check(length <= limit,'The file is too large.')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
async function jsonBody(req) {
  check(req.headers['content-type']?.split(';')[0] === 'application/json', 'This request requires JSON.')
  const data = await body(req, 1024 * 1024)
  try { return JSON.parse(data.toString('utf8').replace(/^\uFEFF/, '')) }
  catch { throw new InputError('Invalid JSON syntax.') }
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    function onError(e) { server.removeListener('listening', onReady); reject(e) }
    function onReady() { server.removeListener('error', onError); resolve() }
    server.once('error', onError)
    server.once('listening', onReady)
    server.listen({ host: HOST, port, exclusive: true })
  })
}

export async function startService(store, preferredPort = PORT) {
  const key = randomBytes(32).toString('hex')
  const id = fingerprint(key)
  let port, origin
  // The browser and the one-click exporter use the same serialized snapshot.
  let pending = Promise.resolve()
  const serialize = operation => {
    const result = pending.then(operation)
    pending = result.catch(() => {})
    return result
  }
  const server = createServer({ requestTimeout: 18000, headersTimeout: 10000, maxHeaderSize: 8192 }, async (req, res) => {
    const { method, url, headers: h } = req
    function send(status, payload, type = 'application/json; charset=utf-8') {
      res.writeHead(status, {
        'Content-Type':type, 'Content-Language':'en', 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer',
        'Content-Security-Policy':policy, 'X-Content-Type-Options':'nosniff',
        'Cross-Origin-Resource-Policy':'same-origin', 'X-Frame-Options':'DENY',
        'Permissions-Policy':'camera=(), microphone=(), geolocation=()'
      })
      res.end(Buffer.isBuffer(payload) ? payload : JSON.stringify(payload))
    }
    const deny = () => send(403, {error:'Only requests from this local editor are allowed.'})
    const missing = () => send(404, {error:'Item not found.'})
    try {
      const site = h['sec-fetch-site']
      if (req.socket.remoteAddress !== HOST || h.host !== HOST + ':' + port ||
          (h.origin !== undefined && h.origin !== origin) ||
          (site && site !== 'same-origin' && site !== 'none' && !(method === 'GET' && url === '/' && h['sec-fetch-mode'] === 'navigate'))) return deny()
      if (method === 'GET' && files.has(url)) {
        const [file, type] = files.get(url)
        return send(200, await readFile(new URL('../public/' + file, import.meta.url)), type)
      }
      if (method === 'GET' && url === '/health') return send(200, { id })
      if (method === 'POST' && url.startsWith('/local/')) {
        if (h.origin || h['x-local-control'] !== key) return deny()
        if (url === '/local/stop') {
          await pending
          send(200, { ok:true })
          server.close()
          return
        }
        if (url === '/local/export') return send(200, await serialize(() => store.refreshExport()))
        return missing()
      }
      if (!url.startsWith('/api/')) return missing()
      if (h['x-profile-local'] !== '1' || (method === 'GET' && site !== 'same-origin' && h.origin !== origin) || (method === 'POST' && h.origin !== origin)) return deny()
      if (method === 'GET') {
        return await serialize(async () => {
          if (url === '/api/state') return send(200,store.state())
          if (url === '/api/preview') return send(200,await store.render(),'image/png')
          if (url === '/api/avatar' || url === '/api/companion') {
            const img = store.images[url.slice(5)]
            return img ? send(200,img,'image/png') : missing()
          }
          return missing()
        })
      }
      if (method !== 'POST') return deny()
      const image = url === '/api/avatar' || url === '/api/companion'
      const input = image ? await body(req, MAX_IMAGE) : await jsonBody(req)
      return await serialize(async () => {
        if (h['x-editor-revision'] !== store.revision) {
          return send(409, {error:'Another session changed the card. Reload the editor before saving.'})
        }
        switch (url) {
          case '/api/refresh':
            if (await store.capture() || store.account) await store.settings(store.prefs, 'account')
            break
          case '/api/settings': await store.settings(input); break
          case '/api/refresh-export': await store.refreshExport(); break
          case '/api/defaults': await store.reset(); break
          case '/api/mode': await store.settings(store.prefs, input?.mode); break
          case '/api/import': await store.import(input); break
          case '/api/avatar':
          case '/api/companion':
            check(input.length || h['x-remove-image'] === '1', 'The image file is empty.')
            await store.setImage(url.slice(5),input.length ? input : null)
            break
          case '/api/export': {
            check(input?.revision === store.revision && store.snapshot,
              'The preview changed. Reload the page and check the preview before downloading.')
            const out = await store.export()
            res.setHeader('Content-Disposition','attachment; filename="' + out.file + '"')
            return send(200,out.png,'image/png')
          }
          default: return missing()
        }
        return send(200,store.state())
      })
    } catch (e) {
      if (res.headersSent || res.destroyed) return
      if (e instanceof InputError) return send(400,{ error:e.message })
      send(500,{ error:'The local operation failed. Check your disk space and file permissions.' })
    }
  })
  // Windows may allocate low, browser-blocked ports for listen(0).
  // Always try a bounded high range on the same interface after a collision.
  const candidates = new Set([preferredPort, ...Array.from({length:64},(_,i)=>PORT+1+i)])
  for (const candidate of candidates) {
    if (candidate === undefined) continue
    try { await listen(server,candidate); break }
    catch (e) {
      if (!['EADDRINUSE','EACCES'].includes(e.code)) throw e
    }
  }
  if (!server.listening) throw new Error('No free local port')
  port = server.address().port
  origin = urlFor(port)
  return { server, origin, port, key }
}
