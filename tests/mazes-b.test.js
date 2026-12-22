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

test('100 mazes per loop: connected, everything on a sensible spot', () => {
  LOOPS.forEach((l, i) => {
    for (let seed = 100; seed < 200; seed++) {
      const sim = make(i, seed * 7919), { maze: m, start } = sim, at = `loop ${i} seed ${seed}`
      assert.ok(connected(m), at)
      assert.ok(m.run(start.x, start.z, start.dir) >= 3, `${at} start faces a corridor`)
      const exit = { x: Math.floor(sim.node.x), z: Math.floor(sim.node.z) }
      const d = m.distances(start)
      assert.ok(d.get(`${exit.x},${exit.z}`)   >= Math.max(...d.values()) * 0.7, `${at} exit is far`)
      for (const o of sim.odd.filter((o) => o.cell)) {
        assert.ok(m.open(o.cell.x, o.cell.z), `${at} ${o.id}`)
        if (o.dir !== undefined) assert.ok(!m.open(o.cell.x + DIRS[o.dir][0], o.cell.z + DIRS[o.dir][1]), `${at} ${o.id} has a wall`)
      }
      for (const r of sim.rats) assert.ok(m.sight(r.a.x + 0.5, r.a.z + 0.5, r.b.x + 0.5, r.b.z + 0.5), `${at} rat path`)
    }
  })
})

