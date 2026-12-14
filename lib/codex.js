import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { constants } from 'node:fs'
import { access, stat } from 'node:fs/promises'
import { join, win32, delimiter, isAbsolute, dirname, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { FIELDS, object } from './model.js'

// Verify the publisher when falling back to the Windows desktop installation.
const discover = String.raw`
$ErrorActionPreference = 'Stop'
$env:PSModulePath = Join-Path $PSHOME 'Modules'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$base = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'OpenAI\Codex\bin'
$dirs = Get-ChildItem -LiteralPath $base -Directory | Where-Object { $_.Name -match '^[0-9a-f]{16,64}$' -and -not $_.LinkType }
$apps = foreach ($dir in $dirs) {
  $path = Join-Path $dir.FullName 'codex.exe'
  if (Test-Path -LiteralPath $path -PathType Leaf) { Get-Item -LiteralPath $path }
}
foreach ($app in ($apps | Sort-Object LastWriteTimeUtc -Descending)) {
  if ($app.LinkType) { continue }
  $sig = Get-AuthenticodeSignature -LiteralPath $app.FullName
  if ($sig.Status -eq 'Valid' -and $sig.SignerCertificate.GetNameInfo('SimpleName',$false) -in @('OpenAI OpCo, LLC','OpenAI, LLC','OpenAI')) {
    [Console]::WriteLine($app.FullName)
    exit 0
  }
}
exit 1`

export function trustedLayout(file, local) {
  return win32.isAbsolute(file) && /^[a-f0-9]{16,64}\\codex\.exe$/i.test(
    win32.relative(win32.join(local, 'OpenAI', 'Codex', 'bin'), file))
}

export async function signedCodex() {
  try {
    if (process.platform !== 'win32') throw new Error()
    const ps = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    const { stdout } = await promisify(execFile)(ps, ['-NoProfile', '-NonInteractive', '-Command', discover],
      { windowsHide: true, timeout: 20000, encoding: 'utf8' })
    const file = stdout.trim()
    if (trustedLayout(file, process.env.LOCALAPPDATA)) return file
  } catch { /* No command output or private paths in API errors. */ }
  throw Object.assign(new Error('Codex unavailable'), { code: 'CODEX_NOT_FOUND' })
}

function failure(code) {
  return Object.assign(new Error('Codex request failed.'), { code })
}

// Only resolve a known npm layout. Never evaluate a batch or PowerShell shim.
export async function candidate(file, windows = process.platform === 'win32') {
  if (!isAbsolute(file)) return null
  try {
    if (!(await stat(file)).isFile()) return null
    if (windows && /[\\/]codex\.(cmd|ps1)$/i.test(file)) {
      for (const prefix of ['node_modules', '..']) {
        const js = join(dirname(file), prefix, '@openai', 'codex', 'bin', 'codex.js')
        if (await stat(js).then(s => s.isFile(), () => false)) {
          return { command:process.execPath, args:[js] }
        }
      }
      return null
    }
    if (windows && !/\.exe$/i.test(file)) return null
    await access(file, constants.X_OK)
    return { command:file, args:[] }
  } catch { return null }
}

export async function locateCodex() {
  const windows = process.platform === 'win32'
  if (process.env.CODEX_BIN) {
    const selected = await candidate(process.env.CODEX_BIN)
    if (selected) return selected
    throw failure('CODEX_NOT_FOUND')
  }
  const dirs = (process.env.PATH || '').split(delimiter)
  if (process.platform === 'darwin') dirs.push('/Applications/Codex.app/Contents/Resources')
  for (let dir of dirs) {
    dir = dir.replace(/^"|"$/g, '')
    if (!isAbsolute(dir) || resolve(dir) === process.cwd()) continue
    for (const name of windows ? ['codex.exe','codex.cmd','codex.ps1'] : ['codex']) {
      const found = await candidate(join(dir, name))
      if (found) return found
    }
  }
  if (windows) return { command:await signedCodex(), args:[] }
  throw failure('CODEX_NOT_FOUND')
}

// Project onto the five fields and dated counts before the result can reach disk.
export function project(result) {
  if (!object(result?.summary)) throw failure('FAILED')
  return {
    contractVersion:1, capturedAt:new Date().toISOString(),
    summary:Object.fromEntries(FIELDS.map(([name]) => [name, result.summary[name] ?? null])),
    dailyUsageBuckets:result.dailyUsageBuckets?.map(({startDate, tokens}) => ({startDate, tokens})) ?? null
  }
}

// Minimal stdio exchange adapted from codex-usage-analyzer (MIT). No free-form errors leave here.
export function requestUsage(child, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const lines = createInterface({input:child.stdout, crlfDelay:Infinity})
    const timer = setTimeout(() => done('APP_SERVER_TIMEOUT'), timeoutMs)
    let expected = 0
    let finished = false
    function done(code, value) {
      if (finished) return
      finished = true
      clearTimeout(timer)
      lines.close()
      child.stdin.end()
      child.kill()
      if (code) reject(failure(code))
      else resolve(value)
    }
    function send(message) { child.stdin.write(JSON.stringify(message) + '\n') }
    child.on('error', () => done('CODEX_NOT_FOUND'))
    child.once('close', () => done('APP_SERVER_EXITED'))
    child.stdin.on('error', () => done('APP_SERVER_EXITED'))
    child.stdout.on('error', () => done('APP_SERVER_EXITED'))
    lines.on('line', line => {
      if (finished) return
      try {
        const msg = JSON.parse(line)
        if (msg.id !== expected) return
        if (msg.error || !object(msg.result)) return done('APP_SERVER_RPC_ERROR')
        if (expected === 0) {
          expected = 1
          send({method:'initialized', params:{}})
          send({method:'account/usage/read', id:1})
        } else done(null, project(msg.result))
      } catch { done('FAILED') }
    })
    send({method:'initialize', id:0, params:{clientInfo:{
      name:'codex_profile_card_editor', title:'Codex Profile Card Editor', version:'1.0.0'
    }}})
  })
}

export async function readOfficial() {
  const { command, args } = await locateCodex()
  const child = spawn(command, [...args, 'app-server'], {
    shell:false, windowsHide:true, stdio:['pipe','pipe','ignore']
  })
  return requestUsage(child)
}
