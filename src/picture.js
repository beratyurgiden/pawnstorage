// A square picture in 16 colours, laid out so that one game holds one tile of 16 by 8 dots.
// The first piece holds the size and the colours; tiles follow, row by row.
import { SIZE } from './parcel.js'

export const SIZES = [32, 64, 96, 128]
export const TILE = { w: 16, h: 8 }
const COLOURS = 16

const light = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b
const far = (a, b) => (a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11
const nearest = (c, colours) => {
  let best = 0, least = Infinity
  colours.forEach((p, i) => { const d = far(c, p); if (d < least) { least = d; best = i } })
  return best
}

// Sixteen colours that suit the picture: start far apart, then settle in the middle of what is near.
function pick (dots) {
  const colours = [dots.reduce((a, b) => light(b) < light(a) ? b : a)]
  while (colours.length < COLOURS) {
    let next = dots[0], most = -1
    for (const d of dots) {
      const away = Math.min(...colours.map(c => far(c, d)))
      if (away > most) { most = away; next = d }
    }
    colours.push(next)
  }
  for (let turn = 0; turn < 12; turn++) {
    const sums = colours.map(() => [0, 0, 0, 0])
    for (const d of dots) {
      const s = sums[nearest(d, colours)]
      for (let k = 0; k < 3; k++) s[k] += d[k]
      s[3]++
    }
    sums.forEach((s, i) => { if (s[3]) colours[i] = [0, 1, 2].map(k => Math.round(s[k] / s[3])) })
  }
  return colours.sort((a, b) => light(a) - light(b))
}

// rgba: size * size * 4 values, as a canvas gives them. See-through parts must be filled in already.
export function packPicture (rgba, size) {
  if (!SIZES.includes(size)) throw new Error('Unknown size')
  const dots = Array.from({ length: size * size }, (_, i) => [rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]])
  const colours = pick(dots)
  const out = new Uint8Array(SIZE + size * size / 2)
  out[0] = size
  colours.forEach((c, i) => out.set(c, 1 + i * 3))
  dots.forEach((d, i) => {
    const x = i % size, y = Math.floor(i / size)
    const tile = Math.floor(y / TILE.h) * (size / TILE.w) + Math.floor(x / TILE.w)
    const at = (y % TILE.h) * TILE.w + x % TILE.w
    out[SIZE + tile * SIZE + (at >> 1)] |= nearest(d, colours) << (at & 1 ? 0 : 4)
  })
  return out
}

export const sizeFor = count => SIZES.find(s => s * s / 2 / SIZE + 1 === count)

// Draws what is there. Lost tiles stay see-through; without the colours it comes out in greys.
export function drawPicture (pieces, count) {
  const size = sizeFor(count)
  if (!size) return null
  const head = pieces.get(0)
  const rgba = new Uint8ClampedArray(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const x = i % size, y = Math.floor(i / size)
    const tile = pieces.get(1 + Math.floor(y / TILE.h) * (size / TILE.w) + Math.floor(x / TILE.w))
    if (!tile) continue
    const at = (y % TILE.h) * TILE.w + x % TILE.w
    const c = tile[at >> 1] >> (at & 1 ? 0 : 4) & 15
    rgba.set(head ? head.subarray(1 + c * 3, 4 + c * 3) : [c * 17, c * 17, c * 17], i * 4)
    rgba[i * 4 + 3] = 255
  }
  return { size, rgba }
}
