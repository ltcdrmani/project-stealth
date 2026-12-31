// Four more powerful vehicles: a drill tank, a freezing truck, a meteor caller and a flying saucer. All point along -Z.
import * as THREE from 'three';
import { Batch, boxGeo } from './assets.js';
import { profile, wheels, screen } from './vehicles.js';

const V = (x, y) => new THREE.Vector2(x, y), RX = [Math.PI / 2, 0, 0], RZ = [0, 0, Math.PI / 2], both = (...z) => z.flatMap(q => [[-1, q], [1, q]]);
function tracks(b, x, L, R, cy, w, n, col, hub, lamp) {
  const per = 4 * L + 2 * Math.PI * R, shoe = new THREE.BoxGeometry(w, .08, per / n * .82);
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) { let d = i / n * per, z, y, a; if (d < 2 * L) { z = -L + d; y = cy + R; a = 0; } else if (d < 2 * L + Math.PI * R) { a = (d - 2 * L) / R; z = L + Math.sin(a) * R; y = cy + Math.cos(a) * R; } else if (d < 4 * L + Math.PI * R) { z = L - (d - 2 * L - Math.PI * R); y = cy - R; a = Math.PI; } else { a = Math.PI + (d - 4 * L - Math.PI * R) / R; z = -L + Math.sin(a) * R; y = cy + Math.cos(a) * R; } b.add('steel', shoe, [s * x, y, z], i % 2 ? 0x2b2926 : 0x3a3733, [a, 0, 0]); }
    for (let i = 0; i < 5; i++) { const z = -L * .92 + i * L * .46; b.cyl('steel', s * x, cy - .03, z, R * .8, R * .8, w * .7, hub, RZ, 24); b.cyl('steel', s * (x + w * .37), cy - .03, z, R * .28, R * .28, .05, lamp, RZ, 14); }
  }
}

// A drill tank: the drill grinds through tanks, and its hammer sends a wave through the ground.
export function buildQuake() {
  const root = new THREE.Group(), b = new Batch(), C = 0x8c3222, C2 = 0x2c2a29, K = 0x161514, Y = 0xd8a62a;
  tracks(b, 1.45, 2.4, .56, .6, .66, 62, 0x4a4540, Y); b.add('hull', profile([[-2.7, .7], [-2.75, 1.5], [-2.1, 1.95], [2.5, 1.85], [2.95, 1.4], [2.8, .62]], 2.1, .08), [0, 0, 0], C); screen(b, 1.5, [-2.75, 1.5], [-2.1, 1.95], .75);
  for (const s of [-1, 1]) { b.box('hull', s * 1.45, 1.3, 0, .8, .1, 5.7, C2); for (let i = 0; i < 6; i++) b.box('paint', s * 1.86, 1.3, -2.3 + i * .92, .03, .13, .46, i % 2 ? K : Y); b.box('glow', s * .8, 1.62, -2.72, .26, .16, .04, 0xfff2d0); b.box('glow', s * .7, 1.45, 2.96, .36, .1, .03, 0xd8241a); b.cyl('steel', s * .8, 2.25, 2.1, .1, .12, .9, 0x4a443c, 0, 14); b.cyl('steel', s * .72, 1.15, -2.95, .1, .1, .9, 0xb8b2a4, RX, 12); }
  b.cyl('steel', 0, 1.15, -3.0, 1.0, 1.0, .5, K, RX, 34); b.cyl('steel', 0, 1.15, -3.2, 1.16, 1.16, .16, Y, RX, 34); root.add(b.build());
  const drill = new THREE.Group(); drill.position.set(0, 1.15, -3.3); root.add(drill); const d = new Batch(); d.add('steel', new THREE.ConeGeometry(1.08, 2.7, 34), [0, 0, -1.35], 0x5e6165, [-Math.PI / 2, 0, 0]); for (let i = 0; i < 74; i++) { const u = i / 74, a = i * .36, r = 1.08 * (1 - u) + .03; d.box('steel', Math.cos(a) * r, Math.sin(a) * r, -2.7 * u, .22 * (1.15 - u), .3 * (1.15 - u), .16, i % 4 ? 0x9a9ea2 : Y, 1, [0, 0, a]); } drill.add(d.build());
  const turret = new THREE.Group(); turret.position.set(0, 1.9, .5); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .1, 0, .95, 1.05, .2, K, 0, 30); t.add('hull', profile([[-.9, .15], [-.75, .75], [.7, .85], [1.05, .15]], 1.5, .07), [0, 0, 0], C); for (const s of [-1, 1]) { t.box('hull', s * .92, .5, .1, .24, .6, 1.1, C2); t.box('paint', s * 1.05, .5, .1, .02, .1, .9, Y); } turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .5, -.7); turret.add(barrel); const g = new Batch(); g.cyl('steel', 0, 0, -.5, .34, .4, 1.0, 0x3a3835, RX, 26); g.cyl('steel', 0, 0, -1.15, .2, .2, .9, 0xb8b2a4, RX, 22); g.cyl('steel', 0, 0, -1.75, .5, .42, .42, K, RX, 26); g.cyl('steel', 0, 0, -1.98, .44, .44, .06, Y, RX, 26); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; g.cyl('steel', Math.cos(a) * .32, Math.sin(a) * .32, -.95, .045, .045, 1.2, 0x9a6a30, RX, 8); } barrel.add(g.build());
  return { root, turret, barrel, bz: -.7, tick(q, dt) { drill.rotation.z -= dt * (1.2 + Math.abs(q.speed) * 1.6 + (q.kick || 0) * 14) * (q.idle ? .15 : 1); } };
}

// A tanker full of cold. Whoever its breath touches turns to ice.
export function buildGlacier() {
  const root = new THREE.Group(), b = new Batch(), C = 0xdfe7ea, C2 = 0x3f6d86, K = 0x182026, G = 0x8fe0ff;
  b.add('hull', profile([[-3.4, .82], [-3.55, 1.1], [-3.1, 2.0], [-2.5, 2.3], [-1.5, 2.3], [-1.3, 1.5], [3.1, 1.5], [3.25, 1.2], [3.1, .72], [-3.0, .68]], 2.05, .08), [0, 0, 0], C); screen(b, 1.75, [-3.55, 1.1], [-3.1, 2], .74, 0x0e1a22); b.box('steel', 0, .66, 0, 1.4, .2, 5.8, K);
  for (const s of [-1, 1]) {
    b.cyl('paint', s * .56, 2.02, 1.75, .5, .5, 2.5, C, RX, 30); for (const z of [.75, 1.75, 2.75]) b.cyl('steel', s * .56, 2.02, z, .525, .525, .1, C2, RX, 30); for (const z of [.5, 3.0]) b.add('paint', new THREE.SphereGeometry(.5, 26, 12), [s * .56, 2.02, z], C, [0, 0, 0], [1, 1, .45]); b.box('glow', s * 1.05, 2.05, 1.75, .03, .07, 2.0, G);
    b.box('glass', s * 1.05, 1.85, -2.1, .02, .42, .8, 0x0e1a22); b.box('hull', s * 1.08, 1.25, .5, .2, .4, 4.4, C2); b.box('glow', s * .68, 1.18, -3.56, .4, .12, .03, 0xe8f8ff); b.box('glow', s * .7, 1.15, 3.24, .36, .1, .03, 0xd8241a); for (let i = 0; i < 6; i++) b.add('glass', new THREE.ConeGeometry(.045, .34 + (i * 7 % 3) * .1, 7), [s * (1.12), .9, -1.2 + i * .62], 0xbfeaff, [Math.PI, 0, 0]);
  } root.add(b.build()); const W = wheels(root, .62, .46, both(-2.3, .7, 2.2).map(([s, z]) => [s * 1.08, z]), 0x8fb8cc);
  const turret = new THREE.Group(); turret.position.set(0, 2.32, -.35); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .02, 0, .62, .72, .5, K, 0, 30); t.add('hull', profile([[-.8, .15], [-.6, .7], [.55, .75], [.8, .15]], 1.1, .06), [0, 0, 0], C); for (const s of [-1, 1]) t.box('glow', s * .58, .42, 0, .03, .09, .9, G); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .45, -.55); turret.add(barrel); const g = new Batch(); g.cyl('steel', 0, 0, -.45, .2, .28, .9, C2, RX, 26); g.add('steel', new THREE.CylinderGeometry(.24, .56, .95, 30, 1, true), [0, 0, -1.35], C, RX); g.add('steel', new THREE.TorusGeometry(.56, .05, 10, 34), [0, 0, -1.83], C2); g.cyl('glow', 0, 0, -1.0, .2, .2, .04, G, RX, 24); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.add('glass', new THREE.ConeGeometry(.06, .5 + (i % 3) * .14, 7), [Math.cos(a) * .58, Math.sin(a) * .58, -2.0], 0xc8f0ff, [-Math.PI / 2, 0, 0]); } barrel.add(g.build());
  return { root, turret, barrel, wheels: W, wr: .62, bz: -.55 };
}

// It holds a piece of a star between three claws, and calls its brothers down.
export function buildMeteor() {
  const root = new THREE.Group(), b = new Batch(), C = 0x35302f, C2 = 0x1f1c1c, K = 0x121010, G = 0xff7a26;
  b.add('hull', profile([[-3.5, .85], [-3.65, 1.05], [-2.9, 1.75], [-2.2, 2.0], [-1.4, 2.0], [-1.1, 1.55], [3.0, 1.55], [3.4, 1.2], [3.2, .72], [-3.1, .68]], 2.15, .09), [0, 0, 0], C); screen(b, 1.8, [-3.65, 1.05], [-2.9, 1.75], .66, 0x1c0e06); b.box('steel', 0, .66, 0, 1.4, .2, 6.0, K);
  for (const s of [-1, 1]) { b.box('hull', s * 1.14, 1.32, .5, .22, .42, 5.0, C2, 1, [0, 0, s * -.12]); for (let i = 0; i < 7; i++) b.box('glow', s * 1.27, 1.2 + (i % 2) * .2, -1.6 + i * .72, .02, .035, .62, G, 1, [(i % 2 ? .35 : -.35), 0, 0]); b.box('glow', s * .72, 1.1, -3.6, .5, .08, .03, 0xffe0b0); b.box('glow', s * .7, 1.2, 3.38, .4, .09, .03, 0xd8241a); b.cyl('steel', s * .9, 1.9, 2.75, .12, .15, .8, 0x4a3a30, 0, 14); }
  root.add(b.build()); const W = wheels(root, .62, .46, both(-2.45, -1.05, 1.3, 2.65).map(([s, z]) => [s * 1.1, z]), 0xb5581c);
  const turret = new THREE.Group(); turret.position.set(0, 1.56, .95); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .1, 0, 1.0, 1.12, .2, K, 0, 34); t.cyl('steel', 0, .3, 0, .62, .85, .3, 0x4a3f3a, 0, 30); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .35, 0); turret.add(barrel); const g = new Batch(); for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 6, q = (r, y, h, tilt, w) => g.add('hull', new THREE.BoxGeometry(w, h, .3).rotateX(tilt).rotateY(-a + Math.PI / 2), [Math.cos(a) * r, y, Math.sin(a) * r], i ? C : C2); q(.95, .35, 1.0, .75, .34); q(1.18, 1.05, .9, .02, .3); q(.98, 1.72, .8, -.55, .24); g.add('glow', new THREE.SphereGeometry(.07, 12, 8), [Math.cos(a) * .76, 2.05, Math.sin(a) * .76], G); } barrel.add(g.build());
  const core = new THREE.Group(); core.position.y = 1.15; barrel.add(core); const c = new Batch(); c.add('glow', new THREE.SphereGeometry(.5, 26, 18), [0, 0, 0], 0xff8a30); for (let i = 0; i < 26; i++) { const y = 1 - 2 * (i + .5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.4; c.add('paint', new THREE.IcosahedronGeometry(.17 + (i % 3) * .035, 0), [Math.cos(a) * r * .5, y * .5, Math.sin(a) * r * .5], i % 2 ? 0x2a211d : 0x3a2d26, [i, i * 2, 0]); } core.add(c.build());
  const ring = new THREE.Group(); ring.position.y = 1.15; barrel.add(ring); const r = new Batch(); r.add('glow', new THREE.TorusGeometry(.78, .02, 8, 48), [0, 0, 0], G); ring.add(r.build()); const tip = new THREE.Object3D(); tip.position.set(0, 1.9, 0); barrel.add(tip);
  return { root, turret, barrel, wheels: W, wr: .62, bz: .001, tip, tick(q, dt) { const k = 1 + 6 * Math.max(0, q.cool) / (q.K?.cool || 1); core.rotation.y += dt * .5 * k; core.rotation.x += dt * .3 * k; ring.rotation.x += dt * .9 * k; ring.rotation.y += dt * .6; core.position.y = 1.15 + Math.sin(core.rotation.y * 2) * .05; } };
}

// A flying saucer. It lifts whoever it passes over, and flies over walls and houses.
export function buildSaucer() {
  const root = new THREE.Group(), b = new Batch(), C = 0xaeb6ba, C2 = 0x59636a, K = 0x1a1f23, G = 0x5dffb0, S = 2.75;
  const pts = [[0, -.35], [.9, -.4], [1.3, -.3], [2.2, -.05], [S, .12], [S + .04, .2], [S - .05, .3], [1.9, .52], [1.15, .72], [.98, .78], [0, .8]].map(p => V(...p)); b.add('hull', new THREE.LatheGeometry(pts, 64), [0, .5, 0], C);
  b.add('steel', new THREE.TorusGeometry(S - .02, .07, 10, 72), [0, .7, 0], C2, RX); b.add('steel', new THREE.TorusGeometry(1.22, .06, 10, 48), [0, 1.2, 0], C2, RX); b.add('steel', new THREE.TorusGeometry(1.1, .09, 10, 44), [0, .16, 0], K, RX); b.cyl('glow', 0, .1, 0, .8, .8, .04, G, 0, 36);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.add('steel', new THREE.BoxGeometry(.05, .03, 1.0).rotateX(.24).rotateY(-a + Math.PI / 2), [Math.cos(a) * 1.75, 1.03, Math.sin(a) * 1.75], C2); } b.box('glow', 0, .78, -S + .05, .5, .06, .1, 0xf0fff6); root.add(b.build());
  const lamps = new THREE.Group(); lamps.position.y = .56; root.add(lamps); const l = new Batch(); for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; l.add('glow', new THREE.SphereGeometry(.085, 12, 8), [Math.cos(a) * 2.42, 0, Math.sin(a) * 2.42], i % 3 ? G : 0xffd9a0); } lamps.add(l.build());
  const turret = new THREE.Group(); turret.position.set(0, 1.26, 0); root.add(turret); const t = new Batch(); t.add('glass', new THREE.SphereGeometry(.98, 34, 16, 0, Math.PI * 2, 0, Math.PI / 2), [0, 0, 0], 0x1d3a34, [0, 0, 0], [1, .78, 1]); t.box('hull', 0, .1, -.9, .8, .2, .5, C2); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .14, -1.0); turret.add(barrel); const g = new Batch(); g.box('hull', 0, 0, -.35, .5, .16, .9, C2); g.box('poly', 0, 0, -.8, .44, .07, .05, 0x050807); for (const s of [-1, 1]) { g.cyl('steel', s * .3, 0, -.4, .07, .09, .9, K, RX, 14); g.cyl('glow', s * .3, 0, -.86, .05, .05, .03, G, RX, 12); } barrel.add(g.build());
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.75, 1, 1, 36, 6, true).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(.16, .75, .42), transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); beam.position.y = .1; beam.visible = false; root.add(beam);
  return { root, turret, barrel, bz: -1.0, float: 1, tick(q, dt, game) { const own = game?.player?.tank === q; lamps.rotation.y += dt * (own ? 1.6 : .3); beam.visible = own && q.y > 1.8; if (beam.visible) { const w = 3.4 + Math.sin(game.t * 9) * .08; beam.scale.set(w, q.y + .1, w); beam.material.opacity = .24 + .06 * Math.sin(game.t * 23); } } };
}
// What it throws.
export function buildDisc(s = 1) {
  const g = new THREE.Group(), b = new Batch(); b.cyl('steel', 0, 0, 0, .52, .52, .05, 0xb8c2c6, 0, 40); b.cyl('steel', 0, 0, 0, .2, .26, .14, 0x2a3236, 0, 26); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.add('steel', new THREE.ConeGeometry(.09, .22, 4).rotateZ(-Math.PI / 2).rotateY(-a - .5), [Math.cos(a) * .58, 0, Math.sin(a) * .58], 0xd6dee0); } b.add('glow', new THREE.TorusGeometry(.4, .03, 8, 44), [0, .03, 0], 0x5dffb0, RX); g.add(b.build()); g.scale.setScalar(s); return g;
}
export function buildRock(r = .5) {
  const g = new THREE.Group(), b = new Batch(); b.add('glow', new THREE.IcosahedronGeometry(r * .86, 2), [0, 0, 0], 0xff6a1c); for (let i = 0; i < 30; i++) { const y = 1 - 2 * (i + .5) / 30, q = Math.sqrt(1 - y * y), a = i * 2.4; b.add('paint', new THREE.IcosahedronGeometry(r * (.28 + (i % 4) * .05), 0), [Math.cos(a) * q * r * .84, y * r * .84, Math.sin(a) * q * r * .84], i % 2 ? 0x241c19 : 0x35291f, [i, i * 2, 0]); } g.add(b.build()); return g;
}
export function buildBorer() {
  const g = new THREE.Group(), b = new Batch(); b.add('steel', new THREE.ConeGeometry(.62, 1.7, 26), [0, 0, -.5], 0x5e6165, [-Math.PI / 2 + .12, 0, 0]); for (let i = 0; i < 40; i++) { const u = i / 40, a = i * .42, r = .62 * (1 - u) + .02; b.box('steel', Math.cos(a) * r, Math.sin(a) * r + u * .2, .35 - 1.7 * u, .16 * (1.15 - u), .2 * (1.15 - u), .11, i % 4 ? 0x9a9ea2 : 0xd8a62a, 1, [0, 0, a]); } g.add(b.build()); return g;
}
