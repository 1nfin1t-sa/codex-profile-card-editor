import { createCanvas, loadImage } from '@napi-rs/canvas'
import { check, InputError } from './model.js'

export const MAX_IMAGE = 6 * 1024 * 1024
const invalid = 'Choose a single-frame PNG or WebP up to 6 MB and 4096 × 4096 pixels.'
const pngMagic = Buffer.from('89504e470d0a1a0a','hex')

// Inspect dimensions before handing local bytes to the decoder. Never pass it a URL or path.
function dimensions(buf) {
  check(Buffer.isBuffer(buf) && buf.length >= 30 && buf.length <= MAX_IMAGE, invalid)
  if (buf.subarray(0,8).equals(pngMagic) && buf.readUInt32BE(8) === 13 && buf.toString('latin1',12,16) === 'IHDR') {
    for (let at = 8; at + 12 <= buf.length; at += 12 + buf.readUInt32BE(at)) {
      const type = buf.toString('latin1', at + 4, at + 8)
      check(type !== 'acTL', invalid)
      if (type === 'IDAT') break
    }
    return [buf.readUInt32BE(16), buf.readUInt32BE(20)]
  }
  check(buf.toString('latin1', 0, 4) === 'RIFF' && buf.readUInt32LE(4) + 8 === buf.length
    && buf.toString('latin1', 8, 12) === 'WEBP', invalid)
  const kind = buf.toString('latin1',12,16)
  if (kind === 'VP8X' && !(buf[20] & 2)) return [1 + buf.readUIntLE(24,3), 1 + buf.readUIntLE(27,3)]
  if (kind === 'VP8L' && buf[20] === 47) {
    const bits = buf.readUInt32LE(21)
    return [(bits & 16383) + 1, ((bits >>> 14) & 16383) + 1]
  }
  if (kind === 'VP8 ') return [buf.readUInt16LE(26) & 16383, buf.readUInt16LE(28) & 16383]
  throw new InputError(invalid)
}

export async function normalizeImage(buf) {
  const [w, h] = dimensions(buf)
  check(w > 0 && h > 0 && Math.max(w,h) <= 4096, invalid)
  let image
  try { image = await loadImage(buf) } catch { throw new InputError(invalid) }
  check(image.width === w && image.height === h, invalid)
  const ratio = Math.min(1, 512 / Math.max(w,h))
  const canvas = createCanvas(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)))
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.encode('png')
}
