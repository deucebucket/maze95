// Builds and animates the scenes. Flat, unlit boxes, like everything else in 1995.
import * as THREE from 'three'
import { DIRS, yawOf, rng } from './maze.js'
import { arrange, COPIES } from './scenes.js'
import { PROPS, LURES } from './props.js'
import { artAt, propSheet, scrawlTexture } from './textures.js'

const cache = new Map(), UP = new THREE.Vector3(-0.25, 0.5, 0.83).normalize()
const SHAPES = {
  box: () => new THREE.BoxGeometry(1, 1, 1),
  cyl: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 10).rotateY(Math.PI),
  cone: () => new THREE.CylinderGeometry(0.34, 0.5, 1, 10).rotateY(Math.PI),
  spike: () => new THREE.CylinderGeometry(0.06, 0.5, 1, 10).rotateY(Math.PI),
  ball: () => new THREE.SphereGeometry(0.5, 10, 7).rotateY(Math.PI / 2),
  face: () => new THREE.PlaneGeometry(1, 1),
}
export function propGeometry(name) {
  if (cache.has(name)) return cache.get(name)
  const pos = [], col = [], uvs = [], idx = [], c = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3(), turn = new THREE.Euler()
  for (const [w, h, d, x, y, z, color, art, shape = 'box', rx = 0, ry = 0, rz = 0] of PROPS[name]) {
    const g = SHAPES[shape](), p = g.attributes.position, nm = g.attributes.normal, uv = g.attributes.uv, base = pos.length / 3, [u0, v0, u1, v1] = artAt(art)
    turn.set(rx, ry, rz)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).multiply({ x: w, y: h, z: d }).applyEuler(turn)
      n.fromBufferAttribute(nm, i).applyEuler(turn)
      const at = y + h / 2 + v.y
      pos.push(v.x + x, at, v.z + z)
      uvs.push(u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i))
      // Light from above and in front, and a little darker toward the floor.
      const light = art === 'glow' ? 1.3 : shape === 'face' ? 1.06 : (0.66 + 0.42 * n.dot(UP)) * (0.82 + 0.18 * Math.min(1, Math.max(0, at) / 0.2))
      c.set(color).multiplyScalar(Math.max(0.3, light))
      col.push(c.r, c.g, c.b)
    }
    for (const k of g.index.array) idx.push(base + k)
    g.dispose()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeBoundingBox()
  cache.set(name, g)
  return g
}
export const propMaterial = (opts = {}) => new THREE.MeshBasicMaterial({ map: propSheet(), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, ...opts })
export const propMesh = (name, opts) => new THREE.Mesh(propGeometry(name), propMaterial(opts))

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
      const mat = propMaterial()
      mat.color.setHSL(random(), 0.12 * random(), 0.95).multiplyScalar(Math.max(0.85, cfg.light))
      const spots = arrange(scene.how, scene.cells.length, random)
      if (scene.does === 'copies') {
        const one = spots[0]
        while (spots.length < COPIES) spots.push({ ...one, x: (random() - 0.5) * 0.7, z: 0.25 - random() * (scene.cells.length - 0.5), ry: (random() - 0.5) * 2, s: one.s * (0.5 + random() * 0.4) })
      }
      const squeeze = (0.5 - cfg.inset) / 0.5
      const parts = spots.map((spot) => {
        const own = mat.clone()
        own.color.offsetHSL((random() - 0.5) * 0.08, 0, -random() * 0.12)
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
    // Pages and useful things, each on its own little shelf.
    this.shelves = sim.items.map((o) => {
      const root = new THREE.Group(), prop = propMesh(o.prop), shelf = propMesh('shelf'), box = prop.geometry.boundingBox
      root.position.set(o.x, 0.36, o.z); root.rotation.y = yawOf(o.dir)
      if (cfg.flip) { root.scale.y = -1; root.position.y = 0.64 }
      const size = Math.min(0.24 / (box.max.y - box.min.y), 0.28 / (box.max.x - box.min.x))
      prop.scale.setScalar(size); prop.position.y = -box.min.y * size
      root.add(prop, shelf)
      this.group.add(root)
      return { o, prop, size }
    })
    // Look-alikes: only an outline and two points of light until you are close.
    this.lures = sim.lures.map((l) => {
      const root = new THREE.Group(), mesh = propMesh(l.prop, { fog: false }), [ex, ey, ez, gap] = LURES[l.prop]
      root.position.set(l.x, 0, l.z); root.rotation.y = yawOf(l.dir)
      if (cfg.flip) { root.scale.y = -1; root.position.y = 1 }
      const glints = [-1, 1].map((k) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.022), new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false, side: THREE.DoubleSide })); g.position.set(ex + k * gap, ey, ez + 0.02); return g })
      root.add(mesh, ...glints)
      this.group.add(root)
      return { l, root, mesh, glints }
    })
    // Arms, or below, the other sort.
    this.hands = sim.hands.map((h) => {
      const root = new THREE.Group(), [dx, dz] = DIRS[h.dir], half = 0.5 - cfg.inset
      root.position.set(h.x + 0.5 + dx * half, h.y, h.z + 0.5 + dz * half); root.rotation.y = yawOf(h.dir)
      const parts = cfg.deep
        ? Array.from({ length: 11 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.075 * (1 - i / 13), 7, 5), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x2f6a58 : 0x1c4438 })); root.add(m); return m })
        : [0, 1].slice(0, sim.loop >= 7 ? 2 : 1).map((i) => { const m = propMesh('arm'); m.material.color.setHSL(0.06, 0.25, 0.8 - i * 0.12); root.add(m); return m })
      this.group.add(root)
      return { h, root, parts, half }
    })
  }

  updateExtras(dt, time) {
    const { sim } = this, p = sim.player
    for (const { o, prop, size } of this.shelves) {
      const near = sim.near === o
      if (o.kind === 'file') prop.visible = !o.used
      prop.material.color.setScalar(o.used ? 0.6 : near ? 1.25 + Math.sin(time * 6) * 0.2 : 1)
      prop.scale.setScalar(size * (near ? 1.1 : 1))
      if (o.kind === 'file') prop.rotation.y = Math.sin(time * 1.2) * 0.12
      if (o.prop === 'phone' && !o.used && time % 3 < 1) prop.rotation.z = Math.sin(time * 60) * 0.04
    }
    for (const { l, root, mesh, glints } of this.lures) {
      root.visible = !l.gone
      const d = Math.hypot(l.x - p.x, l.z - p.z)
      let k = Math.max(0, Math.min(1, (2.5 - d) / 1.1)) // how plainly you can see it
      if (l.woke) {
        const t = sim.time - l.woke, go = Math.max(0, (t - 0.75) / 0.75) ** 2
        k = 0
        root.position.set(l.x + (p.x - l.x) * go * 0.85 + (Math.random() - 0.5) * 0.03, sim.cfg.flip ? 1 : 0, l.z + (p.z - l.z) * go * 0.85 + (Math.random() - 0.5) * 0.03)
        root.rotation.y = Math.atan2(p.x - root.position.x, p.z - root.position.z)
        root.scale.set(1, (1 + Math.min(0.12, t * 0.3)) * (sim.cfg.flip ? -1 : 1), 1)
        glints.forEach((g) => { g.scale.setScalar(1 + Math.min(1.2, t * 3)); g.material.color.set(0xff3020) })
      } else if (l.real) k *= 0.12 // this one never quite clears up
      mesh.material.color.setScalar(0.03 + 0.97 * k * k)
      glints.forEach((g) => { g.visible = k < 0.75; if (!l.woke) g.material.color.setHSL(0.12, 0.8, 0.8 * (1 - k)) })
    }
    for (const { h, root, parts, half } of this.hands) {
      root.visible = h.reach > 0.01
      if (!root.visible) continue
      const e = 1 - (1 - h.reach) ** 3
      if (sim.cfg.deep) parts.forEach((m, i) => { const s = i / 10; m.position.set(Math.sin(time * 2.2 + i * 0.6 + h.k) * 0.12 * s, Math.cos(time * 1.7 + i * 0.5 + h.k) * 0.14 * s, (half * 0.86 * s) * e - 0.04) })
      else parts.forEach((m, i) => { m.position.set(i * 0.13 - (parts.length - 1) * 0.065, i * -0.13, e * (half * 0.9) - 0.38 - i * 0.05); m.rotation.set(Math.sin(time * 3 + h.k + i) * 0.12, Math.sin(time * 2.3 + h.k + i * 2) * 0.14, Math.sin(time * 1.6 + h.k) * 0.4) })
    }
  }

  update(dt, time) {
    this.updateExtras(dt, time)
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
