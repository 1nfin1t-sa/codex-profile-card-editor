import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { accountSnapshot, manualSnapshot, heatmap, InputError, preferences,
  stats, duration, defaultPrefs } from '../lib/model.js'
import { candidate, project, requestUsage } from '../lib/codex.js'
import { example } from '../scripts/example.js'

const manual = (summary, more = {}) => manualSnapshot({capturedAt:'2025-05-15',summary,...more})
const summary = {lifetimeTokens:4321098765,peakDailyTokens:2345678,
  longestRunningTurnSec:100801,longestStreakDays:10,currentStreakDays:2}

test('The account projection exactly preserves the five integers and ignores identity fields', () => {
  const doc = accountSnapshot(project({summary:{...summary, name:'ignored'}, owner:'ignored',
    dailyUsageBuckets:[{startDate:'2025-03-01',tokens:12,extra:'ignored'}]}))
  assert.deepEqual(doc.summary,summary)
  assert.deepEqual(doc.dailyUsageBuckets,[{startDate:'2025-03-01',tokens:12}])
  assert.ok(!JSON.stringify(doc).includes('ignored'))
  assert.deepEqual(stats(doc).map(x => x.rawValue), Object.values(summary))
})

test('Billions are compact on the card and precise in the snapshot', () => {
  const token = stats(manual(summary))[0]
  assert.equal(token.value,'4.32B')
  assert.equal(token.rawValue,4321098765)
})

test('Task durations do not wrap at midnight', () => {
  assert.equal(duration(100801),'28h 0m 1s')
  assert.equal(duration(0),'0s')
  assert.equal(duration(86400),'24h 0m')
})

test('Null is distinct from zero for each metric', () => {
  const doc = accountSnapshot(project({summary:{peakDailyTokens:0, currentStreakDays:1, longestRunningTurnSec:null}}))
  assert.deepEqual(stats(doc).map(x => x.value),['—','0','—','—','1 day'])
  assert.equal(doc.dailyUsageBuckets,null)
  assert.deepEqual(stats(manual({longestStreakDays:0})).map(x => x.value),['—','—','—','0 days','—'])
})

test('A malformed or empty response cannot replace a saved account', () => {
  for (const n of [NaN,-1,0.25,'2',Number.MAX_SAFE_INTEGER+1,null]) {
    assert.throws(() => accountSnapshot(project({summary:{lifetimeTokens:n}})),InputError)
  }
  assert.throws(() => accountSnapshot({...project(example()), extra:true}),InputError)
})

test('Screenshot text stays approximate and manual input cannot claim account provenance', () => {
  const doc = manual({lifetimeTokens:'1.3B',peakDailyTokens:'12,000',longestRunningTurnSec:'29h 3m'},
    {source:'account/usage/read', name:'ignored'})
  const metric = stats(doc)[0]
  assert.equal(metric.value,'≈1.3B')
  assert.equal(metric.rawValue,null)
  assert.equal(doc.summary.peakDailyTokens,12000)
  assert.equal(doc.summary.longestRunningTurnSec,'29h 3m')
  assert.equal(doc.source,'screenshot/manual')
  assert.ok(!Object.hasOwn(doc,'name'))
})

test('Only valid, unique source dates and consistent daily data are accepted', () => {
  const row = {startDate:'2025-05-15', tokens:200}
  for (const extra of [
    {capturedAt:'2025-02-29'}, {capturedAt:'2199-01-01'},
    {dailyUsageBuckets:[row,row]}, {dailyUsageBuckets:[{...row,tokens:-2}]},
    {dailyUsageBuckets:[{...row,startDate:'2025-05-16'}]},
    {dailyLevels:[{...row,level:5}]}, {dailyLevels:[{...row,level:1}],dailyUsageBuckets:[row]},
    {contractVersion:7}, {summary:{peakDailyTokens:'-3'}}
  ]) assert.throws(() => manual(summary,extra),InputError)
  assert.throws(() => manual({}),InputError)
})

for (const weeks of [26,52]) {
  test(weeks + ' square weeks preserve missing, zero, used and future days', () => {
    const doc = manual(summary,{dailyUsageBuckets:[
      {startDate:'2025-05-15',tokens:100},{startDate:'2025-05-14',tokens:0}
    ]})
    const {cells} = heatmap(doc,weeks)
    assert.equal(cells.length,7*weeks)
    assert.equal(cells.at(-1).column,weeks-1)
    assert.equal(new Date(cells[0].date).getUTCDay(),0)
    assert.deepEqual(cells.slice(-5).map(x=>x.state),['missing','zero','used','future','future'])
    assert.deepEqual(cells.slice(-5).map(x=>x.level),[null,0,4,null,null])
  })
}

test('Screenshot heatmap levels never create token totals', () => {
  const map = heatmap(manual({},{dailyLevels:[{startDate:'2025-05-15',level:3}]}),26)
  assert.equal(map.cells.at(-3).level,3)
  assert.equal(map.cells.at(-3).tokens,null)
  assert.equal(map.levelsOnly,true)
})

test('Preferences trim input, normalize handles and discard unknown keys', () => {
  const value = preferences({...defaultPrefs,username:' @@sample ', displayName:' 星 月 ', extra:42})
  assert.deepEqual(value,{...defaultPrefs,username:'sample',displayName:'星 月'})
  for (const item of [{theme:'remote'},{weeks:53},{layout:'custom'},{scale:3},{username:'w'.repeat(97)},{plan:'\n'}]) {
    assert.throws(() => preferences({...defaultPrefs,...item}),InputError)
  }
})

test('A Windows npm shim resolves the package entry without executing shell text', async t => {
  const root = await mkdtemp(join(tmpdir(),'path with space 測試 '))
  t.after(() => rm(root,{recursive:true,force:true}))
  const shim = join(root,'codex.cmd')
  await writeFile(shim,'not a command')
  assert.equal(await candidate(shim,true),null)
  assert.equal(await candidate('codex.exe',true),null)
  const dir = join(root,'node_modules','@openai','codex','bin')
  await mkdir(dir,{recursive:true})
  await writeFile(join(dir,'codex.js'),'')
  assert.deepEqual(await candidate(shim,true),{command:process.execPath,args:[join(dir,'codex.js')]})
})

function fake() {
  const child = Object.assign(new EventEmitter(), {stdin:new PassThrough(),stdout:new PassThrough(),kill(){}})
  const seen = []
  child.stdin.on('data',data => seen.push(JSON.parse(data)))
  return {child, seen, send:message => child.stdout.write(JSON.stringify(message)+'\n')}
}

test('Only initialize, initialized and account/usage/read are sent to app-server',async () => {
  const {child,seen,send} = fake()
  const reading = requestUsage(child,1000)
  send({id:0,result:{}})
  send({method:'notification'})
  send({id:1,result:{summary}})
  assert.deepEqual((await reading).summary,summary)
  assert.deepEqual(seen.map(m=>m.method),['initialize','initialized','account/usage/read'])
})

test('Protocol errors and timeouts expose only generic error codes',async () => {
  const {child,send} = fake()
  const reading = requestUsage(child,1000)
  send({id:0,error:{message:'untrusted message'}})
  await assert.rejects(reading,e=>e.code==='APP_SERVER_RPC_ERROR' && !e.message.includes('untrusted'))
  await assert.rejects(requestUsage(fake().child,10),{code:'APP_SERVER_TIMEOUT'})
})
