// Everything that makes one loop different from the next.
// maze: how the level is generated (see Maze). Every play gets new layouts, and
//   sim.js finds places for the shape, the changes, the rats and the sign.
// controls: 'rigid' = 90-degree screensaver glide, 'sway' = adds a slight look, 'free' = free look.
// odd: things to notice. tex swaps a wall face; near = noticed by proximity (sounds).
// need: how many must be noticed before the exit wakes up.
// shift: seconds between the maze rearranging itself out of sight.
// tilt, zoom: how far the view leans and stretches. tint: wall colour.
const base = { controls: 'rigid', speed: 1.25, light: 1, fog: 0, inset: 0, breathe: 0, sway: 0, need: 0, odd: [], rats: [], logo: 'logo', shift: 0, tilt: 0, zoom: 0, tint: 0xffffff }

export const LOOPS = [
  { // 0: Nostalgia. Small and tidy.
    maze: { n: 4, straight: 0.6, braid: 0.3 },
    rats: [{ kind: 'scurry' }],
  },
  { // 1: Mundane
    maze: { n: 5, straight: 0.6, braid: 0.4 },
    need: 2, logo: 'logoWide',
    odd: [{ id: 'logo', logo: true }, { id: 'wood', tex: 'wood' }, { id: 'sign', sign: 'Stay' }],
    rats: [{ kind: 'scurry' }],
  },
  { // 2: Subtle shift
    maze: { n: 5, straight: 0.4, braid: 0.4 },
    controls: 'sway', sway: 0.25, need: 2,
    odd: [{ id: 'face', tex: 'face' }, { id: 'stare', rat: 'stare' }, { id: 'tick', near: 1.6, sound: 'tick' }],
  },
  { // 3: Uncanny. The halls are far too long.
    maze: { n: 4, gap: 4, straight: 0.7, braid: 0.4 },
    controls: 'sway', sway: 0.45, need: 2, node: 'eye', ceiling: 'stained', speed: 1.55, zoom: 3,
    odd: [{ id: 'door', tex: 'door' }, { id: 'window', tex: 'window' }, { id: 'cubicle', tex: 'cubicle' }],
    rats: [{ kind: 'scurry' }],
  },
  { // 4: Auditory. The walls breathe.
    maze: { n: 6, straight: 0.3, braid: 0.5 },
    controls: 'sway', sway: 0.6, breathe: 0.022, need: 2, light: 0.92, ceiling: 'stained', tilt: 0.03, zoom: 3,
    odd: [{ id: 'keyboard', near: 1.5, sound: 'keyboard' }, { id: 'mail', near: 1.5, sound: 'mail' }, { id: 'phone', near: 1.5, sound: 'phone' }],
    rats: [{ kind: 'scurry', prints: true }],
  },
  { // 5: Structural decay. The maze starts to change behind your back.
    maze: { n: 6, straight: 0.4, braid: 0.5, rooms: 1 },
    controls: 'free', sway: 0.7, breathe: 0.016, need: 3, light: 0.7, fog: 8, ceiling: 'stained', corrupt: true, shade: true, glitch: 0.12, logo: null, shift: 14, tilt: 0.05, zoom: 4,
    odd: [{ id: 'e404', tex: 'e404' }, { id: 'static', tex: 'static' }, { id: 'clouds', tex: 'clouds' }, { id: 'shade' }],
    rats: [{ kind: 'scurry' }],
  },
  { // 6: Gravity break. Upside down.
    maze: { n: 6, straight: 0.3, braid: 0.5, rooms: 2 },
    controls: 'free', sway: 0.8, breathe: 0.022, need: 2, light: 0.74, fog: 7, flip: true, wall: 'rust', ceiling: 'stained', glitch: 0.1, shift: 12, tilt: 0.1, zoom: 6, tint: 0xe8f0d8,
    odd: [{ id: 'mirror', tex: 'mirror' }, { id: 'giant', rat: 'giant' }, { id: 'note', tex: 'desk' }],
  },
  { // 7: Paranoia. It rearranges constantly.
    maze: { n: 6, straight: 0.2, braid: 0.6, rooms: 1 },
    controls: 'free', sway: 0.9, breathe: 0.03, need: 3, light: 0.66, fog: 6, wall: 'rust', ceiling: 'stained', creep: true, cursor: true, glitch: 0.16, logo: null, shift: 7, tilt: 0.16, zoom: 9, tint: 0xd8f0a8,
    odd: [{ id: 'wake', tex: 'gWake' }, { id: 'work', tex: 'gWork' }, { id: 'turn', tex: 'gTurn' }, { id: 'cluster', rat: 'cluster' }],
  },
  { // 8: Claustrophobia. Narrow, no dead ends, and something behind you.
    maze: { n: 7, straight: 0.35, braid: 1 },
    controls: 'free', sway: 1, speed: 1.05, light: 0.6, fog: 5, inset: 0.13, wall: 'rust', ceiling: 'stained', runner: true, stalker: true, breathe: 0.024, glitch: 0.2, logo: null, tilt: 0.22, zoom: 13, tint: 0xff8a78,
  },
  { // 9: System crash. Nothing holds still.
    maze: { n: 7, straight: 0.3, braid: 0.7, rooms: 4 },
    controls: 'free', sway: 1, speed: 1.4, need: 2, wire: true, pipes: true, breathe: 0.07, glitch: 0.35, logo: null, shift: 4, tilt: 0.42, zoom: 18,
    odd: [{ id: 'phone', tex: 'phone', sound: 'phone' }, { id: 'clock', tex: 'clock', sound: 'alarm' }, { id: 'note', tex: 'note' }],
  },
].map((l) => ({ ...base, ...l }))
