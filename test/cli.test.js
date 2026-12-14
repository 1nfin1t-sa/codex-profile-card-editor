import test from 'node:test'
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { ROOT } from '../lib/store.js'
import { example } from '../scripts/example.js'

const run = promisify(execFile)

test('Start, restart, synthetic CLI export and stop in a separate Unicode directory',async () => {
  const base = join(ROOT,'.test-output')
  await mkdir(base,{recursive:true})
  const root = await mkdtemp(join(base,'CLI 測試 '))
  const windows = process.platform === 'win32'
  const executable = join(root,windows ? 'codex.cmd' : 'fake-codex')
  const app = windows ? join(root,'node_modules','@openai','codex','bin','codex.js') : executable
  const invoke = action => run(process.execPath,['cli.js',action],{
    cwd:root, env:{...process.env, CODEX_BIN:executable}, windowsHide:true, timeout:30000
  })
  try {
    for (const file of ['cli.js','lib','package.json','public']) {
      await cp(join(ROOT,file), join(root,file), {recursive:true})
    }
    if (windows) {
      await mkdir(join(root,'node_modules','@openai','codex','bin'),{recursive:true})
      await writeFile(executable,'@exit /b 1')
    }
    const fakeServer = [
      '#!/usr/bin/env node',
      "import('node:readline').then(({createInterface}) => {",
      "  createInterface({input:process.stdin}).on('line', text => {",
      "    const {id,method} = JSON.parse(text)",
      "    if (method === 'initialize') console.log(JSON.stringify({id,result:{}}))",
      "    if (method === 'account/usage/read') console.log(JSON.stringify({id,result:" + JSON.stringify(example()) + "}))",
      '  })',
      '})'
    ].join('\n')
    await writeFile(app,fakeServer,{mode:0o700})
    const started = await invoke('start')
    const origin = started.stdout.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    assert.ok(origin)
    try {
      assert.equal((await invoke('start')).stdout,started.stdout)
      const res = await fetch(origin+'/api/state',{headers:{origin,'X-Profile-Local':'1'}})
      const state = await res.json()
      assert.equal(state.doc,null)
      assert.equal(state.prefs.displayName,'')
      await invoke('export')
      const png = await readFile(join(root,'exports','Codex-Profile-classic-2x.png'))
      assert.equal(png.readUInt32BE(16),1996)
    } finally { await invoke('stop') }
    await assert.rejects(fetch(origin+'/health',{signal:AbortSignal.timeout(2000)}))
  } finally {
    await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:200})
  }
})
