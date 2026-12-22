// All sound is synthesised and rolled off near 5 kHz so it feels old.
// Keep it soft: no raw buzzing drones, no grinding. Loop 0 is silent on purpose.
export class Sound {
  constructor() { this.volume = 0.8; this.ambient = 0.6; this.timers = []; this.loops = [] }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      const c = this.ctx = new Ctx()
      this.master = c.createGain(); this.master.gain.value = this.volume
      const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 5200
      this.bus = c.createGain()
      const limit = c.createDynamicsCompressor()
      this.bus.connect(low).connect(limit).connect(this.master).connect(c.destination)
      this.air = c.createGain(); this.air.gain.value = this.ambient; this.air.connect(this.bus)
      this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
      const d = this.noiseBuf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    this.ctx.resume()
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v }
  setAmbient(v) { this.ambient = v; if (this.air) this.air.gain.value = v }
  suspend() { this.ctx?.suspend() }
  resume() { this.ctx?.resume() }

  listen(p, yaw) {
    if (!this.ctx) return
    const l = this.ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw)
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = 0.5; l.positionZ.value = p.z
      l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz
    } else { l.setPosition(p.x, 0.5, p.z); l.setOrientation(fx, 0, fz, 0, 1, 0) }
  }

  // Output for one sound: optional world position, muffling and gain.
  out({ at, gain = 1, muffle } = {}) {
    const c = this.ctx, g = c.createGain()
    g.gain.value = gain
    let node = g
    if (muffle) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = muffle; node.connect(f); node = f }
    if (at) {
      const p = c.createPanner()
      p.panningModel = 'HRTF'; p.distanceModel = 'exponential'; p.refDistance = 1; p.rolloffFactor = 1.3
      p.positionX.value = at.x; p.positionY.value = 0.5; p.positionZ.value = at.z
      node.connect(p); node = p
    }
    node.connect(this.bus)
    return g
  }
  tone(dest, f, t, len, { type = 'sine', gain = 0.2, to, attack = 0.005 } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain()
    o.type = type; o.frequency.setValueAtTime(f, t)
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(dest); o.start(t); o.stop(t + len + 0.05)
  }
  noise(dest, t, len, { f = 1500, q = 1, type = 'bandpass', gain = 0.3, attack = 0.003, to } = {}) {
    const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain()
    s.buffer = this.noiseBuf; s.loop = true
    b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + len)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    s.connect(b).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + len + 0.05)
  }

  play(name, opts = {}) {
    if (!this.ctx || this.ctx.state === 'closed') return
    const t = this.ctx.currentTime + 0.01, d = this.out(opts), T = (...a) => this.tone(d, ...a), Z = (...a) => this.noise(d, ...a)
    const rnd = Math.random
    ;({
      click: () => Z(t, 0.02, { f: 2600, gain: 0.25 }),
      ding: () => { T(1046, t, 0.7, { gain: 0.2 }); T(2093, t, 0.4, { gain: 0.07 }) },
      error: () => [392, 494, 587].forEach((f) => T(f, t, 0.5, { type: 'triangle', gain: 0.16 })),
      fake: () => { [660, 520, 415, 311].forEach((f, i) => T(f, t + i * 0.09, 0.5, { type: 'triangle', gain: 0.12, to: f * 0.7 })) },
      ping: () => { T(784, t, 1.3, { type: 'triangle', gain: 0.14 }); T(1176, t + 0.06, 0.9, { gain: 0.05 }) },
      hand: () => { Z(t, 0.5, { f: 500, q: 1.2, gain: 0.3, attack: 0.12, to: 1300 }); T(150, t, 0.4, { gain: 0.08, to: 240, attack: 0.1 }) },
      grab: () => { Z(t, 0.18, { type: 'lowpass', f: 700, gain: 0.7 }); T(92, t, 0.35, { gain: 0.4, to: 52 }); Z(t + 0.1, 0.7, { f: 900, q: 2, gain: 0.16, attack: 0.15, to: 500 }) },
      beat: () => { T(58, t, 0.16, { gain: 0.55, to: 40 }); T(50, t + 0.2, 0.2, { gain: 0.38, to: 36 }) },
      lightsOut: () => { Z(t, 0.03, { f: 2200, gain: 0.45 }); T(120, t + 0.02, 0.9, { gain: 0.16, to: 45 }) },
      appear: () => { Z(t, 0.7, { type: 'lowpass', f: 2600, gain: 0.55, to: 200 }); [233, 247, 349, 370].forEach((f) => T(f, t, 1.3, { type: 'triangle', gain: 0.13, to: f * 0.82 })); T(60, t, 0.9, { gain: 0.5, to: 34 }) },
      wake: () => { Z(t, 0.7, { f: 300, q: 2, gain: 0.3, attack: 0.5, to: 1500 }); [207, 220].forEach((f) => T(f, t, 0.8, { type: 'triangle', gain: 0.1, attack: 0.6, to: f * 1.5 })); Z(t + 0.75, 0.8, { type: 'lowpass', f: 3000, gain: 0.6, to: 150 }); [277, 294, 415].forEach((f) => T(f, t + 0.75, 1, { type: 'triangle', gain: 0.15, to: f * 0.6 })) },
      fall: () => { T(420, t, 2, { gain: 0.22, to: 38 }); Z(t, 1.9, { f: 1400, to: 90, gain: 0.3, attack: 0.1 }); T(41, t + 1.7, 1.2, { gain: 0.4, to: 33 }) },
      rise: () => [262, 330, 392, 523].forEach((f, i) => T(f, t + i * 0.12, 0.9, { type: 'triangle', gain: 0.1 })),
      wade: () => { Z(t, 0.3, { f: 480, q: 0.9, gain: 0.42, attack: 0.05, to: 1100 }); Z(t + 0.16, 0.3, { f: 900, q: 1.2, gain: 0.18, attack: 0.04, to: 350 }) },
      drip: () => { const k = 0.6 + Math.random() * 0.6; T(820 * k, t, 0.08, { gain: 0.13, to: 1350 * k }); T(1200 * k, t + 0.06 + Math.random() * 0.05, 0.14, { gain: 0.045, to: 760 * k }) },
      message: () => { T(587, t, 0.16, { type: 'triangle', gain: 0.2 }); T(440, t + 0.15, 0.34, { type: 'triangle', gain: 0.2 }) },
      lamp: () => { Z(t, 0.02, { f: 2400, gain: 0.4 }); T(330, t + 0.03, 1, { type: 'triangle', gain: 0.07 }) },
      gulp: () => { T(180, t, 0.14, { gain: 0.25, to: 320 }); T(170, t + 0.3, 0.14, { gain: 0.25, to: 300 }) },
      dial: () => { T(350, t, 1.3, { gain: 0.09, attack: 0.02 }); T(440, t, 1.3, { gain: 0.09, attack: 0.02 }) },
      // Vowels with no throat behind them.
      whisper: () => { let k = t; for (let i = 0; i < 6; i++) { const len = 0.25 + rnd() * 0.4; Z(k, len, { f: 500 + rnd() * 900, q: 6, gain: 0.4, attack: len * 0.4, to: 400 + rnd() * 900 }); k += len * 0.8 } },
      groan: () => { T(66, t, 3.2, { gain: 0.34, attack: 1.1, to: 47 }); T(99, t + 0.3, 2.8, { gain: 0.12, attack: 1, to: 69 }) },
      flip: () => { T(300, t, 1.3, { type: 'triangle', gain: 0.12, to: 75 }); Z(t, 1.2, { f: 400, to: 90, gain: 0.12, attack: 0.3 }) },
      step: () => { Z(t, 0.09, { f: 260, q: 0.8, gain: 0.35 }); T(75, t, 0.07, { gain: 0.14 }) },
      stalk: () => { Z(t, 0.1, { type: 'lowpass', f: 320, gain: 0.6 }); T(64, t, 0.12, { gain: 0.35 }) },
      creep: () => { T(74, t, 0.45, { gain: 0.3, to: 44 }); Z(t, 0.16, { type: 'lowpass', f: 220, gain: 0.25 }) },
      shade: () => { T(220, t, 1.4, { gain: 0.12, to: 98, attack: 0.05 }); Z(t, 0.5, { f: 900, gain: 0.08, attack: 0.1, to: 300 }) },
      caught: () => { T(130, t, 1.3, { type: 'triangle', gain: 0.4, to: 40 }); Z(t, 0.9, { type: 'lowpass', f: 1400, gain: 0.3, to: 120 }) },
      flee: () => T(700, t, 0.2, { type: 'triangle', gain: 0.06, to: 1100 }),
      squeak: () => { T(1900, t, 0.09, { type: 'triangle', gain: 0.16, to: 2900 }); T(2300, t + 0.13, 0.08, { type: 'triangle', gain: 0.12, to: 3100 }) },
      tick: () => { Z(t, 0.018, { f: 3600, q: 3, gain: 0.5 }); Z(t + 0.5, 0.018, { f: 2700, q: 3, gain: 0.4 }) },
      keyboard: () => { let k = t; const n = 7 + rnd() * 14; for (let i = 0; i < n; i++) { k += 0.06 + rnd() * 0.13; Z(k, 0.03, { f: 1500 + rnd() * 1500, q: 2, gain: 0.6 }); Z(k + 0.045, 0.02, { f: 900, gain: 0.25 }) } },
      sigh: () => { Z(t, 0.9, { f: 700, q: 1.5, gain: 0.2, attack: 0.4, to: 1000 }); Z(t + 1.1, 1.9, { f: 900, q: 1.5, gain: 0.34, attack: 0.25, to: 280 }) },
      mail: () => { [523, 659, 784].forEach((f) => T(f, t, 1.4, { type: 'triangle', gain: 0.2 })); T(1568, t + 0.12, 0.8, { gain: 0.1 }) },
      phone: () => { for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const k = t + r * 0.62 + i * 0.026; T(i % 2 ? 1320 : 1060, k, 0.05, { type: 'triangle', gain: 0.3 }) } },
      alarm: () => { for (let i = 0; i < 3; i++) T(1240, t + i * 0.2, 0.12, { type: 'triangle', gain: 0.12, attack: 0.02 }) },
      chair: () => T(420, t, 0.3, { type: 'triangle', gain: 0.05, to: 560, attack: 0.1 }),
      mouse: () => { Z(t, 0.012, { f: 3000, gain: 0.5 }); Z(t + 0.09, 0.012, { f: 2400, gain: 0.35 }) },
      chatter: () => { let k = t; for (let i = 0; i < 9; i++) { const len = 0.1 + rnd() * 0.16; Z(k, len, { f: 420 + rnd() * 900, q: 4, gain: 0.3, attack: 0.03 }); k += len + rnd() * 0.08 } },
      // An original start-up chime, played far too slowly and out of tune.
      slowStart: () => [[196, 0], [294, 1.7], [392, 3.1], [370, 5], [247, 6.8], [587, 8.2]].forEach(([f, k]) => { T(f * 0.71, t + k, 4.5, { type: 'triangle', gain: 0.14, attack: 0.5, to: f * 0.675 }); T(f * 0.722, t + k, 4.2, { gain: 0.1, attack: 0.7, to: f * 0.68 }) }),
    }[name] || (() => {}))()
  }

  // Room tone: soft filtered air, with a slow low swell on later levels. Never a buzz.
  room(level, swell = 0) {
    const c = this.ctx, t = c.currentTime, g = c.createGain(), src = c.createBufferSource(), f = c.createBiquadFilter()
    src.buffer = this.noiseBuf; src.loop = true
    f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = 0.1
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 5)
    src.connect(f).connect(g).connect(this.air); src.start()
    const os = [src]
    if (swell) for (const [i, hz] of [98, 146.8, 155.6].entries()) {
      const o = c.createOscillator(), v = c.createGain(), lfo = c.createOscillator(), d = c.createGain()
      o.frequency.value = hz; lfo.frequency.value = 0.05 + i * 0.021
      v.gain.value = swell / 2; d.gain.value = swell / 2
      lfo.connect(d).connect(v.gain); o.connect(v).connect(g); o.start(); lfo.start()
      os.push(o, lfo)
    }
    this.loops.push({ g, os })
  }
  every(min, max, fn) {
    const entry = { id: 0 }
    const next = () => { entry.id = setTimeout(() => { if (this.ctx?.state === 'running') fn(); next() }, (min + Math.random() * (max - min)) * 1000) }
    next(); this.timers.push(entry)
  }

  // Dead stop. Also how the ending cuts to silence.
  stop() {
    this.timers.forEach((t) => clearTimeout(t.id)); this.timers = []
    this.loops.forEach(({ g, os }) => { g.disconnect(); os.forEach((o) => o.stop()) }); this.loops = []
  }
  cut() {
    this.stop()
    if (!this.ctx) return
    this.bus.disconnect()
    const old = this.ctx, v = this.volume
    this.ctx = null; old.close(); this.volume = v
    this.unlock()
  }

  ambience(sim) {
    this.stop()
    if (!this.ctx) return
    const L = sim.loop, spot = () => { const c = sim.maze.cells(); const k = c[Math.floor(Math.random() * c.length)]; return { x: k.x + 0.5, z: k.z + 0.5 } }
    // The real shape rings now and then so you can find it by ear.
    // It calls louder when you are close to going under.
    if (L >= 1) this.every(3.5, 4.5, () => this.play('ping', { at: { x: sim.node.x, z: sim.node.z }, gain: 1.6 + (1 - sim.nerve) * 2 }))
    if (sim.cfg.deep) {
      this.room(0.16, 0.03)
      this.every(7, 13, () => this.play('groan', { at: spot(), gain: 1.4 }))
      this.every(4, 9, () => this.play('whisper', { at: spot(), gain: 0.9, muffle: 1500 }))
      return
    }
    if (L >= 3) this.every(3, 15 - L, () => this.play('drip', { at: spot(), gain: 0.8, muffle: 1300 })) // more of it, somewhere
    if (L >= 2) this.room(0.05 + L * 0.012, L >= 5 ? 0.012 + (L - 5) * 0.005 : 0)
    for (const o of sim.odd) if (o.sound) {
      const at = { x: o.cell.x + 0.5, z: o.cell.z + 0.5 }, [a, b] = { tick: [1, 1], keyboard: [2, 4], mail: [4, 7], phone: [5, 8], alarm: [5, 7] }[o.sound]
      this.every(a, b, () => this.play(o.sound, { at, gain: o.sound === 'tick' ? 0.7 : 1.1, muffle: L === 4 ? 1100 : 0 }))
    }
    if (L >= 4) {
      this.every(14, 26, () => this.play('sigh', { at: spot(), gain: 0.8, muffle: 1200 }))
      this.every(9, 20, () => this.play(['mouse', 'chair', 'keyboard'][Math.floor(Math.random() * 3)], { at: spot(), gain: 0.7, muffle: 900 }))
    }
    if (L === 7) { this.play('slowStart', { gain: 0.35 }); this.every(45, 60, () => this.play('slowStart', { gain: 0.35 })) }
    if (L === 9) {
      this.every(4, 8, () => this.play('chatter', { at: spot(), gain: 0.9, muffle: 1800 }))
    }
  }
  office() { this.room(0.05) }
}
