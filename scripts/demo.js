import { createCanvas, loadImage } from '@napi-rs/canvas'
import { writeFile, mkdir } from 'node:fs/promises'
import { example, examplePrefs, artwork } from './example.js'
import { manualSnapshot } from '../lib/model.js'
import { renderProfileCardPng, mark, text } from '../lib/renderer.js'

const out = new URL('../docs/images/',import.meta.url)
await mkdir(out, {recursive:true})
const save = (name, data) => writeFile(new URL(name+'.png',out),data)
const doc = manualSnapshot(example())
const art = artwork()
const card = options => renderProfileCardPng(doc, {...examplePrefs, ...options}, art)
await save('card-classic-dark', await card({}))
await save('card-classic-light', await card({theme:'light'}))
await save('card-five-stats', await card({layout:'five'}))
await save('card-detailed', await card({layout:'detailed',theme:'light'}))
await save('heatmap-52-weeks', await card({layout:'five',weeks:52}))

async function banner(social) {
  const scale = social ? 1 : 1.5
  const height = social ? 640 : 538
  const canvas = createCanvas(1280*scale,height*scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale,scale)
  const grad = ctx.createLinearGradient(0,0,1200,height*1.3)
  grad.addColorStop(0,'#101727')
  grad.addColorStop(0.41,'#142546')
  grad.addColorStop(1,'#3376ec')
  ctx.fillStyle = grad
  ctx.fillRect(0,0,1280,height)
  for (let x=11; x<1280; x+=25) for (let y=11; y<height; y+=25) {
    ctx.fillStyle = 'rgba(198,221,255,' + (x<490 ? 0.09 : 0.25) + ')'
    ctx.fillRect(x,y,2,2)
  }
  const mid = height / 2
  mark(ctx,61,mid-182,47,'#87beff')
  text(ctx,'Codex Profile',58,mid-63,63,'#ffffff',700,414)
  text(ctx,'Card Editor',58,mid+12,63,'#99c6ff',700,414)
  text(ctx,'Turn usage into a shareable PNG.',62,mid+100,23,'#e5efff',400,407)
  text(ctx,'Built for your machine.',62,mid+135,23,'#e5efff',400)
  const image = await loadImage(await card({scale:2}))
  const w = 698, h = image.height * w / image.width
  const left = 522
  ctx.shadowColor='rgba(0,8,30,.55)'
  ctx.shadowBlur=38
  ctx.shadowOffsetY=14
  ctx.fillStyle = '#1d1f23'
  ctx.beginPath()
  ctx.roundRect(left,mid-h/2,w,h,21)
  ctx.fill()
  ctx.shadowColor='transparent'
  ctx.clip()
  ctx.drawImage(image,left,mid-h/2,w,h)
  return canvas.encode('png')
}
await save('hero', await banner(false))
await save('social-preview', await banner(true))
