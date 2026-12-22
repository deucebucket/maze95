// Every texture is drawn here, pixel by pixel, at 64 or 128 px. No image files.
import * as THREE from 'three'

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const canvas = (w, h = w) => {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true })]
}
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`

function plot(ctx, w, h, fn) {
  const img = ctx.getImageData(0, 0, w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = fn(x, y)
    if (!c) continue
    const i = (y * w + x) * 4
    img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = c[3] ?? 255
  }
  ctx.putImageData(img, 0, 0)
}

// Text with hard pixel edges, so it matches the point-sampled walls.
function pixelText(ctx, text, x, y, size, color, { font = '"Courier New", monospace', bold = true, align = 'center' } = {}) {
  const { width, height } = ctx.canvas
  const [t, tc] = canvas(width, height)
  tc.font = `${bold ? 'bold ' : ''}${size}px ${font}`
  tc.textAlign = align; tc.textBaseline = 'middle'; tc.fillStyle = '#fff'
  tc.fillText(text, x, y)
  const d = tc.getImageData(0, 0, width, height)
  const col = new THREE.Color(color).convertLinearToSRGB()
  for (let i = 0; i < d.data.length; i += 4) {
    const on = d.data[i + 3] > 110
    d.data[i] = col.r * 255; d.data[i + 1] = col.g * 255; d.data[i + 2] = col.b * 255; d.data[i + 3] = on ? 255 : 0
  }
  tc.putImageData(d, 0, 0)
  ctx.drawImage(t, 0, 0)
}

// v picks one of many versions. Joints always line up, so any two sit side by side.
export const VARIETY = { brick: 14, rust: 10, floor: 9, ceiling: 7, stained: 14, door: 6, wood: 4 }
function brick(ctx, v = 0) {
  const s = 128, r = rng(95 + v * 101), rows = 10, bh = s / rows, bw = s / 4
  const warm = v ? r() * 16 - 8 : 0, spread = 26 + r() * 22
  const tint = Array.from({ length: rows * 5 }, () => [r() * spread - spread / 2 + warm, r() * 14 - 7])
  const kind = v < 6 ? '' : ['crack', 'chip', 'new', 'damp', 'gap', 'soot', 'crack', 'damp'][v - 6]
  const px = 24 + r() * 80, py = 24 + r() * 80, slope = r() - 0.5, odd = new Set(Array.from({ length: 5 }, () => Math.floor(r() * 40)))
  const walk = []
  for (let y = 0, x = px; y < s; y++) { x += (r() - 0.5) * 3 + slope; walk.push(x) }
  plot(ctx, s, s, (x, y) => {
    const row = Math.floor(y / bh), off = row % 2 ? bw / 2 : 0
    const bx = (x + off) % s, col = Math.floor(bx / bw), id = row * 4 + col
    const lx = Math.floor(bx - col * bw), ly = Math.floor(y - Math.ceil(row * bh)), n = r() * 22 - 11
    const far = Math.hypot(x - px, (y - py) * 0.8) + Math.sin(Math.atan2(y - py, x - px) * 4 + v) * 6
    let k = 1
    if (kind === 'damp' && far < 34) k = far > 30 ? 0.68 : 0.82
    if (kind === 'soot') k = 1 - Math.max(0, 1 - far / 52) * 0.6
    if (kind === 'crack' && y > 10 + v && y < 118 - v && Math.abs(x - walk[y]) < 1.1) return [40 + n, 24, 20]
    if (ly <= 0 || lx <= 1) return [(150 + n) * k, (142 + n) * k, (132 + n) * k]
    if (kind === 'gap' && id === [...odd][0]) return ly < 3 ? [14, 8, 8] : [34 + n, 22, 20]
    if (kind === 'chip' && odd.has(id) && lx + ly * 1.6 < 13 + (id % 5) * 2) return [176 + n, 128 + n, 106 + n]
    const [a, b] = tint[id]
    let w = a + n
    if (ly === 1 || lx === 2) w += 20
    if (ly >= bh - 2 || lx >= bw - 1) w -= 26
    if (r() < 0.03) w -= 30
    if (kind === 'new' && odd.has(id)) return [196 + w * 0.6, 112 + w * 0.5, 84 + w * 0.4]
    return [(158 + w) * k, (66 + w * 0.62 + b) * k, (46 + w * 0.5) * k]
  })
}
function concrete(ctx, v = 0) {
  const s = 64, r = rng(12 + v * 37), cracked = v % 3 === 0, spill = v % 4 === 3, cx = 12 + r() * 40, a = r() * 6, cy = 12 + r() * 40
  const y0 = r() * 24, y1 = y0 + 14 + r() * 26, tone = r() * 14 - 7
  plot(ctx, s, s, (x, y) => {
    const n = (r() + r()) * 17 - 17 + Math.sin(x * 0.2 + a) * Math.cos(y * 0.2 + a) * 4
    const crack = cracked && Math.abs(x - cx - Math.sin(y * 0.4 + a) * 4 - (y - 32) * (a / 6 - 0.5)) < 0.6 && y > y0 && y < y1
    const d = Math.hypot(x - cx, y - cy) + Math.sin(Math.atan2(y - cy, x - cx) * 3 + a) * 3
    const k = 132 + tone + n + (x === 0 || y === 0 ? -24 - tone : 0) - (crack ? 38 : 0) - (spill && d < 13 ? (d > 11 ? 26 : 15) : 0)
    return [k, k - 3, k - 10]
  })
}
function ceilingTile(ctx, stained, v = 0) {
  const s = 64, r = rng(33 + v * 53 + (stained ? 1000 : 0))
  // Each stain is its own set of overlapping puddles.
  const blobs = stained ? Array.from({ length: 1 + Math.floor(r() * 3) }, () => ({ x: 12 + r() * 40, y: 12 + r() * 40, r: 5 + r() * 14, n: 3 + Math.floor(r() * 5), a: r() * 6, w: 1 + r() * 3 })) : []
  const old = r(), special = stained ? '' : ['', '', '', '', 'vent', 'light', 'hole'][v]
  plot(ctx, s, s, (x, y) => {
    const e = x % 32 === 0 || y % 32 === 0, hi = x % 32 === 1 || y % 32 === 1, quad = x < 32 && y < 32
    let k = 206 + r() * 10 - 5
    if (r() < 0.04 + (v % 3) * 0.025) k -= 45
    if (e) k = 128; else if (hi) k = 232
    if (quad && !e && special === 'vent') { const q = x > 4 && x < 28 && y > 4 && y < 28; k = q ? (y % 4 < 2 ? 60 : 150) : 176 }
    if (quad && !e && special === 'light') return [250, 252, 236]
    if (quad && !e && special === 'hole') { const q = x < 3 || y < 3; return q ? [70, 68, 62] : [10 + r() * 8, 9, 10] }
    let best = 9
    for (const b of blobs) best = Math.min(best, (Math.hypot(x - b.x, y - b.y) + Math.sin(Math.atan2(y - b.y, x - b.x) * b.n + b.a) * b.w) / b.r)
    if (best < 1) { const q = (best > 0.85 ? 0.55 : best > 0.5 ? 0.8 : 0.72) + old * 0.08; return [k * q * 1.02, k * q * (0.78 + old * 0.1), k * q * (0.45 + old * 0.2)] }
    return [k, k, k - 6]
  })
}
function wood(ctx, v = 0) {
  const s = 128, r = rng(5 + v), tone = [0, -34, 22, -14][v] ?? 0
  plot(ctx, s, s, (x, y) => {
    const plank = Math.floor(x / 32), lx = x % 32
    const g = Math.sin((lx + Math.sin(y * 0.06 + plank * 3) * 4) * 1.1) * 13 + r() * 10
    const v = lx === 0 ? -55 : lx === 1 ? 16 : g + (plank % 2) * 8
    if (y > 118) return [74 + g * 0.4, 48, 30]
    return [150 + tone + v, 102 + tone * 0.8 + v * 0.8, 56 + tone * 0.6 + v * 0.55]
  })
}
function fabric(ctx, s = 128) {
  const r = rng(8)
  plot(ctx, s, s, (x, y) => {
    if (x < 3 || x > s - 4 || y < 4 || y > s - 9) return [96, 94, 90]
    const v = ((x + y) % 2) * 9 + r() * 16
    return [122 + v, 126 + v, 132 + v]
  })
}
function paper(ctx, x, y, w, h, color, lines = 0) {
  ctx.fillStyle = '#0005'; ctx.fillRect(x + 1, y + 1, w, h)
  ctx.fillStyle = color; ctx.fillRect(x, y, w, h)
  ctx.fillStyle = '#5a5a66'
  for (let i = 0; i < lines; i++) ctx.fillRect(x + 3, y + 4 + i * 4, w - 6 - (i * 7) % 9, 1)
}
const spatter = (ctx, seed, n, color) => {
  const r = rng(seed)
  ctx.fillStyle = color
  for (let i = 0; i < n; i++) {
    let x = Math.floor(r() * 128), len = 10 + r() * 90
    const top = Math.floor(r() * 50)
    for (let y = 0; y < len; y++) {
      if (r() < 0.1) x += r() < 0.5 ? -1 : 1
      const w = y < len * 0.35 ? 3 : y < len * 0.75 ? 2 : 1
      if (r() > y / len * 0.4) ctx.fillRect(x, top + y, w, 1)
    }
  }
}
const rust = (ctx, v = 0) => { brick(ctx, v); ctx.globalAlpha = 0.45 + (v % 4) * 0.08; spatter(ctx, 41 + v * 7, 4 + (v * 5) % 13, v % 3 ? '#3a1408' : '#40200c'); spatter(ctx, 77 + v * 3, 2 + (v * 3) % 8, '#1c0a06'); ctx.globalAlpha = 1 }

const WALLS = {
  brick, wood, rust,
  face(ctx) { // One brick with someone pressed into the mortar.
    brick(ctx)
    const d = '#5c2418', l = '#c98d76'
    ctx.fillStyle = '#a8543f'; ctx.fillRect(52, 53, 20, 22)
    ctx.fillStyle = l; ctx.fillRect(54, 55, 16, 1); ctx.fillRect(61, 60, 2, 6); ctx.fillRect(55, 66, 3, 1); ctx.fillRect(67, 66, 3, 1)
    ctx.fillStyle = d; ctx.fillRect(55, 59, 5, 3); ctx.fillRect(65, 59, 5, 3); ctx.fillRect(59, 69, 8, 3); ctx.fillRect(58, 68, 1, 1); ctx.fillRect(67, 68, 1, 1); ctx.fillRect(60, 66, 4, 1)
    ctx.fillStyle = '#e8d2c0'; ctx.fillRect(57, 60, 1, 1); ctx.fillRect(67, 60, 1, 1)
  },
  door(ctx, v = 0) {
    brick(ctx, v)
    ctx.fillStyle = '#5d5a54'; ctx.fillRect(30, 14, 68, 114)
    ctx.fillStyle = ['#9a8f7a', '#6f7f8c', '#7d5c40', '#6e8068', '#a08a50', '#8c8c8c'][v]; ctx.fillRect(34, 18, 60, 110)
    ctx.fillStyle = '#a89d88'; ctx.fillRect(34, 18, 60, 2); ctx.fillRect(34, 18, 2, 110)
    ctx.fillStyle = '#dfe6c8'; ctx.fillRect(74, 28, 13, 44)
    ctx.fillStyle = '#5d5a54'; for (let y = 28; y < 72; y += 6) ctx.fillRect(74, y, 13, 1)
    ctx.fillStyle = '#111'; ctx.fillRect(77, 40, 7, 8); ctx.fillRect(75, 48, 11, 24)
    ctx.fillStyle = '#d8c25a'; ctx.fillRect(82, 80, 6, 3)
    ctx.fillStyle = '#2b2b30'; ctx.fillRect(40, 34, 28, 11)
    pixelText(ctx, ['HR', '214', 'IT', '14', 'YOU', '???'][v], 54, 40, 10, '#ffffff')
  },
  window(ctx) {
    brick(ctx)
    ctx.fillStyle = '#77736a'; ctx.fillRect(20, 26, 88, 64)
    ctx.fillStyle = '#0b1230'; ctx.fillRect(24, 30, 80, 56)
    const r = rng(3)
    for (let b = 0; b < 7; b++) {
      const h = 14 + r() * 30, x = 24 + b * 11.5 | 0
      ctx.fillStyle = '#050812'; ctx.fillRect(x, 86 - h, 11, h)
      ctx.fillStyle = '#d9c36a'
      for (let i = 0; i < 6; i++) if (r() < 0.4) ctx.fillRect(x + 2 + (i % 2) * 5, 88 - h + (i >> 1) * 7, 2, 3)
    }
    ctx.fillStyle = '#77736a'; ctx.fillRect(62, 30, 3, 56)
    ctx.fillStyle = '#c9c4b2'; for (let y = 30; y < 50; y += 4) ctx.fillRect(24, y, 80, 2)
  },
  cubicle(ctx) {
    fabric(ctx)
    paper(ctx, 18, 22, 34, 42, '#e8e4d4', 8); paper(ctx, 64, 16, 24, 24, '#f0e060', 0); paper(ctx, 72, 52, 40, 30, '#dfe7ee', 5)
    pixelText(ctx, 'Q3?', 76, 29, 11, '#222222')
  },
  e404(ctx) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = '#c0c0c0'; ctx.fillRect(0, 0, 128, 14); ctx.fillStyle = '#000080'; ctx.fillRect(1, 1, 126, 7)
    pixelText(ctx, '404', 64, 46, 40, '#000000', { font: 'serif' })
    pixelText(ctx, 'Wall Not Found', 64, 76, 13, '#000000', { font: 'serif' })
    pixelText(ctx, 'You are not here.', 64, 98, 11, '#0000cc', { font: 'serif', bold: false })
    ctx.fillStyle = '#0000cc'; ctx.fillRect(24, 105, 80, 1)
  },
  static(ctx) { const r = rng(9); plot(ctx, 128, 128, () => { const v = r() * 255; return [v, v, v] }) },
  clouds(ctx) {
    const r = rng(21), puffs = Array.from({ length: 34 }, () => [r() * 128, 20 + r() * 88, 5 + r() * 15])
    plot(ctx, 128, 128, (x, y) => {
      const sx = x * 0.35 + 40 // stretched, like the wrong display mode
      let v = 0
      for (const [px, py, pr] of puffs) v += Math.max(0, 1 - Math.hypot(sx - px, (y - py) * 1.7) / pr)
      const q = Math.round(Math.min(1, v) * 5) / 5
      return [70 + 180 * q, 130 + 122 * q, 214 + 40 * q]
    })
    for (const y of [31, 32, 77, 101]) ctx.drawImage(ctx.canvas, 0, y, 128, 2, 9, y, 128, 2)
  },
  mirror(ctx) { // The back of your own head, at your own desk.
    ctx.fillStyle = '#15161a'; ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = '#22252c'; ctx.fillRect(0, 0, 128, 70)
    ctx.fillStyle = '#4b4438'; ctx.fillRect(0, 92, 128, 36)
    ctx.fillStyle = '#8f8a78'; ctx.fillRect(26, 22, 76, 64); ctx.fillStyle = '#6d6959'; ctx.fillRect(48, 86, 32, 8)
    const [b, bc] = canvas(128); brick(bc)
    ctx.drawImage(b, 32, 28, 64, 50)
    ctx.fillStyle = '#777'; ctx.beginPath(); ctx.moveTo(32, 78); ctx.lineTo(56, 56); ctx.lineTo(72, 56); ctx.lineTo(96, 78); ctx.fill()
    ctx.fillStyle = '#d7d7d0'; ctx.beginPath(); ctx.moveTo(32, 28); ctx.lineTo(56, 48); ctx.lineTo(72, 48); ctx.lineTo(96, 28); ctx.fill()
    plot(ctx, 128, 128, (x, y) => {
      const head = ((x - 64) / 17) ** 2 + ((y - 72) / 21) ** 2, ear = Math.hypot((Math.abs(x - 64) - 17), (y - 75) * 0.7) < 4
      const body = y > 96 && Math.abs(x - 64) < 14 + Math.min(32, (y - 94) * 2.3)
      if (head < 1) { const v = (x * 7 + y * 3) % 5 * 3; return head > 0.86 ? [92, 88, 84] : [34 + v, 25 + v, 20 + v] }
      if (ear) return [150, 108, 84]
      if (y > 88 && y < 99 && Math.abs(x - 64) < 9) return [138, 98, 76]
      if (body) return (x + y) % 7 === 0 ? [150, 156, 168] : [122, 130, 146]
      return null
    })
  },
  desk(ctx) {
    fabric(ctx)
    paper(ctx, 40, 24, 48, 48, '#f2e35a')
    pixelText(ctx, 'Finish', 64, 38, 13, '#1a1a4a'); pixelText(ctx, 'Q3', 64, 52, 13, '#1a1a4a'); pixelText(ctx, 'report', 64, 64, 12, '#1a1a4a')
    ctx.globalAlpha = 0.6; spatter(ctx, 4, 8, '#2c1008'); ctx.globalAlpha = 1
  },
  phone(ctx) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = '#d6cfb8'; ctx.fillRect(28, 50, 72, 52)
    ctx.fillStyle = '#ece6d2'; ctx.fillRect(18, 34, 92, 16); ctx.fillRect(18, 34, 20, 26); ctx.fillRect(90, 34, 20, 26)
    ctx.fillStyle = '#4a473e'; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) ctx.fillRect(48 + x * 12, 58 + y * 10, 8, 6)
    ctx.fillStyle = '#ff2020'; ctx.fillRect(88, 92, 6, 4)
    pixelText(ctx, 'ANSWER IT', 64, 116, 15, '#ff4040')
  },
  clock(ctx) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = '#3b2a1c'; ctx.fillRect(10, 36, 108, 52); ctx.fillStyle = '#120000'; ctx.fillRect(16, 42, 96, 40)
    pixelText(ctx, '2:14', 64, 64, 38, '#ff2a1a')
    pixelText(ctx, 'AM', 64, 104, 14, '#ff2a1a')
  },
  note(ctx) {
    ctx.fillStyle = '#0000aa'; ctx.fillRect(0, 0, 128, 128)
    const f = { align: 'left', bold: true }
    ctx.fillStyle = '#aaa'; ctx.fillRect(38, 10, 52, 13); pixelText(ctx, 'Maze95', 64, 17, 12, '#0000aa')
    ;['A fatal exception', 'has occurred in', 'EMPLOYEE.EXE at', '0002:14AM.', '', 'Report: unfinished', 'Press any key to', 'wake up _'].forEach((s, i) => pixelText(ctx, s, 5, 36 + i * 11, 11, '#ffffff', f))
  },
  bsodRed(ctx) {
    ctx.fillStyle = '#a00000'; ctx.fillRect(0, 0, 128, 128)
    ;['STOP 0x0000014', 'WAKE_UP_NOW', 'WAKE_UP_NOW', 'WAKE_UP_NOW', 'IRQL_NOT_AWAKE', 'q3report.xls', 'WAKE_UP_NOW', 'WAKE_UP_NOW', '2:14 2:14 2:14'].forEach((s, i) => pixelText(ctx, s, 4, 12 + i * 13, 12, '#ffffff', { align: 'left' }))
  },
}
const graffiti = (lines, size) => (ctx) => {
  rust(ctx)
  lines.forEach((l, i) => {
    const y = 64 + (i - (lines.length - 1) / 2) * (size + 6)
    pixelText(ctx, l, 65, y + 1, size, '#1a0503'); pixelText(ctx, l, 64, y, size, '#efe6d2')
  })
}
WALLS.gWake = graffiti(['WAKE', 'UP'], 42)
WALLS.gWork = graffiti(['STILL', 'AT', 'WORK'], 32)
WALLS.gTurn = graffiti(["DON'T", 'TURN', 'AROUND'], 30)

const RAT = [
  '................................',
  '..............kk................',
  '.............kppk...kkkk........',
  '......kk.....kpgkkkkggggkkk.....',
  '.....kppkkkkkkggggggggggggdkk...',
  '....kkpgggggkgggggggggggggggdk..',
  '...kggggggggggggggggggggggggddk.',
  '..kggwkgggggggglggggggggggggdddk',
  '.kgggkkggggglllllggggggggggdddkk',
  'pkggggggggglllllllgggggggggdddkp',
  'kkkgggwgkkglllllllllggggggdddk.p',
  '..kkkkkk..kkllllllllkkggdddkk..p',
  '...........kpkkkkkkkk.kppkk...pp',
  '..........kppk.......kpppk..ppp.',
  '...........kk.........kkk.ppp...',
  '................................',
]
const RAT_FRONT = [
  '................',
  '..kkk......kkk..',
  '.kpppk....kpppk.',
  '.kppppkkkkppppk.',
  '..kppggggggppk..',
  '...kggggggggk...',
  '..kggwkggwkggk..',
  '..kggkkggkkggk..',
  '..kggggggggggk..',
  '..dkggglllggkd..',
  '.dggkgkppkgkggd.',
  '.dgggkgkkgkgggd.',
  'dggglllwwlllgggd',
  'dgggllllllllgggd',
  '.dggllllllllggd.',
  '..kppkkkkkkppk..',
]
const PAL = { k: '#1c1714', g: '#7c736b', d: '#59514a', l: '#a59b90', p: '#d58f8a', w: '#ffffff' }
function ascii(rows) {
  const [c, ctx] = canvas(rows[0].length, rows.length)
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (PAL[ch]) { ctx.fillStyle = PAL[ch]; ctx.fillRect(x, y, 1, 1) } }))
  return c
}

function eye(openness, asleep) {
  const [c, ctx] = canvas(64)
  const lid = 15 * openness
  plot(ctx, 64, 64, (x, y) => {
    const dx = x - 31.5, dy = y - 31.5, k = 1 - (dx / 29) ** 2
    if (k <= 0) return null
    const shape = Math.sqrt(k)
    if (Math.abs(dy) > 17 * shape) return null
    if (Math.abs(dy) > lid * shape) return Math.abs(Math.abs(dy) - lid * shape) < 1.6 ? [60, 20, 20] : asleep ? [150, 112, 96] : [204, 146, 122]
    const r = Math.hypot(dx, dy)
    if (r < 4.5) return [0, 0, 0]
    if (Math.hypot(dx + 4, dy + 4) < 2.5) return [255, 255, 255]
    if (r < 11) return (Math.floor(Math.atan2(dy, dx) * 5) & 1) ? [0, 128, 128] : [0, 170, 170]
    if (Math.abs(Math.sin(dx * 0.7 + dy * 0.35)) < 0.09 && r > 14) return [220, 60, 60]
    return [244, 240, 226]
  })
  return c
}
function logo(text) {
  const [c, ctx] = canvas(128, 64)
  ctx.strokeStyle = '#d8d8e8'; ctx.lineWidth = 3
  ctx.beginPath(); ctx.ellipse(64, 32, 58, 21, -0.12, 0.35, 5.9); ctx.stroke()
  pixelText(ctx, text, 65, 34, 31, '#202040', { font: 'Arial, sans-serif' })
  pixelText(ctx, text, 63, 32, 31, '#ffffff', { font: 'Arial, sans-serif' })
  const d = ctx.getImageData(0, 0, 128, 64)
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 120 ? 255 : 0
  ctx.putImageData(d, 0, 0)
  return c
}
function sign(text) {
  const [c, ctx] = canvas(64, 24)
  ctx.fillStyle = '#c0c0c0'; ctx.fillRect(0, 0, 64, 24)
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 63, 1); ctx.fillRect(0, 0, 1, 23)
  ctx.fillStyle = '#000'; ctx.fillRect(0, 23, 64, 1); ctx.fillRect(63, 0, 1, 24)
  ctx.fillStyle = '#808080'; ctx.fillRect(1, 22, 62, 1); ctx.fillRect(62, 1, 1, 22)
  ;[['#d03020', 6, 5], ['#30a040', 13, 5], ['#2050c0', 6, 12], ['#e0c020', 13, 12]].forEach(([f, x, y]) => { ctx.fillStyle = f; ctx.fillRect(x, y, 6, 6) })
  pixelText(ctx, text, 41, 13, 15, '#000000', { font: 'Arial, sans-serif' })
  return c
}
function shade() {
  const [c, ctx] = canvas(32, 96)
  plot(ctx, 32, 96, (x, y) => {
    const dx = Math.abs(x - 15.5)
    const hit = (dx / 5) ** 2 + ((y - 9) / 8) ** 2 < 1 || (y >= 15 && y < 20 && dx < 2) || (y >= 19 && y < 54 && dx < 8 - Math.max(0, y - 30) * 0.12) ||
      (y >= 21 && y < 72 && dx > 8 && dx < 11.5) || (y >= 54 && dx > 0.8 && dx < 6)
    return hit ? [0, 0, 0] : null
  })
  return c
}
function print() {
  const [c, ctx] = canvas(8)
  ctx.fillStyle = '#1d0f0b'; [[1, 1], [2, 2], [1, 4], [2, 3], [5, 3], [6, 4], [5, 6], [6, 5]].forEach(([x, y]) => ctx.fillRect(x, y, 1, 1))
  return c
}

export function toTexture(c, repeat = true) {
  const t = new THREE.CanvasTexture(c)
  t.magFilter = t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

const cache = new Map()
const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key) }
export const wallTexture = (name, v = 0) => memo(`w:${name}:${v}`, () => { const [c, ctx] = canvas(128); WALLS[name](ctx, v); return toTexture(c) })
export const floorTexture = (v = 0) => memo(`floor:${v}`, () => { const [c, ctx] = canvas(64); concrete(ctx, v); return toTexture(c) })
export const ceilingTexture = (stained, v = 0) => memo(`ceil:${stained}:${v}`, () => { const [c, ctx] = canvas(64); ceilingTile(ctx, stained, v); return toTexture(c) })
export const scrawlTexture = (text) => memo(`scrawl:${text}`, () => {
  const [c, ctx] = canvas(128, 64), size = Math.min(26, Math.floor(200 / text.length))
  pixelText(ctx, text, 65, 33, size, '#140403'); pixelText(ctx, text, 64, 32, size, '#efe6d2')
  return toTexture(c, false)
})
export const logoTexture = (text) => memo(`logo:${text}`, () => toTexture(logo(text), false))
export const signTexture = (text) => memo(`sign:${text}`, () => toTexture(sign(text), false))
export const eyeTextures = () => memo('eye', () => [toTexture(eye(0.02, true), false), ...[0.05, 0.4, 0.75, 1].map((o) => toTexture(eye(o, false), false))])
export const sprite = (name) => memo(`s:${name}`, () => toTexture({ rat: () => ascii(RAT), ratFront: () => ascii(RAT_FRONT), shade, print }[name](), false))
