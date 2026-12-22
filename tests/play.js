import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim } from '../src/sim.js'
import { Pilot } from '../src/pilot.js'

export function playthroughs(first, count) {
  test(`${count} whole games can be finished with player inputs`, (t) => {
    const worst = Array(10).fill(0), sum = Array(10).fill(0)
    for (let seed = first; seed < first + count; seed++) {
      const sim = new Sim()
      for (let i = 0; i < 10; i++) {
        sim.load(i, seed * 6151 + i)
        const pilot = new Pilot(sim)
        while (!sim.done && sim.time < 400) { pilot.update(1 / 60); sim.update(1 / 60) }
        assert.ok(sim.done, `game ${seed} loop ${i} not finished`)
        worst[i] = Math.max(worst[i], sim.time); sum[i] += sim.time
      }
    }
    t.diagnostic(`average s: ${sum.map((s) => (s / count).toFixed(0))} | longest s: ${worst.map((s) => s.toFixed(0))}`)
  })
}
