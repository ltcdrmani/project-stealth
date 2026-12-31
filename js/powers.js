// What the newer powerful vehicles do: waves through the ground, ice, falling rocks, bouncing discs and a flying saucer's beam. Mixed into Game.
import * as THREE from 'three';
import { audio } from './audio.js';
import { buildRock, buildDisc } from './vehicles2.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (r, dt) => 1 - Math.exp(-r * dt), R = a => (Math.random() - .5) * 2 * a, flat = (o, p) => Math.hypot(o.x - p.x, o.z - p.z);
const later = (G, t, f) => (G.timers ||= []).push({ t, f, l: G.world });
const mid = b => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 });

let iceGeo, iceMat;
function iceShell() { // a lump of sharp crystals, about as tall as a man
  if (!iceGeo) {
    const pos = [], put = (r, h, x, y, z, a, b) => { const g = new THREE.OctahedronGeometry(1, 0); g.scale(r, h, r); g.rotateX(a); g.rotateZ(b); g.translate(x, y, z); pos.push(...g.attributes.position.array); };
    put(.62, 1.35, 0, .95, 0, 0, 0); put(.55, 1.15, .1, .9, .08, .06, .5); put(.5, 1.1, -.12, .85, -.05, -.1, -.45); for (let i = 0; i < 7; i++) { const a = i * .9; put(.2, .62 + (i % 3) * .16, Math.cos(a) * .5, .35, Math.sin(a) * .5, Math.sin(a) * .55, -Math.cos(a) * .55); }
    iceGeo = new THREE.BufferGeometry(); iceGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); iceGeo.computeVertexNormals(); iceMat = new THREE.MeshStandardMaterial({ color: 0xa9e2ff, emissive: 0x2c86b4, emissiveIntensity: .35, roughness: .12, metalness: .1, transparent: true, opacity: .6, depthWrite: false });
  } return new THREE.Mesh(iceGeo, iceMat);
}

export const powers = {
  // ---------- ice: whoever is frozen stands still, then breaks into pieces ----------
  freeze(e, sec) {
    if (!e.alive || e.ice > 0 || e.lift) return; e.ice = sec; e.speed = 0; const m = iceShell(); m.position.set(e.x, e.y || 0, e.z); m.rotation.y = Math.random() * 6; if (e.isTank) m.scale.set(3.9, 1.7, 3.9); else m.scale.setScalar(e.type === 'boss' ? 1.2 : 1); this.scene.add(m); (this.frozen ||= []).push({ e, m });
    for (let i = 0; i < 6; i++) this.fx.fire.emit(e.x + R(.6), (e.y || 0) + Math.random() * 2, e.z + R(.6), R(1), .6, R(1), .5, .1, .5, .6, 1.5, 2.2, .7); audio.ice(e.x, e.z, false);
  },
  updateIce(dt) {
    for (const q of [...this.frozen || []]) {
      const e = q.e; e.ice -= dt; q.m.position.set(e.x, e.y || 0, e.z); if (e.alive && e.ice > 0) continue; this.scene.remove(q.m); this.frozen.splice(this.frozen.indexOf(q), 1); const live = e.alive; e.ice = 0; const n = e.isTank ? 26 : 13; for (let i = 0; i < n; i++) { const s = .06 + Math.random() * .17; this.fx.bit(e.x + R(e.isTank ? 1.8 : .4), (e.y || 0) + Math.random() * 1.9, e.z + R(e.isTank ? 1.8 : .4), R(5), 1 + Math.random() * 4.5, R(5), s, s * 1.8, s, .55, .85, 1.1, 3); } this.fx.puff(e.x, (e.y || 0) + 1, e.z, 4, 1.8, .8, .4, [.8, .95, 1.1], .6, 2); audio.ice(e.x, e.z, true);
      if (live) { e.hurt(e.isTank ? 900 : e.type === 'boss' ? 420 : 9999, true); this.stats.hits++; this.ui.hit(!e.alive); } if (!e.alive && !e.isTank) { e.gone = true; e.rig.visible(false); }
    }
  },
  thaw() { for (const q of this.frozen || []) { this.scene.remove(q.m); q.e.ice = 0; } this.frozen = []; },
  // A burst of cold: everyone near it turns to ice, and all the ice there is breaks one after the other.
  nova(p, r = 17) {
    const F = this.fx, k = F.lit; for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283, v = 20 + Math.random() * 10; F.smoke.emit(p.x + Math.cos(a), Math.max(.5, p.y), p.z + Math.sin(a), Math.cos(a) * v, 1 + Math.random() * 2, Math.sin(a) * v, 1.1 + Math.random() * .6, 1.2, 5, .75 * k, .95 * k, 1.1 * k, .45, { drag: 1.7 }); if (i % 2) F.fire.emit(p.x, p.y + .5, p.z, R(16), 2 + Math.random() * 9, R(16), .6 + Math.random() * .5, .16, .04, 1.4, 3.6, 5.5, 1, { grav: 8, drag: .6 }); }
    F.fire.emit(p.x, p.y + 1, p.z, 0, 0, 0, .16, 8, 15, 1.4, 3, 4.4, .8, { fade: .01, drag: 0 }); F.debris(p.x, p.y + .5, p.z, 22, 9, [.55, .85, 1.1]); const g = F.ringsP[F.ri = (F.ri + 1) % 5]; g.t = 1; g.s = 13; g.m.position.set(p.x, .14, p.z); g.m.visible = true; F.light(p.x, p.y + 2, p.z, 700, 0x8fdcff); F.shake = Math.max(F.shake, .5); audio.frost(p.x, p.z, true); audio.boom(p.x, p.z, .6);
    for (const e of this.enemies) if (e.alive && Math.hypot(e.x - p.x, (e.y || 0) + 1 - p.y, e.z - p.z) < r) this.freeze(e, 1); let n = 0; for (const q of this.frozen || []) q.e.ice = Math.min(q.e.ice, .55 + n++ * .07); for (const o of [...this.world.props]) if (o.hp > 0 && flat(o, p) < r * .6) this.hitProp(o, 900); this.noise(p.x, p.z, 50);
  },
  // Freezing breath, as long as you hold the button.
  frost(t, K, f, T, A, dt) {
    const ph = this.world.phys, F = this.fx, m = this.muzzle(t, t.m.barrel.localToWorld(V(0, 0, K.mz)), t.box), d = (T ? T.p.clone().setY(T.p.y - .4) : A ? A.clone() : m.clone().addScaledVector(f, 16).setY(.6)).sub(m).normalize(), h = Math.hypot(d.x, d.z); d.x = f.x * h; d.z = f.z * h; d.y = clamp(d.y, -.5, .5); d.normalize(); const i = ph.boxes.indexOf(t.box); if (i >= 0) ph.boxes.splice(i, 1); const wall = Math.min(K.reach, ph.ray(m, d, K.reach)), v = 34, k = F.lit;
    for (let n = 0; n < 3; n++) { const s = 3.4, l = Math.max(.12, wall / v) * (.8 + Math.random() * .3); if (n) F.smoke.emit(m.x, m.y, m.z, d.x * v + R(s), d.y * v + R(s), d.z * v + R(s), l * 1.15, .4, 4.2, .72 * k, .95 * k, 1.15 * k, .5, { drag: .2 }); else F.fire.emit(m.x, m.y, m.z, d.x * v + R(s), d.y * v + R(s), d.z * v + R(s), l, .3, 2.2, .35, .95, 1.5, .7, { drag: .2 }); if (Math.random() < .4) F.fire.emit(m.x, m.y, m.z, d.x * v + R(5), d.y * v + R(5), d.z * v + R(5), l, .09, .05, 2, 4, 6, 1, { drag: .2 }); } F.light(m.x + d.x * 5, 1.8, m.z + d.z * 5, 22, 0x8fdcff);
    if ((t.mg = (t.mg || 0) - dt) <= 0) {
      t.mg = .05; const cone = L => Math.cos(.2 + 1.2 / Math.max(L, 1.5)); for (const e of [...this.enemies]) if (e.alive) { const q = V(e.x, (e.y || 0) + (e.isTank ? 1.4 : 1), e.z).sub(m), L = q.length(); if (L > K.reach || q.divideScalar(L).dot(d) < cone(L)) continue; const r = ph.ray(m, q, L); if (r < L - .5 && ph.hit?.mobile !== e && !ph.hit?.crush) continue; e.cold = (e.cold || 0) + .05; if (e.isTank) e.hurt(18); else e.alert?.(); if (e.cold > (e.isTank ? .7 : .16)) { e.cold = 0; this.freeze(e, e.isTank ? 1.6 : .9); } }
      for (const o of [...this.world.props]) { const q = V(o.x, o.ty, o.z).sub(m), L = q.length(); if (L < K.reach && q.divideScalar(L).dot(d) > cone(L)) this.hitProp(o, 14); }
    }
    if (i >= 0) ph.boxes.push(t.box); if ((t.roar = (t.roar || 0) - dt) <= 0) { t.roar = .14; audio.frost(); this.noise(t.x, t.z, 30); }
  },

  // ---------- the ground breaks open ----------
  // Three waves run out from the hammer. Walls do not stop them.
  quake(t, K, T, A, f) {
    const d = A || T ? V((T?.p || A).x - t.x, 0, (T?.p || A).z - t.z) : f.clone(); if (d.lengthSq() < 1) d.copy(f); d.normalize(); const a = Math.atan2(d.x, d.z); for (const s of [-.17, 0, .17]) (this.waves ||= []).push({ x: t.x + d.x * 3, z: t.z + d.z * 3, dx: Math.sin(a + s), dz: Math.cos(a + s), s: 0, next: 0, hit: new Set(), K }); t.kick = 1; this.fx.shake = Math.max(this.fx.shake, .5); audio.quake(); audio.stomp(); this.noise(t.x, t.z, 70);
  },
  updateWaves(dt) {
    for (const w of [...this.waves || []]) { const v = 36 * dt; w.x += w.dx * v; w.z += w.dz * v; w.s += v; if (w.s >= w.next) { w.next += 1.3; this.dig(w, 1); this.crack(w, 3.1, w.hit, 950); } if (w.s > w.K.reach || Math.abs(w.x) > this.world.hx + 2 || Math.abs(w.z) > this.world.hz + 2) this.waves.splice(this.waves.indexOf(w), 1); }
  },
  // Earth and stones thrown up at p.
  dig(p, s) {
    const F = this.fx, k = F.lit; for (let i = 0; i < 3 * s; i++) { const q = (.14 + Math.random() * .3) * Math.min(1.6, s); F.bit(p.x + R(.8 * s), .2, p.z + R(.8 * s), R(2.4 * s), 3 + Math.random() * 4 * s, R(2.4 * s), q, q * .8, q, .34 * k + .05, .26 * k + .04, .18 * k + .03, 1.6 + Math.random()); }
    for (let i = 0; i < 2 * s; i++) F.smoke.emit(p.x + R(.7 * s), .3, p.z + R(.7 * s), R(1.4), 2 + Math.random() * 3 * s, R(1.4), .8 + Math.random() * .5, .6, 2.4 * s, .56 * k, .44 * k, .31 * k, .6, { drag: 1.6 }); if (Math.random() < .4) { const m = F.scorch[F.si = (F.si + 1) % 14]; m.position.set(p.x, .02 + F.si * .001, p.z); m.scale.setScalar(3 * s); m.rotation.y = Math.random() * 6; m.visible = true; }
  },
  // Everyone standing where the ground breaks. Each one is hit once. Returns how many.
  crack(p, r, hit, dmg) {
    let n = 0; for (const e of [...this.enemies]) if (e.alive && !hit.has(e) && flat(e, p) < r + (e.isTank ? 1.4 : 0)) { hit.add(e); e.hurt(e.isTank ? dmg : e.type === 'boss' ? 260 : 999, true); this.dig(e, 1.6); n++; this.stats.hits++; this.ui.hit(!e.alive); }
    for (const o of [...this.world.props]) if (o.hp > 0 && !hit.has(o) && flat(o, p) < r + .6) { hit.add(o); this.hitProp(o, dmg); n++; } for (const b of [...this.world.phys.boxes]) if (b.crush && !(b.crush.hp > 0) && flat(mid(b), p) < r) this.crush(b); return n;
  },

  // ---------- rocks from the sky: one for every enemy near the place, the rest around it ----------
  meteor(t, K, T, A, f) {
    t.m.root.updateMatrixWorld(true); const c = T ? V(T.o.x, 0, T.o.z) : A ? A.clone().setY(0) : V(t.x, 0, t.z).addScaledVector(f, 38), h = V(c.x - t.x, 0, c.z - t.z), L = h.length(); if (L < 14) c.copy(V(t.x, 0, t.z).addScaledVector(L > .5 ? h.divideScalar(L) : f, 14)); else if (L > 120) c.copy(V(t.x, 0, t.z).addScaledVector(h, 120 / L)); this.rain(c, K.n, T?.o, V(t.x, 0, t.z)); const m = t.m.tip.localToWorld(V()); this.fx.fire.emit(m.x, m.y, m.z, 0, 0, 0, .3, 2, 5, 6, 2.6, .8, 1, { drag: 0 }); this.fx.light(m.x, m.y, m.z, 160, 0xff8a3a); this.fx.shake = Math.max(this.fx.shake, .2); t.kick = .6; audio.meteor(); this.noise(t.x, t.z, 60);
  },
  rain(c, n, first, safe) {
    const prey = this.enemies.filter(e => e.alive && flat(e, c) < 20).sort((a, b) => (b === first) - (a === first) || flat(a, c) - flat(b, c)); if (first && first.alive === undefined) prey.unshift(first);
    for (let k = 0; k < n; k++) later(this, .05 + k * .15, () => { const o = prey[k], a = Math.random() * 6.283, r = k ? 3 + Math.random() * 8 : 0, to = o ? V(o.x, o.perch ? o.y + .6 : 0, o.z) : V(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r); if (safe && !o && flat(to, safe) < 9) return; const from = V(to.x + 9 + R(4), 58, to.z + 13 + R(4)); this.shoot({ from, dir: to.clone().sub(from).normalize(), speed: 62, dmg: 950, blast: 7.5, rocket: true, high: true, low: to.y || .05, kind: 'meteor', life: 3, mesh: (this.rockM ||= buildRock(.8)).clone() }); });
  },

  // ---------- discs that bounce off walls and look for the next enemy ----------
  disc(t, K, T, A, f) {
    const m = this.muzzle(t, t.m.barrel.localToWorld(V(0, 0, K.mz)), t.box), d = (T ? T.p.clone() : A ? A.clone() : m.clone().addScaledVector(f, 40).setY(1)).sub(m).normalize(); for (let k = 0; k < K.n; k++) { const q = d.clone().applyAxisAngle(V(0, 1, 0), (k - (K.n - 1) / 2) * .16); this.shoot({ from: m.clone(), dir: q, speed: 46, dmg: K.dmg, blast: 5, through: true, pierce: true, bounce: true, saw: true, kind: 'saucer', cut: new Map(), life: 5.5, mesh: (this.discM ||= buildDisc(1)).clone() }); } this.fx.light(m.x, m.y, m.z, 50, 0x5dffb0); t.kick = .6; audio.disc(true); this.noise(t.x, t.z, 50);
  },
  // A disc that flies by itself turns towards the nearest enemy it can see.
  seek(s, dt) {
    if (!s.prey?.alive || s.prey.ice > 0 || (s.look = (s.look || 0) - dt) <= 0) { s.look = .12; let b = 45; s.prey = null; for (const e of this.enemies) if (e.alive && !(e.isTank && s.seen?.has(e.box))) { const g = V(e.x, (e.y || 0) + (e.isTank ? 1.4 : 1.1), e.z), d = g.distanceTo(s.p), i = e.box ? this.world.phys.boxes.indexOf(e.box) : -1; if (d >= b) continue; if (i >= 0) this.world.phys.boxes.splice(i, 1); const ok = this.world.phys.los(s.p, g); if (i >= 0) this.world.phys.boxes.push(e.box); if (ok) { b = d; s.prey = e; } } }
    const o = s.prey; if (o) s.dir.lerp(V(o.x, (o.y || 0) + (o.isTank ? 1.4 : 1.1), o.z).sub(s.p).normalize(), ease(12, dt)).normalize(); this.slice(s, 1.7);
  },
  // It cuts whoever it passes.
  slice(s, r) {
    for (const e of [...this.enemies]) if (e.alive && !e.isTank && this.t - (s.cut.get(e) ?? -9) > .6 && Math.hypot(e.x - s.p.x, (e.y || 0) + 1 - s.p.y, e.z - s.p.z) < r) { s.cut.set(e, this.t); e.hurt(e.type === 'boss' ? 260 : 999, true); this.fx.impact(V(e.x, (e.y || 0) + 1.2, e.z), 'metal'); this.stats.hits++; this.ui.hit(!e.alive); audio.disc(false, e.x, e.z); }
  },
  // Off a wall or the ground. Returns the side it hit.
  bounce(s) {
    const b = s.on, p = s.p, d = s.dir; let ax = 'y', sg = 1; if (b) { let best = 1e9; for (const a of ['x', 'y', 'z']) for (const [q, g] of [[b[a + '0'], -1], [b[a + '1'], 1]]) { const m = Math.abs(p[a] - q); if (m < best && d[a] * g < 0) { best = m; ax = a; sg = g; } } } d[ax] = sg * Math.max(.06, Math.abs(d[ax])); d.normalize(); p[ax] += sg * .12; s.on = null; for (let i = 0; i < 9; i++) this.fx.fire.emit(p.x, p.y, p.z, R(5) + d.x * 3, 1 + Math.random() * 4, R(5) + d.z * 3, .35, .06, .02, 3, 6, 4, 1, { grav: 9, fade: .01 }); this.fx.light(p.x, p.y, p.z, 26, 0x8dffc8); audio.disc(false, p.x, p.z); return ax;
  },

  // ---------- the flying saucer ----------
  // Height: it keeps the one you choose and climbs over whatever is in its way. Its own box is out of the way while this runs.
  hover(t, up, down, dt) {
    const ph = this.world.phys, v = t.speed, dx = -Math.sin(t.yaw), dz = -Math.cos(t.yaw); t.alt = clamp((t.alt ?? 4.5) + ((up ? 13 : 0) - (down ? 13 : 0)) * dt, 0, 26); let top = 0, under = 0; for (const b of ph.boxes) { if (b.y1 <= .1 || b.y0 > t.y + 9 && b.y0 > 3) continue; for (let k = 0; k <= 6; k++) { const q = k / 6 * v * 1.05 + (k ? Math.sign(v) * .6 : 0), x = t.x + dx * q, z = t.z + dz * q; if (x > b.x0 - 2.7 && x < b.x1 + 2.7 && z > b.z0 - 2.7 && z < b.z1 + 2.7) { if (b.y1 > top) top = b.y1; if (!k && b.y1 > under && b.y1 < t.y + .6) under = b.y1; } } }
    const to = Math.max(t.alt, top ? top + .7 : 0); t.vy = (t.vy || 0) + (clamp((to - t.y) * 4.5, -10, 17) - (t.vy || 0)) * ease(9, dt); t.y = Math.max(under ? under + .05 : 0, t.y + t.vy * dt); if (t.y <= 0) t.vy = 0; t.box.y0 = t.y; t.box.y1 = t.y + 2.2;
  },
  // Whoever is under the beam goes up and does not come back.
  abduct(t, dt) {
    const F = this.fx, P = this.player, on = t && !t.dead && P.tank === t && t.y > 1.8 && !P.dead; if (on) { let any = false; for (const e of [...this.enemies]) if (e.alive && !e.lift && (e.y || 0) < t.y - .8 && flat(e, t) < (e.isTank ? 4 : 3.5) && this.world.phys.ray({ x: e.x, y: (e.y || 0) + 2, z: e.z }, V(0, 1, 0), Math.max(.1, t.y - (e.y || 0) - 2.1)) > 1e6) { if (e.isTank || e.type === 'boss') { e.hurt((e.isTank ? 700 : 260) * dt, true); any = true; if (Math.random() < dt * 20) F.impact(V(e.x + R(1), (e.y || 0) + 1.6, e.z + R(1)), 'metal'); } else if (!(e.ice > 0)) { e.lift = t; audio.lift(); any = true; } } if (any && this.t - (this.beamT || 0) > .3) { this.beamT = this.t; this.noise(t.x, t.z, 26); }
      if (Math.random() < dt * 30) { const a = Math.random() * 6.283, r = Math.random() * 3.2; F.fire.emit(t.x + Math.cos(a) * r, .1 + Math.random() * t.y * .6, t.z + Math.sin(a) * r, 0, 5, 0, .5, .09, .03, .8, 4, 2.2, 1, { drag: 0 }); } }
    for (const e of [...this.enemies]) if (e.lift) { const u = e.lift; if (!e.alive) { e.lift = null; continue; } if (u.dead || P.tank !== u) { e.lift = null; if (e.y > 2.5) e.hurt(9999, true); continue; } e.x += (u.x - e.x) * ease(5, dt); e.z += (u.z - e.z) * ease(5, dt); e.y = (e.y || 0) + (6 + u.y * .5) * dt; if (e.y > u.y - 1.3) { e.lift = null; e.hurt(9999, true); e.gone = true; e.rig.visible(false); this.stats.hits++; this.ui.hit(true); F.light(u.x, u.y - .5, u.z, 90, 0x5dffb0); for (let i = 0; i < 8; i++) F.fire.emit(u.x, u.y, u.z, R(5), -1, R(5), .35, .16, .03, 1, 5, 2.6, 1); audio.lift(true); } }
  },
  // Nobody at the controls: it comes down by itself at a free place. Shot down: it falls.
  settle(t, dt) {
    if (!(t.y > 0)) return; const g = t.spotL ||= this.landing(t); if (!t.dead && g) { const dx = g.x - t.x, dz = g.z - t.z, d = Math.hypot(dx, dz), k = Math.min(1, 9 * dt / (d || 1)); t.x += dx * k; t.z += dz * k; t.vy = -Math.min(9, 1.5 + t.y * 2) * (d < .6 ? 1 : 0); } else t.vy = (t.vy || 0) - 20 * dt; t.y = Math.max(0, t.y + t.vy * dt); Object.assign(t.box, { x0: t.x - t.K.box, x1: t.x + t.K.box, z0: t.z - t.K.box, z1: t.z + t.K.box, y0: t.y, y1: t.y + 2.2 });
    if (t.y <= 0) { t.vy = 0; t.alt = undefined; t.box.y0 = 0; t.box.y1 = 2.4; this.world.phys.dirty = true; if (t.dead) { this.fx.explode(t.x, 1, t.z, 8); audio.boom(t.x, t.z); this.fx.blaze(t.x, 1.2, t.z, 1.2, 40); } else this.fx.puff(t.x, .2, t.z, 10, 2.6, 1.3, .35, undefined, .4, 4); }
  },
  // Where it can land: near where it is, or back where it was parked.
  landing(t) { const ph = this.world.phys; if (ph.dirty) ph.buildGrid(); const f = ph.nearestFree(t.x, t.z, ph.wide ||= ph.inflate(2.15)); return f ? { x: f[0] + .5 - this.world.hx, z: f[1] + .5 - this.world.hz } : { x: t.spot.x, z: t.spot.z }; },
};
