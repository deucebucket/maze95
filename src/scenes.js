// Staged oddities, shown in little rooms cut into the walls.
// A scene is a prop, an arrangement and a behaviour. Each level owns its own
// combinations, so nothing from level 10 can turn up in level 2. Every scene
// also gets its own seeded colour, crookedness, depth and writing.
export { PROPS } from './props.js'
const X = {
  1: { props: 'chair desk monitor phone cabinet tower keyboard folder recycle cdrom floppy boombox bigbox printer mouse cards modem vhs speaker pager clock tv lavalamp mug hourglass', how: 'one pair row stack', does: 'still', count: 1,
    words: ['BACK AT 1', 'PLEASE WAIT', 'ROOM 14', 'INSERT DISK 2', 'READ ME', 'THIS WAY'] },
  2: { props: 'chair monitor phone clock printer lavalamp mouse cards modem', how: 'one pair row wallFacing', does: 'turns vanish lit', count: 2,
    words: ['HELLO?', 'BACK AT 2:14', 'ARE YOU SURE?', 'ROOM 14', 'ROOM 14 AGAIN', 'SMILE'] },
  3: { props: 'chair tower monitor cabinet dialog clock folder floppy hourglass vhs cards printer', how: 'row stack tall', does: 'sway stretch sink', count: 4,
    words: ['FURTHER', 'ABORT RETRY FAIL', 'YOU PASSED IT', 'KEEP LEFT', 'ALMOST', 'ROOM 14 1/2'] },
  4: { props: 'phone monitor printer keyboard modem speaker tower boombox pager', how: 'one pair stack halfSunk', does: 'breathes shivers approach', count: 4,
    words: ['LISTEN', 'PICK UP', 'WHO IS TYPING', 'SHH', 'IT CAN HEAR', 'NOT RESPONDING'] },
  5: { props: 'monitor dialog recycle chair figure tv cursor mine hourglass', how: 'toppled tall ceiling halfSunk', does: 'vanish copies turns', count: 5,
    words: ['FILE NOT FOUND', 'WHO MOVED IT', 'IT WAS HERE', 'MISSING', 'NO SIGNAL', 'YOU ARE NOT HERE'] },
  6: { props: 'desk chair dialog head mug figure tv cdrom clip lavalamp cursor', how: 'ceiling floating giant ring', does: 'spin breathes still', count: 6,
    words: ['DOWN IS UP', 'HOLD ON', 'WHICH WAY', '(FLOPPY) A:', 'LOOK DOWN', 'FLOOR 0'] },
  7: { props: 'figure head eye chair tv phone dialog hand clip mouth cursor', how: 'row ring wallFacing giant', does: 'approach mimic copies', count: 6,
    words: ['BEHIND YOU', 'IT MOVED', 'COUNT THEM', 'THEY KNOW', 'STILL AT WORK', "DON'T BLINK"] },
  8: { props: 'figure head hand eye dialog mine recycle tv mouth clip', how: 'swarm tall ceiling toppled', does: 'approach shivers mimic', count: 6,
    words: ['RUN', 'NO EXIT', 'IT IS TIRED TOO', 'FASTER', 'OUT OF MEMORY', 'NOT YET'] },
  9: { props: 'head eye hand tv monitor clock phone figure cursor mug mine clip mouth', how: 'swarm floating giant tunnel', does: 'orbit lit stretch', count: 8,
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
