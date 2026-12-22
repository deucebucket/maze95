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
export const VARIETY = { brick: 14, rust: 10, floor: 9, ceiling: 7, stained: 14, door: 6, wood: 4, deep: 5 }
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

// Something very old, all eyes and arms.
function elder() {
  const [c, ctx] = canvas(96, 96), r = rng(66)
  for (let i = 0; i < 11; i++) { // arms
    let x = 48 + (i - 5) * 4, y = 44, a = (i - 5) * 0.32 + 1.57 + (i % 2 ? 0 : 2.6)
    for (let k = 0; k < 44; k++) { x += Math.cos(a) * 1.3; y += Math.sin(a) * 1.3; a += Math.sin(k * 0.16 + i) * 0.11; const w = 8 * (1 - k / 46) + 1; ctx.fillStyle = k % 5 === 0 ? '#2c5a4c' : '#10241f'; ctx.fillRect(x - w / 2, y - w / 2, w, w) }
  }
  for (let i = 0; i < 26; i++) { ctx.fillStyle = ['#0c1c18', '#142e28', '#1a3a32'][i % 3]; ctx.beginPath(); ctx.ellipse(48 + (r() - 0.5) * 34, 40 + (r() - 0.5) * 40, 8 + r() * 10, 8 + r() * 12, 0, 0, 7); ctx.fill() }
  ctx.fillStyle = '#050a08'; ctx.fillRect(34, 52, 28, 9); ctx.fillStyle = '#d8d0a0'; for (let i = 0; i < 7; i++) { ctx.fillRect(35 + i * 4, 52, 2, 4 - (i % 2)); ctx.fillRect(37 + i * 4, 58, 2, 3) }
  for (const [x, y, s] of [[48, 30, 8], [35, 38, 4], [62, 36, 5], [40, 20, 3], [57, 20, 4], [30, 26, 3], [68, 26, 3], [49, 45, 3]]) { ctx.fillStyle = '#e8d850'; ctx.fillRect(x - s, y - s / 2, s * 2, s); ctx.fillRect(x - s / 2, y - s * 0.8, s, s * 1.6); ctx.fillStyle = '#000'; ctx.fillRect(x - s / 5, y - s * 0.7, Math.max(1, s / 2.5), s * 1.4) }
  return c
}
// A hole in the floor that goes further than it should.
function pit() {
  const [c, ctx] = canvas(64)
  plot(ctx, 64, 64, (x, y) => {
    const dx = x - 31.5, dy = y - 31.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), edge = 27 + Math.sin(a * 5) * 2.4 + Math.sin(a * 11) * 1.4
    if (d > edge) return null
    if (d > edge - 3) return [120, 190, 150]
    const v = Math.max(0, Math.sin(a * 3 + d * 0.42)) * (d / 30)
    return d < 5 ? [200, 230, 120] : [v * 40, 14 + v * 110, 12 + v * 80]
  })
  return c
}

// ---------- One sheet of small pictures shared by every object ----------
const SHEET = 9, CELL = 64
const T = (ctx, s, x, y, size, col, o) => pixelText(ctx, s, x, y, size, col, o)
const fill = (ctx, col, x = 0, y = 0, w = 64, h = 64) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h) }
const disc = (ctx, col, x, y, a, b = a) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, a, b, 0, 0, 7); ctx.fill() }
const line = (ctx, col, w, ...p) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); p.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.stroke() }
const grain = (ctx, seed, lo, hi, fn = () => 0) => { const r = rng(seed); plot(ctx, 64, 64, (x, y) => { const v = lo + r() * (hi - lo) + fn(x, y); return [v, v, v] }) }
const rim = (ctx) => { ctx.strokeStyle = '#00000088'; ctx.lineWidth = 4; ctx.strokeRect(0, 0, 64, 64) } // every edge drawn in, so shapes read from afar
const ART = {
  plain: (c) => { grain(c, 1, 236, 255); rim(c) },
  smooth: (c) => grain(c, 2, 238, 255),
  glow: (c) => fill(c, '#fff'),
  wood: (c) => { grain(c, 3, 205, 235, (x, y) => Math.sin(y * 0.8 + Math.sin(x * 0.09) * 3) * 24); rim(c) },
  metal: (c) => { grain(c, 4, 225, 240, (x) => (x % 16 === 0 ? -30 : 0)); rim(c) },
  cloth: (c) => { grain(c, 5, 205, 245, (x, y) => ((x + y) % 4 < 2 ? 8 : -16)); rim(c) },
  skin: (c) => grain(c, 7, 225, 255, (x, y) => Math.sin(x * 0.4) * Math.sin(y * 0.3) * 10),
  finger: (c) => { grain(c, 8, 232, 252); for (const y of [20, 40]) { fill(c, '#a08070', 6, y, 52, 2); fill(c, '#a08070', 12, y + 4, 40, 1) } rim(c) },
  palm: (c) => { grain(c, 9, 232, 252); line(c, '#a07060', 2, [8, 20], [26, 30], [54, 26]); line(c, '#a07060', 2, [8, 32], [30, 40], [50, 58]); line(c, '#a07060', 2, [22, 6], [18, 30], [26, 60]); rim(c) },
  hair: (c) => grain(c, 10, 170, 250, (x) => (x % 6 < 2 ? -50 : 0)),
  veins: (c) => { fill(c, '#fff'); const r = rng(4); for (let i = 0; i < 14; i++) { let x = r() * 64, y = r() * 64; const p = [[x, y]]; for (let k = 0; k < 5; k++) p.push([x += (r() - 0.5) * 18, y += (r() - 0.5) * 18]); line(c, '#d86060', 1, ...p) } },
  flesh: (c) => grain(c, 11, 190, 250, (x, y) => Math.sin(x * 0.7 + Math.sin(y * 0.3) * 2) * 26),
  crumple: (c) => { grain(c, 12, 240, 255); const r = rng(8); for (let i = 0; i < 16; i++) line(c, i % 2 ? '#888' : '#bbb', 2, [r() * 64, r() * 64], [r() * 64, r() * 64]) },
  mesh: (c) => { fill(c, '#fff'); for (let i = 0; i < 64; i += 8) { fill(c, '#555', i, 0, 3, 64); fill(c, '#555', 0, i, 64, 3) } },
  vent: (c) => { fill(c, '#eee'); for (let y = 6; y < 60; y += 8) fill(c, '#333', 5, y, 54, 4); rim(c) },
  coat: (c) => { grain(c, 15, 215, 245, (x, y) => ((x + y) % 4 < 2 ? 6 : -10)); line(c, '#222', 3, [32, 14], [32, 64]); line(c, '#222', 3, [18, 0], [32, 18], [46, 0]); for (const y of [26, 38, 50]) disc(c, '#f0d060', 38, y, 2.5); fill(c, '#333', 6, 40, 14, 3); fill(c, '#333', 46, 40, 14, 3); rim(c) },
  suit: (c) => { fill(c, '#fff'); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(22, 0); c.lineTo(42, 0); c.lineTo(32, 34); c.fill(); fill(c, '#222', 0, 0, 20, 64); fill(c, '#222', 44, 0, 20, 64); rim(c) },
  blank: (c) => { grain(c, 16, 220, 245); disc(c, '#6a5a50', 16, 24, 5, 3); disc(c, '#6a5a50', 48, 24, 5, 3) },
  mug: (c) => { fill(c, '#fff'); fill(c, '#4080c0', 0, 6, 64, 5); fill(c, '#4080c0', 0, 53, 64, 5); T(c, '#1', 32, 32, 30, '#c02020') },
  // Pictures
  screen: (c) => { fill(c, '#04201c'); ['C:\\>MAZE95', '', 'still', 'there? _'].forEach((s, i) => T(c, s, 5, 12 + i * 13, 11, '#50ffa8', { align: 'left' })); c.strokeStyle = '#000'; c.lineWidth = 4; c.strokeRect(0, 0, 64, 64) },
  keypad: (c) => { fill(c, '#2a1010'); '123456789*0#'.split('').forEach((n, i) => { const x = 5 + (i % 3) * 19, y = 4 + Math.floor(i / 3) * 15; fill(c, '#f4f0e0', x, y, 16, 12); T(c, n, x + 8, y + 7, 12, '#101010') }) },
  drawer: (c) => { grain(c, 18, 220, 240, (x, y) => Math.sin(y * 0.8) * 14); rim(c); fill(c, '#40301c', 20, 26, 24, 9); fill(c, '#f0d880', 21, 25, 22, 6) },
  file: (c) => { grain(c, 19, 228, 242); rim(c); fill(c, '#fff', 18, 10, 28, 14); T(c, 'A-Z', 32, 18, 12, '#202020'); fill(c, '#303830', 20, 38, 24, 10); fill(c, '#e0e8e0', 21, 37, 22, 6) },
  text: (c) => { fill(c, '#fdfaf0'); fill(c, '#223', 8, 7, 30, 5); for (let y = 18; y < 58; y += 6) fill(c, '#667', 8, y, 30 + (y * 7) % 20, 2); c.strokeStyle = '#998'; c.lineWidth = 2; c.strokeRect(0, 0, 64, 64) },
  clock: (c) => { disc(c, '#fbf7ea', 32, 32, 31); for (let i = 0; i < 12; i++) { const a = i * 0.5236; line(c, '#111', i % 3 ? 2 : 4, [32 + Math.sin(a) * 25, 32 - Math.cos(a) * 25], [32 + Math.sin(a) * 30, 32 - Math.cos(a) * 30]) } T(c, '12', 32, 14, 11, '#111'); T(c, '6', 32, 51, 11, '#111'); T(c, '3', 50, 32, 11, '#111'); T(c, '9', 14, 32, 11, '#111'); const h = (a, l, w, k) => line(c, k, w, [32, 32], [32 + Math.sin(a) * l, 32 - Math.cos(a) * l]); h(1.17, 14, 5, '#111'); h(1.466, 22, 3, '#111'); h(3.9, 24, 1.5, '#d02020'); disc(c, '#d02020', 32, 32, 3) },
  tower: (c) => { fill(c, '#d8cfb4'); fill(c, '#2a2a28', 8, 5, 48, 7); fill(c, '#888', 12, 8, 40, 1); fill(c, '#b8af94', 8, 15, 48, 6); fill(c, '#2a2a28', 14, 17, 36, 2); disc(c, '#807860', 32, 31, 6); fill(c, '#30ff60', 14, 30, 4, 3); fill(c, '#ffa020', 46, 30, 4, 3); for (let y = 42; y < 60; y += 4) fill(c, '#6a6450', 8, y, 48, 2); rim(c) },
  keys: (c) => { fill(c, '#8a8270'); for (let r = 0; r < 5; r++) for (let i = 0; i < 11; i++) if (r < 4 || i < 2 || i > 8) fill(c, i > 8 || !r ? '#c8c0a4' : '#fbf6e4', 1 + i * 5.7 + (r % 2), 2 + r * 12.4, 4.6, 9.6); fill(c, '#fbf6e4', 13, 52, 38, 9) },
  speaker: (c) => { fill(c, '#2a2622'); for (const [y, s] of [[18, 11], [44, 17]]) { disc(c, '#55504a', 32, y, s, s * 0.8); disc(c, '#141210', 32, y, s * 0.8, s * 0.62); disc(c, '#8a8478', 32, y, s * 0.35, s * 0.28) } rim(c) },
  tv: (c) => { const r = rng(21); plot(c, 64, 64, () => { const v = 60 + r() * 150; return [v, v, v + 10] }); c.globalAlpha = 0.75; disc(c, '#101418', 32, 28, 13, 16); fill(c, '#101418', 12, 46, 40, 18); c.globalAlpha = 1; c.strokeStyle = '#1a140c'; c.lineWidth = 6; c.strokeRect(0, 0, 64, 64) },
  dials: (c) => { fill(c, '#c8b890'); disc(c, '#222', 32, 14, 16, 8); fill(c, '#fff', 30, 7, 4, 7); disc(c, '#222', 32, 34, 16, 8); fill(c, '#fff', 36, 31, 12, 3); for (let y = 46; y < 62; y += 4) fill(c, '#443820', 8, y, 48, 2) },
  face: (c) => { for (const x of [16, 48]) { disc(c, '#6a4a3c', x, 23, 11, 7); disc(c, '#fff', x, 24, 9, 5); disc(c, '#304860', x, 24, 4, 5); disc(c, '#000', x, 24, 2, 3) } line(c, '#3a261a', 4, [5, 13], [25, 11]); line(c, '#3a261a', 4, [39, 11], [59, 13]); disc(c, '#7a2028', 32, 51, 15, 5); fill(c, '#f8f4e8', 20, 48, 24, 4); for (let x = 24; x < 44; x += 4) fill(c, '#888', x, 48, 1, 4); fill(c, '#a07060', 28, 40, 2, 2); fill(c, '#a07060', 35, 40, 2, 2) },
  iris: (c) => { disc(c, '#102830', 32, 32, 31); disc(c, '#30a0a8', 32, 32, 28); for (let i = 0; i < 24; i++) line(c, i % 2 ? '#80e0d8' : '#187078', 2, [32, 32], [32 + Math.cos(i * 0.262) * 27, 32 + Math.sin(i * 0.262) * 27]); disc(c, '#000', 32, 32, 14); disc(c, '#fff', 23, 21, 6) },
  teeth: (c) => { disc(c, '#1a0008', 32, 32, 32, 30); for (let i = 0; i < 7; i++) { const x = 5 + i * 8, h = 13 - Math.abs(i - 3) * 2; fill(c, '#fff8e0', x, 7 + Math.abs(i - 3) * 3, 7, h); fill(c, '#f0e4c0', x, 57 - Math.abs(i - 3) * 3 - h * 0.8, 7, h * 0.8) } disc(c, '#e05878', 32, 44, 13, 6) },
  sticky: (c) => { fill(c, '#f8ec70'); fill(c, '#e4d250', 0, 0, 64, 9); T(c, 'Q3', 32, 24, 22, '#202060'); T(c, 'tonight', 32, 42, 13, '#202060'); line(c, '#c02020', 3, [10, 54], [54, 52]) },
  timecard: (c) => { fill(c, '#f8f0d4'); fill(c, '#b83028', 0, 0, 64, 12); T(c, 'ROOM 14', 32, 6, 11, '#fff'); for (let i = 0; i < 4; i++) { fill(c, '#a89878', 0, 22 + i * 11, 64, 1); T(c, 'MTWT'[i], 8, 17 + i * 11, 10, '#222'); fill(c, '#335', 18, 15 + i * 11, 16, 4); if (i < 3) fill(c, '#335', 42, 15 + i * 11, 16, 4) } },
  slip: (c) => { fill(c, '#f8b0c0'); T(c, 'WHILE YOU', 32, 8, 11, '#701020'); T(c, 'WERE OUT', 32, 19, 11, '#701020'); for (let y = 30; y < 62; y += 8) { fill(c, '#a04050', 5, y + 5, 54, 1); fill(c, '#203080', 8, y, 20 + (y * 5) % 26, 3) } },
  tape: (c) => { fill(c, '#30303a'); fill(c, '#f4ecd0', 5, 5, 54, 34); fill(c, '#d04830', 5, 5, 54, 7); T(c, 'MSG 1', 32, 18, 11, '#222'); fill(c, '#181820', 14, 24, 36, 13); for (const x of [21, 43]) { disc(c, '#fff', x, 30, 5); disc(c, '#181820', x, 30, 2) } fill(c, '#50505a', 14, 48, 36, 16) },
  disk: (c) => { fill(c, '#2848a0'); fill(c, '#c8ccd4', 16, 0, 32, 20); fill(c, '#2848a0', 36, 3, 7, 14); fill(c, '#fbf8ec', 8, 27, 48, 37); fill(c, '#d03828', 8, 27, 48, 5); T(c, 'ROOM14', 32, 41, 12, '#222'); fill(c, '#889', 14, 50, 36, 2); fill(c, '#889', 14, 56, 28, 2) },
  recycle: (c) => { fill(c, '#c4d4dc'); c.save(); c.translate(32, 34); for (let i = 0; i < 3; i++) { c.rotate(2.094); c.fillStyle = '#108030'; c.beginPath(); c.moveTo(-13, -24); c.lineTo(6, -24); c.lineTo(6, -31); c.lineTo(19, -19); c.lineTo(6, -8); c.lineTo(6, -15); c.lineTo(-13, -15); c.fill() } c.restore() },
  error: (c) => { fill(c, '#c0c0c0'); fill(c, '#fff', 0, 0, 64, 2); fill(c, '#fff', 0, 0, 2, 64); fill(c, '#404040', 0, 62, 64, 2); fill(c, '#404040', 62, 0, 2, 64); fill(c, '#000090', 3, 3, 58, 12); T(c, 'Error', 20, 9, 11, '#fff'); fill(c, '#c0c0c0', 51, 4, 9, 9); T(c, 'x', 55, 8, 11, '#000'); disc(c, '#e01010', 14, 30, 9); line(c, '#fff', 3, [10, 26], [18, 34]); line(c, '#fff', 3, [18, 26], [10, 34]); fill(c, '#222', 28, 24, 30, 3); fill(c, '#222', 28, 31, 24, 3); fill(c, '#222', 28, 38, 28, 3); fill(c, '#404040', 20, 46, 25, 13); fill(c, '#dcdcdc', 20, 46, 23, 11); T(c, 'OK', 32, 52, 11, '#000') },
  cursor: (c) => { const p = [[8, 2], [8, 50], [20, 40], [29, 61], [38, 57], [29, 37], [46, 37]], path = () => { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath() }; c.fillStyle = '#000'; c.strokeStyle = '#000'; c.lineWidth = 8; path(); c.stroke(); c.fill(); c.fillStyle = '#fff'; path(); c.fill() },
  cardBack: (c) => { fill(c, '#fff'); fill(c, '#1830a0', 5, 4, 54, 56); for (let i = 0; i < 40; i++) disc(c, i % 2 ? '#80a0f0' : '#f0f4ff', 10 + (i % 7) * 7.5, 9 + Math.floor(i / 7) * 9, 2) },
  king: (c) => { fill(c, '#fff'); T(c, 'K', 9, 11, 17, '#c01818'); T(c, 'K', 55, 54, 17, '#c01818'); disc(c, '#c01818', 7, 23, 4); disc(c, '#c01818', 13, 23, 4); c.fillStyle = '#c01818'; c.beginPath(); c.moveTo(3, 25); c.lineTo(17, 25); c.lineTo(10, 33); c.fill(); fill(c, '#f0c020', 21, 10, 24, 8); for (const x of [21, 31, 41]) fill(c, '#f0c020', x, 5, 4, 7); disc(c, '#f0c8a0', 33, 27, 10, 11); fill(c, '#000', 27, 24, 4, 3); fill(c, '#000', 35, 24, 4, 3); disc(c, '#704020', 33, 35, 8, 5); fill(c, '#2030a0', 18, 40, 30, 20); fill(c, '#f0c020', 30, 40, 5, 20); line(c, '#888', 4, [50, 16], [50, 44]) },
  cd: (c) => { for (let r = 31; r > 9; r--) for (let i = 0; i < 40; i++) { const a = i * 0.157; c.fillStyle = `hsl(${(i * 27 + r * 4) % 360} ${i % 10 < 4 ? 80 : 12}% ${i % 10 < 4 ? 72 : 84}%)`; c.fillRect(32 + Math.cos(a) * r - 2, 32 + Math.sin(a) * r - 2, 5, 5) } disc(c, '#e8ecf4', 32, 32, 10); c.globalCompositeOperation = 'destination-out'; disc(c, '#000', 32, 32, 5); c.globalCompositeOperation = 'source-over'; T(c, '500 HOURS', 32, 16, 9, '#101060'); T(c, 'FREE', 32, 50, 12, '#c01010') },
  software: (c) => { fill(c, '#1838a0'); for (let y = 0; y < 30; y++) fill(c, rgb(20 + y * 4, 60 + y * 4, 170 + y * 2), 0, 14 + y, 64, 1); disc(c, '#fff', 14, 36, 10, 5); disc(c, '#fff', 46, 32, 13, 5); [['#e03020', 21, 18], ['#30b040', 33, 18], ['#2060e0', 21, 30], ['#f0c820', 33, 30]].forEach(([k, x, y]) => fill(c, k, x, y, 10, 10)); T(c, 'MAZE 95', 32, 8, 14, '#fff'); fill(c, '#f0c820', 0, 48, 64, 16); T(c, 'CD-ROM', 32, 56, 13, '#101010'); c.strokeStyle = '#0a1850'; c.lineWidth = 3; c.strokeRect(0, 0, 64, 64) },
  modem: (c) => { fill(c, '#38383e'); T(c, '28.8', 12, 34, 13, '#fff'); for (let i = 0; i < 6; i++) disc(c, i % 3 ? '#ff3020' : '#40ff50', 29 + i * 6, 32, 2.4, 11) },
  pager: (c) => { fill(c, '#26262e'); fill(c, '#a8c060', 6, 8, 52, 28); T(c, '2:14', 32, 23, 21, '#101808'); disc(c, '#e03020', 14, 50, 6, 8); disc(c, '#e8e8e8', 32, 50, 6, 8); disc(c, '#e8e8e8', 50, 50, 6, 8) },
  vhs: (c) => { fill(c, '#202026'); fill(c, '#f4ecd8', 16, 6, 32, 26); fill(c, '#e06020', 16, 6, 32, 6); T(c, 'DO NOT', 32, 18, 9, '#222'); T(c, 'WATCH', 32, 27, 9, '#222'); for (const x of [13, 51]) { disc(c, '#f8f8f8', x, 46, 9, 13); disc(c, '#202026', x, 46, 4, 6) } fill(c, '#484852', 24, 38, 16, 18) },
  boombox: (c) => { fill(c, '#6a707c'); for (const x of [14, 50]) { disc(c, '#16161a', x, 38, 13, 23); disc(c, '#4a4a54', x, 38, 9, 16); disc(c, '#c8ccd4', x, 38, 3.5, 6) } fill(c, '#e8e4c8', 4, 3, 56, 8); fill(c, '#e03020', 38, 2, 2, 10); fill(c, '#202028', 27, 28, 10, 20); fill(c, '#a8b0c0', 28, 32, 8, 11); for (let i = 0; i < 4; i++) fill(c, '#d8dce4', 27 + i * 2.7, 52, 2, 8); rim(c) },
  stereoFace: (c) => { fill(c, '#7a808c'); for (const x of [16, 48]) { disc(c, '#101014', x, 24, 14); disc(c, '#50505c', x, 24, 11); disc(c, '#d8dce4', x, 24, 4) } fill(c, '#101014', 12, 44, 40, 11); fill(c, '#e8e0c8', 17, 46, 30, 7); for (const x of [24, 40]) disc(c, '#101014', x, 49, 2.5); for (let i = 0; i < 6; i++) fill(c, '#e8ecf0', 14 + i * 6.4, 58, 5, 4); rim(c) },
  eyesScreen: (c) => { fill(c, '#008080'); for (const x of [12, 40]) { fill(c, '#f4f4e8', x, 20, 13, 11); fill(c, '#202020', x + 2, 22, 9, 7); fill(c, '#fff', x - 1, 36, 15, 2) } fill(c, '#c0c0c0', 0, 54, 64, 10); fill(c, '#fff', 2, 56, 14, 6); c.strokeStyle = '#202018'; c.lineWidth = 4; c.strokeRect(0, 0, 64, 64) },
  lava: (c) => { fill(c, '#6a20b8'); for (const [x, y, a, b] of [[10, 52, 10, 9], [26, 30, 7, 10], [44, 46, 9, 12], [52, 16, 6, 8], [12, 12, 6, 6]]) { disc(c, '#ffb020', x, y, a, b); disc(c, '#fff8b0', x - 2, y - 2, a / 3, b / 3) } },
  mouseTop: (c) => { fill(c, '#d8cfb4'); fill(c, '#3a372e', 30, 0, 4, 28); fill(c, '#3a372e', 0, 26, 64, 4); fill(c, '#f0ead6', 5, 4, 20, 18); fill(c, '#f0ead6', 39, 4, 20, 18); rim(c) },
  sand: (c) => { grain(c, 30, 210, 245) },
  photo: (c) => { fill(c, '#fbf8f0'); fill(c, '#1a2030', 5, 5, 54, 44); fill(c, '#b05030', 26, 10, 22, 16); for (let y = 13; y < 26; y += 4) fill(c, '#e0c0a0', 26, y, 22, 1); fill(c, '#7a5430', 5, 36, 54, 13); disc(c, '#0a0a10', 34, 31, 7, 6); fill(c, '#5a6a50', 22, 35, 26, 14); disc(c, '#ffe890', 14, 18, 5) },
}
const NAMES = Object.keys(ART)
// Where a picture is on the sheet: [u0, v0, u1, v1].
export function artAt(name = 'plain') {
  const i = NAMES.indexOf(name)
  if (i < 0) throw new Error(`no art called ${name}`)
  const x = i % SHEET, y = Math.floor(i / SHEET), e = 0.25 / CELL
  return [(x + e) / SHEET, 1 - (y + 1 - e) / SHEET, (x + 1 - e) / SHEET, 1 - (y + e) / SHEET]
}
export const propSheet = () => memo('sheet', () => {
  const [c, ctx] = canvas(SHEET * CELL)
  NAMES.forEach((n, i) => { const [t, tc] = canvas(CELL); ART[n](tc); ctx.drawImage(t, (i % SHEET) * CELL, Math.floor(i / SHEET) * CELL) })
  return toTexture(c, false)
})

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
export const sprite = (name) => memo(`s:${name}`, () => toTexture({ rat: () => ascii(RAT), ratFront: () => ascii(RAT_FRONT), shade, print, elder, pit }[name](), false))

// Stone that was cut before there was anyone to cut it.
WALLS.deep = (ctx, v = 0) => {
  const r = rng(300 + v * 17), cuts = [0, 34 + r() * 12, 82 + r() * 12, 128]
  plot(ctx, 128, 128, (x, y) => {
    const row = y < cuts[1] ? 0 : y < cuts[2] ? 1 : 2, joint = Math.min(...cuts.map((c) => Math.abs(y - c))), side = Math.abs(((x + row * 47) % 128) - 64 - Math.sin(y * 0.1) * 3)
    const n = Math.sin(x * 0.17 + v) * Math.sin(y * 0.13) * 14 + r() * 24, wet = Math.max(0, Math.sin(x * 0.3 + Math.sin(y * 0.05) * 4)) * 22
    if (joint < 2 || side < 2) return [6, 16, 14]
    return [52 + n, 92 + n + wet, 80 + n + wet * 0.8]
  })
  ctx.strokeStyle = '#a8f0b0'; ctx.lineWidth = 2.5
  if (v < 3) { // a sign nobody should read
    const cx = 64, cy = 62
    ctx.beginPath(); for (let a = 0; a < 14; a += 0.2) ctx.lineTo(cx + Math.cos(a + v * 2) * a * 1.7, cy + Math.sin(a + v * 2) * a * 1.7); ctx.stroke()
    for (let i = 0; i < 5 + v; i++) { const a = i * 6.283 / (5 + v); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28); ctx.lineTo(cx + Math.cos(a + 0.2) * 40, cy + Math.sin(a + 0.2) * 40); ctx.lineTo(cx + Math.cos(a - 0.15) * 46, cy + Math.sin(a - 0.15) * 46); ctx.stroke() }
  }
}
WALLS.deepEye = (ctx) => {
  WALLS.deep(ctx, 4)
  disc(ctx, '#04100c', 64, 64, 60, 44); disc(ctx, '#d8c840', 64, 64, 54, 36)
  for (let i = 0; i < 40; i++) line(ctx, i % 2 ? '#8a5a10' : '#f0e878', 2, [64, 64], [64 + Math.cos(i * 0.157) * 52, 64 + Math.sin(i * 0.157) * 34])
  disc(ctx, '#000', 64, 64, 9, 34); disc(ctx, '#fff', 50, 46, 5)
}
export const bloodTexture = (tame) => memo(`blood:${tame}`, () => {
  const [c, ctx] = canvas(64), TAU = Math.PI / 32
  plot(ctx, 64, 64, (x, y) => {
    // Slow curling skin on the surface, and only thin glints on top of it.
    const v = Math.sin(x * TAU + Math.sin(y * TAU * 2 + 1) * 1.7) + Math.sin(y * TAU + Math.sin(x * TAU * 3) * 1.1 + 2), w = Math.abs(v - 0.55), hot = w < 0.045 && Math.sin(x * TAU * 5 + y * TAU * 2) > 0.2
    const k = 0.72 + v * 0.17
    return tame ? (hot ? [96, 122, 132] : [16 * k, 30 * k, 38 * k]) : hot ? [214, 70, 64] : [128 * k, 3 * k, 7 * k]
  })
  return toTexture(c)
})
// The tide line on the walls, with runs above it.
export const drippedTexture = (tame) => memo(`drip:${tame}`, () => {
  const [c, ctx] = canvas(64, 32), r = rng(12)
  for (let x = 0; x < 64; x += 2) { const h = 6 + Math.sin(x * 0.4) * 2 + (r() < 0.3 ? r() * 20 : r() * 4); fill(ctx, tame ? '#101c20' : r() < 0.5 ? '#6a0408' : '#8a0a10', x, 32 - h, 2, h) }
  return toTexture(c)
})
