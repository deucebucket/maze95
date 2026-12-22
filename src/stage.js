// Builds and animates the scenes. Flat, unlit boxes, like everything else in 1995.
import * as THREE from 'three'
import { DIRS, yawOf, rng } from './maze.js'
import { PROPS, arrange, COPIES } from './scenes.js'
import { scrawlTexture } from './textures.js'

const SIDE = [0.82, 0.7, 1.08, 0.5, 1, 0.62] // +x -x +y -y +z -z: baked light
const cache = new Map()
function propGeometry(name) {
  if (cache.has(name)) return cache.get(name)
  const pos = [], col = [], idx = [], c = new THREE.Color()
  for (const [w, h, d, x, y, z, color] of PROPS[name]) {
    const box = new THREE.BoxGeometry(w, h, d), p = box.attributes.position, base = pos.length / 3
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i) + x, p.getY(i) + y + h / 2, p.getZ(i) + z)
      c.set(color).multiplyScalar(SIDE[Math.floor(i / 4)])
      col.push(c.r, c.g, c.b)
    }
    for (const k of box.index.array) idx.push(base + k)
    box.dispose()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  cache.set(name, g)
  return g
}

export class Stage {
  constructor(sim) {
    this.sim = sim
    this.group = new THREE.Group()
    const { cfg } = sim
    this.items = sim.scenes.map((scene) => {
      const random = rng(scene.seed), [dx, dz] = DIRS[scene.dir], cell = scene.cells[0]
      const root = new THREE.Group()
      root.position.set(cell.x + 0.5, 0, cell.z + 0.5)
      root.rotation.y = yawOf(scene.dir) // local +z faces out to the corridor
      if (cfg.flip) { root.scale.y = -1; root.position.y = 1 }
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
      mat.color.setHSL(random(), 0.35 * random(), 0.86).multiplyScalar(Math.max(0.6, cfg.light))
      const spots = arrange(scene.how, scene.cells.length, random)
      if (scene.does === 'copies') {
        const one = spots[0]
        while (spots.length < COPIES) spots.push({ ...one, x: (random() - 0.5) * 0.7, z: 0.25 - random() * (scene.cells.length - 0.5), ry: (random() - 0.5) * 2, s: one.s * (0.5 + random() * 0.4) })
      }
      const squeeze = (0.5 - cfg.inset) / 0.5
      const parts = spots.map((spot) => {
        const own = mat.clone()
        own.color.offsetHSL((random() - 0.5) * 0.08, 0, (random() - 0.5) * 0.2)
        const m = new THREE.Mesh(propGeometry(scene.prop), own)
        spot.s *= 0.9 + random() * 0.2; spot.sy *= 0.92 + random() * 0.16
        spot.x *= squeeze; spot.s *= squeeze
        m.rotation.order = 'ZXY'
        root.add(m)
        return { m, spot, bright: own.color.clone(), k: random() * 6.28 }
      })
      if (scene.words) {
        const t = new THREE.Mesh(new THREE.PlaneGeometry(0.8 * squeeze, 0.4 * squeeze), new THREE.MeshBasicMaterial({ map: scrawlTexture(scene.words), alphaTest: 0.5, side: THREE.DoubleSide }))
        t.position.set(0, 0.72, -(scene.cells.length - 0.5) + cfg.inset + 0.04)
        t.rotation.z = (random() - 0.5) * 0.12
        root.add(t)
      }
      this.group.add(root)
      return { scene, parts, cx: cell.x + 0.5, cz: cell.z + 0.5, dx, dz }
    })
  }

  update(dt, time) {
    const p = this.sim.player, yaw = this.sim.viewYaw
    for (const it of this.items) {
      const vx = it.cx - p.x, vz = it.cz - p.z, dist = Math.hypot(vx, vz)
      if (dist > 9) continue
      const st = it.scene.state, does = it.scene.does
      const seen = (-Math.sin(yaw) * vx - Math.cos(yaw) * vz) / (dist || 1) > 0.55 && dist < 6
      if (st.seen && !seen) st.away = (st.away || 1) + 1 // each time you look away
      st.seen = seen
      // The player in the scene's own frame: +z out of the wall, x across it.
      const lz = vx * it.dx + vz * it.dz, lx = -(-vx * -it.dz + -vz * it.dx) * -1
      const near = Math.max(0, Math.min(1, (3 - dist) / 2))
      if (does === 'vanish' && seen && dist < 1.8) st.gone = (st.gone || 0) + dt
      if (does === 'approach' && !seen) st.step = Math.min(1, (st.step || 0) + dt * 0.35)
      it.parts.forEach(({ m, spot: s, k, bright }, i) => {
        if (does === 'lit') m.material.color.copy(bright).multiplyScalar(0.72 + 0.28 * Math.sin(time * 2.1 + k) * Math.sin(time * 3.7 + 1))
        let { x, y, z, rx, ry, rz } = s, sc = s.s, sy = s.sy, on = true
        if (does === 'sway') rz += Math.sin(time * 0.9 + k) * 0.05
        if (does === 'turns') { const want = Math.atan2(lx - x, lz - z); st.turn ??= {}; const was = st.turn[i] ?? ry; ry = st.turn[i] = was + Math.atan2(Math.sin(want - was), Math.cos(want - was)) * Math.min(1, dt * 1.6) }
        if (does === 'vanish') on = !(st.gone > 0.6)
        if (does === 'stretch') sy *= 1 + near * 1.1
        if (does === 'sink') y -= near * 0.75
        if (does === 'breathes') sc *= 1 + Math.sin(time * 1.5 + k * 0.3) * 0.07
        if (does === 'shivers') { x += (Math.random() - 0.5) * 0.02; ry += (Math.random() - 0.5) * 0.08 }
        if (does === 'approach') z += (0.32 - z) * (st.step || 0)
        if (does === 'copies') on = i < (st.away || 1)
        if (does === 'spin') ry += time * 0.7 + k
        if (does === 'mimic') { x += Math.max(-0.25, Math.min(0.25, lx * 0.4)); ry = Math.atan2(lx - x, lz - z); y += Math.abs(Math.sin(p.x * 5 + p.z * 5)) * 0.04 }
        if (does === 'orbit') { const a = time * 0.6 + i * 6.28 / it.parts.length; x = Math.sin(a) * 0.3 + x * 0.2; z = z * 0.7 + Math.cos(a) * 0.15; ry += a }
        if (s.hang !== undefined) y += Math.sin(time * 0.8 + k) * 0.05
        m.visible = on
        m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sc, sc * sy, sc)
      })
    }
  }

  dispose() { this.group.traverse((o) => o.material?.dispose()) }
}
