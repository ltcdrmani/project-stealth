// Procedural vehicles. All point along -Z.
import * as THREE from 'three';
import { A, Batch, boxGeo } from './assets.js';
import { buildQuake, buildGlacier, buildMeteor, buildSaucer } from './vehicles2.js';
import { buildOblivion } from './oblivion.js';

const V = (x, y) => new THREE.Vector2(x, y);
// Extrudes a side profile (list of [z,y]) across the vehicle's width.
export function profile(pts, width, bevel = .03) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => V(p[0], p[1]))), { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -(width / 2 - bevel)); g.rotateY(-Math.PI / 2); return g; // x->z, z->-x
}
const wheelRot = [0, 0, Math.PI / 2];
// A windscreen lying on the slope between two points [z, y] of the hull's side profile. k: how much of the slope it covers.
export function screen(b, w, [z0, y0], [z1, y1], k = .8, col = 0x0e161c) { const L = Math.hypot(z1 - z0, y1 - y0); b.add('glass', boxGeo(w, .04, L * k), [0, (y0 + y1) / 2 + (z1 - z0) / L * .095, (z0 + z1) / 2 - (y1 - y0) / L * .095], col, [-Math.atan2(y1 - y0, z1 - z0), 0, 0]); }

export function buildTank(kind = 'enemy') {
  const titan = kind === 'titan', pal = titan ? [0x34393c, 0x23272a, 0x454b4f] : kind === 'player' ? [0x6f6a48, 0x565538, 0x7d7654] : [0x8a7450, 0x6e5a3c, 0x9a835c], dark = 0x25231f;
  const h = new Batch(), root = new THREE.Group();
  h.add('paint', profile([[-3.35, .95], [-2.5, 1.42], [3.0, 1.5], [3.3, 1.2], [3.1, .55], [-2.9, .5]], 2.3), [0, 0, 0], pal[0]);
  for (const s of [-1, 1]) {
    // track run: a rounded loop with individual shoes
    const L = 2.55, R = .47, cy = .5, per = 4 * L + 2 * Math.PI * R, n = 74, shoe = new THREE.BoxGeometry(.6, .07, per / n * .84);
    for (let i = 0; i < n; i++) {
      let d = i / n * per, z, y, a;
      if (d < 2 * L) { z = -L + d; y = cy + R; a = 0; } else if (d < 2 * L + Math.PI * R) { a = (d - 2 * L) / R; z = L + Math.sin(a) * R; y = cy + Math.cos(a) * R; }
      else if (d < 4 * L + Math.PI * R) { z = L - (d - 2 * L - Math.PI * R); y = cy - R; a = Math.PI; } else { a = Math.PI + (d - 4 * L - Math.PI * R) / R; z = -L + Math.sin(a) * R; y = cy + Math.cos(a) * R; }
      h.add('steel', shoe, [s * 1.48, y, z], i % 2 ? 0x3a352e : 0x453f36, [a, 0, 0]);
    }
    for (let i = 0; i < 6; i++) { const z = -2.1 + i * .84; h.cyl('paint', s * 1.48, .42, z, .37, .37, .46, pal[1], wheelRot, 22); h.cyl('steel', s * 1.72, .42, z, .13, .16, .08, dark, wheelRot, 12); h.add('poly', new THREE.TorusGeometry(.35, .05, 6, 22), [s * 1.7, .42, z], 0x1c1b1a, [0, Math.PI / 2, 0]); }
    for (const z of [-2.55, 2.55]) h.cyl('steel', s * 1.48, .52, z, .36, .36, .4, 0x4b463c, wheelRot, 14);
    h.box('paint', s * 1.46, 1.13, 0, .74, .06, 6.3, pal[0]);
    for (let i = 0; i < 6; i++) h.box('paint', s * 1.85, .93, -2.4 + i * .95, .05, .5, .9, pal[i % 3], 1, [0, 0, s * .06]);
    h.box('paint', s * 1.5, 1.3, 1.6, .55, .3, 1.7, pal[2]); h.box('paint', s * 1.5, 1.28, -.7, .5, .24, 1.2, pal[1]);
    h.cyl('steel', s * .85, 1.12, -3.12, .11, .11, .16, 0x2f2d28, [Math.PI / 2, 0, 0]); h.box('glow', s * .85, 1.12, -3.21, .12, .12, .02, 0xffeec0);
    h.cyl('paint', s * .6, 1.45, 3.35, .24, .24, 1.0, pal[1], wheelRot, 14); h.box('glow', s * 1.3, 1.1, 3.28, .14, .08, .03, 0xaa1c10);
  }
  for (let i = 0; i < 9; i++) h.box('steel', 0, 1.51, 1.35 + i * .17, 1.7, .04, .07, 0x35322b);
  for (let i = 0; i < 5; i++) h.box('paint', -.9 + i * .45, 1.2, -2.98, .38, .28, .1, pal[2], 1, [-.95, 0, 0]);
  root.add(h.build());
  const turret = new THREE.Group(); turret.position.set(0, 1.5, .1); root.add(turret); const t = new Batch();
  const sh = new THREE.Shape([V(-.55, 1.6), V(.55, 1.6), V(1.28, .7), V(1.32, -1.0), V(.9, -1.75), V(-.9, -1.75), V(-1.32, -1.0), V(-1.28, .7)]);
  const tg = new THREE.ExtrudeGeometry(sh, { depth: .42, bevelEnabled: true, bevelSize: .16, bevelThickness: .14, bevelSegments: 3 }); tg.rotateX(-Math.PI / 2); t.add('paint', tg, [0, .16, 0], pal[0]);
  t.cyl('steel', 0, .02, 0, 1.15, 1.2, .14, dark, 0, 30);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) t.box('paint', s * (1.24 - i * .17), .4, -.62 - i * .28, .34, .46, .3, pal[(i + 2) % 3], 1, [0, s * .68, 0]);
  t.cyl('paint', .5, .86, .25, .36, .4, .26, pal[2], 0, 20); t.cyl('steel', .5, 1.0, .25, .3, .3, .05, 0x3b382f, 0, 20); t.cyl('paint', -.5, .82, .35, .32, .34, .12, pal[1], 0, 20);
  t.box('paint', -.55, .92, -.55, .3, .34, .36, pal[1]); t.box('glass', -.55, .95, -.74, .22, .2, .02, 0x223040);
  t.box('paint', 0, .45, 1.95, 2.1, .4, .55, pal[2]); for (let i = 0; i < 6; i++) t.cyl('steel', -1.0 + i * .4, .72, 1.95, .015, .015, .55, 0x3a372f, 0, 5);
  t.cyl('cloth', -.45, .74, 1.95, .13, .13, .9, 0x6d6748, wheelRot, 10); t.cyl('steel', -1.0, 1.7, 1.3, .008, .02, 2.2, 0x222222, 0, 5);
  t.box('gun', .5, 1.2, -.2, .08, .12, .8, 0x2a2a2c); t.cyl('gun', .5, 1.22, -.95, .022, .022, .9, 0x2a2a2c, [Math.PI / 2, 0, 0], 8); t.box('paint', .72, 1.14, -.1, .18, .2, .3, 0x4b4d33);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) t.cyl('steel', s * (1.2 + (i % 2) * .16), .62, -.1 + i * .22, .05, .05, .3, 0x4c4a40, [-.9, 0, s * -.4], 8);
  turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .42, -1.5); turret.add(barrel); const b = new Batch(), rx = [Math.PI / 2, 0, 0];
  b.box('paint', 0, 0, -.12, .74, .46, .5, pal[1]); b.cyl('paint', 0, 0, -.6, .15, .2, .7, pal[2], rx, 18); b.cyl('paint', 0, 0, -2.4, .085, .105, 3.7, pal[0], rx, 18); b.cyl('paint', 0, 0, -2.5, .15, .15, .7, pal[2], rx, 18); b.cyl('steel', 0, 0, -4.2, .1, .1, .22, 0x34322c, rx, 18); b.cyl('gun', .27, .05, -.6, .025, .025, .6, 0x2a2a2c, rx, 8);
  if (titan) { // a second gun, missile boxes and lit armour
    const T2 = new Batch(); for (const s of [-1, 1]) { T2.cyl('paint', s * .4, 0, -.6, .15, .2, .7, pal[2], rx, 18); T2.cyl('paint', s * .4, 0, -2.4, .1, .13, 3.8, pal[0], rx, 18); T2.cyl('paint', s * .4, 0, -2.7, .17, .17, .6, 0xb5651d, rx, 18); T2.box('steel', s * .4, 0, -4.35, .3, .2, .4, 0x1d1f20); } T2.box('paint', 0, 0, -.12, 1.3, .52, .6, pal[1]); T2.box('steel', 0, 0, -3.3, .8, .08, .16, 0x1d1f20); barrel.add(T2.build());
    const X = new Batch(); for (const s of [-1, 1]) { X.box('paint', s * 1.72, .72, .35, .72, .74, 1.7, pal[1], 1, [-.12, 0, 0]); X.box('steel', s * 1.4, .5, .35, .3, .2, .7, 0x1d1f20); for (const u of [-.17, .17]) for (const v of [-.17, .17]) X.cyl('poly', s * 1.72 + u, .82 + v, -.52, .125, .125, .06, 0x070707, [Math.PI / 2 - .12, 0, 0], 16); X.box('glow', s * 1.33, .36, -.35, .03, .06, .95, 0xff9a3c); X.box('glow', s * .86, .3, -1.02, .5, .05, .03, 0xff9a3c); X.box('paint', s * 1.72, .72, 1.18, .74, .1, .06, 0xb5651d); } turret.add(X.build());
    const K = new Batch(); for (const s of [-1, 1]) { K.box('paint', s * 1.98, 1.0, -.1, .1, .85, 5.9, pal[1], 1, [0, 0, s * .1]); for (let i = 0; i < 6; i++) K.box('paint', s * 2.05, 1.05, -2.5 + i * .97, .06, .6, .8, pal[i % 3], 1, [0, 0, s * .1]); K.box('glow', s * .85, 1.14, -3.24, .34, .1, .03, 0xfff2d0); K.box('glow', s * 2.09, 1.36, 0, .02, .04, 5.2, 0xff9a3c); } K.add('paint', profile([[-3.9, .55], [-3.35, 1.12], [-3.2, 1.12], [-3.2, .4], [-3.75, .4]], 3.3, .03), [0, 0, 0], 0xb5651d); root.add(K.build()); root.scale.setScalar(1.1);
  } else barrel.add(b.build());
  if (kind === 'player') { const f = new Batch(); f.cyl('steel', 1.05, 1.5, 1.4, .012, .015, 1.7, 0xb0b0a8, 0, 6); turret.add(f.build()); }
  return { root, turret, barrel };
}

// A fast armoured buggy with a six-barrelled gun and rocket pods on the roof.
export function buildBuggy() {
  const root = new THREE.Group(), b = new Batch(), C = 0xb8641c, C2 = 0x2b2e30, K = 0x17181a, rx = [Math.PI / 2, 0, 0];
  b.add('hull', profile([[-2.35, .72], [-2.42, 1.0], [-1.25, 1.3], [-.55, 1.98], [.75, 2.04], [1.35, 1.52], [2.2, 1.45], [2.28, .72]], 1.62, .07), [0, 0, 0], C);
  b.box('steel', 0, .6, 0, 1.3, .2, 4.3, C2); b.add('glass', boxGeo(1.4, .04, .86), [0, 1.67, -.92], 0x0e161c, [.77, 0, 0]); b.box('hull', 0, 1.36, 1.8, 1.3, .16, .9, C2); for (let i = 0; i < 5; i++) b.box('poly', 0, 1.46, 1.5 + i * .15, 1.1, .03, .06, K);
  for (const s of [-1, 1]) {
    b.box('glass', s * .82, 1.68, .02, .03, .36, .86, 0x0e161c); b.box('hull', s * .84, 1.12, .1, .06, .5, 1.5, C2); b.box('steel', s * .95, .66, .05, .22, .1, 1.7, C2);
    for (const z of [-1.55, 1.5]) { b.add('hull', new THREE.TorusGeometry(.64, .16, 8, 16, Math.PI), [s * 1.02, .62, z], C2, [0, Math.PI / 2, 0], [1, 1, 1.5]); for (const k of [-.16, .16]) b.box('steel', s * .72, .62, z + k, .55, .06, .07, 0x55524a, 1, [0, 0, s * .12]); b.cyl('steel', s * .72, .95, z, .06, .06, .7, 0xc9a03a, [0, 0, s * .5], 10); }
    b.cyl('steel', s * .76, 1.72, -1.02, .035, .035, 1.05, K, [-.8, 0, 0], 8); b.cyl('steel', s * .76, 2.12, .1, .035, .035, 1.4, K, rx, 8); b.cyl('steel', s * .76, 1.8, 1.15, .035, .035, .95, K, [.82, 0, 0], 8);
    b.cyl('steel', s * .5, 1.02, -2.42, .15, .15, .08, 0xd8d4c6, rx, 18); b.box('glow', s * .5, 1.02, -2.47, .2, .16, .02, 0xfff2d0); b.box('glow', s * .62, 1.18, 2.27, .3, .07, .03, 0xd8241a); b.cyl('steel', s * .45, .86, 2.4, .07, .08, .5, 0x4a443c, rx, 14);
  }
  for (const [y, z] of [[.72, -2.62], [1.05, -2.58]]) b.cyl('steel', 0, y, z, .045, .045, 1.5, K, wheelRot, 8); for (let i = 0; i < 4; i++) b.box('glow', -.42 + i * .28, 2.13, -.62, .18, .1, .05, 0xfff2d0); b.box('steel', 0, 2.13, -.58, 1.3, .13, .06, K); b.cyl('steel', -.7, 2.6, 1.3, .008, .015, 1.6, 0x222222, 0, 5);
  root.add(b.build());
  const w = new Batch(); w.add('poly', new THREE.TorusGeometry(.42, .19, 12, 28), [0, 0, 0], 0x1b1a19, [0, Math.PI / 2, 0], [1, 1, 1.15]); w.cyl('steel', 0, 0, 0, .3, .3, .3, 0x4c4a44, wheelRot, 18); w.cyl('steel', 0, 0, 0, .1, .1, .42, 0xc9a03a, wheelRot, 12); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; w.box('steel', 0, Math.cos(a) * .18, Math.sin(a) * .18, .34, .07, .07, 0x8b867a, 1, [a, 0, 0]); } for (let i = 0; i < 22; i++) { const a = i * Math.PI / 11; w.box('poly', 0, Math.cos(a) * .6, Math.sin(a) * .6, .4, .06, .08, 0x121211, 1, [a, 0, 0]); }
  const W = w.build(), wheels = []; for (const s of [-1, 1]) for (const z of [-1.55, 1.5]) { const g = new THREE.Group(); g.add(W.clone()); g.position.set(s * 1.05, .62, z); root.add(g); wheels.push(g); }
  const turret = new THREE.Group(); turret.position.set(0, 2.14, .25); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .06, 0, .42, .46, .14, K, 0, 24); t.box('hull', 0, .3, .12, .5, .42, .62, C2); t.box('steel', .3, .3, .1, .16, .3, .4, 0x4d5638); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .42, -.2); turret.add(barrel); const g = new Batch(); g.box('gun', 0, 0, 0, .28, .28, .5, 0x222427); g.cyl('gun', 0, 0, -.38, .13, .13, .3, 0x2a2c2e, rx, 18); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.cyl('gun', Math.cos(a) * .075, Math.sin(a) * .075, -1.0, .022, .022, 1.15, 0x1a1b1d, rx, 8); } for (const z of [-.75, -1.5]) g.cyl('gun', 0, 0, z, .115, .115, .05, 0x3a3c3e, rx, 18);
  for (const s of [-1, 1]) { g.box('hull', s * .64, .02, -.1, .5, .5, 1.15, C); g.box('steel', s * .3, .02, 0, .3, .1, .2, K); g.box('steel', s * .64, .02, -.69, .46, .46, .04, K); for (const u of [-.115, .115]) for (const v of [-.115, .115]) g.cyl('poly', s * .64 + u, .02 + v, -.715, .085, .085, .03, 0x060606, rx, 14); } barrel.add(g.build());
  return { root, turret, barrel, wheels, bz: -.2 };
}

// Road wheels as separate meshes, so that they turn. at: list of [x, z].
export function wheels(root, R, w, at, hub = 0xc9a03a) {
  const b = new Batch(), n = Math.round(R * 34); b.add('poly', new THREE.TorusGeometry(R * .69, R * .31, 12, 30), [0, 0, 0], 0x1b1a19, [0, Math.PI / 2, 0], [1, 1, w / (R * .62)]); b.cyl('steel', 0, 0, 0, R * .5, R * .5, w * .75, 0x4c4a44, wheelRot, 20); b.cyl('steel', 0, 0, 0, R * .17, R * .17, w * 1.06, hub, wheelRot, 12);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.box('steel', 0, Math.cos(a) * R * .3, Math.sin(a) * R * .3, w * .85, R * .11, R * .11, 0x8b867a, 1, [a, 0, 0]); } for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n; b.box('poly', 0, Math.cos(a) * R * .97, Math.sin(a) * R * .97, w * .98, R * .1, R * .12, 0x121211, 1, [a, 0, 0]); }
  const W = b.build(); return at.map(([x, z]) => { const g = new THREE.Group(); g.add(W.clone()); g.position.set(x, R, z); root.add(g); return g; });
}
const both = (...z) => z.flatMap(q => [[-1, q], [1, q]]), RX = [Math.PI / 2, 0, 0];

// An eight-wheeled truck with sixteen rockets on its back. They fly up and over walls and come down on the target.
export function buildStorm() {
  const root = new THREE.Group(), b = new Batch(), C = 0x5d6338, C2 = 0x3c4126, K = 0x191a19;
  b.box('steel', 0, .95, .2, 1.1, .3, 6.7, C2); b.add('paint', profile([[-3.5, .8], [-3.62, 1.25], [-3.3, 1.62], [-2.95, 2.5], [-1.75, 2.58], [-1.6, .8]], 2.3, .06), [0, 0, 0], C); b.add('glass', boxGeo(1.95, .04, .82), [0, 2.08, -3.16], 0x0e161c, [1.18, 0, 0]); b.box('paint', 0, 1.42, .95, 2.4, .16, 4.7, C); b.box('paint', 0, 1.62, -1.15, 2.2, .6, .7, C2);
  for (const s of [-1, 1]) {
    b.box('glass', s * 1.16, 2.1, -2.35, .02, .5, .8, 0x0e161c); b.box('paint', s * 1.17, 1.35, -2.4, .03, .8, 1.0, C2); b.box('steel', s * 1.32, 2.05, -3.0, .24, .36, .06, K); b.cyl('steel', s * .82, 1.12, -3.6, .15, .15, .08, 0xd8d4c6, RX, 18); b.box('glow', s * .82, 1.12, -3.65, .2, .16, .02, 0xfff2d0); b.box('glow', s * .9, 1.3, 3.32, .3, .09, .03, 0xd8241a);
    for (let i = 0; i < 6; i++) b.box('paint', s * 1.21, 1.3, -.9 + i * .78, .05, .26, .7, i % 2 ? C2 : C); b.cyl('paint', s * 1.0, 1.0, -.72, .26, .26, .8, C2, RX, 16); b.box('steel', s * 1.05, .7, 3.05, .24, .5, .24, K); b.cyl('steel', s * .72, 2.3, -1.45, .07, .07, 1.5, 0x4a443c, 0, 12);
  }
  b.box('steel', 0, .72, -3.72, 2.35, .3, .18, K); b.cyl('steel', .9, 3.3, -1.8, .008, .015, 1.7, 0x222222, 0, 5); b.box('paint', 0, 2.62, -2.35, 1.1, .1, .8, C2); root.add(b.build());
  const W = wheels(root, .62, .46, both(-2.55, -1.1, 1.35, 2.6).map(([s, z]) => [s * 1.02, z]), 0x6d6a5c);
  const turret = new THREE.Group(); turret.position.set(0, 1.5, 1.35); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .1, 0, .85, .95, .2, K, 0, 28); for (const s of [-1, 1]) { t.box('paint', s * 1.02, .62, .55, .12, 1.1, .8, C2); t.cyl('steel', s * .55, .5, -.45, .07, .07, 1.15, 0x9a958a, [-.55, 0, 0], 10); } t.box('steel', -1.18, .72, -.55, .2, .24, .5, K); t.cyl('gun', -1.18, .76, -1.15, .035, .035, .95, 0x1a1b1d, RX, 10); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .95, .55); turret.add(barrel); const rack = new THREE.Group(); rack.rotation.x = .42; barrel.add(rack); const g = new Batch(); g.box('paint', 0, .1, -.55, 1.86, 1.5, 2.9, C); for (const z of [-1.85, -.55, .75]) g.box('steel', 0, .1, z, 1.94, 1.58, .1, K); g.box('steel', 0, .1, -2.01, 1.78, 1.42, .04, 0x23251c);
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { const u = -.66 + x * .44, v = -.42 + y * .35; g.cyl('poly', u, v, -2.02, .155, .155, .06, 0x070707, RX, 18); g.cyl('steel', u, v, -2.0, .1, .1, .12, 0xc4501c, RX, 14); g.add('steel', new THREE.ConeGeometry(.1, .2, 14), [u, v, -2.14], 0xc4501c, [-Math.PI / 2, 0, 0]); } for (const s of [-1, 1]) g.box('paint', s * .95, .1, -.55, .03, .5, 1.7, 0xc9a03a); rack.add(g.build());
  const tip = new THREE.Object3D(); tip.position.set(0, .1, -2.4); rack.add(tip); return { root, turret, barrel, wheels: W, wr: .62, bz: .55, tip };
}

// An armoured monster truck with a plough and a flamethrower.
export function buildJuggernaut() {
  const root = new THREE.Group(), b = new Batch(), C = 0xc79a1e, C2 = 0x26282a, K = 0x151617;
  b.add('hull', profile([[-2.5, 1.2], [-2.62, 1.6], [-1.7, 2.05], [-1.05, 2.85], [.75, 2.95], [1.35, 2.2], [2.6, 2.1], [2.7, 1.2]], 1.9, .08), [0, 0, 0], C2); b.box('steel', 0, 1.12, 0, 1.3, .3, 4.6, K); b.add('glass', boxGeo(1.6, .04, .34), [0, 2.5, -1.4], 0x0e161c, [.9, 0, 0]);
  for (const s of [-1, 1]) {
    b.box('hull', s * .99, 2.0, -.2, .1, .85, 2.7, C); b.box('glass', s * .97, 2.56, -.15, .03, .22, .8, 0x0e161c); for (let i = 0; i < 5; i++) b.box('steel', s * 1.05, 2.0, -1.3 + i * .55, .04, .7, .08, K);
    for (const z of [-1.75, 1.75]) { b.add('hull', new THREE.TorusGeometry(1.12, .1, 8, 18, Math.PI), [s * 1.42, 1.0, z], C, [0, Math.PI / 2, 0], [1, 1, 4.2]); b.box('steel', s * .95, 1.02, z, .9, .16, .2, 0x55524a); b.cyl('steel', s * .85, 1.5, z, .08, .08, 1.0, 0xc9a03a, [0, 0, s * .45], 12); }
    b.cyl('steel', s * .5, 2.45, 2.05, .3, .3, 1.15, 0x8c2f1c, RX, 22); b.cyl('steel', s * .5, 2.45, 2.05, .315, .315, .1, K, RX, 22); b.cyl('steel', s * .98, 2.7, 1.2, .09, .09, 1.5, 0x5a5248, 0, 14); b.cyl('steel', s * .98, 3.48, 1.24, .1, .09, .22, K, [.35, 0, 0], 14); b.box('glow', s * .7, 1.72, -2.63, .3, .16, .03, 0xfff2d0); b.box('glow', s * .75, 1.75, 2.74, .34, .1, .03, 0xd8241a);
  }
  b.add('steel', profile([[-3.5, .16], [-3.62, .3], [-3.3, .8], [-3.32, 1.5], [-3.12, 1.55], [-3.08, .75], [-3.3, .16]], 3.5, .03), [0, 0, 0], C); for (let i = 0; i < 7; i++) { b.box('steel', -1.5 + i * .5, .95, -3.37, .22, .95, .03, K, 1, [.06, 0, .5]); b.add('steel', new THREE.ConeGeometry(.09, .42, 10), [-1.5 + i * .5, .28, -3.78], 0x9a958a, [-Math.PI / 2, 0, 0]); } for (const s of [-1, 1]) b.box('steel', s * .8, .95, -2.8, .16, .2, .9, K);
  for (let i = 0; i < 4; i++) b.box('glow', -.48 + i * .32, 3.02, -.85, .2, .11, .05, 0xfff2d0); b.box('steel', 0, 3.02, -.8, 1.5, .15, .06, K); root.add(b.build());
  const W = wheels(root, 1.0, .72, both(-1.75, 1.75).map(([s, z]) => [s * 1.42, z]));
  const turret = new THREE.Group(); turret.position.set(0, 2.95, .05); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .07, 0, .5, .55, .15, K, 0, 26); t.box('hull', 0, .32, .1, .66, .42, .8, C); t.cyl('steel', .46, .36, .25, .14, .14, .7, 0x8c2f1c, RX, 18); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .36, -.25); turret.add(barrel); const g = new Batch(); g.cyl('gun', 0, 0, -.5, .11, .14, 1.0, 0x2a2c2e, RX, 20); g.cyl('steel', 0, 0, -1.05, .17, .12, .3, 0x6e4a2c, RX, 20); g.cyl('glow', 0, -.18, -1.18, .03, .03, .1, 0xff8a2a, RX, 10); g.cyl('steel', 0, -.17, -.7, .025, .025, .9, 0x9a7a3a, RX, 8); for (const z of [-.3, -.6]) g.cyl('steel', 0, 0, z, .16, .16, .07, 0xb5651d, RX, 20); barrel.add(g.build());
  return { root, turret, barrel, wheels: W, wr: 1.0, bz: -.25 };
}

// A six-wheeled gun carrier. Its electric cannon shoots a beam through everything but walls.
export function buildThunder() {
  const root = new THREE.Group(), b = new Batch(), C = 0x4a5560, C2 = 0x2a3138, K = 0x15181b, G = 0x58c8ff;
  b.add('hull', profile([[-3.0, .85], [-3.05, 1.0], [-1.7, 1.55], [-.9, 1.72], [2.45, 1.72], [2.85, 1.35], [2.8, .75], [-2.5, .68]], 1.75, .07), [0, 0, 0], C); b.box('steel', 0, .66, 0, 1.3, .2, 5.0, K); b.add('glass', boxGeo(1.3, .04, .34), [0, 1.53, -1.62], 0x0e161c, [.32, 0, 0]); for (let i = 0; i < 6; i++) b.box('poly', 0, 1.74, 1.35 + i * .17, 1.2, .04, .07, K);
  for (const s of [-1, 1]) {
    b.box('hull', s * 1.02, 1.32, .1, .5, .12, 5.0, C2, 1, [0, 0, s * -.12]); for (let i = 0; i < 5; i++) b.box('hull', s * .92, 1.05, -1.9 + i * .95, .06, .36, .85, i % 2 ? C2 : C); b.box('glow', s * 1.27, 1.3, .1, .02, .05, 4.5, G); b.box('glow', s * .55, 1.06, -2.98, .42, .07, .03, 0xe8f6ff); b.box('glow', s * .6, 1.2, 2.86, .4, .07, .03, 0xd8241a);
  }
  b.cyl('steel', -.7, 2.4, 2.2, .008, .015, 1.5, 0x222222, 0, 5); root.add(b.build());
  const W = wheels(root, .58, .42, both(-1.95, .1, 2.05).map(([s, z]) => [s * 1.05, z]), 0x7d8a94);
  const turret = new THREE.Group(); turret.position.set(0, 1.74, .35); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .06, 0, .74, .8, .14, K, 0, 30); t.add('hull', profile([[-.95, .1], [-.75, .5], [.35, .72], [1.15, .66], [1.2, .1]], 1.35, .05), [0, 0, 0], C); for (const s of [-1, 1]) { t.box('hull', s * .82, .36, .35, .3, .42, 1.3, C2); t.box('glow', s * .98, .38, .35, .02, .07, 1.05, G); } t.box('steel', .52, .82, -.05, .24, .2, .5, K); t.cyl('gun', .52, .84, -.6, .035, .035, .8, 0x1a1b1d, RX, 10); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .42, -.6); turret.add(barrel); const g = new Batch(); g.box('gun', 0, 0, -.2, .5, .44, .7, C2); for (const s of [-1, 1]) { g.box('gun', 0, s * .15, -1.95, .26, .1, 3.3, 0x23282d); g.box('steel', s * .16, 0, -1.6, .03, .22, 2.5, K); } g.box('glow', 0, 0, -1.95, .06, .1, 3.2, G); for (let i = 0; i < 5; i++) { g.box('steel', 0, 0, -.75 - i * .56, .42, .5, .14, i % 2 ? C : 0x6d7b86); g.box('glow', 0, 0, -.93 - i * .56, .36, .43, .035, G); } barrel.add(g.build());
  return { root, turret, barrel, wheels: W, wr: .58, bz: -.6 };
}

// A battle mech on two legs. It stands taller than most walls, and every step shakes the ground.
export function buildColossus() {
  const root = new THREE.Group(), body = new THREE.Group(), C = 0x4b5352, C2 = 0x2a2e2f, K = 0x15171a, S = 0xd9782a; root.add(body); const p = new Batch();
  p.box('hull', 0, .1, 0, 1.7, .55, 1.1, C2); p.cyl('steel', 0, .1, 0, .3, .3, 2.7, 0x77736a, wheelRot, 20); p.cyl('steel', 0, .5, 0, .55, .7, .4, K, 0, 26); body.add(p.build());
  const T = 1.45, N = 1.55, legs = [-1, 1].map(s => {
    const hip = new THREE.Group(), knee = new THREE.Group(), foot = new THREE.Group(); hip.position.set(s * 1.2, 0, 0); knee.position.y = -T; foot.position.y = -N; hip.add(knee); knee.add(foot); body.add(hip);
    const a = new Batch(); a.cyl('steel', 0, 0, 0, .42, .42, .62, K, wheelRot, 24); a.cyl('steel', s * .3, 0, 0, .24, .24, .12, S, wheelRot, 20); a.box('hull', 0, -.72, 0, .5, 1.3, .66, C); a.box('hull', s * .27, -.72, 0, .06, .95, .46, S); a.cyl('steel', 0, -.75, .42, .08, .08, 1.1, 0xb8b2a4, 0, 12); hip.add(a.build());
    const b = new Batch(); b.cyl('steel', 0, 0, 0, .33, .33, .6, K, wheelRot, 22); b.box('hull', 0, -.72, -.04, .46, 1.35, .52, C2); b.box('hull', 0, -.6, -.34, .56, .95, .1, C); b.box('steel', 0, -.6, -.4, .1, .7, .03, S); for (const e of [-1, 1]) b.cyl('steel', e * .16, -.75, .3, .06, .06, 1.2, 0xb8b2a4, 0, 10); knee.add(b.build());
    const f = new Batch(); f.cyl('steel', 0, 0, 0, .24, .24, .56, K, wheelRot, 20); f.box('hull', 0, -.14, -.08, .78, .18, 1.1, C); for (const e of [-1, 0, 1]) f.box('steel', e * .28, -.2, -.78, .2, .2, .62, K, 1, [.06, e * -.12, 0]); f.box('steel', 0, -.2, .62, .4, .2, .5, K); foot.add(f.build()); return { hip, knee, foot };
  });
  const turret = new THREE.Group(); turret.position.set(0, .72, 0); body.add(turret); const t = new Batch();
  t.add('hull', profile([[-1.75, .55], [-1.85, .85], [-1.25, 1.75], [-.2, 2.05], [1.0, 1.9], [1.35, 1.2], [1.1, .25], [-1.0, .15]], 2.0, .1), [0, 0, 0], C); t.add('glow', boxGeo(1.3, .05, .3), [0, 1.36, -1.55], 0xff7a26, [.98, 0, 0]); t.box('hull', 0, 1.62, -1.25, 1.6, .1, .5, C2, 1, [.55, 0, 0]); for (const s of [-1, 1]) { t.box('hull', s * 1.06, 1.05, -.1, .12, .85, 1.7, C2); t.box('steel', s * 1.13, 1.05, -.1, .03, .16, 1.4, S); t.cyl('steel', s * 1.35, 1.35, 0, .4, .4, .7, K, wheelRot, 24); t.box('glow', s * .7, .52, -1.78, .3, .14, .04, 0xfff2d0); t.cyl('steel', s * .5, 2.1, 1.05, .13, .13, .8, 0x4a443c, 0, 14); } for (let i = 0; i < 5; i++) t.box('steel', 0, .55 + i * .24, 1.32 - Math.abs(i - 2) * .04, 1.3, .1, .1, K); t.cyl('steel', -.7, 2.9, .7, .008, .016, 1.8, 0x222222, 0, 5); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, 1.25, 0); turret.add(barrel); const g = new Batch();
  for (const s of [-1, 1]) { g.box('hull', s * 1.95, -.05, -.1, .62, .7, 1.2, C); g.box('hull', s * 1.95, -.75, -.5, .5, .75, 1.3, C2); g.cyl('steel', s * 1.95, -.78, -1.3, .27, .27, .5, 0x3a3d40, RX, 22); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.cyl('gun', s * 1.95 + Math.cos(a) * .15, -.78 + Math.sin(a) * .15, -2.1, .05, .05, 1.5, 0x1a1b1d, RX, 10); } for (const z of [-1.7, -2.7]) g.cyl('gun', s * 1.95, -.78, z, .23, .23, .09, 0x3a3c3e, RX, 22); g.box('steel', s * 1.95, -.2, .7, .4, .5, .5, S);
    g.box('hull', s * 1.5, .98, .1, .95, .8, 1.5, C2); g.box('steel', s * 1.5, .98, -.67, .86, .7, .05, K); for (const u of [-.27, 0, .27]) for (const v of [-.18, .18]) g.cyl('poly', s * 1.5 + u, .98 + v, -.7, .115, .115, .05, 0xb8411c, RX, 16); g.box('hull', s * 1.5, 1.41, .1, .97, .06, 1.52, S); } barrel.add(g.build());
  const m = { root, turret, barrel, bz: 0, ph: 0 }; m.tick = (t, dt, G) => { // legs: swing with the distance covered, and stand on the lower foot
    const amp = Math.min(1, Math.abs(t.speed) / 4), was = Math.floor(m.ph / Math.PI); m.ph += t.speed * dt * .92; let top = 0; legs.forEach((l, i) => { const q = m.ph + i * Math.PI, a = -.55 + Math.sin(q) * .5 * amp, b = 1.05 + Math.max(0, Math.cos(q) * Math.sign(t.speed || 1)) * .6 * amp; l.hip.rotation.x = a; l.knee.rotation.x = b; l.foot.rotation.x = -(a + b); top = Math.max(top, T * Math.cos(a) + N * Math.cos(a + b) + .3); }); body.position.y = top; if (amp > .3 && Math.floor(m.ph / Math.PI) !== was) G.stomp(t); }; m.tick({ speed: 0 }, 0); return m;
}

// A tank that floats. Its coil throws lightning that jumps from man to man.
export function buildTempest() {
  const root = new THREE.Group(), b = new Batch(), C = 0x3d4a63, C2 = 0x232a38, K = 0x12151b, G = 0x7ab8ff;
  b.add('hull', profile([[-3.1, .62], [-3.2, .75], [-1.9, 1.22], [-.8, 1.38], [2.2, 1.38], [2.75, 1.0], [2.6, .5], [-2.6, .45]], 1.9, .08), [0, 0, 0], C); screen(b, 1.2, [-3.2, .75], [-1.9, 1.22], .45);
  for (const s of [-1, 1]) {
    b.box('hull', s * 1.25, .82, 0, .7, .3, 4.6, C2, 1, [0, 0, s * -.16]); b.box('glow', s * 1.6, .84, 0, .03, .06, 4.1, G); b.box('glow', s * .55, .82, -3.02, .5, .07, .03, 0xe8f6ff); b.box('glow', s * .6, .95, 2.72, .4, .08, .03, 0xd8241a);
    for (const z of [-1.7, 1.6]) { b.cyl('steel', s * 1.2, .5, z, .62, .78, .3, K, 0, 30); b.cyl('glow', s * 1.2, .34, z, .55, .55, .04, G, 0, 30); b.cyl('steel', s * 1.2, .98, z, .42, .5, .16, 0x4d5a72, 0, 26); for (let i = 0; i < 4; i++) b.box('poly', s * 1.2, 1.07, z - .24 + i * .16, .7, .03, .06, K); }
  }
  b.cyl('steel', .45, 1.1, 2.75, .16, .2, .3, K, RX, 18); b.cyl('steel', -.45, 1.1, 2.75, .16, .2, .3, K, RX, 18); root.add(b.build());
  const turret = new THREE.Group(); turret.position.set(0, 1.38, .3); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .08, 0, .8, .88, .16, K, 0, 30); t.add('hull', profile([[-.9, .12], [-.7, .55], [.4, .7], [1.0, .55], [1.05, .12]], 1.3, .05), [0, 0, 0], C); for (const s of [-1, 1]) { t.box('glow', s * .68, .38, .1, .03, .09, 1.0, G); t.box('hull', s * .8, .4, .5, .26, .5, .9, C2); } turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .45, -.55); turret.add(barrel); const g = new Batch(); g.cyl('steel', 0, 0, -.7, .16, .24, 1.4, 0x5b4630, RX, 22); for (let i = 0; i < 6; i++) { g.add('steel', new THREE.TorusGeometry(.36 - i * .025, .055, 10, 28), [0, 0, -.25 - i * .22], i % 2 ? 0xc0782e : 0x9a5f26); } for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + .5; g.cyl('steel', Math.cos(a) * .3, Math.sin(a) * .3, -1.75, .03, .05, .8, 0x9aa4b4, RX, 10); } g.add('glow', new THREE.SphereGeometry(.2, 20, 14), [0, 0, -1.85], 0xa8d4ff); barrel.add(g.build());
  return { root, turret, barrel, bz: -.55, float: .5 };
}

// An eight-wheeled carrier with one enormous missile.
export function buildDoomsday() {
  const root = new THREE.Group(), b = new Batch(), C = 0x6b6452, C2 = 0x45402f, K = 0x191a19;
  b.box('steel', 0, 1.0, .2, 1.2, .34, 7.2, C2); b.add('paint', profile([[-3.9, .85], [-4.0, 1.2], [-3.75, 1.9], [-3.35, 2.15], [-2.3, 2.15], [-2.15, .85]], 2.5, .06), [0, 0, 0], C); screen(b, 2.1, [-4, 1.2], [-3.75, 1.9], .8); b.box('paint', 0, 1.36, .9, 2.6, .18, 5.6, C); b.box('paint', 0, 1.6, -1.72, 2.4, .5, .6, C2);
  for (const s of [-1, 1]) { b.box('glass', s * 1.26, 1.75, -2.9, .02, .42, .7, 0x0e161c); for (let i = 0; i < 7; i++) b.box('paint', s * 1.31, 1.3, -1.5 + i * .8, .05, .3, .74, i % 2 ? 0x1c1b18 : 0xd0a02a); b.box('glow', s * .9, 1.12, -4.0, .3, .18, .03, 0xfff2d0); b.box('glow', s * .95, 1.3, 3.72, .3, .1, .03, 0xd8241a); b.box('steel', s * 1.15, .75, 3.4, .28, .7, .28, K); b.cyl('glow', s * 1.05, 2.25, -2.6, .1, .1, .16, 0xff5a1c, 0, 16); }
  b.box('steel', 0, .75, -4.05, 2.5, .34, .18, K); root.add(b.build()); const W = wheels(root, .66, .5, both(-3.0, -1.5, 1.2, 2.65).map(([s, z]) => [s * 1.1, z]), 0x6d6a5c);
  const turret = new THREE.Group(); turret.position.set(0, 1.46, 1.2); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .1, 0, 1.0, 1.1, .2, K, 0, 30); for (const s of [-1, 1]) { t.box('paint', s * .85, .55, .9, .16, 1.0, .9, C2); t.cyl('steel', s * .5, .5, -.7, .09, .09, 1.5, 0x9a958a, [-.5, 0, 0], 12); } t.box('steel', -1.25, .55, -.6, .2, .26, .55, K); t.cyl('gun', -1.25, .6, -1.25, .035, .035, 1.0, 0x1a1b1d, RX, 10); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .8, .9); turret.add(barrel); const rack = new THREE.Group(); rack.rotation.x = .34; barrel.add(rack); const g = new Batch(); for (const s of [-1, 1]) g.box('steel', s * .4, -.02, -1.5, .14, .22, 4.6, K); for (const z of [.5, -1.2, -3.0]) g.add('steel', new THREE.TorusGeometry(.62, .08, 8, 22, Math.PI), [0, .5, z], C2, [0, 0, Math.PI]); rack.add(g.build());
  const missile = new THREE.Group(); missile.position.set(0, .55, -1.2); rack.add(missile); const q = new Batch(); q.cyl('paint', 0, 0, 0, .52, .52, 3.9, 0xd8d3c4, RX, 30); q.add('paint', new THREE.ConeGeometry(.52, 1.25, 30), [0, 0, -2.57], 0xb5261a, [-Math.PI / 2, 0, 0]); for (const z of [-1.7, .4, 1.5]) q.cyl('paint', 0, 0, z, .53, .53, .16, 0x1c1b18, RX, 30); q.cyl('steel', 0, 0, 2.05, .3, .42, .3, K, RX, 24); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; q.box('paint', Math.cos(a) * .72, Math.sin(a) * .72, 1.6, .55, .05, .75, 0xb5261a, 1, [0, 0, a]); } missile.add(q.build());
  const tip = new THREE.Object3D(); tip.position.set(0, .55, -3.6); rack.add(tip); return { root, turret, barrel, wheels: W, wr: .66, bz: .9, tip, tick(t) { const k = Math.min(1, Math.max(0, 1 - t.cool / t.K.cool) * 1.25); missile.visible = k > .3; missile.position.y = .55 - (1 - k) * .3; missile.scale.setScalar(Math.max(.01, Math.min(1, (k - .3) / .7))); } };
}

// A command truck with a big dish. It calls down a beam from a satellite.
export function buildHelios() {
  const root = new THREE.Group(), b = new Batch(), C = 0xb9bcb4, C2 = 0x5a605f, K = 0x17191b, G = 0xff4a2a;
  b.add('hull', profile([[-3.3, .8], [-3.4, 1.1], [-3.0, 1.95], [-2.6, 2.2], [-1.3, 2.2], [-1.1, 1.75], [2.9, 1.75], [3.1, 1.4], [3.05, .72], [-2.9, .66]], 2.0, .07), [0, 0, 0], C); b.box('steel', 0, .64, 0, 1.4, .2, 5.6, K); screen(b, 1.7, [-3.4, 1.1], [-3, 1.95], .72);
  for (const s of [-1, 1]) { b.box('glass', s * 1.01, 1.82, -2.05, .02, .4, .8, 0x0e161c); b.box('hull', s * 1.08, 1.32, .9, .2, .62, 3.6, C2); for (let i = 0; i < 4; i++) b.box('steel', s * 1.19, 1.34, -.4 + i * .85, .03, .4, .6, i % 2 ? K : 0x8d918b); b.box('glow', s * 1.2, 1.7, .9, .02, .05, 3.4, G); b.box('glow', s * .68, 1.14, -3.42, .4, .12, .03, 0xfff2d0); b.box('glow', s * .7, 1.2, 3.1, .36, .1, .03, 0xd8241a); b.cyl('steel', s * .85, 2.75, 2.7, .012, .025, 2.0, 0x222222, 0, 6); b.cyl('glow', s * .85, 3.78, 2.7, .035, .035, .07, G, 0, 8); }
  b.box('hull', 0, 1.95, 2.45, 1.5, .4, .7, C2); root.add(b.build()); const W = wheels(root, .62, .44, both(-2.1, .7, 2.2).map(([s, z]) => [s * 1.08, z]), 0x8d918b);
  const turret = new THREE.Group(); turret.position.set(0, 1.76, .75); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .1, 0, .7, .82, .2, K, 0, 30); t.cyl('steel', 0, .5, 0, .26, .4, .7, C2, 0, 24); for (const s of [-1, 1]) t.box('hull', s * .4, .85, 0, .14, .8, .5, C2); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, 1.1, 0); turret.add(barrel); const dish = new THREE.Group(); dish.rotation.x = .75; barrel.add(dish); const g = new Batch(), pts = Array.from({ length: 15 }, (_, i) => V(.12 + i * .1, (i / 14) ** 2 * .52)), bowl = new THREE.LatheGeometry([...pts, ...pts.map(p => V(p.x + .02, p.y - .07)).reverse()], 44);
  g.add('hull', bowl, [0, 0, -.35], 0xe4e5de, [-Math.PI / 2, 0, 0]); g.add('steel', new THREE.TorusGeometry(1.53, .045, 10, 48), [0, 0, -.88], C2); g.add('glow', new THREE.TorusGeometry(1.05, .018, 8, 44), [0, 0, -.7], G); g.cyl('steel', 0, 0, -.1, .3, .42, .5, K, RX, 24); for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 2; g.add('steel', new THREE.CylinderGeometry(.022, .022, 1.42, 8).rotateX(Math.PI / 2).rotateX(-.95).rotateZ(a - Math.PI / 2), [Math.cos(a) * .62, Math.sin(a) * .62, -1.2], 0x8d918b); } g.cyl('steel', 0, 0, -1.6, .13, .17, .3, K, RX, 20); g.add('glow', new THREE.SphereGeometry(.12, 18, 12), [0, 0, -1.44], 0xff7a4a); dish.add(g.build());
  return { root, turret, barrel, wheels: W, wr: .62, bz: .001 };
}

// A carrier full of hunting drones.
export function buildHornet() {
  const root = new THREE.Group(), b = new Batch(), C = 0x2c2f33, C2 = 0x1c1e21, K = 0x111214, Y = 0xe0a81e;
  b.add('hull', profile([[-3.4, .82], [-3.55, 1.0], [-2.7, 1.9], [-1.9, 2.12], [-1.25, 2.12], [-1.05, 1.5], [3.2, 1.5], [3.35, 1.2], [3.2, .72], [-3.0, .66]], 2.1, .08), [0, 0, 0], C); screen(b, 1.75, [-3.55, 1], [-2.7, 1.9], .72, 0x1a1206); b.box('steel', 0, .64, 0, 1.4, .2, 6.0, K);
  for (const s of [-1, 1]) { b.box('hull', s * 1.1, 1.36, .2, .2, .34, 5.6, C2); for (let i = 0; i < 5; i++) b.box('paint', s * 1.21, 1.36, -1.6 + i * .95, .02, .2, .42, i % 2 ? K : Y, 1, [.6, 0, 0]); b.box('glow', s * .62, 1.02, -3.56, .56, .06, .03, 0xffc53a); b.box('glow', s * .7, 1.2, 3.34, .42, .08, .03, 0xd8241a); }
  root.add(b.build()); const W = wheels(root, .58, .42, both(-2.4, -1.05, 1.15, 2.5).map(([s, z]) => [s * 1.08, z]), Y);
  const turret = new THREE.Group(); turret.position.set(0, 1.52, 1.0); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .08, 0, .95, 1.0, .16, K, 0, 30); for (const s of [-1, 1]) t.box('hull', s * 1.16, .62, .1, .12, 1.0, 1.0, C2); t.box('steel', -1.3, .72, -.35, .2, .24, .55, K); t.cyl('gun', -1.3, .76, -1.0, .035, .035, 1.0, 0x1a1b1d, RX, 10); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .75, .2); turret.add(barrel); const hive = new THREE.Group(); hive.rotation.x = .5; barrel.add(hive); const g = new Batch(); g.box('hull', 0, .1, .35, 2.1, 1.25, 1.5, C);
  for (let r = 0; r < 3; r++) for (let c = 0; c < (r % 2 ? 4 : 5); c++) { const x = (c - (r % 2 ? 1.5 : 2)) * .4, y = .1 + (r - 1) * .36; g.add('steel', new THREE.CylinderGeometry(.215, .215, .16, 6).rotateX(Math.PI / 2), [x, y, -.46], Y); g.add('steel', new THREE.CylinderGeometry(.17, .17, .18, 6).rotateX(Math.PI / 2), [x, y, -.47], K); g.add('glow', new THREE.SphereGeometry(.055, 10, 8), [x, y, -.55], 0xffb020); } hive.add(g.build());
  const tip = new THREE.Object3D(); tip.position.set(0, .1, -.7); hive.add(tip); return { root, turret, barrel, wheels: W, wr: .58, bz: .2, tip };
}
// One of its drones.
export function buildDrone() {
  const g = new THREE.Group(), b = new Batch(); b.add('hull', new THREE.ConeGeometry(.13, .5, 10), [0, 0, -.12], 0x26282b, [-Math.PI / 2, 0, 0]); for (const s of [-1, 1]) { b.box('paint', s * .3, 0, .08, .46, .02, .2, 0xe0a81e, 1, [0, s * -.45, 0]); b.box('hull', s * .1, .1, .2, .02, .2, .16, 0x26282b, 1, [0, 0, s * -.4]); } b.add('glow', new THREE.SphereGeometry(.075, 10, 8), [0, 0, .14], 0xffb020); g.add(b.build()); return g;
}

// A crawler that carries a captured black hole and throws small ones.
export function buildVortex() {
  const root = new THREE.Group(), b = new Batch(), C = 0x4a3f5c, C2 = 0x292334, K = 0x121015, G = 0xb06aff;
  b.add('hull', profile([[-3.0, .8], [-3.05, 1.0], [-2.0, 1.5], [-1.2, 1.62], [2.5, 1.62], [2.95, 1.25], [2.8, .62], [-2.6, .55]], 1.9, .08), [0, 0, 0], C); screen(b, 1.2, [-3.05, 1], [-2, 1.5], .5);
  const L = 2.3, R = .5, cy = .53, per = 4 * L + 2 * Math.PI * R, n = 60, shoe = new THREE.BoxGeometry(.56, .08, per / n * .82);
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) { let d = i / n * per, z, y, a; if (d < 2 * L) { z = -L + d; y = cy + R; a = 0; } else if (d < 2 * L + Math.PI * R) { a = (d - 2 * L) / R; z = L + Math.sin(a) * R; y = cy + Math.cos(a) * R; } else if (d < 4 * L + Math.PI * R) { z = L - (d - 2 * L - Math.PI * R); y = cy - R; a = Math.PI; } else { a = Math.PI + (d - 4 * L - Math.PI * R) / R; z = -L + Math.sin(a) * R; y = cy + Math.cos(a) * R; } b.add('steel', shoe, [s * 1.32, y, z], i % 2 ? 0x2b2830 : 0x37333d, [a, 0, 0]); }
    for (let i = 0; i < 5; i++) { b.cyl('steel', s * 1.32, .5, -2.1 + i * 1.05, .4, .4, .4, C2, wheelRot, 24); b.cyl('glow', s * 1.53, .5, -2.1 + i * 1.05, .1, .1, .03, G, wheelRot, 16); }
    b.box('hull', s * 1.32, 1.17, 0, .68, .08, 5.4, C); b.box('hull', s * 1.62, 1.0, 0, .08, .34, 4.8, C2); b.box('glow', s * 1.67, 1.02, 0, .02, .06, 4.4, G); b.box('glow', s * .55, 1.06, -3.0, .44, .08, .03, 0xf2e8ff); b.box('glow', s * .6, 1.1, 2.92, .4, .08, .03, 0xd8241a);
  } root.add(b.build());
  const turret = new THREE.Group(); turret.position.set(0, 1.64, .35); root.add(turret); const t = new Batch(); t.cyl('steel', 0, .08, 0, .85, .95, .16, K, 0, 30); for (const s of [-1, 1]) { t.box('hull', s * .92, .62, .1, .2, 1.1, .8, C2); t.box('glow', s * 1.03, .62, .1, .02, .8, .08, G); } t.box('hull', 0, .35, .95, 1.3, .55, .6, C); turret.add(t.build());
  const barrel = new THREE.Group(); barrel.position.set(0, .85, -.05); turret.add(barrel); const g = new Batch(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.add('hull', profile([[-1.7, .3], [-1.75, .4], [-.6, .78], [.4, .72], [.45, .58], [-.5, .6]], .16, .02).rotateZ(a), [0, 0, 0], C2); g.add('glow', new THREE.SphereGeometry(.05, 10, 8), [Math.cos(a + Math.PI / 2) * .36, Math.sin(a + Math.PI / 2) * .36, -1.75], G); } g.add('steel', new THREE.TorusGeometry(.7, .09, 12, 40), [0, 0, .1], K); g.add('glow', new THREE.SphereGeometry(.34, 28, 20), [0, 0, -.15], 0x000000); barrel.add(g.build());
  const rings = [0, 1].map(i => { const h = new Batch(); h.add('glow', new THREE.TorusGeometry(.46 + i * .09, .022, 8, 40), [0, 0, 0], i ? 0xff8ad8 : G); const m = h.build(); m.position.z = -.15; barrel.add(m); return m; });
  return { root, turret, barrel, bz: -.05, tick(t, dt) { const v = 1.5 + 9 * Math.max(0, t.cool / t.K.cool); rings[0].rotation.x += dt * v; rings[0].rotation.y += dt * v * .6; rings[1].rotation.y -= dt * v * .9; rings[1].rotation.z += dt * v * .5; } };
}

// Everything on the ground you can drive. mode: how its main weapon works, when it is not shells or rockets. v and b: top speed forwards and back; cool: seconds between shells or rockets; mg: seconds between bullets.
export const RIDES = {
  oblivion: { op: true, mode: 'orbital', build: buildOblivion, hp: 9000, v: 15, b: 8, turn: 1.7, acc: 1.8, r: 2.05, box: 1.9, cool: 9, mg: .05, mgd: 34, mgAt: [-1.12, .54, -1.7], tt: 3.4, h: 2.7, dist: 12, up: 5.4, use: 'Drive the Oblivion', off: 'Leave the Oblivion', arms: 'Orbital railgun and machine gun', armour: 'Oblivion armour', hello: 'Oblivion: one shot from orbit swallows the whole map. Only you and this vehicle stay.' },
  tank: { build: () => buildTank('player'), v: 8, b: 5, turn: 1.25, acc: 1.9, r: 1.95, box: 1.9, cool: 2.4, dmg: 230, blast: 5.2, shell: 95, mg: .11, mgd: 22, tt: 2.4, mz: -4.4, h: 1.9, use: 'Board tank', off: 'Leave tank', arms: 'Cannon and machine gun', armour: 'Tank armour' },
  titan: { op: true, build: () => buildTank('titan'), hp: 4200, v: 11, b: 7, turn: 1.5, acc: 2.4, r: 2.1, box: 2.05, cool: .7, dmg: 360, blast: 7.5, shell: 120, twin: .4, mg: .06, mgd: 34, tt: 4, mz: -4.5, h: 2.1, use: 'Drive the Titan', off: 'Leave the Titan', arms: 'Twin cannons and machine gun', armour: 'Titan armour', hello: 'Titan: twin cannons that reload in under a second. Hold fire.' },
  buggy: { op: true, build: buildBuggy, hp: 2000, v: 19, b: 9, turn: 2.1, acc: 2.2, r: 1.4, box: 1.3, cool: .4, dmg: 230, blast: 5.6, shell: 85, twin: .64, rocket: true, mg: .045, mgd: 26, tt: 6, mz: -.8, gz: -1.7, h: 2.56, use: 'Drive the attack buggy', off: 'Leave the buggy', arms: 'Rockets and rotary gun', armour: 'Buggy armour', hello: 'Attack buggy: very fast, with endless rockets. Hold fire.' },
  storm: { op: true, mode: 'salvo', build: buildStorm, hp: 2600, v: 13, b: 7, turn: 1.5, acc: 1.8, r: 1.9, box: 1.75, n: 10, cool: 3, dmg: 210, blast: 5.4, mg: .08, mgd: 26, tt: 3, mgAt: [-1.18, .76, -1.7], h: 2.3, use: 'Drive the Storm rocket truck', off: 'Leave the rocket truck', arms: 'Ten-rocket salvo and machine gun', armour: 'Storm armour', hello: 'Storm: ten rockets at a time, up and over walls. Hold fire.' },
  juggernaut: { op: true, mode: 'flame', build: buildJuggernaut, hp: 5200, v: 16, b: 8, turn: 1.9, acc: 1.9, r: 2.05, box: 1.9, cool: 0, reach: 18, ram: 520, tt: 6, mz: -1.3, h: 3.3, dist: 10.5, up: 4.9, use: 'Drive the Juggernaut', off: 'Leave the Juggernaut', arms: 'Flamethrower and plough', armour: 'Juggernaut armour', hello: 'Juggernaut: burn what is close, ram the rest. Hold fire.' },
  thunder: { op: true, mode: 'rail', build: buildThunder, hp: 2400, v: 17, b: 9, turn: 2, acc: 2.2, r: 1.75, box: 1.6, cool: 1, dmg: 900, mg: .07, mgd: 28, tt: 5, mz: -3.7, mgAt: [.52, .84, -1.1], h: 2.2, use: 'Drive the Thunder', off: 'Leave the Thunder', arms: 'Beam cannon and machine gun', armour: 'Thunder armour', hello: 'Thunder: its beam goes through men and tanks in a line. Hold fire.' },
  colossus: { op: true, build: buildColossus, hp: 9000, v: 10, b: 6, turn: 1.8, acc: 2.2, r: 1.9, box: 1.6, cool: .32, dmg: 340, blast: 6.5, shell: 90, twin: 1.5, my: .98, mz: -1, rocket: true, mg: .035, mgd: 60, mgAt: [1.95, .47, -2.9], mgTwin: true, tt: 3.4, h: 5, eye: 5.2, dist: 14, up: 7.6, use: 'Pilot the Colossus', off: 'Leave the Colossus', arms: 'Rockets, two rotary guns, crushing feet', armour: 'Colossus armour', hello: 'Colossus: walk over your enemies, or hold fire.' },
  tempest: { op: true, mode: 'arc', build: buildTempest, hp: 5000, v: 25, b: 12, turn: 2.3, acc: 1.5, r: 1.75, box: 1.6, cool: .3, reach: 70, jumps: 9, tt: 6, mz: -1.95, h: 2.3, eye: 2.6, dist: 10.5, up: 4.4, use: 'Drive the Tempest', off: 'Leave the Tempest', arms: 'Chain lightning', armour: 'Tempest armour', hello: 'Tempest: lightning jumps from enemy to enemy. Hold fire.' },
  doomsday: { op: true, mode: 'nuke', build: buildDoomsday, hp: 6000, v: 13, b: 7, turn: 1.4, acc: 1.6, r: 1.95, box: 1.85, cool: 5, dmg: 6000, blast: 26, mg: .06, mgd: 30, mgAt: [-1.25, .6, -1.8], tt: 2.6, h: 2.6, dist: 11, up: 5, use: 'Drive the Doomsday', off: 'Leave the Doomsday', arms: 'Giant missile and machine gun', armour: 'Doomsday armour', hello: 'Doomsday: one missile clears a whole camp. Aim far away, then fire.' },
  helios: { op: true, mode: 'sky', build: buildHelios, hp: 5500, v: 17, b: 9, turn: 1.9, acc: 2, r: 1.85, box: 1.7, cool: 0, reach: 130, tt: 5, h: 2.8, dist: 11, up: 5.4, use: 'Drive the Helios', off: 'Leave the Helios', arms: 'Satellite beam', armour: 'Helios armour', hello: 'Helios: hold fire and a beam falls from the sky. Drag it over your enemies.' },
  hornet: { op: true, mode: 'hive', build: buildHornet, hp: 5000, v: 18, b: 9, turn: 1.8, acc: 2, r: 1.9, box: 1.75, n: 8, cool: 2.4, dmg: 900, blast: 5.5, reach: 160, mg: .06, mgd: 30, mgAt: [-1.3, .76, -1.6], tt: 4, h: 2.4, dist: 10.5, up: 4.6, use: 'Drive the Hornet', off: 'Leave the Hornet', arms: 'Eight hunting drones and machine gun', armour: 'Hornet armour', hello: 'Hornet: its drones hunt enemies by themselves. Hold fire.' },
  vortex: { op: true, mode: 'pit', build: buildVortex, hp: 7000, v: 14, b: 8, turn: 1.8, acc: 2, r: 1.85, box: 1.75, cool: 3.4, mz: -1.9, tt: 4.5, h: 2.5, dist: 10.5, up: 4.6, use: 'Drive the Vortex', off: 'Leave the Vortex', arms: 'Black hole cannon', armour: 'Vortex armour', hello: 'Vortex: a black hole pulls everyone in, then bursts. Aim and fire.' },
  quake: { op: true, mode: 'quake', build: buildQuake, hp: 8000, v: 14, b: 8, turn: 1.8, acc: 2, r: 2.05, box: 1.95, cool: 1.1, reach: 85, ram: 1100, tt: 4, mz: -2, h: 2.4, dist: 11, up: 4.9, use: 'Drive the Quake', off: 'Leave the Quake', arms: 'Ground waves and drill', armour: 'Quake armour', hello: 'Quake: it splits the ground, and walls do not help. Drill through tanks. Hold fire.' },
  glacier: { op: true, mode: 'frost', build: buildGlacier, hp: 5500, v: 17, b: 9, turn: 1.9, acc: 2, r: 1.85, box: 1.7, cool: .8, reach: 26, tt: 5, mz: -1.9, h: 2.8, dist: 10.5, up: 4.9, use: 'Drive the Glacier', off: 'Leave the Glacier', arms: 'Freezing breath', armour: 'Glacier armour', hello: 'Glacier: freeze them and they break into pieces. Hold fire.' },
  meteor: { op: true, mode: 'meteor', build: buildMeteor, hp: 6500, v: 15, b: 8, turn: 1.7, acc: 1.9, r: 1.95, box: 1.8, n: 9, cool: 2, reach: 120, tt: 4, h: 2.7, dist: 11, up: 5.2, use: 'Drive the Meteor', off: 'Leave the Meteor', arms: 'Meteor rain', armour: 'Meteor armour', hello: 'Meteor: burning rocks fall where you aim. Hold fire.' },
  saucer: { op: true, sky: true, mode: 'disc', build: buildSaucer, hp: 6000, v: 24, b: 13, turn: 2.2, acc: 1.9, r: 2.3, box: 2.2, n: 3, cool: 1, dmg: 700, tt: 7, mz: -1, h: 1.4, eye: 1.9, dist: 12, up: 4.6, use: 'Fly the Saucer', off: 'Leave the Saucer', arms: 'Bouncing discs and lifting beam', armour: 'Saucer armour', hello: 'Saucer: bouncing discs that look for enemies. Hold fire.', tip: 'Space: up. Shift: down. Fly over enemies to beam them up.' },
};

export function buildTruck() {
  const b = new Batch(), c = 0x64633f, c2 = 0x4d4c31, k = 0x1d1c1a;
  b.box('steel', 0, .75, .1, 1.0, .22, 6, 0x2c2a26);
  b.add('paint', profile([[-3.0, .75], [-3.05, 1.35], [-2.1, 1.5], [-1.7, 2.25], [-.75, 2.3], [-.7, .75]], 2.1, .05), [0, 0, 0], c);
  b.box('glass', 0, 1.86, -1.93, 1.75, .56, .04, 0x1b2429, 1, [.49, 0, 0]);
  for (const s of [-1, 1]) {
    b.box('glass', s * 1.055, 1.88, -1.2, .02, .48, .62, 0x1b2429); b.box('paint', s * 1.07, 1.1, -1.2, .02, .75, .9, c2); b.box('steel', s * 1.2, 1.9, -1.75, .22, .3, .05, k);
    b.cyl('steel', s * .78, 1.08, -3.07, .14, .14, .06, 0xcfcab8, [Math.PI / 2, 0, 0], 16);
    for (const z of [-2.2, 1.05, 2.15]) { b.cyl('poly', s * .95, .5, z, .5, .5, .34, k, wheelRot, 24); b.cyl('paint', s * 1.13, .5, z, .27, .27, .03, c2, wheelRot, 16); b.cyl('steel', s * 1.16, .5, z, .1, .1, .05, 0x55534a, wheelRot, 10); }
    b.box('paint', s * .95, 1.05, -2.25, .5, .08, 1.3, c2); b.box('wood', s * 1.13, 1.45, 1.2, .06, .7, 3.7, 0x6e6748, 1);
    b.cyl('paint', s * .9, .72, -.15, .24, .24, .8, c2, [Math.PI / 2, 0, 0], 14);
  }
  b.box('steel', 0, .62, -3.18, 2.2, .24, .16, 0x35332c); for (let i = 0; i < 7; i++) b.box('steel', -.42 + i * .14, 1.05, -3.06, .05, .42, .05, k);
  b.box('wood', 0, 1.06, 1.2, 2.3, .1, 3.7, 0x6e6748, 1); b.box('wood', 0, 1.45, 3.05, 2.3, .7, .06, 0x6e6748, 1); b.box('wood', 0, 1.45, -.62, 2.3, .7, .06, 0x6e6748, 1);
  const arc = new THREE.Shape(); arc.moveTo(-1.16, 0); arc.lineTo(-1.14, .8); arc.quadraticCurveTo(-1.05, 1.25, 0, 1.3); arc.quadraticCurveTo(1.05, 1.25, 1.14, .8); arc.lineTo(1.16, 0);
  b.add('cloth', new THREE.ExtrudeGeometry(arc, { depth: 3.6, bevelEnabled: false, curveSegments: 10 }), [0, 1.75, -.6], 0x777150);
  for (let i = 0; i < 5; i++) b.box('cloth', 0, 3.03, -.55 + i * .88, 1.3, .05, .07, 0x5d583d);
  return b.build();
}

export function buildHeli() {
  const root = new THREE.Group(), b = new Batch(), c = 0x5d665e, c2 = 0x47504a;
  b.add('paint', profile([[-4.2, 1.2], [-4.4, 1.6], [-3.6, 2.25], [-2.7, 2.95], [-1.2, 3.25], [2.2, 3.25], [3.3, 2.9], [3.3, 2.1], [2.4, .95], [-3.4, .85]], 2.3, .22), [0, 0, 0], c);
  b.add('paint', profile([[2.6, 3.1], [9.2, 3.2], [9.4, 2.85], [3.0, 2.0]], .7, .12), [0, 0, 0], c); b.add('paint', profile([[8.3, 3.0], [9.8, 5.2], [10.5, 5.2], [9.7, 2.9]], .22, .05), [0, 0, 0], c2); b.box('paint', 0, 3.1, 8.7, 3, .1, .7, c2);
  b.box('paint', 0, 3.6, .3, 1.5, .75, 3.2, c2); for (const s of [-1, 1]) {
    b.cyl('steel', s * .75, 3.55, .4, .3, .34, 2.2, 0x3b3e3b, [Math.PI / 2, 0, 0], 16); b.box('poly', s * 1.16, 2.0, .3, .04, 1.55, 2.2, 0x0e0f10); b.box('glass', s * 1.16, 2.2, -2.2, .03, .7, .9, 0x1a2530); for (let i = 0; i < 2; i++) b.box('glass', s * 1.17, 2.25, 1.9 + i * .0, .03, .5, .5, 0x1a2530);
    b.cyl('poly', s * 1.25, .38, .9, .38, .38, .25, 0x1b1b1b, wheelRot, 18); b.cyl('steel', s * 1.15, .75, .9, .06, .06, .9, 0x777777, 0, 8);
  }
  b.box('glass', 0, 2.42, -3.2, 1.9, .9, .05, 0x16222c, 1, [.62, 0, 0]); b.cyl('poly', 0, .32, -3.0, .3, .3, .22, 0x1b1b1b, wheelRot, 16); b.cyl('steel', 0, 4.2, .3, .14, .2, .7, 0x3a3a38, 0, 10); b.box('glow', 0, 5.25, 10.2, .12, .12, .12, 0xff2a1a);
  root.add(b.build());
  const rotor = new THREE.Group(); rotor.position.set(0, 4.5, .3); const r = new Batch(); for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4; r.box('poly', Math.cos(a) * 3.9, 0, -Math.sin(a) * 3.9, 7.2, .05, .34, 0x26282a, 0, [0, a, 0]); } rotor.add(r.build()); root.add(rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(7.6, 40), new THREE.MeshBasicMaterial({ color: 0x15171a, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; rotor.add(disc);
  const tail = new THREE.Group(); tail.position.set(.35, 4.8, 10); const q = new Batch(); for (let i = 0; i < 4; i++) q.box('poly', 0, 0, 0, .04, 2.6, .18, 0x26282a, 0, [i * Math.PI / 4, 0, 0]); tail.add(q.build()); root.add(tail);
  return { root, rotor, tail };
}

// The helicopter you fly: a smooth lofted body, stub wings with rocket pods, a chin gun and skids.
export function buildGunship() {
  const C = 0x59646a, C2 = 0x444e54, K = 0x1c1e20, rx = [Math.PI / 2, 0, 0], root = new THREE.Group(), b = new Batch();
  // stations along the body: z, half width, half height, centre height, squareness
  const ST = [[-4.7, .05, .05, 1.3, 2], [-4.55, .27, .2, 1.3, 2.1], [-3.9, .56, .41, 1.36, 2.4], [-3.1, .8, .66, 1.5, 2.6], [-2.1, 1.0, 1.04, 1.8, 2.8], [-.8, 1.08, 1.16, 1.88, 3], [.8, 1.06, 1.14, 1.9, 3], [1.9, .86, .95, 2.0, 2.6], [2.8, .5, .62, 2.2, 2.3], [3.8, .31, .38, 2.36, 2], [5.6, .23, .27, 2.46, 2], [7.4, .17, .2, 2.56, 2], [7.7, .04, .06, 2.58, 2]];
  const at = z => { let i = 0; while (i < ST.length - 2 && z > ST[i + 1][0]) i++; const a = ST[Math.max(0, i - 1)], p = ST[i], q = ST[i + 1], n = ST[Math.min(ST.length - 1, i + 2)], t = Math.max(0, Math.min(1, (z - p[0]) / (q[0] - p[0]))), d = q[0] - p[0]; return [1, 2, 3, 4].map(k => { const m0 = (q[k] - a[k]) / (q[0] - a[0] || 1) * d, m1 = (n[k] - p[k]) / (n[0] - p[0] || 1) * d, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * q[k] + (t3 - t2) * m1; }); };
  const skin = (z0, z1, a0, a1, off, nz, na) => { // angle 0 is the right side, a quarter turn is the top
    const P = [], U = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= na; i++) { const z = z0 + (z1 - z0) * j / nz, a = a0 + (a1 - a0) * i / na, [w, h, y, e] = at(z), c = Math.cos(a), s = Math.sin(a), r = Math.pow(Math.pow(Math.abs(c), e) + Math.pow(Math.abs(s), e), -1 / e); P.push(c * r * (Math.max(.01, w) + off), y + s * r * (Math.max(.01, h) + off), z); U.push(z / 2, a); if (j < nz && i < na) { const k = j * (na + 1) + i, m = k + na + 1; I.push(k, k + 1, m, k + 1, m + 1, m); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const PI = Math.PI; b.add('hull', skin(-4.7, 7.7, -PI / 2, PI * 1.5, 0, 74, 34), [0, 0, 0], C);
  for (const s of [-1, 1]) { // glazing: windscreen halves, side windows, cabin windows
    const f = (z0, z1, a0, a1) => b.add('glass', skin(z0, z1, s > 0 ? a0 : PI - a1, s > 0 ? a1 : PI - a0, .03, 22, 16), [0, 0, 0], 0x12202b);
    f(-3.35, -1.75, .52, PI / 2 - .04); f(-3.0, -1.75, -.02, .46); f(-1.6, -.95, .05, .62); f(.75, 1.35, .1, .6); b.add('hull', skin(-.82, .62, s > 0 ? -.72 : PI - .66, s > 0 ? .66 : PI + .72, .02, 22, 18), [0, 0, 0], C2); b.add('glass', skin(-.55, .35, s > 0 ? .1 : PI - .56, s > 0 ? .56 : PI - .1, .035, 16, 10), [0, 0, 0], 0x12202b); b.box('steel', s * 1.1, 1.72, .45, .04, .05, .2, 0x9a9c98);
    // skids
    b.cyl('steel', s * 1.18, .1, -.35, .055, .055, 4.2, 0x3a3d3d, rx, 12); b.add('steel', new THREE.TorusGeometry(.38, .055, 8, 10, PI / 2.6), [s * 1.18, .48, -2.44], 0x3a3d3d, [0, -PI / 2, -PI / 2]); for (const z of [-1.5, .9]) b.cyl('steel', s * .96, .52, z, .04, .05, 1.0, 0x3a3d3d, [0, 0, s * .5], 10);
    // stub wing, rocket pod and missile rail
    b.box('hull', s * 1.6, 1.42, .1, 1.3, .09, .72, C2, 1, [0, 0, s * -.05]); b.cyl('hull', s * 1.98, 1.16, -.05, .21, .21, 1.35, 0x4a5236, rx, 22); b.cyl('steel', s * 1.98, 1.16, -.74, .16, .21, .06, K, rx, 22); for (let i = 0; i < 7; i++) { const a = i * PI / 3, r = i ? .11 : 0; b.cyl('poly', s * 1.98 + Math.cos(a) * r, 1.16 + Math.sin(a) * r, -.775, .036, .036, .02, 0x050505, rx, 10); } b.box('steel', s * 1.98, 1.37, .0, .06, .14, .5, K);
    // engine intakes and exhausts
    b.cyl('hull', s * .5, 3.12, .55, .3, .34, 2.1, C2, rx, 18); b.cyl('poly', s * .5, 3.12, -.52, .24, .24, .05, 0x0a0a0a, rx, 18); b.cyl('steel', s * .56, 3.12, 1.75, .2, .24, .4, 0x5b5148, [PI / 2, 0, s * .22], 16);
    b.box('glow', s * 1.12, 1.62, -2.2, .05, .06, .1, s > 0 ? 0x30ff60 : 0xff3020); b.box('hull', s * .72, 2.62, 6.3, 1.25, .06, .5, C2); b.box('hull', s * 1.34, 2.72, 6.35, .05, .7, .62, C2);
  }
  b.add('hull', new THREE.SphereGeometry(1, 24, 14), [0, 3.05, .5], C, [0, 0, 0], [.72, .42, 2.0]); b.cyl('steel', 0, 3.55, .1, .1, .17, .7, 0x4a4b49, 0, 14); b.cyl('steel', 0, 3.86, .1, .26, .22, .16, 0x35373a, 0, 16);
  b.add('hull', profile([[6.9, 2.5], [7.75, 4.15], [8.3, 4.15], [7.95, 2.5]], .16, .05), [0, 0, 0], C2); b.box('steel', 0, 1.9, 7.5, .05, .7, .05, 0x3a3d3d, 1, [-.4, 0, 0]); b.box('glow', 0, 4.24, 8.0, .08, .08, .08, 0xff2a1a);
  b.add('poly', new THREE.SphereGeometry(.24, 18, 12), [0, .92, -3.75], K); b.cyl('glass', 0, .93, -3.98, .11, .11, .03, 0x223a52, rx, 16); b.cyl('steel', .75, 2.75, -3.2, .012, .012, .7, 0x888888, rx, 6);
  root.add(b.build());
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(.62, .42), new THREE.MeshStandardMaterial({ map: A.tex.flag, roughness: .7 })); for (const s of [-1, 1]) { const m = s > 0 ? fl : fl.clone(); m.position.set(s * .31, 2.45, 4.6); m.rotation.y = s * PI / 2; root.add(m); }
  const gun = new THREE.Group(); gun.position.set(0, .86, -2.75); const q = new Batch(); q.cyl('gun', 0, 0, 0, .17, .2, .22, 0x2a2c2e, 0, 16); q.box('gun', 0, -.13, -.1, .16, .16, .5, 0x26282a); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; q.cyl('gun', Math.cos(a) * .035, -.13 + Math.sin(a) * .035, -.75, .016, .016, .95, 0x1c1d1f, rx, 8); } q.cyl('gun', 0, -.13, -1.1, .06, .06, .05, 0x1c1d1f, rx, 12); gun.add(q.build()); root.add(gun);
  const rotor = new THREE.Group(); rotor.position.set(0, 3.95, .1); const r = new Batch(); for (let i = 0; i < 4; i++) { const a = i * PI / 2; r.box('poly', Math.cos(a) * 2.75, 0, -Math.sin(a) * 2.75, 4.7, .045, .3, 0x202326, 0, [.05, a, 0]); r.box('steel', Math.cos(a) * .4, 0, -Math.sin(a) * .4, .5, .08, .13, 0x4a4b49, 0, [0, a, 0]); r.box('poly', Math.cos(a) * 4.95, .001, -Math.sin(a) * 4.95, .3, .047, .3, 0xc9b24a, 0, [.05, a, 0]); } rotor.add(r.build()); root.add(rotor);
  const disc = (n, x, y, z, vert) => { const m = new THREE.Mesh(new THREE.RingGeometry(n * .12, n, 48, 1), new THREE.MeshBasicMaterial({ color: 0x1a1d20, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); m.position.set(x, y, z); if (vert) m.rotation.y = PI / 2; else m.rotation.x = -PI / 2; root.add(m); return m; }, blur = disc(5.1, 0, 3.96, .1), blur2 = disc(.85, .24, 3.75, 8.0, true);
  const tail = new THREE.Group(); tail.position.set(.2, 3.75, 8.0); const u = new Batch(); for (let i = 0; i < 2; i++) u.box('poly', 0, 0, 0, .03, 1.7, .14, 0x202326, 0, [i * PI / 2, 0, 0]); tail.add(u.build()); root.add(tail);
  return { root, rotor, tail, gun, blur, blur2 };
}
