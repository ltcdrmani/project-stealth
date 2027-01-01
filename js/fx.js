// Particles, tracers, muzzle lights, decals and explosions. Everything is pooled.
import * as THREE from 'three';
import { A } from './assets.js';

const vs = `attribute float size,alpha,rot;attribute vec3 tint;varying float vA,vR;varying vec3 vC;uniform float uH;varying float vF;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(900.,size*uH*projectionMatrix[1][1]*.5/max(.1,-p.z));vA=alpha*smoothstep(.3,1.6,-p.z);vR=rot;vC=tint;vF=-p.z;}`;
const fs = `uniform sampler2D map;uniform float uAdd,uFog;uniform vec3 uFogC;varying float vA,vR,vF;varying vec3 vC;
void main(){vec2 q=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);q=mat2(c,-s,s,c)*q*1.25+.5;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)discard;
vec4 t=texture2D(map,q);float a=t.a*vA;float f=1.-exp(-uFog*uFog*vF*vF);vec3 col=vC*mix(.7,1.15,t.r);
if(uAdd>.5){float r=length(gl_PointCoord-.5)*2.;a=mix(a,vA*exp(-r*r*5.),.5);gl_FragColor=vec4(col*a*(1.-f),1.);}else gl_FragColor=vec4(mix(col,uFogC,f),a);}`;

class Points {
  constructor(scene, n, add) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 }));
    const g = this.g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['tint', 3], ['size', 1], ['alpha', 1], ['rot', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: add ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { map: { value: A.tex.smoke }, uAdd: { value: add ? 1 : 0 }, uH: { value: 800 }, uFog: { value: .005 }, uFogC: { value: new THREE.Color() } } });
    this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = add ? 6 : 5; scene.add(this.o);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, o = {}) { Object.assign(this.p[this.i = (this.i + 1) % this.n], { x, y, z, vx, vy, vz, life, max: life, s0, s1, r, g, b, a, rot: Math.random() * 6.3, vr: (Math.random() - .5) * 1.2, grav: 0, drag: 1.2, fade: .12, ...o }); }
  update(dt) {
    const at = this.g.attributes, P = at.position.array, T = at.tint.array, S = at.size.array, Al = at.alpha.array, R = at.rot.array;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i]; if (p.life <= 0) { S[i] = 0; Al[i] = 0; continue; }
      p.life -= dt; const t = 1 - Math.max(0, p.life) / p.max, d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .03 && p.grav) { p.y = .03; p.vy *= -.3; } p.rot += p.vr * dt;
      P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; T[i * 3] = p.r; T[i * 3 + 1] = p.g; T[i * 3 + 2] = p.b; S[i] = p.s0 + (p.s1 - p.s0) * Math.sqrt(t); Al[i] = p.a * Math.min(1, t / p.fade) * (1 - t) ** 1.2; R[i] = p.rot;
    }
    for (const k in at) at[k].needsUpdate = true;
  }
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), WHITE = new THREE.Color(1, 1, 1), COL = new THREE.Color(), M0 = new THREE.Matrix4(), P0 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), S0 = new THREE.Vector3(), E0 = new THREE.Euler(), ZAX = new THREE.Vector3(0, 0, 1);
const R = (a = 1) => (Math.random() - .5) * 2 * a;

export class FX {
  constructor(scene) {
    this.scene = scene; this.smoke = new Points(scene, 700, false); this.fire = new Points(scene, 500, true); this.shake = 0; this.emitters = [];
    this.lights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffb060, 0, 26, 1.7); scene.add(l); return l; }); this.li = 0;
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0, -.5); this.tr = Array.from({ length: 40 }, () => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.6, 1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; scene.add(m); return { m, t: 0 }; }); this.ti = 0;
    this.scorch = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: A.tex.smoke, color: 0x0b0908, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.visible = false; scene.add(m); return m; }); this.si = 0;
    // solid bits: splinters, shards and spent cartridges
    this.bits = Array.from({ length: 150 }, () => ({ t: 0 })); this.bi = 0; this.bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .6, metalness: .2 }), 150); this.bm.frustumCulled = false; this.bm.castShadow = true; for (let i = 0; i < 150; i++) { this.bm.setMatrixAt(i, ZERO); this.bm.setColorAt(i, WHITE); } scene.add(this.bm);
    this.ringsP = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xcfc4b4, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return { m, t: 0 }; }); this.ri = 0;
    this.holes = new THREE.InstancedMesh(new THREE.CircleGeometry(.045, 9), new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 90); this.holes.frustumCulled = false; this.hi = 0; for (let i = 0; i < 90; i++) this.holes.setMatrixAt(i, ZERO); scene.add(this.holes);
    this.dust = 0; this.lit = .9;
  }
  setScene(T) { for (const s of [this.smoke, this.fire]) { s.m.uniforms.uFog.value = T.fd; s.m.uniforms.uFogC.value.set(T.fog); s.p.forEach(p => p.life = 0); } this.fogC = new THREE.Color(T.fog); this.lit = { night: .16, sunset: .6, fire: .5 }[T.sky] ?? 1; this.scorch.forEach(m => m.visible = false); this.emitters = []; this.shake = 0; for (const b of this.bits) b.t = 0; for (let i = 0; i < 150; i++) this.bm.setMatrixAt(i, ZERO); this.bm.instanceMatrix.needsUpdate = true; for (let i = 0; i < 90; i++) this.holes.setMatrixAt(i, ZERO); this.holes.instanceMatrix.needsUpdate = true; }
  // Marks on walls and ground that are no longer there.
  wipe() { for (let i = 0; i < 90; i++) this.holes.setMatrixAt(i, ZERO); this.holes.instanceMatrix.needsUpdate = true; this.scorch.forEach(m => m.visible = false); }
  bit(x, y, z, vx, vy, vz, sx, sy, sz, r, g, b, life = 4) { const i = this.bi = (this.bi + 1) % 150; Object.assign(this.bits[i], { x, y, z, vx, vy, vz, sx, sy, sz, a: Math.random() * 6, b: Math.random() * 6, w: 8 + Math.random() * 14, t: life }); this.bm.setColorAt(i, COL.setRGB(r, g, b)); this.bm.instanceColor.needsUpdate = true; }
  debris(x, y, z, n, v, c) { for (let i = 0; i < n; i++) { const s = .04 + Math.random() * .13; this.bit(x + R(.4), y + R(.3), z + R(.4), R(v), 2 + Math.random() * v * 1.3, R(v), s * (1 + Math.random() * 2.5), s * .5, s, c[0] * (.6 + Math.random() * .7), c[1] * (.6 + Math.random() * .7), c[2] * (.6 + Math.random() * .7), 3 + Math.random() * 3); } }
  casing(p, r) { this.bit(p.x, p.y, p.z, r.x * (1.6 + Math.random()), 1.8 + Math.random(), r.z * (1.6 + Math.random()), .012, .012, .04, .85, .6, .22, 3); }
  hole(p, n) { if (this.cam && p.distanceTo(this.cam) > 60) return; const i = this.hi = (this.hi + 1) % 90; Q0.setFromUnitVectors(ZAX, n); this.holes.setMatrixAt(i, M0.compose(P0.copy(p).addScaledVector(n, .006), Q0, S0.setScalar(.6 + Math.random() * .6))); this.holes.instanceMatrix.needsUpdate = true; }
  light(x, y, z, i, c = 0xffb060) { const l = this.lights[this.li = (this.li + 1) % 3]; l.position.set(x, y, z); l.intensity = i; l.color.set(c); }
  puff(x, y, z, n, s, life, a, c = [.62, .52, .4], up = .5, sp = .8) { const k = this.lit; for (let i = 0; i < n; i++) this.smoke.emit(x + R(.15), y + R(.1), z + R(.15), R(sp), up * Math.random(), R(sp), life * (.7 + Math.random() * .6), s * .35, s, c[0] * k, c[1] * k, c[2] * k, a); }
  muzzle(p, d, big = 1) {
    for (let i = 0; i < 4; i++) this.fire.emit(p.x + d.x * i * .07 * big, p.y + d.y * i * .07 * big, p.z + d.z * i * .07 * big, d.x * 2, d.y * 2, d.z * 2, .055, .26 * big * (1 - i * .16), .4 * big * (1 - i * .16), 5, 2.9, 1.1, 1, { fade: .01 });
    this.puff(p.x + d.x * .2, p.y, p.z + d.z * .2, 1, .55 * big, .7, .16, [.7, .68, .64], .5, .3); this.light(p.x + d.x * .4, p.y + .1, p.z + d.z * .4, 26 * big);
  }
  // A beam from a satellite: a bright column with a burning foot. Call it every step; it fades by itself.
  sky(x, z) {
    if (!this.sk) { const g = new THREE.CylinderGeometry(1, 1, 150, 28, 1, true).translate(0, 75, 0), d = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); this.sk = [[g, .55, [5, 3.4, 2.2]], [g, 1.3, [1.3, .4, .12]], [g, 2.5, [.26, .06, .02]], [d, 4.6, [1.8, .5, .14]]].map(([g, r, c]) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.userData.r = r; m.frustumCulled = false; this.scene.add(m); return m; }); }
    this.skT = 1; for (const m of this.sk) m.position.set(x, m === this.sk[3] ? .09 : 0, z); const k = this.lit; for (let i = 0; i < 3; i++) this.fire.emit(x + R(3.5), .3, z + R(3.5), R(7), 3 + Math.random() * 9, R(7), .35 + Math.random() * .4, .3, .05, 7, 3, .9, 1, { grav: 9, fade: .01 }); this.fire.emit(x + R(3), .6, z + R(3), R(2), 5, R(2), .4, 1.6, 3.2, 4, 1.4, .35, .6, { drag: 1 });
    if (Math.random() < .5) { const a = Math.random() * 6.283; this.smoke.emit(x + Math.cos(a) * 3, .4, z + Math.sin(a) * 3, Math.cos(a) * 9, 1.2, Math.sin(a) * 9, 1.6, 1.4, 5, .4 * k, .32 * k, .25 * k, .45, { drag: 1.8 }); } if (Math.random() < .12) { const m = this.scorch[this.si = (this.si + 1) % 14]; m.position.set(x, .02 + this.si * .001, z); m.scale.setScalar(5.5); m.rotation.y = Math.random() * 6; m.visible = true; } this.light(x, 3, z, 150, 0xffa060); this.shake = Math.max(this.shake, .16);
  }
  orb() { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(.32, 20, 14), new THREE.MeshBasicMaterial({ color: 0, fog: false })), r = new THREE.Mesh(new THREE.TorusGeometry(.5, .05, 8, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.2, 9), fog: false })); g.add(m, r); return g; }
  // The black hole: a dark ball, a spinning disc of light, and dust drawn in. u runs from 0 to 1.
  pit(h, u) {
    if (!this.pt) { const add = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }), ring = (a, b) => { const g = new THREE.RingGeometry(a, b, 72, 6), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const q = 1 - (Math.hypot(p.getX(i), p.getY(i)) - a) / (b - a), w = .55 + .45 * Math.sin(Math.atan2(p.getY(i), p.getX(i)) * 3 + q * 5), v = q * q * w; c.push(v, v, v); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
      const g = this.pt = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(1.25, 36, 24), new THREE.MeshBasicMaterial({ color: 0, fog: false })); this.ptD = new THREE.Mesh(ring(1.3, 5.2), add([1.7, .65, 2.8])); this.ptH = new THREE.Mesh(ring(1.24, 1.6), add([2.6, 1.5, 2.4])); g.add(ball, this.ptD, this.ptH); this.scene.add(g); }
    this.ptT = .1; const s = Math.max(.02, Math.min(1, u * 5) * (u > .86 ? Math.max(.02, (1 - u) / .14) : 1)) * (1 + .5 * u); this.pt.visible = true; this.pt.position.set(h.x, h.y, h.z); this.pt.scale.setScalar(s); this.ptD.rotation.set(-1.25, .22, h.t * 9); this.ptH.lookAt(this.cam || h); const k = this.lit;
    for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283, d = 5 + Math.random() * 14, v = d / .55, y = .2 + Math.random() * 1.5; this.fire.emit(h.x + Math.cos(a) * d, y, h.z + Math.sin(a) * d, -Math.cos(a) * v - Math.sin(a) * 7, (h.y - y) / .55, -Math.sin(a) * v + Math.cos(a) * 7, .52, .2, .04, 2.6, 1.1, 5, 1, { drag: 0 }); if (i < 2) this.smoke.emit(h.x + Math.cos(a) * d, y, h.z + Math.sin(a) * d, -Math.cos(a) * v - Math.sin(a) * 5, (h.y - y) / .55, -Math.sin(a) * v + Math.cos(a) * 5, .5, 1.8, .3, .55 * k, .44 * k, .34 * k, .5, { drag: 0 }); } this.light(h.x, h.y, h.z, 60, 0xa060ff);
  }
  burstPit(h) { this.explode(h.x, h.y - .6, h.z, 9); for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, b = Math.random() * 2 - .6, v = 16 + Math.random() * 18; this.fire.emit(h.x, h.y, h.z, Math.cos(a) * v, b * 12, Math.sin(a) * v, .5 + Math.random() * .5, .34, .04, 4, 1.6, 8, 1, { drag: 1.4 }); } this.light(h.x, h.y + 1, h.z, 1100, 0xb070ff); this.shake = 1; }
  // Lightning: a crooked line of thin glowing pieces.
  bolt(a, b, w = 1) {
    if (!this.bl) { this.bl = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 5.6, 11), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 220); this.bl.frustumCulled = false; this.bs = Array.from({ length: 220 }, () => ({ t: 0 })); this.bk = 0; for (let i = 0; i < 220; i++) this.bl.setMatrixAt(i, ZERO); this.scene.add(this.bl); }
    const L = a.distanceTo(b), n = Math.max(3, Math.min(14, Math.round(L / 1.7))); let p = a.clone(); for (let k = 1; k <= n; k++) { const q = a.clone().lerp(b, k / n), j = k < n ? Math.min(.75, L * .06) : 0; q.x += R(j); q.y += R(j); q.z += R(j); const s = this.bs[this.bk = (this.bk + 1) % 220]; s.t = 1; s.w = w; s.a = p; s.b = q; p = q; if (k < n && Math.random() < .22) { const e = this.bs[this.bk = (this.bk + 1) % 220]; e.t = .8; e.w = w * .5; e.a = q; e.b = q.clone().add(new THREE.Vector3(R(1.3), R(1.1), R(1.3))); } }
    for (let k = 0; k < 7; k++) this.fire.emit(b.x, b.y, b.z, R(5), 1 + Math.random() * 4, R(5), .25 + Math.random() * .25, .09, .02, 1.5, 3, 7, 1, { grav: 9 });
  }
  // The giant missile lands: a ball of light, a wave of dust and a mushroom of smoke.
  nuke(x, z, ball = true) {
    if (!this.nb) { this.nb = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6, 3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.nb.visible = false; this.scene.add(this.nb); }
    this.explode(x, .8, z, 15); this.nk = { x, z, t: 0, ball }; this.nb.position.set(x, 1.5, z); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, v = 26 + Math.random() * 7, k = this.lit; this.smoke.emit(x + Math.cos(a) * 2, .8, z + Math.sin(a) * 2, Math.cos(a) * v, .8, Math.sin(a) * v, 2 + Math.random(), 2.5, 8, .62 * k, .5 * k, .37 * k, .5, { drag: 1.5 }); } this.shake = 1.5; this.light(x, 9, z, 2600, 0xffc27a);
  }
  // A bright straight beam that fades.
  beam(a, b) { if (!this.bmA) { const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, -.5); this.bmA = [[.05, [7, 9, 12]], [.17, [.7, 2.2, 5]]].map(([r, c]) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.userData.r = r; m.frustumCulled = false; this.scene.add(m); return m; }); }
    const L = a.distanceTo(b), q = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(.01, 1, .01)); this.beamT = 1; for (const m of this.bmA) { m.position.copy(a); m.quaternion.setFromRotationMatrix(q); m.scale.set(m.userData.r, m.userData.r, L); m.visible = true; } for (let k = 0; k < 26; k++) { const u = Math.random(); this.fire.emit(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u, R(1.2), R(1.2), R(1.2), .35 + Math.random() * .3, .16, .02, 1.2, 3, 6, 1); } this.light(a.x, a.y, a.z, 40, 0x7fd0ff); }
  tracer(a, b, col) { const t = this.tr[this.ti = (this.ti + 1) % this.tr.length], L = a.distanceTo(b); t.a = a.clone(); t.d = b.clone().sub(a).normalize(); t.L = L; t.s = Math.min(1, L * .3); t.t = 1; t.m.visible = true; t.m.lookAt(0, 0, 0); t.m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(.01, 1, .01))); t.m.material.color.setRGB(...(col || [6, 3.6, 1.5])); }
  impact(p, kind = 'dust') {
    if (kind === 'blood') { for (let i = 0; i < 5; i++) this.smoke.emit(p.x, p.y, p.z, R(1.1), .4 + R(.7), R(1.1), .4, .07, .3, .2 * this.lit + .04, .012, .01, .75, { grav: 4 }); return; }
    if (kind === 'metal') { for (let i = 0; i < 7; i++) this.fire.emit(p.x, p.y, p.z, R(4), 1 + Math.random() * 3, R(4), .3, .05, .02, 6, 3.6, 1.4, 1, { grav: 9, fade: .01 }); return; }
    this.puff(p.x, p.y, p.z, 3, .75, .8, .42, [.66, .54, .4], 1.4, .5); for (let i = 0; i < 3; i++) this.smoke.emit(p.x, p.y, p.z, R(1.6), 1 + Math.random() * 2.4, R(1.6), .5, .05, .05, .3 * this.lit, .24 * this.lit, .17 * this.lit, 1, { grav: 9, fade: .01 });
  }
  explode(x, y, z, r = 5) {
    const s = r / 5, k = this.lit; this.fire.emit(x, y + .6 * s, z, 0, 0, 0, .1, 6 * s, 9 * s, 5, 3.4, 1.9, .9, { fade: .01, drag: 0 }); this.debris(x, y + .4, z, 13, 8 * s, [.13, .11, .09]); if (y < 4) { const q = this.ringsP[this.ri = (this.ri + 1) % 5]; q.t = 1; q.s = 6.5 * s; q.m.position.set(x, .12, z); q.m.visible = true; }
    for (let i = 0; i < 16; i++) this.fire.emit(x + R(.6 * s), y + Math.random() * s, z + R(.6 * s), R(5 * s), 1 + Math.random() * 5 * s, R(5 * s), .35 + Math.random() * .4, 1.2 * s, 3.8 * s, 4, 1.5, .35, .9, { drag: 3, fade: .03 });
    for (let i = 0; i < 26; i++) this.fire.emit(x, y + .3, z, R(13 * s), 3 + Math.random() * 11 * s, R(13 * s), .7 + Math.random() * .7, .1, .04, 6, 2.6, .8, 1, { grav: 13, drag: .5, fade: .01 });
    for (let i = 0; i < 22; i++) { const g = .05 + Math.random() * .09; this.smoke.emit(x + R(s), y + .5 + Math.random() * s, z + R(s), R(3 * s), 1.4 + Math.random() * 3.4 * s, R(3 * s), 2 + Math.random() * 2.4, 1.3 * s, 6 * s, g + .1 * k, g + .08 * k, g + .06 * k, .8, { drag: 1.5, fade: .06 }); }
    for (let i = 0; i < 18; i++) { const a = Math.random() * 6.3, v = 7 * s; this.smoke.emit(x, .25, z, Math.cos(a) * v, .4, Math.sin(a) * v, 1.4 + Math.random(), .8, 3.6 * s, .6 * k, .48 * k, .35 * k, .4, { drag: 2 }); }
    this.light(x, y + 1.8, z, 420 * s); if (y < 2) { const m = this.scorch[this.si = (this.si + 1) % 14]; m.position.set(x, .02 + this.si * .001, z); m.scale.setScalar(r * 1.25); m.rotation.y = Math.random() * 6; m.visible = true; }
    const c = this.cam; if (c) this.shake = Math.max(this.shake, Math.min(1.1, 9 * s / (4 + Math.hypot(x - c.x, z - c.z))));
  }
  blaze(x, y, z, s = 1, life = Infinity, smokeC) { const e = { x, y, z, s, life, t: 0, smokeC }; this.emitters.push(e); return e; }
  update(dt, cam, wind = .5) {
    if (this.beamT > 0) { this.beamT -= dt * 3.6; for (const m of this.bmA) { m.material.opacity = Math.max(0, this.beamT); const r = m.userData.r * (.4 + .6 * Math.max(0, this.beamT)); m.scale.x = m.scale.y = r; m.visible = this.beamT > 0; } }
    if (this.bl) { for (let i = 0; i < 220; i++) { const s = this.bs[i]; if (s.t <= 0) continue; s.t -= dt * 7; if (s.t <= 0) { this.bl.setMatrixAt(i, ZERO); continue; } const w = .035 * s.w * s.t, L = s.a.distanceTo(s.b); this.bl.setMatrixAt(i, M0.lookAt(s.a, s.b, new THREE.Vector3(.01, 1, .01)).scale(S0.set(w, w, L)).setPosition(P0.copy(s.a).lerp(s.b, .5))); } this.bl.instanceMatrix.needsUpdate = true; }
    if (this.nk) { const q = this.nk, k = this.lit; q.t += dt; const u = q.t; this.nb.visible = q.ball && u < .75; if (u < .75) { this.nb.scale.setScalar(3 + 17 * Math.sqrt(u / .75)); this.nb.material.opacity = (1 - u / .75) ** 1.6; } if (u < 1.1) for (let i = 0; i < 3; i++) this.fire.emit(q.x + R(3.5), 1 + Math.random() * 3 + u * 11, q.z + R(3.5), R(3), 8, R(3), .7, 5, 9, 3.4, 1.2, .28, .7, { drag: 1 });
      if (u < 2.6) { for (let i = 0; i < 2; i++) { const g = .1 + .12 * k + Math.random() * .05; this.smoke.emit(q.x + R(1.8), 1 + Math.min(17, u * 9) * Math.random(), q.z + R(1.8), R(.8), 5, R(.8), 3.4, 3.5, 7.5, g, g * .86, g * .74, .75, { drag: .9 }); } if (u > .7) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, g = .13 + .16 * k; this.smoke.emit(q.x + Math.cos(a) * 2, 15 + R(1.4), q.z + Math.sin(a) * 2, Math.cos(a) * 7, 1.6, Math.sin(a) * 7, 4, 4, 9, g * 1.15, g * .92, g * .74, .8, { drag: 1.1 }); } } else this.nk = null; }
    if (this.skT > 0) { this.skT -= dt * 5; const u = Math.max(0, this.skT), w = .88 + Math.random() * .2; for (const m of this.sk) { m.visible = u > 0; m.material.opacity = u * (m === this.sk[3] ? .5 : 1); const r = m.userData.r * (.35 + .65 * u) * w; m.scale.set(r, 1, r); } }
    if (this.ptT > 0 && (this.ptT -= dt) <= 0) this.pt.visible = false;
    this.cam = cam;
    for (const e of this.emitters) { e.life -= dt; e.t -= dt; if (e.t > 0 || Math.hypot(e.x - cam.x, e.z - cam.z) > 130) continue; e.t = .075; const s = e.s;
      if (e.smokeC) { const c = e.smokeC; this.smoke.emit(e.x + R(.1), e.y, e.z + R(.1), R(.3) + wind, 1.5 + Math.random(), R(.3), 3.4, .35, 3.0, c[0] * (.3 + this.lit * .7), c[1] * (.3 + this.lit * .7), c[2] * (.3 + this.lit * .7), .6, { drag: .3 }); continue; }
      this.fire.emit(e.x + R(.5 * s), e.y + R(.15), e.z + R(.5 * s), R(.3), 1.4 + Math.random() * 1.6 * s, R(.3), .5 + Math.random() * .35, 1.1 * s, .35 * s, 3.6, 1.25, .28, .8, { drag: .4 });
      if (Math.random() < .5) { const g = .035 + .06 * this.lit; this.smoke.emit(e.x + R(.3), e.y + s, e.z + R(.3), wind + R(.3), 1.9, R(.3), 4.5, .9 * s, 5 * s, g, g, g, .62, { drag: .15 }); } }
    this.emitters = this.emitters.filter(e => e.life > 0);
    if (this.dust && Math.random() < this.dust * dt * 60) { const f = this.fogC, a = Math.random() * 6.3, d = 4 + Math.random() * 26; this.smoke.emit(cam.x + Math.cos(a) * d - 6, .4 + Math.random() * 5, cam.z + Math.sin(a) * d, this.dust * 9 + 1, R(.3), R(.6), 3.5, 3, 9, f.r, f.g, f.b, .1 + .16 * this.dust, { drag: 0, fade: .4 }); }
    let live = false; for (let i = 0; i < 150; i++) { const b = this.bits[i]; if (b.t <= 0) continue; live = true; b.t -= dt; if (b.t <= 0) { this.bm.setMatrixAt(i, ZERO); continue; } b.vy -= 12 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .03) { b.y = .03; b.vy *= -.35; b.vx *= .55; b.vz *= .55; b.w *= .5; if (Math.abs(b.vy) < .4) { b.vy = 0; b.w = 0; } } b.a += b.w * dt; b.b += b.w * .7 * dt; const k = Math.min(1, b.t * 2); this.bm.setMatrixAt(i, M0.compose(P0.set(b.x, b.y, b.z), Q0.setFromEuler(E0.set(b.a, b.b, 0)), S0.set(b.sx * k, b.sy * k, b.sz * k))); } if (live) this.bm.instanceMatrix.needsUpdate = true;
    for (const q of this.ringsP) if (q.t > 0) { q.t -= dt * 2.6; const u = 1 - Math.max(0, q.t); q.m.scale.setScalar(.5 + q.s * Math.sqrt(u)); q.m.material.opacity = .3 * (1 - u) ** 1.5 * (.3 + .7 * this.lit); if (q.t <= 0) q.m.visible = false; }
    this.smoke.update(dt); this.fire.update(dt); for (const l of this.lights) l.intensity *= Math.exp(-dt * 17); this.shake *= Math.exp(-dt * 4.5);
    for (const t of this.tr) { if (!t.m.visible) continue; t.s += dt * 190; const len = Math.min(3.2, t.L * .5), e = Math.min(t.L, t.s); if (t.s - len > t.L) { t.m.visible = false; continue; } const b = Math.max(0, t.s - len); t.m.position.copy(t.a).addScaledVector(t.d, b); const near = Math.min(1, t.m.position.distanceTo(cam) / 12), w = .004 + .01 * near; t.m.material.opacity = .25 + .75 * near; t.m.scale.set(w, w, Math.max(.05, e - b)); }
  }
}
