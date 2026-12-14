import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { cardFields, renderProfileCardPng } from '../lib/renderer.js'
import { normalizeImage } from '../lib/images.js'
import { defaultPrefs, InputError, manualSnapshot } from '../lib/model.js'
import { artwork, example, examplePrefs } from '../scripts/example.js'

const doc = manualSnapshot(example())
const art = artwork()
const size = png => [png.readUInt32BE(16),png.readUInt32BE(20)]

test('A clean profile renders a blank card with a generic avatar, dashes and no daily counts',async () => {
  assert.ok(cardFields(null,'classic').every(f => f.value === '—'))
  const png = await renderProfileCardPng(null,defaultPrefs)
  assert.equal(png.subarray(1,4).toString(),'PNG')
  assert.deepEqual(size(png),[998,612])
  assert.ok(!png.equals(await renderProfileCardPng(doc,defaultPrefs)))
})

test('Four-stat order and both five-stat layouts use the same independent streaks', () => {
  const order = ['lifetimeTokens','peakDailyTokens','currentStreakDays','longestStreakDays']
  assert.deepEqual(cardFields(doc,'classic').map(x=>x.key),order)
  order.splice(2,0,'longestRunningTurnSec')
  for (const layout of ['five','detailed']) assert.deepEqual(cardFields(doc,layout).map(x=>x.key),order)
})

for (const layout of ['classic','five','detailed']) {
  test(layout + ' renders light and dark PNGs at both resolutions and durations', async () => {
    for (const weeks of [26,52]) for (const scale of [1,2]) {
      const pair = []
      for (const theme of ['dark','light']) {
        const png = await renderProfileCardPng(doc,{...examplePrefs,theme,weeks,layout,scale},art)
        const h = (weeks === 26 ? 612 : 497) + (layout === 'detailed' ? 100 : 0)
        assert.deepEqual(size(png),[998*scale,h*scale])
        pair.push(png)
      }
      assert.ok(!pair[0].equals(pair[1]))
    }
  })
}

test('Long Unicode titles and handles extend the header without losing grid rows', async () => {
  const png = await renderProfileCardPng(doc,{...examplePrefs,
    displayName:'星空 テスト 한글 '.repeat(6),username:'longhandle'.repeat(9)},art)
  assert.ok(size(png)[1]>612)
  const image = await loadImage(png)
  assert.equal(image.width,998)
  assert.ok(!png.equals(await renderProfileCardPng(doc,examplePrefs,art)))
})

test('Avatar and companion independently change pixels in the card', async () => {
  const empty = await renderProfileCardPng(doc,examplePrefs)
  for (const [key,value] of Object.entries(art)) {
    const one = await renderProfileCardPng(doc,examplePrefs,{[key]:value})
    assert.ok(!one.equals(empty))
  }
})

for (const format of ['png','webp']) {
  test('Transparent ' + format + ' becomes a bounded PNG preserving alpha', async () => {
    const c = createCanvas(1024,512)
    c.getContext('2d').fillRect(0,0,100,100)
    const out = await normalizeImage(await c.encode(format))
    assert.deepEqual(size(out),[512,256])
    const ctx = createCanvas(512,256).getContext('2d')
    ctx.drawImage(await loadImage(out),0,0)
    assert.equal(ctx.getImageData(400,1,1,1).data[3],0)
    assert.equal(ctx.getImageData(10,1,1,1).data[3],255)
  })
}

test('Oversized headers, animation markers, URLs, SVG and over-limit uploads are rejected',async () => {
  const large = Buffer.from(art.avatar)
  large.writeUInt32BE(5000,16)
  const animated = Buffer.from(art.avatar)
  animated.write('acTL',12)
  for (const data of [large,animated,Buffer.from('https://example.invalid/image.png'),
    Buffer.from('<svg/>'),Buffer.alloc(7*1024*1024)]) {
    await assert.rejects(normalizeImage(data),InputError)
  }
})
test('Repeated high-resolution renders keep each PNG valid during async encoding',async () => {
  for (let i=0; i<6; i++) {
    const images = await Promise.all(['classic','five','detailed'].map(layout =>
      renderProfileCardPng(doc,{...examplePrefs,layout,scale:2,theme:i % 2 ? 'dark' : 'light'},art)))
    for (const png of images) {
      const image = await loadImage(png)
      assert.equal(image.width,1996)
      assert.ok([1224,1424].includes(image.height))
    }
  }
})
