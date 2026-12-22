// Turns Sim state into pictures. Unlit, point-sampled, brightness baked per face.
import * as THREE from 'three'
import { DIRS, yawOf, rng } from './maze.js'
import { Stage, propMesh } from './stage.js'
import { VARIETY, wallTexture, floorTexture, ceilingTexture, signTexture, logoTexture, eyeTextures, sprite, bloodTexture, drippedTexture, puddleTexture } from './textures.js'

const FACE_LIGHT = [0.8, 1, 0.8, 1] // N, E, S, W: axis shading, as in the original
const shared = { uTime: { value: 0 }, uBreathe: { value: 0 }, uTwist: { value: 0 }, uBend: { value: new THREE.Vector2() } }

// Every material in the maze goes through here. Walls breathe; and everything,
// scenery included, winds and bends with distance, so halls corkscrew ahead of you
// while the ground at your feet stays put.
function warp(mat, breathe = false) {
  if (mat.userData.warped) return mat
  mat.userData.warped = true
  const wave = breathe === 'liquid' ? `
      vec4 wp = modelMatrix * vec4(position, 1.);
      transformed.y += (sin(uTime * 1.6 + wp.x * 5.) + sin(uTime * 1.1 + wp.z * 6.3)) * .008;` : breathe ? `
      vec4 wp = modelMatrix * vec4(position, 1.);
      float b = sin(uTime * 1.3 + wp.x * 2.1 + wp.z * 1.7) + .35 * sin(uTime * 7. + wp.y * 9. + wp.x * 5.);
      transformed.x += b * uBreathe * sin(wp.y * 3.1416);
      transformed.z += b * uBreathe * sin(wp.y * 3.1416) * .8;` : ''
  mat.customProgramCacheKey = () => `warp-${breathe}`
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared)
    s.vertexShader = 'uniform float uTime; uniform float uBreathe; uniform float uTwist; uniform vec2 uBend;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>${wave}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      float far = max(0., -mvPosition.z - .6), turn = uTwist * far, ct = cos(turn), st = sin(turn);
      mvPosition.xy = mat2(ct, st, -st, ct) * mvPosition.xy + uBend * far * far;
      gl_Position = projectionMatrix * mvPosition;`)
  }
  return mat
}
const breathing = (mat) => warp(mat, true)

class Quads {
  constructor() { this.pos = []; this.uv = []; this.col = []; this.idx = [] }
  // a: origin; u, v: edge vectors; t: [u0, v0, u1, v1]
  add(a, u, v, t, light, div = 1) {
    const base = this.pos.length / 3
    for (let j = 0; j <= div; j++) for (let i = 0; i <= div; i++) {
      const s = i / div, q = j / div
      for (let k = 0; k < 3; k++) this.pos.push(a[k] + u[k] * s + v[k] * q)
      this.uv.push(t[0] + (t[2] - t[0]) * s, t[1] + (t[3] - t[1]) * q)
      this.col.push(light, light, light)
    }
    for (let j = 0; j < div; j++) for (let i = 0; i < div; i++) {
      const p = base + j * (div + 1) + i, r = p + div + 1
      this.idx.push(p, p + 1, r + 1, p, r + 1, r)
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setIndex(this.idx)
    return g
  }
}

const POST = {
  uniforms: { map: { value: null }, uTime: { value: 0 }, uCrt: { value: 1 }, uGlitch: { value: 0 }, uFade: { value: 1 }, uRes: { value: new THREE.Vector2() }, uDread: { value: 0 }, uPulse: { value: 0 }, uWhite: { value: 0 }, uBright: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D map; uniform float uTime, uCrt, uGlitch, uFade, uWhite, uBright, uDread, uPulse; uniform vec2 uRes;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv * 2. - 1.;
      vec2 uv = (c * (1. + uCrt * .022 * dot(c.yx, c.yx)) * (1. - uCrt * .01)) * .5 + .5;
      if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
      float tick = floor(uTime * 11.);
      float band = step(1. - uGlitch * .25, hash(vec2(floor(uv.y * 34.), tick)));
      uv.x = fract(uv.x + band * (hash(vec2(tick, floor(uv.y * 34.))) - .5) * .22 * uGlitch);
      float sp = uGlitch * .006;
      vec3 col = vec3(texture2D(map, uv + vec2(sp, 0.)).r, texture2D(map, uv).g, texture2D(map, uv - vec2(sp, 0.)).b);
      col = mix(col, vec3(hash(uv * uRes + tick)), uGlitch * .10);
      col = pow(col, vec3(1. / uBright));
      float lines = .5 + .5 * sin(uv.y * 480. * 6.28318);
      col *= mix(1., .86 + .14 * lines, uCrt * smoothstep(500., 900., uRes.y));
      col *= 1. - uCrt * .16 * dot(c, c) * .5;
      // Losing your nerve: the edges close in with each beat and the colour drains.
      float rim = smoothstep(1.35 - uDread * .95 - uPulse * .16, 1.75 - uDread * .75, length(c) + .12 * uDread * sin(atan(c.y, c.x) * 5. + uTime));
      col = mix(col, vec3(dot(col, vec3(.3, .59, .11))) * vec3(1.05, .93, .9), uDread * .55);
      col *= 1. - rim * min(1., uDread * 1.6);
      col = mix(col * uFade, vec3(1.), uWhite);
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`,
}

// The trip. Works on the finished picture and on the last one, so what you saw a
// moment ago keeps flowing outward under what you see now. The middle stays readable.
const TRIP = {
  uniforms: { map: { value: null }, prev: { value: null }, uTime: { value: 0 }, uTrip: { value: 0 }, uTrail: { value: 0 }, uFold: { value: 0 }, uHue: { value: 1 }, uAspect: { value: 1 } },
  vertexShader: POST.vertexShader,
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D map, prev; uniform float uTime, uTrip, uTrail, uFold, uHue, uAspect;
    vec3 hue(vec3 c, float a){ vec3 k = vec3(.57735); return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a)); }
    void main(){
      vec2 c = vUv - .5; c.x *= uAspect;
      float r = length(c), a = atan(c.y, c.x), edge = smoothstep(.08, .6, r);
      // Swim
      vec2 w = vec2(sin(c.y * 9. + uTime * .9) + sin(c.y * 21. - uTime * 1.3) * .4, cos(c.x * 8. - uTime * .8) + sin(c.x * 19. + uTime) * .4) * .014 * uTrip * (.35 + edge);
      // Fold the edges into a kaleidoscope now and then
      float seg = 6.28318 / 6., fa = abs(mod(a + uTime * .12, seg) - seg * .5);
      vec2 folded = vec2(cos(fa), sin(fa)) * r;
      vec2 q = mix(c, folded, uFold * edge) + w;
      q *= 1. + sin(r * 16. - uTime * 1.8) * .025 * uTrip * edge;
      q.x /= uAspect;
      vec2 uv = 1. - abs(1. - mod(q + .5, 2.));
      float s = .007 * uTrip * (.3 + r * 2.);
      vec3 col = vec3(texture2D(map, uv + vec2(s, 0.)).r, texture2D(map, uv).g, texture2D(map, uv - vec2(s, 0.)).b);
      float l = dot(col, vec3(.3, .59, .11));
      col = max(hue(col, uTrip * uHue * (sin(uTime * .23) * 2.6 + sin(r * 5. - uTime * .7) * 1.8 * edge + sin(a * 2. + uTime * .4) * .9 * edge + l * 1.2)), 0.);
      // Colour gets louder the further gone you are.
      float g = dot(col, vec3(.3, .59, .11));
      col = max(mix(vec3(g), col, 1. + uTrip * 1.3), 0.) * (1. + uTrip * .55);
      vec3 pal = .5 + .5 * cos(6.28318 * (vec3(0., .33, .67) + l * 1.3 + r * .7 - uTime * .07));
      col = mix(col, pal * pal * (l * 3.4 + .02), min(1., uHue) * smoothstep(.3, 1., uTrip) * .62 * (.35 + .65 * edge));
      // Trails
      vec2 pc = (vUv - .5) * (1. - .012 * uTrip);
      float ta = .006 * uTrip * sin(uTime * .31), tc = cos(ta), ts = sin(ta);
      vec3 old = hue(texture2D(prev, mat2(tc, ts, -ts, tc) * pc + .5).rgb, .05 * uTrip * uHue);
      gl_FragColor = vec4(mix(col, max(old, 0.), uTrail * (.45 + .55 * edge)), 1.);
    }`,
}

export class View {
  constructor(renderer) {
    this.renderer = renderer
    this.camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.02, 60)
    this.camera.rotation.order = 'YXZ'
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType })
    this.post = new THREE.ShaderMaterial({ ...POST, uniforms: THREE.UniformsUtils.clone(POST.uniforms), depthTest: false, depthWrite: false })
    this.trip = new THREE.ShaderMaterial({ ...TRIP, uniforms: THREE.UniformsUtils.clone(TRIP.uniforms), depthTest: false, depthWrite: false })
    this.echo = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }))
    this.fresh = true
    this.surge = this.sunk = 0
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post)
    this.quad.frustumCulled = false
    this.postScene = new THREE.Scene().add(this.quad)
    this.flat = new THREE.Camera()
    this.roll = 0
    this.walk = 0
    this.calm = false
  }

  resize(w, h, dpr = 1, samples = 4) {
    if (this.target.samples !== samples) { this.target.dispose(); this.target.samples = samples }
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    this.target.setSize(Math.floor(w * dpr), Math.floor(h * dpr))
    this.echo.forEach((t) => t.setSize(Math.floor(w * dpr), Math.floor(h * dpr)))
    this.fresh = true
    this.post.uniforms.uRes.value.set(w * dpr, h * dpr)
    this.camera.aspect = w / h
    this.fov = w / h > 1.5 ? 56 : w / h < 0.7 ? 92 : w / h < 1 ? 76 : 62
    this.camera.fov = this.fov
    this.camera.updateProjectionMatrix()
  }

  dispose() {
    this.scene?.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => m?.dispose()) })
  }

  // again: same level, rearranged. The pipes carry on where they were.
  build(sim, again = false) {
    const pipes = again ? this.pipes : null
    pipes?.group.removeFromParent()
    this.dispose()
    this.stage = new Stage(sim)
    const { cfg, maze } = sim
    this.sim = sim
    if (!again) { this.fresh = true; this.surge = 0 }
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0)
    if (cfg.fog) this.scene.fog = new THREE.Fog(0x000000, 0.8, cfg.fog)
    const light = new THREE.DirectionalLight(0xffffff, 2.2)
    light.position.set(0.5, 1, 0.8)
    this.scene.add(light, new THREE.AmbientLight(0xffffff, 0.9))
    this.materials = {}
    this.groups = {}
    this.wires = []
    const faces = new Map(sim.odd.filter((o) => o.tex).map((o) => [`${o.cell.x},${o.cell.z},${o.dir}`, o.tex]))
    const bucket = (name) => (this.groups[name] ??= new Quads())

    // A steady random number per place, so each spot keeps its look when the maze moves.
    const dice = (x, z, d) => { let n = Math.imul(x + 7, 374761393) ^ Math.imul(z + 13, 668265263) ^ Math.imul(d + 3, 1274126177) ^ sim.seed; n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
    // The place wears out as the levels go by: later loops draw more damaged versions.
    // The first two are the screen saver as it was: not a mark on it.
    const tidy = sim.loop < 2, worn = tidy ? 0 : 0.03 + (sim.loop - 2) * 0.07
    const variant = (name, x, z, d) => {
      const n = VARIETY[name]
      if (!n) return name
      if (sim.loop === 0) return `${name}~${name === 'floor' ? 1 : 0}`
      const a = dice(x, z, d + 10), b = dice(x, z, d + 20), clean = { brick: 6, rust: 6, ceiling: 4 }[name]
      if (name === 'floor') { const list = a < worn * 1.4 ? [0, 3, 6, 7] : [1, 2, 4, 5, 8]; return `floor~${list[Math.floor(b * list.length)]}` }
      return `${name}~${clean ? (a < worn ? clean + Math.floor(b * (n - clean)) : Math.floor(b * clean)) : Math.floor(b * n)}`
    }
    const wallName = (x, z, d) => {
      const hit = faces.get(`${x},${z},${d}`)
      if (hit) return hit
      const n = Math.floor(dice(x, z, d + 40) * 23)
      if (cfg.corrupt && n < 4) return ['static', 'clouds', 'e404', 'wood'][n]
      if (cfg.pipes && n % 3 === 0) return n % 2 ? 'bsodRed' : 'note'
      return cfg.wall || 'brick'
    }
    // One wall panel: centre x,z facing back along dir, spanning lateral a..b.
    const panel = (name, cx, cz, dir, depth, a, b, l) => {
      const [dx, dz] = DIRS[dir], rx = -dz, rz = dx // rx,rz: to the right when facing dir
      const o = [cx + dx * depth + rx * a, 0, cz + dz * depth + rz * a]
      const t = cfg.flip && name !== 'mirror' ? [b + 0.5, 1, a + 0.5, 0] : [a + 0.5, 0, b + 0.5, 1]
      bucket(variant(name, cx, cz, dir)).add(o, [rx * (b - a), 0, rz * (b - a)], [0, 1, 0], t, l, 5)
    }
    // The tide line, a hand above the blood.
    if (cfg.blood) for (const { x, z } of maze.cells()) DIRS.forEach(([dx, dz], d) => {
      if (maze.open(x + dx, z + dz)) return
      const h = 0.5 - cfg.inset - 0.006, rx = -dz, rz = dx, q = (this.tide ??= new Quads()), u = dice(x, z, d)
      q.add([x + 0.5 + dx * h - rx * h, cfg.blood - 0.03, z + 0.5 + dz * h - rz * h], [rx * h * 2, 0, rz * h * 2], [0, 0.24, 0], [u, 0, u + 1, 1], 1, 4)
    })
    // Scene niches are extra cells, joined to the maze on one side only.
    const niche = new Set(), links = new Set()
    for (const s of sim.scenes) {
      let from = s.front
      for (const c of s.cells) {
        niche.add(`${c.x},${c.z}`)
        links.add(`${from.x},${from.z},${s.dir}`).add(`${c.x},${c.z},${(s.dir + 2) % 4}`)
        from = c
      }
    }
    const hole = niche
    const joined = (x, z, d) => links.has(`${x},${z},${d}`) || (!niche.has(`${x},${z}`) && maze.open(x + DIRS[d][0], z + DIRS[d][1]))
    for (const { x, z } of [...maze.cells(), ...sim.scenes.flatMap((s) => s.cells)]) {
      const h = 0.5 - cfg.inset - (niche.has(`${x},${z}`) ? 0.02 : 0) // never share a plane with the wall behind
      const cx = x + 0.5, cz = z + 0.5
      const tile = cfg.ceiling === 'deep' ? 'deep' : cfg.ceiling === 'stained' && dice(x, z, 5) < (sim.loop - 2) * 0.06 ? 'stained' : 'ceiling'
      // Turn each stain a different way.
      const spin = Math.floor(dice(x, z, 6) * 4), uv = [[0, 0, 1, 1], [1, 0, 0, 1], [0, 1, 1, 0], [1, 1, 0, 0]]
      const up = cfg.flip ? tile : 'floor', down = cfg.flip ? 'floor' : tile
      bucket(variant(up, x, z, 7)).add([x, 0, z + 1], [1, 0, 0], [0, 0, -1], uv[up === 'stained' ? spin : 0], hole.has(`${x},${z}`) ? 0.5 : 0.95, 4)
      bucket(variant(down, x, z, 8)).add([x, 1, z], [1, 0, 0], [0, 0, 1], uv[down === 'stained' ? spin : 0], 0.9, 4)
      DIRS.forEach((_, d) => {
        // Niches are dim at the back, so what stands in them stands out.
        if (!joined(x, z, d)) { panel(wallName(x, z, d), cx, cz, d, h, -h, h, FACE_LIGHT[d] * (niche.has(`${x},${z}`) ? 0.5 : 1)); return }
        if (h === 0.5) return
        if (niche.has(`${x},${z}`)) { // close the hairline step where a niche meets the corridor
          panel(cfg.wall || 'brick', cx, cz, d, 0.5, h, h + 0.02, FACE_LIGHT[d])
          panel(cfg.wall || 'brick', cx, cz, d, 0.5, -h - 0.02, -h, FACE_LIGHT[d])
        }
        for (const s of [1, -1]) { // passage sides between narrowed cells
          const side = (d + s + 4) % 4
          panel(cfg.wall || 'brick', cx, cz, side, h, s > 0 ? -0.5 : h, s > 0 ? -h : 0.5, FACE_LIGHT[side])
        }
      })
    }
    for (const [key, quads] of Object.entries(this.groups)) {
      const [name, version] = key.split('~'), ver = +(version || 0)
      const map = name === 'floor' ? floorTexture(ver) : name === 'ceiling' || name === 'stained' ? ceilingTexture(name === 'stained', ver) : wallTexture(name, ver)
      const mat = breathing(new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide }))
      mat.color.set(cfg.tint).multiplyScalar(cfg.light)
      const geo = quads.geometry()
      const mesh = new THREE.Mesh(geo, mat)
      mesh.name = name
      this.materials[key] = mat
      this.scene.add(mesh)
      if (cfg.wire) {
        const plain = name === 'brick' || name === 'floor' || name === 'ceiling'
        if (plain) {
          mesh.material = breathing(new THREE.MeshBasicMaterial({ color: 0x000000, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide }))
          const wire = new THREE.Mesh(geo, breathing(new THREE.MeshBasicMaterial({ color: name === 'brick' ? 0x33ff66 : 0x0c6b2a, wireframe: true })))
          wire.isWall = name === 'brick'
          this.wires.push(wire)
          this.scene.add(wire)
        }
      }
    }
    this.scene.add(this.stage.group)
    if (cfg.blood) this.flood(sim)
    this.addProps(sim, pipes)
    this.scene.traverse((o) => { if (o.material) { warp(o.material); o.frustumCulled = false } })
    shared.uBreathe.value = cfg.breathe
  }

  // Blood, or dark water if you asked for less of it. It laps, and things float in it.
  flood(sim) {
    const { cfg, maze } = sim, q = new Quads()
    for (const { x, z } of maze.cells()) q.add([x, cfg.blood, z + 1], [1, 0, 0], [0, 0, -1], [x, -z, x + 1, 1 - z], 1, 5)
    this.blood = new THREE.Mesh(q.geometry(), warp(new THREE.MeshBasicMaterial({ map: bloodTexture(this.tame), side: THREE.DoubleSide }), 'liquid'))
    const tide = new THREE.Mesh(this.tide.geometry(), new THREE.MeshBasicMaterial({ map: drippedTexture(this.tame), alphaTest: 0.5, side: THREE.DoubleSide }))
    this.tide = null
    this.scene.add(this.blood, tide)
    const random = rng(sim.seed), cells = maze.cells(), kinds = ['floppy', 'memo', 'mug', 'keyboard', 'photo', 'cards', 'mouse', 'cdrom']
    this.floats = Array.from({ length: 22 }, (_, i) => {
      const c = cells[Math.floor(random() * cells.length)], m = propMesh(kinds[i % kinds.length]), side = random() < 0.5 ? -1 : 1
      m.scale.setScalar(0.42)
      m.position.set(c.x + 0.5 + side * 0.2, cfg.blood, c.z + 0.5 - side * (random() * 0.2))
      m.rotation.order = 'YXZ'
      this.scene.add(m)
      return { m, k: random() * 6, flat: !['mug', 'keyboard', 'mouse'].includes(kinds[i % kinds.length]) }
    })
    this.rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 18), new THREE.MeshBasicMaterial({ color: this.tame ? 0x90b0b8 : 0xff7060, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.userData.age = 9; this.scene.add(m); return m })
  }
  ripple(x, z) {
    const m = this.sim.cfg.blood && this.rings?.reduce((a, b) => (b.userData.age > a.userData.age ? b : a))
    if (m) { m.userData.age = 0; m.position.set(x, this.sim.cfg.blood + 0.012, z) }
  }

  // One leak: a wet patch above, a puddle below, and between them the drop and its ring.
  // Water falls the way water falls, so when you are walking on the ceiling it goes up.
  leak(d) {
    const { cfg } = this.sim, low = cfg.flip ? 0.995 : 0.005, high = 1 - low, red = cfg.blood && !this.tame
    const flat = (map, size, y, opacity) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * d.squash), new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }))
      m.rotation.set(-Math.PI / 2, 0, d.spin); m.position.set(d.x, y, d.z)
      this.scene.add(m)
      return m
    }
    const tone = cfg.deep ? 'slime' : 'water', tint = red ? 0xa01418 : cfg.deep ? 0x90e0b8 : 0xc4d8e0
    if (!cfg.blood) flat(puddleTexture(d.v, tone), d.size, low, 1)
    if (!d.dry) flat(puddleTexture((d.v + 1) % 6, tone), d.size * 0.5, high, 0.6).material.color.set(red ? 0x801010 : 0xffffff)
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), new THREE.MeshBasicMaterial({ color: tint }))
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 16), new THREE.MeshBasicMaterial({ color: tint, transparent: true, depthWrite: false, side: THREE.DoubleSide }))
    ring.rotation.x = -Math.PI / 2; ring.position.set(d.x, cfg.flip ? 0.99 : (cfg.blood || 0) + 0.01, d.z)
    this.scene.add(drop, ring)
    return { d, drop, ring }
  }
  updateLeaks(time) {
    const { cfg } = this.sim
    for (const { d, drop, ring } of this.drips) {
      const left = d.next - time, age = time - d.last
      drop.visible = !d.dry && left < 1.3
      if (drop.visible) { // it swells, lets go, and falls
        const fall = Math.max(0, 1 - left / 0.42) ** 2, y = 0.99 - fall * (0.98 - cfg.blood), grow = Math.min(1, (1.3 - left) / 0.8)
        drop.position.set(d.x, cfg.flip ? 1 - y : y, d.z)
        drop.scale.set(grow, grow * (1 + fall * 2), grow)
      }
      ring.visible = age < 0.7
      if (ring.visible) { ring.scale.setScalar(0.01 + age * d.size * 0.5); ring.material.opacity = 0.7 - age }
    }
  }

  // A picture standing in the world.
  board(map, w, h, opts = {}) {
    const mat = new THREE.MeshBasicMaterial({ map, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, ...opts })
    mat.color.setScalar(this.sim.cfg.light)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
    this.scene.add(m)
    return m
  }

  onWall(mesh, x, z, dir, y, gap = 0.03) {
    const [dx, dz] = DIRS[dir], d = 0.5 - this.sim.cfg.inset - gap
    mesh.position.set(x + 0.5 + dx * d, y, z + 0.5 + dz * d)
    mesh.rotation.y = yawOf(dir)
  }

  addProps(sim, pipes) {
    const { cfg, maze } = sim
    this.logo = null
    if (cfg.logo) {
      const at = sim.logo
      this.logo = this.board(logoTexture(cfg.logoText), 0.74, 0.37)
      if (cfg.logo === 'logoWide') this.logo.scale.set(1.28, 0.62, 1)
      if (cfg.flip) this.logo.rotation.z = Math.PI
      this.onWall(this.logo, at.x, at.z, at.dir, 0.52, 0.12)
    }
    this.sign = this.board(signTexture(cfg.start), 0.6, 0.225, { fog: false })
    this.sign.position.set(sim.button.x, 0.5, sim.button.z)
    this.sign.rotation.y = yawOf(sim.start.dir)
    this.eyes = sim.eyes.map((e) => {
      const m = this.board(eyeTextures()[4], e.size, e.size), [dx, dz] = DIRS[e.dir]
      this.onWall(m, e.x, e.z, e.dir, e.y, 0.035)
      m.position.x += -dz * e.off; m.position.z += dx * e.off
      m.material.color.offsetHSL(e.k, 0.3, 0)
      return { m, e }
    })
    if (cfg.node === 'eye') this.nodeMesh = this.board(eyeTextures()[0], 0.62, 0.62)
    else {
      const geo = new THREE.IcosahedronGeometry(0.21, 0), tones = [0xd0d0d8, 0x9aa4c8, 0xb8b8c0, 0x8088a8, 0xe0dcc8]
      const col = []
      for (let f = 0; f < 20; f++) { const c = new THREE.Color(tones[f % 5]); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b) }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
      this.nodeMesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false }))
      this.scene.add(this.nodeMesh)
    }
    this.fakes = sim.fakes.map((f) => {
      const m = this.nodeMesh.clone(); m.material = this.nodeMesh.material.clone()
      this.scene.add(m)
      return { m, f }
    })
    const dice = rng(sim.seed)
    this.rats = sim.rats.flatMap((r) => {
      const n = r.kind === 'cluster' ? 5 : 1, front = r.kind !== 'scurry'
      const size = r.kind === 'giant' ? 1.22 : 0.34
      return Array.from({ length: n }, (_, i) => {
        const mesh = this.board(sprite(front ? 'ratFront' : 'rat'), front ? size * 0.8 : size, front ? size * 0.8 : size / 2)
        mesh.material.color.offsetHSL((dice() - 0.5) * 0.06, dice() * 0.12, (dice() - 0.5) * 0.22)
        return { mesh, r, i, size: front ? size * 0.8 : size / 2 }
      })
    })
    this.printMeshes = []
    this.shadeMesh = this.board(sprite('shade'), 0.31, 0.93, { fog: false })
    this.bodies = Array.from({ length: cfg.presence?.count || 1 }, () => this.board(sprite('shade'), 0.31, 0.93, { fog: false }))
    const elder = cfg.presence?.look === 'elder'
    if (elder) for (const b of this.bodies) { b.geometry.dispose(); b.geometry = new THREE.PlaneGeometry(1, 1); b.material.map = sprite('elder') }
    this.visitMesh = this.board(sprite(cfg.deep ? 'elder' : 'shade'), 0.4, 1, { fog: false })
    this.pits = sim.traps.map((t) => { const m = this.board(sprite('pit'), 0.56, 0.56, { fog: false }); m.rotation.x = -Math.PI / 2; m.position.set(t.x, 0.006, t.z); return { m, t } })
    this.drips = sim.drips.map((d) => this.leak(d))
    this.creepMesh = this.board(wallTexture('rust'), 1, 1)
    this.pipes = cfg.pipes ? pipes || new Pipes(maze) : null
    if (this.pipes) this.scene.add(this.pipes.group)
  }

  blink(t) { const b = t % 3.4; return b < 0.07 ? 2 : b < 0.16 ? 1 : b < 0.24 ? 3 : 4 }

  sync(dt) {
    this.dt = dt || 1 / 60
    this.surge *= Math.exp(-dt * 0.5)
    const { sim, camera } = this, { cfg, player: p, node } = sim, time = sim.time
    shared.uTime.value = time
    this.walk += p.moved * 5.2
    // The meter is the truth: near the top the halls are almost straight, near the bottom they are not.
    const to = cfg.nerve ? 1 - sim.nerve : Math.min(1, time / 100)
    this.sunk += (to - this.sunk) * (1 - Math.exp(-dt * 2))
    const mild = (this.calm ? 0.2 : 1), gone = Math.min(1.4, 0.4 + this.sunk + this.surge * 0.5), lean = (0.4 + 0.6 * this.sunk) * mild
    const t = time + sim.phase // no two plays lean the same way at the same moment
    shared.uTwist.value = Math.sin(t * 0.29) * cfg.twist * gone * mild
    shared.uBend.value.set(Math.sin(t * 0.23 + 1), Math.cos(t * 0.17) * 0.6).multiplyScalar(cfg.twist * 0.22 * gone * mild)
    const sway = this.calm ? cfg.sway * 0.25 : cfg.sway
    camera.position.set(p.x, 0.5 + Math.sin(this.walk * 2) * 0.012 * sway + Math.sin(t * 0.9) * 0.006 * sway, p.z)
    camera.rotation.set(p.pitch + Math.sin(t * 0.7) * 0.012 * sway, sim.viewYaw + Math.sin(t * 0.43) * 0.02 * sway, this.roll + Math.sin(this.walk) * 0.012 * sway + Math.sin(t * 0.31) * 0.014 * sway + Math.sin(t * 0.37) * cfg.tilt * lean)
    camera.fov = this.fov + Math.sin(t * 0.53) * cfg.zoom * lean
    camera.updateProjectionMatrix()

    this.stage.update(dt, time)
    this.updateLeaks(time)
    const n = this.nodeMesh
    n.position.set(node.x, 0.5 + Math.sin(time * 1.7) * 0.04, node.z)
    const face = (m) => { m.rotation.y = Math.atan2(p.x - m.position.x, p.z - m.position.z) }
    if (cfg.node === 'eye') {
      face(n)
      n.material.map = eyeTextures()[this.blink(time)]
    } else { n.rotation.x += dt * 1.1; n.rotation.y += dt * 1.6 }
    for (const { m, f } of this.fakes) { // a burst fake swells and is gone
      const k = f.popped ? (time - f.popped) * 3 : 0
      m.visible = k < 1
      m.position.set(f.x, 0.5 + Math.sin(time * 1.7 + f.x) * 0.04, f.z)
      m.rotation.copy(n.rotation); m.scale.setScalar(1 + k * 3)
    }
    this.sign.visible = !sim.pressed
    this.sign.position.y = 0.5 + Math.sin(time * 1.4) * 0.02
    if (sim.loop >= 5) this.sign.rotation.z = Math.sin(time * 0.8) * 0.08 * sim.loop - (sim.loop === 6 ? Math.PI : 0)
    for (const { m, e } of this.eyes) { // they open as you come near, and lean after you
      const near = Math.hypot(m.position.x - p.x, m.position.z - p.z)
      m.material.map = eyeTextures()[near > 3.2 ? 1 : this.blink(time + e.at)]
      m.scale.setScalar(1 + Math.sin(time * 1.1 + e.at) * 0.08)
      m.rotation.z = Math.sin(time * 0.6 + e.at) * 0.25
    }
    if (this.logo && !cfg.wire) this.logo.position.y = 0.52 + Math.sin(time * 1.1) * 0.03

    for (const { mesh, r, i, size } of this.rats) {
      mesh.position.set(r.x, size / 2 + 0.005, r.z)
      if (r.kind === 'cluster') {
        const a = i * 1.257
        mesh.position.x += Math.cos(a) * 0.24 + (Math.random() - 0.5) * 0.03
        mesh.position.z += Math.sin(a) * 0.2 + (Math.random() - 0.5) * 0.03
        mesh.position.y += Math.random() * 0.02
      }
      if (r.kind === 'giant') { mesh.position.y = 0.66 + Math.sin(time * 0.8) * 0.02 }
      face(mesh)
      if (r.roams) {
        mesh.visible = true
        // Mirror the sprite so it always runs nose first.
        const side = Math.sin(r.heading - mesh.rotation.y)
        mesh.scale.x = side > 0 ? -1 : 1
        if (r.wait <= 0) mesh.position.y += Math.abs(Math.sin(time * 22)) * 0.012
      }
    }
    while (this.printMeshes.length < sim.prints.length) {
      const q = sim.prints[this.printMeshes.length], m = this.board(sprite('print'), 0.11, 0.11)
      m.rotation.set(-Math.PI / 2, 0, q.heading)
      m.position.set(q.x, 0.004, q.z)
      this.printMeshes.push(m)
    }
    const s = sim.shade, c = sim.creep
    this.shadeMesh.visible = s.on
    if (cfg.presence?.mode === 'hunt') { // the walls throb with your pulse
      const beat = cfg.light * (1 - 0.25 * mild * Math.max(0, Math.sin(time * 5.2)) ** 6)
      for (const mat of Object.values(this.materials)) mat.color.set(cfg.tint).multiplyScalar(beat)
    }
    this.shadeMesh.position.set(s.x, 0.47, s.z); face(this.shadeMesh)
    this.bodies.forEach((m, i) => {
      const b = sim.follower.bodies[i]
      m.visible = !!b
      if (!b) return
      m.position.set(b.x + (Math.random() - 0.5) * 0.015, 0.47, b.z); face(m)
      m.scale.set(1, 1 + Math.sin(time * 0.7 + i) * 0.03, 1)
    })
    const v = sim.visitor
    this.visitMesh.visible = v.on
    this.visitMesh.position.set(v.x + (Math.random() - 0.5) * 0.02, 0.48, v.z); face(this.visitMesh)
    for (const { m, t } of this.pits) { m.visible = sim.traps.includes(t); m.rotation.z = time * 0.5; m.scale.setScalar(1 + Math.sin(time * 2) * 0.05) }
    if (cfg.blood) {
      for (const { m, k, flat } of this.floats) { m.position.y = cfg.blood - (flat ? 0 : 0.05) + Math.sin(time * 1.3 + k) * 0.012; m.rotation.set(flat ? -Math.PI / 2 + Math.sin(time + k) * 0.06 : Math.sin(time + k) * 0.15, k + time * 0.05, Math.cos(time * 0.8 + k) * 0.08) }
      for (const m of this.rings) { const a = m.userData.age += dt; m.visible = a < 1.1; m.scale.setScalar(0.1 + a * 0.5); m.material.opacity = Math.max(0, 0.5 - a * 0.45) }
    }
    this.creepMesh.visible = c.on
    this.creepMesh.position.set(c.x, 0.5, c.z); this.creepMesh.rotation.y = yawOf(c.dir)

    if (this.materials.static) {
      const map = this.materials.static.map
      map.offset.set(Math.floor(Math.random() * 128) / 128, Math.floor(Math.random() * 128) / 128)
    }
    if (cfg.wire) {
      // Wireframe first; then it drops toward black as the pipes take over.
      const dark = Math.max(0.4, 1 - time / 40), hue = (0.37 + time * 0.03) % 1
      this.wires.forEach((w) => w.material.color.setHSL(hue, 0.9, (w.isWall ? 0.55 : 0.3) * dark))
      this.pipes.update(dt, time)
    }
  }

  // How far gone the picture is: the level sets the most, your depth how much of it. In slow waves.
  depth() {
    const { cfg, time } = this.sim
    const d = cfg.trip * (0.35 + 0.65 * this.sunk) * (0.86 + 0.14 * Math.sin((time + this.sim.phase) * 0.35)) + this.surge * 0.35
    return Math.min(1, d) * (this.calm ? 0.25 : 1)
  }

  render({ glitch = 0, fade = 1, white = 0, crt = 1, bright = 1, dread = 0, pulse = 0 } = {}) {
    const u = this.post.uniforms
    u.map.value = this.target.texture
    u.uTime.value = performance.now() / 1000 % 1000
    u.uGlitch.value = this.calm ? glitch * 0.25 : glitch
    u.uDread.value = dread; u.uPulse.value = pulse * (this.calm ? 0.3 : 1)
    u.uFade.value = fade; u.uWhite.value = this.calm ? 0 : white; u.uCrt.value = crt; u.uBright.value = bright
    this.renderer.setRenderTarget(this.target)
    this.renderer.render(this.scene, this.camera)
    const deep = this.depth()
    if (deep > 0.01) {
      const t = this.trip.uniforms, [now, before] = this.echo, time = this.sim.time + 40 + this.sim.phase
      t.map.value = this.target.texture; t.prev.value = before.texture
      t.uTime.value = time; t.uTrip.value = deep; t.uAspect.value = this.camera.aspect; t.uHue.value = this.sim.cfg.hue
      // Trails fade at the same speed whatever the frame rate.
      t.uTrail.value = this.fresh ? 0 : Math.pow(Math.min(0.93, 0.55 + deep * 0.36), Math.max(0.5, this.dt * 60)) * Math.min(1, deep * 2.2)
      t.uFold.value = this.calm ? 0 : Math.max(0, deep - 0.4) * 1.5 * Math.max(0, Math.sin(time * 0.21)) ** 3
      this.quad.material = this.trip
      this.renderer.setRenderTarget(now)
      this.renderer.render(this.postScene, this.flat)
      this.quad.material = this.post
      u.map.value = now.texture
      this.echo.reverse()
      this.fresh = false
    }
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.postScene, this.flat)
  }
}

// The other famous screensaver, leaking in through the walls.
class Pipes {
  constructor(maze) {
    this.group = new THREE.Group(); this.maze = maze; this.heads = []; this.clock = 0; this.count = 0
    this.tube = new THREE.CylinderGeometry(0.045, 0.045, 0.5, 10)
    this.ball = new THREE.SphereGeometry(0.07, 10, 8)
    this.colors = [0xd03030, 0x30b050, 0x3060d8, 0xd8c030, 0xb0b0b8].map((color) => warp(new THREE.MeshPhongMaterial({ color, shininess: 90, specular: 0xffffff })))
  }
  update(dt, time) {
    this.clock += dt
    const max = Math.min(9, 1 + Math.floor(time / 5))
    if (this.clock < 0.09 || this.count > 900) return
    this.clock = 0
    if (this.heads.length < max) {
      const cells = this.maze.cells(), c = cells[Math.floor(Math.random() * cells.length)]
      this.heads.push({ p: new THREE.Vector3(c.x + 0.25, 0.25 + Math.random() * 0.6, c.z + 0.25), d: null, mat: this.colors[this.heads.length % 5], n: 0 })
    }
    const axes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
    for (const h of this.heads) {
      const old = h.d
      if (!h.d || Math.random() < 0.35) h.d = new THREE.Vector3(...axes[Math.floor(Math.random() * 6)])
      const to = h.p.clone().addScaledVector(h.d, 0.5)
      if (to.y < 0 || to.y > 1.1 || to.x < 0 || to.x > this.maze.w || to.z < 0 || to.z > this.maze.h) { h.d = null; continue }
      const tube = new THREE.Mesh(this.tube, h.mat)
      tube.position.copy(h.p).lerp(to, 0.5)
      tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), h.d)
      this.group.add(tube); this.count++
      if (!old || !old.equals(h.d)) { const b = new THREE.Mesh(this.ball, h.mat); b.position.copy(h.p); this.group.add(b); this.count++ }
      h.p = to
      if (++h.n > 60) { h.n = 0; h.d = null; const cells = this.maze.cells(), c = cells[Math.floor(Math.random() * cells.length)]; h.p = new THREE.Vector3(c.x + 0.75, 0.4, c.z + 0.75) }
    }
  }
}
