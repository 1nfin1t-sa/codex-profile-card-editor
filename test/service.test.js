import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ProfileStore } from '../lib/store.js'
import { HOST, startService } from '../lib/server.js'
import { project } from '../lib/codex.js'
import { defaultPrefs, InputError } from '../lib/model.js'
import { example, examplePrefs, artwork } from '../scripts/example.js'

const offline = async () => { throw Object.assign(new Error('do not persist'),{code:'APP_SERVER_RPC_ERROR'}) }
async function setup(t, reader = offline) {
  const root = await mkdtemp(join(tmpdir(),'本機 editor '))
  const store = await new ProfileStore(root,reader).init()
  const {server,origin,port} = await startService(store,0)
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await rm(root,{recursive:true, force:true})
  })
  const headers = {'X-Profile-Local':'1',origin}
  const get = (path,extra) => fetch(origin+path,{headers:{...headers,...extra}})
  const post = (path,data,extra) => fetch(origin+path,{
    method:'POST', headers:{...headers,'Content-Type':'application/json','X-Editor-Revision':store.revision,...extra},
    body:Buffer.isBuffer(data) ? data : JSON.stringify(data)
  })
  return {store,origin,port,server,get,post,root}
}

test('First run with no configuration, artwork, account or login has a valid preview and no writes',async t => {
  let calls = 0
  const {root,get,server,store} = await setup(t,() => { calls++; throw Error() })
  assert.equal(server.address().address,HOST)
  const state = await (await get('/api/state')).json()
  assert.equal(state.doc,null)
  assert.deepEqual(state.prefs,defaultPrefs)
  assert.deepEqual(state.stats,[])
  assert.ok(!state.hasAvatar && !state.hasCompanion && !state.manualReady && !state.accountReady)
  assert.equal((await get('/api/preview')).headers.get('content-type'),'image/png')
  await assert.rejects(store.export(),InputError)
  assert.deepEqual(await readdir(root),[])
  assert.equal(calls,0)
})

test('Loopback port conflicts preserve the existing listener and choose another port',async t => {
  const {store,port,get} = await setup(t)
  const second = await startService(store,port)
  t.after(() => second.server.close())
  assert.notEqual(second.port,port)
  assert.equal(second.server.address().address,HOST)
  assert.equal((await get('/')).status,200)
})

test('The UI uses English controls, a restrictive CSP and a static route allowlist',async t => {
  const {get} = await setup(t)
  const response = await get('/')
  assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/)
  assert.equal(response.headers.get('cache-control'),'no-store')
  const html = await response.text()
  assert.match(html,/lang="en"/)
  for (const label of ['Display name','Read account usage','Download PNG','Usage details','Import JSON','Reset to defaults']) {
    assert.ok(html.includes(label))
  }
  const ui = html + await (await get('/app.js')).text()
  assert.doesNotMatch(ui,/[\u3400-\u9fff]|https?:\/\//)
  for (const route of ['/private/account.json','/exports/card.png','/.git/config','/examples/blank.json','/package.json']) {
    assert.equal((await get(route)).status,404)
  }
})

test('Host, origin, fetch metadata, headers and local control routes reject unauthorized requests',async t => {
  const {get,post,origin} = await setup(t)
  assert.equal((await fetch(origin+'/api/state')).status,403)
  assert.equal((await get('/api/state',{origin:'https://example.invalid'})).status,403)
  assert.equal((await get('/api/state',{'Sec-Fetch-Site':'cross-site'})).status,403)
  assert.equal((await post('/api/refresh',{}, {origin:'null'})).status,403)
  assert.equal((await post('/local/stop',{})).status,403)
  assert.equal((await fetch(origin+'/local/export',{method:'POST'})).status,403)
  const status = await new Promise((resolve,reject) => {
    request(origin+'/',{headers:{host:'example.invalid'}},res => {
      res.resume()
      resolve(res.statusCode)
    }).on('error',reject).end()
  })
  assert.equal(status,403)
})

test('The API rejects invalid JSON, wrong content types and unsupported options',async t => {
  const {post} = await setup(t)
  assert.equal((await post('/api/import',Buffer.from('{'))).status,400)
  assert.equal((await post('/api/settings',examplePrefs,{'Content-Type':'text/plain'})).status,400)
  assert.equal((await post('/api/settings',{...examplePrefs,theme:'invalid'})).status,400)
  assert.equal((await post('/api/mode',{mode:'manual'})).status,400)
})

test('Offline manual import works before login and persists in an isolated Unicode path',async t => {
  const {root,post,store} = await setup(t)
  await post('/api/refresh',{})
  assert.equal(store.snapshot,null)
  assert.equal((await post('/api/import',example())).status,200)
  const prefs = {...examplePrefs, displayName:'範例 テスト'}
  await post('/api/settings',prefs)
  const again = await new ProfileStore(root,offline).init()
  assert.equal(again.mode,'manual')
  assert.deepEqual(again.prefs,prefs)
  assert.deepEqual(again.snapshot.summary,example().summary)
  assert.equal(again.account,null)
})

test('Failed authentication keeps the previous account snapshot byte for byte across restarts',async t => {
  const {store,root} = await setup(t,async () => project(example()))
  assert.ok(await store.capture())
  const before = await readFile(store.path('account.json'))
  store.reader = offline
  assert.equal(await store.capture(),false)
  assert.ok(before.equals(await readFile(store.path('account.json'))))
  assert.doesNotMatch(await readFile(store.path('read-error.json'),'utf8'),/do not persist/)
  const again = await new ProfileStore(root,async () => project(example())).init()
  assert.ok(again.stale)
  assert.ok(await again.capture())
  assert.equal(again.stale,false)
})

test('Snapshots older than a day display a stale warning',async t => {
  const {store} = await setup(t,async () => ({...project(example()),capturedAt:new Date(Date.now()-90000000).toISOString()}))
  await store.capture()
  assert.equal(store.state().stale,true)
  const old = await store.render()
  store.account.capturedAt = new Date().toISOString()
  assert.ok(!old.equals(await store.render()))
})

test('Manual editing, settings changes and exports respect revision conflicts',async t => {
  const {store,post,root} = await setup(t)
  await post('/api/import',example())
  const old = store.revision
  await post('/api/settings',examplePrefs)
  assert.equal((await post('/api/settings',defaultPrefs,{'X-Editor-Revision':old})).status,409)
  assert.equal((await post('/api/export',{revision:old})).status,400)
  const result = await post('/api/export',{revision:store.revision})
  assert.equal(result.status,200)
  const bytes = Buffer.from(await result.arrayBuffer())
  assert.ok(bytes.equals(await readFile(join(root,'exports','Screenshot-Manual.png'))))
})

test('Uploads are normalized, never serialized with state and individually removable',async t => {
  const {get,post} = await setup(t)
  for (const [key,png] of Object.entries(artwork())) {
    const path = '/api/'+key
    assert.equal((await post(path,png)).status,200)
    assert.equal((await get(path)).headers.get('content-type'),'image/png')
    assert.doesNotMatch(await (await get('/api/state')).text(),/base64|\.png/)
    assert.equal((await post(path,Buffer.alloc(0),{'X-Remove-Image':'1'})).status,200)
    assert.equal((await get(path)).status,404)
  }
})

test('Refresh and batch export keep the manual source and save distinct account variants',async t => {
  const {store,root} = await setup(t, async () => project(example()))
  await store.import(example())
  assert.ok((await store.refreshExport()).ok)
  assert.equal(store.mode,'manual')
  const files = await readdir(join(root,'exports'))
  assert.equal(files.length,9)
  assert.ok(files.includes('Codex-Profile-dark-52w.png'))
  assert.ok(files.includes('Codex-Profile-detailed.png'))
  assert.ok(!files.includes('Screenshot-Manual.png'))
})

test('Reset removes every profile field, both snapshots, artwork and failure state after restart',async t => {
  const {store,post,root} = await setup(t,async () => project(example()))
  await store.capture()
  await store.import(example())
  await store.settings(examplePrefs)
  for (const [key,png] of Object.entries(artwork())) await store.setImage(key,png)
  store.reader = offline
  await store.capture()
  assert.equal((await post('/api/defaults',{})).status,200)
  assert.deepEqual(await readdir(join(root,'private')),[])
  const again = await new ProfileStore(root,offline).init()
  assert.deepEqual(again.prefs,defaultPrefs)
  assert.equal(again.snapshot,null)
  assert.deepEqual(again.images,{avatar:null,companion:null})
  assert.equal(again.failure,null)
})
