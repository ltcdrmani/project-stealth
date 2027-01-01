// The Oblivion: a railgun in orbit. Where its bolt lands the beam stays on and you steer it: whatever it touches is torn up.
// Then the hole above it swallows the whole map, buildings and all, and bursts, and the mission is won.
// You, the vehicle that fired, hostages and the rescue helicopter stay. Mixed into Game.
import * as THREE from 'three';
import { A, Batch } from './assets.js';
import { audio } from './audio.js';
import { held, mouse } from './input.js';
import { ENV } from './look.js';
import { profile, wheels, screen } from './vehicles.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, R = a => (Math.random() - .5) * 2 * a;
const later = (G, t, f) => (G.timers ||= []).push({ t, f, l: G.world });
const BEAM = 8.5, END = 4.8, OVER = 6.4, TALL = 20, WIDE = 3.4, NEVER = 1e6; // seconds you steer the beam; then until it bursts and until it is over; how high the hole hangs, how wide the beam bites

// ---------- the way everything takes into the hole ----------
// Every piece has a moment when it leaves: when the beam touches it, or when the open hole's pull gets there. c: where it stood, k: its own random number, t0: that moment.
const leave = (d, k, far) => .35 + Math.min(1, d / far) * 1.9 + k * .35;
function way(c, k, t0, D, out) {
  const dx = D.x - c.x, dz = D.z - c.z, u = clamp((D.c - t0) / (1.15 + k * .45), 0, 1), e = u * u * (1.6 - .6 * u), a = u * u * 2.4, s = Math.sin(a), q = Math.cos(a), rx = -dx * (1 - e), rz = -dz * (1 - e);
  out.set(D.x + rx * q + rz * s, c.y + (D.y - c.y) * e + Math.sin(u * 3.1416) * 7 * (.3 + k), D.z - rx * s + rz * q); return u;
}
const uHole = { value: new THREE.Vector4(0, TALL, 0, 0) };
const PULL = `uniform vec4 uHole; attribute float aT; varying float vHot;
#ifndef USE_INSTANCING
attribute vec3 aC;
#endif
mat3 spinM(vec3 a, float t) { float s = sin(t), c = cos(t), o = 1. - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
vec3 pulled(vec3 p, vec3 C, float t0, out mat3 M) {
  float k = fract(sin(dot(C, vec3(12.9898, 39.425, 78.233))) * 43758.5453); vec2 d = uHole.xz - C.xz; float u = clamp((uHole.w - t0) / (1.15 + k * .45), 0., 1.), e = u * u * (1.6 - .6 * u), a = u * u * 2.4, s = sin(a), c = cos(a); vec2 r = -d * (1. - e);
  vec3 q = vec3(uHole.x + r.x * c + r.y * s, C.y + (uHole.y - C.y) * e + sin(u * 3.1416) * 7. * (.3 + k), uHole.z - r.x * s + r.y * c); float near = smoothstep(t0 - .5, t0, uHole.w) * (1. - step(.001, u)); q += near * .05 * sin(uHole.w * vec3(71., 93., 83.) + k * 40.);
  vHot = u; M = spinM(normalize(vec3(k - .5, .4, fract(k * 7.) - .5)), u * (3. + 7. * k)); return q + M * (p - C) * (1. - smoothstep(.6, 1., u));
}`;
function patch(s, lit) {
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHot;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (diffuseColor.rgb * .8 + .03) * vec3(2.2, .55, 1.5) * vHot;'); // it starts to glow on the way
  s.uniforms.uHole = uHole; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + PULL).replace('#include <project_vertex>', `vec4 mvPosition; { mat3 sM;
#ifdef USE_INSTANCING
mvPosition = vec4(pulled((instanceMatrix * vec4(transformed, 1.)).xyz, instanceMatrix[3].xyz, aT, sM), 1.);
#else
transformed = pulled(transformed, aC, aT, sM); mvPosition = vec4(transformed, 1.); ${lit ? 'vNormal = normalize(normalMatrix * (sM * objectNormal));' : ''}
#endif
} mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
}
// The same materials as before, with the way into the hole added.
const made = new Map();
function pullable(m, inst) {
  const key = m.uuid + inst; if (made.has(key)) return made.get(key); const c = m.clone(), d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), own = m.customProgramCacheKey();
  c.onBeforeCompile = (s, r) => { m.onBeforeCompile.call(m, s, r); patch(s, m.isMeshStandardMaterial && !m.flatShading && !inst); }; c.customProgramCacheKey = () => 'hole' + inst + own; d.onBeforeCompile = s => patch(s, false); d.customProgramCacheKey = () => 'holeD'; const q = { c, d }; made.set(key, q); return q;
}
// Buildings are merged into a few big meshes. This gives every wall and beam in them, and every plant and stone, its own centre
// and its own moment to leave, so that they come apart. w.pieces lists them.
export function pieces(w) {
  if (w.pieces) return; w.pieces = []; const box = new THREE.Box3(), seen = new Set(), M = new THREE.Matrix4();
  if (w.static.visible) Object.keys(w.batch.parts).forEach((k, i) => {
    const g = w.static.children[i].geometry, n = g.attributes.position.count, out = g.attributes.aC ? null : new Float32Array(n * 3), at = new THREE.BufferAttribute(new Float32Array(n).fill(NEVER), 1); let o = 0; g.setAttribute('aT', at);
    for (const p of w.batch.parts[k]) { box.setFromBufferAttribute(p.attributes.position); const c = box.getCenter(V()), m = p.attributes.position.count; if (out) for (let j = o; j < o + m; j++) out.set([c.x, c.y, c.z], j * 3); w.pieces.push({ at, g, mat: A.mat[k], y0: box.min.y, y1: box.max.y, i: o, n: m, x: c.x, z: c.z, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, big: Math.min(box.max.x - box.min.x, box.max.z - box.min.z) > 9 || Math.max(box.max.x - box.min.x, box.max.z - box.min.z) > 30 }); o += m; } if (out) g.setAttribute('aC', new THREE.BufferAttribute(out, 3));
  });
  for (const o of loose(w)) { if (seen.has(o.geometry)) { const g = new THREE.BufferGeometry(); g.index = o.geometry.index; Object.assign(g.attributes, o.geometry.attributes); o.geometry = g; } seen.add(o.geometry); const at = new THREE.InstancedBufferAttribute(new Float32Array(o.count).fill(NEVER), 1); o.geometry.setAttribute('aT', at); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const x = M.elements[12], z = M.elements[14]; w.pieces.push({ at, o, i, n: 1, x, z, x0: x, x1: x, z0: z, z1: z }); } }
}
const off = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)); // how far a box is from the beam
const loose = w => w.root.children.filter(o => o.visible && o.isInstancedMesh);

// ---------- what you see ----------
const glowM = (c, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, ...o });
const shade = (fs, vs, u = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 1 }, ...u }, vertexShader: vs || 'varying vec2 u;varying vec3 p;void main(){u=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 p;uniform float t,a;' + fs });
const FRES = 'varying vec2 u;varying vec3 p;varying float f;void main(){u=uv;p=position;vec4 q=modelViewMatrix*vec4(position,1.);f=1.-abs(dot(normalize(normalMatrix*normal),normalize(-q.xyz)));gl_Position=projectionMatrix*q;}'; // f: 0 facing you, 1 at the edge
class Show {
  constructor(scene) {
    const add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; scene.add(o); return o; }, tube = new THREE.CylinderGeometry(1, 1, 1, 30, 1, true).translate(0, .5, 0); this.scene = scene;
    this.ball = add(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshBasicMaterial({ color: 0, fog: false })); this.ball.renderOrder = 9;
    this.disc = add(new THREE.RingGeometry(1.08, 4.4, 120, 10), shade('void main(){float r=(length(p.xy)-1.08)/3.32,g=atan(p.y,p.x);float w=.5+.5*sin(g*3.+log(r+.08)*6.5+t*9.),v=.5+.5*sin(g*11.-log(r+.05)*13.+t*16.);float k=pow(1.-r,2.4)*smoothstep(0.,.05,r)*(.35+.9*w*w+.35*v);vec3 c=mix(vec3(3.2,.45,1.7),vec3(7.,5.2,5.),pow(1.-r,5.));gl_FragColor=vec4(c*k*a,1.);}'));
    this.rim = add(new THREE.RingGeometry(.98, 1.5, 90, 4), shade('void main(){float r=(length(p.xy)-.98)/.52;gl_FragColor=vec4(vec3(6.,3.4,5.2)*pow(1.-r,4.)*a,1.);}'));
    this.beams = [[.5, [9, 7, 9]], [1.3, [2.6, .5, 1.7]], [3.4, [.4, .05, .24]]].map(([r, c]) => { const m = add(tube, glowM(c)); m.userData.r = r; return m; });
    this.up = [[.1, [9, 7, 9]], [.34, [2.4, .4, 1.5]]].map(([r, c]) => { const m = add(tube, glowM(c)); m.userData.r = r; return m; }); this.hoops = Array.from({ length: 7 }, () => add(new THREE.TorusGeometry(1, .035, 8, 60).rotateX(Math.PI / 2), glowM([4, .9, 2.6])));
    this.flash = add(new THREE.SphereGeometry(1, 48, 32), shade('varying float f;void main(){gl_FragColor=vec4(vec3(9.,6.5,7.)*a*smoothstep(0.,.75,1.-f),1.);}', FRES)); this.wall = add(tube, shade('void main(){gl_FragColor=vec4(mix(vec3(3.4,1.1,.5),vec3(6.,4.2,4.),pow(1.-u.y,3.))*pow(1.-u.y,1.7)*a*(.75+.25*sin(u.x*90.+t*9.)),1.);}'));
    this.mark = add(new THREE.RingGeometry(.82, 1, 60).rotateX(-Math.PI / 2), glowM([4, .8, 2.4])); this.shields = Array.from({ length: 5 }, () => add(new THREE.SphereGeometry(1, 32, 20), shade('varying float f;void main(){gl_FragColor=vec4(vec3(1.5,.6,1.8)*(pow(f,3.5)*.6+.015)*a,1.);}', FRES))); this.upT = 0;
  }
  hide() { for (const m of [this.ball, this.disc, this.rim, ...this.beams, ...this.up, ...this.hoops, this.flash, this.wall, this.mark, ...this.shields]) m.visible = false; this.upT = 0; }
  // The bolt going up from the truck.
  shot(a, d) { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d); for (const m of this.up) { m.position.copy(a); m.quaternion.copy(q); } this.upT = 1; }
  column(x, z, k) { for (const m of this.beams) { m.visible = k > .01; const r = m.userData.r * (.25 + .75 * k) * (.9 + Math.random() * .2); m.scale.set(r, 260, r); m.position.set(x, 0, z); m.material.opacity = Math.min(1, k); } }
}

export const oblivion = {
  // ---------- calling it ----------
  // Getting in prepares everything, so that nothing stalls when the bolt lands.
  primeHole() {
    const w = this.world; this.show ||= new Show(this.scene); if (w.primed) return; w.primed = true; pieces(w); const g = new THREE.Group(), r = this.renderer, seen = new Set();
    const add = (m, o) => { if (seen.has(m.uuid)) return; seen.add(m.uuid); const q = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, m, 1) : new THREE.Mesh(o.geometry, m); if (o.instanceColor) q.setColorAt(0, new THREE.Color(1, 1, 1)); q.receiveShadow = o.receiveShadow; g.add(q); };
    for (const o of [...w.static.children, ...loose(w)]) { const q = pullable(o.material, o.isInstancedMesh ? 1 : 0); add(q.c, o); if (o.castShadow) add(q.d, o); } for (const o of [this.show.disc, this.show.rim, this.show.flash, this.show.wall, this.show.shields[0]]) g.add(new THREE.Mesh(o.geometry, o.material));
    const was = r.getRenderTarget(), rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); r.setRenderTarget(rt); try { r.compileAsync(g, this.camera, this.scene).catch(() => {}); } finally { r.setRenderTarget(was); rt.dispose(); }
  },
  upshot(t) { this.primeHole(); t.m.root.updateMatrixWorld(true); const a = t.m.tip.localToWorld(V()), d = t.m.tip.localToWorld(V(0, 0, -1)).sub(a).normalize(); this.show.shot(a, d); this.fx.muzzle(a, d, 7); this.fx.light(a.x, a.y, a.z, 400, 0xff7fd8); this.fx.puff(t.x, .3, t.z, 14, 3.4, 1.6, .45, undefined, .6, 6); this.fx.shake = Math.max(this.fx.shake, .6); t.kick = 1; audio.orbital(); this.noise(t.x, t.z, 80); },
  // With "Fly your shots" off: it comes down where you aim, a moment later.
  orbital(t, K, T, A, f) {
    const c = T ? V(T.o.x, 0, T.o.z) : A ? A.clone().setY(0) : V(t.x, 0, t.z).addScaledVector(f, 45), o = V(t.x, 0, t.z), d = c.clone().sub(o), L = d.length(); if (L < .5) d.copy(f); c.copy(o).add(d.setLength(clamp(L, 16, 130))); c.x = clamp(c.x, -this.world.hx, this.world.hx); c.z = clamp(c.z, -this.world.hz, this.world.hz); this.upshot(t);
    const S = this.show; S.mark.visible = true; S.markT = 0; S.mark.position.set(c.x, .12, c.z); later(this, 1.25, () => { S.mark.visible = false; this.strike(c, t); });
  },

  // ---------- the hole ----------
  strike(p, own) {
    const w = this.world; if (this.doom || w.flat) return; this.primeHole(); const x = clamp(p.x, -w.hx, w.hx), z = clamp(p.z, -w.hz, w.hz), D = this.doom = { x, y: TALL, z, tx: x, tz: z, t: -1, c: 0, own, far: 100, items: [], prey: new Map(), bulbs: [], held: true, idle: 0, dug: 0, hum: 0 }, F = this.fx; // t runs once the hole is open, c from the moment the beam lands
    D.reach = clamp(Math.hypot(x - this.player.x, z - this.player.z), 14, 110);
    uHole.value.set(x, TALL, z, 0); for (const o of [...w.static.children, ...loose(w)]) if (o.visible) { const q = pullable(o.material, o.isInstancedMesh ? 1 : 0); o.material = q.c; o.customDepthMaterial = q.d; o.frustumCulled = false; }
    const keep = new Set([w.sky, w.hills, w.static, w.sun, w.sun.target]); for (const o of w.root.children) { if (keep.has(o) || !o.visible || o.isInstancedMesh || o.material === w.groundMat) continue; if (o.isLight) { if (o.isPointLight) D.bulbs.push([o, o.intensity]); continue; } this.pull(o); }
    for (const t of [...this.tanks]) if (t !== own && t !== this.player.tank) { this.tanks.splice(this.tanks.indexOf(t), 1); t.dead = true; w.phys.remove(t.box); this.pull(t.m.root, true); } const h = this.chopper; if (h && h !== this.player.tank) { this.chopper = null; h.dead = true; if (h.box) w.phys.remove(h.box); this.pull(h.m.root, true); } for (const q of this.packs) this.pull(q.m, true); this.packs = []; this.tankT = 0;
    for (const e of F.emitters) if (e !== this.smokeMark) e.life = Math.min(e.life, .8); for (const k of ['ladders', 'zips', 'decks', 'pads', 'tunnels', 'hangars', 'shelters', 'armouries', 'zones', 'hurdles']) w[k].length = 0; const P = this.player; if (P.zip || P.climb) { P.zip = P.climb = null; P.air = true; if (w.trolley) w.trolley.visible = false; }
    w.prints = []; D.boxes = w.phys.boxes.filter(b => !b.mobile).map(b => { if (b.y0 < .3 && !b.crush && !b.soft && b.x1 - b.x0 + b.z1 - b.z0 > 1.6) w.prints.push([b.x0, b.x1, b.z0, b.z1]); return [NEVER, b]; });
    for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, v = 30 + R(5), k = F.lit; F.smoke.emit(x + Math.cos(a), .6, z + Math.sin(a), Math.cos(a) * v, 1 + Math.random() * 3, Math.sin(a) * v, 1.3 + Math.random() * .5, 1.6, 6, .62 * k, .5 * k, .44 * k, .5, { drag: 1.6 }); } F.explode(x, .6, z, 9); F.light(x, 6, z, 1600, 0xff8fdc); F.shake = 1.4; audio.boom(x, z, 1.6); D.sun = 1; this.ui.toast(this.ride ? 'The beam is yours: move it with the mouse or the arrow keys. Click to open the hole.' : 'The beam goes where you aim. Click to open the hole.');
  },
  // ---------- steering the beam ----------
  // Flying: the mouse pushes it over the ground, the arrow keys too. lk: how far the mouse moved.
  steerBeam(dt, lk, press) {
    const D = this.doom, Q = this.ride, a = Math.atan2(-Q.dir.x, -Q.dir.z), kx = (held.right || held.sideR ? 1 : 0) - (held.left || held.sideL ? 1 : 0), ky = (held.up ? 1 : 0) - (held.down ? 1 : 0), f = ky * 27 * dt + lk.y * 46, r = kx * 27 * dt - lk.x * 46;
    D.tx += -Math.sin(a) * f + Math.cos(a) * r; D.tz += -Math.cos(a) * f - Math.sin(a) * r; const d = Math.hypot(D.tx - D.x, D.tz - D.z); if (d > 16) { D.tx = D.x + (D.tx - D.x) * 16 / d; D.tz = D.z + (D.tz - D.z) * 16 / d; } D.idle = f || r ? 0 : D.idle + dt; Q.after = Q.S.hold; if (press || D.idle > 3.5) this.openHole();
  },
  // From the vehicle it follows your aim; without a mouse it stays straight ahead of you, so that turning sweeps it round.
  aimBeam() {
    const D = this.doom, P = this.player, T = this.target, A = T ? T.p : mouse.on ? this.aimPt : null, f = P.tank && P.tank.ty != null && !P.tank.air ? P.tank.ty : P.yaw, d = A ? V(A.x - P.x, 0, A.z - P.z) : V(-Math.sin(f), 0, -Math.cos(f)).multiplyScalar(D.reach), L = d.length() || 1; d.multiplyScalar(clamp(L, 12, 110) / L); if (!P.dead) { D.tx = P.x + d.x; D.tz = P.z + d.z; }
    const press = held.fire && !D.held; D.held = held.fire; if (press) this.openHole();
  },
  updateBeam(dt) {
    const D = this.doom, w = this.world, F = this.fx, P = this.player; if (!this.ride || this.ride.s) this.aimBeam(); if (D.t >= 0) return; D.tx = clamp(D.tx, -w.hx, w.hx); D.tz = clamp(D.tz, -w.hz, w.hz); const k = 1 - Math.exp(-9 * dt), dx = (D.tx - D.x) * k, dz = (D.tz - D.z) * k, L = Math.hypot(dx, dz), m = L > 42 * dt ? 42 * dt / L : 1; D.x += dx * m; D.z += dz * m; const { x, z, c } = D, go = Math.min(L, 42 * dt);
    for (const p of w.pieces) if (!p.gone && !p.big && off(p, x, z) < WIDE) { p.gone = true; const t0 = c + Math.random() * .2; p.at.array.fill(t0, p.i, p.i + p.n); p.at.addUpdateRange(p.i, p.n); p.at.needsUpdate = true; }
    for (const i of D.items) if (i.t0 === NEVER && Math.hypot(i.c.x - x, i.c.z - z) < WIDE + 1.6) i.t0 = c; for (const b of D.boxes) if (b[0] === NEVER && off(b[1], x, z) < WIDE - .6) b[0] = c + .3;
    for (const e of this.enemies) if (!e.gone && !D.prey.has(e) && Math.hypot(e.x - x, e.z - z) < (e.isTank ? 5.2 : 4.2)) this.take(e, c);
    if ((D.dug += go) > 1.5) { D.dug = 0; this.dig({ x, z }, 1.6); if (Math.random() < .3 && Math.hypot(x - P.x, z - P.z) > 7) F.blaze(x, .1, z, .7, 7); } for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283; F.fire.emit(x + Math.cos(a) * 2, .2, z + Math.sin(a) * 2, Math.cos(a) * 7, 5 + Math.random() * 9, Math.sin(a) * 7, .5, .16, .03, 4.4, 1.3, 2.8, 1, { grav: 14, drag: .4 }); }
    if ((D.hum -= dt) <= 0) { D.hum = .16; audio.ray(x, z); this.noise(x, z, 40); } if (c > BEAM) this.openHole();
  },
  take(e, t0) { this.doom.prey.set(e, { c: V(e.x, e.y || 0, e.z), k: Math.random(), s: e.isTank ? 1 : e.rig.root.scale.x, t0 }); },
  // The hole opens wide: from now on everything that is left sets off, the nearest first.
  openHole() {
    const D = this.doom, w = this.world, when = (c, k) => D.c + leave(Math.hypot(c.x - D.x, c.z - D.z), k, D.far); if (!D || D.t >= 0) return; D.t = 0; D.far = Math.hypot(w.hx + Math.abs(D.x), w.hz + Math.abs(D.z)) * .85; const all = new Set();
    for (const p of w.pieces) if (!p.gone) { p.gone = true; p.at.array.fill(when(p, Math.random()), p.i, p.i + p.n); all.add(p.at); } for (const a of all) { a.clearUpdateRanges(); a.needsUpdate = true; } for (const i of D.items) if (i.t0 === NEVER) i.t0 = when(i.c, i.k); for (const b of D.boxes) if (b[0] === NEVER) b[0] = when({ x: (b[1].x0 + b[1].x1) / 2, z: (b[1].z0 + b[1].z1) / 2 }, .6) + .1;
    this.fx.shake = Math.max(this.fx.shake, .9); audio.boom(D.x, D.z, 1.2); audio.swallow(END);
  },
  // Something that is not part of the buildings: crates, trucks, signs, parked vehicles.
  pull(o, scene) { this.doom.items.push({ o, scene, t0: NEVER, c: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), k: Math.random(), ax: V(R(1), .6, R(1)).normalize() }); },
  updateDoom(dt) {
    const S = this.show, D = this.doom; if (S) { if (S.upT > 0) { S.upT -= dt * 1.5; for (const m of S.up) { const k = Math.max(0, S.upT), r = m.userData.r * (.3 + .9 * k); m.visible = k > 0; m.scale.set(r, 260, r); m.material.opacity = k; } } if (S.mark.visible) { S.markT += dt; S.mark.scale.setScalar(2 + 9 * Math.max(0, 1 - S.markT / 1.25)); S.mark.material.opacity = .4 + .6 * Math.abs(Math.sin(S.markT * 14)); } }
    if (ENV.glow.value > 0) ENV.glow.value = Math.max(0, ENV.glow.value - dt / 24); if (!D) return; const w = this.world, P = this.player, F = this.fx, ph = w.phys, q = V(), rot = new THREE.Quaternion(); D.c += dt; if (D.t < 0) this.updateBeam(dt); else D.t += dt; uHole.value.set(D.x, TALL, D.z, D.c); P.invuln = Math.max(P.invuln, .5); D.own.cool = Math.max(D.own.cool, .6); const { x, y, z, c } = D, t = Math.max(0, D.t);
    for (const s of [...this.shells]) if (s.enemy) { this.scene.remove(s.m); this.shells.splice(this.shells.indexOf(s), 1); }
    if (!D.burst) {
      // buildings stop being in the way once they have gone
      const gone = D.boxes.filter(b => b[0] < c); if (gone.length) { const out = new Set(gone.map(b => b[1])); D.boxes = D.boxes.filter(b => b[0] >= c); ph.boxes = ph.boxes.filter(b => !out.has(b)); ph.dirty = true; for (const b of out) if (b.prop || b.crush) { const p = b.prop || b.crush, i = w.props.indexOf(p); p.hp = 0; if (i >= 0) w.props.splice(i, 1); } }
      for (const i of D.items) { if (!i.o.visible || i.t0 > c) continue; const u = way(i.c, i.k, i.t0, D, q); i.o.position.copy(q); i.o.quaternion.copy(rot.setFromAxisAngle(i.ax, u * (3 + 7 * i.k))).multiply(i.q); i.o.scale.copy(i.s).multiplyScalar(1.001 - step(.6, 1, u)); if (u >= 1) i.o.visible = false; } for (const [l, k] of D.bulbs) l.intensity = k * (1 - step(.5, 2, t));
      for (const e of [...this.enemies]) {
        if (e.gone) continue; let g = D.prey.get(e); if (!g) { if (D.t < 0) continue; const k = Math.random(); this.take(e, c + Math.max(0, leave(Math.hypot(e.x - x, e.z - z), k, D.far) - t)); continue; } if (c < g.t0) { g.c.set(e.x, e.y || 0, e.z); continue; }
        if (!e.alive) { this.swallowed(e); continue; } e.void = true; e.lift = null; const u = way(g.c, g.k, g.t0, D, q), k = g.s * (1.001 - step(.6, 1, u)); e.x = q.x; e.y = q.y; e.z = q.z; if (e.isTank) { const i = ph.boxes.indexOf(e.box); if (i >= 0) { ph.boxes.splice(i, 1); ph.dirty = true; } e.m.root.position.copy(q); e.m.root.rotation.set(u * 5 * g.k, e.yaw + u * 6, u * 4); e.m.root.scale.setScalar(k); } else e.rig.root.scale.setScalar(k); if (u >= 1) this.swallowed(e);
      }
      const u = t / END, grow = step(0, .5, c) * (1 + 3.6 * step(.2, 3.9, t)) * (t > END - .55 ? Math.max(.04, 1 - step(END - .55, END - .06, t)) : 1), r = 1.35 * grow, k = F.lit; S.column(x, z, D.t < 0 ? 1 + .12 * Math.sin(c * 31) : Math.max(0, 1 - t / .9) + (t > .6 ? .1 * (1 - u) : 0)); S.ball.visible = S.disc.visible = S.rim.visible = true; for (const m of [S.ball, S.disc, S.rim]) { m.position.set(x, y, z); m.scale.setScalar(Math.max(.02, r)); } S.disc.rotation.set(-1.28, .2, 0); S.disc.material.uniforms.t.value = c; S.disc.material.uniforms.a.value = 1 + .5 * u; S.rim.lookAt(this.camera.position);
      S.hoops.forEach((m, i) => { const v = (c * 1.5 + i / 7) % 1; m.visible = t < 1.4; m.position.set(x, 90 * (1 - v), z); m.scale.setScalar(2.4 + 3 * v); m.material.opacity = (1 - t / 1.4) * v; });
      if (t > 0) for (let i = 0; i < 7; i++) { const a = Math.random() * 6.283, d = 8 + Math.random() * 42, v = d / .85, y0 = .3 + Math.random() * 3; if (i < 4) F.fire.emit(x + Math.cos(a) * d, y0, z + Math.sin(a) * d, -Math.cos(a) * v - Math.sin(a) * 15, (y - y0) / .85, -Math.sin(a) * v + Math.cos(a) * 15, .8, .34, .05, 4.4, 1.3, 2.8, 1, { drag: 0 }); else F.smoke.emit(x + Math.cos(a) * d, y0, z + Math.sin(a) * d, -Math.cos(a) * v - Math.sin(a) * 12, (y - y0) / .85, -Math.sin(a) * v + Math.cos(a) * 12, .8, 3.6, .5, .55 * k, .45 * k, .36 * k, .5, { drag: 0 }); }
      F.light(x, y - 4, z, 500 + 900 * u, 0xff7fd0); F.shake = Math.max(F.shake, D.t < 0 ? .07 : .1 + .22 * u); D.sun = 1 - .2 * step(0, 1, c) - .42 * step(.2, 2.4, t); if (t >= END) this.burstHole();
    } else {
      const b = t - END, far = D.far * 1.5; S.flash.visible = b < .8; S.flash.position.set(x, 8, z); S.flash.scale.setScalar(8 + far * 1.1 * Math.sqrt(Math.min(1, b / .5))); S.flash.material.uniforms.a.value = Math.max(0, 1 - b / .8) ** 2; S.wall.visible = b < 1.5; S.wall.position.set(x, 0, z); const r = 4 + far * b / 1.5; S.wall.scale.set(r, 22 - 8 * b, r); S.wall.material.uniforms.a.value = Math.max(0, 1 - b / 1.5) ** 1.3; S.wall.material.uniforms.t.value = t; S.column(x, z, Math.max(0, 1 - b / .5)); D.sun = 1 + 1.6 * Math.max(0, 1 - b / .9);
    }
    const near = [P.tank ? [P.x, (P.y || 0) + 1, P.z, 4.9] : [P.x, P.y + 1, P.z, 1.7], ...(D.own !== P.tank && !D.own.dead && !D.own.hand ? [[D.own.x, (D.own.y || 0) + 1, D.own.z, 4.9]] : []), ...this.hostages.map(h => [h.x, 1, h.z, 1.8])], on = step(0, .3, c) * (1 - step(END + .7, OVER - .2, t)); S.shields.forEach((m, i) => { const s = near[i]; m.visible = !!s; if (s) { m.position.set(s[0], s[1], s[2]); m.scale.setScalar(s[3]); m.material.uniforms.a.value = on * (.8 + .2 * Math.sin(t * 13)); } });
    if (t > OVER) this.endDoom();
  },
  // One man or tank is gone for good.
  swallowed(e) { if (e.alive) { e.called = true; if (e.isTank) { e.alive = false; e.hp = 0; this.onKill(e); } else e.hurt(1e7, true); this.stats.hits++; this.ui.hit(true); } e.gone = true; e.void = false; e.deadT = 0; e.y = 0; if (e.isTank) { e.m.root.visible = false; this.world.phys.remove(e.box); } else e.rig.visible(false); },
  // It bursts. Whatever was not swallowed ends here.
  burstHole() {
    const D = this.doom, w = this.world, S = this.show, F = this.fx, { x, z } = D; D.burst = true; S.ball.visible = S.disc.visible = S.rim.visible = false; S.hoops.forEach(m => m.visible = false); for (const e of [...this.enemies]) if (!e.gone) this.swallowed(e); for (const i of D.items) i.o.visible = false; for (const [l] of D.bulbs) l.intensity = 0;
    w.phys.boxes = w.phys.boxes.filter(b => b.mobile); w.phys.dirty = true; w.props.length = 0; w.static.visible = false; for (const o of loose(w)) o.visible = false; w.flat = true; this.check.y = 0; F.wipe(); this.rubble(); ENV.burn.value.set(x, z, D.far * 1.35, 1); ENV.glow.value = 1;
    F.nuke(x, z, false); F.burstPit({ x, y: TALL * .6, z }); F.shake = 2; audio.boom(x, z, 2); audio.cataclysm(); for (let i = 0; i < 14; i++) { const a = i * 2.4, d = 12 + i / 14 * D.far * .8, p = V(clamp(x + Math.cos(a) * d, -w.hx, w.hx), .5, clamp(z + Math.sin(a) * d, -w.hz, w.hz)); later(this, .12 + d / 75, () => { if (Math.hypot(p.x - this.player.x, p.z - this.player.z) < 9) return; F.explode(p.x, p.y, p.z, 7 + Math.random() * 4); if (i % 3 === 0) audio.boom(p.x, p.z, .8); }); }
    this.ui.level(this); // the small map is empty now
  },
  // What is left: broken stone, slabs and beams where the walls stood, a few fires, burnt ground.
  rubble() {
    const w = this.world, P = this.player, D = new THREE.Object3D(), c = new THREE.Color(), list = [], rough = (g, k, y) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = Math.sin(p.getX(i) * 7.1 + p.getY(i) * 3.7 + p.getZ(i) * 5.3) * k + 1; p.setXYZ(i, p.getX(i) * n, p.getY(i) * n * y, p.getZ(i) * n); } g.computeVertexNormals(); return g; };
    this.rubG ||= [rough(new THREE.DodecahedronGeometry(1, 0), .22, .62), rough(new THREE.BoxGeometry(1.5, .17, 1, 3, 1, 2).toNonIndexed(), .16, 1), new THREE.BoxGeometry(.11, .11, 2.6)]; this.rubM ||= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
    for (const [x0, x1, z0, z1] of w.prints) { const n = clamp(Math.round((x1 - x0 + z1 - z0) * 1.4), 2, 18); for (let i = 0; i < n; i++) list.push([x0 + Math.random() * (x1 - x0) + R(1.4), z0 + Math.random() * (z1 - z0) + R(1.4)]); } while (list.length > 850) list.splice(Math.floor(Math.random() * list.length), 1); for (let i = 0; i < 260; i++) list.push([R(w.hx), R(w.hz)]);
    const kinds = [[], [], []]; for (const q of list) { const r = Math.random(); kinds[r < .66 ? 0 : r < .9 ? 1 : 2].push(q); }
    kinds.forEach((l, k) => { const m = new THREE.InstancedMesh(this.rubG[k].clone(), this.rubM, l.length); l.forEach(([x, z], i) => {
      const near = Math.hypot(x - P.x, z - P.z) < 4, s = near ? .1 : k ? .6 + Math.random() * .7 : .08 + Math.random() ** 2.4 * .62, tip = k ? near ? .05 : k === 2 ? .34 : .24 : .5; D.position.set(x, k ? .07 + s * tip * .3 : s * .14, z); D.rotation.set(R(tip), Math.random() * 6, R(tip), 'YXZ'); D.scale.setScalar(s); D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.setColorAt(i, k === 2 ? c.setHSL(.05, .3, .07 + Math.random() * .06) : c.setHSL(.07, .15, .1 + Math.random() * .2));
    }); m.castShadow = m.receiveShadow = true; w.root.add(m); });
    for (let i = 0; i < 9; i++) { const [x, z] = list[Math.floor(Math.random() * list.length)]; if (Math.hypot(x - P.x, z - P.z) > 6) this.fx.blaze(x, .15, z, .8 + Math.random() * .8, 18 + Math.random() * 14); }
  },
  endDoom() { const D = this.doom; if (!D) return; this.doom = null; this.show.hide(); for (const i of D.items) { i.o.visible = false; if (i.scene) this.scene.remove(i.o); } for (const e of this.enemies) e.void = false; },
  dropDoom() { this.endDoom(); this.show?.hide(); ENV.burn.value.w = 0; ENV.glow.value = 0; },
  dimSun() { const k = this.doom?.sun ?? 1; if (k === 1) return; const w = this.world; w.sun.intensity *= k; this.scene.environmentIntensity *= k; if (w.sky && k < 1) w.sky.material.uniforms.gloom.value = Math.max(w.sky.material.uniforms.gloom.value, 1 - k); },
};

// ---------- the vehicle ----------
const RX = [Math.PI / 2, 0, 0], both = (...z) => z.flatMap(q => [[-1, q], [1, q]]);
export function buildOblivion() {
  const root = new THREE.Group(), b = new Batch(), C = 0x24262c, C2 = 0x3a3d46, K = 0x0d0e11, W = 0xc9ccd4, G = 0xff4fc8;
  b.add('hull', profile([[-3.7, .85], [-3.85, 1.15], [-3.1, 2.0], [-2.4, 2.2], [-1.55, 2.2], [-1.3, 1.5], [3.3, 1.5], [3.65, 1.2], [3.45, .72], [-3.3, .68]], 2.3, .09), [0, 0, 0], C); screen(b, 1.9, [-3.85, 1.15], [-3.1, 2], .7, 0x12060f); b.box('steel', 0, .66, 0, 1.5, .2, 6.5, K);
  for (const s of [-1, 1]) {
    b.box('hull', s * 1.22, 1.28, .9, .2, .5, 4.7, C2, 1, [0, 0, s * -.1]); b.box('glow', s * 1.34, 1.42, .9, .02, .05, 4.5, G); for (let i = 0; i < 5; i++) b.box('paint', s * 1.335, 1.16, -.95 + i * .92, .02, .2, .5, i % 2 ? K : W, 1, [0, 0, s * -.1]); b.box('glass', s * 1.16, 1.82, -2.2, .02, .4, .8, 0x12060f); b.box('steel', s * .76, 1.13, -3.93, .62, .2, .12, K); b.box('glow', s * .76, 1.13, -4.0, .5, .09, .03, 0xffe6f6); b.box('glow', s * .76, 1.02, 3.76, .42, .09, .03, 0xd8241a); b.add('glow', new THREE.BoxGeometry(.035, .035, 1.16), [s * 1.13, 1.66, -3.53], G, [.85, 0, 0]);
    b.cyl('steel', s * .78, 1.95, 2.95, .3, .3, 1.0, C2, 0, 26); b.cyl('glow', s * .78, 2.1, 2.95, .31, .31, .1, G, 0, 26); b.cyl('steel', s * .78, 2.47, 2.95, .2, .28, .08, K, 0, 26); b.cyl('steel', s * 1.02, 2.5, -1.75, .012, .022, 1.2, 0x222226, 0, 6); b.box('steel', s * 1.5, .62, 3.0, .7, .16, .3, K); b.cyl('steel', s * 1.8, .32, 3.0, .07, .07, .64, W, 0, 14); b.cyl('steel', s * 1.8, .04, 3.0, .26, .3, .08, K, 0, 20);
  } b.box('steel', 0, .76, -3.84, 2.3, .28, .2, K); b.box('glow', 0, .76, -3.95, 1.2, .04, .02, G); b.box('steel', 0, 2.3, -1.95, 1.7, .1, .7, K); for (let i = -2; i < 3; i++) b.box('glow', i * .34, 2.34, -2.31, .2, .06, .03, 0xffe6f6); root.add(b.build()); const wh = wheels(root, .64, .48, both(-2.6, -.1, 1.25, 2.6).map(([s, z]) => [s * 1.14, z]), 0xb03a8c);
  const turret = new THREE.Group(); turret.position.set(0, 1.52, 1.25); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .1, 0, 1.0, 1.08, .2, K, 0, 34); t.cyl('glow', 0, .21, 0, .94, .94, .03, G, 0, 34); for (const s of [-1, 1]) { t.add('hull', profile([[-.5, .1], [-.28, 1.3], [.34, 1.3], [.72, .1]], .2, .03), [s * .8, 0, 0], C2); t.cyl('steel', s * .8, 1.05, .02, .2, .2, .3, W, [0, 0, Math.PI / 2], 20); } t.box('steel', -1.12, .5, -.5, .22, .28, .6, K); t.cyl('gun', -1.12, .54, -1.15, .035, .035, 1.0, 0x1a1b1d, RX, 10); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(1.12, .5, -.5); turret.add(barrel); const a = new Batch(); a.box('steel', 0, 0, 0, .24, .3, .5, K); a.cyl('glass', 0, .03, -.26, .1, .1, .04, 0x2a0a20, RX, 20); a.cyl('glow', 0, .03, -.285, .035, .035, .01, G, RX, 12); barrel.add(a.build());
  // two long rails that point at the sky
  const gun = new THREE.Group(); gun.position.set(0, 1.05, .02); gun.rotation.x = .92; turret.add(gun); const g = new Batch(); for (const s of [-1, 1]) { g.add('hull', profile([[-4.6, -.1], [-4.75, .06], [-4.4, .2], [1.1, .28], [1.2, -.26], [-.4, -.28]], .17, .03), [s * .27, 0, 0], C); g.box('steel', s * .175, 0, -1.7, .03, .16, 5.6, W); g.box('glow', s * .372, .02, -1.9, .02, .05, 4.6, G); }
  for (let i = 0; i < 6; i++) { g.add('steel', new THREE.TorusGeometry(.5 - i * .025, .065, 10, 32), [0, 0, .55 - i * .86], i % 2 ? C2 : K); for (const s of [-1, 1]) g.box('steel', s * (.42 - i * .012), 0, .55 - i * .86, .14, .2, .16, W); } g.cyl('steel', 0, 0, 1.25, .5, .42, .5, K, RX, 30); g.cyl('glow', 0, 0, 1.52, .3, .3, .03, G, RX, 26); g.cyl('glow', 0, 0, -1.7, .035, .035, 5.4, 0xffb0e6, RX, 10); gun.add(g.build());
  const rings = [0, 1, 2].map(() => { const h = new Batch(); h.add('glow', new THREE.TorusGeometry(.33, .028, 8, 32), [0, 0, 0], 0xff8fdc); const m = h.build(); gun.add(m); return m; }), tip = new THREE.Object3D(); tip.position.set(0, 0, -4.9); gun.add(tip); let run = 0;
  return { root, turret, barrel, wheels: wh, wr: .64, bz: -.5, tip, tick(q, dt) { const k = clamp(1 - q.cool / q.K.cool, 0, 1); run += dt * (q.idle ? .25 : .35 + 1.5 * k); rings.forEach((m, i) => { const u = (run + i / 3) % 1; m.position.z = .9 - 5.4 * u; m.scale.setScalar(Math.max(.01, (1 - .25 * u) * (.25 + .75 * k) * Math.min(1, u * 8, (1 - u) * 8))); }); gun.position.z = .02 + Math.sin(.92) * (q.kick || 0) * .18; gun.position.y = 1.05 - Math.cos(.92) * (q.kick || 0) * .18; } };
}
