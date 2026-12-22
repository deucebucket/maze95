// All sound is synthesised, then crushed to 8 bits and rolled off near 5 kHz,
// like an 11 kHz WAV. Loop 0 is silent on purpose.
export class Sound {
  constructor() { this.volume = 0.8; this.timers = []; this.loops = [] }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      const c = this.ctx = new Ctx()
      this.master = c.createGain(); this.master.gain.value = this.volume
      const crush = c.createWaveShaper()
      crush.curve = Float32Array.from({ length: 4096 }, (_, i) => Math.round((i / 2047.5 - 1) * 128) / 128)
      const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 5200
      this.bus = c.createGain()
      const limit = c.createDynamicsCompressor()
      this.bus.connect(crush).connect(low).connect(limit).connect(this.master).connect(c.destination)
      this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
      const d = this.noiseBuf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    this.ctx.resume()
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v }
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
      notice: () => { Z(t, 0.03, { f: 3200, gain: 0.25 }); T(220, t + 0.03, 0.5, { gain: 0.12, to: 214 }) },
      wake: () => [523, 659, 988].forEach((f, i) => T(f, t + i * 0.11, 1.1, { type: 'triangle', gain: 0.1 })),
      ping: () => { T(784, t, 1.3, { type: 'triangle', gain: 0.14 }); T(1176, t + 0.06, 0.9, { gain: 0.05 }) },
      flip: () => { T(300, t, 1.3, { type: 'triangle', gain: 0.12, to: 75 }); Z(t, 1.2, { f: 400, to: 90, gain: 0.12, attack: 0.3 }) },
      step: () => { Z(t, 0.09, { f: 260, q: 0.8, gain: 0.35 }); T(75, t, 0.07, { gain: 0.14 }) },
      stalk: () => { Z(t, 0.12, { f: 180, q: 0.7, gain: 0.9 }); T(52, t, 0.13, { gain: 0.5 }) },
      creep: () => { T(46, t, 0.9, { type: 'sawtooth', gain: 0.35, to: 30 }); Z(t, 0.7, { f: 240, gain: 0.45, to: 100 }) },
      shade: () => { T(62, t, 1.6, { type: 'sawtooth', gain: 0.22, to: 41 }); Z(t, 0.25, { f: 3800, gain: 0.22 }) },
      caught: () => { Z(t, 1.1, { type: 'highpass', f: 500, gain: 0.7 }); T(95, t, 1.1, { type: 'square', gain: 0.4, to: 32 }) },
      flee: () => T(700, t, 0.2, { type: 'triangle', gain: 0.06, to: 1100 }),
      squeak: () => { T(1900, t, 0.09, { type: 'triangle', gain: 0.16, to: 2900 }); T(2300, t + 0.13, 0.08, { type: 'triangle', gain: 0.12, to: 3100 }) },
      tick: () => { Z(t, 0.018, { f: 3600, q: 3, gain: 0.5 }); Z(t + 0.5, 0.018, { f: 2700, q: 3, gain: 0.4 }) },
      keyboard: () => { let k = t; const n = 7 + rnd() * 14; for (let i = 0; i < n; i++) { k += 0.06 + rnd() * 0.13; Z(k, 0.03, { f: 1500 + rnd() * 1500, q: 2, gain: 0.6 }); Z(k + 0.045, 0.02, { f: 900, gain: 0.25 }) } },
      sigh: () => { Z(t, 0.9, { f: 700, q: 1.5, gain: 0.2, attack: 0.4, to: 1000 }); Z(t + 1.1, 1.9, { f: 900, q: 1.5, gain: 0.34, attack: 0.25, to: 280 }) },
      mail: () => { [523, 659, 784].forEach((f) => T(f, t, 1.4, { type: 'triangle', gain: 0.2 })); T(1568, t + 0.12, 0.8, { gain: 0.1 }) },
      phone: () => { for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const k = t + r * 0.62 + i * 0.026; T(i % 2 ? 1320 : 1060, k, 0.05, { type: 'triangle', gain: 0.3 }) } },
      alarm: () => { for (let i = 0; i < 4; i++) T(1980, t + i * 0.13, 0.08, { type: 'square', gain: 0.16 }) },
      chair: () => T(420, t, 0.35, { type: 'sawtooth', gain: 0.07, to: 610, attack: 0.1 }),
      mouse: () => { Z(t, 0.012, { f: 3000, gain: 0.5 }); Z(t + 0.09, 0.012, { f: 2400, gain: 0.35 }) },
      chatter: () => { let k = t; for (let i = 0; i < 9; i++) { const f = 110 + rnd() * 70, len = 0.09 + rnd() * 0.16; T(f, k, len, { type: 'sawtooth', gain: 0.16, to: f * (0.85 + rnd() * 0.3) }); Z(k, len, { f: 500 + rnd() * 1300, q: 5, gain: 0.35 }); k += len + rnd() * 0.07 } },
      // An original start-up chime, played far too slowly and out of tune.
      slowStart: () => [[196, 0], [294, 1.7], [392, 3.1], [370, 5], [247, 6.8], [587, 8.2]].forEach(([f, k]) => { T(f * 0.71, t + k, 4.5, { type: 'triangle', gain: 0.14, attack: 0.5, to: f * 0.675 }); T(f * 0.722, t + k, 4.2, { gain: 0.1, attack: 0.7, to: f * 0.68 }) }),
    }[name] || (() => {}))()
  }

  drone(freqs, gain, type = 'sine') {
    const c = this.ctx, g = c.createGain()
    g.gain.setValueAtTime(0.0001, c.currentTime)
    g.gain.exponentialRampToValueAtTime(gain, c.currentTime + 6)
    g.connect(this.bus)
    const os = freqs.map((f, i) => { const o = c.createOscillator(), k = c.createGain(); o.type = type; o.frequency.value = f; k.gain.value = 1 / (i + 1); o.connect(k).connect(g); o.start(); return o })
    this.loops.push({ g, os })
    return g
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
    // Once awake, the shape rings now and then so you can find it by ear.
    if (L >= 1) this.every(3.5, 4.5, () => { if (sim.node.awake) this.play('ping', { at: { ...sim.node }, gain: 1.6 }) })
    if (L >= 2) this.drone([60, 120, 180], 0.012 + L * 0.006)
    if (L >= 5) this.drone([41, 43.5], 0.03 + (L - 5) * 0.012, 'triangle')
    for (const o of sim.odd) if (o.sound) {
      const at = { x: o.cell.x + 0.5, z: o.cell.z + 0.5 }, [a, b] = { tick: [1, 1], keyboard: [2, 4], mail: [4, 7], phone: [2.6, 3.4], alarm: [1.1, 1.2] }[o.sound]
      this.every(a, b, () => this.play(o.sound, { at, gain: o.sound === 'tick' ? 0.7 : 1.1, muffle: L === 4 ? 1100 : 0 }))
    }
    if (L >= 4) {
      this.every(14, 26, () => this.play('sigh', { at: spot(), gain: 0.8, muffle: 1200 }))
      this.every(9, 20, () => this.play(['mouse', 'chair', 'keyboard'][Math.floor(Math.random() * 3)], { at: spot(), gain: 0.7, muffle: 900 }))
    }
    if (L === 7) { this.play('slowStart', { gain: 0.8 }); this.every(16, 18, () => this.play('slowStart', { gain: 0.8 })) }
    if (L === 9) {
      this.drone([4700, 4712], 0.02)
      const rise = this.drone([55, 58.3, 82.5], 0.12, 'sawtooth')
      rise.gain.exponentialRampToValueAtTime(0.3, this.ctx.currentTime + 60)
      this.every(0.8, 2, () => this.play('chatter', { at: spot(), gain: 0.9, muffle: 1800 }))
    }
  }
  office() { this.drone([98, 196], 0.008); this.drone([120, 240], 0.004) }
}
