import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas'
import { captureStamp, FIELDS, heatmap, stats, preferences } from './model.js'

export const palette = {
  dark: {
    base:'#1d1f23', ink:'#f6f7fa', sub:'#adb4bf', line:'#393e46', quiet:'#30343c',
    mark:'#8ebaff', levels:['#505763','#24447d','#2d60bb','#4485f6','#86baff']
  },
  light: {
    base:'#ffffff', ink:'#18202d', sub:'#596779', line:'#dce1ea', quiet:'#eff2f7',
    mark:'#245bc2', levels:['#dbe2ec','#bed9ff','#83b6ff','#468afa','#245dcc']
  }
}

const fonts = ['Segoe UI','Inter','Helvetica Neue','Arial','DejaVu Sans',
  'Microsoft JhengHei','Microsoft YaHei','Yu Gothic','Malgun Gothic','PingFang TC',
  'Hiragino Sans','Apple SD Gothic Neo','Noto Sans CJK TC','Noto Sans CJK JP',
  'Noto Sans CJK KR','Noto Sans CJK SC','Segoe UI Emoji','Apple Color Emoji']
const families = fonts.filter(f => GlobalFonts.has(f)).map(f => '"' + f + '"').join(', ')
export const font = (size, weight = 400) => weight + ' ' + size + 'px ' + (families || 'sans-serif')

export function text(ctx, value, x, y, size, color, weight = 400, width = 990, align = 'left') {
  ctx.font = font(size, weight)
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(String(value), x, y, width)
}

// A seven-tile ascending spark. Each tile is drawn at export resolution.
export function mark(ctx, x, y, size, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 36, size / 36)
  for (const [col,row] of [[0,2],[1,1],[1,2],[2,0],[2,1],[2,2],[0,1]]) {
    ctx.fillStyle = color
    ctx.globalAlpha = row === 2 - col ? 1 : 0.6
    ctx.beginPath()
    ctx.roundRect(1 + col * 12, 1 + row * 12, 10, 10, 2.5)
    ctx.fill()
  }
  ctx.restore()
}

export function cardFields(doc, layout) {
  const all = doc ? stats(doc) : FIELDS.map(([key, label]) => ({key,label,value:'—',rawValue:null}))
  const order = layout === 'classic' ? [0,1,4,3] : [0,1,2,4,3]
  return order.map(i => all[i])
}

function wrap(ctx, value, size, weight, width) {
  if (!value) return []
  ctx.font = font(size, weight)
  const lines = []
  let line = ''
  for (const {segment} of new Intl.Segmenter('en', {granularity:'grapheme'}).segment(value)) {
    if (line && ctx.measureText(line + segment).width > width) {
      lines.push(line)
      line = ''
    }
    line += segment
  }
  return [...lines, line]
}

function headerLayout(prefs, companion) {
  const ctx = createCanvas(1, 1).getContext('2d')
  const available = companion ? 432 : 535
  const names = wrap(ctx, prefs.displayName, 34, 700, available)
  const meta = [prefs.username && '@' + prefs.username, prefs.plan].filter(Boolean).join('  ·  ')
  const info = wrap(ctx, meta, 21, 400, available)
  let used = 0
  for (const line of [...names, ...info]) {
    ctx.font = names.includes(line) ? font(34, 700) : font(21)
    used = Math.max(used, ctx.measureText(line).width)
  }
  const height = names.length * 43 + info.length * 29 + (names.length && info.length ? 4 : 0)
  return {names, info, height, used, extra:Math.max(0, height - 82)}
}

function circle(ctx,x,y,r) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * Math.PI)
  ctx.fill()
}

async function header(ctx, p, images, box) {
  const cy = 90 + box.extra / 2
  ctx.save()
  ctx.fillStyle = p.quiet
  circle(ctx, 101, cy, 42)
  ctx.clip()
  if (images.avatar) {
    const img = await loadImage(images.avatar)
    const side = Math.min(img.width, img.height)
    ctx.drawImage(img, (img.width-side)/2, (img.height-side)/2, side, side, 59, cy-42, 84, 84)
  } else {
    ctx.fillStyle = p.sub
    circle(ctx, 101, cy-10, 12)
    circle(ctx, 101, cy+30, 24)
  }
  ctx.restore()
  let y = cy - box.height / 2
  for (const line of box.names) {
    text(ctx,line,165,y+21,34,p.ink,700)
    y += 43
  }
  for (const line of box.info) {
    text(ctx,line,165,y+18,21,p.sub)
    y += 29
  }
  if (images.companion) {
    const img = await loadImage(images.companion)
    const scale = 88 / Math.max(img.width,img.height)
    const w = img.width * scale
    const h = img.height * scale
    ctx.save()
    ctx.imageSmoothingEnabled = scale < 1
    ctx.drawImage(img, Math.round(232 + box.used - w/2), Math.round(cy-h/2), w, h)
    ctx.restore()
  }
  mark(ctx, 796, cy-19, 36, p.mark)
  text(ctx,'Codex',939,cy,32,p.ink,600,98,'right')
}

function grid(ctx, map, weeks, top, p) {
  const step = weeks === 26 ? 34 : 17
  const cell = weeks === 26 ? 29 : 14
  const x = weeks === 26 ? 59 : 58
  for (let i = 0; i < weeks * 7; i++) {
    const item = map?.cells[i]
    if (item?.state === 'future') continue
    ctx.fillStyle = p.levels[item?.level] || p.quiet
    ctx.beginPath()
    ctx.roundRect(x + Math.floor(i/7) * step, top + (i%7) * step, cell, cell, weeks === 26 ? 4 : 2)
    ctx.fill()
  }
  return top + 6 * step + cell
}

const dateText = day => new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', {
  timeZone:'UTC', month:'short', day:'numeric', year:'numeric'
})

export async function renderProfileCardPng(doc, options, images = {}, stale = false) {
  const prefs = preferences(options)
  const {weeks, layout, scale} = prefs
  const detail = layout === 'detailed'
  const p = palette[prefs.theme]
  const box = headerLayout(prefs, images.companion)
  const height = (weeks === 26 ? 612 : 497) + box.extra + (detail ? 100 : 0)
  const canvas = createCanvas(998 * scale, height * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale,scale)
  ctx.fillStyle = p.base
  ctx.fillRect(0,0,998,height)
  await header(ctx, p, images, box)
  const map = doc ? heatmap(doc, weeks) : null
  const top = 177 + box.extra + (detail ? 47 : 0)
  if (detail) {
    const caption = map ? dateText(map.first) + ' – ' + dateText(map.today) : 'Activity'
    text(ctx, caption, 59, top-33, 19, p.sub, 500)
    text(ctx,'Less', 732, top-33, 17, p.sub)
    p.levels.forEach((color,i) => {
      ctx.fillStyle = color
      ctx.fillRect(781 + 21*i, top-40, 16, 16)
    })
    text(ctx,'More', 939, top-33, 17, p.sub, 400, 52, 'right')
  }
  const bottom = grid(ctx, map, weeks, top, p)
  const fields = cardFields(doc,layout)
  const width = 900 / fields.length
  for (const [i, field] of fields.entries()) {
    const x = 49 + (i + 0.5) * width
    const size = fields.length === 4 ? 37 : 31
    if (i) {
      ctx.fillStyle = p.line
      ctx.fillRect(Math.round(x - width/2),bottom+50,1,detail ? 107 : 66)
    }
    text(ctx, field.value, x, bottom+62, size, p.ink, 700, width-24, 'center')
    text(ctx, field.label, x, bottom+105, fields.length === 4 ? 21 : 18, p.sub, 400, width-16, 'center')
    if (detail) {
      const raw = field.rawValue
      const value = raw === null ? (field.value === '—' ? '—' : 'Transcribed')
        : raw.toLocaleString('en-US') + (field.key === 'longestRunningTurnSec' ? ' s' : '')
      text(ctx, value, x, bottom+144, 17, p.mark, 500, width-12, 'center')
    }
  }
  ctx.fillStyle = p.line
  ctx.fillRect(59,height-61,880,1)
  const status = !doc ? 'No usage yet' : stale ? 'Out of date' :
    doc.source === 'account/usage/read' ? 'Account usage' : 'Manual entry'
  const note = map?.available ? weeks + ' weeks of activity' : 'No daily activity data'
  ctx.fillStyle = stale ? '#e39639' : p.mark
  circle(ctx,65,height-31,5)
  text(ctx, note, 81,height-32,17,p.sub,500)
  text(ctx, status + (doc ? '   /   ' + captureStamp(doc) : ''),938,height-32,17,p.sub,400,540,'right')
  return canvas.encode('png')
}
