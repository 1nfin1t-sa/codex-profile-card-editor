import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { loadImage } from '@napi-rs/canvas'
import { manualSnapshot, defaultPrefs } from '../lib/model.js'
import { renderProfileCardPng } from '../lib/renderer.js'

const files = ['cli.js']
for (const folder of ['public','scripts','lib','test']) {
  for (const file of readdirSync(folder)) if (file.endsWith('.js')) files.push(join(folder,file))
}
for (const file of files) execFileSync(process.execPath,['--check',file],{stdio:'ignore'})
for (const file of ['README.md','README.zh-TW.md',...readdirSync('docs').filter(f=>f.endsWith('.md')).map(f=>'docs/'+f)]) {
  const text = readFileSync(file,'utf8')
  for (const [,target] of text.matchAll(/(?:\]\(|src="|href=")([^")\s]+)/g)) {
    if (/^https?:\/\/|^#/.test(target)) continue
    assert.ok(existsSync(join(dirname(file),target.split('#')[0])),'Check link in '+file)
  }
}
for (const file of readdirSync('docs/images')) {
  const image = await loadImage(readFileSync(join('docs/images',file)))
  assert.ok(image.width >= 998 && image.height >= 497)
}
const input = manualSnapshot(JSON.parse(readFileSync('examples/synthetic.json','utf8')))
const png = await renderProfileCardPng(input,defaultPrefs)
assert.equal(png.readUInt32BE(16),998)
console.log('Syntax, local documentation links, demo images and a fresh PNG render passed.')
