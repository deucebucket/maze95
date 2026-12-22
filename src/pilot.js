// Plays the game through the same inputs a person has. Drives the little
// preview monitor in the menu, and proves in tests that every loop can be finished.
import { DIRS, yawOf, wrap } from './maze.js'

export class Pilot {
  constructor(sim, { wander = false, random = Math.random } = {}) {
    Object.assign(this, { sim, wander, random, goal: null })
  }

  target() {
    const { sim } = this
    if (this.wander) {
      const c = sim.player.cell
      if (!this.goal || (c.x === this.goal.x && c.z === this.goal.z)) {
        const cells = sim.maze.cells()
        this.goal = cells[Math.floor(this.random() * cells.length)]
      }
      return { cell: this.goal }
    }
    if (!sim.node.awake) {
      const o = sim.odd.find((x) => x.cell && !sim.noticed.has(x.id))
      if (o) return { cell: o.cell, dir: o.dir }
    }
    return { cell: { x: Math.floor(sim.node.x), z: Math.floor(sim.node.z) } }
  }

  update(dt) {
    const { sim } = this, p = sim.player
    sim.input.fwd = 0
    const t = this.target()
    const cell = !sim.free && p.move ? p.move.to : p.cell
    let want = sim.maze.stepToward(cell, t.cell)
    const arrived = want < 0
    if (arrived) want = t.dir ?? p.dir
    if (sim.free) return this.steer(dt, want, arrived)
    if (p.dir === want) sim.input.fwd = arrived ? 0 : 1
    else if (!p.move && !p.turning) sim.turn((want - p.dir + 4) % 4 === 3 ? -1 : 1)
  }

  steer(dt, want, arrived) {
    const { sim } = this, p = sim.player, [dx, dz] = DIRS[want]
    const cx = p.cell.x + 0.5, cz = p.cell.z + 0.5
    const off = Math.abs(dx ? p.z - cz : p.x - cx)
    let yaw = yawOf(want), go = !arrived
    if (!arrived) {
      const tx = off > 0.12 ? cx : cx + dx, tz = off > 0.12 ? cz : cz + dz
      yaw = Math.atan2(-(tx - p.x), -(tz - p.z))
    }
    if (arrived) {
      const nx = cx - p.x, nz = cz - p.z
      if (Math.hypot(nx, nz) > 0.15) { yaw = Math.atan2(-nx, -nz); go = true }
    }
    const err = wrap(yaw - p.yaw)
    sim.look(-Math.sign(err) * Math.min(Math.abs(err), dt * 5), 0)
    sim.input.fwd = go && Math.abs(err) < 0.5 ? 1 : 0
  }
}
