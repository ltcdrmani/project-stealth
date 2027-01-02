// How hard each mission is. The curve below sets enemy skill; the table adds men, reinforcements, roof guards and grenades.
import { LEVELS } from './levels.js';

// n: extra men along your route, wave: extra men in each counterattack, roof: guards on rooftops, nade: chance that a man throws a grenade when he can.
const MEN = [
  { n: 0, wave: 0, roof: 0, nade: 0, kinds: ['guard'] },
  { n: 2, wave: 1, roof: 0, nade: 0, kinds: ['guard', 'rifle'] },
  { n: 4, wave: 2, roof: 0, nade: 0, kinds: ['rifle', 'smg'] },
  { n: 4, wave: 3, roof: 1, nade: .2, kinds: ['rifle', 'smg'] },
  { n: 5, wave: 3, roof: 0, nade: .22, kinds: ['rifle', 'smg', 'rpg'] },
  { n: 6, wave: 3, roof: 0, nade: .26, kinds: ['elite', 'smg', 'rifle'] },
  { n: 6, wave: 3, roof: 2, nade: .3, kinds: ['elite', 'smg'] },
  { n: 5, wave: 3, roof: 1, nade: .32, kinds: ['smg', 'rifle', 'elite'] },
  { n: 6, wave: 4, roof: 2, nade: .36, kinds: ['smg', 'elite', 'rifle'] },
  { n: 7, wave: 4, roof: 2, nade: .4, kinds: ['smg', 'elite', 'rifle', 'heavy', 'rpg'] },
];
export const GRADES = ['Recruit', 'Easy', 'Medium', 'Tricky', 'Hard', 'Very hard', 'Severe', 'Brutal', 'Extreme', 'Legendary'];
// hp: enemy health, acc: aim, dmg: harm per hit, react and rest: seconds before and between bursts, notice: how fast they spot you, fast: movement, flank: how widely they circle, call: how far a shout carries. guns: how many men may fire at you at the same moment; the others move and wait for an opening.
export const diffFor = i => {
  const l = i + 1, T = LEVELS[i].time;
  return { hp: 1 + i * .045, acc: .2 + i * .019, dmg: 5.5 + i * .35, react: 1.25 - i * .08, rest: 1.35 - i * .05, guns: 2 + Math.floor((i + 1) / 4), notice: 1 + i * .12, view: T === 'night' ? 17 : T === 'storm' ? 26 : 34 + l * 1.3, fast: 1 + i * .025, flank: 1.5 + i * .17, call: 16 + i * 1.2, nade: MEN[i].nade, packs: i < 5 ? 6 : 5 };
};
const seeded = s => () => ((s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), (s ^ s >>> 14) >>> 0) / 4294967296);

// The extra men: spread along the way from the start to the goal, never close to where you begin.
export function squad(G) {
  const T = MEN[G.level], w = G.world, ph = w.phys, rnd = seeded(G.level * 977 + 41), [sx, sz] = G.def.start, end = [...G.def.stages].reverse().find(s => s.x != null) || { x: 0, z: 0 }, out = [], pts = [];
  let a = [sx, sz]; for (const b of [[0, 0], [end.x, end.z]]) { let p = a; for (const q of ph.path(a[0], a[1], b[0], b[1])) { const L = Math.hypot(q.x - p[0], q.z - p[1]), n = Math.ceil(L / 3); for (let k = 1; k <= n; k++) pts.push([p[0] + (q.x - p[0]) * k / n, p[1] + (q.z - p[1]) * k / n]); p = [q.x, q.z]; } a = b; }
  const free = (x, z) => { const c = ph.nearestFree(x, z); return c && [c[0] + .5 - w.hx, c[1] + .5 - w.hz]; }, far = pts.filter(p => Math.hypot(p[0] - sx, p[1] - sz) > 28), pool = far.length ? far : pts;
  for (let k = 0; k < T.n && pool.length; k++) for (let t = 0; t < 12; t++) {
    const p = pool[Math.min(pool.length - 1, Math.floor((k + .2 + rnd() * .6) / T.n * pool.length))], q = free(p[0] + (rnd() - .5) * 26, p[1] + (rnd() - .5) * 14); if (!q || Math.hypot(q[0] - sx, q[1] - sz) < 26 || !w.clearOf(q[0], q[1], .6) || out.some(e => Math.hypot(e[1] - q[0], e[2] - q[1]) < 5)) continue;
    const r = free(q[0] + (rnd() - .5) * 16, q[1] + (rnd() - .5) * 16), kind = T.kinds[k % T.kinds.length]; out.push([kind, q[0], q[1], r && kind !== 'heavy' && kind !== 'rpg' ? { p: r } : {}]); break;
  }
  w.decks.filter(d => !d.pad && Math.hypot(d.x - sx, d.z - sz) > 24).slice(0, T.roof).forEach((d, k) => { const id = 'roof' + k; w.towers[id] = { x: d.x, z: d.z, y: d.y, r: 0 }; const s = Math.sign(sz - d.z) || 1; out.push([G.level > 7 ? 'sniper' : 'rifle', 0, 0, { tw: id, dz: s * (d.d / 2 - 1), dx: -.6, yaw: s > 0 ? Math.PI : 0 }]); });
  return out;
}
// Men added to a counterattack, arriving with the others.
export function wave(G, S) {
  const T = MEN[G.level], from = (S.spawn || []).filter(s => s[3]?.hunt); if (!S.alarm || !from.length) return [];
  return Array.from({ length: T.wave }, (_, k) => { const s = from[k % from.length]; return [T.kinds[k % T.kinds.length], s[1] + (k % 2 ? 3 : -3), s[2] + (k % 3 - 1) * 2, { hunt: 1 }]; });
}
