// Gera os ícones PNG do PWA a partir do PiggyBank oficial do Lucide
// (o mesmo desenho do sistema), sem dependência nova: rasteriza os
// traços por distância com supersampling e codifica PNG com o zlib
// do Node. Roda antes do vite build (ver package.json); os PNGs
// gerados em public/icons ficam fora do Git (.gitignore).
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons')
const BLUE = [37, 99, 235]
const WHITE = [255, 255, 255]

// ---- codificador PNG mínimo (RGBA, filtro 0) ----
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

// ---- PiggyBank (Lucide, viewBox 24) aproximado por segmentos ----
// Corpo: M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5
// V20a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-2h2v2a1 1 0 0 0 1 1h2a1 1 0 0 0
// 1-1v-4c1-.5 1.7-1 2-2h2a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-3V5c.2-.6.5-1 1-1z
// Focinho: M2 9v1c0 1.1.9 2 2 2h1 · Olho: M16 11h.01
function cubic(p0, p1, p2, p3, steps = 24) {
  const points = []
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps
    const u = 1 - t
    points.push([
      u ** 3 * p0[0] + 3 * u ** 2 * t * p1[0] + 3 * u * t ** 2 * p2[0] + t ** 3 * p3[0],
      u ** 3 * p0[1] + 3 * u ** 2 * t * p1[1] + 3 * u * t ** 2 * p2[1] + t ** 3 * p3[1]
    ])
  }
  return points
}
const BODY = [
  [19, 5],
  ...cubic([19, 5], [17.5, 5], [16.2, 6.4], [16, 7]),
  ...cubic([16, 7], [12.5, 5.5], [5, 6.7], [5, 12]),
  ...cubic([5, 12], [5, 13.8], [5, 15], [7, 16.5]),
  [7, 20], [8, 21], [10, 21], [11, 20], [11, 18], [13, 18], [13, 20],
  [14, 21], [16, 21], [17, 20], [17, 16],
  ...cubic([17, 16], [18, 15.5], [18.7, 15], [19, 14]),
  [21, 14], [22, 13], [22, 7], [21, 6], [18, 6], [18, 5],
  ...cubic([18, 5], [18.2, 4.4], [18.5, 4], [19, 4]),
  [19, 5]
]
const SNOUT = [[2, 9], [2, 10], [2.6, 11.4], [4, 12], [5, 12]]
const EYE = [16, 11]

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

function pigDistance(x, y) {
  let d = Math.hypot(x - EYE[0], y - EYE[1])
  for (const line of [BODY, SNOUT]) {
    for (let i = 0; i < line.length - 1; i += 1) {
      d = Math.min(d, distToSegment(x, y, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]))
    }
  }
  return d
}

/** Cor RGBA num ponto do viewBox 24. kind: normal | maskable | badge */
function sample(x, y, kind) {
  if (kind === 'badge') {
    // Badge monocromático transparente: só o porquinho branco.
    const px = 12 + (x - 12) / 0.92
    const py = 12 + (y - 12) / 0.92
    return pigDistance(px, py) <= 0.82 ? [...WHITE, 255] : [0, 0, 0, 0]
  }
  let px = x
  let py = y
  if (kind === 'maskable') {
    // Fundo cheio e desenho na zona segura central.
    px = 12 + (x - 12) / 0.66
    py = 12 + (y - 12) / 0.66
  } else {
    // Quadrado arredondado (rx proporcional) com respiro do desenho.
    const cx = Math.max(5.2, Math.min(18.8, x))
    const cy = Math.max(5.2, Math.min(18.8, y))
    if (Math.hypot(x - cx, y - cy) > 5.2) return [0, 0, 0, 0]
    px = 12 + (x - 12) / 0.8
    py = 12 + (y - 12) / 0.8
  }
  if (pigDistance(px, py) <= 0.8) return [...WHITE, 255]
  return [...BLUE, 255]
}

function render(size, kind) {
  const SS = 4
  const rgba = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          const vx = ((x + (sx + 0.5) / SS) / size) * 24
          const vy = ((y + (sy + 0.5) / SS) / size) * 24
          const [sr, sg, sb, sa] = sample(vx, vy, kind)
          r += sr * (sa / 255)
          g += sg * (sa / 255)
          b += sb * (sa / 255)
          a += sa
        }
      }
      const n = SS * SS
      const alpha = a / n
      const i = (y * size + x) * 4
      rgba[i] = alpha > 0 ? Math.round(r / n / (alpha / 255)) : 0
      rgba[i + 1] = alpha > 0 ? Math.round(g / n / (alpha / 255)) : 0
      rgba[i + 2] = alpha > 0 ? Math.round(b / n / (alpha / 255)) : 0
      rgba[i + 3] = Math.round(alpha)
    }
  }
  return encodePng(size, rgba)
}

mkdirSync(OUT, { recursive: true })
for (const [name, size, kind] of [
  ['icon-192.png', 192, 'normal'],
  ['icon-512.png', 512, 'normal'],
  ['icon-maskable-512.png', 512, 'maskable'],
  ['apple-touch-icon.png', 180, 'normal'],
  ['badge-96.png', 96, 'badge']
]) {
  writeFileSync(join(OUT, name), render(size, kind))
}
console.log('ícones do PWA gerados em public/icons')
