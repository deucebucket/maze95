// The game itself, with no rendering or audio. The view reads this state;
// emit() reports the moments that need a sound or a message.
import { Maze, DIRS, yawOf, dirOfYaw, wrap, rng } from './maze.js'
import { LOOPS } from './loops.js'
import { deal } from './scenes.js'

const TURN_TIME = 0.42
const LOOK_LIMIT = 0.5

export class Sim {
  constructor(emit = () => {}) {
    this.emit = emit
    this.input = { fwd: 0, strafe: 0, turn: 0 }
    this.load(0)
  }

  // seed fixes the layout, for tests; otherwise every play is new.
  // seen: ids of scenes from earlier plays, dealt again only when the pool runs dry.
  load(loop, seed = Math.floor(Math.random() * 2 ** 31), seen) {
    const cfg = LOOPS[loop]
    this.loop = loop
    this.cfg = cfg
    while (!this.arrange(cfg, rng(seed), seen)) seed++
    this.seed = seed
    this.time = 0
    this.done = false
    this.noticed = new Set()
    this.gaze = {}
    this.nagged = false
    this.prints = []
    this.nextShift = cfg.shift
    this.shade = { on: false, x: 0, z: 0, seen: 0, cool: 3 }
    this.creep = { on: false, x: 0, z: 0, dir: 0, count: 0, yaw: yawOf(this.start.dir) }
    this.spawn()
  }

  // Build a maze and find somewhere for everything. False if this one has no room.
  arrange(cfg, random, seen) {
    const m = this.maze = new Maze(cfg.maze, random)
    const any = (list) => list[Math.floor(random() * list.length)]
    const id = (c) => `${c.x},${c.z}`
    // You start in a dead end (or against a wall) with a corridor ahead.
    const starts = m.endWalls(3).map((w) => ({ x: w.x, z: w.z, dir: (w.dir + 2) % 4 }))
    const start = this.start = any(starts.filter((s) => m.exits(s.x, s.z).length === 1)) || any(starts)
    if (!start) return false
    const dist = m.distances(start), far = Math.max(...dist.values())
    const used = new Set([id(start)])
    const take = (list) => { const c = any(list.filter((k) => !used.has(id(k)))); if (c) used.add(id(c)); return c }

    // The shape: always a long way off, never the same place twice running.
    const exit = take(m.cells().filter((c) => dist.get(id(c)) >= far * 0.6))
    if (!exit) return false
    this.node = { x: exit.x + 0.5, z: exit.z + 0.5, to: null, stamina: 24, awake: cfg.need === 0, wokeAt: 0 }

    // Things to see go on walls that end a corridor, and not all in one corner.
    const placed = [start]
    const spread = (list) => {
      const free = list.filter((c) => !used.has(id(c)) && dist.get(id(c)) > 2)
      const gap = (c) => Math.min(...placed.map((p) => Math.abs(p.x - c.x) + Math.abs(p.z - c.z)))
      const c = take(free.filter((k) => gap(k) >= 4)) || take(free)
      if (c) placed.push(c)
      return c
    }
    this.logo = null
    if (cfg.logo && !(this.logo = spread(m.endWalls()))) return false
    this.odd = []
    for (const o of cfg.odd) {
      if (o.id === 'shade') { this.odd.push({ ...o }); continue }
      const at = o.logo ? this.logo : o.sign ? { ...start, dir: (start.dir + 2) % 4 } : o.tex ? spread(m.endWalls()) : spread(m.cells())
      if (!at) return false
      this.odd.push({ ...o, cell: { x: at.x, z: at.z }, dir: o.near || o.rat ? undefined : at.dir })
    }
    const rat = (kind, a, b = a, extra = {}) => ({ kind, ...extra, x: a.x + 0.5, z: a.z + 0.5, a, b, goal: b, wait: 0, heading: 0, roams: a !== b })
    this.rats = this.odd.filter((o) => o.rat).map((o) => rat(o.rat, o.cell))
    for (const r of cfg.rats) {
      // Loose rats run a straight stretch you will come across early on.
      const w = any(m.endWalls(2).filter((c) => dist.get(id(c)) > 2 && dist.get(id(c)) < Math.max(8, far * 0.5)))
      if (!w) return false
      const back = (w.dir + 2) % 4, len = Math.min(4, m.run(w.x, w.z, back))
      this.rats.push(rat(r.kind, { x: w.x, z: w.z }, { x: w.x + DIRS[back][0] * len, z: w.z + DIRS[back][1] * len }, r))
    }
    return this.placeScenes(random, seen, used, dist)
  }

  // Scenes sit in niches cut into solid wall: you see in, but never walk in.
  placeScenes(random, seen, used, dist) {
    const m = this.maze, taken = new Set(), id = (x, z) => `${x},${z}`
    const busy = new Set([...this.odd.filter((o) => o.dir !== undefined), this.logo, { ...this.start, dir: (this.start.dir + 2) % 4 }].filter(Boolean).map((o) => `${o.cell?.x ?? o.x},${o.cell?.z ?? o.z},${o.dir}`))
    const ends = new Set(m.endWalls(2).map((w) => `${w.x},${w.z},${w.dir}`))
    this.scenes = []
    for (const s of deal(this.loop, random, seen)) {
      const sites = []
      for (const c of m.cells()) for (let d = 0; d < 4; d++) {
        const key = `${c.x},${c.z},${d}`
        if (busy.has(key) || used.has(id(c.x, c.z)) || dist.get(id(c.x, c.z)) < 2) continue
        if (this.scenes.some((o) => Math.abs(o.front.x - c.x) + Math.abs(o.front.z - c.z) < 3)) continue
        const cells = []
        for (let k = 1; k <= s.depth; k++) {
          const x = c.x + DIRS[d][0] * k, z = c.z + DIRS[d][1] * k
          if (m.open(x, z) || taken.has(id(x, z))) break
          cells.push({ x, z })
        }
        if (cells.length) sites.push({ front: { x: c.x, z: c.z }, dir: d, cells, good: ends.has(key) })
      }
      const best = sites.filter((k) => k.good), list = best.length && random() < 0.7 ? best : sites
      if (!list.length) return false
      const site = list[Math.floor(random() * list.length)]
      site.cells.forEach((c) => taken.add(id(c.x, c.z)))
      used.add(id(site.front.x, site.front.z))
      this.scenes.push({ ...s, ...site, state: {} })
      this.odd.push({ id: s.id, scene: true, cell: site.front, dir: site.dir })
    }
    return true
  }

  spawn() {
    const { x, z, dir } = this.start
    this.player = {
      x: x + 0.5, z: z + 0.5, yaw: yawOf(dir), pitch: 0, look: 0,
      cell: { x, z }, dir, move: null, turning: null, queued: 0, v: 0, moved: 0,
    }
    this.stalker = { gap: 4, trail: [], length: 0, x: -9, z: -9, on: false, step: 0 }
    this.stepDist = 0
  }

  // Rearrange a few walls, only where you cannot see and nothing important stands.
  updateShift() {
    if (this.time < this.nextShift) return
    this.nextShift = this.time + this.cfg.shift
    const p = this.player, m = this.maze, near = (a, c, r) => Math.hypot(a.x - c.x - 0.5, a.z - c.z - 0.5) < r
    const keep = new Set()
    const pin = (c, dir) => { keep.add(`${c.x},${c.z}`); if (dir !== undefined) keep.add(`${c.x + DIRS[dir][0]},${c.z + DIRS[dir][1]}`) }
    pin(this.start, (this.start.dir + 2) % 4)
    for (const s of this.scenes) s.cells.forEach((c) => pin(c))
    if (this.logo) pin(this.logo, this.logo.dir)
    this.odd.forEach((o) => o.cell && pin(o.cell, o.dir))
    for (const r of this.rats) for (let t = 0; t <= 4; t++) pin({ x: Math.round(r.a.x + (r.b.x - r.a.x) * t / 4), z: Math.round(r.a.z + (r.b.z - r.a.z) * t / 4) })
    const ok = (c) => {
      if (keep.has(`${c.x},${c.z}`) || near(p, c, 3) || near(this.node, c, 1.6)) return false
      if (this.rats.some((r) => near(r, c, 1.6)) || (this.shade.on && near(this.shade, c, 1.6))) return false
      return ![[0, 0], ...DIRS].some(([dx, dz]) => m.open(c.x + dx, c.z + dz) && m.sight(p.x, p.z, c.x + dx + 0.5, c.z + dz + 0.5))
    }
    let changed = false
    for (let i = 0; i < 1 + Math.floor(this.loop / 3); i++) changed = m.shift(ok) || changed
    if (changed) this.emit('shift')
  }

  get free() { return this.cfg.controls === 'free' }
  get viewYaw() { return this.player.yaw + this.player.look }
  get remaining() { return Math.max(0, this.cfg.need - this.noticed.size) }

  // A left (-1) or right (+1) key press. Mid-step presses wait for the next junction.
  turn(dir) { if (!this.free) this.player.queued = dir }

  look(dx, dy) {
    const p = this.player
    if (this.free) {
      p.yaw = p.yaw - dx
      p.pitch = Math.max(-0.9, Math.min(0.9, p.pitch - dy))
    } else if (this.cfg.controls === 'sway') {
      p.look = Math.max(-LOOK_LIMIT, Math.min(LOOK_LIMIT, p.look - dx * 0.6))
    }
  }

  update(dt) {
    if (this.done) return
    this.time += dt
    const p = this.player, bx = p.x, bz = p.z
    if (this.free) this.moveFree(dt)
    else this.moveRigid(dt)
    p.moved = Math.hypot(p.x - bx, p.z - bz)
    this.stepDist += p.moved
    if (this.stepDist > 0.55) { this.stepDist = 0; this.emit('step') }
    this.updateRats(dt)
    this.updateNotice(dt)
    if (this.cfg.shade) this.updateShade(dt)
    if (this.cfg.creep) this.updateCreep()
    if (this.cfg.runner) this.updateRunner(dt)
    if (this.cfg.stalker) this.updateStalker(dt)
    if (this.cfg.shift) this.updateShift()
    this.updateNode()
  }

  moveRigid(dt) {
    const p = this.player, m = this.maze, want = Math.sign(this.input.fwd)
    if (!this.input.look) p.look *= Math.exp(-dt * 0.9)
    if (p.turning) {
      p.turning.t += dt / TURN_TIME
      const t = Math.min(1, p.turning.t)
      p.yaw = p.turning.from + p.turning.delta * t
      if (t < 1) return
      p.yaw = yawOf(p.dir)
      p.turning = null
    }
    const startTurn = (d) => {
      p.dir = (p.dir + d + 4) % 4
      p.turning = { from: p.yaw, delta: -d * Math.PI / 2, t: 0 }
      p.v = 0
    }
    const begin = () => {
      if (p.queued) { const d = p.queued; p.queued = 0; startTurn(d); return }
      if (!want) return
      const d = want > 0 ? p.dir : (p.dir + 2) % 4
      const to = { x: p.cell.x + DIRS[d][0], z: p.cell.z + DIRS[d][1] }
      if (m.open(to.x, to.z)) { p.move = { from: { ...p.cell }, to, t: 0, sign: want }; return }
      if (want < 0) return
      // Corners with one way on are taken for you, like the screensaver did.
      const side = [-1, 1].filter((s) => { const [dx, dz] = DIRS[(p.dir + s + 4) % 4]; return m.open(p.cell.x + dx, p.cell.z + dz) })
      if (side.length === 1) startTurn(side[0])
    }
    if (!p.move) begin()
    if (!p.move) { p.v = 0; return }
    // Reversing half way through a step just walks it back.
    if (want && want !== p.move.sign) {
      p.move = { from: p.move.to, to: p.move.from, t: 1 - p.move.t, sign: want }
    }
    const target = this.cfg.speed
    p.v += (target - p.v) * Math.min(1, dt * 7)
    p.move.t += p.v * dt
    if (p.move.t >= 1) {
      const extra = p.move.t - 1
      p.cell = p.move.to
      p.move = null
      begin()
      if (p.move) p.move.t = extra
    }
    const from = p.move ? p.move.from : p.cell, to = p.move ? p.move.to : p.cell, t = p.move ? p.move.t : 0
    p.x = from.x + (to.x - from.x) * t + 0.5
    p.z = from.z + (to.z - from.z) * t + 0.5
  }

  moveFree(dt) {
    const p = this.player, { fwd, strafe, turn } = this.input
    p.yaw -= turn * dt * 2.3
    const len = Math.max(1, Math.hypot(fwd, strafe))
    p.v += ((fwd || strafe ? this.cfg.speed : 0) - p.v) * Math.min(1, dt * 9)
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), k = p.v * dt / len
    const nx = p.x + (-sin * fwd + cos * strafe) * k
    const nz = p.z + (-cos * fwd - sin * strafe) * k
    if (this.maze.canStand(nx, p.z, this.cfg.inset)) p.x = nx
    if (this.maze.canStand(p.x, nz, this.cfg.inset)) p.z = nz
    p.cell = { x: Math.floor(p.x), z: Math.floor(p.z) }
    p.dir = dirOfYaw(p.yaw)
  }

  // Cosine of the angle between the view and a point; -1 when a wall is in the way.
  facing(x, z) {
    const p = this.player, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz)
    if (d < 0.05) return 1
    if (!this.maze.sight(p.x, p.z, x, z)) return -1
    return (-Math.sin(this.viewYaw) * dx - Math.cos(this.viewYaw) * dz) / d
  }

  notice(id) {
    if (this.noticed.has(id)) return
    this.noticed.add(id)
    this.emit('notice', { id, count: this.noticed.size, need: this.cfg.need })
    if (!this.node.awake && this.noticed.size >= this.cfg.need) {
      this.node.awake = true
      this.node.wokeAt = this.time
      this.emit('wake')
    }
  }

  updateNotice(dt) {
    const p = this.player
    for (const o of this.odd) {
      if (!o.cell || this.noticed.has(o.id)) continue
      const cx = o.cell.x + 0.5, cz = o.cell.z + 0.5
      const [ox, oz] = o.dir === undefined ? [0, 0] : DIRS[o.dir]
      const tx = cx + ox * 0.45, tz = cz + oz * 0.45
      const dist = Math.hypot(tx - p.x, tz - p.z)
      let seen
      if (o.near) seen = dist < o.near && this.maze.sight(p.x, p.z, cx, cz)
      else {
        const square = o.dir === undefined || (-Math.sin(this.viewYaw) * ox - Math.cos(this.viewYaw) * oz) > 0.6
        seen = dist < 2.6 && square && this.facing(tx, tz) > 0.86
      }
      this.gaze[o.id] = seen ? (this.gaze[o.id] || 0) + dt : 0
      if (this.gaze[o.id] > 0.5) this.notice(o.id)
    }
  }

  // What the hanging sign says. It loses its GL once the way out is open.
  get sign() {
    if (!this.cfg.need) return 'OpenGL'
    if (this.node.awake) return 'Open'
    const at = this.logo
    if (!at) return 'OpenGL'
    return Math.hypot(at.x + 0.5 - this.player.x, at.z + 0.5 - this.player.z) < 1.7 ? `${this.remaining} left` : 'OpenGL'
  }

  // Where a rat wants to take you: the nearest thing you missed, or the way out.
  ratTarget(cell) {
    const exit = { x: Math.floor(this.node.x), z: Math.floor(this.node.z) }
    if (this.node.awake) return exit
    const dist = this.maze.distances(cell), d = (o) => dist.get(`${o.cell.x},${o.cell.z}`)
    const left = this.odd.filter((o) => o.cell && !this.noticed.has(o.id)).sort((a, b) => d(a) - d(b))
    return left[0]?.cell || exit
  }

  // Get near a loose rat and it stops patrolling and guides you, waiting if you fall behind.
  leadRat(r, near) {
    if (!r.leading) {
      if (near > 2.2 || !this.maze.sight(this.player.x, this.player.z, r.x, r.z)) return false
      r.leading = true
      r.wait = 0
      r.goal = { x: Math.floor(r.x), z: Math.floor(r.z) }
      this.emit('squeak', { x: r.x, z: r.z })
    }
    const at = Math.hypot(r.goal.x + 0.5 - r.x, r.goal.z + 0.5 - r.z) < 0.05
    if (at) {
      const step = near > 2.6 ? -1 : this.maze.stepToward(r.goal, this.ratTarget(r.goal))
      if (step < 0) { r.wait = 0.25; return true }
      r.goal = { x: r.goal.x + DIRS[step][0], z: r.goal.z + DIRS[step][1] }
    }
    return true
  }

  updateRats(dt) {
    const p = this.player
    for (const r of this.rats) {
      if (!r.roams) continue
      if (r.wait > 0) { r.wait -= dt; continue }
      const near = Math.hypot(r.x - p.x, r.z - p.z)
      this.leadRat(r, near)
      if (r.wait > 0) continue
      const gx = r.goal.x + 0.5 - r.x, gz = r.goal.z + 0.5 - r.z, d = Math.hypot(gx, gz)
      if (d < 0.05 && !r.leading) { r.goal = r.goal === r.a ? r.b : r.a; r.wait = 1.2 + (this.time * 7 % 2); continue }
      const k = Math.min(1, (near < 1.8 ? 2.6 : 1.5) * dt / Math.max(d, 1e-6))
      r.x += gx * k; r.z += gz * k
      r.heading = Math.atan2(gx, gz)
      if (r.prints) {
        const l = this.prints.at(-1)
        if (!l || Math.hypot(l.x - r.x, l.z - r.z) > 0.16) {
          if (this.prints.length < 160) this.prints.push({ x: r.x, z: r.z, heading: r.heading })
        }
      }
    }
  }

  // Stands at the far end of a corridor until you look straight at it.
  updateShade(dt) {
    const s = this.shade, p = this.player
    if (s.on) {
      const f = this.facing(s.x, s.z)
      if (f > 0.8) s.seen += dt
      const d = Math.hypot(s.x - p.x, s.z - p.z)
      if ((f > 0.975 && s.seen > 0.3) || d < 1.6) {
        s.on = false; s.cool = 7
        this.emit('shade')
        this.notice('shade')
      } else if (f < 0 && d > 6) { s.on = false; s.cool = 1 }
      return
    }
    s.cool -= dt
    if (s.cool > 0) return
    for (let d = 0; d < 4; d++) {
      const run = this.maze.run(p.cell.x, p.cell.z, d)
      if (run < 3) continue
      const x = p.cell.x + DIRS[d][0] * run + 0.5, z = p.cell.z + DIRS[d][1] * run + 0.5
      if (this.facing(x, z) > 0.85) continue // never pops in while watched
      Object.assign(s, { on: true, x, z, seen: 0 })
      return
    }
  }

  // Each quarter turn, a wall closes in behind you. Walk up to it and it was never there.
  updateCreep() {
    const c = this.creep, p = this.player
    if (Math.abs(wrap(p.yaw - c.yaw)) > Math.PI / 2 - 0.05) {
      c.yaw = p.yaw
      c.count++
      const back = (dirOfYaw(p.yaw) + 2) % 4
      const run = this.maze.run(p.cell.x, p.cell.z, back)
      const k = Math.min(run, Math.max(1, 4 - Math.floor(c.count / 3)))
      c.on = k > 0
      c.dir = back
      c.x = p.cell.x + 0.5 + DIRS[back][0] * (k + 0.45)
      c.z = p.cell.z + 0.5 + DIRS[back][1] * (k + 0.45)
      if (c.on) this.emit('creep', { near: 1 / k })
    }
    if (c.on && Math.hypot(c.x - p.x, c.z - p.z) < 1.05) c.on = false
  }

  updateRunner(dt) {
    const n = this.node, p = this.player, m = this.maze
    if (!n.to) {
      if (n.stamina <= 0) return
      const cell = { x: Math.floor(n.x), z: Math.floor(n.z) }
      const dist = m.distances(p.cell)
      if (dist.get(`${cell.x},${cell.z}`) > 2) return
      let best = null, score = -1
      for (const [dx, dz] of DIRS) {
        const d = dist.get(`${cell.x + dx},${cell.z + dz}`)
        if (d !== undefined && d > score) { score = d; best = { x: cell.x + dx, z: cell.z + dz } }
      }
      if (!best || score <= dist.get(`${cell.x},${cell.z}`)) return // cornered
      n.to = best
      n.stamina--
      this.emit('flee')
    }
    const gx = n.to.x + 0.5 - n.x, gz = n.to.z + 0.5 - n.z, d = Math.hypot(gx, gz)
    const k = this.cfg.speed * 1.3 * dt
    if (d <= k) { n.x = n.to.x + 0.5; n.z = n.to.z + 0.5; n.to = null } else { n.x += gx / d * k; n.z += gz / d * k }
  }

  // Walks your own trail behind you at your pace. Standing still lets it gain.
  updateStalker(dt) {
    const s = this.stalker, p = this.player
    if (!s.trail.length || p.moved > 0) {
      s.length += p.moved
      s.trail.push({ x: p.x, z: p.z, at: s.length })
    }
    if (!s.on) {
      if (s.length < s.gap) return
      s.on = true
      s.at = 0
    }
    const speed = p.moved > 0.2 * dt ? this.cfg.speed * 0.93 : 0.5
    s.at = Math.min(s.length, s.at + speed * dt)
    while (s.trail.length > 1 && s.trail[1].at <= s.at) s.trail.shift()
    s.x = s.trail[0].x; s.z = s.trail[0].z
    s.gap = s.length - s.at
    s.step += speed * dt
    if (s.step > 0.42) { s.step = 0; this.emit('stalk', { x: s.x, z: s.z, gap: s.gap }) }
    if (s.gap < 0.45 || Math.hypot(s.x - p.x, s.z - p.z) < 0.4) {
      this.emit('caught')
      this.spawn()
      this.node.stamina = Math.max(0, this.node.stamina - 8) // mercy: it tires sooner each time
    }
  }

  updateNode() {
    const n = this.node, p = this.player
    const d = Math.hypot(n.x - p.x, n.z - p.z)
    if (n.awake && d < 0.42) {
      this.done = true
      this.emit('complete', { loop: this.loop })
    } else if (!n.awake && d < 0.9 && !this.nagged) {
      this.nagged = true
      this.emit('asleep', { left: this.remaining })
    } else if (d > 2.5) this.nagged = false
  }
}
