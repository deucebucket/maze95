import test from 'node:test'
import assert from 'node:assert/strict'
import { Maze, LAYOUT, DIRS, START, yawOf, E } from '../src/maze.js'
import { LOOPS } from '../src/loops.js'
import { Sim } from '../src/sim.js'
import { Pilot } from '../src/pilot.js'

const DT = 1 / 60
const run = (sim, secs, each = () => {}) => { for (let t = 0; t < secs && !sim.done; t += DT) { each(); sim.update(DT) } }

test('layout is 10x10 and fully connected', () => {
  assert.equal(LAYOUT.length, 10)
  assert.ok(LAYOUT.every((r) => r.length === 10))
  const m = new Maze()
  assert.equal(m.distances(START).size, m.cells().length)
})

test('player starts looking down an open corridor, not into a wall', () => {
  assert.ok(new Maze().run(START.x, START.z, START.dir) >= 3)
})

test('forward moves where the camera looks, in both control modes', () => {
  for (const loop of [0, 5]) {
    const sim = new Sim(); sim.load(loop)
    const { x, z, yaw } = sim.player
    sim.input.fwd = 1
    run(sim, 1)
    const dot = (sim.player.x - x) * -Math.sin(yaw) + (sim.player.z - z) * -Math.cos(yaw)
    assert.ok(dot > 0.5, `loop ${loop} moved ${dot}`)
  }
})

test('right turn is a turn to the right', () => {
  const sim = new Sim()
  sim.turn(1); run(sim, 1)
  assert.equal(sim.player.dir, (E + 1) % 4)
  assert.ok(Math.abs(Math.sin(sim.player.yaw - yawOf(2))) < 1e-9)
})

test('player can never leave the corridors', () => {
  for (let loop = 0; loop < 10; loop++) {
    const sim = new Sim(); sim.load(loop)
    let s = 7 + loop
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    run(sim, 60, () => {
      if (rnd() < 0.03) { sim.input.fwd = Math.floor(rnd() * 3) - 1; sim.input.strafe = sim.free ? Math.floor(rnd() * 3) - 1 : 0; sim.turn(rnd() < 0.5 ? -1 : 1); sim.look(rnd() * 2 - 1, 0) }
      assert.ok(sim.maze.open(Math.floor(sim.player.x), Math.floor(sim.player.z)))
    })
  }
})

test('every oddity and exit sits on an open cell, and wall oddities on a real wall', () => {
  LOOPS.forEach((l, i) => {
    const sim = new Sim(); sim.load(i)
    assert.ok(sim.maze.open(Math.floor(sim.node.x), Math.floor(sim.node.z)), `exit ${i}`)
    for (const o of sim.odd.filter((o) => o.cell)) {
      assert.ok(sim.maze.open(o.cell.x, o.cell.z), `${i}:${o.id}`)
      if (o.dir !== undefined) assert.ok(!sim.maze.open(o.cell.x + DIRS[o.dir][0], o.cell.z + DIRS[o.dir][1]), `${i}:${o.id} wall`)
    }
  })
})

test('each oddity can be noticed individually', () => {
  LOOPS.forEach((l, i) => l.odd.filter((o) => o.at).forEach((o) => {
    const sim = new Sim(); sim.load(i)
    sim.odd = sim.odd.filter((x) => x.id === o.id)
    const pilot = new Pilot(sim)
    for (let t = 0; t < 120 && !sim.noticed.has(o.id); t += DT) { sim.node.awake = false; pilot.update(DT); sim.update(DT) }
    assert.ok(sim.noticed.has(o.id), `${i}:${o.id}`)
  }))
})

test('exit stays asleep until enough is noticed', () => {
  const sim = new Sim(); sim.load(1)
  sim.player.cell = { x: 9, z: 9 }; sim.player.x = sim.player.z = 9.5
  sim.update(DT)
  assert.equal(sim.done, false)
  sim.notice('logo'); sim.notice('wood'); sim.update(DT)
  assert.equal(sim.done, true)
})

test('stalker catches a player who stops, and sends them back', () => {
  const events = []
  const sim = new Sim((e) => events.push(e)); sim.load(8)
  const pilot = new Pilot(sim)
  run(sim, 6, () => pilot.update(DT))
  sim.input.fwd = 0
  run(sim, 15)
  assert.ok(events.includes('caught'))
  assert.equal(sim.player.cell.x, START.x)
})

test('all ten loops can be finished with player inputs', (t) => {
  const sim = new Sim()
  for (let i = 0; i < 10; i++) {
    sim.load(i)
    const pilot = new Pilot(sim)
    run(sim, 240, () => pilot.update(DT))
    assert.ok(sim.done, `loop ${i} not finished`)
    t.diagnostic(`loop ${i}: ${sim.time.toFixed(0)}s`)
  }
})

test('a rat you meet leads you to something you missed, then to the exit', () => {
  for (const loop of [0, 1, 3, 4, 5]) {
    const events = []
    const sim = new Sim((e) => events.push(e)); sim.load(loop)
    const r = sim.rats[0], p = sim.player
    const follow = (goal) => {
      for (let t = 0; t < 90; t += DT) {
        // stay one step behind the rat
        const d = Math.hypot(r.x - p.x, r.z - p.z)
        if (d > 0.8) { p.x += (r.x - p.x) * 0.05; p.z += (r.z - p.z) * 0.05 }
        sim.updateRats(DT)
        assert.ok(sim.maze.open(Math.floor(r.x), Math.floor(r.z)))
        if (Math.floor(r.x) === goal.x && Math.floor(r.z) === goal.z) return true
      }
      return false
    }
    p.x = r.x; p.z = r.z
    const exit = { x: Math.floor(sim.node.x), z: Math.floor(sim.node.z) }
    if (!sim.node.awake) {
      const goal = sim.ratTarget({ x: Math.floor(r.x), z: Math.floor(r.z) })
      assert.ok(sim.odd.some((o) => o.cell === goal))
      assert.ok(follow(goal), `loop ${loop} change`)
      sim.node.awake = true
    }
    assert.ok(follow(exit), `loop ${loop} exit`)
    assert.ok(events.includes('squeak'))
  }
})

test('the sign counts what is left up close, and reads Open when the exit wakes', () => {
  const sim = new Sim()
  assert.equal(sim.sign, 'OpenGL')
  sim.load(1)
  assert.equal(sim.sign, 'OpenGL')
  sim.player.x = 4.5; sim.player.z = 7.5
  assert.equal(sim.sign, '2 left')
  sim.notice('wood'); sim.notice('sign')
  assert.equal(sim.sign, 'Open')
})
