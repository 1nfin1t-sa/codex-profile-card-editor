import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright-core'
import { ProfileStore } from '../lib/store.js'
import { startService } from '../lib/server.js'
import { project } from '../lib/codex.js'
import { example, artwork, examplePrefs } from './example.js'

const root = await mkdtemp(join(tmpdir(), 'editor 測試 '))
let reads = 0
const store = await new ProfileStore(root, async () => {
  reads++
  if (reads === 1) return project(example())
  throw new Error('Synthetic account failure')
}).init()
const {server,origin} = await startService(store,0)
let browser
try {
  browser = await chromium.launch({channel:'chrome', headless:true})
  const page = await browser.newPage({
    viewport:{width:1440,height:960}, deviceScaleFactor:1,
    locale:'en-US', timezoneId:'UTC', serviceWorkers:'block'
  })
  page.setDefaultTimeout(8000)
  const problems = []
  page.on('pageerror', () => problems.push('Page error'))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    problems.push('External request')
    return route.abort()
  })
  const id = name => page.locator('#'+name)
  const click = name => id(name).click()
  const ready = () => page.waitForFunction(() => document.body.dataset.ready &&
    document.getElementById('status').textContent === 'Saved locally')
  async function update(action) {
    const old = await page.locator('body').getAttribute('data-ready')
    await action()
    await page.waitForFunction(prev => document.body.dataset.ready !== prev,old)
    await ready()
  }
  const choose = (key,value) => update(() => page.locator('[data-key="'+key+'"] [data-value="'+value+'"]').click())
  await page.goto(origin)
  await ready()
  assert.equal(reads,0)
  assert.equal(await id('displayName').inputValue(),'')
  assert.equal(await id('source').innerText(),'No data')
  assert.ok(await id('download').isDisabled())
  console.log('PASS  Blank preview on first launch, no account call')
  await click('manual')
  for (const [key,value] of Object.entries({capturedAt:'2025-01-01',peakDailyTokens:'0',lifetimeTokens:'1.2B'})) {
    await page.locator('[name="'+key+'"]').fill(value)
  }
  await update(() => page.locator('#manualForm button').click())
  assert.equal(store.snapshot.summary.peakDailyTokens,0)
  assert.equal(store.snapshot.summary.lifetimeTokens,'1.2B')
  console.log('PASS  Manual screenshot entry, abbreviation and zero')
  await click('json')
  await id('jsonText').fill('{')
  await click('applyJSON')
  await page.locator('#jsonDialog .problem').waitFor({state:'visible'})
  await id('jsonFile').setInputFiles({name:'fiction.json', mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify(example()))})
  await page.waitForFunction(() => document.getElementById('jsonText').value.length > 5000)
  await update(() => click('applyJSON'))
  await click('details')
  assert.match(await id('raw').innerText(), new RegExp(String(example().summary.longestRunningTurnSec)))
  await page.locator('#dataDialog .close').click()
  console.log('PASS  Invalid JSON handled, file import and raw details')
  for (const key of ['displayName','username','plan']) await update(() => id(key).fill(examplePrefs[key]))
  for (const [key,buffer] of Object.entries(artwork())) {
    await update(() => id(key).setInputFiles({name:key+'.png',mimeType:'image/png',buffer}))
  }
  await page.reload()
  await ready()
  assert.equal(await id('username').inputValue(),examplePrefs.username)
  assert.equal(reads,0)
  console.log('PASS  Local persistence with synthetic avatar and companion')
  for (const theme of ['dark','light']) {
    if (theme === 'light') await choose('theme','light')
    assert.equal(store.prefs.theme,theme)
    assert.deepEqual(store.snapshot.summary,example().summary)
    assert.equal(store.snapshot.source,'screenshot/manual')
    assert.equal(reads,0)
    assert.ok(await id('alert').isHidden())
    if (process.argv.includes('--capture')) {
      await page.screenshot({path:'docs/images/editor-'+theme+'.png',fullPage:true, animations:'disabled'})
    }
  }
  await choose('layout','five')
  await choose('layout','detailed')
  await choose('weeks',52)
  await choose('scale',2)
  await update(() => id('displayName').fill('測試 · テスト · 예시'))
  const downloaded = page.waitForEvent('download')
  await click('download')
  const bytes = await readFile(await (await downloaded).path())
  assert.equal(bytes.readUInt32BE(16),1996)
  assert.deepEqual(bytes,await readFile(join(root,'exports','Screenshot-Manual.png')))
  console.log('PASS  Both themes, three layouts, Unicode, 52 weeks, 2× PNG download')
  await page.setViewportSize({width:375,height:812})
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await update(() => click('refresh'))
  assert.equal(reads,1)
  await update(() => click('refresh'))
  assert.equal(await id('source').innerText(),'Out of date')
  await update(() => click('mode'))
  assert.equal(store.mode,'manual')
  await update(() => click('refreshExport'))
  assert.equal(reads,3)
  assert.equal(store.mode,'manual')
  console.log('PASS  Mobile width, explicit account read, failure recovery and one-click export using a fake reader')
  await click('reset')
  await update(() => click('confirm'))
  await page.reload()
  await ready()
  assert.equal(store.snapshot,null)
  assert.equal(await id('displayName').inputValue(),'')
  assert.ok(await id('thumb-avatar').isHidden())
  assert.ok(await id('thumb-companion').isHidden())
  assert.deepEqual(problems,[])
  console.log('PASS  Reset and reload, zero external requests or page errors')
} finally {
  await browser?.close()
  server.close()
  await rm(root,{recursive:true,force:true})
}
