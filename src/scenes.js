// Staged oddities, shown in little rooms cut into the walls.
// A scene is a prop, an arrangement and a behaviour. Each level owns its own
// combinations, so nothing from level 10 can turn up in level 2. Every scene
// also gets its own seeded colour, crookedness, depth and writing.
const X = {
  1: { props: 'chair desk monitor phone plant cooler cabinet lamp bin boxes', how: 'one pair wallFacing tiny toppled', does: 'still sway', count: 2,
    words: ['BACK AT 1', 'WET PAINT', 'ROOM 14', 'OUT OF ORDER', 'PULL', 'THIS WAY'] },
  2: { props: 'chair monitor phone plant fan clock lamp printer coat', how: 'one pair row wallFacing', does: 'turns vanish lit', count: 3,
    words: ['HELLO?', 'BACK AT 2:14', 'IS THIS YOURS', 'ROOM 14', 'ROOM 14 AGAIN', 'SMILE'] },
  3: { props: 'chair door ladder cabinet clock lamp monitor coat tower window cooler plant', how: 'row stack tall', does: 'sway stretch sink', count: 4,
    words: ['FURTHER', 'NOT THIS ONE', 'YOU PASSED IT', 'KEEP LEFT', 'ALMOST', 'ROOM 14 1/2'] },
  4: { props: 'phone monitor printer keyboard fan clock chair speaker tower', how: 'one pair stack halfSunk', does: 'breathes shivers approach', count: 4,
    words: ['LISTEN', 'PICK UP', 'WHO IS TYPING', 'SHH', 'IT CAN HEAR', 'HOLD PLEASE'] },
  5: { props: 'monitor door window chair figure tv cabinet coat bed', how: 'toppled tall ceiling halfSunk', does: 'vanish copies turns', count: 5,
    words: ['FILE NOT FOUND', 'WHO MOVED IT', 'IT WAS HERE', 'MISSING', 'NO SIGNAL', 'YOU ARE NOT HERE'] },
  6: { props: 'desk chair bed door head mug figure tv ladder mushroom flower', how: 'ceiling floating giant ring', does: 'spin breathes still', count: 6,
    words: ['DOWN IS UP', 'HOLD ON', 'WHICH WAY', "DON'T FALL", 'LOOK DOWN', 'FLOOR 0'] },
  7: { props: 'figure head eye coat chair tv phone door hand mushroom mouth', how: 'row ring wallFacing giant', does: 'approach mimic copies', count: 6,
    words: ['BEHIND YOU', 'IT MOVED', 'COUNT THEM', 'THEY KNOW', 'STILL AT WORK', "DON'T BLINK"] },
  8: { props: 'figure head hand eye coat door bed coffin tv mouth flower', how: 'swarm tall ceiling toppled', does: 'approach shivers mimic', count: 6,
    words: ['RUN', 'NO EXIT', 'IT IS TIRED TOO', 'FASTER', 'TOO NARROW', 'NOT YET'] },
  9: { props: 'head eye hand tv monitor clock phone figure coffin mug mushroom flower mouth', how: 'swarm floating giant tunnel', does: 'orbit lit stretch', count: 8,
    words: ['WAKE UP', '2:14', 'Q3 Q3 Q3 Q3', 'YOU ARE ASLEEP', 'ANSWER', 'WHO IS WATCHING'] },
}

const CATALOG = {}
export function catalog(loop) {
  if (!X[loop]) return []
  return (CATALOG[loop] ??= X[loop].props.split(' ').flatMap((prop) => X[loop].how.split(' ').flatMap((how) => X[loop].does.split(' ').map((does) => ({ id: `${prop}-${how}-${does}`, prop, how, does })))))
}

// Deal a few scenes, no prop or behaviour twice if it can be helped, unseen ones first.
export function deal(loop, random, seen = new Set()) {
  const all = catalog(loop)
  if (!all.length) return []
  const fresh = all.filter((s) => !seen.has(s.id)), out = []
  const draw = (list) => list[Math.floor(random() * list.length)]
  while (out.length < X[loop].count) {
    const left = (list) => list.filter((s) => !out.some((o) => o.id === s.id))
    const varied = (list) => left(list).filter((s) => !out.some((o) => o.prop === s.prop || (o.how === s.how && o.does === s.does)))
    const base = draw(varied(fresh)) || draw(varied(all)) || draw(left(all))
    out.push({ ...base, words: random() < 0.4 ? draw(X[loop].words) : null, seed: Math.floor(random() * 1e9), depth: 1 + Math.floor(random() * (loop > 2 ? 3 : 2)) })
  }
  return out
}

// ---------- Props: boxes of [w, h, d, x, y, z, colour]; y is the bottom; front faces +z ----------
const beige = 0xcfc6ad, dark = 0x3a3a40, wood = 0x8a6238, skin = 0xc09a80
export const PROPS = {
  chair: [[0.28, 0.05, 0.28, 0, 0.24, 0, 0x34507a], [0.28, 0.3, 0.05, 0, 0.32, -0.13, 0x34507a], [0.05, 0.2, 0.05, 0, 0.05, 0, dark], [0.3, 0.04, 0.05, 0, 0.02, 0, dark], [0.05, 0.04, 0.3, 0, 0.02, 0, dark]],
  desk: [[0.62, 0.04, 0.32, 0, 0.32, 0, wood], [0.04, 0.32, 0.3, -0.28, 0, 0, 0x6b4a2a], [0.18, 0.32, 0.3, 0.2, 0, 0, 0x6b4a2a], [0.05, 0.015, 0.02, 0.2, 0.24, 0.155, 0xd8d0b0], [0.05, 0.015, 0.02, 0.2, 0.12, 0.155, 0xd8d0b0], [0.12, 0.01, 0.16, -0.08, 0.36, 0.02, 0xf0ece0]],
  monitor: [[0.36, 0.3, 0.06, 0, 0.08, 0.1, beige], [0.28, 0.24, 0.2, 0, 0.1, -0.03, 0x9e967f], [0.28, 0.21, 0.01, 0, 0.13, 0.135, 0x0c2a2a], [0.18, 0.01, 0.004, -0.03, 0.27, 0.143, 0x50ffb0], [0.12, 0.01, 0.004, -0.06, 0.24, 0.143, 0x50ffb0], [0.2, 0.08, 0.16, 0, 0, 0, 0x9e967f]],
  phone: [[0.26, 0.08, 0.24, 0, 0, 0, beige], [0.32, 0.05, 0.08, 0, 0.09, -0.06, 0xe6dfc8], [0.07, 0.04, 0.09, -0.13, 0.065, -0.06, 0xe6dfc8], [0.07, 0.04, 0.09, 0.13, 0.065, -0.06, 0xe6dfc8], [0.12, 0.012, 0.1, 0, 0.08, 0.06, dark], [0.02, 0.014, 0.02, 0.1, 0.08, 0.08, 0xff2020]],
  plant: [[0.16, 0.14, 0.16, 0, 0, 0, 0xa0552c], [0.03, 0.24, 0.03, 0, 0.14, 0, 0x4a6b2a], [0.3, 0.05, 0.08, 0, 0.36, 0, 0x3f8a3a], [0.08, 0.05, 0.3, 0, 0.3, 0, 0x2f7030], [0.18, 0.12, 0.18, 0, 0.4, 0, 0x4aa044]],
  cooler: [[0.24, 0.44, 0.24, 0, 0, 0, 0xe2e2dc], [0.19, 0.24, 0.19, 0, 0.46, 0, 0x7ab8e0], [0.12, 0.08, 0.02, 0, 0.3, 0.12, dark], [0.03, 0.03, 0.03, -0.03, 0.34, 0.14, 0x3060d0], [0.03, 0.03, 0.03, 0.03, 0.34, 0.14, 0xd03030]],
  cabinet: [[0.3, 0.66, 0.32, 0, 0, 0, 0x8c9296], [0.26, 0.19, 0.01, 0, 0.02, 0.165, 0xa4aaae], [0.26, 0.19, 0.01, 0, 0.23, 0.165, 0xa4aaae], [0.26, 0.19, 0.06, 0, 0.44, 0.19, 0xa4aaae], [0.08, 0.02, 0.02, 0, 0.53, 0.23, dark], [0.08, 0.02, 0.02, 0, 0.32, 0.18, dark], [0.08, 0.02, 0.02, 0, 0.11, 0.18, dark]],
  lamp: [[0.2, 0.03, 0.2, 0, 0, 0, dark], [0.03, 0.5, 0.03, 0, 0.03, 0, 0x8a8a80], [0.24, 0.16, 0.24, 0, 0.52, 0, 0xffe9a0], [0.16, 0.03, 0.16, 0, 0.68, 0, 0xffe9a0]],
  bin: [[0.22, 0.26, 0.22, 0, 0, 0, 0x5c6468], [0.18, 0.02, 0.18, 0, 0.26, 0, 0x202224], [0.08, 0.08, 0.08, 0.03, 0.27, 0, 0xf0ece0], [0.07, 0.07, 0.07, 0.18, 0, 0.12, 0xf0ece0]],
  boxes: [[0.34, 0.24, 0.3, -0.06, 0, 0, 0xb48a54], [0.04, 0.245, 0.305, -0.06, 0, 0, 0xd8c08a], [0.24, 0.2, 0.24, 0.02, 0.24, 0, 0xa87c48], [0.12, 0.1, 0.01, -0.12, 0.08, 0.153, 0xf0ece0]],
  fan: [[0.18, 0.03, 0.18, 0, 0, 0, dark], [0.04, 0.24, 0.04, 0, 0.03, -0.03, dark], [0.32, 0.05, 0.03, 0, 0.36, 0.02, 0xa8b4bc], [0.05, 0.32, 0.03, 0, 0.225, 0.02, 0xa8b4bc], [0.1, 0.1, 0.1, 0, 0.335, 0, 0x5080a0]],
  clock: [[0.36, 0.36, 0.05, 0, 0.1, 0, dark], [0.31, 0.31, 0.01, 0, 0.125, 0.03, 0xf4f0e4], [0.09, 0.015, 0.006, 0.04, 0.275, 0.04, 0x101010], [0.015, 0.11, 0.006, -0.02, 0.28, 0.04, 0x101010], [0.03, 0.03, 0.01, 0, 0.268, 0.04, 0xd02020]],
  printer: [[0.4, 0.18, 0.3, 0, 0, 0, beige], [0.3, 0.1, 0.12, 0, 0.18, -0.08, 0x9e967f], [0.24, 0.16, 0.01, 0, 0.26, -0.08, 0xf6f4ec], [0.24, 0.01, 0.16, 0, 0.05, 0.2, 0xf6f4ec], [0.03, 0.012, 0.03, 0.15, 0.18, 0.1, 0x30d040]],
  coat: [[0.24, 0.03, 0.24, 0, 0, 0, 0x4a3420], [0.03, 0.8, 0.03, 0, 0.03, 0, 0x4a3420], [0.26, 0.44, 0.14, 0, 0.26, 0.02, 0x2a2c34], [0.07, 0.36, 0.09, -0.17, 0.3, 0.02, 0x23252c], [0.07, 0.36, 0.09, 0.17, 0.3, 0.02, 0x23252c], [0.24, 0.02, 0.22, 0, 0.8, 0, 0x1c1814], [0.14, 0.09, 0.14, 0, 0.82, 0, 0x1c1814]],
  door: [[0.44, 0.84, 0.04, 0, 0, 0, 0x5d5a54], [0.38, 0.79, 0.05, 0, 0, 0, 0x8f7a58], [0.28, 0.28, 0.055, 0, 0.44, 0, 0x7d6a4a], [0.28, 0.24, 0.055, 0, 0.1, 0, 0x7d6a4a], [0.03, 0.04, 0.09, 0.14, 0.37, 0, 0xd8c25a]],
  ladder: [[0.03, 0.86, 0.03, -0.13, 0, 0, 0xc0a040], [0.03, 0.86, 0.03, 0.13, 0, 0, 0xc0a040], ...[0.1, 0.24, 0.38, 0.52, 0.66, 0.8].map((y) => [0.26, 0.025, 0.03, 0, y, 0, 0xd8bc58])],
  tower: [[0.17, 0.42, 0.38, 0, 0, 0, beige], [0.12, 0.04, 0.01, 0, 0.33, 0.195, 0x9e967f], [0.1, 0.02, 0.01, 0, 0.27, 0.195, dark], [0.02, 0.015, 0.012, 0.04, 0.16, 0.195, 0x30ff60]],
  window: [[0.5, 0.42, 0.04, 0, 0.3, 0, 0xc8c2b0], [0.2, 0.34, 0.05, -0.115, 0.34, 0, 0x101a3c], [0.2, 0.34, 0.05, 0.115, 0.34, 0, 0x101a3c], [0.03, 0.03, 0.055, -0.06, 0.44, 0, 0xf0d870], [0.03, 0.03, 0.055, 0.15, 0.4, 0, 0xf0d870]],
  keyboard: [[0.46, 0.03, 0.18, 0, 0, 0, beige], ...[-0.055, -0.02, 0.015, 0.05].map((z) => [0.42, 0.018, 0.025, 0, 0.03, z, 0xf0ead6])],
  speaker: [[0.2, 0.4, 0.2, 0, 0, 0, 0x4a4640], [0.14, 0.14, 0.01, 0, 0.05, 0.103, 0x16140f], [0.08, 0.08, 0.01, 0, 0.26, 0.103, 0x16140f], [0.04, 0.04, 0.02, 0, 0.1, 0.105, 0x6a655c]],
  figure: [[0.1, 0.42, 0.1, -0.06, 0, 0, 0x050505], [0.1, 0.42, 0.1, 0.06, 0, 0, 0x050505], [0.24, 0.32, 0.12, 0, 0.42, 0, 0x070707], [0.06, 0.42, 0.08, -0.16, 0.3, 0, 0x050505], [0.06, 0.42, 0.08, 0.16, 0.3, 0, 0x050505], [0.13, 0.16, 0.13, 0, 0.76, 0, 0x050505]],
  tv: [[0.44, 0.36, 0.28, 0, 0.08, 0, 0x4a3420], [0.29, 0.26, 0.01, -0.05, 0.13, 0.145, 0xc4d4dc], [0.29, 0.03, 0.004, -0.05, 0.2, 0.152, 0x5a6a74], [0.29, 0.02, 0.004, -0.05, 0.3, 0.152, 0xffffff], [0.04, 0.04, 0.02, 0.16, 0.34, 0.15, 0xc0b080], [0.02, 0.3, 0.02, -0.06, 0.44, 0, 0xa0a0a0], [0.04, 0.08, 0.04, -0.16, 0, 0, dark], [0.04, 0.08, 0.04, 0.16, 0, 0, dark]],
  bed: [[0.4, 0.12, 0.72, 0, 0.06, 0, 0xe4e0d4], [0.42, 0.06, 0.46, 0, 0.17, 0.12, 0x7a8ea8], [0.28, 0.06, 0.14, 0, 0.18, -0.24, 0xffffff], [0.44, 0.38, 0.03, 0, 0, -0.37, 0x8a8a8a], [0.44, 0.22, 0.03, 0, 0, 0.37, 0x8a8a8a]],
  head: [[0.26, 0.32, 0.26, 0, 0.1, 0, skin], [0.28, 0.1, 0.28, 0, 0.36, -0.01, 0x2a1e16], [0.12, 0.1, 0.12, 0, 0, 0, 0xa88068], [0.06, 0.04, 0.01, -0.06, 0.27, 0.133, 0x101010], [0.06, 0.04, 0.01, 0.06, 0.27, 0.133, 0x101010], [0.04, 0.07, 0.04, 0, 0.2, 0.14, 0xb08a70], [0.12, 0.02, 0.01, 0, 0.15, 0.133, 0x5a2a20]],
  eye: [[0.34, 0.34, 0.3, 0, 0.1, 0, 0xf2eee2], [0.17, 0.17, 0.02, 0, 0.185, 0.155, 0x109090], [0.08, 0.08, 0.02, 0, 0.23, 0.165, 0x000000], [0.03, 0.03, 0.02, -0.04, 0.29, 0.172, 0xffffff], [0.02, 0.1, 0.02, 0.13, 0.22, 0.145, 0xd04040]],
  hand: [[0.24, 0.2, 0.09, 0, 0.16, 0, skin], [0.15, 0.18, 0.08, 0, 0, 0, 0xb08a70], ...[[-0.095, 0.2], [-0.032, 0.25], [0.032, 0.24], [0.095, 0.17]].map(([x, h]) => [0.05, h, 0.06, x, 0.36, 0, skin]), [0.14, 0.05, 0.06, 0.17, 0.22, 0, skin]],
  coffin: [[0.38, 0.8, 0.16, 0, 0, 0, 0x4a2e18], [0.3, 0.7, 0.01, 0, 0.05, 0.085, 0x5e3c20], [0.04, 0.24, 0.02, 0, 0.42, 0.095, 0xc8a840], [0.14, 0.04, 0.02, 0, 0.56, 0.095, 0xc8a840]],
  mushroom: [[0.12, 0.34, 0.12, 0, 0, 0, 0xf0e4d0], [0.44, 0.14, 0.44, 0, 0.32, 0, 0xe03080], [0.3, 0.1, 0.3, 0, 0.46, 0, 0xf050a0], [0.09, 0.03, 0.09, 0.1, 0.56, 0.06, 0xfff8e0], [0.1, 0.07, 0.02, -0.1, 0.36, 0.215, 0xfff8e0], [0.08, 0.06, 0.02, 0.12, 0.37, 0.215, 0xfff8e0]],
  flower: [[0.04, 0.46, 0.04, 0, 0, 0, 0x30a040], [0.16, 0.03, 0.07, 0.09, 0.18, 0, 0x40c050], [0.16, 0.16, 0.06, 0, 0.5, 0, 0xffe030], ...[[-0.17, 0.5], [0.17, 0.5], [0, 0.67], [0, 0.33]].map(([x, y]) => [0.17, 0.16, 0.04, x, y, 0, 0xc040ff]), [0.03, 0.04, 0.01, -0.035, 0.58, 0.035, 0x000000], [0.03, 0.04, 0.01, 0.035, 0.58, 0.035, 0x000000]],
  mouth: [[0.5, 0.09, 0.1, 0, 0.38, 0, 0xc02040], [0.5, 0.1, 0.1, 0, 0.1, 0, 0xc02040], [0.07, 0.3, 0.1, -0.24, 0.14, 0, 0xb01c38], [0.07, 0.3, 0.1, 0.24, 0.14, 0, 0xb01c38], [0.42, 0.2, 0.02, 0, 0.19, -0.03, 0x180006], ...[-0.15, -0.05, 0.05, 0.15].flatMap((x) => [[0.08, 0.07, 0.04, x, 0.32, 0.02, 0xfff8e8], [0.08, 0.05, 0.04, x, 0.19, 0.02, 0xf4ecd8]]), [0.2, 0.05, 0.12, 0, 0.18, 0.04, 0xe85878]],
  mug: [[0.2, 0.22, 0.2, 0, 0, 0, 0xe8e4da], [0.16, 0.01, 0.16, 0, 0.217, 0, 0x2a160a], [0.08, 0.03, 0.04, 0.13, 0.15, 0, 0xe8e4da], [0.08, 0.03, 0.04, 0.13, 0.05, 0, 0xe8e4da], [0.03, 0.13, 0.04, 0.16, 0.05, 0, 0xe8e4da]],
}

// Where each copy of the prop stands. z runs from -back to +0.3 (the opening).
export function arrange(how, depth, random) {
  const back = depth - 0.5, r = (a) => (random() - 0.5) * a
  const at = (x, y, z, o = {}) => ({ x, y, z, ry: 0, rz: 0, rx: 0, s: 1, sy: 1, ...o })
  const deep = -Math.min(back - 0.25, 0.15 + (depth - 1) * 0.6)
  return {
    one: () => [at(r(0.2), 0, deep, { ry: r(0.5) })],
    pair: () => [at(-0.23, 0, deep, { s: 0.8, ry: 0.35 }), at(0.23, 0, deep, { s: 0.8, ry: -0.35 })],
    wallFacing: () => [at(r(0.15), 0, -back + 0.32, { ry: Math.PI + r(0.12) })],
    tiny: () => [at(r(0.4), 0, 0.1, { s: 0.28, ry: r(0.8) })],
    toppled: () => [at(0.22, 0.14, deep, { rz: Math.PI / 2 + r(0.2), ry: r(0.8), s: 0.85 })],
    row: () => Array.from({ length: 2 + depth * 2 }, (_, i, a = 2 + depth * 2) => at(i % 2 ? 0.27 : -0.27, 0, 0.2 - i * ((back + 0.1) / a), { s: 0.6, ry: i % 2 ? -0.5 : 0.5 })),
    stack: () => [0, 1, 2].map((i) => at(r(0.1), i * 0.31, deep, { s: 0.42, ry: r(1.2) })),
    tall: () => [at(0, 0, deep, { sy: 2.4, s: 0.62 })],
    halfSunk: () => [at(-0.4, 0.05, deep, { rz: 0.35 }), at(0.3, -0.24, 0.05, { rz: -0.3, s: 0.9 })],
    ceiling: () => [at(-0.2, 0.99, deep, { rz: Math.PI, s: 0.8 }), at(0.24, 0.99, 0.05, { rz: Math.PI, s: 0.6, ry: 0.6 })],
    floating: () => Array.from({ length: 4 }, (_, i) => at(r(0.6), 0.12 + random() * 0.5, 0.15 - random() * back, { s: 0.42, rx: r(2), ry: r(6), rz: r(2), hang: i })),
    giant: () => [at(0, -0.12, -Math.min(back - 0.1, 0.5), { s: 1.75 })],
    ring: () => Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return at(Math.sin(a) * 0.31, 0, -0.12 + Math.cos(a) * 0.31, { s: 0.42, ry: a + Math.PI }) }),
    swarm: () => Array.from({ length: 6 + depth * 3 }, () => at(r(0.8), random() < 0.5 ? 0 : random() * 0.7, 0.3 - random() * back, { s: 0.3 + random() * 0.2, ry: r(6), rz: r(1) })),
    tunnel: () => Array.from({ length: 4 * (depth + 1) }, (_, i) => { const side = i % 4, z = 0.25 - Math.floor(i / 4) * 0.42; return at([0, 0.46, 0, -0.46][side], [0.02, 0.5, 0.98, 0.5][side], z, { rz: side * Math.PI / 2, s: 0.42 }) }),
  }[how]()
}
export const COPIES = 8
