// Flying your own shots. Fire from a powerful vehicle and you become what it fires: steer it anywhere until it hits something.
import * as THREE from 'three';
import { Batch } from './assets.js';
import { audio } from './audio.js';
import { buildDrone } from './vehicles.js';
import { buildBorer, buildRock, buildDisc } from './vehicles2.js';
import { held, mouse, steer } from './input.js';
import { fresh, updatePowers } from './abilities.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (r, dt) => 1 - Math.exp(-r * dt), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R = a => (Math.random() - .5) * 2 * a;
const heading = (yaw, pitch) => V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

// v: metres a second. back, up: where the camera sits behind it. through: men do not stop it. pierce: nothing but walls does. far, hold: how you watch it go off.
// dig: runs under the ground and under walls. bounce: walls turn it round. cold: ends in a burst of ice. sky: starts that high up; dive: how steeply it falls by itself. hole: opens the hole that swallows everything. tilt: how far the camera looks down.
export const SHOTS = {
  titan: { as: 'the shell', v: 36, back: 2.7, up: 1, dmg: 1100, blast: 10 },
  buggy: { as: 'the rocket', v: 42, back: 3.2, up: .75, dmg: 900, blast: 9 },
  storm: { as: 'ten rockets at once', v: 32, back: 6, up: 1.5, dmg: 700, blast: 8, pack: 9, far: 15, hold: 1.3 },
  juggernaut: { as: 'a ball of fire', v: 27, back: 7, up: 1.7, dmg: 700, blast: 9, through: true },
  thunder: { as: 'the beam', v: 48, back: 4.2, up: .95, dmg: 700, blast: 7, through: true, pierce: true },
  colossus: { as: 'the rocket', v: 38, back: 3.6, up: .8, dmg: 1200, blast: 11 },
  tempest: { as: 'the lightning', v: 32, back: 5.6, up: 1.3, dmg: 700, blast: 8, through: true },
  doomsday: { as: 'the giant missile', v: 29, back: 8, up: 1.9, dmg: 6000, blast: 26, nuke: true, far: 52, hold: 2.6 },
  helios: { as: 'a small sun that drags the beam along', v: 24, back: 7, up: 3.2, dmg: 700, blast: 9, through: true },
  hornet: { as: 'the lead drone', v: 34, back: 2.7, up: .7, dmg: 1300, blast: 9 },
  vortex: { as: 'the black hole', v: 30, back: 4.6, up: 1.1, dmg: 0, blast: 0, pit: true, far: 26, hold: 2.5 },
  quake: { as: 'a drill under the ground', v: 25, back: 7.5, up: 3.4, tilt: -.2, dmg: 1600, blast: 13, dig: true, through: true, far: 20, hold: 1.6 },
  glacier: { as: 'a comet of ice', v: 30, back: 6, up: 1.5, dmg: 0, blast: 0, cold: true, through: true, far: 24, hold: 2.2 },
  meteor: { as: 'a meteor that falls from the sky', v: 33, back: 9, up: 2.4, dmg: 5000, blast: 16, sky: 36, far: 34, hold: 2.8 },
  oblivion: { as: 'a bolt from orbit that swallows the whole map', v: 27, back: 7, up: 2.2, dmg: 0, blast: 0, hole: true, through: true, pierce: true, sky: 64, dive: -1, far: 58, hold: 6.6 },
  saucer: { as: 'the spinning disc, which bounces off walls', v: 38, back: 4.4, up: 1.3, dmg: 900, blast: 8, through: true, pierce: true, bounce: true },
};
const LIFE = 20, TOP = 45;

// What you look like. All of them point along -Z.
const made = {}, rx = [Math.PI / 2, 0, 0], nose = [-Math.PI / 2, 0, 0], glow = (r, c, o) => new THREE.Mesh(new THREE.SphereGeometry(r, 22, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), fog: false, ...(o ? { transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false } : {}) }));
function rocket(r, L, body, tip, fin) {
  const b = new Batch(), g = new THREE.Group(); b.cyl('paint', 0, 0, 0, r, r, L, body, rx, 20); b.add('paint', new THREE.ConeGeometry(r, r * 3.2, 20), [0, 0, -L / 2 - r * 1.6], tip, nose); for (const z of [-.32, .2]) b.cyl('steel', 0, 0, z * L, r * 1.05, r * 1.05, L * .05, 0x2a2c2e, rx, 20); b.cyl('steel', 0, 0, L / 2 + r * .3, r * .75, r * .95, r * .8, 0x1b1c1e, rx, 18);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; b.box('paint', Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7, L * .38, r * 1.7, r * .16, L * .24, fin, 1, [0, 0, a]); } b.cyl('glow', 0, 0, L / 2 + r * .72, r * .6, r * .6, .01, 0xffb050, rx, 16); g.add(b.build()); return g;
}
const LOOKS = {
  titan() { const b = new Batch(), g = new THREE.Group(); b.cyl('steel', 0, 0, .1, .15, .15, .5, 0x4b5054, rx, 22); b.add('steel', new THREE.ConeGeometry(.15, .5, 22), [0, 0, -.4], 0x34383b, nose); b.cyl('steel', 0, 0, .2, .162, .162, .09, 0xb87333, rx, 22); b.cyl('steel', 0, 0, -.12, .155, .155, .05, 0xd9782a, rx, 22); b.cyl('glow', 0, 0, .36, .05, .05, .02, 0xb8641c, rx, 16); g.add(b.build()); return g; },
  buggy: () => rocket(.11, .9, 0x4d5638, 0xb8641c, 0x2b2e30), storm: () => rocket(.12, 1.05, 0x5d6338, 0xc4501c, 0x3c4126), colossus: () => rocket(.15, 1.1, 0x4b5352, 0xd9782a, 0x2a2e2f), doomsday: () => rocket(.36, 3.1, 0x8a8d86, 0xb3261a, 0x3a3d40),
  juggernaut() { const g = new THREE.Group(); g.add(glow(.34, [7, 3, .8]), glow(.62, [1.6, .5, .1], .7)); return g; },
  thunder() { const g = new THREE.Group(), a = glow(.13, [5, 8, 12]), c = glow(.26, [.7, 2, 4.4], .8); a.scale.z = 6; c.scale.z = 4.2; g.add(a, c); return g; },
  tempest() { const g = new THREE.Group(); g.add(glow(.24, [4, 6.5, 11]), glow(.5, [.5, 1.2, 3], .6)); return g; },
  helios() { const g = new THREE.Group(); g.add(glow(.34, [6, 4, 1.8]), glow(.6, [1.3, .55, .12], .7)); return g; },
  hornet() { const g = buildDrone(); g.scale.setScalar(1.5); return g; }, quake: () => buildBorer(), meteor: () => buildRock(1.05), saucer: () => buildDisc(1.15),
  oblivion() { const g = new THREE.Group(), a = glow(.16, [9, 7, 9]), c = glow(.34, [2.6, .5, 1.7], .75), q = new THREE.Mesh(new THREE.CylinderGeometry(.05, .16, 90, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 45), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .7, 2.1), transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); a.scale.z = 7; c.scale.z = 5; g.add(a, c, q); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.42 + i * .1, .022, 8, 36), q.material); r.position.z = .3 + i * .5; g.add(r); } return g; },
  glacier() { const b = new Batch(), g = new THREE.Group(); b.add('glow', new THREE.IcosahedronGeometry(.3, 2), [0, 0, 0], 0x8fdcff); for (let i = 0; i < 26; i++) { const y = 1 - 2 * (i + .5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.4; b.add('glass', new THREE.OctahedronGeometry(1, 0).scale(.11, .11, .34 + (i % 3) * .1).lookAt(V(Math.cos(a) * r, y, Math.sin(a) * r)), [Math.cos(a) * r * .32, y * .32, Math.sin(a) * r * .32], 0xc8f0ff); } g.add(b.build()); return g; },
};
const look = kind => (made[kind] ||= LOOKS[kind]()).clone();

export function launch(G, t, T, A, f) {
  if (T && !T.o.alive && !mouse.on) T = null; // without a mouse, a crate that happens to be ahead is not what you want to fly into
  const K = t.K, kind = t.spot.kind, S = SHOTS[kind]; t.side *= -1; t.m.root.updateMatrixWorld(true);
  const tip = t.m.tip ? t.m.tip.localToWorld(V()) : K.mz ? t.m.barrel.localToWorld(V((K.twin || 0) * t.side, K.my || 0, K.mz)) : V(t.x + f.x * 2.6, K.h + 1.2, t.z + f.z * 2.6), m = S.dig ? V(t.x + f.x * 3.6, .3, t.z + f.z * 3.6) : S.sky ? V(t.x - f.x * 5, S.sky, t.z - f.z * 5) : G.muzzle(t, tip, t.box), to = T ? T.p : A, d = to ? to.clone().sub(m) : f.clone(), near = Math.hypot(d.x, d.z) < 2;
  // At an enemy it starts straight for him; otherwise it leaves level, so that it does not dive into the ground before you have the feel of it.
  const yaw = near ? t.ty : Math.atan2(-d.x, -d.z), p0 = near ? 0 : Math.asin(clamp(d.y / d.length(), -1, 1)), ph = G.world.phys, i = ph.boxes.indexOf(t.box); let pitch = S.dig ? 0 : S.sky ? clamp(to ? p0 : S.dive || -.5, S.dive ? -1.25 : -1.1, -.3) : T ? p0 : K.sky ? clamp(p0, -.7, .6) : clamp(p0, 0, .6);
  if (i >= 0) ph.boxes.splice(i, 1); if (!T && !S.dig && !S.sky && ph.ray(m, heading(yaw, pitch), 22) < 22) pitch = [.25, .4, .6, .85, 1.1, 1.3].find(q => q > pitch && ph.ray(m, heading(yaw, q - .1), 26) >= 26 && ph.ray(m, heading(yaw, q), 26) >= 26) ?? pitch; if (i >= 0) ph.boxes.push(t.box); const dir = heading(yaw, pitch); // something close in the way: start over it
  G.shoot({ from: m, dir, speed: S.v * .4, dmg: S.dmg, blast: S.blast, rocket: !S.pit, nuke: S.nuke, pit: S.pit, cold: S.cold, hole: S.hole, truck: t, dig: S.dig, bounce: S.bounce, cut: S.bounce && new Map(), through: S.through, pierce: S.pierce, guided: S, life: LIFE, mesh: S.pit ? G.fx.orb() : look(kind) }); const s = G.shells.at(-1), c = G.cam, q = G.camera.position;
  G.ride = { s, t, S, kind, yaw, pitch, cy: c.yaw, cp: c.pitch, vx: 0, vy: 0, roll: 0, age: 0, tick: 0, after: 0, powers: fresh(), was: { yaw: c.yaw, pitch: c.pitch }, from: q.clone(), hot: null, aim: m.clone().addScaledVector(dir, 40), zapped: new Map(), p: s.p };
  for (let i = 0; i < (S.pack || 0); i++) { const a = i / S.pack * Math.PI * 2; G.shoot({ from: m, dir: dir.clone(), speed: S.v, dmg: 420, blast: 6.5, rocket: true, life: LIFE + 2, mesh: look(kind), lead: s, slot: [Math.cos(a) * 1.75, Math.sin(a) * 1.35, .5 + (i % 3) * .5] }); }
  t.cool = K.cool || .8; t.kick = 1; G.target = null; if (!S.dig) G.fx.muzzle(m, dir, S.nuke ? 7 : 4); if (!S.sky) G.fx.puff(m.x, m.y, m.z, S.nuke ? 14 : 5, S.nuke ? 4 : 2.4, 1.4, .4); G.fx.shake = .3; G.noise(t.x, t.z, 80); if (!G.flown) { G.flown = true; G.ui.toast('Steer with the mouse or the arrow keys. Keys 1 to 4 are your powers.'); }
  if (kind === 'juggernaut') audio.flame(); else if (kind === 'thunder') audio.shot('rail'); else if (kind === 'tempest') audio.zap(); else if (kind === 'vortex') audio.pit(true); else if (kind === 'helios') audio.sky(m.x, m.z); else if (kind === 'hornet') { audio.drone(); G.hive(t, { ...K, n: 7 }, T, A, f); } else if (kind === 'titan') audio.shot('cannon'); else if (kind === 'quake') { audio.quake(); G.dig(m, 3); } else if (kind === 'glacier') audio.frost(null, 0, true); else if (kind === 'meteor') audio.meteor(); else if (kind === 'oblivion') G.upshot(t); else if (kind === 'saucer') audio.disc(true); else { audio.shot('rocket'); if (S.nuke) audio.shot('launcher'); }
}

// Steering, in place of driving. The vehicle stands still meanwhile.
export function pilot(G, dt) {
  const Q = G.ride, P = G.player, t = Q.t, s = Q.s, press = held.fire && !G.wasF; G.wasF = held.fire; t.cool = Math.max(0, t.cool - dt); t.speed = t.acc = 0; P.speed = P.vx = P.vz = 0; G.target = null; const lk = steer(dt);
  if (!s) { const D = G.doom; if (D && D.t < 0) return G.steerBeam(dt, lk, press); if (press && !(D && D.t < 1.5)) { Q.after = 0; G.shotT = .9; } return; } // seen enough: the next click fires again
  const kx = (held.left || held.sideL ? 1 : 0) - (held.right || held.sideR ? 1 : 0), ky = (held.up ? 1 : 0) - (held.down ? 1 : 0); if (mouse.on && mouse.idle > 2.5 && (kx || ky)) mouse.on = false;
  Q.vx += (kx * 2.1 - Q.vx) * ease(9, dt); Q.vy += (ky * 1.5 - Q.vy) * ease(9, dt); const ty = Q.vx * dt + lk.x; Q.yaw += ty; Q.pitch = Q.S.dig ? 0 : clamp(Q.pitch + Q.vy * dt + lk.y, -1.35, 1.35); if (!mouse.on && !ky && Q.age > 1) Q.pitch += ((Q.S.sky ? Q.S.dive || -.42 : 0) - Q.pitch) * ease(1.2, dt); // without a mouse it levels out by itself; a meteor keeps falling
  Q.roll += (clamp(ty / dt * .16, -.45, .45) - Q.roll) * ease(7, dt); s.speed += (Q.S.v * (held.sink ? .38 : held.rise ? 1.7 : 1) - s.speed) * ease(Q.age < 1 ? 2.4 : 5, dt); // slow at first, so that there is time to take over
  s.dir.copy(heading(Q.yaw, Q.pitch)); if (press) s.life = 0;
}

// Leave the shot to itself and go back to the vehicle.
export function letGo(G) { const Q = G.ride, c = G.cam; if (!Q) return; G.ride = null; if (Q.s) { Q.s.guided = null; Q.s.life = Math.min(Q.s.life, 3); } c.yaw = Q.was.yaw; c.pitch = Q.was.pitch; if (Q.t.view == null || !Number.isFinite(G.vp)) G.vp = -.17; // the mouse may have been picked up in flight
  if (G.player) { c.px = G.player.x; c.py = G.player.y; c.pz = G.player.z; } }

// Rockets flying in formation round the one you steer. When it goes off they rush in after it.
export function escort(G, s, dt) {
  const L = s.lead; if (!G.shells.includes(L)) { if (!s.loose) { s.loose = true; const g = V(L.p.x + R(5), Math.max(.2, L.p.y + R(1.5)), L.p.z + R(5)).sub(s.p); s.life = Math.min(s.life, .3 + g.length() / 45); s.speed = 45; if (g.lengthSq() > .01) s.dir.copy(g.normalize()); } return; }
  const r = V(-L.dir.z, 0, L.dir.x); if (r.lengthSq() < 1e-4) r.set(1, 0, 0); r.normalize(); const u = r.clone().cross(L.dir), [a, b, c] = s.slot, g = L.p.clone().addScaledVector(r, a).addScaledVector(u, b).addScaledVector(L.dir, c); g.y = Math.max(.35, g.y); g.sub(s.p); const d = g.length(); if (d > 1e-3) s.dir.copy(g.divideScalar(d)); s.speed = Math.min(d / dt, L.speed + 12 + d * 4);
}
// It bounced: carry on in the new direction.
export function turned(G, s) { const Q = G.ride; if (Q?.s !== s) return; Q.yaw = Math.atan2(-s.dir.x, -s.dir.z); Q.pitch = Math.asin(clamp(s.dir.y, -1, 1)); Q.swing = .45; G.fx.shake = Math.max(G.fx.shake, .12); }
// The flame behind it: short, so that it does not hide the view.
export function tail(G, s, dt) {
  const L = s.lead, d = L && !s.loose ? L.dir : s.dir, F = G.fx.fire, k = G.ride?.s === s ? G.ride.kind : L ? 'storm' : s.kind, p = s.p; s.kind = k; s.m.position.copy(p); s.m.lookAt(p.clone().sub(d)); if (G.ride?.s === s) s.m.rotateZ(G.ride.roll);
  if (k === 'thunder' || k === 'tempest' || k === 'helios' || k === 'vortex') { G.fx.light(p.x, p.y, p.z, 40, k === 'helios' ? 0xffb060 : k === 'vortex' ? 0xb06aff : 0x86b8ff); if (k === 'thunder' || k === 'vortex') F.emit(p.x - d.x * .6 + R(.12), p.y - d.y * .6 + R(.12), p.z - d.z * .6 + R(.12), R(1), R(1), R(1), .16, .16, .02, ...(k === 'thunder' ? [1.4, 3.4, 7] : [2.4, 1, 5]), 1, { drag: 0 }); return; }
  if (k === 'juggernaut') { for (let i = 0; i < 3; i++) F.emit(p.x + R(.3), p.y + R(.3), p.z + R(.3), d.x * s.speed * .8 + R(2), d.y * s.speed * .8 + 1 + R(2), d.z * s.speed * .8 + R(2), .16 + Math.random() * .1, .7, 1.7, 3.4, 1.2, .25, .5, { drag: 0, fade: .05 }); G.fx.light(p.x, p.y, p.z, 90, 0xff8a3a); return; }
  const c = s.m.children[0]; if (k === 'saucer') { c.rotation.y += dt * 26; F.emit(p.x + R(.4), p.y, p.z + R(.4), R(1), R(.6), R(1), .22, .13, .02, .8, 4, 2.2, 1, { drag: 0 }); G.fx.light(p.x, p.y + .4, p.z, 22, 0x5dffb0); return; }
  if (k === 'glacier') { c.rotation.z += dt * 5; const q = G.fx.lit; for (let i = 0; i < 2; i++) { F.emit(p.x - d.x * .5 + R(.3), p.y - d.y * .5 + R(.3), p.z - d.z * .5 + R(.3), R(1.2), R(1.2), R(1.2), .4, .12, .03, 1.4, 3.4, 5, 1); G.fx.smoke.emit(p.x - d.x + R(.4), p.y - d.y + R(.4), p.z - d.z + R(.4), R(1), -.6, R(1), .55, .5, 1.6, .7 * q, .92 * q, 1.1 * q, .3); } G.fx.light(p.x, p.y, p.z, 50, 0x8fdcff); return; }
  if (k === 'quake') { c.rotation.z -= dt * 22; if ((s.dug = (s.dug || 0) - dt) <= 0) { s.dug = .035; G.dig(p, 1); } G.fx.shake = Math.max(G.fx.shake, .07); return; }
  if (k === 'meteor') { c.rotation.x += dt * 4; c.rotation.y += dt * 2.6; const u = G.ride?.s === s ? 1.1 : .8, q = G.fx.lit; for (let i = 0; i < 3; i++) F.emit(p.x - d.x * u + R(.45) * u, p.y - d.y * u + R(.45) * u, p.z - d.z * u + R(.45) * u, d.x * s.speed * .45 + R(1.5), d.y * s.speed * .45 + R(1.5), d.z * s.speed * .45 + R(1.5), .24 + Math.random() * .16, 1.5 * u, .4, 4.2, 1.5, .35, .7, { drag: 0, fade: .02 }); if (Math.random() < .6) G.fx.smoke.emit(p.x - d.x * 2.4, p.y - d.y * 2.4, p.z - d.z * 2.4, R(1), R(1), R(1), .9, .8, 3, .16 + .1 * q, .14 + .09 * q, .13 + .08 * q, .4); G.fx.light(p.x, p.y, p.z, 110, 0xff8a3a); return; }
  if (k === 'oblivion') { s.m.rotateZ(G.t * 9); for (let i = 0; i < 2; i++) F.emit(p.x - d.x + R(.3), p.y - d.y + R(.3), p.z - d.z + R(.3), R(2), R(2), R(2), .3, .2, .03, 4.4, 1.2, 2.8, 1, { drag: 0 }); G.fx.light(p.x, p.y, p.z, 90, 0xff7fd0); return; }
  const o = k === 'doomsday' ? 1.75 : k === 'hornet' ? .3 : k === 'titan' ? .45 : .68, w = k === 'doomsday' ? 2.6 : k === 'titan' ? .4 : k === 'hornet' ? .7 : 1; for (let i = 0; i < 2; i++) { const e = o + i * .14 * w; F.emit(p.x - d.x * e, p.y - d.y * e, p.z - d.z * e, d.x * s.speed * .85, d.y * s.speed * .85, d.z * s.speed * .85, .07, .34 * w, .1 * w, 5, 2.4, .7, .9, { fade: .01, drag: 0 }); } if (!L) G.fx.light(p.x - d.x * o, p.y, p.z - d.z * o, 14);
}
// The beam goes through men, tanks and crates; only walls and the ground stop it. Returns how far away that is.
export function bore(G, s, step) {
  const ph = G.world.phys, out = [], seen = s.seen ||= new Set(); let r = 1e9; for (let k = 0; k < 10; k++) {
    r = ph.ray(s.p, s.dir, step); const b = ph.hit; if (r >= step || !b || !(b.mobile || b.crush || b.prop?.hp > 0)) break; if (!seen.has(b)) { seen.add(b); const q = s.p.clone().addScaledVector(s.dir, r); if (b.mobile?.isTank) { b.mobile.hurt(1500); G.fx.impact(q, 'metal'); score(G); } else if (b.prop?.hp > 0) { G.hitProp(b.prop, 900); score(G); } else if (b.crush) G.crush(b); }
    const i = ph.boxes.indexOf(b); if (i >= 0) { ph.boxes.splice(i, 1); out.push(b); } r = 1e9; } ph.boxes.push(...out); return r;
}
const score = (G, dead = true) => { G.stats.hits++; G.ui.hit(dead); };

// It hit something, ran out or was blown up.
export function landed(G, s) {
  const Q = G.ride; if (Q?.s !== s) return; const S = Q.S, p = s.p.clone(); Q.s = null; Q.p = p; Q.end = p; Q.dir = s.dir.clone(); Q.after = S.hold || .85; Q.from = G.camera.position.clone(); Q.far = 0; Q.hot = null;
  if (Q.kind === 'juggernaut') for (let i = 0; i < 7; i++) G.fx.blaze(p.x + R(5), .08, p.z + R(5), .8, 5); if (Q.kind === 'tempest') { audio.zap(); const n = G.chain(p, null, null, 9, 16); if (n) score(G); }
  if (Q.kind === 'meteor') G.rain(V(p.x, 0, p.z), 9); if (Q.kind === 'quake') { G.dig(p, 5); audio.quake(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; G.dig(V(p.x + Math.cos(a) * 5, 0, p.z + Math.sin(a) * 5), 2); } }
}

// Runs every step while you fly: what the shot does on its way, and the moment after it.
export function updatePilot(G, dt) {
  const Q = G.ride; if (!Q) return; if (G.player.tank !== Q.t || G.player.dead) { letGo(G); return; } Q.age += dt; updatePowers(G, dt); if (!Q.s) { if ((Q.after -= dt) <= 0) letGo(G); return; }
  const s = Q.s, p = s.p, w = G.world, k = Q.kind, near = (o, h) => Math.hypot(o.x - p.x, (o.y || 0) + h - p.y, o.z - p.z); if (s.bounce) for (const [a, m] of [['x', w.hx + 2], ['z', w.hz + 2]]) if (Math.abs(p[a]) > m && s.dir[a] * p[a] > 0) { p[a] = Math.sign(p[a]) * m; s.dir[a] *= -1; turned(G, s); audio.disc(false, p.x, p.z); } p.x = clamp(p.x, -w.hx - 3, w.hx + 3); p.z = clamp(p.z, -w.hz - 3, w.hz + 3); p.y = Q.S.dig ? .3 : Math.min(p.y, Math.max(TOP, Q.S.sky || 0));
  if (k === 'helios') { const h = Math.hypot(s.dir.x, s.dir.z) || 1, bx = p.x + s.dir.x / h * 23, bz = p.z + s.dir.z / h * 23; G.fx.sky(bx, bz); if ((Q.snd = (Q.snd || 0) - dt) <= 0) { Q.snd = .14; audio.sky(bx, bz); G.noise(bx, bz, 45); } Q.burn = [bx, bz]; }
  if (k === 'juggernaut' && (Q.snd = (Q.snd || 0) - dt) <= 0) { Q.snd = .13; audio.flame(); if (p.y < 6) G.fx.blaze(p.x, .08, p.z, .55, 3.5); }
  if (k === 'tempest' && Math.random() < dt * 22) G.fx.bolt(p, V(p.x + R(1.6), p.y + R(1.3), p.z + R(1.6)), .45);
  if (k === 'quake' && (Q.snd = (Q.snd || 0) - dt) <= 0) { Q.snd = .15; audio.grind(p.x, p.z); G.noise(p.x, p.z, 24); }
  if ((Q.tick -= dt) > 0) return; Q.tick = .05;
  if (k === 'helios') G.scorch(...Q.burn);
  else if (k === 'quake') G.crack(p, 4.2, s.seen ||= new Set(), 1500);
  else if (k === 'glacier') { for (const e of G.enemies) if (e.alive && !(e.ice > 0) && near(e, 1) < 7) { G.freeze(e, 9); score(G, false); } }
  else if (k === 'saucer') G.slice(s, 2.7);
  else if (k === 'thunder') { for (const e of [...G.enemies]) if (e.alive && !e.isTank && near(e, 1) < 2.6 && !s.seen?.has(e)) { (s.seen ||= new Set()).add(e); e.hurt(e.type === 'boss' ? 380 : 999, true); G.fx.impact(V(e.x, e.y + 1.2, e.z), 'metal'); score(G); } }
  else if (k === 'juggernaut') { for (const e of [...G.enemies]) if (e.alive && near(e, 1) < 5.5) { e.hurt(e.isTank ? 60 : e.type === 'boss' ? 45 : 150, true); if (!e.alive && !e.isTank) { score(G); G.fx.blaze(e.x, .1, e.z, .5, 5); } } for (const o of [...w.props]) if (o.hp > 0 && Math.hypot(o.x - p.x, o.ty - p.y, o.z - p.z) < 4.5) G.hitProp(o, 60); }
  else if (k === 'tempest') { let b = 14, o = null; for (const e of G.enemies) if (e.alive && Q.age - (Q.zapped.get(e) ?? -9) > .7) { const d = near(e, 1.2); if (d < b) { b = d; o = e; } } for (const e of w.props) if (!o && e.hp > 0 && Math.hypot(e.x - p.x, e.ty - p.y, e.z - p.z) < 8) o = e; if (o) { Q.zapped.set(o, Q.age); G.fx.bolt(p, V(o.x, o.alive === undefined ? o.ty : (o.y || 0) + (o.isTank ? 1.6 : 1.2), o.z), 1.2); if (o.alive === undefined) G.hitProp(o, 320); else o.hurt(o.isTank ? 270 : o.type === 'boss' ? 130 : 420, true); audio.zap(); score(G, o.alive === false); } }
}

// Behind the shot while it flies; then it backs off to show you what you have done.
export function pilotCamera(G, dt) {
  const Q = G.ride, c = G.camera, S = Q.S, ph = G.world.phys, sh = G.fx.shake, j = () => R(.5) * sh, own = Q.t.box, i = ph.boxes.indexOf(own); if (i >= 0) ph.boxes.splice(i, 1);
  if (Q.s) {
    Q.swing = Math.max(0, (Q.swing || 0) - dt); const s = Q.s, k = ease(Q.swing ? 7 : 20, dt); Q.cy += wrap(Q.yaw - Q.cy) * k; Q.cp += (Q.pitch - Q.cp) * k; const d = heading(Q.cy, Q.cp), b = d.clone().multiplyScalar(-S.back); b.y += S.up; const L = b.length(); b.divideScalar(L); const at = s.p.clone().addScaledVector(b, S.dig || s.ghost > 0 ? L : Math.min(L, Math.max(.5, ph.ray(s.p, b, L + .3) - .3))); at.y = Math.max(.3, at.y); const u = clamp(Q.age / .3, 0, 1), e = u * u * (3 - 2 * u); c.position.lerpVectors(Q.from, at, e); c.rotation.set(Q.cp + (S.tilt || 0) + j() * .03, Q.cy + j() * .03, Q.roll * .7, 'YXZ'); c.fov += (72 + clamp(s.speed / S.v - 1, -.6, .7) * 16 - c.fov) * ease(6, dt);
    let r = S.dig ? 30 : Math.min(120, ph.ray(s.p, s.dir, 120)); if (S.dig) ph.hit = null; if (s.dir.y < 0) r = Math.min(r, s.p.y / -s.dir.y); Q.aim = s.p.clone().addScaledVector(s.dir, r); Q.hot = ph.hit?.mobile?.alive ? ph.hit.mobile : null; if (!Q.hot) for (const e of G.enemies) if (e.alive && !e.isTank) { const v = V(e.x - s.p.x, (e.y || 0) + 1 - s.p.y, e.z - s.p.z), q = v.dot(s.dir); if (q > 0 && q < r + 1.5 && v.addScaledVector(s.dir, -q).length() < 1.1) { Q.hot = e; break; } }
  } else {
    const D = S.hole && G.doom, ray = D && D.t < 0; if (D) { Q.end.set(D.x, 0, D.z); Q.p = Q.end; } Q.far += ((ray ? 31 : S.far || 11) - Q.far) * ease(ray ? 5 : D ? 2.4 : 5, dt); const h = Math.hypot(Q.dir.x, Q.dir.z) || 1, b = V(-Q.dir.x / h, S.dig ? 1 : ray ? .72 : .5, -Q.dir.z / h).normalize(), o = Q.end.clone().addScaledVector(b, .3); o.y = Math.max(.5, o.y); const r = S.dig || S.hole ? 1e3 : ph.ray(o, b, Q.far + .4), at = o.addScaledVector(b, Math.min(Q.far, Math.max(1.5, r - .4))); c.position.lerp(at, ease(9, dt)); c.position.y = Math.max(.4, c.position.y + j() * .3); const v = Q.end.clone().setY(Q.end.y + (ray ? 4 : S.hole ? 13 : S.nuke ? 6 : .5)).sub(c.position); if (v.lengthSq() > .5) { Q.cy += wrap(Math.atan2(-v.x, -v.z) - Q.cy) * ease(9, dt); Q.cp += (Math.atan2(v.y, Math.hypot(v.x, v.z)) - Q.cp) * ease(9, dt); } c.rotation.set(Q.cp + j() * .04, Q.cy + j() * .04, j() * .03, 'YXZ'); c.fov += (64 - c.fov) * ease(5, dt);
  }
  if (i >= 0) ph.boxes.push(own); G.cam.yaw = Q.cy; c.updateProjectionMatrix();
}
