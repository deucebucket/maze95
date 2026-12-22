import test from 'node:test'
import assert from 'node:assert/strict'
import { DIRS, yawOf } from '../src/maze.js'
import { LOOPS } from '../src/loops.js'
import { Sim } from '../src/sim.js'
import { catalog, PROPS, arrange } from '../src/scenes.js'
import { Pilot } from '../src/pilot.js'
import { MESSAGES } from '../src/story.js'

const DT = 1 / 60
const make = (loop, seed, emit) => { const s = new Sim(emit); s.load(loop, seed); return s }
const run = (sim, secs, each = () => {}) => { for (let t = 0; t < secs && !sim.done; t += DT) { each(); sim.update(DT) } }
const shape = (sim) => sim.maze.grid.map((r) => r.map((c) => (c ? '.' : '#')).join('')).join('\n')
const connected = (m) => m.distances(m.cells()[0]).size === m.cells().length

test('scenes sit in solid wall beside a corridor, and stay there when the maze moves', () => {
  for (let loop = 1; loop < 10; loop++) for (let seed = 0; seed < 60; seed++) {
    const sim = make(loop, seed * 31)
    assert.ok(sim.scenes.length >= 1)
    if (sim.cfg.shift) for (let k = 0; k < 10; k++) { sim.time += sim.cfg.shift + 1; sim.updateShift() }
    const cells = sim.scenes.flatMap((s) => s.cells.map((c) => `${c.x},${c.z}`))
    assert.equal(new Set(cells).size, cells.length)
    for (const s of sim.scenes) {
      assert.ok(sim.maze.open(s.front.x, s.front.z))
      for (const c of s.cells) assert.ok(!sim.maze.open(c.x, c.z), `loop ${loop} seed ${seed}`)
    }
  }
})

test('things on shelves are within reach and do what they say', () => {
  for (let loop = 1; loop < 10; loop++) for (let seed = 0; seed < 25; seed++) {
    const sim = make(loop, seed * 77), at = `loop ${loop} seed ${seed}`
    assert.ok(sim.items.length >= 1, at)
    for (const o of sim.items) {
      const p = sim.player
      Object.assign(p, { x: o.cell.x + 0.5, z: o.cell.z + 0.5, cell: { ...o.cell }, yaw: yawOf(o.dir), look: 0 })
      sim.nerve = 0.4
      sim.updateNear()
      assert.equal(sim.near, o, `${at} ${o.prop}`)
      assert.equal(sim.use(), o)
      if (o.does === 'calm' || o.does === 'light') assert.ok(sim.nerve > 0.6)
      sim.updateNear()
      assert.notEqual(sim.near, o)
    }
  }
})

test('messages arrive by themselves, in order, and do not start over after a blackout', () => {
  for (let loop = 0; loop < 10; loop++) {
    const got = [], sim = make(loop, 3, (e, m) => { if (e === 'message') got.push(m.text) })
    sim.updatePresence = sim.updateStill = () => {}
    for (let t = 0; t < 15.1; t += DT) sim.update(DT)
    assert.ok(loop ? got.length >= 1 : !got.length, `loop ${loop} first one within fifteen seconds, none on level 1`)
    sim.retry(4)
    for (let t = 0; t < 90; t += DT) sim.update(DT)
    assert.deepEqual(got, MESSAGES[loop].map((m) => m.text))
  }
  for (const m of MESSAGES.flat()) assert.ok(m.text && m.was && m.at)
})

test('holding still on the last level is the other way out, and only once asked', () => {
  for (let loop = 5; loop < 10; loop++) {
    const events = [], sim = make(loop, 6, (e) => events.push(e))
    if (loop < 9) sim.updatePresence = () => {}
    while (!sim.mail) sim.update(DT)
    assert.ok(!sim.done && sim.still < 0.1, 'not before he asks')
    for (let t = 0; t < 12; t += DT) sim.update(DT)
    assert.equal(events.includes('woken'), loop === 9, `loop ${loop}`)
  }
  const sim = make(9, 6), pilot = new Pilot(sim), events = []
  sim.emit = (e) => events.push(e)
  while (!sim.done && sim.time < 300) { pilot.update(DT); sim.update(DT) }
  assert.ok(events.includes('complete') && !events.includes('woken'), 'a player who keeps moving never triggers it')
})

test('holes drop you into the deep maze and its way out brings you back', () => {
  for (const loop of [5, 6, 7, 9]) for (let seed = 0; seed < 6; seed++) {
    const events = [], sim = make(loop, seed, (e) => events.push(e)), grid = sim.maze, hole = sim.traps[0]
    if (!hole) continue
    const there = () => Object.assign(sim.player, { cell: { x: Math.floor(sim.player.x), z: Math.floor(sim.player.z) } })
    Object.assign(sim.player, { x: hole.x, z: hole.z }); there()
    sim.update(DT)
    assert.ok(events.includes('fall') && sim.cfg.deep && sim.maze !== grid)
    const pilot = new Pilot(sim)
    let t = 0
    for (; t < 200 && sim.cfg.deep; t += DT) { pilot.update(DT); sim.update(DT); assert.ok(!sim.fainted, 'a player who keeps moving gets out') }
    assert.ok(events.includes('rise') && sim.maze === grid && sim.loop === loop && !sim.done, `loop ${loop} seed ${seed} after ${t}`)
    assert.ok(!sim.traps.some((q) => q.x === hole.x && q.z === hole.z))
  }
})

test('hands only take hold of someone hugging their wall', () => {
  for (const loop of [5, 6, 7, 8, 9]) {
    const sim = make(loop, 21), h = sim.hands[0], [dx, dz] = DIRS[h.dir]
    Object.assign(h, { out: true, far: 1, reach: 1, hold: 99 })
    sim.hands = [h]
    let grabs = 0
    sim.emit = (e) => { if (e === 'grab') grabs++ }
    const stand = (off) => { Object.assign(sim.player, { x: h.x + 0.5 + dx * off, z: h.z + 0.5 + dz * off }); for (let t = 0; t < 1; t += DT) sim.updateHands(DT) }
    stand(0); assert.equal(grabs, 0, `loop ${loop} middle`)
    stand(0.15); assert.equal(grabs, 1, `loop ${loop} wall`)
  }
})

test('look-alikes are harmless until level 7, where one of them is not', () => {
  for (let loop = 0; loop < 10; loop++) for (let seed = 0; seed < 30; seed++) {
    const sim = make(loop, seed), real = sim.lures.filter((l) => l.real)
    if (loop < 6) assert.equal(real.length, 0)
    if (loop === 6 && sim.lures.length) assert.equal(real.length, 1)
    for (const l of real) {
      let woke = 0
      sim.emit = (e) => { if (e === 'wake') woke++ }
      const [dx, dz] = DIRS[l.dir]
      Object.assign(sim.player, { x: l.cell.x + 0.5 - dx * 0.5, z: l.cell.z + 0.5 - dz * 0.5, yaw: yawOf(l.dir), look: 0 })
      for (let t = 0; t < 2; t += DT) sim.updateLures(DT)
      if (l.back) { assert.equal(woke, 0, 'waits for your back'); sim.player.yaw += Math.PI; sim.updateLures(DT) }
      assert.equal(woke, 1); sim.time += 2; sim.updateLures(); assert.ok(l.gone)
    }
  }
})

test('hands come out on their own time, never twice from one place, never in your face', () => {
  const firsts = new Set()
  for (const loop of [5, 7, 9]) for (let seed = 0; seed < 8; seed++) {
    const sim = make(loop, seed * 31), spots = new Map(), times = []
    // Nobody moves and nobody looks: they come anyway.
    for (let t = 0; t < 60; t += DT) {
      const was = sim.hands.map((h) => h.out)
      sim.updateHands(DT)
      sim.hands.forEach((h, i) => {
        if (!h.out || was[i]) return
        const key = `${h.x},${h.z}`, wall = DIRS[h.dir]
        assert.ok(sim.maze.open(h.x, h.z) && !sim.maze.open(h.x + wall[0], h.z + wall[1]), 'out of a real wall')
        assert.ok(Math.hypot(h.x + 0.5 - sim.player.x, h.z + 0.5 - sim.player.z) >= 1.3)
        assert.notEqual(spots.get(h), key, 'same place twice running')
        spots.set(h, key); times.push(t)
      })
    }
    assert.ok(times.length >= 3, `loop ${loop} seed ${seed}: ${times.length}`)
    firsts.add(times.map((t) => t.toFixed(1)).join())
  }
  assert.equal(firsts.size, 24, 'every play has its own timing')
})

test('water drips by itself from the third level on, and never the same twice', () => {
  const rhythm = (loop, seed) => { const at = [], sim = make(loop, seed, (e) => { if (e === 'drip') at.push(sim.time.toFixed(1)) }); for (let t = 0; t < 40; t += DT) { sim.time += DT; sim.updateDrips() } return at }
  for (let loop = 0; loop < 9; loop++) {
    const a = rhythm(loop, 1), b = rhythm(loop, 2)
    assert.equal(a.length > 0, loop >= 2, `loop ${loop}`)
    if (loop >= 2) assert.notDeepEqual(a, b)
  }
})

test('the first three levels stay quiet', () => {
  for (const l of LOOPS.slice(0, 3)) assert.ok(!l.trip && !l.dark && !l.hands && !l.traps && !l.blood && !l.fakes && !l.nerve && !l.shift)
})
