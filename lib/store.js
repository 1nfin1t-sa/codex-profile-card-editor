import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { accountSnapshot, check, defaultPrefs, manualSnapshot, preferences, stats } from './model.js'
import { readOfficial } from './codex.js'
import { normalizeImage } from './images.js'

export const ROOT = fileURLToPath(new URL('../', import.meta.url))

export async function atomic(file, data) {
  await mkdir(dirname(file), { recursive: true, mode: 0o700 })
  const tmp = file + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(tmp, data, { flag: 'wx', mode: 0o600 })
    await rename(tmp, file)
  } catch (error) {
    await unlink(tmp).catch(() => {})
    throw error
  }
}

export async function optional(file, json = true) {
  try {
    const data = await readFile(file)
    return json ? JSON.parse(data.toString('utf8')) : data
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

const messages = {
  CODEX_NOT_FOUND: 'Install Codex on your PATH or set CODEX_BIN to its full executable path.',
  APP_SERVER_RPC_ERROR: 'Could not load account usage. Sign in to Codex with ChatGPT, check your connection and try again.',
  APP_SERVER_TIMEOUT: 'The account request timed out. Check your connection and try again.',
  APP_SERVER_EXITED: 'Codex closed unexpectedly. Check your Codex installation.',
  FAILED: 'Could not read the usage data. Check your local Codex installation and network connection.'
}

export class ProfileStore {
  constructor(root = ROOT, reader = readOfficial) {
    this.root = root
    this.reader = reader
    this.path = name => join(root, 'private', name)
  }
  async init() {
    this.account = await optional(this.path('account.json'))
    this.failure = await optional(this.path('read-error.json'))
    this.manual = await optional(this.path('manual.json'))
    const saved = await optional(this.path('settings.json'))
    this.prefs = saved ? preferences(saved) : defaultPrefs
    this.mode = saved?.mode === 'manual' && this.manual ? 'manual' : 'account'
    this.images = {}
    for (const key of ['avatar','companion']) {
      this.images[key] = await optional(this.path(key + '.png'), false)
    }
    this.revision = randomUUID()
    return this
  }
  async save(name, doc) {
    await atomic(this.path(name), JSON.stringify(doc, null, 2) + '\n')
    this.revision = randomUUID()
  }
  get snapshot() { return this[this.mode] }
  get stale() {
    return this.mode === 'account' && !!this.account &&
      (Boolean(this.failure) || Date.now() - Date.parse(this.account.capturedAt) > 86400000)
  }
  state() {
    return { prefs: this.prefs, mode: this.mode, accountReady: !!this.account, manualReady: !!this.manual,
      hasAvatar: !!this.images.avatar, hasCompanion: !!this.images.companion,
      revision: this.revision, doc: this.snapshot, stats: this.snapshot ? stats(this.snapshot) : [],
      stale: this.stale, error: this.failure ? messages[this.failure.code] : null }
  }
  async settings(prefs, mode = this.mode) {
    check(mode === 'account' || (mode === 'manual' && this.manual), 'No manual entries yet.')
    const safe = preferences(prefs)
    await this.save('settings.json', { ...safe, mode })
    this.prefs = safe
    this.mode = mode
  }
  async capture() {
    let snapshot
    try { snapshot = accountSnapshot(await this.reader()) }
    catch (error) {
      const code = Object.hasOwn(messages, error.code) ? error.code : 'FAILED'
      this.failure = { code, attemptedAt: new Date().toISOString() }
      await this.save('read-error.json', this.failure)
      return false
    }
    await this.save('account.json', snapshot)
    this.account = snapshot
    await this.save('read-error.json', null)
    this.failure = null
    return true
  }
  async import(input) {
    const manual = manualSnapshot(input)
    await this.save('manual.json', manual)
    this.manual = manual
    await this.settings(this.prefs, 'manual')
  }
  async setImage(key, bytes) {
    check(['avatar','companion'].includes(key))
    const content = bytes === null ? null : await normalizeImage(bytes)
    const file = this.path(key + '.png')
    if (content) await atomic(file, content)
    else if (this.images[key]) await unlink(file)
    this.images[key] = content
    this.revision = randomUUID()
  }
  async reset() {
    for (const name of ['settings.json','account.json','manual.json','read-error.json','avatar.png','companion.png']) {
      try { await unlink(this.path(name)) }
      catch (e) { if (e.code !== 'ENOENT') throw e }
    }
    await this.init()
  }
  async render(prefs = this.prefs) {
    const { renderProfileCardPng } = await import('./renderer.js')
    return renderProfileCardPng(this.snapshot, prefs, this.images, this.stale)
  }
  async export(all = false) {
    check(this.snapshot, 'Read account usage or enter data before exporting.')
    const prefix = this.mode === 'account' ? 'Codex-Profile' : 'Screenshot-Manual'
    const write = (suffix, png) => atomic(join(this.root, 'exports', prefix + suffix + '.png'), png)
    const current = await this.render()
    if (all) {
      for (const theme of ['light','dark']) for (const weeks of [26,52]) {
        const same = theme === this.prefs.theme && weeks === this.prefs.weeks
        const png = same ? current : await this.render({ ...this.prefs, theme, weeks })
        await write('-' + theme + '-' + weeks + 'w', png)
      }
      const base = { ...this.prefs, theme:'dark', weeks:26, layout:'classic',scale:1 }
      await write('-classic',await this.render(base))
      await write('-classic-2x',await this.render({ ...base,scale:2 }))
      await write('-five',await this.render({ ...base,layout:'five' }))
      await write('-detailed',await this.render({ ...base,layout:'detailed' }))
    }
    await write('', current)
    return { png: current, file: prefix + '.png' }
  }
  async refreshExport() {
    const ok = await this.capture()
    if (this.account) {
      // A one-click account export must not silently replace a manual editor session.
      const previous = this.mode
      try {
        this.mode = 'account'
        await this.export(true)
      } finally { this.mode = previous }
    }
    return { ok, cached: !ok && !!this.account, message: this.state().error }
  }
}
