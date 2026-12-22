import test from 'node:test'
import assert from 'node:assert/strict'
import { DIRS, yawOf } from '../src/maze.js'
import { LOOPS } from '../src/loops.js'
import { Sim } from '../src/sim.js'
import { catalog, PROPS, arrange } from '../src/scenes.js'
import { Pilot } from '../src/pilot.js'

const DT = 1 / 60
const make = (loop, seed, emit) => { const s = new Sim(emit); s.load(loop, seed); return s }
const run = (sim, secs, each = () => {}) => { for (let t = 0; t < secs && !sim.done; t += DT) { each(); sim.update(DT) } }
const shape = (sim) => sim.maze.grid.map((r) => r.map((c) => (c ? '.' : '#')).join('')).join('\n')
const connected = (m) => m.distances(m.cells()[0]).size === m.cells().length

test('levels differ from each other and between plays, and the shape moves', () => {
  LOOPS.forEach((l, i) => {
    const plays = Array.from({ length: 20 }, (_, s) => make(i, s * 104729))
    assert.ok(new Set(plays.map(shape)).size >= 19, `loop ${i} layouts`)
    assert.ok(new Set(plays.map((s) => `${s.node.x},${s.node.z}`)).size >= 6, `loop ${i} shape spots`)
  })
})

test('mazes get bigger', () => {
  const size = (i) => make(i, 1).maze.cells().length
  assert.ok(size(0) < size(1) && size(1) < size(4) && size(4) < size(9))
})

test('forward moves where the camera looks, in both control modes', () => {
  for (const loop of [0, 5]) {
    const sim = make(loop, 3), { x, z, yaw } = sim.player
    sim.input.fwd = 1
    run(sim, 1)
    assert.ok((sim.player.x - x) * -Math.sin(yaw) + (sim.player.z - z) * -Math.cos(yaw) > 0.5, `loop ${loop}`)
  }
})

test('right turn is a turn to the right', () => {
  const sim = make(0, 1), was = sim.player.dir
  sim.turn(1); run(sim, 1)
  assert.equal(sim.player.dir, (was + 1) % 4)
  assert.equal(sim.player.yaw, yawOf(sim.player.dir))
})

test('player can never leave the corridors, even while the maze moves', () => {
  for (let loop = 0; loop < 10; loop++) {
    const sim = make(loop, 11 + loop)
    let s = 7 + loop
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    run(sim, 60, () => {
      if (rnd() < 0.03) { sim.input.fwd = Math.floor(rnd() * 3) - 1; sim.input.strafe = sim.free ? Math.floor(rnd() * 3) - 1 : 0; sim.turn(rnd() < 0.5 ? -1 : 1); sim.look(rnd() * 2 - 1, 0) }
      assert.ok(sim.maze.open(Math.floor(sim.player.x), Math.floor(sim.player.z)))
    })
  }
})

test('late mazes rearrange out of sight and stay connected', () => {
  for (const loop of [5, 6, 7, 9]) for (let seed = 0; seed < 5; seed++) {
    let shifts = 0
    const sim = make(loop, seed, (e) => { if (e === 'shift') shifts++ }), before = shape(sim)
    for (let k = 0; k < 40; k++) {
      sim.time += LOOPS[loop].shift * 1.5 + 1
      const p = sim.player, was = sim.maze.grid.map((r) => [...r])
      sim.updateShift()
      assert.ok(connected(sim.maze))
      was.forEach((row, z) => row.forEach((c, x) => {
        if (c !== sim.maze.open(x, z)) assert.ok(Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) >= 3, 'changed too close')
      }))
      for (const o of sim.odd.filter((o) => o.dir !== undefined)) assert.ok(!sim.maze.open(o.cell.x + DIRS[o.dir][0], o.cell.z + DIRS[o.dir][1]))
    }
    assert.ok(shifts > 5 && shape(sim) !== before, `loop ${loop} seed ${seed}: ${shifts}`)
  }
})

test('stopping while hunted ends in a blackout, and coming round is kinder', () => {
  const events = [], sim = make(8, 2, (e) => events.push(e)), pilot = new Pilot(sim)
  run(sim, 6, () => pilot.update(DT))
  sim.input.fwd = 0
  run(sim, 15)
  assert.ok(events.includes('caught') && events.includes('faint') && sim.fainted)
  const far = (s) => s.maze.distances(s.start).get(`${Math.floor(s.node.x)},${Math.floor(s.node.z)}`)
  let first = 0, third = 0
  for (let k = 0; k < 40; k++) {
    const s = make(8, k * 13); first += far(s)
    s.retry(k * 13); s.retry(k * 13); s.retry(k * 13); third += far(s)
    assert.deepEqual([s.loop, s.fails, s.nerve, s.fainted], [8, 3, 1, false])
  }
  assert.ok(third < first * 0.75, `${third} < ${first}`)
})

test('levels 1 to 4 can never be failed, 5 to 10 can, and only after minutes', () => {
  for (let loop = 0; loop < 10; loop++) {
    const sim = make(loop, 4)
    sim.updatePresence = sim.updateStill = () => {} // standing still is its own ending on level 10
    let t = 0
    while (t < 900 && !sim.fainted) { sim.update(0.1); t += 0.1 }
    assert.equal(sim.fainted, loop >= 4, `loop ${loop}`)
    if (loop >= 4) assert.ok(t > 150, `loop ${loop} lasts ${t}`)
  }
})

test('levels 2 to 10 each own at least 100 scenes, and share none', () => {
  const owner = new Map()
  for (let loop = 1; loop < 10; loop++) {
    const all = catalog(loop)
    assert.ok(all.length >= 100, `loop ${loop}: ${all.length}`)
    for (const s of all) {
      assert.ok(PROPS[s.prop], s.prop)
      assert.ok(arrange(s.how, 2, Math.random).length, s.how)
      assert.ok(!owner.has(s.id), `${s.id} in loops ${owner.get(s.id)} and ${loop}`)
      owner.set(s.id, loop)
    }
  }
})

test('no scene repeats until a level has shown nearly all of them', () => {
  const seen = new Set()
  let plays = 0
  for (; plays < 25; plays++) {
    const sim = make(7, plays); sim.load(7, plays, seen)
    for (const s of sim.scenes) { assert.ok(!seen.has(s.id), `play ${plays}`); seen.add(s.id) }
    if (seen.size >= 80) break
  }
  assert.ok(plays >= 12)
})

test('the shape is always the way out: nothing else is needed', () => {
  for (let loop = 0; loop < 10; loop++) {
    const sim = make(loop, 5)
    Object.assign(sim.player, { x: sim.node.x, z: sim.node.z, cell: { x: Math.floor(sim.node.x), z: Math.floor(sim.node.z) } })
    sim.update(DT)
    assert.ok(sim.done, `loop ${loop}`)
  }
})

test('the Start button hangs in view and is pressed by walking through it', () => {
  for (let loop = 0; loop < 10; loop++) {
    const events = [], sim = make(loop, 9, (e) => events.push(e))
    assert.ok(sim.facing(sim.button.x, sim.button.z) > 0.999, `loop ${loop} straight ahead`)
    sim.input.fwd = 1
    run(sim, 2)
    assert.ok(events.includes('press'), `loop ${loop} pressed`)
  }
})

test('a rat you meet leads you to the shape', () => {
  for (const loop of [0, 1, 3, 4, 5]) for (let seed = 0; seed < 4; seed++) {
    const sim = make(loop, seed), r = sim.rats.find((r) => r.roams), p = sim.player
    p.x = r.x; p.z = r.z
    let there = false
    for (let t = 0; t < 150 && !there; t += DT) {
      if (Math.hypot(r.x - p.x, r.z - p.z) > 0.8) { p.x += (r.x - p.x) * 0.05; p.z += (r.z - p.z) * 0.05 }
      sim.updateRats(DT)
      assert.ok(sim.maze.open(Math.floor(r.x), Math.floor(r.z)))
      there = Math.hypot(r.x - sim.node.x, r.z - sim.node.z) < 0.1
    }
    assert.ok(there, `loop ${loop} seed ${seed}`)
  }
})

test('the presence follows, reacts to being looked at, and only hunts in loop 8', () => {
  for (let loop = 2; loop < 10; loop++) {
    const count = {}, sim = make(loop, 3, (e) => { count[e] = (count[e] || 0) + 1 }), pilot = new Pilot(sim)
    let bodies = 0
    for (let t = 0; t < 14 && !sim.done; t += DT) { pilot.update(DT); sim.update(DT); bodies = Math.max(bodies, sim.follower.bodies.length) }
    const mode = sim.cfg.presence.mode
    assert.ok(count.stalk > 0, `loop ${loop} heard`)
    assert.equal(bodies > 0, mode !== 'echo', `loop ${loop} seen`)
    if (mode === 'crowd') assert.ok(bodies >= 4)
    if (mode !== 'hunt') assert.ok(!count.caught)
    if (mode === 'watch' || mode === 'stand') {
      const f = sim.follower, p = sim.player
      sim.input.fwd = 0
      f.hide = 0; sim.update(DT); sim.update(DT)
      p.look = 0; p.yaw = Math.atan2(-(f.x - p.x), -(f.z - p.z)); p.turning = p.move = null
      if (sim.facing(f.x, f.z) < 0.9) continue // round a corner this time
      const at = f.at
      for (let t = 0; t < 1; t += DT) sim.updatePresence(DT)
      if (mode === 'watch') assert.equal(f.bodies.length, 0, 'gone once looked at')
      else assert.equal(f.at, at, 'frozen while looked at')
    }
  }
})


test('with a thumbstick every level moves smoothly, in proportion, and can be finished', () => {
  for (let loop = 0; loop < 5; loop++) {
    const walk = (push) => { const s = make(loop, 3), { x, z } = s.player; s.setSmooth(true); s.input.fwd = push; run(s, 0.8); return Math.hypot(s.player.x - x, s.player.z - z) }
    assert.ok(Math.abs(walk(0.5) / walk(1) - 0.5) < 0.05, `loop ${loop} half push, half speed`)
    const sim = make(loop, 40 + loop), pilot = new Pilot(sim)
    sim.setSmooth(true)
    sim.look(0.3, 0)
    assert.ok(Math.abs(sim.player.yaw - yawOf(sim.start.dir) + 0.3) < 1e-9, 'turns freely')
    while (!sim.done && sim.time < 300) { pilot.update(DT); sim.update(DT) }
    assert.ok(sim.done, `loop ${loop}`)
  }
})

test('the depth meter: starts lower each level, every hit shows, falling sinks and climbing out lifts', () => {
  let last = -1
  for (let loop = 0; loop < 10; loop++) {
    const sim = make(loop, 9)
    if (loop < 4) { assert.equal(sim.depth, 0); sim.hurt(0.5); assert.equal(sim.depth, 0); continue }
    assert.ok(sim.depth > last && sim.depth < 0.4, `loop ${loop} starts at ${sim.depth}`)
    last = sim.depth
    const events = []
    sim.emit = (e) => events.push(e)
    sim.hurt(0.15)
    assert.ok(sim.depth > last + 0.08 && events.includes('sink'))
    for (const nerve of [1, 0.6, 0.3, 0.1]) {
      sim.nerve = nerve
      const before = sim.depth
      sim.descend()
      const down = sim.depth
      assert.ok(down >= before - 1e-9 && down < 1, `loop ${loop} fell from ${before} to ${down}`)
      sim.rise()
      assert.ok(sim.depth < down, 'climbing out')
    }
    sim.nerve = 0
    assert.equal(sim.depth, 1)
  }
})
