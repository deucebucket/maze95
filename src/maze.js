// Grid helpers. Pure data: no rendering, so tests can run it in Node.
// Directions are N, E, S, W = 0..3. Yaw follows three.js: 0 looks down -z.
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]
export const N = 0, E = 1, S = 2, W = 3
export const yawOf = (dir) => -dir * Math.PI / 2
export const dirOfYaw = (yaw) => ((Math.round(-yaw / (Math.PI / 2)) % 4) + 4) % 4
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// One layout for the whole game: three linked rings, plus dead ends.
export const LAYOUT = [
  '.....#....',
  '####.#.##.',
  '.....#.#..',
  '.###...##.',
  '.###.#....',
  '...#.####.',
  '##.#.#....',
  '.#.....##.',
  '.#.#.#.##.',
  '...###....',
]
export const START = { x: 0, z: 0, dir: E }

export class Maze {
  // stretch: { row: extraCopies } makes hallways longer than they should be.
  constructor(stretch = {}) {
    this.rows = []
    this.first = []
    this.last = []
    LAYOUT.forEach((row, i) => {
      this.first[i] = this.rows.length
      for (let k = 0; k <= (stretch[i] || 0); k++) this.rows.push(row)
      this.last[i] = this.rows.length - 1
    })
    this.w = LAYOUT[0].length
    this.h = this.rows.length
  }

  open(x, z) { return this.rows[z]?.[x] === '.' }

  // Layout coordinates to (possibly stretched) grid coordinates.
  place(x, z, dir) { return { x, z: dir === S ? this.last[z] : this.first[z] } }

  // Inverse of place(), for the overlay map, which refuses to admit the stretch.
  layoutRow(z) {
    const cell = Math.max(0, Math.min(this.h - 1, Math.floor(z)))
    const row = this.first.findLastIndex((f) => f <= cell)
    return row + (z - this.first[row]) / (this.last[row] - this.first[row] + 1)
  }

  cells() {
    const out = []
    for (let z = 0; z < this.h; z++) for (let x = 0; x < this.w; x++) if (this.open(x, z)) out.push({ x, z })
    return out
  }

  distances(from) {
    const dist = new Map([[`${from.x},${from.z}`, 0]])
    const queue = [from]
    for (const c of queue) {
      for (const [dx, dz] of DIRS) {
        const x = c.x + dx, z = c.z + dz, key = `${x},${z}`
        if (this.open(x, z) && !dist.has(key)) {
          dist.set(key, dist.get(`${c.x},${c.z}`) + 1)
          queue.push({ x, z })
        }
      }
    }
    return dist
  }

  // Direction of the first step from a to b, or -1 when already there.
  stepToward(a, b) {
    if (a.x === b.x && a.z === b.z) return -1
    const dist = this.distances(b)
    let best = -1, bestD = Infinity
    DIRS.forEach(([dx, dz], d) => {
      const v = dist.get(`${a.x + dx},${a.z + dz}`)
      if (v < bestD) { bestD = v; best = d }
    })
    return best
  }

  // Can a body of radius r stand here, with walls pushed in by inset?
  canStand(px, pz, inset = 0, r = 0.17) {
    const x = Math.floor(px), z = Math.floor(pz)
    if (!this.open(x, z)) return false
    const lx = px - x - 0.5, lz = pz - z - 0.5, lim = 0.5 - inset - r
    const ox = Math.abs(lx) > lim, oz = Math.abs(lz) > lim
    if (ox && oz) return false
    if (ox) return this.open(x + Math.sign(lx), z)
    if (oz) return this.open(x, z + Math.sign(lz))
    return true
  }

  sight(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.08)
    for (let i = 1; i < n; i++) {
      const t = i / n
      if (!this.open(Math.floor(ax + (bx - ax) * t), Math.floor(az + (bz - az) * t))) return false
    }
    return true
  }

  // How many cells are open in a straight line from x,z.
  run(x, z, dir) {
    let n = 0
    const [dx, dz] = DIRS[dir]
    while (this.open(x + dx * (n + 1), z + dz * (n + 1))) n++
    return n
  }
}
