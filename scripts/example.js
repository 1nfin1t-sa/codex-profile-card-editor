import { createCanvas } from '@napi-rs/canvas'

// Deterministic fictional data. No external inputs, local settings or wall clock.
export function example() {
  let seed = 32719
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const capturedAt = '2025-05-31'
  let sum = 0, peak = 0, streak = 0, longest = 0
  const dailyUsageBuckets = Array.from({length:364}, (_,i) => {
    const day = new Date(Date.parse(capturedAt) - (363-i) * 86400000)
    const wave = 0.71 + 0.23*Math.sin(i/8) + 0.06*Math.sin(i/2.6)
    const work = random() > (i % 7 === 0 ? 0.48 : 0.115)
    const tokens = (i === 346 || (i < 347 && !work)) ? 0 :
      Math.round(15900000 * wave * Math.pow(random(), 1.4))
    sum += tokens
    peak = Math.max(peak,tokens)
    streak = tokens ? streak+1 : 0
    longest = Math.max(streak,longest)
    return {startDate:day.toISOString().slice(0,10), tokens}
  })
  return {
    capturedAt, dailyUsageBuckets,
    summary:{
      lifetimeTokens:sum, peakDailyTokens:peak, longestRunningTurnSec: 29*3600 + 8*60,
      currentStreakDays:streak, longestStreakDays:longest
    }
  }
}

export const examplePrefs = {
  displayName:'Alex Example', username:'example-dev', plan:'Plus',
  theme:'dark', weeks:26, scale:1, layout:'classic'
}

export function artwork() {
  const avatar = createCanvas(256,256)
  const a = avatar.getContext('2d')
  a.fillStyle = '#ffaf6a'
  a.fillRect(0,0,256,256)
  a.fillStyle = '#fff3b0'
  a.beginPath()
  a.arc(149,97,56,0,Math.PI*2)
  a.fill()
  const hill = (color, pts) => {
    a.fillStyle = color
    a.beginPath()
    a.moveTo(0,256)
    for (const [x,y] of pts) a.lineTo(x,y)
    a.lineTo(256,256)
    a.fill()
  }
  hill('#32689c', [[0,144],[76,68],[198,189],[256,103]])
  hill('#64d8ca', [[0,201],[84,170],[184,121],[256,100]])
  hill('#163860', [[0,132],[95,174],[152,210],[256,139]])
  hill('#0e243c', [[0,250],[112,200],[212,120],[256,160]])
  const bot = createCanvas(160,160)
  const b = bot.getContext('2d')
  const inks = {x:'#18273e', b:'#456394', w:'#f7f6e9', g:'#bdcde5', c:'#65eff7', o:'#ff865e', y:'#ffdb65'}
  const sprite = [
    '        xxx         ',
    '       xyyyx        ',
    '       xyoyx        ',
    '        xbx         ',
    '    xxxxxxxxxxxx    ',
    '   xwwwwwwwwwwwwx   ',
    '  xwwgggggggggggwx  ',
    ' xxwgxxxxxxxxxxgwxx ',
    'xoxwxxxxxxxxxxxxwxox',
    'xyxwxxccxxxxccxxwxyx',
    'xoxwxxccxxxxccxxwxox',
    ' xxwgxxxxxxxxxxgwxx ',
    '  xggwwwwwwwwwwggx  ',
    '   xxxggggggggxxx   ',
    '     xxxxxxxxxx     ',
    '    xxwwwwwwwwxx    ',
    '   xwgxwwyywwxgwx   ',
    '   xggxggggggxggx   ',
    '    xxxbxxxxbxxx    ',
    '     xxxx  xxxx     '
  ]
  sprite.forEach((row,y) => [...row].forEach((key,x) => {
    if (!inks[key]) return
    b.fillStyle = inks[key]
    b.fillRect(x*8,y*8,8,8)
  }))
  return {avatar:avatar.toBuffer('image/png'), companion:bot.toBuffer('image/png')}
}
