import '98.css'
import './style.css'
import { WebGLRenderer } from 'three'
import { Sim } from './sim.js'
import { Pilot } from './pilot.js'
import { View } from './view.js'
import { Sound } from './audio.js'
import { Office } from './office.js'

const $ = (id) => document.getElementById(id)
const show = (id, on = true) => { $(id).hidden = !on }

// ---------- Settings ----------
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window */ } }
const opts = { aspect: '4:3', crt: true, map: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, captions: false, volume: 80, sens: 100, ...load('maze95.settings', {}) }
const sound = new Sound()
for (const key of ['crt', 'map', 'calm', 'captions']) {
  $(key).checked = opts[key]
  $(key).onchange = () => { opts[key] = $(key).checked; save('maze95.settings', opts) }
}
for (const key of ['volume', 'sens']) {
  $(key).value = opts[key]
  $(key).oninput = () => { opts[key] = +$(key).value; sound.setVolume(opts.volume / 100); save('maze95.settings', opts) }
}
document.querySelectorAll('[name=aspect]').forEach((r) => {
  r.checked = r.value === opts.aspect
  r.onchange = () => { opts.aspect = r.value; save('maze95.settings', opts) }
})
sound.setVolume(opts.volume / 100)

// ---------- Desktop ----------
function openWindow(id) { show(id); show('startMenu', false); $('task').classList.toggle('active', !$('props').hidden) }
document.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => openWindow(b.dataset.open) })
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => show(b.dataset.close, false) })
$('start').onclick = (e) => { e.stopPropagation(); show('startMenu', $('startMenu').hidden) }
$('desktop').addEventListener('click', (e) => { if (!e.target.closest('#startMenu')) show('startMenu', false) })
function tab(name) {
  document.querySelectorAll('[role=tab]').forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === name))
  show('tab-saver', name === 'saver'); show('tab-settings', name === 'settings')
}
document.querySelectorAll('[role=tab]').forEach((t) => { t.onclick = (e) => { e.preventDefault(); tab(t.dataset.tab) } })
document.querySelector('[data-tab-go]').onclick = () => tab('settings')
const clock = () => { $('clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }
clock(); setInterval(clock, 10000)

function offerResume() {
  const at = load('maze95.loop', 0)
  show('resumeRow', at > 0 && at < 10)
}
offerResume()

// ---------- Rendering ----------
let renderer, view
const preview = { sim: new Sim() }
try {
  renderer = new WebGLRenderer({ canvas: $('view'), antialias: true })
  view = new View(renderer)
  preview.view = new View(new WebGLRenderer({ canvas: $('preview'), antialias: false }))
  preview.view.resize(320, 240)
  preview.view.build(preview.sim)
  preview.pilot = new Pilot(preview.sim, { wander: true })
} catch (err) {
  console.error(err)
  $('about').querySelector('pre').textContent = '3D Maze needs 3D graphics (WebGL), and this browser\ncould not start them.\n\nTurn on hardware acceleration in the browser settings,\nor try another browser.'
  show('about')
  $('ok').disabled = $('previewBtn').disabled = true
}

// ---------- Game ----------
let state = 'menu' // menu | play | leave | pause | error | office | credits
let quality = 1, timer = 0, flash = 0, office = null, last = 0
let touch = matchMedia('(pointer: coarse)').matches
addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || touch) return
  touch = true
  $('game').classList.add('touch'); resize()
}, true)
const keys = new Set(), held = new Set()

const CAPTIONS = { tick: '[ticking]', keyboard: '[typing, behind the wall]', mail: '[new mail]', phone: '[a phone rings]', alarm: '[alarm clock]', sigh: '[someone sighs]', stalk: '[footsteps behind you]', creep: '[stone grinding]', slowStart: '[a slow, sour chime]', shade: '[static]', chatter: '[office chatter]', chair: '[a chair squeaks]', caught: '[loud static]' }
const play = sound.play.bind(sound)
sound.play = (name, o) => {
  play(name, o)
  if (opts.captions && CAPTIONS[name] && state !== 'menu') text('caption', CAPTIONS[name], 1.6)
}
const timers = {}
function text(id, str, secs = 3.2) {
  $(id).textContent = str
  $(id).classList.add('on')
  clearTimeout(timers[id])
  timers[id] = setTimeout(() => $(id).classList.remove('on'), secs * 1000)
}

const sim = new Sim((event, data) => {
  if (state !== 'play') return
  if (event === 'step') { if (sim.loop >= 5) sound.play('step', { gain: 0.35 }) }
  else if (event === 'notice') { sound.play('notice'); if (sim.cfg.need) text('message', `${Math.min(data.count, data.need)} of ${data.need}`, 1.8) }
  else if (event === 'wake') setTimeout(() => sound.play('wake', { at: sim.node, gain: 1.4 }), 500)
  else if (event === 'asleep') text('message', `Something is different here. ${data.left === 1 ? 'Find 1 more change.' : `Find ${data.left} changes.`}`, 4.5)
  else if (event === 'stalk') sound.play('stalk', { at: data, gain: Math.min(1.6, 2.4 / (0.6 + data.gap)) })
  else if (event === 'creep') { sound.play('creep', { gain: 0.35 + 0.5 * data.near }); flash = Math.max(flash, 0.2) }
  else if (event === 'shade') { sound.play('shade'); flash = 0.7 }
  else if (event === 'flee') sound.play('flee', { at: sim.node })
  else if (event === 'caught') { sound.play('caught'); flash = 1.6; text('message', "DON'T STOP.", 2) }
  else if (event === 'complete') { state = 'leave'; timer = 0; if (sim.loop < 9) sound.play('flip') }
})

const hints = () => ({
  0: touch ? 'Hold ▲ to walk. ◄ ► to turn. Find the floating shape.' : 'Hold ↑ to walk.  ← → to turn.  Find the floating shape.',
  2: touch ? 'Drag the picture to look a little to each side.' : 'Move the mouse to look a little to each side.',
  5: touch ? 'Drag the picture to look around.' : 'Look anywhere.  A and D step sideways.',
})
function enter(loop) {
  sim.load(loop)
  view.calm = opts.calm
  view.build(sim)
  view.roll = 0
  sound.ambience(sim)
  save('maze95.loop', loop)
  state = 'play'; timer = 0
  keys.clear()
  $('message').classList.remove('on')
  if (hints()[loop]) text('message', hints()[loop], 6)
  show('hourglass', !!sim.cfg.cursor)
}
const lock = () => { if (!touch) { try { $('view').requestPointerLock?.()?.catch?.(() => {}) } catch { /* optional */ } } }
function begin(loop) {
  sound.unlock()
  show('desktop', false); show('game'); show('credits', false); show('lids', false)
  $('game').classList.toggle('touch', touch)
  if (touch) document.documentElement.requestFullscreen?.()?.catch?.(() => {})
  resize()
  enter(loop)
  lock()
}
function toMenu() {
  sound.stop()
  office?.dispose(); office = null
  document.exitPointerLock?.()
  for (const id of ['game', 'pause', 'error', 'credits', 'lids']) show(id, false)
  $('message').classList.remove('on')
  show('desktop'); show('props'); offerResume()
  state = 'menu'
}
const startAt = () => (!$('resumeRow').hidden && $('resumeAt').checked ? load('maze95.loop', 0) : 0)
$('ok').onclick = $('previewBtn').onclick = () => begin(startAt())

function pause() {
  if (state !== 'play') return
  state = 'pause'
  keys.clear(); held.clear()
  sound.suspend()
  document.exitPointerLock?.()
  show('pause'); $('resume').focus()
}
$('resume').onclick = () => {
  if (state !== 'pause') return
  show('pause', false)
  sound.resume(); lock()
  if (sim.loop < 5) { state = 'play'; return }
  state = 'error'
  show('error'); sound.play('error')
  setTimeout(() => { if (state === 'error') { show('error', false); state = 'play' } }, 1500)
}
$('quit').onclick = () => { sound.resume(); toMenu() }

function snap() { // the ending: cut everything
  sound.cut()
  sound.office()
  document.exitPointerLock?.()
  office = new Office(renderer, view)
  state = 'office'
  $('message').classList.remove('on')
  show('hourglass', false); show('lids')
  save('maze95.loop', 0)
}
const CREDITS = `2:14 AM

You were only gone a few minutes.


        M A Z E 9 5 . S C R


Design             DeuceBucket
Built with         three.js, 98.css

Every wall, rat and sound was drawn
or synthesised in code.

It was the same maze every time.
Mostly.



The Q3 report is still not finished.



Close this window to go back to work._`
function credits() {
  state = 'credits'
  show('credits'); show('lids', false)
  const el = $('creditsText')
  el.textContent = ''
  let i = 0
  const type = () => { if (state !== 'credits') return; el.textContent = CREDITS.slice(0, i += 2); el.scrollTop = el.scrollHeight; if (i < CREDITS.length) setTimeout(type, 45) }
  type()
  $('creditsClose').focus({ preventScroll: true })
}
$('creditsClose').onclick = toMenu

// ---------- Input ----------
const NAMES = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', arrowright: 'right', a: 'a', d: 'd', q: 'left', e: 'right' }
const press = (k) => {
  if (state !== 'play') return
  if (k === 'left' || k === 'a') sim.turn(-1)
  if (k === 'right' || k === 'd') sim.turn(1)
}
const toggleMap = () => { opts.map = $('map').checked = !opts.map; save('maze95.settings', opts) }
addEventListener('keydown', (e) => {
  if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'Escape') { if (state === 'play') pause(); else if (state === 'pause') $('resume').click(); else if (state === 'credits') toMenu(); return }
  if (state === 'office' && office.t > 9.6) { credits(); e.preventDefault(); return }
  const k = NAMES[e.key.toLowerCase()]
  if (state !== 'play') return
  if (k) { e.preventDefault(); if (!e.repeat) { keys.add(k); press(k) } }
  if (e.key.toLowerCase() === 'm' && !e.repeat) toggleMap()
})
addEventListener('keyup', (e) => keys.delete(NAMES[e.key.toLowerCase()]))
addEventListener('blur', () => { keys.clear(); held.clear(); pause() })
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
let locked = false
document.addEventListener('pointerlockchange', () => {
  const now = !!document.pointerLockElement
  if (locked && !now) pause()
  locked = now
})
let drag = null
const stage = $('stage')
stage.addEventListener('pointerdown', (e) => {
  if (state === 'office' && office.t > 9.6) { credits(); return }
  if (state !== 'play') return
  if (e.pointerType === 'mouse') lock()
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
  sound.resume()
})
addEventListener('pointermove', (e) => {
  if (state !== 'play') return
  const k = 0.0023 * opts.sens / 100
  if (document.pointerLockElement) sim.look(e.movementX * k, e.movementY * k)
  else if (drag?.id === e.pointerId) { sim.look((e.clientX - drag.x) * k * 2.4, (e.clientY - drag.y) * k * 1.6); drag.x = e.clientX; drag.y = e.clientY }
})
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (drag?.id === e.pointerId) drag = null })
document.querySelectorAll('[data-pad]').forEach((b) => {
  const k = b.dataset.pad, off = () => held.delete(k)
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); b.setPointerCapture(e.pointerId)
    if (k === 'pause') pause(); else if (k === 'map') toggleMap(); else { held.add(k); press(k) }
  })
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off)
  b.addEventListener('contextmenu', (e) => e.preventDefault())
})

function resize() {
  if (!view || $('game').hidden) return
  const portrait = innerHeight > innerWidth, H = innerHeight - (touch && portrait ? 150 : 0), W = innerWidth
  let w = W, h = H
  if (opts.aspect === '4:3') { w = Math.min(W, H * 4 / 3); h = w * 3 / 4 } else if (portrait) h = Math.min(H, W * 1.1)
  w = Math.floor(w); h = Math.floor(h)
  Object.assign(stage.style, { width: `${w}px`, height: `${h}px` })
  view.resize(w, h, Math.min(devicePixelRatio || 1, 2) * quality, quality < 1 ? 0 : 4)
  stage.style.setProperty('--u', `${w / 100}px`)
  $('overlay').width = w; $('overlay').height = h
}
addEventListener('resize', resize)

// Drop resolution on machines that cannot keep up, rather than running slowly.
let slow = 0, settle = 0
function adapt(ms) {
  if (++settle < 20 || ms > 1000) return
  slow = slow * 0.9 + ms * 0.1
  if (slow > 38 && quality > 0.3) { quality = Math.max(0.3, quality * 0.7); slow = settle = 0; resize() }
}

// ---------- Overlay map: always shows the maze you remember ----------
function drawMap() {
  const c = $('overlay').getContext('2d'), { width: w, height: h } = $('overlay')
  c.clearRect(0, 0, w, h)
  if (!opts.map || state === 'office' || state === 'credits' || state === 'menu') return
  const s = Math.floor(Math.min(w, h) * 0.055), ox = Math.floor((w - s * 10) / 2), oy = Math.floor((h - s * 10) / 2)
  const X = (x) => ox + x * s, Y = (z) => oy + sim.maze.layoutRow(z) * s
  c.strokeStyle = sim.loop >= 7 ? '#ff5050' : '#ffffff'; c.lineWidth = 1.5; c.beginPath()
  for (let r = 0; r < 10; r++) for (let x = 0; x < 10; x++) {
    const z = sim.maze.first[r], open = (a, b) => b >= 0 && b < 10 && sim.maze.open(a, sim.maze.first[b])
    if (!sim.maze.open(x, z)) continue
    const px = ox + x * s, py = oy + r * s
    if (!open(x, r - 1)) { c.moveTo(px, py); c.lineTo(px + s, py) }
    if (!open(x, r + 1)) { c.moveTo(px, py + s); c.lineTo(px + s, py + s) }
    if (!open(x - 1, r)) { c.moveTo(px, py); c.lineTo(px, py + s) }
    if (!open(x + 1, r)) { c.moveTo(px + s, py); c.lineTo(px + s, py + s) }
  }
  c.stroke()
  const dot = (x, z, f, k = 0.16) => { c.fillStyle = f; c.beginPath(); c.arc(X(x), Y(z), s * k, 0, 7); c.fill() }
  if (sim.node.awake) dot(sim.node.x, sim.node.z, '#c0c0ff')
  sim.rats.forEach((r) => dot(r.x, r.z, '#a08060', 0.1))
  if (sim.shade.on) dot(sim.shade.x, sim.shade.z, '#000000', 0.2)
  if (sim.stalker.on) dot(sim.stalker.x, sim.stalker.z, '#000000', 0.24)
  const p = sim.player
  c.save(); c.translate(X(p.x), Y(p.z)); c.rotate(-sim.viewYaw); c.fillStyle = '#ffff00'
  c.beginPath(); c.moveTo(0, -s * 0.34); c.lineTo(s * 0.22, s * 0.26); c.lineTo(-s * 0.22, s * 0.26); c.fill(); c.restore()
}

// ---------- Main loop ----------
const glass = { x: 40, y: 40, wait: 0 }
function step(dt) {
  const on = (k) => keys.has(k) || held.has(k)
  sim.input.fwd = on('up') - on('down')
  sim.input.turn = on('right') - on('left')
  sim.input.strafe = on('d') - on('a')
  sim.input.look = !!drag
  sim.update(dt)
}
function frame(now) {
  requestAnimationFrame(frame)
  const ms = now - last || 0, dt = Math.min(0.2, ms / 1000)
  last = now
  if (!view) return
  if (state === 'menu') {
    if ($('props').hidden || $('tab-saver').hidden) return
    preview.pilot.update(dt); preview.sim.update(dt)
    if (preview.sim.done) { preview.sim.load(0); preview.view.build(preview.sim); preview.pilot.goal = null }
    preview.view.sync(dt); preview.view.render({ crt: 0 })
    return
  }
  if (state === 'office' || state === 'credits') {
    const open = office.update(dt, stage.clientWidth / stage.clientHeight)
    office.events.forEach((n) => sound.play(n))
    office.render()
    $('lids').style.setProperty('--shut', 1 - open)
    if (state === 'office' && office.t > 16) credits()
    drawMap()
    return
  }
  adapt(ms)
  timer += dt
  flash = Math.max(0, flash - dt * 1.6)
  let fade = 1, white = 0
  if (state === 'play') { for (let t = dt; t > 0 && state === 'play'; t -= 0.034) step(Math.min(t, 0.034)); fade = Math.min(1, timer / 0.6) }
  if (state === 'leave') {
    // Touching the shape turns the room over, then the next maze begins.
    if (sim.loop === 9) {
      flash = 1.5; white = Math.max(0, timer - 0.55) * 3
      if (timer > 0.9) { snap(); return }
    } else {
      const k = Math.min(1, timer / 1.3), e = k * k * (3 - 2 * k)
      view.roll = Math.PI * e
      fade = 1 - Math.max(0, (timer - 1.1) / 0.6)
      if (timer > 1.7) { enter(sim.loop + 1); fade = 0 }
    }
  }
  const p = sim.player
  sound.listen(p, sim.viewYaw)
  view.sync(state === 'pause' || state === 'error' ? 0 : dt)
  // Now and then the picture tears, for one or two frames.
  const tear = sim.cfg.glitch && Math.sin(timer * 1.7) * Math.sin(timer * 4.3 + 1) > 0.88 ? sim.cfg.glitch * 2 : 0
  const close = sim.stalker.on ? Math.max(0, 1 - sim.stalker.gap / 2.2) * 0.7 : 0
  view.render({ glitch: Math.min(1, flash + tear + close), fade: Math.max(0, fade), white: Math.min(1, white), crt: opts.crt ? 1 : 0 })
  if (sim.cfg.cursor && state === 'play' && (glass.wait -= dt) < 0) {
    glass.wait = 0.05 + Math.random() * 0.22
    glass.x = stage.clientWidth * (0.8 + Math.sin(timer * 0.21) * 0.15); glass.y = stage.clientHeight * (0.12 + Math.sin(timer * 0.33) * 0.08)
    $('hourglass').style.transform = `translate(${glass.x}px, ${glass.y}px)`
  }
  drawMap()
}
requestAnimationFrame(frame)

if (import.meta.env.DEV) window.maze = { sim, view, begin, enter, snap, step, Pilot, get state() { return state }, get office() { return office } }
