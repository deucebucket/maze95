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

test('200 mazes per loop: connected, everything on a sensible spot', () => {
  LOOPS.forEach((l, i) => {
    for (let seed = 0; seed < 200; seed++) {
      const sim = make(i, seed * 7919), { maze: m, start } = sim, at = `loop ${i} seed ${seed}`
      assert.ok(connected(m), at)
      assert.ok(m.run(start.x, start.z, start.dir) >= 3, `${at} start faces a corridor`)
      const exit = { x: Math.floor(sim.node.x), z: Math.floor(sim.node.z) }
      const d = m.distances(start)
      assert.ok(d.get(`${exit.x},${exit.z}`) >= Math.max(...d.values()) * 0.6, `${at} exit is far`)
      for (const o of sim.odd.filter((o) => o.cell)) {
        assert.ok(m.open(o.cell.x, o.cell.z), `${at} ${o.id}`)
        if (o.dir !== undefined) assert.ok(!m.open(o.cell.x + DIRS[o.dir][0], o.cell.z + DIRS[o.dir][1]), `${at} ${o.id} has a wall`)
      }
      for (const r of sim.rats) assert.ok(m.sight(r.a.x + 0.5, r.a.z + 0.5, r.b.x + 0.5, r.b.z + 0.5), `${at} rat path`)
    }
  })
})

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
      sim.time += LOOPS[loop].shift + 1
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

test('exit stays asleep until enough is noticed', () => {
  const sim = make(1, 5)
  Object.assign(sim.player, { x: sim.node.x, z: sim.node.z, cell: { x: Math.floor(sim.node.x), z: Math.floor(sim.node.z) } })
  sim.update(DT)
  assert.equal(sim.done, false)
  sim.notice('logo'); sim.notice('wood'); sim.update(DT)
  assert.equal(sim.done, true)
})

test('stalker catches a player who stops, and sends them back', () => {
  const events = []
  const sim = make(8, 2, (e) => events.push(e)), pilot = new Pilot(sim)
  run(sim, 6, () => pilot.update(DT))
  sim.input.fwd = 0
  run(sim, 15)
  assert.ok(events.includes('caught'))
  assert.deepEqual(sim.player.cell, { x: sim.start.x, z: sim.start.z })
})

test('a rat you meet leads you to something you missed, then to the exit', () => {
  for (const loop of [0, 1, 3, 4, 5]) for (let seed = 0; seed < 4; seed++) {
    const events = []
    const sim = make(loop, seed, (e) => events.push(e)), r = sim.rats.find((r) => r.roams), p = sim.player
    const follow = (goal) => {
      for (let t = 0; t < 120; t += DT) {
        if (Math.hypot(r.x - p.x, r.z - p.z) > 0.8) { p.x += (r.x - p.x) * 0.05; p.z += (r.z - p.z) * 0.05 }
        sim.updateRats(DT)
        assert.ok(sim.maze.open(Math.floor(r.x), Math.floor(r.z)))
        if (Math.floor(r.x) === goal.x && Math.floor(r.z) === goal.z) return true
      }
      return false
    }
    p.x = r.x; p.z = r.z
    if (!sim.node.awake) {
      const goal = sim.ratTarget({ x: Math.floor(r.x), z: Math.floor(r.z) })
      assert.ok(sim.odd.some((o) => o.cell === goal))
      assert.ok(follow(goal), `loop ${loop} change`)
      sim.node.awake = true
    }
    assert.ok(follow({ x: Math.floor(sim.node.x), z: Math.floor(sim.node.z) }), `loop ${loop} exit`)
    assert.ok(events.includes('squeak'))
  }
})

test('the sign counts what is left up close, and reads Open when the exit wakes', () => {
  assert.equal(make(0, 1).sign, 'OpenGL')
  const sim = make(1, 1)
  assert.equal(sim.sign, 'OpenGL')
  sim.player.x = sim.logo.x + 0.5; sim.player.z = sim.logo.z + 0.5
  assert.equal(sim.sign, '2 left')
  sim.notice('wood'); sim.notice('sign')
  assert.equal(sim.sign, 'Open')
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

test('scenes sit in solid wall beside a corridor, and stay there when the maze moves', () => {
  for (let loop = 1; loop < 10; loop++) for (let seed = 0; seed < 60; seed++) {
    const sim = make(loop, seed * 31)
    assert.ok(sim.scenes.length >= 2)
    if (sim.cfg.shift) for (let k = 0; k < 10; k++) { sim.time += sim.cfg.shift + 1; sim.updateShift() }
    const cells = sim.scenes.flatMap((s) => s.cells.map((c) => `${c.x},${c.z}`))
    assert.equal(new Set(cells).size, cells.length)
    for (const s of sim.scenes) {
      assert.ok(sim.maze.open(s.front.x, s.front.z))
      for (const c of s.cells) assert.ok(!sim.maze.open(c.x, c.z), `loop ${loop} seed ${seed}`)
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
