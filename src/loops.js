import { N, E, S, W } from './maze.js'

// Everything that makes one loop different from the next.
// controls: 'rigid' = 90-degree screensaver glide, 'sway' = adds a slight look, 'free' = free look.
// odd: things to notice. tex swaps a wall face; near = noticed by proximity (sounds).
// need: how many must be noticed before the exit wakes up.
const base = { controls: 'rigid', speed: 1.25, light: 1, fog: 0, inset: 0, breathe: 0, sway: 0, exit: [9, 9], need: 0, odd: [], rats: [], logo: 'logo' }

export const LOOPS = [
  { // 0: Nostalgia
    rats: [{ kind: 'scurry', from: [4, 5], to: [4, 7] }],
  },
  { // 1: Mundane
    need: 2, logo: 'logoWide',
    odd: [
      { id: 'logo', at: [4, 8], dir: S },
      { id: 'wood', at: [6, 0], dir: N, tex: 'wood' },
      { id: 'sign', at: [0, 0], dir: W, sign: 'Stay' },
    ],
    rats: [{ kind: 'scurry', from: [9, 5], to: [9, 8] }],
  },
  { // 2: Subtle shift
    controls: 'sway', sway: 0.25, need: 2,
    odd: [
      { id: 'face', at: [2, 5], dir: E, tex: 'face' },
      { id: 'stare', at: [6, 1] },
      { id: 'tick', at: [0, 7], near: 1.6, sound: 'tick' },
    ],
    rats: [{ kind: 'stare', from: [6, 1] }],
  },
  { // 3: Uncanny
    controls: 'sway', sway: 0.45, need: 2, node: 'eye', ceiling: 'stained', stretch: { 1: 2, 8: 5 }, speed: 1.4,
    odd: [
      { id: 'door', at: [0, 2], dir: W, tex: 'door' },
      { id: 'window', at: [9, 0], dir: E, tex: 'window' },
      { id: 'exitSign', at: [4, 8], dir: S, tex: 'cubicle' },
    ],
    rats: [{ kind: 'scurry', from: [6, 8], to: [6, 6] }],
  },
  { // 4: Auditory
    controls: 'sway', sway: 0.6, breathe: 0.022, need: 2, light: 0.92, ceiling: 'stained', exit: [0, 7],
    odd: [
      { id: 'keyboard', at: [0, 5], near: 1.5, sound: 'keyboard' },
      { id: 'mail', at: [6, 0], near: 1.5, sound: 'mail' },
      { id: 'phone', at: [9, 9], near: 1.5, sound: 'phone' },
    ],
    rats: [{ kind: 'scurry', prints: true, from: [4, 3], to: [4, 8] }],
  },
  { // 5: Structural decay
    controls: 'free', sway: 0.7, breathe: 0.012, need: 3, light: 0.7, fog: 7, exit: [9, 0], ceiling: 'stained', corrupt: true, shade: true, glitch: 0.12, logo: null,
    odd: [
      { id: 'e404', at: [6, 3], dir: E, tex: 'e404' },
      { id: 'static', at: [0, 2], dir: W, tex: 'static' },
      { id: 'clouds', at: [4, 8], dir: S, tex: 'clouds' },
      { id: 'shade', at: null },
    ],
    rats: [{ kind: 'scurry', from: [9, 5], to: [9, 8] }],
  },
  { // 6: Gravity break
    controls: 'free', sway: 0.8, need: 2, light: 0.74, fog: 7, flip: true, wall: 'rust', ceiling: 'stained', exit: [0, 7], glitch: 0.08,
    odd: [
      { id: 'mirror', at: [8, 2], dir: W, tex: 'mirror' },
      { id: 'giant', at: [6, 8] },
      { id: 'rustText', at: [9, 9], dir: S, tex: 'desk' },
    ],
    rats: [{ kind: 'giant', from: [6, 8] }],
  },
  { // 7: Paranoia
    controls: 'free', sway: 0.9, need: 3, light: 0.62, fog: 6, wall: 'rust', ceiling: 'stained', creep: true, cursor: true, glitch: 0.15,
    odd: [
      { id: 'wake', at: [4, 8], dir: S, tex: 'gWake' },
      { id: 'work', at: [9, 0], dir: E, tex: 'gWork' },
      { id: 'turn', at: [0, 2], dir: W, tex: 'gTurn' },
      { id: 'cluster', at: [0, 7] },
    ],
    rats: [{ kind: 'cluster', from: [0, 7] }], logo: null,
  },
  { // 8: Claustrophobia
    controls: 'free', sway: 1, speed: 1.05, light: 0.55, fog: 5, inset: 0.13, wall: 'rust', ceiling: 'stained', runner: true, stalker: true, breathe: 0.015, glitch: 0.2, logo: null,
  },
  { // 9: System crash
    controls: 'free', sway: 1, speed: 1.3, need: 2, light: 1, wire: true, pipes: true, glitch: 0.35, logo: null,
    odd: [
      { id: 'phone', at: [0, 5], dir: S, tex: 'phone', sound: 'phone' },
      { id: 'clock', at: [6, 0], dir: N, tex: 'clock', sound: 'alarm' },
      { id: 'note', at: [4, 8], dir: S, tex: 'note' },
    ],
  },
].map((l) => ({ ...base, ...l }))
