import '98.css'
import './style.css'
import { setup } from './install.js'
import { WebGLRenderer } from 'three'
import { Sim, STILL } from './sim.js'
import { Pilot } from './pilot.js'
import { View } from './view.js'
import { Sound } from './audio.js'
import { catalog } from './scenes.js'
import { Office } from './office.js'
import { MESSAGES, VOICES, ENDING } from './story.js'

const $ = (id) => document.getElementById(id)
const show = (id, on = true) => { $(id).hidden = !on }

let renderer, view

// ---------- Settings ----------
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window */ } }
const DEFAULTS = { aspect: matchMedia('(pointer: coarse)').matches ? 'wide' : '4:3', crt: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, tame: false, captions: false, mute: false, invert: false, bigPad: false, volume: 70, ambient: 60, bright: 100, sens: 100 }
const opts = { ...DEFAULTS, ...load('maze95.settings', {}) }
const sound = new Sound()
const CHECKS = ['crt', 'calm', 'tame', 'captions', 'mute', 'invert', 'bigPad'], SLIDERS = ['volume', 'ambient', 'bright', 'sens']
function applySettings() { // everything takes effect at once, mid-game too
  sound.setVolume(opts.mute ? 0 : opts.volume / 100)
  sound.setAmbient(opts.ambient / 100)
  $('game').classList.toggle('big-pad', opts.bigPad)
  if (view) { view.calm = opts.calm; const was = view.tame; view.tame = opts.tame; if (was !== opts.tame && view.sim?.cfg.blood) view.build(sim, true); resize() }
  save('maze95.settings', opts)
}
function showSettings() {
  for (const k of CHECKS) $(k).checked = opts[k]
  for (const k of SLIDERS) $(k).value = opts[k]
  document.querySelectorAll('[name=aspect]').forEach((r) => { r.checked = r.value === opts.aspect })
}
for (const k of CHECKS) $(k).onchange = () => { opts[k] = $(k).checked; applySettings() }
for (const k of SLIDERS) $(k).oninput = () => { opts[k] = +$(k).value; applySettings() }
document.querySelectorAll('[name=aspect]').forEach((r) => { r.onchange = () => { opts.aspect = r.value; applySettings() } })
$('defaults').onclick = () => { Object.assign(opts, DEFAULTS); showSettings(); applySettings() }
showSettings()

let state = 'menu' // menu | play | leave | faint | pause | error | office | wake | credits
// ---------- Desktop ----------
function openWindow(id) { show(id); show('startMenu', false); $('task').classList.toggle('active', !$('props').hidden) }
setup(openWindow)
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

// Every message you have been sent is kept. Once he has woken you, so is what he meant.
function showLog() {
  const got = new Set(load('maze95.messages', [])), woken = load('maze95.woken', false)
  show('logIcon', got.size > 0 || woken)
  const el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e }
  $('logList').replaceChildren(...MESSAGES.flatMap((list, l) => list.flatMap((m, i) => (
    woken ? [el('dt', `${m.at} ${m.text}`), el('dd', m.was)] : got.has(`${l}-${i}`) ? [el('dt', `${m.at} ${m.text}`)] : []))))
}
showLog()
$('logIcon').onclick = () => { showLog(); openWindow('log'); $('logList').scrollTop = 0 }

// ---------- Rendering ----------
const preview = { sim: new Sim() }
try {
  renderer = new WebGLRenderer({ canvas: $('view'), antialias: true })
  view = new View(renderer)
  preview.view = new View(new WebGLRenderer({ canvas: $('preview'), antialias: false }))
  preview.view.resize(320, 240)
  preview.view.build(preview.sim)
  applySettings()
  preview.pilot = new Pilot(preview.sim, { wander: true })
} catch (err) {
  console.error(err)
  $('about').querySelector('pre').textContent = '3D Maze needs 3D graphics (WebGL), and this browser\ncould not start them.\n\nTurn on hardware acceleration in the browser settings,\nor try another browser.'
  show('about')
  $('ok').disabled = $('previewBtn').disabled = true
}

// ---------- Game ----------
let beat = 0, pulse = 0, quality = 1, timer = 0, flash = 0, office = null, last = 0
let touch = matchMedia('(pointer: coarse)').matches
addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || touch) return
  touch = true
  $('game').classList.add('touch'); resize()
}, true)
const keys = new Set()

const CAPTIONS = { tick: '[ticking]', keyboard: '[typing, behind the wall]', mail: '[new mail]', phone: '[a phone rings]', alarm: '[alarm clock]', sigh: '[someone sighs]', stalk: '[footsteps behind you]', creep: '[a thud, close by]', slowStart: '[a slow, sour chime]', shade: '[static]', hand: '[something in the wall]', grab: '[it has hold of you]', beat: '[your heartbeat]', lightsOut: '[the lights go]', appear: '[a crash of sound]', wake: '[it breathes in]', groan: '[something vast, far off]', whisper: '[whispering]', wade: '[wading]', squeak: '[a squeak]', message: '[a message]', fake: '[a falling chime]', ping: '[a faint chime]', chatter: '[office chatter]', chair: '[a chair squeaks]', caught: '[loud static]' }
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
  if (event === 'step') { if (sim.cfg.blood) { sound.play('wade', { gain: 0.6 }); view.ripple(sim.player.x, sim.player.z) } else if (sim.loop >= 5) sound.play('step', { gain: 0.35 }) }
  else if (event === 'use') used(data)
  else if (event === 'sink') hitFor = 0.9
  else if (event === 'message') message(data)
  else if (event === 'woken') wake()
  else if (event === 'drip') { if (Math.hypot(data.x - sim.player.x, data.z - sim.player.z) < 7) sound.play('drip', { at: data, gain: 1.1, muffle: sim.cfg.blood ? 1500 : 0 }); if (sim.cfg.blood) view.ripple(data.x, data.z) }
  else if (event === 'hand') sound.play('hand', { at: data, gain: 1.1 })
  else if (event === 'grab') { sound.play('grab'); flash = Math.max(flash, 0.35) }
  else if (event === 'dark') sound.play('lightsOut')
  else if (event === 'appear') { sound.play('appear'); flash = Math.max(flash, 0.5) }
  else if (event === 'wake') sound.play('wake', { at: data, gain: 1.6 })
  else if (event === 'gone') { flash = Math.max(flash, 0.9); view.surge = Math.min(1, view.surge + 0.6) }
  else if (event === 'fall') { sound.play('fall'); view.build(sim); sound.ambience(sim); plunge = 2; text('message', 'You were not supposed to find this.', 4) }
  else if (event === 'rise') { sound.play('rise'); view.build(sim); sound.ambience(sim); plunge = 1 }
  else if (event === 'faint') { state = 'faint'; timer = 0; show('lids'); show('use', false); show('im', false); text('message', VOICES[Math.min(data.fails, VOICES.length - 1)], 4) }
  else if (event === 'press') sound.play('click', { gain: 1.4 })
  else if (event === 'fake') { sound.play('fake'); view.surge = Math.min(1, view.surge + 0.8) } // wrong one: it hits you
  else if (event === 'stalk') sound.play(sim.cfg.blood ? 'wade' : 'stalk', { at: data, gain: Math.min(1.6, 2.4 / (0.6 + data.gap)) })
  else if (event === 'creep') { thud(0.35 + 0.35 * data.near); flash = Math.max(flash, 0.2) }
  else if (event === 'shade') { sound.play('shade'); flash = 0.35; view.surge = Math.min(1, view.surge + sim.loop * 0.04) }
  else if (event === 'shift') { view.build(sim, true); thud(0.3); flash = Math.max(flash, 0.12 + sim.loop * 0.04) }
  else if (event === 'squeak') sound.play('squeak', { at: data })
  else if (event === 'flee') sound.play('flee', { at: sim.node })
  else if (event === 'caught') { sound.play('caught'); flash = 1.6 }
  else if (event === 'complete') { state = 'leave'; timer = 0; if (sim.loop < 9) sound.play('flip') }
})

let tearIn = 3
let plunge = 0 // coming up from black after a fall
function used(o) {
  sound.play({ phone: 'dial', clock: 'tick', monitor: 'keyboard', mug: 'gulp', lavalamp: 'lamp', tv: 'shade' }[o.prop] || 'click')
  if (o.does === 'ring') setTimeout(() => sound.play('ping', { at: { x: sim.node.x, z: sim.node.z }, gain: 4 }), 1300)
  text('message', o.text, 4)
}
// The depth meter. Red for a moment whenever something has pushed you down.
let hitFor = 0
function meter(dt) {
  const el = $('depth'), on = !!sim.cfg.nerve && ['play', 'pause', 'error', 'faint'].includes(state), d = sim.depth, pct = `${Math.round(d * 100)}%`
  hitFor = Math.max(0, hitFor - dt)
  if (el.hidden === on) show('depth', on)
  if (!on) return
  el.classList.toggle('hit', hitFor > 0); el.classList.toggle('low', d >= 0.6); el.classList.toggle('last', d >= 0.8)
  if (el.lastChild.textContent === pct) return
  el.lastChild.textContent = pct
  el.setAttribute('aria-valuenow', Math.round(d * 100))
  el.querySelector('i').style.height = `${Math.round(d * 12) * 10}px`
}
let mailLeft = 0 // counts game time, so pausing never eats a message
function message(m) {
  $('imTime').textContent = `${m.at} AM`
  $('imText').textContent = m.text
  show('im'); sound.play('message')
  mailLeft = 6.5
  save('maze95.messages', [...new Set(load('maze95.messages', [])).add(m.id)])
}
$('imClose').onclick = () => show('im', false)
$('use').onclick = () => { if (state === 'play') sim.use() }

// Walls move often on some levels, so the sound for it is rationed.
let thudAt = 0
function thud(gain) { const now = performance.now(); if (now - thudAt > 7000) { thudAt = now; sound.play('creep', { gain }) } }
const DEPTH_HINT = 'Watch your depth. At the bottom, you black out.'
const hints = () => (touch
  ? { 0: 'Left thumb walks. Right thumb looks. Find the floating shape.', 4: DEPTH_HINT }
  : {
      0: 'Hold ↑ to walk.  ← → to turn.  Find the floating shape.',
      4: DEPTH_HINT,
      2: 'Move the mouse to look a little to each side.',
      5: 'Look anywhere.  A and D step sideways.',
    })
function enter(loop, again = false) {
  // Scenes already met are held back until that level has shown them all.
  const seen = load('maze95.scenes', {}), list = seen[loop] || []
  if (again) sim.retry(undefined, new Set(list)); else sim.load(loop, undefined, new Set(list))
  const ids = sim.scenes.map((s) => s.id)
  seen[loop] = list.length + ids.length > catalog(loop).length ? ids : [...list, ...ids]
  save('maze95.scenes', seen)
  view.calm = opts.calm
  view.build(sim)
  view.roll = 0
  sound.ambience(sim)
  save('maze95.loop', loop)
  show('im', false)
  plunge = 0; beat = 0; pulse = 0; hitFor = 0
  state = 'play'; timer = 0
  keys.clear()
  if (!again) $('message').classList.remove('on')
  if (!again && hints()[loop]) text('message', hints()[loop], 6)
  show('hourglass', !!sim.cfg.cursor)
}
const lock = () => { if (!touch) { try { $('view').requestPointerLock?.()?.catch?.(() => {}) } catch { /* optional */ } } }
function begin(loop) {
  sound.unlock()
  show('desktop', false); show('game'); show('credits', false); show('lids', false); show('pad')
  $('game').classList.toggle('touch', touch)
  if (touch) document.documentElement.requestFullscreen?.()?.catch?.(() => {})
  resize()
  enter(loop)
  lock()
}
function toMenu() {
  closeSettings()
  sound.stop()
  office?.dispose(); office = null
  document.exitPointerLock?.()
  $('stage').style.background = ''; $('view').style.opacity = ''
  for (const id of ['game', 'pause', 'error', 'credits', 'lids', 'im', 'use']) show(id, false)
  $('message').classList.remove('on')
  show('desktop'); show('props'); offerResume(); showLog()
  state = 'menu'
}
const startAt = () => (!$('resumeRow').hidden && $('resumeAt').checked ? load('maze95.loop', 0) : 0)
$('ok').onclick = $('previewBtn').onclick = () => begin(startAt())

function pause() {
  if (state !== 'play') return
  state = 'pause'
  keys.clear(); letGo()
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
// The same settings panel, borrowed from the menu while the game is paused.
const settingsHome = $('settings').parentElement
function closeSettings() { show('gameSettings', false); settingsHome.append($('settings')) }
$('pauseSettings').onclick = () => { $('gsBody').append($('settings')); show('gameSettings') }
$('gsOk').onclick = $('gsClose').onclick = () => { closeSettings(); $('resume').focus() }
$('quit').onclick = () => { sound.resume(); toMenu() }

function snap() { // the ending: cut everything
  sound.cut()
  sound.office()
  document.exitPointerLock?.()
  office = new Office(renderer, view)
  state = 'office'
  $('message').classList.remove('on')
  show('hourglass', false); show('lids'); show('pad', false); show('use', false); show('im', false); show('depth', false)
  save('maze95.loop', 0)
}
// The other ending, for anyone who stopped running.
function wake() {
  sound.cut()
  document.exitPointerLock?.()
  state = 'wake'; timer = 0; beat = 0
  save('maze95.woken', true)
  show('hourglass', false); show('pad', false); show('use', false); show('im', false); show('depth', false); show('lids')
  $('lids').style.setProperty('--shut', 1)
  $('view').style.opacity = 0; $('stage').style.background = '#fdfcf4'
  save('maze95.loop', 0)
  ENDING.forEach((line, i) => setTimeout(() => { if (state === 'wake') text('message', line, 3) }, 1200 + i * 3400))
}
const TRUE_CREDITS = `2:52 AM

You stopped running.

There was a hand on your shoulder.
It had been there the whole time.

Ray says you were out for nearly
an hour. He says you fought him.
He says you kept asking where the
shape was.

He has turned the monitor off.

The boss found his umbrella.

His messages are on your desktop.
They read differently now.


        M A Z E 9 5 . S C R


Design             DeuceBucket
Built with         three.js, 98.css

Every wall, rat and sound was drawn
or synthesised in code.



The Q3 report can wait.`
const CREDITS = `2:14 AM

You were only gone a few minutes.


        M A Z E 9 5 . S C R


Design             DeuceBucket
Built with         three.js, 98.css

Every wall, rat and sound was drawn
or synthesised in code.

The maze was never the same twice.



The Q3 report is still not finished.



Somebody is still saying your name.
He did ask you to hold still.

Close this window to go back to work._`
function credits() {
  state = 'credits'
  show('credits'); show('lids', false)
  const el = $('creditsText'), words = office ? CREDITS : TRUE_CREDITS
  el.textContent = ''
  let i = 0
  const type = () => { if (state !== 'credits') return; el.textContent = words.slice(0, i += 2); el.scrollTop = el.scrollHeight; if (i < words.length) setTimeout(type, 45) }
  type()
  $('creditsClose').focus({ preventScroll: true })
}
$('creditsClose').onclick = toMenu

// ---------- Input ----------
const NAMES = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', arrowright: 'right', a: 'a', d: 'd', e: 'use', enter: 'use', ' ': 'use' }
const press = (k) => {
  if (state !== 'play') return
  if (k === 'use') sim.use()
  if (k === 'left' || k === 'a') sim.turn(-1)
  if (k === 'right' || k === 'd') sim.turn(1)
}
addEventListener('keydown', (e) => {
  if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'Escape') { if (state === 'play') pause(); else if (state === 'pause') $(!$('gameSettings').hidden ? 'gsOk' : 'resume').click(); else if (state === 'credits') toMenu(); return }
  if (state === 'office' && office.t > 9.6) { credits(); e.preventDefault(); return }
  const k = NAMES[e.key.toLowerCase()]
  if (state !== 'play') return
  if (k) { e.preventDefault(); if (!e.repeat) { keys.add(k); press(k) } }
})
addEventListener('keyup', (e) => keys.delete(NAMES[e.key.toLowerCase()]))
addEventListener('blur', () => { keys.clear(); letGo(); pause() })
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
let locked = false
document.addEventListener('pointerlockchange', () => {
  const now = !!document.pointerLockElement
  if (locked && !now) pause()
  locked = now
})
// Touch: the left side is a thumbstick that appears under your thumb, the right side
// looks around. A quick tap on the right uses whatever is in reach.
let drag = null, stick = null
const stage = $('stage')
const REACH = () => (opts.bigPad ? 74 : 56)
function moveStick(x, y) {
  const max = REACH(), dx = x - stick.x, dy = y - stick.y, d = Math.hypot(dx, dy), k = Math.min(1, max / (d || 1))
  // The first little bit does nothing, so a resting thumb does not creep.
  const push = Math.max(0, Math.min(1, (d / max - 0.14) / 0.76))
  stick.fwd = d ? -dy / d * push : 0
  stick.side = d ? dx / d * push : 0
  $('nub').style.transform = `translate(${dx * k}px, ${dy * k}px)`
}
function letGo() {
  stick = drag = null
  $('stick').classList.remove('on')
  $('stick').style.left = $('stick').style.top = $('nub').style.transform = ''
}
$('game').addEventListener('pointerdown', (e) => {
  if (state === 'office' && office.t > 9.6) { credits(); return }
  if (state !== 'play' || e.target.closest('button, .window')) return
  sound.resume()
  if (e.pointerType === 'mouse') lock()
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45) {
    if (stick) return
    stick = { id: e.pointerId, x: e.clientX, y: e.clientY, fwd: 0, side: 0 }
    Object.assign($('stick').style, { left: `${e.clientX}px`, top: `${e.clientY}px` })
    $('stick').classList.add('on')
    return
  }
  if (!drag) drag = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0, at: performance.now() }
})
addEventListener('pointermove', (e) => {
  if (state !== 'play') return
  const k = 0.0023 * opts.sens / 100, flip = opts.invert ? -1 : 1
  if (document.pointerLockElement) sim.look(e.movementX * k, e.movementY * k * flip)
  else if (stick?.id === e.pointerId) moveStick(e.clientX, e.clientY)
  else if (drag?.id === e.pointerId) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    sim.look(dx * k * 4.2, dy * k * 2.8 * flip)
    drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.hypot(dx, dy)
  }
})
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => {
  if (stick?.id === e.pointerId) { const d = drag; letGo(); drag = d }
  if (drag?.id !== e.pointerId) return
  const tap = type === 'pointerup' && e.pointerType === 'touch' && drag.far < 10 && performance.now() - drag.at < 300
  drag = null
  if (tap && state === 'play') sim.use()
})
$('menuBtn').onclick = () => pause()
$('game').addEventListener('contextmenu', (e) => e.preventDefault())

function resize() {
  if (!view || $('game').hidden) return
  const H = innerHeight, W = innerWidth
  let w = W, h = H
  if (opts.aspect === '4:3') { w = Math.min(W, H * 4 / 3); h = w * 3 / 4 }
  w = Math.floor(w); h = Math.floor(h)
  Object.assign(stage.style, { width: `${w}px`, height: `${h}px` })
  view.resize(w, h, Math.min(devicePixelRatio || 1, 2) * quality, quality < 1 ? 0 : 4)
  stage.style.setProperty('--u', `${w / 100}px`)
}
addEventListener('resize', resize)

// Drop resolution on machines that cannot keep up, rather than running slowly.
let slow = 0, settle = 0
function adapt(ms) {
  if (++settle < 20 || ms > 1000) return
  slow = slow * 0.9 + ms * 0.1
  if (slow > 38 && quality > 0.3) { quality = Math.max(0.3, quality * 0.7); slow = settle = 0; resize() }
}

// ---------- Main loop ----------
let opening = 0
const glass = { x: 40, y: 40, wait: 0 }
function step(dt) {
  const on = (k) => keys.has(k)
  sim.setSmooth(touch)
  sim.input.fwd = stick ? stick.fwd : on('up') - on('down')
  sim.input.turn = on('right') - on('left')
  sim.input.strafe = stick ? stick.side : on('d') - on('a')
  sim.input.look = !!drag
  if (mailLeft > 0 && (mailLeft -= dt) <= 0) show('im', false)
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
  if (state === 'wake' || (state === 'credits' && !office)) {
    if (state === 'credits') return
    timer += dt
    if ((beat -= dt) < 0) { beat = Math.max(0.95, 1.9 - timer * 0.08); sound.play('stalk', { gain: 0.9 }) } // the footsteps, one last time, and then he is here
    $('lids').style.setProperty('--shut', Math.max(0, Math.min(1, 1 - (timer - 11) / 3)))
    if (timer > 17) credits()
    return
  }
  if (state === 'office' || state === 'credits') {
    const open = office.update(dt, stage.clientWidth / stage.clientHeight)
    office.events.forEach((n) => sound.play(n))
    office.render()
    $('lids').style.setProperty('--shut', 1 - open)
    if (state === 'office' && office.t > 16) credits()
    return
  }
  adapt(ms)
  meter(dt)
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
  // Blacking out: your eyes close, somebody says something, and you are at a Start again.
  if (state === 'faint') {
    $('lids').style.setProperty('--shut', Math.min(1, (timer / 1.4) ** 2 + (timer < 0.7 ? Math.max(0, Math.sin(timer * 9)) * 0.4 : 0)))
    if (timer > 4) { enter(sim.loop, true); show('lids'); opening = 1 }
  }
  if (opening > 0 && state !== 'faint') { opening = Math.max(0, opening - dt * 0.8); $('lids').style.setProperty('--shut', opening); if (!opening) show('lids', false) }
  plunge = Math.max(0, plunge - dt); fade *= 1 - Math.min(1, plunge)
  if (sim.dark.on && state !== 'leave') fade *= opts.calm ? 0.25 : 0.035
  // Your pulse: silent at first, then slow, then not slow.
  const dread = sim.cfg.nerve ? Math.max(0, Math.min(1, (0.75 - sim.nerve) / 0.75)) : 0
  pulse = Math.max(0, pulse - dt * 3)
  if (state === 'play' && dread > 0.12 && (beat -= dt) < 0) { beat = 1.15 - dread * 0.6; pulse = 1; sound.play('beat', { gain: 0.25 + dread * 0.6 }) }
  const near = state === 'play' ? sim.near : null
  if ($('use').hidden === !!near) show('use', !!near)
  if (near) { const label = touch ? near.verb : `${near.verb}  (E)`; if ($('use').textContent !== label) $('use').textContent = label }
  const p = sim.player
  sound.listen(p, sim.viewYaw)
  view.sync(['pause', 'error'].includes(state) ? 0 : dt)
  // Now and then the picture tears, for one or two frames.
  if ((tearIn -= dt) < -0.12) tearIn = 0.4 + Math.random() ** 2 * 11
  const tear = sim.cfg.glitch && tearIn < 0 ? sim.cfg.glitch * 2 : 0
  const close = sim.cfg.presence?.mode === 'hunt' && sim.follower.on ? Math.max(0, 1 - sim.follower.gap / 2.2) * 0.7 : 0
  view.render({ glitch: Math.min(1, flash + tear + close), fade: Math.max(0, fade), white: Math.min(1, white + (state === 'play' ? Math.max(0, sim.still / STILL - 0.2) ** 2 : 0)), crt: opts.crt ? 1 : 0, bright: opts.bright / 100, dread, pulse })
  if (sim.cfg.cursor && state === 'play' && (glass.wait -= dt) < 0) {
    glass.wait = 0.05 + Math.random() * 0.22
    glass.x = stage.clientWidth * (0.8 + Math.sin(timer * 0.21) * 0.15); glass.y = stage.clientHeight * (0.12 + Math.sin(timer * 0.33) * 0.08)
    $('hourglass').style.transform = `translate(${glass.x}px, ${glass.y}px)`
  }
}
requestAnimationFrame(frame)

if (import.meta.env.DEV) window.maze = { wake, sim, view, sound, begin, enter, snap, step, Pilot, get state() { return state }, get office() { return office } }
