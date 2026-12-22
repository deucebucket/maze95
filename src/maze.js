// Grid helpers. Pure data: no rendering, so tests can run it in Node.
// Directions are N, E, S, W = 0..3. Yaw follows three.js: 0 looks down -z.
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]
export const N = 0, E = 1, S = 2, W = 3
export const yawOf = (dir) => -dir * Math.PI / 2
export const dirOfYaw = (yaw) => ((Math.round(-yaw / (Math.PI / 2)) % 4) + 4) % 4
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export class Maze {
  // n: junctions per side. gap: cells between junctions (3 = long halls).
  // straight: chance to keep going straight. braid: share of dead ends opened into loops.
  // rooms: how many open rooms to knock through.
  constructor({ n = 4, gap = 2, straight = 0.5, braid = 0.3, rooms = 0 } = {}, random = Math.random) {
    Object.assign(this, { n, gap, random })
    this.w = this.h = (n - 1) * gap + 1
    this.grid = Array.from({ length: this.h }, () => Array(this.w).fill(false))
    const start = { x: Math.floor(random() * n) * gap, z: Math.floor(random() * n) * gap }
    this.grid[start.z][start.x] = true
    const stack = [{ ...start, dir: -1 }]
    while (stack.length) {
      const c = stack.at(-1)
      const ways = [0, 1, 2, 3].filter((d) => this.node(c, d) && !this.open(this.node(c, d).x, this.node(c, d).z))
      if (!ways.length) { stack.pop(); continue }
      const d = ways.includes(c.dir) && random() < straight ? c.dir : ways[Math.floor(random() * ways.length)]
      this.carve(c, d)
      stack.push({ ...this.node(c, d), dir: d })
    }
    for (const c of this.deadEnds()) {
      if (random() >= braid || this.exits(c.x, c.z).length !== 1) continue
      const shut = [0, 1, 2, 3].filter((d) => this.node(c, d) && !this.open(c.x + DIRS[d][0], c.z + DIRS[d][1]))
      if (shut.length) this.carve(c, shut[Math.floor(random() * shut.length)])
    }
    for (let r = 0; r < rooms; r++) {
      const x = Math.floor(random() * (n - 1)) * gap, z = Math.floor(random() * (n - 1)) * gap
      for (let a = 0; a <= gap; a++) for (let b = 0; b <= gap; b++) this.grid[z + a][x + b] = true
    }
  }

  node(c, d) {
    const x = c.x + DIRS[d][0] * this.gap, z = c.z + DIRS[d][1] * this.gap
    return x >= 0 && z >= 0 && x < this.w && z < this.h ? { x, z } : null
  }
  carve(c, d) { for (let k = 1; k <= this.gap; k++) this.grid[c.z + DIRS[d][1] * k][c.x + DIRS[d][0] * k] = true }
  exits(x, z) { return [0, 1, 2, 3].filter((d) => this.open(x + DIRS[d][0], z + DIRS[d][1])) }
  deadEnds() { return this.cells().filter((c) => this.exits(c.x, c.z).length === 1) }

  // Walls that end a corridor, so you walk straight at them.
  endWalls(min = 2) {
    return this.cells().flatMap(({ x, z }) => [0, 1, 2, 3]
      .filter((d) => !this.open(x + DIRS[d][0], z + DIRS[d][1]) && this.run(x, z, (d + 2) % 4) >= min)
      .map((dir) => ({ x, z, dir })))
  }

  // Open one wall and close one passage, staying fully connected. ok(cell) vetoes cells.
  shift(ok) {
    const r = this.random, opened = [], closed = []
    for (let z = 0; z < this.h; z++) for (let x = 0; x < this.w; x++) {
      if ((x % this.gap === 0) === (z % this.gap === 0)) continue // junctions and pillars stay
      if (ok({ x, z })) (this.open(x, z) ? closed : opened).push({ x, z })
    }
    const pick = (list) => list.splice(Math.floor(r() * list.length), 1)[0]
    const a = pick(opened)
    if (!a) return false
    this.grid[a.z][a.x] = true
    while (closed.length) {
      const b = pick(closed)
      this.grid[b.z][b.x] = false
      const cells = this.cells()
      if (this.distances(cells[0]).size === cells.length) return true
      this.grid[b.z][b.x] = true
    }
    return true
  }

  open(x, z) { return this.grid[z]?.[x] === true }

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
    if (ox && oz) { // inside a room there is no corner to bump into
      const sx = Math.sign(lx), sz = Math.sign(lz)
      return inset === 0 && this.open(x + sx, z) && this.open(x, z + sz) && this.open(x + sx, z + sz)
    }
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
