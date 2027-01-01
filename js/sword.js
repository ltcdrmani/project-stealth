// The Infinity Sword. Close by, a swing cuts whatever is in front of you in two, walls included, and its power is yours for good.
// With nothing in reach, the same click lets the power you hold out of the blade. Mixed into Game.
import * as THREE from 'three';
import { A } from './assets.js';
import { audio } from './audio.js';
import { held, mouse } from './input.js';
import { RIDES } from './vehicles.js';
import { pieces } from './oblivion.js';
import { WEAPONS } from './weapons.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = a => (Math.random() - .5) * 2 * a, fwdOf = y => V(-Math.sin(y), 0, -Math.cos(y)), ease = (r, dt) => 1 - Math.exp(-r * dt);
const later = (G, t, f) => (G.timers ||= []).push({ t, f, l: G.world });
export const SWORD = WEAPONS.findIndex(w => w.id === 'sword');

// Every power: whose it is, what it does, the colour the blade takes. hold: it flows as long as you hold the button. fly: Space lifts you off the ground.
const gift = (name, what, glow, o) => ({ name, what, glow, ...o });
export const GIFTS = {
  oblivion: gift('Oblivion', 'the orbital railgun that swallows the map', [1, .3, .8]), titan: gift('Titan', 'twin cannons', [1, .55, .2]), buggy: gift('Attack buggy', 'quick rockets', [1, .75, .25]), storm: gift('Storm', 'ten rockets at a time', [1, .5, .15]),
  juggernaut: gift('Juggernaut', 'a flamethrower', [1, .35, .08], { hold: true }), thunder: gift('Thunder', 'a beam through everything', [.3, .75, 1]), colossus: gift('Colossus', 'a stream of rockets', [1, .4, .3]), tempest: gift('Tempest', 'chain lightning', [.45, .6, 1]),
  doomsday: gift('Doomsday', 'a giant missile', [1, .2, .1]), helios: gift('Helios', 'a beam from the sky', [1, .85, .35], { hold: true }), hornet: gift('Hornet', 'eight hunting drones', [.9, .9, .2]), vortex: gift('Vortex', 'a black hole', [.55, .25, 1]),
  quake: gift('Quake', 'waves that split the ground', [.9, .55, .25]), glacier: gift('Glacier', 'freezing breath', [.45, .9, 1], { hold: true }), meteor: gift('Meteor', 'burning rocks from the sky', [1, .45, .12]), saucer: gift('Saucer', 'bouncing discs, and you can fly', [.3, 1, .65], { fly: true }),
  tank: gift('Tank', 'a cannon', [.7, .9, .35], { cool: .9 }), heli: gift('Helicopter', 'rockets, and you can fly', [.5, .85, 1], { fly: true, cool: .35 }),
  guard: gift('Guard', 'a stream of bullets', [1, .9, .6], { hold: true }), sniper: gift('Sniper', 'a shot through walls', [.6, 1, .5], { cool: .5 }), heavy: gift('Heavy gunner', 'a machine gun', [1, .7, .35], { hold: true }), rpg: gift('Rocket soldier', 'rockets', [1, .5, .25], { cool: .55 }), elite: gift('Elite', 'a dash that cuts through everyone', [.8, .4, 1], { cool: .45 }), boss: gift('Commander', 'a shockwave all round you', [1, .25, .25], { cool: .8 }),
  stone: gift('Stone', 'the ground breaks where you aim', [.85, .7, .5], { cool: .6 }), wood: gift('Wood', 'a fan of thorns', [.5, 1, .35], { cool: .45 }), steel: gift('Steel', 'a flying blade', [.7, .85, 1], { cool: .6 }), fire: gift('Fire', 'a fireball', [1, .45, .1], { cool: .5 }), spark: gift('Electricity', 'lightning', [.5, .7, 1], { cool: .4 }), wind: gift('Wind', 'a giant leap', [.75, 1, .95], { cool: .8 }),
};
const SOLDIERS = { smg: 'guard', rifle: 'guard', sniper: 'sniper', heavy: 'heavy', rpg: 'rpg', elite: 'elite', boss: 'boss' }, PROPS = { barrel: 'fire', fuel: 'fire', radio: 'spark', truck: 'steel' };
const STUFF = { mud: 'stone', brick: 'stone', concrete: 'stone', rock: 'stone', sack: 'stone', glass: 'stone', wood: 'wood', frond: 'wood', shrub: 'wood', steel: 'steel', paint: 'steel', gun: 'steel', poly: 'steel', cloth: 'wind', flag: 'wind', glow: 'spark' };
const nameOf = m => Object.keys(A.mat).find(k => A.mat[k] === m) || 'steel';

// ---------- cutting a shape in two ----------
// A shape is a flat list of corners, three to a triangle, eleven numbers each: place, normal, texture, colour.
const N = 11, q0 = V(), q1 = V();
function soup(g, M, from = 0, n = -1, out = []) {
  const P = g.attributes.position, O = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, ix = g.index, m = M && new THREE.Matrix3().getNormalMatrix(M); if (n < 0) n = ix ? ix.count : P.count;
  for (let k = from; k < from + n; k++) { const j = ix ? ix.getX(k) : k; q0.fromBufferAttribute(P, j); if (O) q1.fromBufferAttribute(O, j); else q1.set(0, 1, 0); if (M) { q0.applyMatrix4(M); q1.applyMatrix3(m).normalize(); } out.push(q0.x, q0.y, q0.z, q1.x, q1.y, q1.z, U ? U.getX(j) : 0, U ? U.getY(j) : 0, C ? C.getX(j) : 1, C ? C.getY(j) : 1, C ? C.getZ(j) : 1); } return out;
}
// Both sides of the plane ax + by + cz = w: first the side it points to.
function cut(S, a, b, c, w) {
  const up = [], down = [], d = [0, 0, 0]; for (let i = 0; i < S.length; i += 3 * N) {
    for (let k = 0; k < 3; k++) { const o = i + k * N; d[k] = S[o] * a + S[o + 1] * b + S[o + 2] * c - w; if (Math.abs(d[k]) < 1e-5) d[k] = 0; }
    if (d[0] >= 0 && d[1] >= 0 && d[2] >= 0) { for (let k = 0; k < 3 * N; k++) up.push(S[i + k]); continue; } if (d[0] <= 0 && d[1] <= 0 && d[2] <= 0) { for (let k = 0; k < 3 * N; k++) down.push(S[i + k]); continue; }
    for (const s of [1, -1]) { const poly = []; for (let k = 0; k < 3; k++) { const e = (k + 1) % 3, p = d[k] * s, q = d[e] * s, o = i + k * N, r = i + e * N; if (p >= 0) poly.push(S.slice(o, o + N)); if (p * q < 0) { const u = p / (p - q), v = []; for (let j = 0; j < N; j++) v.push(S[o + j] + (S[r + j] - S[o + j]) * u); poly.push(v); } } const to = s > 0 ? up : down; for (let k = 2; k < poly.length; k++) for (const v of [poly[0], poly[k - 1], poly[k]]) for (let j = 0; j < N; j++) to.push(v[j]); }
  } return [up, down];
}
function shape(S, c) {
  const n = S.length / N, p = new Float32Array(n * 3), o = new Float32Array(n * 3), u = new Float32Array(n * 2), k = new Float32Array(n * 3), g = new THREE.BufferGeometry();
  for (let i = 0, j = 0; i < n; i++, j += N) { p[i * 3] = S[j] - c.x; p[i * 3 + 1] = S[j + 1] - c.y; p[i * 3 + 2] = S[j + 2] - c.z; o[i * 3] = S[j + 3]; o[i * 3 + 1] = S[j + 4]; o[i * 3 + 2] = S[j + 5]; u[i * 2] = S[j + 6]; u[i * 2 + 1] = S[j + 7]; k[i * 3] = S[j + 8]; k[i * 3 + 1] = S[j + 9]; k[i * 3 + 2] = S[j + 10]; }
  for (const [name, a, s] of [['position', p, 3], ['normal', o, 3], ['uv', u, 2], ['color', k, 3]]) g.setAttribute(name, new THREE.BufferAttribute(a, s)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
const area = S => { let a = 0; for (let i = 0; i < S.length; i += 3 * N) { const x = S[i + N] - S[i], y = S[i + N + 1] - S[i + 1], z = S[i + N + 2] - S[i + 2], X = S[i + 2 * N] - S[i], Y = S[i + 2 * N + 1] - S[i + 1], Z = S[i + 2 * N + 2] - S[i + 2]; a += Math.hypot(y * Z - z * Y, z * X - x * Z, x * Y - y * X); } return a; };
// Everything you can see of a model, sorted by material.
function shapesOf(root, out = new Map()) { root.updateMatrixWorld(true); const go = o => { if (!o.visible) return; if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.material.transparent && o.geometry.attributes.position) { const S = out.get(o.material) || []; soup(o.geometry, o.matrixWorld, 0, -1, S); out.set(o.material, S); } o.children.forEach(go); }; go(root); return out; }
// The inside of a cut shape shows its far walls from behind. Painted in one colour they look like a solid, red-hot cut.
const core = (glow, hot) => { const m = new THREE.MeshBasicMaterial({ side: THREE.BackSide }); m.userData = { glow, hot, t: 0 }; return m; };
const cool = (m, dt, lit) => { const d = m.userData, k = Math.max(0, 1 - (d.t += dt) / 2.6), e = k * k * (d.hot || 3.2); m.color.setRGB(.05 * lit + d.glow[0] * e, .045 * lit + d.glow[1] * e, .04 * lit + d.glow[2] * e); return k > 0; };
const AX = ['x', 'y', 'z'];

export const sword = {
  // ---------- what the blade can reach ----------
  // near: a man, a vehicle or something that blows up. Otherwise crates and walls. all: list them instead of stopping at the first.
  inReach(all) {
    const P = this.player, ph = this.world.phys, f = fwdOf(P.yaw), L = [], on = (dx, dz, r, c) => { const d = Math.hypot(dx, dz); return d < r && (d < .3 || (dx * f.x + dz * f.z) / d > c); }; let wall = null, far = 2.5;
    const box = (b, r) => b && b.y0 < P.y + 2.1 && b.y1 > P.y + .25 && on(clamp(P.x, b.x0, b.x1) - P.x, clamp(P.z, b.z0, b.z1) - P.z, r, .35);
    for (const e of this.enemies) if (e.alive && !e.gone && Math.abs((e.y || 0) - P.y) < 2.3 && on(e.x - P.x, e.z - P.z, e.isTank ? 5 : 3.5, .25)) L.push({ k: 3, man: e }); for (const t of this.tanks) if (!t.dead && Math.abs((t.y || 0) - P.y) < 3 && box(t.box, 2.9)) L.push({ k: 4, ride: t }); const h = this.chopper; if (h && !h.dead && box(h.box, 2.9)) L.push({ k: 4, heli: h });
    if (!all && L.length) return { near: true, man: L.some(q => q.man) }; const plain = b => !b.mobile && !b.prop && !b.crush && !b.own; let any = false;
    for (const b of ph.boxes) if (!plain(b) && !b.mobile && box(b, 2.6)) { const p = b.prop || b.crush || b.own; if (p.hp > 0) { if (!all) return { near: true }; L.push({ k: 2, prop: p }); } else { any = true; L.push({ k: 1, thing: b, p }); } }
    for (const [a, y] of [[0, 1.1], [.4, 1.1], [-.4, 1.1], [0, .5]]) { const d = fwdOf(P.yaw + a), o = V(P.x, P.y + y, P.z), r = ph.ray(o, d, far, true), b = ph.hit; if (r < far && b && plain(b)) { far = r; wall = { k: 0, wall: b, at: o.addScaledVector(d, r) }; } } if (wall) { any = true; L.push(wall); }
    return all ? L.sort((a, b) => a.k - b.k) : { any };
  },

  // ---------- one click ----------
  wield(T, near, dt) {
    const P = this.player, g = GIFTS[this.gift]; if (!near && g) this.letting = true; if (!near && g?.hold) { if (P.cool <= 0 && !this.doom) { this.rig.point = .3; this.pour(T, dt); } return; } if (P.cool > 0) return; const W = WEAPONS[SWORD]; P.cool = 1 / W.rate; this.rig.slash = 1; this.rig.way = -(this.rig.way || -1); audio.blade(); this.sweep(g?.glow || [.6, .8, 1]);
    if (near && T && (T.o.alive || T.o.hp > 0)) { const d = V(T.p.x - P.x, 0, T.p.z - P.z), L = d.length(); d.normalize(); if (L < 5) { P.yaw = Math.atan2(-d.x, -d.z); if (L > 1.6) { this.ld = d; this.lunge = Math.min(.24, (L - 1.4) / 8); } } }
    later(this, .11, () => { if (P.dead || P.tank || this.state !== 'play') return; if (near) this.sever(this.inReach(true)); else if (g) this.unleash(T); });
  },
  sever(L) {
    const P = this.player, f = fwdOf(P.yaw), F = this.fx, W = WEAPONS[SWORD]; let n = 0; const right = V(-f.z, 0, f.x), tilt = V(0, .8, 0).addScaledVector(f, .42).addScaledVector(right, .42 * (this.rig.way || 1)).normalize();
    for (const q of L) {
      if (q.wall) { const k = this.carve(q.wall, q.at); if (k) { n++; this.gain(k, q.at); } continue; }
      if (q.thing) { const p = q.p, b = q.thing, c = V(p.x, (b.y0 + b.y1) / 2, p.z), S = shapesOf(p.mesh); this.world.phys.remove(b); this.world.root.remove(p.mesh); this.halves(S, c, tilt); this.fx.puff(p.x, c.y, p.z, 5, 1.3, 1, .4); let m = 'steel', a = 0; if (!b.own) for (const [k, s] of S) { const x = area(s); if (x > a) { a = x; m = nameOf(k); } } n++; this.gain(STUFF[m] || 'steel', c); continue; }
      if (q.prop) { const p = q.prop, c = V(p.x, (p.box.y0 + p.box.y1) / 2, p.z), S = shapesOf(p.mesh); this.hitProp(p, 1e5); if (p.big || p.kind === 'radio') { this.world.phys.remove(p.box); this.world.root.remove(p.mesh); } this.halves(S, c, tilt); this.stats.hits++; n++; this.gain(PROPS[p.kind] || 'steel', c); continue; }
      if (q.ride) { const t = q.ride, c = V(t.x, (t.y || 0) + 1.15, t.z), S = shapesOf(t.m.root); this.tanks.splice(this.tanks.indexOf(t), 1); t.dead = true; this.world.phys.remove(t.box); this.scene.remove(t.m.root); this.halves(S, c, tilt); this.lostSpot = t.spot; this.tankT = 30; this.spray(c, 26); F.shake = Math.max(F.shake, .3); n++; this.gain(t.spot.kind || 'tank', c); continue; }
      if (q.heli) { const h = q.heli, c = V(h.x, h.y + 1.3, h.z), S = shapesOf(h.m.root); h.dead = true; h.lz = null; h.back = 30; this.world.phys.remove(h.box); h.m.root.visible = false; this.halves(S, c, tilt); this.spray(c, 26); F.shake = Math.max(F.shake, .3); n++; this.gain('heli', c); continue; }
      const e = q.man; if (!e.alive) continue; const c = V(e.x, (e.y || 0) + 1.2, e.z), kind = e.isTank ? 'tank' : SOLDIERS[e.type] || 'guard'; n++; this.stats.hits++;
      if (e.isTank) { const S = shapesOf(e.m.root); e.hurt(1e5); e.m.root.visible = false; this.world.phys.remove(e.box); this.halves(S, c.setY(1.2), tilt); this.spray(c, 20); } else { e.hurt(e.type === 'boss' ? 700 : W.dmg, true); F.light(c.x, c.y, c.z, 40, 0xbfd8ff); for (let i = 0; i < 16; i++) { const s = (i / 15 - .5) * 1.5; F.fire.emit(c.x + right.x * s, c.y + s * .5, c.z + right.z * s, f.x * 2 + R(1), R(1), f.z * 2 + R(1), .3, .07, .02, 3, 3.6, 5, 1, { drag: 1 }); } } this.ui.hit(!e.alive); this.gain(kind, c);
    }
    if (n) { audio.slice(); F.shake = Math.max(F.shake, .12); }
  },
  spray(p, n) { const F = this.fx, g = GIFTS[this.gift]?.glow || [.8, .9, 1]; for (let i = 0; i < n; i++) F.fire.emit(p.x + R(1), p.y + R(.5), p.z + R(1), R(7), 1 + Math.random() * 6, R(7), .7 + Math.random() * .5, .09, .03, 2 + g[0] * 4, 1.6 + g[1] * 3, 1 + g[2] * 3, 1, { grav: 12, drag: .5 }); F.light(p.x, p.y + .6, p.z, 120, 0xffd9a0); },

  // ---------- the two halves ----------
  // n: which way the cut faces. The upper half slides off and tips over, the lower one stays; both sink away. way: both fall in that direction.
  halves(shapes, c, n, way) {
    const w = n.dot(c), hot = core(GIFTS[this.gift]?.glow || [.5, .75, 1], shapes.size > 3 ? 1.1 : 2.4), two = [new THREE.Group(), new THREE.Group()], flat = V(n.x, 0, n.z); if (flat.lengthSq() < .01) flat.copy(fwdOf(this.player.yaw)); flat.normalize();
    for (const [m, S] of shapes) cut(S, n.x, n.y, n.z, w).forEach((s, i) => { if (!s.length) return; const g = shape(s, c), a = new THREE.Mesh(g, m); a.castShadow = a.receiveShadow = true; two[i].add(a, new THREE.Mesh(g, hot)); });
    two.forEach((g, i) => { if (!g.children.length) return; g.position.copy(c); const b = new THREE.Box3(); for (const o of g.children) b.union(o.geometry.boundingBox); this.world.root.add(g); const s = b.getSize(V()), d = way || flat, tall = s.y > Math.max(s.x, s.z) * .8; (this.chunks ||= []).push({ g, b, hot, t: 0, a: 0, w: way ? .5 - i * .35 : i ? 0 : .35, turn: way ? 1.5 : i ? .04 : tall ? 1.4 : .3, ax: V(d.z, 0, -d.x), v: d.clone().multiplyScalar(way ? 1.2 - i * .7 : i ? -.15 : 1.9).setY(i ? 0 : .6), floor: this.player.y < .5 ? 0 : this.player.y, h: s.y }); });
    while (this.chunks.length > 30) this.drop(this.chunks[0]);
  },
  drop(q) { this.chunks.splice(this.chunks.indexOf(q), 1); q.g.removeFromParent(); q.g.children.forEach(o => o.geometry.dispose()); },

  // ---------- through a wall ----------
  // Takes a piece as large as a door out of whatever stands there, in what you see and in what you bump into.
  carve(b, at) {
    const w = this.world, ph = w.phys, P = this.player; pieces(w); const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, tree = b.x1 - b.x0 < 9 && b.z1 - b.z0 < 9 ? w.pieces.filter(p => p.o && !p.gone && STUFF[nameOf(p.o.material)] && p.o.material !== A.mat.shrub && Math.hypot(p.x - cx, p.z - cz) < .2) : [];
    if (tree.length) return this.fell(b, tree, at); const sides = [['x', at.x - b.x0, -1], ['x', b.x1 - at.x, 1], ['z', at.z - b.z0, -1], ['z', b.z1 - at.z, 1]].sort((p, q) => Math.abs(p[1]) - Math.abs(q[1]))[0], n = sides[0], s = sides[2], l = n === 'x' ? 'z' : 'x', C = {}, thin = b[n + '1'] - b[n + '0'] < 3.2;
    const roof = ph.boxes.some(o => o !== b && !o.soft && o.y0 > b.y1 - .4 && o.y0 < b.y1 + .6 && at.x > o.x0 - .3 && at.x < o.x1 + .3 && at.z > o.z0 - .3 && at.z < o.z1 + .3); C.y0 = P.y < .35 ? -.3 : P.y - .02; C.y1 = b.y1 < P.y + 3.5 ? b.y1 + (roof ? -.02 : b.soft ? .9 : .24) : P.y + 2.6;
    const whole = b[l + '1'] - b[l + '0'] < 3.4; C[l + '0'] = whole || at[l] - 1.35 < b[l + '0'] + .5 ? b[l + '0'] - .1 : at[l] - 1.35; C[l + '1'] = whole || at[l] + 1.35 > b[l + '1'] - .5 ? b[l + '1'] + .1 : at[l] + 1.35; C[n + '0'] = thin || s < 0 ? b[n + '0'] - .3 : b[n + '1'] - 2.6; C[n + '1'] = thin || s > 0 ? b[n + '1'] + .3 : b[n + '0'] + 2.6;
    const meets = (o, e = 0) => AX.every(k => o[k + '0'] < C[k + '1'] - e && o[k + '1'] > C[k + '0'] + e), over = (o, k) => Math.min(o[k + '1'], C[k + '1']) - Math.max(o[k + '0'], C[k + '0']);
    for (const o of [...ph.boxes]) if (o === b || (meets(o) && !o.mobile && !o.prop && !o.crush && !o.own && o.y1 > P.y + .45 && (over(o, 'x') > .34 || over(o, 'z') > .34))) { ph.remove(o); const r = { ...o }; for (const k of ['y', 'x', 'z']) { if (r[k + '0'] < C[k + '0'] - .06) { ph.boxes.push({ ...r, [k + '1']: C[k + '0'] }); r[k + '0'] = C[k + '0']; } if (r[k + '1'] > C[k + '1'] + .06) { ph.boxes.push({ ...r, [k + '0']: C[k + '1'] }); r[k + '1'] = C[k + '1']; } } }
    ph.dirty = true; const gone = new Map(), rest = new Map(), add = (M, k, S) => { const q = M.get(k); if (q) for (const v of S) q.push(v); else M.set(k, S); };
    const split = S => { let inside = S; const out = []; for (const k of AX) for (const [e, v] of [['0', -1], ['1', 1]]) { const a = k === 'x' ? v : 0, b2 = k === 'y' ? v : 0, c = k === 'z' ? v : 0, [o, i] = cut(inside, a, b2, c, C[k + e] * v); for (const x of o) out.push(x); inside = i; } return [inside, out]; };
    for (const p of w.pieces) if (p.g && !p.gone && p.y1 > P.y + .12 && meets(p)) { const [i, o] = split(soup(p.g, null, p.i, p.n)); if (!i.length) continue; p.gone = true; const a = p.g.attributes.position, e = a.array; for (let j = p.i * 3; j < (p.i + p.n) * 3; j += 3) { e[j] = e[p.i * 3]; e[j + 1] = e[p.i * 3 + 1]; e[j + 2] = e[p.i * 3 + 2]; } a.addUpdateRange(p.i * 3, p.n * 3); a.needsUpdate = true; add(gone, p.mat, i); if (o.length) add(rest, p.mat, o); }
    w.cuts ||= []; for (const q of [...w.cuts]) if (meets(q.b)) { const [i, o] = split(q.S); if (!i.length) continue; w.cuts.splice(w.cuts.indexOf(q), 1); q.g.removeFromParent(); q.g.children.forEach(m => m.geometry.dispose()); add(gone, q.mat, i); if (o.length) add(rest, q.mat, o); }
    const c = V((C.x0 + C.x1) / 2, (Math.max(C.y0, P.y) + Math.min(C.y1, P.y + 3)) / 2, (C.z0 + C.z1) / 2), hot = core(GIFTS[this.gift]?.glow || [.7, .85, 1]); if (rest.size) (this.heats ||= []).push(hot);
    for (const [mat, S] of rest) { const geo = shape(S, c), g = new THREE.Group(), m = new THREE.Mesh(geo, mat), B = geo.boundingBox; g.position.copy(c); m.castShadow = mat !== A.mat.glow; m.receiveShadow = true; g.add(m); if (!mat.transparent) g.add(new THREE.Mesh(geo, hot)); w.root.add(g); w.cuts.push({ g, mat, S, b: { x0: B.min.x + c.x, x1: B.max.x + c.x, y0: B.min.y + c.y, y1: B.max.y + c.y, z0: B.min.z + c.z, z1: B.max.z + c.z } }); }
    const away = V(); away[n] = thin ? -s : s * .6; const side = V(0, .75, 0); side[l] = .66 * (this.rig.way || 1); if (gone.size) this.halves(gone, c, side.normalize(), away); this.fx.puff(at.x, P.y + .5, at.z, 8, 1.8, 1.3, .45); for (let i = 0; i < 8; i++) this.fx.fire.emit(at.x + R(1), P.y + Math.random() * 2, at.z + R(1), R(3), Math.random() * 3, R(3), .6, .07, .02, 4, 3, 2, 1, { grav: 9 });
    let m = 'concrete', a = 0; for (const [k, S] of gone) { const x = area(S); if (x > a) { a = x; m = nameOf(k); } } return STUFF[m] || 'stone';
  },
  // A palm or a boulder: all of it at once.
  fell(b, parts, at) {
    const P = this.player, S = new Map(), M = new THREE.Matrix4(), O = new THREE.Matrix4().makeScale(0, 0, 0); for (const p of parts) { p.o.getMatrixAt(p.i, M); S.set(p.o.material, soup(p.o.geometry, M, 0, -1, S.get(p.o.material) || [])); M.premultiply(O); p.o.setMatrixAt(p.i, M); p.o.instanceMatrix.needsUpdate = true; p.gone = true; }
    this.world.phys.remove(b); const f = fwdOf(P.yaw), c = V(parts[0].x, clamp(P.y + 1, b.y0 + .3, (b.y0 + b.y1 * 2) / 3), parts[0].z); this.halves(S, c, V(0, .86, 0).addScaledVector(f, .5).normalize()); this.fx.puff(c.x, c.y, c.z, 6, 1.4, 1, .4); return [...S.keys()].includes(A.mat.rock) ? 'stone' : 'wood';
  },

  // ---------- taking its power ----------
  gain(kind, p) {
    const g = GIFTS[kind], P = this.player, F = this.fx, had = this.gifts.includes(kind); for (let i = 0; i < 22; i++) { const x = p.x + R(.8), y = p.y + R(.8), z = p.z + R(.8), l = .35 + Math.random() * .4; F.fire.emit(x, y, z, (P.x - x) / l, (P.y + 1.3 - y) / l, (P.z - z) / l, l, .16, .04, .4 + g.glow[0] * 5, .4 + g.glow[1] * 5, .4 + g.glow[2] * 5, 1, { drag: 0 }); }
    if (!had) this.gifts.push(kind); if (!had || RIDES[kind] || kind === 'heli') this.setGift(kind); if (had) return; audio.gift(); this.ui.toast(`You have the power of ${g.name}: ${g.what}. ` + (this.gifts.length > 1 ? 'Right click or Z changes power.' : g.hold ? 'Hold fire to use it.' : 'Click to use it.'));
  },
  setGift(kind) { this.gift = kind; this.ui.gifts?.(this.gifts, kind); this.ui.weapon(this); },
  nextGift() { const l = [null, ...this.gifts], k = l[(l.indexOf(this.gift ?? null) + 1) % l.length], g = GIFTS[k]; if (l.length < 2) { this.ui.toast('Slice something first: its power is yours.'); return; } this.setGift(k); audio.click(1900, .4); this.ui.toast(g ? `${g.name}: ${g.what}` : 'Only the blade'); },

  // ---------- letting it out ----------
  // The powers of vehicles are their own guns. They are fired from a small stand-in that you carry, with its muzzle at the end of the blade.
  arm(kind, yaw) {
    let t = (this.arms ||= {})[kind]; const P = this.player; if (!t) { const o = () => new THREE.Group(), m = { root: o(), turret: o(), barrel: o(), tip: o() }, k = RIDES[kind] || {}; m.root.add(m.turret, m.tip); m.turret.add(m.barrel); m.barrel.position.set(.28, 1.35, -.9); m.tip.position.set(.2, 2.3, -.8); if (kind === 'oblivion') m.tip.rotation.x = Math.PI / 2; t = this.arms[kind] = { hand: true, m, K: { ...k, mz: GIFTS[kind].hold ? -1.5 : -.4, my: 0, twin: k.twin ? .3 : 0, cool: GIFTS[kind].cool ?? k.cool ?? 0 }, box: null, spot: { kind }, cool: 0, kick: 0, side: 1, speed: 0, hp: 1, max: 1, mg: 0 }; }
    t.x = P.x; t.y = P.y; t.z = P.z; t.yaw = t.ty = yaw; t.m.root.position.set(P.x, P.y, P.z); t.m.root.rotation.y = yaw; t.m.root.updateMatrixWorld(true); return t;
  },
  aimed(T) { const P = this.player, a = T ? T.p.clone() : mouse.on && this.aimPt ? this.aimPt.clone() : null, d = a ? V(a.x - P.x, 0, a.z - P.z) : null, f = d && d.length() > .6 ? d.normalize() : fwdOf(P.yaw); return [a, f, Math.atan2(-f.x, -f.z)]; },
  // The ones that flow while you hold.
  pour(T, dt) {
    const k = this.gift, [a, f, yaw] = this.aimed(T), t = this.arm(k, yaw), K = t.K; this.rig.pointDir = f; if (K.mode) { this[K.mode](t, K, f, T, a, dt); return; }
    if (t.cool > 0) return; const big = k === 'heavy', P = this.player, e = V(P.x, P.y + 1.4, P.z), m = t.m.barrel.localToWorld(V(0, 0, -.4)), d = (a || e.clone().addScaledVector(f, 40)).sub(e).normalize(); t.cool = big ? .05 : .075; d.x += R(.012); d.y += R(.008); d.z += R(.012); d.normalize(); const end = this.bullet(e.clone().addScaledVector(d, .3), d, 120, big ? 120 : 70); this.fx.tr[this.fx.ti].m.visible = false; this.fx.tracer(m, end); this.fx.muzzle(m, d, big ? 1.3 : .9); audio.shot(big ? 'mg' : 'uzi'); this.noise(P.x, P.z, 40);
  },
  unleash(T) {
    const k = this.gift, P = this.player, [a, f, yaw] = this.aimed(T), t = this.arm(k, yaw), K = t.K, F = this.fx; if (t.cool > 0 || this.doom) return; t.cool = K.cool; this.rig.pointDir = f; const m = () => this.muzzle(t, t.m.barrel.localToWorld(V(K.twin * (t.side *= -1), 0, -.4)), null), to = (p, y = 1) => (a ? a.clone() : p.clone().addScaledVector(f, 45).setY(Math.max(.3, P.y + y))).sub(p).normalize();
    if (K.mode) { if (K.mode === 'rail') this.rail(t, K, a, f); else this[K.mode](t, K, T, a, f); return; }
    if (K.build || k === 'rpg' || k === 'heli') { const S = K.build ? K : { shell: 70, dmg: 420, blast: 6.5, rocket: true }; for (let i = 0; i < (k === 'heli' ? 2 : 1); i++) { const p = k === 'heli' ? t.m.barrel.localToWorld(V(i ? .5 : -.9, .2, 0)) : m(), d = to(p); this.shoot({ from: p, dir: d, speed: S.shell, dmg: S.dmg, blast: S.blast, rocket: S.rocket }); F.muzzle(p, d, 1.5); } audio.shot(S.rocket ? 'rocket' : 'cannon'); F.shake = Math.max(F.shake, .2); this.noise(P.x, P.z, 70); return; }
    if (k === 'sniper') { const p = m(), d = to(p), e = p.clone().addScaledVector(d, 160); F.tracer(p, e, [4, 8, 3]); F.beam(p, e); let n = 0; for (const o of [...this.enemies]) if (o.alive) { const v = V(o.x, (o.y || 0) + (o.isTank ? 1.4 : 1), o.z).sub(p), s = v.dot(d); if (s > 0 && v.addScaledVector(d, -s).length() < (o.isTank ? 2 : .95)) { o.hurt(o.type === 'boss' ? 420 : 999, true); n++; F.impact(V(o.x, (o.y || 0) + 1.2, o.z), 'metal'); } } if (T?.o.hp > 0 && T.o.kind) this.hitProp(T.o, 400); audio.shot('sniper'); this.noise(P.x, P.z, 60); if (n) { this.stats.hits++; this.ui.hit(true); } return; }
    if (k === 'elite') { this.dash = { t: .24, f, hit: new Set() }; this.soft = true; audio.warp(); F.puff(P.x, P.y + .2, P.z, 8, 1.6, .7, .4); return; }
    if (k === 'boss') { F.explode(P.x, P.y + .3, P.z, 4); for (let i = 0; i < 46; i++) { const q = i / 46 * 6.283, v = 24 + R(4), l = F.lit; F.smoke.emit(P.x + Math.cos(q), P.y + .5, P.z + Math.sin(q), Math.cos(q) * v, 1 + Math.random(), Math.sin(q) * v, .9 + Math.random() * .4, 1.1, 4.4, .66 * l, .5 * l, .44 * l, .5, { drag: 1.8 }); } this.crack(P, 15, new Set(), 900); audio.quake(); F.shake = .7; this.noise(P.x, P.z, 60); return; }
    if (k === 'stone') { const o = V(P.x, 0, P.z), c = T ? V(T.o.x, 0, T.o.z) : a ? a.clone().setY(0) : o.clone().addScaledVector(f, 14), d = c.clone().sub(o); c.copy(o).add(d.setLength(clamp(d.length(), 5, 60))); this.crack(c, 5.5, new Set(), 900); for (let i = 0; i < 6; i++) this.dig({ x: c.x + R(3), z: c.z + R(3) }, 1.8); F.shake = Math.max(F.shake, .4); audio.quake(); this.noise(c.x, c.z, 50); return; }
    if (k === 'wood') { const p = m(), done = new Set(), S = new THREE.Vector3(); let n = 0; for (const o of [...this.enemies]) if (o.alive && !done.has(o)) { const v = S.set(o.x, (o.y || 0) + 1.2, o.z).clone().sub(p), L = v.length(); v.divideScalar(L); if (L < 45 && v.x * f.x + v.z * f.z > .72 && this.world.phys.ray(p, v, L) > L - (o.isTank ? 3 : .6)) { done.add(o); F.tracer(p, S, [1.4, 4, .8]); F.impact(S.clone(), 'metal'); o.hurt(o.isTank ? 300 : o.type === 'boss' ? 260 : 999, true); n++; } } for (let i = n; i < 9; i++) { const d = V(f.x, .02, f.z).applyAxisAngle(V(0, 1, 0), (i - 4) * .13), L = Math.min(40, this.world.phys.ray(p, d, 40)), e = p.clone().addScaledVector(d, L); F.tracer(p, e, [1.4, 4, .8]); if (L < 40) F.impact(e); } if (T?.o.hp > 0 && T.o.kind) this.hitProp(T.o, 200); audio.disc(true); audio.slash(); if (n) { this.stats.hits++; this.ui.hit(true); } return; }
    if (k === 'steel') { this.disc(t, { n: 1, mz: -.4, dmg: 800 }, T, a, f); return; }
    if (k === 'fire') { const p = m(), d = to(p), b = new THREE.Mesh(this.fireG ||= new THREE.SphereGeometry(.34, 16, 12), this.fireM ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 3.4, .8), fog: false })); b.geometry = b.geometry.clone(); this.shoot({ from: p, dir: d, speed: 46, dmg: 650, blast: 8, rocket: true, mesh: b }); F.light(p.x, p.y, p.z, 90, 0xff8a3a); audio.flame(); audio.shot('rocket'); this.noise(P.x, P.z, 50); return; }
    if (k === 'spark') { const p = m(), at = T ? T.p.clone() : a || p.clone().addScaledVector(f, 24).setY(P.y + .4), L = p.distanceTo(at); if (L > 60) at.sub(p).multiplyScalar(60 / L).add(p); let o = T?.o || null; if (!o) { let b = 6; for (const e of this.enemies) if (e.alive) { const d = Math.hypot(e.x - at.x, e.z - at.z); if (d < b) { b = d; o = e; } } if (o) at.set(o.x, (o.y || 0) + 1.2, o.z); } const n = this.chain(p, at, o, 4); F.light(p.x, p.y, p.z, 40, 0x86b8ff); audio.zap(); this.noise(P.x, P.z, 40); if (n) { this.stats.hits++; this.ui.hit(true); } return; }
    if (k === 'wind') { P.vy = 12; P.air = true; this.soft = true; this.ld = f; this.lunge = 1.35; audio.blade(); audio.frost(P.x, P.z); for (let i = 0; i < 20; i++) { const q = Math.random() * 6.283, l = F.lit; F.smoke.emit(P.x, P.y + .2, P.z, Math.cos(q) * 9, 1.5, Math.sin(q) * 9, .8, .7, 2.6, .8 * l, .8 * l, .8 * l, .35, { drag: 2 }); } }
  },

  // ---------- every step ----------
  sweep(g) {
    if (!this.arcM) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float k;uniform vec3 c;void main(){float r=(length(p)-.7)/1.7,a=atan(p.x,-p.y)/1.5,h=mix(-1.15,1.3,min(1.,k*1.9)),d=(h-a)*.9;float e=smoothstep(0.,.05,d)*pow(max(0.,1.-d),2.6)*smoothstep(1.,.55,abs(a))*pow(clamp(r,0.,1.),2.6)*smoothstep(1.,.9,r)*(1.-smoothstep(.45,1.,k));gl_FragColor=vec4((c*1.5+.25)*e,1.);}' }); this.arcM = new THREE.Mesh(new THREE.RingGeometry(.7, 2.4, 60, 6).rotateX(-Math.PI / 2), m); this.arcM.frustumCulled = false; this.scene.add(this.arcM); }
    const u = this.arcM.material.uniforms; u.k.value = 0; u.c.value.setRGB(...g); this.arcM.visible = true; this.arcS = this.rig.way || 1;
  },
  updateSword(dt) {
    const P = this.player, F = this.fx, w = this.world, on = this.w === SWORD && !P.tank, g = on && GIFTS[this.gift], c = g?.glow || [.55, .8, 1]; for (const k in this.arms) { const t = this.arms[k]; t.cool -= dt; } const s = this.arcM; if (s?.visible) { const u = s.material.uniforms.k; u.value += dt * 3.6; s.position.set(P.x, P.y + 1.15, P.z); s.rotation.set(0, P.yaw, -.28, 'YXZ'); s.scale.x = -this.arcS; if (u.value >= 1 || P.dead) s.visible = false; }
    const m = on && this.rig?.gun?.userData.glow; if (m) { const k = 1.9 + .35 * Math.sin(this.t * 5) + (this.rig.slash > 0 ? 1.6 : 0); m.color.setRGB(c[0] * k + .1, c[1] * k + .1, c[2] * k + .1); if (g && Math.random() < dt * 14) { const p = this.rig.gun.localToWorld(V(R(.03), 0, -.2 - Math.random() * .9)); F.fire.emit(p.x, p.y, p.z, R(.3), .3 + Math.random() * .5, R(.3), .5, .05, .01, c[0] * 4, c[1] * 4, c[2] * 4, 1, { drag: .5 }); } }
    if (this.heats) this.heats = this.heats.filter(h => cool(h, dt, F.lit)); if (this.doom) { this.chunks = []; this.heats = null; }
    for (const q of [...this.chunks || []]) {
      q.t += dt; if (q.hot.last !== this.t) { q.hot.last = this.t; cool(q.hot, dt, F.lit); } if (q.t > 4) { q.g.position.y -= dt * (q.h / 1.6 + .6); if (q.t > 6) this.drop(q); continue; }
      q.w += dt * (1 + 5 * Math.sin(q.a)) * (q.turn > .1 ? 1 : 0); q.a = Math.min(q.turn, q.a + q.w * dt); q.v.y -= 13 * dt; q.g.position.addScaledVector(q.v, dt); q.g.quaternion.setFromAxisAngle(q.ax, q.a); let low = 1e9; for (let i = 0; i < 8; i++) { q0.set(i & 1 ? q.b.min.x : q.b.max.x, i & 2 ? q.b.min.y : q.b.max.y, i & 4 ? q.b.min.z : q.b.max.z).applyQuaternion(q.g.quaternion); low = Math.min(low, q0.y); }
      low += q.g.position.y - q.floor; if (low < 0) { q.g.position.y -= low; if (q.v.y < -3 && q.h > .6) { F.puff(q.g.position.x, q.floor + .1, q.g.position.z, 4, 1.5, .9, .3); audio.thud?.(q.g.position.x, q.g.position.z); } q.v.y = 0; q.v.x *= Math.exp(-5 * dt); q.v.z *= Math.exp(-5 * dt); }
    }
    const d = this.dash; if (d) { d.t -= dt; if (d.t <= 0 || P.dead || P.tank || this.state !== 'play') { this.dash = null; return; } const L = this.inReach(true).filter(q => q.man ? !d.hit.has(q.man) : q.wall ? Math.hypot(q.at.x - P.x, q.at.z - P.z) < 1.4 : true); for (const q of L) if (q.man) d.hit.add(q.man); if (L.length) { this.sever(L); this.rig.slash = 1; } w.phys.move(P, d.f.x * 46 * dt, d.f.z * 46 * dt); P.invuln = Math.max(P.invuln, .2); for (let i = 0; i < 4; i++) F.fire.emit(P.x + R(.3), P.y + .4 + Math.random() * 1.3, P.z + R(.3), 0, 0, 0, .35, .3, .05, c[0] * 2, c[1] * 2, c[2] * 2, .8, { drag: 0 }); }
  },
  // The Saucer's and the helicopter's power: Space lifts you, Shift brings you down, and letting go lets you glide.
  soar(dt) {
    const P = this.player; this.soft = true; P.air = true; P.vy += ((held.rise ? 7 : held.sink ? -8 : -1) - P.vy) * ease(5, dt); if (P.y > 15 && P.vy > 0) P.vy = 0; if (P.vy > 0) for (const b of this.world.phys.boxes) if (!b.soft && b.y0 > P.y + 1.2 && b.y0 < P.y + 1.85 + P.vy * dt && P.x > b.x0 - .25 && P.x < b.x1 + .25 && P.z > b.z0 - .25 && P.z < b.z1 + .25) { P.vy = 0; break; }
    if (Math.random() < dt * 30) { const c = GIFTS[this.gift].glow; this.fx.fire.emit(P.x + R(.2), P.y + .1, P.z + R(.2), R(.5), -3, R(.5), .4, .2, .05, c[0] * 2, c[1] * 2, c[2] * 2, .8, { drag: 0 }); }
  },
  dropSword() { this.chunks = []; this.heats = null; this.arms = null; this.dash = null; this.soft = false; if (this.arcM) this.arcM.visible = false; },
};
