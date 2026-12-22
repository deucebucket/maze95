// The reveal. 2:14 AM, 1995. Real lights and shadows, for the first time.
import * as THREE from 'three'
import { toTexture, wallTexture } from './textures.js'

const SW = 0.335, SH = 0.251 // 17-inch tube
const SCREEN = new THREE.Vector3(0, 1.02, -0.26)

export class Office {
  constructor(renderer, mazeView) {
    this.renderer = renderer; this.maze = mazeView; this.t = 0
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x030406)
    this.camera = new THREE.PerspectiveCamera(50, 4 / 3, 0.01, 20)
    this.camera.rotation.order = 'YXZ'
    this.shot = new THREE.WebGLRenderTarget(1024, 768, { type: THREE.HalfFloatType, samples: 4 })
    this.desk = document.createElement('canvas'); this.desk.width = 1024; this.desk.height = 768
    this.deskTex = new THREE.CanvasTexture(this.desk); this.deskTex.colorSpace = THREE.SRGBColorSpace; this.deskTex.anisotropy = 8
    this.build()
    // Freeze the last thing you saw onto the tube.
    const cam = mazeView.camera, aspect = cam.aspect
    cam.aspect = 4 / 3; cam.updateProjectionMatrix()
    renderer.setRenderTarget(this.shot); renderer.render(mazeView.scene, cam); renderer.setRenderTarget(null)
    cam.aspect = aspect; cam.updateProjectionMatrix()
  }

  box(w, h, d, x, y, z, color, opts = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts }))
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true
    this.scene.add(m)
    return m
  }
  label(w, h, px, draw, x, y, z) {
    const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w)
    draw(c.getContext('2d'), c.width, c.height)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }))
    m.position.set(x, y, z); m.receiveShadow = true
    this.scene.add(m)
    return m
  }

  build() {
    const beige = 0xcfc6ad, dark = 0x9e967f, s = this.scene
    // Desk and cubicle
    this.box(1.9, 0.04, 0.85, 0, 0.73, -0.22, 0x8a6f52, { roughness: 0.55 })
    this.box(0.04, 0.72, 0.8, -0.9, 0.36, -0.22, 0x6d6a66); this.box(0.04, 0.72, 0.8, 0.9, 0.36, -0.22, 0x6d6a66)
    const cloth = wallTexture('cubicle').clone()
    const weave = document.createElement('canvas'); weave.width = weave.height = 64
    const wc = weave.getContext('2d')
    for (let i = 0; i < 4096; i++) { const v = 110 + ((i + (i >> 6)) % 2) * 14 + Math.random() * 18; wc.fillStyle = `rgb(${v},${v + 3},${v + 10})`; wc.fillRect(i % 64, i >> 6, 1, 1) }
    const fab = toTexture(weave); fab.repeat.set(12, 8); cloth.dispose()
    this.box(2.1, 0.95, 0.05, 0, 1.1, -0.68, 0xffffff, { map: fab, roughness: 1 })
    this.box(0.05, 0.95, 1.7, -1.02, 1.1, 0.15, 0xffffff, { map: fab, roughness: 1 })
    this.box(0.05, 0.95, 1.7, 1.02, 1.1, 0.15, 0xffffff, { map: fab, roughness: 1 })
    this.box(2.14, 0.03, 0.07, 0, 1.585, -0.68, 0x55524c); this.box(6, 0.02, 6, 0, 0, 0, 0x34363c, { roughness: 1 })
    this.box(6, 3, 0.05, 0, 1.5, -3, 0x4a4d52); this.box(6, 0.04, 6, 0, 2.6, 0, 0x6b6b68)
    // Monitor
    this.box(0.46, 0.4, 0.06, 0, 1.02, -0.31, beige)
    this.box(0.46, 0.04, 0.05, 0, 1.2, -0.262, beige); this.box(0.46, 0.055, 0.05, 0, 0.848, -0.262, beige)
    this.box(0.06, 0.4, 0.05, -0.2, 1.02, -0.262, beige); this.box(0.06, 0.4, 0.05, 0.2, 1.02, -0.262, beige)
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.3, 0.26, 4, 1), new THREE.MeshStandardMaterial({ color: dark, roughness: 0.85 }))
    back.rotation.set(-Math.PI / 2, Math.PI / 4, 0, 'XYZ'); back.position.set(0, 1.02, -0.46); back.castShadow = true; s.add(back)
    this.box(0.16, 0.05, 0.16, 0, 0.8, -0.36, dark); this.box(0.3, 0.025, 0.26, 0, 0.765, -0.34, beige)
    this.led = this.box(0.012, 0.006, 0.01, 0.19, 0.848, -0.236, 0x113311, { emissive: 0x33ff55, emissiveIntensity: 2 })
    this.label(0.05, 0.012, 128, (c, w, h) => { c.fillStyle = '#cfc6ad'; c.fillRect(0, 0, w, h); c.fillStyle = '#555'; c.font = 'bold 24px Arial'; c.fillText('TRUEVIEW', 2, 24) }, 0, 0.848, -0.2365)
    const g = new THREE.PlaneGeometry(SW, SH, 24, 18), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / SW * 2, y = p.getY(i) / SH * 2; p.setZ(i, 0.016 * (1 - 0.5 * x * x - 0.5 * y * y)) }
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.shot.texture })
    this.screen = new THREE.Mesh(g, this.screenMat); this.screen.position.copy(SCREEN); s.add(this.screen)
    // Tower
    this.box(0.2, 0.44, 0.44, 0.56, 0.97, -0.34, beige)
    this.box(0.15, 0.045, 0.01, 0.56, 1.13, -0.116, dark); this.box(0.11, 0.028, 0.01, 0.56, 1.065, -0.116, dark); this.box(0.09, 0.004, 0.012, 0.56, 1.065, -0.113, 0x222222)
    for (let i = 0; i < 6; i++) this.box(0.14, 0.004, 0.006, 0.56, 0.8 + i * 0.016, -0.117, 0x6f6957)
    this.box(0.035, 0.018, 0.012, 0.52, 0.965, -0.114, dark)
    this.hdd = this.box(0.008, 0.005, 0.01, 0.62, 0.965, -0.114, 0x331100, { emissive: 0xffa020, emissiveIntensity: 2 })
    // Keyboard and mouse
    const kb = this.box(0.44, 0.022, 0.16, -0.02, 0.763, 0.02, beige); kb.rotation.x = 0.06
    const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0175, 0.01, 0.0175), new THREE.MeshStandardMaterial({ color: 0xe2dbc6, roughness: 0.7 }), 95), m4 = new THREE.Matrix4()
    for (let i = 0; i < 95; i++) { const row = Math.floor(i / 19), col = i % 19; m4.makeTranslation(-0.215 + col * 0.0217, 0.779 - row * 0.0015, -0.036 + row * 0.026); keys.setMatrixAt(i, m4) }
    keys.castShadow = true; s.add(keys)
    this.box(0.2, 0.004, 0.18, 0.36, 0.752, 0.05, 0x24406a)
    this.mouse = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 12), new THREE.MeshStandardMaterial({ color: beige, roughness: 0.6 }))
    this.mouse.scale.set(0.9, 0.55, 1.45); this.mouse.position.set(0.36, 0.762, 0.05); this.mouse.castShadow = true; s.add(this.mouse)
    // Mugs
    for (const [x, z, c, r] of [[-0.42, -0.08, 0xe8e4da, 0.5], [-0.56, -0.24, 0x7c2f28, 2.4], [-0.34, -0.36, 0x2f4a5e, 4]]) {
      const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, side: THREE.DoubleSide })
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.037, 0.095, 24, 1, true), mat)
      cup.position.set(x, 0.798, z)
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 8, 18), mat); h.position.set(Math.cos(r) * 0.046, 0, Math.sin(r) * 0.046); h.rotation.y = -r
      const dreg = new THREE.Mesh(new THREE.CircleGeometry(0.036, 20), new THREE.MeshStandardMaterial({ color: 0x1c0f08, roughness: 0.2 })); dreg.rotation.x = -Math.PI / 2; dreg.position.y = -0.034
      cup.add(h, dreg); cup.castShadow = true; s.add(cup)
    }
    // Papers, note, clock
    for (let i = 0; i < 6; i++) { const q = this.box(0.21, 0.002, 0.28, -0.66 + i * 0.006, 0.752 + i * 0.002, 0.03 + i * 0.004, 0xe6e2d6); q.rotation.y = 0.2 + i * 0.05 }
    this.note = this.label(0.078, 0.078, 256, (c, w, h) => {
      c.fillStyle = '#f3e463'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2d24e'; c.fillRect(0, 0, w, 34)
      c.fillStyle = '#1c2050'; c.font = 'bold 58px "Comic Sans MS", "Segoe Print", cursive'; c.textAlign = 'center'
      c.fillText('Finish', w / 2, 104); c.fillText('Q3', w / 2, 162); c.fillText('report', w / 2, 220)
    }, -0.178, 1.165, -0.2355); this.note.rotation.z = 0.07
    this.label(0.2, 0.26, 256, (c, w, h) => { c.fillStyle = '#ece9df'; c.fillRect(0, 0, w, h); c.fillStyle = '#a22'; c.fillRect(0, 0, w, 60); c.fillStyle = '#fff'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.fillText('OCTOBER 1995', w / 2, 42); c.fillStyle = '#333'; c.font = '20px Arial'; for (let i = 0; i < 31; i++) { const x = 24 + (i % 7) * 34, y = 100 + Math.floor(i / 7) * 44; c.fillText(i + 1, x, y); if (i < 26) { c.strokeStyle = '#a22'; c.beginPath(); c.moveTo(x - 10, y - 16); c.lineTo(x + 10, y + 4); c.stroke() } } }, -0.58, 1.28, -0.65)
    this.label(0.2, 0.15, 256, (c, w, h) => { c.fillStyle = '#ece9df'; c.fillRect(0, 0, w, h); c.strokeStyle = '#26a'; c.lineWidth = 5; c.beginPath(); [40, 60, 52, 90, 120, 150].forEach((y, i) => c[i ? 'lineTo' : 'moveTo'](24 + i * 42, y)); c.stroke(); c.fillStyle = '#333'; c.font = 'bold 22px Arial'; c.fillText('Q3 (DRAFT)', 20, 28) }, 0.42, 1.36, -0.65).rotation.z = -0.03
    this.box(0.16, 0.07, 0.08, -0.72, 0.785, -0.42, 0x3a2a1e)
    this.label(0.13, 0.045, 256, (c, w, h) => { c.fillStyle = '#120000'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff3018'; c.font = 'bold 82px "Courier New", monospace'; c.textAlign = 'center'; c.fillText('2:14', w / 2, 72) }, -0.72, 0.785, -0.379).material.emissive.set(0x661000)
    // Light: the tube, plus one tired fluorescent
    this.glow = new THREE.PointLight(0x9fc0d8, 0.7, 3, 1.6); this.glow.position.set(0, 1.02, 0.05); s.add(this.glow)
    this.lamp = new THREE.SpotLight(0xe6e4d0, 4.5, 6, 0.75, 0.7, 1.6)
    this.lamp.position.set(-0.9, 2.5, 0.9); this.lamp.target.position.set(0.1, 0.75, -0.3); this.lamp.castShadow = true
    this.lamp.shadow.mapSize.set(2048, 2048); this.lamp.shadow.bias = -0.0004; this.lamp.shadow.normalBias = 0.01
    s.add(this.lamp, this.lamp.target, new THREE.HemisphereLight(0x5a6680, 0x201a14, 0.3))
  }

  drawDesktop() {
    const c = this.desk.getContext('2d'), t = this.t, W = 1024, H = 768
    c.fillStyle = '#008080'; c.fillRect(0, 0, W, H)
    const bevel = (x, y, w, h, f = '#c0c0c0') => { c.fillStyle = '#000'; c.fillRect(x, y, w, h); c.fillStyle = '#fff'; c.fillRect(x, y, w - 2, h - 2); c.fillStyle = '#808080'; c.fillRect(x + 2, y + 2, w - 4, h - 4); c.fillStyle = f; c.fillRect(x + 2, y + 2, w - 6, h - 6) }
    c.textAlign = 'center'; c.font = '17px Tahoma, Arial, sans-serif'
    ;['My Computer', 'Q3 report.doc', 'Recycle Bin'].forEach((n, i) => { bevel(48, 30 + i * 108, 46, 40, ['#d8d4c4', '#fff', '#b8c4c0'][i]); c.fillStyle = '#fff'; c.fillText(n, 71, 92 + i * 108) })
    bevel(0, H - 44, W, 46); bevel(5, H - 38, 92, 33); c.fillStyle = '#000'; c.font = 'bold 19px Tahoma, Arial'; c.fillText('Start', 58, H - 15)
    ;[['#d03020', 14, 0], ['#30a040', 24, 0], ['#2050c0', 14, 10], ['#e0c020', 24, 10]].forEach(([f, x, y]) => { c.fillStyle = f; c.fillRect(x, H - 31 + y, 9, 9) })
    bevel(W - 134, H - 38, 128, 33); c.fillStyle = '#000'; c.font = '18px Tahoma, Arial'; c.fillText('2:14 AM', W - 60, H - 16)
    if (t > 9.2) {
      bevel(322, 272, 400, 170); c.fillStyle = '#000080'; c.fillRect(327, 277, 388, 28)
      c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = 'bold 18px Tahoma, Arial'; c.fillText('Inbox', 336, 297)
      c.fillStyle = '#f4f0dc'; c.fillRect(350, 334, 56, 38); c.strokeStyle = '#333'; c.lineWidth = 2; c.strokeRect(350, 334, 56, 38); c.beginPath(); c.moveTo(350, 334); c.lineTo(378, 356); c.lineTo(406, 334); c.stroke()
      c.fillStyle = '#000'; c.font = '19px Tahoma, Arial'; c.fillText('You have 1 new message.', 428, 344); c.fillText('Re: Re: Re: still there?', 428, 372)
      bevel(476, 394, 92, 32); c.textAlign = 'center'; c.fillStyle = '#000'; c.fillText('OK', 520, 416)
    }
    const w = Math.max(0, 1 - Math.abs(t - 7.6) / 1.1), mx = 560 + Math.sin(t * 17) * 60 * w, my = 470 + Math.cos(t * 13) * 26 * w
    c.beginPath(); [[0, 0], [0, 27], [6, 21], [11, 32], [16, 30], [11, 19], [20, 19]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](mx + x, my + y)); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 2; c.stroke()
    this.mouse.position.x = 0.36 + Math.sin(t * 17) * 0.012 * w
    this.deskTex.needsUpdate = true
  }

  // Returns how open your eyes are, 0..1.
  update(dt, aspect) {
    const was = this.t, t = this.t += dt, cam = this.camera
    cam.aspect = aspect
    cam.fov = aspect < 0.7 ? 84 : aspect < 1 ? 66 : 50
    cam.updateProjectionMatrix()
    const fill = SH / 2 / Math.tan(cam.fov * Math.PI / 360) * Math.min(1, (SW / SH) / aspect) * 0.96
    const from = new THREE.Vector3(0, SCREEN.y, SCREEN.z + 0.012 + fill), seat = new THREE.Vector3(0.03, 1.2, 0.86)
    const k = Math.min(1, t / 3.4), e = 1 - (1 - k) ** 3
    cam.position.lerpVectors(from, seat, e)
    const lean = Math.max(0, Math.min(1, (t - 9.6) / 2.4)), l = lean * lean * (3 - 2 * lean) // lean in to read it
    cam.position.lerp(new THREE.Vector3(0.01, 1.04, 0.22), l)
    const wake = Math.max(0, Math.min(1, (t - 4.4) / 1.6)), sway = e * 0.006
    cam.position.x += Math.sin(t * 0.8) * sway; cam.position.y += Math.sin(t * 1.5) * sway + Math.sin(wake * Math.PI) * -0.035
    cam.rotation.set(-0.16 * e * (1 - l) + Math.sin(wake * Math.PI) * -0.1, Math.sin(wake * Math.PI * 2) * 0.05, Math.sin(wake * Math.PI * 2) * 0.03)
    if (t > 6.6) {
      this.screenMat.map = this.deskTex; this.drawDesktop()
      this.glow.color.set(0x9ccfca)
    }
    this.screenMat.color.setScalar(0.92 + Math.random() * 0.05)
    this.lamp.intensity = Math.sin(t * 2.3) * Math.sin(t * 7.1) > 0.86 ? 2.6 : 4.5
    this.hdd.material.emissiveIntensity = Math.random() < 0.2 ? 3 : 0
    this.events = []
    for (const [at, name] of [[4.6, 'chair'], [6.6, 'mouse'], [9.2, 'ding']]) if (was < at && t >= at) this.events.push(name)
    const blink = (a, len) => { const x = (t - a) / len; return x > 0 && x < 1 ? 1 - Math.sin(x * Math.PI) ** 0.5 : 1 }
    return Math.min(blink(3.9, 0.5), blink(4.7, 0.28), blink(6.5, 0.24))
  }

  render() {
    const r = this.renderer
    r.shadowMap.enabled = true
    r.render(this.scene, this.camera)
  }
  dispose() {
    this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.isCanvasTexture && o.material.map.dispose(); o.material?.dispose?.() })
    this.shot.dispose(); this.deskTex.dispose()
    this.renderer.shadowMap.enabled = false
  }
}
