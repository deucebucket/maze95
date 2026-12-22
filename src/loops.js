// Everything that makes one loop different from the next.
// maze: how the level is generated (see Maze). Every play gets new layouts, and
//   sim.js finds places for the shape, the changes, the rats and the sign.
// controls: 'rigid' = 90-degree screensaver glide, 'sway' = adds a slight look, 'free' = free look.
// odd: scenery placed about the maze. tex swaps a wall face; near = a sound with a place.
//   None of it is needed: finding the shape is always the way out.
// presence: what follows you. echo = steps only. watch = there until you look.
//   stand = moves only while you are not looking. hunt = catches you. crowd = all of them.
// trip: 0..1, how far gone the picture is at full depth. twist: how hard the halls corkscrew.
// fakes: shapes that are not the way out. eyes: eyes in the walls. start: the button.
// shift: seconds between the maze rearranging itself out of sight.
// tilt, zoom: how far the view leans and stretches. tint: wall colour.
// nerve: seconds before you sink all the way and black out (0 = you cannot). Being grabbed or
//   frightened costs some; reading, drinking and lamps give some back. See sim.js.
// dark: { every, len, show }: the lights fail. show = something is there when they return.
// drips: water coming through the ceiling, and puddles.
// Numbers of things are averages: each play rolls its own. Nothing waits for you to step on it.
// hands: arms in the walls. traps: holes into DEEP. blood: how deep it is.
// lures: things that look like someone from far off. real: 0..1, chance that one is.
// hue: how freely colour drifts. Low where red must stay red.
const base = { hue: 1, nerve: 0, dark: null, hands: 0, drips: 0, traps: 0, blood: 0, lures: 0, real: 0, scenes: true, controls: 'rigid', speed: 1.25, light: 1, fog: 0, inset: 0, breathe: 0, sway: 0, odd: [], rats: [], logo: 'logo', shift: 0, tilt: 0, zoom: 0, tint: 0xffffff, presence: null, trip: 0, twist: 0, fakes: 0, eyes: 0, start: 'Start', logoText: 'OpenGL' }

export const LOOPS = [
  { // 0: Nostalgia. The screen saver, exactly. Clean walls, nothing else.
    maze: { n: 5, straight: 0.6, braid: 0.3 },
    rats: [{ kind: 'scurry' }],
  },
  { // 1: Mundane
    maze: { n: 6, straight: 0.6, braid: 0.4 },
    logo: 'logoWide',
    odd: [{ id: 'logo', logo: true }, { id: 'wood', tex: 'wood' }],
    rats: [{ kind: 'scurry' }],
  },
  { // 2: Subtle shift
    maze: { n: 6, straight: 0.4, braid: 0.4 },
    presence: { mode: 'echo', gap: 3.2 }, lures: 1,
    drips: 1, controls: 'sway', sway: 0.25,
    odd: [{ id: 'face', tex: 'face' }, { id: 'stare', rat: 'stare' }, { id: 'tick', near: 1.6, sound: 'tick' }],
  },
  { // 3: Uncanny. The halls are far too long.
    maze: { n: 5, gap: 4, straight: 0.7, braid: 0.4 },
    trip: 0.1, twist: 0.03, start: 'Start?', logoText: 'OpenEye', presence: { mode: 'watch', gap: 6, min: 4 }, lures: 2, dark: { every: 40, len: 0.35 },
    drips: 3, controls: 'sway', sway: 0.45, node: 'eye', ceiling: 'stained', speed: 1.55, zoom: 3,
    odd: [{ id: 'door', tex: 'door' }, { id: 'window', tex: 'window' }, { id: 'cubicle', tex: 'cubicle' }],
    rats: [{ kind: 'scurry' }],
  },
  { // 4: Auditory. The walls breathe.
    maze: { n: 7, straight: 0.3, braid: 0.5 },
    hue: 0.5, nerve: 420, hands: 1, lures: 2, dark: { every: 36, len: 1.1 },
    trip: 0.2, twist: 0.05, start: 'Listen', logoText: 'OpenUp', presence: { mode: 'watch', gap: 5, min: 2.2 },
    drips: 5, controls: 'sway', sway: 0.6, breathe: 0.022, light: 0.92, ceiling: 'stained', tilt: 0.03, zoom: 3,
    odd: [{ id: 'keyboard', near: 1.5, sound: 'keyboard' }, { id: 'mail', near: 1.5, sound: 'mail' }, { id: 'phone', near: 1.5, sound: 'phone' }],
    rats: [{ kind: 'scurry', prints: true }],
  },
  { // 5: Structural decay. The maze starts to change behind your back.
    maze: { n: 7, straight: 0.4, braid: 0.5, rooms: 1 },
    hue: 0.5, nerve: 330, hands: 3, traps: 1, lures: 2, dark: { every: 32, len: 1.6 },
    trip: 0.32, twist: 0.08, fakes: 1, eyes: 2, start: 'St4rt', presence: { mode: 'watch', gap: 4, min: 1.6 },
    drips: 5, controls: 'free', sway: 0.7, breathe: 0.016, light: 0.7, fog: 8, ceiling: 'stained', corrupt: true, shade: true, glitch: 0.12, logo: null, shift: 14, tilt: 0.05, zoom: 4,
    odd: [{ id: 'e404', tex: 'e404' }, { id: 'static', tex: 'static' }, { id: 'clouds', tex: 'clouds' }],
    rats: [{ kind: 'scurry' }],
  },
  { // 6: Gravity break. Upside down.
    maze: { n: 7, straight: 0.3, braid: 0.5, rooms: 2 },
    hue: 0.45, nerve: 270, hands: 6, traps: 1, lures: 3, real: 1, dark: { every: 22, len: 2.4, show: true },
    trip: 0.45, twist: 0.13, fakes: 2, eyes: 5, start: 'tratS', logoText: 'OpenUp', presence: { mode: 'watch', gap: 3.4, min: 1.3 },
    drips: 6, controls: 'free', sway: 0.8, breathe: 0.022, light: 0.74, fog: 7, flip: true, wall: 'rust', ceiling: 'stained', glitch: 0.1, shift: 12, tilt: 0.1, zoom: 6, tint: 0xe8f0d8,
    odd: [{ id: 'mirror', tex: 'mirror' }, { id: 'giant', rat: 'giant' }, { id: 'note', tex: 'desk' }],
  },
  { // 7: Paranoia. It rearranges constantly.
    maze: { n: 8, straight: 0.2, braid: 0.6, rooms: 1 },
    hue: 0.7, nerve: 240, hands: 8, traps: 2, lures: 2, real: 0.5, dark: { every: 25, len: 2.2, show: true },
    trip: 0.62, twist: 0.18, fakes: 3, eyes: 9, start: 'No', presence: { mode: 'stand', gap: 4, min: 0.85 },
    drips: 7, controls: 'free', sway: 0.9, breathe: 0.03, light: 0.66, fog: 6, wall: 'rust', ceiling: 'stained', creep: true, cursor: true, glitch: 0.16, logo: null, shift: 7, tilt: 0.16, zoom: 9, tint: 0xd8f0a8,
    odd: [{ id: 'wake', tex: 'gWake' }, { id: 'work', tex: 'gWork' }, { id: 'turn', tex: 'gTurn' }, { id: 'cluster', rat: 'cluster' }],
  },
  { // 8: Claustrophobia. Narrow, no dead ends, and something behind you.
    maze: { n: 8, straight: 0.35, braid: 1 },
    hue: 0.12, nerve: 260, hands: 5, blood: 0.11,
    trip: 0.78, twist: 0.22, fakes: 2, eyes: 12, start: 'Run', presence: { mode: 'hunt', gap: 4 },
    drips: 8, controls: 'free', sway: 1, speed: 1.05, light: 0.6, fog: 5, inset: 0.13, wall: 'rust', ceiling: 'stained', runner: true, breathe: 0.024, glitch: 0.2, logo: null, tilt: 0.22, zoom: 13, tint: 0xff8a78,
  },
  { // 9: System crash. Nothing holds still.
    maze: { n: 8, straight: 0.3, braid: 0.7, rooms: 4 },
    nerve: 280, hands: 9, traps: 2, lures: 2, real: 0.5, dark: { every: 28, len: 1.8, show: true },
    trip: 1, twist: 0.34, fakes: 5, eyes: 18, start: 'Wake', presence: { mode: 'crowd', gap: 3, min: 1.2, count: 6 },
    controls: 'free', sway: 1, speed: 1.4, wire: true, pipes: true, breathe: 0.07, glitch: 0.35, logo: null, shift: 4, tilt: 0.42, zoom: 18,
    odd: [{ id: 'phone', tex: 'phone', sound: 'phone' }, { id: 'clock', tex: 'clock', sound: 'alarm' }, { id: 'note', tex: 'note' }],
  },
].map((l) => ({ ...base, ...l }))

// Under the maze there is another one, and it is much older.
export const DEEP = { ...base,
  maze: { n: 4, straight: 0.4, braid: 0.6 },
  controls: 'free', speed: 1.2, sway: 1, light: 0.9, fog: 5, wall: 'deep', ceiling: 'deep', tint: 0xb8ffe0,
  breathe: 0.035, trip: 0.4, twist: 0.3, tilt: 0.14, zoom: 9, glitch: 0.05, deep: true, scenes: false, logo: null,
  drips: 6, hue: 0.3, nerve: 320, hands: 9, eyes: 9, presence: { mode: 'hunt', gap: 6, pace: 0.62, idle: 0.35, look: 'elder' },
  odd: [{ id: 'gaze', tex: 'deepEye' }, { id: 'gaze2', tex: 'deepEye' }],
}
