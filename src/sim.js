// The game itself, with no rendering or audio. The view reads this state;
// emit() reports the moments that need a sound or a message.
import { Maze, DIRS, yawOf, dirOfYaw, wrap, rng } from './maze.js'
import { LOOPS, DEEP } from './loops.js'
import { deal } from './scenes.js'
import { MESSAGES, THINGS } from './story.js'
import { LURES } from './props.js'

const TURN_TIME = 0.42
const LOOK_LIMIT = 0.5
export const STILL = 8 // seconds of trusting him

export class Sim {
  constructor(emit = () => {}) {
    this.emit = emit
    this.smooth = false
    this.input = { fwd: 0, strafe: 0, turn: 0 }
    this.load(0)
  }

  // seed fixes the layout, for tests; otherwise every play is new.
  // seen: ids of scenes from earlier plays, dealt again only when the pool runs dry.
  load(loop, seed = Math.floor(Math.random() * 2 ** 31), seen) {
    this.fails = 0
    this.nerve = 1
    this.mail = 0
    this.begin(loop, LOOPS[loop], seed, seen)
  }

  // Everything that belongs to one maze. DEEP is set up the same way, over the top.
  begin(loop, cfg, seed, seen) {
    this.loop = loop
    this.cfg = cfg
    this.above = null
    this.pending = null
    this.fainted = false
    while (!this.arrange(cfg, rng(seed), seen)) seed++
    this.seed = seed
    // Everything that happens during play is rolled from here, never from where you step.
    this.roll = rng(seed ^ 0x5eed14)
    this.phase = this.roll() * 200
    this.time = 0
    this.done = false
    this.pressed = !!cfg.deep
    this.near = null
    this.mailAt = this.between(6, 15)
    this.still = 0
    this.dark = { on: false, until: 0, next: cfg.dark ? cfg.dark.every * this.between(0.3, 1.1) : Infinity, step: 0 }
    this.visitor = { on: false, x: 0, z: 0, until: 0 }
    this.lit = 0
    this.prints = []
    this.nextShift = cfg.shift * this.between(0.5, 1.5)
    this.shade = { on: false, x: 0, z: 0, seen: 0, cool: this.between(3, 14), limit: 0.3 }
    this.creep = { on: false, x: 0, z: 0, dir: 0, count: 0, next: this.between(5, 18) }
    this.spawn()
    this.hands = Array.from({ length: this.handCount }, () => ({ x: -9, z: -9, dir: 0, y: 0.5, reach: 0, cool: 0, k: 0, out: false }))
    for (const h of this.hands) { this.moveHand(h); h.wait = this.between(-5, 12) }
  }
  between(a, b) { return a + this.roll() * (b - a) }

  // Build a maze and find somewhere for everything. False if this one has no room.
  arrange(cfg, random, seen) {
    const m = this.maze = new Maze(cfg.maze, random)
    const about = (n) => (n < 2 ? n : Math.max(1, Math.round(n * (0.6 + random() * 0.8))))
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
    // Each time you black out it lets you find it a little sooner.
    const ease = Math.min(this.fails, 3), exit = take(m.cells().filter((c) => dist.get(id(c)) >= far * (0.7 - ease * 0.15) && (!ease || dist.get(id(c)) <= far * (1 - ease * 0.15))))
    if (!exit) return false
    this.node = { x: exit.x + 0.5, z: exit.z + 0.5, to: null, stamina: Math.max(0, 24 - this.fails * 8) }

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
      if (this.loop > 2 && !cfg.deep && random() < 0.25) continue // not all of it, every time
      const at = o.logo ? this.logo : o.tex ? spread(m.endWalls()) : spread(m.cells())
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
    // Things to use, on shelves where you will pass them.
    this.items = []
    const shelf = (item) => {
      const w = spread(m.endWalls(1))
      if (!w) return false
      const [dx, dz] = DIRS[w.dir], d = 0.5 - cfg.inset - 0.13
      this.items.push({ ...item, cell: { x: w.x, z: w.z }, dir: w.dir, x: w.x + 0.5 + dx * d, z: w.z + 0.5 + dz * d, used: false })
      return true
    }
    if (!cfg.deep) {
      for (const t of THINGS[this.loop]) shelf(t)
      const old = THINGS.slice(3, this.loop).flat()
      if (old.length && random() < 0.5) shelf(old[Math.floor(random() * old.length)])
    }
    // At the end of a long hall, something that might be someone.
    this.lures = []
    const kinds = Object.keys(LURES)
    for (let i = 0, n = about(cfg.lures); i < n; i++) {
      const w = spread(m.endWalls(3))
      if (!w) break
      const [dx, dz] = DIRS[w.dir]
      this.lures.push({ prop: kinds.splice(Math.floor(random() * kinds.length), 1)[0], cell: { x: w.x, z: w.z }, dir: w.dir, x: w.x + 0.5 + dx * 0.3, z: w.z + 0.5 + dz * 0.3, real: false, woke: 0, gone: false, seen: 0, near: 1.1 + random() * 1.4, dwell: random() * 1.6, back: random() < 0.35 })
    }
    // You check the near ones first and find they are only things. So it is the last one, usually.
    if (this.lures.length && random() < cfg.real) (random() < 0.35 ? any(this.lures) : this.lures.reduce((a, b) => (dist.get(id(b.cell)) > dist.get(id(a.cell)) ? b : a))).real = true
    // Holes in the floor, never on the shortest way, and always with room to step round.
    this.traps = []
    const route = new Set()
    for (let c = start, d; (d = m.stepToward(c, exit)) >= 0;) { c = { x: c.x + DIRS[d][0], z: c.z + DIRS[d][1] }; route.add(id(c)) }
    for (let i = 0, n = about(cfg.traps); i < n; i++) {
      const c = take(m.cells().filter((k) => !route.has(id(k)) && dist.get(id(k)) > 3))
      if (c) this.traps.push({ x: c.x + 0.5, z: c.z + 0.5 })
    }
    // Shapes that look right and are not. Only the real one chimes.
    this.fakes = []
    for (let i = 0, n = about(cfg.fakes); i < n; i++) {
      const c = take(m.cells().filter((k) => dist.get(id(k)) > 4 && Math.hypot(k.x - exit.x, k.z - exit.z) > 3))
      if (c) this.fakes.push({ x: c.x + 0.5, z: c.z + 0.5, popped: 0 })
    }
    // Eyes open in plain walls.
    this.eyes = []
    const walls = m.cells().flatMap((c) => [0, 1, 2, 3].filter((d) => !m.open(c.x + DIRS[d][0], c.z + DIRS[d][1])).map((dir) => ({ ...c, dir })))
    for (let i = 0, n = about(cfg.eyes); i < n; i++) {
      const w = any(walls)
      if (!used.has(id(w)) && !this.eyes.some((e) => e.x === w.x && e.z === w.z)) { used.add(id(w)); this.eyes.push({ ...w, y: 0.25 + random() * 0.5, off: random() * 0.5 - 0.25, size: 0.16 + random() * 0.4, at: random() * 9, k: random() }) }
    }
    // Water comes through the ceiling. Each drip keeps its own time; some have only left a puddle.
    this.drips = []
    for (let i = 0, n = about(cfg.drips); i < n; i++) {
      const c = any(m.cells().filter((k) => dist.get(id(k)) > 1 && !this.traps.some((t) => Math.floor(t.x) === k.x && Math.floor(t.z) === k.z) && !this.drips.some((q) => q.cell.x === k.x && q.cell.z === k.z)))
      if (!c) break
      const wide = 0.5 - cfg.inset - 0.2
      this.drips.push({ cell: c, x: c.x + 0.5 + (random() * 2 - 1) * wide, z: c.z + 0.5 + (random() * 2 - 1) * wide, every: 1.5 + random() ** 2 * 9, next: 1 + random() * 8, last: -9, dry: i > 0 && random() < 0.3, size: 0.22 + random() * 0.4, squash: 0.6 + random() * 0.4, spin: random() * 6.28, v: Math.floor(random() * 6) })
    }
    // Where hands may come through is decided as they come. See moveHand.
    this.hands = []
    this.handCount = about(cfg.hands)
    this.used = used
    // The button hangs right in front of you, as it always did.
    this.button = { x: start.x + 0.5 + DIRS[start.dir][0] * 1.3, z: start.z + 0.5 + DIRS[start.dir][1] * 1.3 }
    return this.placeScenes(random, seen, used, dist)
  }

  // Scenes sit in niches cut into solid wall: you see in, but never walk in.
  placeScenes(random, seen, used, dist) {
    if (!this.cfg.scenes) { this.scenes = []; return true }
    const m = this.maze, taken = new Set(), id = (x, z) => `${x},${z}`
    const busy = new Set([...this.odd.filter((o) => o.dir !== undefined), ...this.eyes, ...this.hands, ...this.items, ...this.lures, this.logo, { ...this.start, dir: (this.start.dir + 2) % 4 }].filter(Boolean).map((o) => `${o.cell?.x ?? o.x},${o.cell?.z ?? o.z},${o.dir}`))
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
    }
    return true
  }

  spawn() {
    const { x, z, dir } = this.start
    this.player = {
      x: x + 0.5, z: z + 0.5, yaw: yawOf(dir), pitch: 0, look: 0,
      cell: { x, z }, dir, move: null, turning: null, queued: 0, v: 0, moved: 0,
    }
    const f = this.cfg?.presence
    this.follower = { gap: f?.gap ?? 4, trail: [], length: 0, at: 0, x: -9, z: -9, on: false, step: 0, seen: 0, hide: 0, still: 0, bodies: [], limit: 0.5, late: 0.4 }
    this.stepDist = 0
    this.slow = 0
  }

  // Rearrange a few walls, only where you cannot see and nothing important stands.
  updateShift() {
    if (this.time < this.nextShift) return
    this.nextShift = this.time + this.cfg.shift * this.between(0.5, 1.5)
    const p = this.player, m = this.maze, near = (a, c, r) => Math.hypot(a.x - c.x - 0.5, a.z - c.z - 0.5) < r
    const keep = new Set()
    const pin = (c, dir) => { keep.add(`${c.x},${c.z}`); if (dir !== undefined) keep.add(`${c.x + DIRS[dir][0]},${c.z + DIRS[dir][1]}`) }
    pin(this.start, (this.start.dir + 2) % 4)
    for (const s of this.scenes) [s.front, ...s.cells].forEach((c) => pin(c))
    if (this.logo) pin(this.logo, this.logo.dir)
    this.odd.forEach((o) => pin(o.cell, o.dir))
    for (const e of [...this.eyes, ...this.hands]) pin(e, e.dir)
    for (const o of [...this.items, ...this.lures]) pin(o.cell, o.dir)
    for (const t of this.traps) pin({ x: Math.floor(t.x), z: Math.floor(t.z) })
    for (const r of this.rats) for (let t = 0; t <= 4; t++) pin({ x: Math.round(r.a.x + (r.b.x - r.a.x) * t / 4), z: Math.round(r.a.z + (r.b.z - r.a.z) * t / 4) })
    const ok = (c) => {
      if (keep.has(`${c.x},${c.z}`) || near(p, c, 3) || near(this.node, c, 1.6) || this.fakes.some((f) => near(f, c, 1.2))) return false
      if (this.rats.some((r) => near(r, c, 1.6)) || (this.shade.on && near(this.shade, c, 1.6))) return false
      return ![[0, 0], ...DIRS].some(([dx, dz]) => m.open(c.x + dx, c.z + dz) && m.sight(p.x, p.z, c.x + dx + 0.5, c.z + dz + 0.5))
    }
    let changed = false
    for (let i = 0; i < 1 + Math.floor(this.loop / 3); i++) changed = m.shift(ok) || changed
    if (changed) this.emit('shift')
  }

  get free() { return this.smooth || this.cfg.controls === 'free' }
  // Thumbsticks need smooth movement on every level, not the screen saver's glide.
  setSmooth(on) {
    if (on === this.smooth) return
    const p = this.player
    this.smooth = on
    p.yaw += p.look
    Object.assign(p, { look: 0, move: null, turning: null, queued: 0 })
  }
  get viewYaw() { return this.player.yaw + this.player.look }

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
    if (this.done || this.fainted) return
    this.time += dt
    const p = this.player, bx = p.x, bz = p.z
    if (this.free) this.moveFree(dt)
    else this.moveRigid(dt)
    p.moved = Math.hypot(p.x - bx, p.z - bz)
    this.stepDist += p.moved
    if (this.stepDist > 0.55) { this.stepDist = 0; this.emit('step') }
    this.updateRats(dt)
    this.updateThings()
    this.updateHands(dt)
    this.updateLures(dt)
    this.updateDrips()
    if (this.cfg.dark) this.updateDark(dt)
    if (this.cfg.shade) this.updateShade(dt)
    if (this.cfg.creep) this.updateCreep()
    if (this.cfg.runner) this.updateRunner(dt)
    if (this.cfg.presence) this.updatePresence(dt)
    if (this.cfg.shift) this.updateShift()
    this.updateNode()
    this.updateNear()
    this.updateMail()
    this.updateStill(dt)
    this.updateNerve(dt)
    if (this.pending) { const go = this.pending; this.pending = null; this[go]() }
  }

  // ---------- Nerve: how close you are to blacking out ----------
  // Depth is the same thing as the player sees it: 0 is awake, 1 is gone. Every level
  // starts a little further down, and the maze under the maze is half way at best.
  get floor() { return this.cfg.deep ? 0.5 : this.loop * 0.04 }
  get depth() { return this.cfg.nerve ? 1 - (1 - this.floor) * this.nerve : 0 }
  set depth(d) { this.nerve = Math.max(0, Math.min(1, (1 - d) / (1 - this.floor))) }
  hurt(by) { if (this.cfg.nerve) { this.nerve = Math.max(0, this.nerve - by); this.emit('sink', { by }) } }
  soothe(by) { this.nerve = Math.min(1, this.nerve + by) }
  updateNerve(dt) {
    if (!this.cfg.nerve) return
    this.lit = Math.max(0, this.lit - dt)
    if (!this.lit) this.nerve -= dt / (this.cfg.nerve * (1 + this.fails * 0.3))
    if (this.nerve <= 0 && !this.done && !this.pending) { this.nerve = 0; this.fainted = true; this.emit('faint', { fails: this.fails }) }
  }
  // Come round at the start of a different maze. It is kinder each time.
  retry(seed = Math.floor(Math.random() * 2 ** 31), seen) {
    this.fails++
    this.nerve = 1
    this.begin(this.loop, LOOPS[this.loop], seed, seen)
  }

  // ---------- The other maze ----------
  descend() {
    const up = { ...this }, was = this.depth
    this.begin(this.loop, DEEP, Math.floor((up.seed * 31 + up.time * 1000) % 2 ** 31))
    this.depth = Math.max(was, Math.min(0.8, Math.max(0.65, was + 0.1))) // falling always takes you down
    this.above = up
    this.emit('fall')
  }
  rise() {
    const { depth, above } = this
    Object.assign(this, above)
    this.depth = depth - 0.25
    this.pending = null
    this.emit('rise')
  }

  // ---------- Messages: they come to you, a few to a level ----------
  updateMail() {
    const list = MESSAGES[this.loop], m = list[this.mail]
    if (this.cfg.deep || !m || this.time < this.mailAt) return
    this.mail++
    this.mailAt = this.time + this.between(9, 20)
    if (m.then === 'dark' && this.cfg.dark && this.roll() < 0.6) this.dark.next = this.time + this.between(1.5, 7)
    this.emit('message', { ...m, id: `${this.loop}-${this.mail - 1}` })
  }

  // The other way out. Once he has asked, on the last level, stand still and let him reach you.
  updateStill(dt) {
    if (this.loop !== 9 || this.cfg.deep || !this.mail) return
    this.still = this.player.moved > 0.1 * dt ? Math.max(0, this.still - dt * 4) : this.still + dt
    if (this.still < 1.5) return
    this.follower.gap = Math.max(0.75, this.follower.gap - dt * 0.4)
    this.nerve = Math.min(1, Math.max(this.nerve, 0.3) + dt * 0.08) // he is bringing you up
    this.dark.next = Math.max(this.dark.next, this.time + 5)
    if (this.still > STILL) { this.done = true; this.emit('woken') }
  }

  // ---------- Things to use ----------
  updateNear() {
    const p = this.player
    this.near = this.items.find((o) => !o.used && Math.hypot(o.x - p.x, o.z - p.z) < 1.1 && this.facing(o.x, o.z) > (this.free ? 0.6 : 0.1)) || null
  }
  use() {
    const o = this.near
    if (!o || this.done || this.fainted) return null
    o.used = true
    this.near = null
    if (o.does === 'calm') this.soothe(0.25)
    if (o.does === 'light') { this.soothe(0.35); this.lit = 20; if (this.cfg.dark) this.dark.next = this.time + this.cfg.dark.every * 1.5 }
    if (o.does === 'dark' && this.cfg.dark) this.dark.next = this.time + 0.6
    this.emit('use', o)
    return o
  }

  // The lights fail. Something hurries closer. Then they come back.
  updateDark(dt) {
    const d = this.dark, v = this.visitor, p = this.player, { every, show } = this.cfg.dark
    if (v.on && (this.time > v.until || Math.hypot(v.x - p.x, v.z - p.z) < 0.35)) v.on = false
    if (!d.on) {
      if (this.time < d.next) return
      const len = d.len = this.cfg.dark.len * this.between(0.5, 1.3)
      Object.assign(d, { on: true, until: this.time + len, step: 0.3 })
      this.emit('dark', { len })
      return
    }
    d.step -= dt
    if (d.len > 1 && d.step <= 0) {
      const left = Math.max(0, d.until - this.time), yaw = this.viewYaw
      d.step = 0.16 + left * 0.12
      this.emit('stalk', { x: p.x + Math.sin(yaw) * (0.4 + left), z: p.z + Math.cos(yaw) * (0.4 + left), gap: left })
    }
    if (this.time < d.until) return
    d.on = false
    d.next = this.time + every * this.between(0.4, 1.6)
    if (!show || this.roll() < 0.45) return // usually there is nothing. That is worse.
    const dir = dirOfYaw(this.viewYaw), run = this.maze.run(p.cell.x, p.cell.z, dir), k = Math.min(run, 1 + Math.floor(this.roll() * 4)) - 1 + 0.25
    if (run < 1) return
    Object.assign(v, { on: true, x: p.cell.x + 0.5 + DIRS[dir][0] * (1 + k), z: p.cell.z + 0.5 + DIRS[dir][1] * (1 + k), until: this.time + this.between(0.4, 1.4) })
    if (run < 2 + k) { v.x -= DIRS[dir][0] * 0.25; v.z -= DIRS[dir][1] * 0.25 }
    this.hurt(0.05)
    this.emit('appear', { x: v.x, z: v.z })
  }

  // Drops fall when they fall, whether or not you are there.
  updateDrips() {
    for (const d of this.drips) {
      if (d.dry || this.time < d.next) continue
      d.last = this.time
      d.next = this.time + d.every * this.between(0.5, 1.7)
      if (this.maze.open(d.cell.x, d.cell.z)) this.emit('drip', d)
    }
  }

  // A hand that has gone back in comes out somewhere else: a new wall, a new height, its own
  // pace. It keeps to your part of the maze, but it does not know where you are looking.
  moveHand(h) {
    const m = this.maze, p = this.player, was = h
    const sites = m.cells().filter((c) => !this.used.has(`${c.x},${c.z}`) && !(c.x === was.x && c.z === was.z) && !this.hands.some((o) => o.x === c.x && o.z === c.z))
      .flatMap((c) => DIRS.map((_, dir) => ({ ...c, dir })).filter((w) => !m.open(w.x + DIRS[w.dir][0], w.z + DIRS[w.dir][1])))
    const close = sites.filter((c) => { const d = Math.hypot(c.x + 0.5 - p.x, c.z + 0.5 - p.z); return d > 1.6 && d < 6.5 })
    const from = close.length ? close : sites, w = from[Math.floor(this.roll() * from.length)]
    if (w) Object.assign(h, w)
    Object.assign(h, { y: this.between(0.24, 0.68), k: this.between(0, 6), far: this.between(0.5, 1.15), rate: this.between(0.25, 1.1), hold: this.between(1.5, 9), wait: this.between(2, 16), out: false, reach: 0 })
  }

  // They take hold only of somebody hugging their wall. Keep to the middle.
  updateHands(dt) {
    const p = this.player, half = 0.5 - this.cfg.inset
    this.slow = Math.max(0, this.slow - dt)
    for (const h of this.hands) {
      const [dx, dz] = DIRS[h.dir], rx = p.x - h.x - 0.5, rz = p.z - h.z - 0.5
      const along = Math.abs(rx * dz) + Math.abs(rz * dx)
      if (!h.out && h.reach === 0) {
        h.wait -= dt
        if (h.wait > 0) continue
        if (Math.hypot(rx, rz) < 1.3) { h.wait = this.between(1, 4); continue } // never in your face
        h.out = true
        if (Math.hypot(rx, rz) < 4 && this.roll() < 0.5) this.emit('hand', { x: h.x + 0.5 + dx * half, z: h.z + 0.5 + dz * half })
      }
      if (h.out && h.reach >= Math.min(1, h.far) && (h.hold -= dt) <= 0) h.out = false
      h.reach = Math.max(0, Math.min(1, h.far, h.reach + dt * (h.out ? h.rate : -h.rate)))
      if (!h.out && h.reach === 0) { this.moveHand(h); continue }
      h.cool -= dt
      if (this.free && h.reach > 0.8 && h.cool <= 0 && along < 0.22 && rx * dx + rz * dz > 0.09 && Math.hypot(rx, rz) < 0.6) {
        h.cool = 3
        this.slow = 0.8
        this.hurt(0.12)
        this.emit('grab')
      }
    }
  }

  // Close up it is a computer, or a chair. Except once.
  updateLures(dt = 1 / 60) {
    const p = this.player
    for (const l of this.lures) {
      if (!l.real || l.gone) continue
      if (!l.woke) {
        // Sometimes it lets you look. Sometimes it waits until you have turned your back.
        const d = Math.hypot(l.x - p.x, l.z - p.z), f = this.facing(l.x, l.z)
        if (d < l.near && f > 0.7) l.seen += dt
        if (!(l.back ? l.seen > 0.2 && f < 0 && d < 3 : l.seen > l.dwell)) continue
        l.woke = this.time || 0.001
        this.hurt(0.2)
        this.emit('wake', { x: l.x, z: l.z })
      } else if (this.time - l.woke > 1.5) { l.gone = true; this.emit('gone') }
    }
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
    p.v += ((fwd || strafe ? this.cfg.speed * (this.slow > 0 ? 0.45 : 1) : 0) - p.v) * Math.min(1, dt * 9)
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), k = p.v * dt / len
    const nx = p.x + (-sin * fwd + cos * strafe) * k
    const nz = p.z + (-cos * fwd - sin * strafe) * k
    // Look-alikes are solid.
    const clear = (x, z) => this.maze.canStand(x, z, this.cfg.inset) && !this.lures.some((l) => !l.gone && Math.hypot(l.x - x, l.z - z) < 0.22 && Math.hypot(l.x - x, l.z - z) < Math.hypot(l.x - p.x, l.z - p.z))
    if (clear(nx, p.z)) p.x = nx
    if (clear(p.x, nz)) p.z = nz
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

  // The button is pressed by walking through it. Fakes burst when touched.
  updateThings() {
    const p = this.player
    if (!this.pressed && Math.hypot(this.button.x - p.x, this.button.z - p.z) < 0.5) { this.pressed = true; this.emit('press') }
    for (const f of this.fakes) if (!f.popped && Math.hypot(f.x - p.x, f.z - p.z) < 0.45) { f.popped = this.time; this.hurt(0.15); this.emit('fake', { x: f.x, z: f.z }) }
    const hole = this.traps.findIndex((t) => Math.hypot(t.x - p.x, t.z - p.z) < 0.2)
    if (hole >= 0) { this.traps.splice(hole, 1); this.pending = 'descend' }
  }

  // Get near a loose rat and it stops patrolling and leads you to the shape, waiting if you fall behind.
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
      const step = near > 2.6 ? -1 : this.maze.stepToward(r.goal, { x: Math.floor(this.node.x), z: Math.floor(this.node.z) })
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
      if (d < 0.05 && !r.leading) { r.goal = r.goal === r.a ? r.b : r.a; r.wait = this.between(0.5, 4); continue }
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
      if ((f > 0.975 && s.seen > s.limit) || d < 1.6) {
        s.on = false; s.cool = this.between(5, 22)
        this.emit('shade')
      } else if (f < 0 && d > 6) { s.on = false; s.cool = this.between(1, 8) }
      return
    }
    s.cool -= dt
    if (s.cool > 0) return
    for (let i = 0, from = Math.floor(this.roll() * 4); i < 4; i++) {
      const d = (from + i) % 4, run = this.maze.run(p.cell.x, p.cell.z, d)
      if (run < 3) continue
      const k = 3 + Math.floor(this.roll() * (run - 2)), x = p.cell.x + DIRS[d][0] * k + 0.5, z = p.cell.z + DIRS[d][1] * k + 0.5
      if (this.facing(x, z) > 0.85) continue // never pops in while watched
      Object.assign(s, { on: true, x, z, seen: 0, limit: this.between(0.15, 1.3) })
      return
    }
  }

  // Now and then a wall closes in behind you. Walk up to it and it was never there.
  updateCreep() {
    const c = this.creep, p = this.player
    if (this.time > c.next) {
      c.next = this.time + this.between(6, 26)
      c.count++
      const back = (dirOfYaw(p.yaw) + 2) % 4
      const run = this.maze.run(p.cell.x, p.cell.z, back)
      const k = Math.min(run, 1 + Math.floor(this.roll() * Math.max(1, 4 - c.count / 3)))
      c.on = k > 0
      c.dir = back
      c.x = p.cell.x + 0.5 + DIRS[back][0] * (k + 0.45)
      c.z = p.cell.z + 0.5 + DIRS[back][1] * (k + 0.45)
      if (c.on && this.roll() < 0.4) this.emit('creep', { near: 1 / k })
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

  // A point on the path you walked, so whatever follows you never cuts a corner.
  trailAt(d) {
    const t = this.follower.trail
    let i = t.length - 1
    while (i > 0 && t[i - 1].at > d) i--
    return t[Math.max(0, i - 1)]
  }

  updatePresence(dt) {
    const s = this.follower, p = this.player, { mode, min = 0, count = 1, pace = 0.93, idle = 0.5 } = this.cfg.presence
    if (!s.trail.length || p.moved > 0) {
      s.length += p.moved
      s.trail.push({ x: p.x, z: p.z, at: s.length })
      while (s.trail.length > 2 && s.trail[1].at < s.length - 16) s.trail.shift()
    }
    if (!s.on) {
      if (s.length < s.gap) return
      s.on = true
      s.at = s.length - s.gap
    }
    const was = s.at, moving = p.moved > 0.2 * dt
    const dist = Math.hypot(s.x - p.x, s.z - p.z), seen = s.hide <= 0 && s.bodies.length > 0 && dist < 8 && this.facing(s.x, s.z) > 0.72
    s.hide -= dt
    if (mode === 'hunt') {
      s.at = Math.min(s.length, s.at + (moving ? this.cfg.speed * pace : idle) * dt)
      s.gap = s.length - s.at
    } else if (mode === 'stand') {
      if (!seen) { s.gap = Math.max(min, s.gap - dt * 0.3); s.at = Math.max(s.at, s.length - s.gap) }
      if (s.hide <= 0 && s.bodies.length && dist < 0.5) this.vanish(this.between(2.5, 6))
    } else {
      if (moving) s.gap = Math.max(min, s.gap - dt * 0.03)
      s.at = Math.max(s.at, s.length - s.gap)
    }
    if (mode === 'watch') {
      s.seen = seen ? s.seen + dt : 0
      if (s.seen > s.limit || (s.hide <= 0 && s.bodies.length && dist < 0.6)) this.vanish(Math.max(min, s.gap - 0.6))
    }
    const at = this.trailAt(s.at)
    s.x = at.x; s.z = at.z
    s.bodies = mode === 'echo' || s.hide > 0 ? [] : Array.from({ length: count }, (_, i) => this.trailAt(s.at - i * 0.75)).filter((b, i) => i === 0 || Math.hypot(b.x - p.x, b.z - p.z) > 0.6)
    if (mode === 'crowd' && dist < 0.6) s.bodies = s.bodies.slice(1)

    // You hear it walk, and one step too many after you stop.
    s.step += s.at - was
    s.still = moving ? 0 : s.still + dt
    const extra = s.still > s.late && s.still - dt <= s.late && s.length > s.gap
    if (extra) s.late = this.between(0.25, 2.2)
    if (s.hide <= 0 && (s.step > 0.5 || extra)) { s.step = 0; this.emit('stalk', { x: s.x, z: s.z, gap: s.gap }) }

    if (mode === 'hunt' && (s.gap < 0.45 || Math.hypot(s.x - p.x, s.z - p.z) < 0.4)) {
      this.emit('caught')
      this.nerve = 0
    }
  }

  vanish(gap) {
    Object.assign(this.follower, { hide: this.between(2, 13), limit: this.between(0.15, 1.4), seen: 0, gap })
    this.hurt(0.03)
    this.emit('shade')
  }

  updateNode() {
    const n = this.node, p = this.player
    if (Math.hypot(n.x - p.x, n.z - p.z) < 0.42) {
      if (this.above) { this.pending = 'rise'; return }
      this.done = true
      this.emit('complete', { loop: this.loop })
    }
  }
}
