import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { unlink } from 'node:fs/promises'
import { ProfileStore, ROOT, atomic, optional } from './lib/store.js'
import { startService, urlFor, fingerprint } from './lib/server.js'

const file = join(ROOT, 'private','service.json')
const output = 'Saved PNG files in exports/.'
const action = process.argv[2] || 'start'
async function current() {
  const item = await optional(file)
  if (!item || !Number.isInteger(item.port) || item.port < 1 || item.port > 65535 ||
    !/^[a-f0-9]{64}$/.test(item.key)) return null
  const origin = urlFor(item.port)
  try {
    const result = await fetch(origin + '/health', { redirect: 'error', signal: AbortSignal.timeout(1300) })
    if (result.ok && (await result.json()).id === fingerprint(item.key)) return { ...item, origin }
  } catch {}
  return null
}

async function control(s, op) {
  const res = await fetch(s.origin + '/local/' + op, {
    method: 'POST', headers: { 'X-Local-Control': s.key }, redirect: 'error', signal: AbortSignal.timeout(80000)
  })
  if (!res.ok) throw new Error('control')
  return res.json()
}

async function serve() {
  // A local named pipe prevents two nearly simultaneous double-clicks starting duplicate listeners.
  const mutex = createServer(socket => socket.destroy())
  const slug = 'card-editor-' + fingerprint(ROOT.toLowerCase()).slice(0,24)
  const name = process.platform === 'win32' ? '\\\\.\\pipe\\' + slug : join(tmpdir(), slug + '.sock')
  const locked = await new Promise((resolve,reject) => {
    mutex.once('error', e => e.code === 'EADDRINUSE' ? resolve(false) : reject(e))
    mutex.listen(name, () => resolve(true))
  })
  if (!locked) return
  try {
    const store = await new ProfileStore().init()
    const { server, port, key } = await startService(store)
    server.on('close', async () => {
      try { if ((await optional(file))?.key === key) await unlink(file) } finally { mutex.close() }
    })
    try { await atomic(file, JSON.stringify({port, key})) }
    catch (error) { server.close(); throw error }
    for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => server.close())
  } catch (e) { mutex.close(); throw e }
}

async function start() {
  let s = await current()
  if (!s) {
    const child = spawn(process.execPath, [join(ROOT,'cli.js'),'serve'], {
      cwd:ROOT, windowsHide:true, detached:true, stdio:'ignore', shell:false
    })
    child.unref()
    for (let i = 0; i < 80 && !s; ++i) {
      await wait(150)
      s = await current()
    }
  }
  if (!s) throw new Error('start')
  console.log('Codex Profile Card Editor   ' + s.origin + '/')
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const system = join(process.env.SystemRoot,'System32')
    const open = spawn(join(system,'rundll32.exe'), [join(system,'url.dll') + ',FileProtocolHandler', s.origin + '/'],
      { detached:true, windowsHide:true, shell:false, stdio:'ignore' })
    open.unref()
  }
}

async function main() {
  if (action === 'serve') return serve()
  if (action === 'start') return start()
  const s = await current()
  if (action === 'stop') {
    if (s) {
      await control(s, 'stop')
      for (let i=0; i<50 && (await optional(file))?.key === s.key; i++) await wait(80)
      if (await current()) throw new Error('stop')
    }
    console.log('The local editor has stopped.')
    return
  }
  if (action !== 'export') throw new Error('action')
  const result = s ? await control(s, 'export') : await (await new ProfileStore().init()).refreshExport()
  if (!result.ok) {
    console.error(result.message)
    if (result.cached) console.error('Exported the last saved account snapshot marked out of date.')
    process.exitCode = 1
  }
  if (result.ok || result.cached) console.log(output)
}
main().catch(() => {
  process.exitCode = 1
  console.error('Could not complete the operation. Check Node.js, npm ci, file permissions and the local service.')
})
