// More words for the level builder: flat roofs and helipads, ziplines, tunnels, things to jump over and abandoned hangars.
import * as THREE from 'three';
import { A, Batch, boxGeo } from './assets.js';
import { World } from './world.js';

const SIDE = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }, YAW = { s: Math.PI, n: 0, e: -Math.PI / 2, w: Math.PI / 2 };
const seeded = (x, z) => { let s = Math.abs(Math.round(x * 131 + z * 577)) + 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

Object.assign(World.prototype, {
  // A flat roof you can stand on, with a ladder on one side. `pad` paints a helipad on it.
  roof(x, z, w, d, h, side, pad) {
    const b = this.batch, y = h + .4, W = w + .5, D = d + .5, [nx, nz] = SIDE[side], q = seeded(x, z);
    b.box('concrete', x, h + .2, z, W, .4, D, 0xa09a8c, 3); this.solid(x, h, z, W, .4, D, { deck: true, mat: 'concrete' });
    for (const s of [-1, 1]) { b.box('paint', x, y + .006, z + s * (D / 2 - .13), W, .02, .16, 0xd9b03a); b.box('paint', x + s * (W / 2 - .13), y + .006, z, .16, .02, D, 0xd9b03a); }
    // ladder near the corner, clear of a parked helicopter
    const lx = nx ? x + nx * (W / 2 + .2) : x + w / 2 - 1.1, lz = nz ? z + nz * (D / 2 + .2) : z + d / 2 - 1.1;
    this.ladder(lx, lz, -nx, -nz, y, nx ? x + nx * (w / 2 - .7) : lx, nz ? z + nz * (d / 2 - .7) : lz); this.keep.push([lx + nx * 1.6, lz + nz * 1.6, 1.6]);
    const deck = { x, z, y, w: W, d: D, pad: !!pad }; this.decks.push(deck);
    const cx = x - (nx > 0 ? 1 : nx < 0 ? -1 : 1) * (w / 2 - .8), cz = z - (nz > 0 ? 1 : nz < 0 ? -1 : 1) * (d / 2 - .8); // the corner away from the ladder
    if (!pad) { // cover and a dish
      this.crate(cx, cz, 1.1, y, q() * .3); b.cyl('steel', x + (x - cx) * .1, y + .02, z, .5, .5, .04, 0x6d6a60, 0, 18);
      const ax = cx, az = 2 * z - cz; b.cyl('steel', ax, y + .5, az, .04, .05, 1, 0x77746a, 0, 8); b.add('paint', new THREE.SphereGeometry(.55, 20, 8, 0, 6.3, 0, 1.05), [ax, y + 1.15, az], 0xc9c5b8, [2.3, .6, 0]); return deck;
    }
    const R = Math.min(w, d) / 2 - .3, m = new THREE.Mesh(new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: A.tex.pad, roughness: .9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(x, y + .025, z); m.receiveShadow = true; this.root.add(m);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + .26, u = Math.cos(a) * (R + .08), v = Math.sin(a) * (R + .08); b.cyl('steel', x + u, y + .05, z + v, .08, .11, .1, 0x3a3a36, 0, 10); b.box('glow', x + u, y + .12, z + v, .1, .05, .1, 0x7dffb0); }
    // safety net round the edge, open on the ladder side
    for (const [ax, az] of Object.values(SIDE)) { if (ax === nx && az === nz) continue; const L = ax ? D : W, ex = x + ax * W / 2, ez = z + az * D / 2; for (const [o, u] of [[.38, .1], [.72, .2], [1.05, .32]]) b.box('steel', ex + ax * o, h + .2 + u, ez + az * o, ax ? .03 : L, .03, ax ? L : .03, 0x8b877a); const n = Math.round(L / 1.4); for (let i = 0; i <= n; i++) { const t = (i / n - .5) * L; b.box('steel', ex + ax * .53 + (ax ? 0 : t), h + .36, ez + az * .53 + (ax ? t : 0), ax ? 1.1 : .035, .035, ax ? .035 : 1.1, 0x6f6b60, 1, ax ? [0, 0, ax * .29] : [az * -.29, 0, 0]); } }
    // windsock
    b.cyl('steel', cx, y + 1.3, cz, .025, .04, 2.6, 0xb8b4a8, 0, 8); for (let i = 0; i < 4; i++) b.cyl('cloth', cx + .28 + i * .34, y + 2.5 - i * .035, cz, .1 - i * .014, .115 - i * .014, .34, i % 2 ? 0xe9e4d6 : 0xe0702a, [0, 0, Math.PI / 2 - .1], 12);
    this.pads.push({ x, z, ry: 0, y, w: W, d: D, roof: true }); return deck;
  },

  // A cable between two flat roofs. Ride it in either direction.
  zip(ax, az, bx, bz) {
    const b = this.batch, on = (x, z) => { const k = this.decks.find(k => Math.abs(x - k.x) < k.w / 2 && Math.abs(z - k.z) < k.d / 2); if (!k) throw new Error(`zipline end ${x},${z} is not on a roof`); return { x, z, y: k.y }; }, a = on(ax, az), c = on(bx, bz), L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, ry = Math.atan2(-uz, ux), P = (e, f, s, y) => [e.x + ux * f - uz * s, e.y + y, e.z + uz * f + ux * s];
    for (const [e, k] of [[a, 1], [c, -1]]) {
      for (const s of [-1, 1]) { b.box('steel', ...P(e, 0, s * .62, 1.5), .1, 3.02, .1, 0xc79a2e, 1, [0, ry, 0]); b.box('steel', ...P(e, 0, s * .62, .04), .4, .08, .4, 0x5a564c, 1, [0, ry, 0]); b.box('steel', ...P(e, -k * .55, s * .62, 1.35), .06, 2.95, .06, 0x8f7330, 1, [0, ry, k * -.4]); }
      b.box('steel', ...P(e, 0, 0, 3.0), .12, .12, 1.5, 0xc79a2e, 1, [0, ry, 0]); b.cyl('steel', ...P(e, 0, 0, 2.86), .13, .13, .08, 0x3a3832, [Math.PI / 2, 0, 0], 16); b.box('glow', ...P(e, 0, .7, 3.12), .1, .08, .1, 0x8fe6ff);
    }
    const z = { a, b: c, L, sag: L * .028 }, pts = []; z.at = s => { const t = s / L; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, y: a.y + (c.y - a.y) * t + 2.82 - z.sag * 4 * t * (1 - t) }; };
    for (let i = 0; i <= 20; i++) { const p = z.at(L * i / 20); pts.push(new THREE.Vector3(p.x, p.y, p.z)); } b.add('steel', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .022, 6), [0, 0, 0], 0x4a4a48);
    if (!this.trolley) { const t = new Batch(); for (const s of [-1, 1]) t.cyl('steel', s * .13, .07, 0, .07, .07, .06, 0x3a3832, [Math.PI / 2, 0, 0], 16); t.box('steel', 0, .02, .05, .42, .12, .03, 0xc79a2e); t.box('steel', 0, -.12, 0, .04, .26, .04, 0x5a564c); t.cyl('gun', 0, -.26, 0, .02, .02, .62, 0x222222, [Math.PI / 2, 0, 0], 10); this.trolley = t.build(); this.trolley.visible = false; this.root.add(this.trolley); }
    this.zips.push(z); return z;
  },

  // A covered passage from one point to another, straight along x or z.
  tunnel(x0, z0, x1, z1, block = true) {
    const b = this.batch, side = x0 !== x1, L = Math.abs(side ? x1 - x0 : z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = 3, H = 3.1, t = .45, q = seeded(cx, cz), at = (s, l) => side ? [cx + l, cz + s] : [cx + s, cz + l];
    const put = (m, s, y, l, ws, h, wl, col, uv = 2.5, solid) => { const [px, pz] = at(s, l), w = side ? wl : ws, d = side ? ws : wl; b.add(m, boxGeo(w, h, d, uv), [px, y, pz], col); if (solid) this.solid(px, y - h / 2, pz, w, h, d); };
    for (const s of [-1, 1]) { put('concrete', s * (W / 2 + t / 2), H / 2, 0, t, H, L, 0x8f8a7e, 3); put('inner', s * (W / 2 - .02), H / 2, 0, .04, H, L - .2, 0x6d675c, 2.2); const [px, pz] = at(s * (W / 2 + .9), 0); this.solid(px, 0, pz, side ? L : 1.8, H + .3, side ? 1.8 : L); }
    put('concrete', 0, H + .15, 0, W + t * 2, .3, L, 0x8f8a7e, 3); put('inner', 0, H - .01, 0, W, .04, L - .2, 0x57524a, 2.2); put('inner', 0, .025, 0, W, .05, L + 1, 0x6a645a, 2); { const [px, pz] = at(0, 0); this.solid(px, H, pz, side ? L : 5, 1, side ? 5 : L, { deck: true, mat: 'concrete' }); }
    const n = Math.round(L / 2.6); for (let i = 0; i <= n; i++) { const l = (i / n - .5) * (L - .5); for (const s of [-1, 1]) put('steel', s * (W / 2 - .09), H / 2, l, .12, H, .16, 0x5b4a3a, 1); put('steel', 0, H - .1, l, W, .14, .16, 0x5b4a3a, 1); if (i % 2 && i < n) { put('steel', 0, H - .21, l, .3, .06, .3, 0x35332e); put('glow', 0, H - .26, l, .16, .05, .16, 0xffd08a); } }
    for (const s of [-1, 1]) put('steel', s * (W / 2 - .12), H - .55, 0, .05, .05, L - .4, 0x6b5a46); for (let i = 0; i < L * .8; i++) { const k = .08 + q() * .16, s = q() < .5 ? -1 : 1; put(q() < .5 ? 'brick' : 'concrete', s * (W / 2 - .15 - q() * .35), k * .4, (q() - .5) * (L - 1), k * 1.5, k * .8, k, 0x8d8073, 1); }
    // earth heaped over it
    const top = 4.35, hw = 3.3, na = 18, nl = Math.max(6, Math.round(L / 1.1)), pos = [], uv = [], idx = [], out = s => top * (1 - Math.pow(Math.abs(s) / hw, 3));
    for (let j = 0; j <= nl; j++) for (let i = 0; i <= na; i++) { const s = (i / na * 2 - 1) * hw, l = (j / nl - .5) * (L - .3), edge = j && j < nl && i && i < na, y = Math.max(-.05, out(s) + (edge ? (Math.sin(l * 1.3 + s * 2.1) + Math.sin(l * .7 - s * 3.3)) * .11 + (q() - .5) * .12 : 0)), [px, pz] = at(s, l); pos.push(px, y, pz); uv.push(l / 3.2, (s + y) / 3.2); if (j < nl && i < na) { const k = j * (na + 1) + i, m = k + na + 1; side ? idx.push(k, k + 1, m, k + 1, m + 1, m) : idx.push(k, m, k + 1, k + 1, m, m + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); b.add('sack', g, [0, 0, 0], 0xb7a382);
    // portals
    const sh = new THREE.Shape(); sh.moveTo(-hw, 0); for (let i = 0; i <= 20; i++) { const s = (i / 10 - 1) * hw; sh.lineTo(s, Math.max(0, out(s)) + .18); } sh.lineTo(hw, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H); sh.lineTo(-W / 2, H); sh.lineTo(-W / 2, 0); sh.closePath();
    for (const e of [-1, 1]) { const f = new THREE.ExtrudeGeometry(sh, { depth: .4, bevelEnabled: false }), u = f.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 3, u.getY(i) / 3); const [px, pz] = at(0, e * L / 2 - .2); b.add('concrete', f, side ? [px, 0, pz] : [px, 0, pz], 0xa8a294, [0, side ? Math.PI / 2 : 0, 0]); put('paint', 0, H + .32, e * (L / 2 + .22), 2.2, .3, .04, 0xd9b03a, 1); for (let i = 0; i < 5; i++) put('poly', -.88 + i * .44, H + .32, e * (L / 2 + .245), .2, .3, .02, 0x1c1a17, 1); }
    const rect = side ? [cx - L / 2, cx + L / 2, cz - 3.2, cz + 3.2] : [cx - 3.2, cx + 3.2, cz - L / 2, cz + L / 2], T = { x: cx, z: cz, x0, z0, x1, z1, rect, room: side ? [cx - L / 2, cx + L / 2, cz - W / 2, cz + W / 2] : [cx - W / 2, cx + W / 2, cz - L / 2, cz + L / 2], h: H };
    this.zones.push(rect); this.shelters.push({ x: cx, z: cz, rect: T.room }); this.tunnels.push(T); for (const e of [-1, 1]) this.keep.push([...at(0, e * (L / 2 + 2)), 2.5]);
    this.lights.unshift({ x: cx, y: 2.6, z: cz, c: 0xffc27a, i: 26, d: 12, small: true });
    if (block) { const l = L * .2, [bx, bz] = at(0, -l), [ex, ez] = at(0, l); this.logs(bx, bz, side ? 'z' : 'x', W); this.barrier(ex, ez, side ? 'z' : 'x', W); }
    return T;
  },

  // ---------- things to jump over (the enemy walks round them, tanks flatten them) ----------
  hurdle(key, build, x, z, along, w, h, d, o) { const g = (this[key] ||= build()).clone(); if (along === 'z') g.rotation.y = Math.PI / 2; const p = this.crushable(g, x, 0, z, along === 'z' ? d : w, h, along === 'z' ? w : d); Object.assign(p.box, o); this.hurdles.push(p); return p; },
  barrier(x, z, along = 'x', len = 3) {
    return this.hurdle('jb' + len, () => { const b = new Batch(), s = new THREE.Shape([[-.32, 0], [-.32, .1], [-.17, .36], [-.1, .95], [.1, .95], [.17, .36], [.32, .1], [.32, 0]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: len - .04, bevelEnabled: false }); g.translate(0, 0, -len / 2 + .02); g.rotateY(Math.PI / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 2.5, u.getY(i) / 2.5); b.add('concrete', g, [0, 0, 0], 0xb3ada0); const n = Math.round(len / .5); for (let i = 0; i < n; i++) for (const k of [-1, 1]) b.box('paint', (i + .5) * len / n - len / 2, .8, k * .125, len / n * .98, .16, .02, i % 2 ? 0xd9d4c6 : 0xb0392a, 1, [k * .12, 0, 0]); return b.build(); }, x, z, along, len, .95, .5);
  },
  logs(x, z, along = 'x', len = 3.4) {
    return this.hurdle('lg' + len, () => { const b = new Batch(); for (const [k, y] of [[-.4, .2], [0, .2], [.4, .2], [-.2, .55], [.2, .55]]) { b.cyl('wood', (k * 37 % 1) * .1, y, k, .2, .21, len - .1, k > .1 ? 0x7c6547 : 0x8b7150, [0, 0, Math.PI / 2], 14); } for (const s of [-1, 1]) b.box('wood', s * (len / 2 - .3), .5, .62, .1, 1, .1, 0x6b5438, 1); return b.build(); }, x, z, along, len, .76, 1.2);
  },
  tyres(x, z, along = 'x', len = 3) {
    return this.hurdle('ty' + len, () => { const b = new Batch(), n = Math.round(len / .74); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) b.add('poly', new THREE.TorusGeometry(.25, .115, 9, 20), [(i + .5) * len / n - len / 2 + ((i * 7 + k * 5) % 3 - 1) * .025, .115 + k * .225, ((i * 3 + k) % 3 - 1) * .03], k === 3 && i % 2 ? 0xc9c3b4 : 0x1f1e1d, [Math.PI / 2, 0, 0]); return b.build(); }, x, z, along, len, .9, .72);
  },
  wire(x, z, along = 'x', len = 5) { // barbed wire: shots pass through it, and it scratches
    return this.hurdle('bw' + len, () => { const b = new Batch(), pts = []; for (let i = 0; i <= len * 14; i++) { const a = i * .95; pts.push(new THREE.Vector3(i / 14 - len / 2, .45 + Math.sin(a) * .4, Math.cos(a) * .4)); } b.add('steel', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, .013, 4), [0, 0, 0], 0x8f8a80); for (let i = 0; i < pts.length; i += 2) b.box('steel', pts[i].x, pts[i].y, pts[i].z, .09, .012, .012, 0xa9a498, 1, [i, i * 2, 0]); for (const s of [-1, 0, 1]) for (const k of [-1, 1]) b.box('wood', s * (len / 2 - .1), .5, 0, .07, 1.25, .07, 0x6b5438, 1, [k * .7, 0, 0]); return b.build(); }, x, z, along, len, .85, .8, { soft: true, barb: true });
  },
  // A line of obstacles across a road: `kinds` is a word such as 'blt' (barrier, logs, tyres, wire = w).
  block(x, z, along, kinds) { const M = { b: ['barrier', 3], l: ['logs', 3.4], t: ['tyres', 3], w: ['wire', 5] }, list = [...kinds].map(k => M[k]), L = list.reduce((s, m) => s + m[1], 0); let p = -L / 2; for (const [f, n] of list) { const o = p + n / 2; this[f](along === 'x' ? x + o : x, along === 'x' ? z : z + o, along, n); p += n; } },

  // An abandoned hangar with something powerful parked inside. `face` is the open side.
  hangar(x, z, face, kind) {
    const ry = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }[face], C = Math.round(Math.cos(ry)), S = Math.round(Math.sin(ry)), W = 10, D = 10, H = 5.4, t = .4, b = this.batch, q = seeded(x, z), at = (lx, lz) => [x + lx * C + lz * S, z - lx * S + lz * C];
    const put = (m, lx, y, lz, w, h, d, col, uv = 2.5, solid, r) => { const [px, pz] = at(lx, lz), ww = S ? d : w, dd = S ? w : d; if (r) b.add(m, boxGeo(w, h, d, uv), [px, y, pz], col, [r[0], ry + r[1], r[2]]); else b.add(m, boxGeo(ww, h, dd, uv), [px, y, pz], col); if (solid) this.solid(px, y - h / 2, pz, ww, h, dd); };
    const brick = [0xb98f78, 0xa8806a, 0xc09a82, 0x9b7a68];
    // walls: brick bays of different heights, as if the tops had fallen in, on a concrete footing
    const bays = (fx, len, along, tall) => { const n = Math.round(len / 2); for (let i = 0; i < n; i++) { const o = (i + .5) * len / n - len / 2, h = tall[i % tall.length], [lx, lz, w, d] = along === 'x' ? [o, fx, len / n, t] : [fx, o, t, len / n]; put('brick', lx, h / 2, lz, w, h, d, brick[(i + (along === 'x' ? 0 : 2)) % 4], 2.4, true); for (let k = 0; k < 4; k++) put('brick', lx + (along === 'x' ? (k - 1.5) * .45 : 0), h + .07 + q() * .1, lz + (along === 'x' ? 0 : (k - 1.5) * .45), along === 'x' ? .42 : t, .16 + q() * .3, along === 'x' ? t : .42, brick[k], 2.4); } };
    bays(-D / 2, W, 'x', [5.1, 3.6, 4.6, 5.0, 4.2]); bays(-W / 2, D, 'z', [4.4, 5.0, 3.2, 4.8, 5.1]); bays(W / 2, D, 'z', [5.0, 3.0, 4.6, 5.1, 4.5]); for (const s of [-1, 1]) put('brick', s * (W / 2 - .75), 2.5, D / 2, 1.5, 5, t, brick[1], 2.4, true);
    put('concrete', 0, .2, -D / 2, W + .6, .4, .7, 0x8f897c); for (const s of [-1, 1]) put('concrete', s * W / 2, .2, 0, .7, .4, D + .5, 0x8f897c); put('inner', 0, .03, .3, W - .3, .06, D + 1.4, 0x8b857a, 3);
    // rusted steel: columns, trusses, a lintel, and what is left of the roof
    for (const lz of [-4.6, -1.55, 1.5, 4.6]) { for (const s of [-1, 1]) put('steel', s * (W / 2 - .3), H / 2, lz, .2, H, .2, 0x6b4a34, 1); for (const y of [H, H + .6]) put('steel', 0, y, lz, W - .3, .13, .13, 0x75523a, 1); for (let i = 0; i < 8; i++) put('steel', -4.2 + i * 1.2, H + .3, lz, .07, .8, .07, 0x75523a, 1, false, [0, 0, i % 2 ? .75 : -.75]); }
    put('steel', 0, 4.95, D / 2, W, .4, .3, 0x6b4a34, 1); for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) if (q() < .7) put('steel', -4.45 + i * 1.11, H + .72 + q() * .05, -3.75 + k * 2.5, 1.07, .05, 2.46, q() < .5 ? 0x8a6248 : 0x7b7568, 1.2, false, [0, 0, (q() - .5) * .08]);
    put('steel', 2.6, 3.9, -3.1, 1.07, .05, 3.2, 0x8a6248, 1.2, false, [.95, .2, 0]); put('steel', -3.6, 2.5, -3.6, .14, 5.6, .14, 0x75523a, 1, false, [.35, 0, -.45]); { const [px, pz] = at(0, 0); this.solid(px, H + .5, pz, W, .4, D, { deck: true, mat: 'metal' }); }
    // rubble, old drums, oil stains
    for (let i = 0; i < 46; i++) { const e = q() < .6, k = .1 + q() * .3; put(q() < .6 ? 'brick' : 'concrete', (e ? (q() < .5 ? -1 : 1) * (W / 2 - .4 - q() * .8) : (q() - .5) * W), k * .35 + .04, e ? (q() - .5) * D : -D / 2 + .4 + q() * .8, k * 1.7, k * .8, k, brick[i % 4], 1, false, [q() * .5, q() * 6, q() * .5]); }
    for (const [lx, lz] of [[-4.2, -4.2], [-3.5, -4.35], [4.25, 2.6]]) { const [px, pz] = at(lx, lz); b.cyl('paint', px, .5, pz, .3, .3, .92, 0x5a5a4c, 0, 18); } for (let i = 0; i < 5; i++) { const [px, pz] = at((q() - .5) * 4, (q() - .5) * 6); b.cyl('poly', px, .064, pz, .3 + q() * .5, .3 + q() * .5, .006, 0x1c1a17, 0, 18); }
    A.tex.keepOut ||= canvas(512, 160, (g, w, h) => { g.fillStyle = '#c8a53a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1916'; g.font = '700 84px "Saira Condensed","Arial Narrow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('KEEP OUT', w / 2, h / 2 + 4); g.strokeStyle = '#1b1916'; g.lineWidth = 9; g.strokeRect(10, 10, w - 20, h - 20); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${90 + Math.random() * 50},${60 + Math.random() * 20},35,.5)`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 3 + Math.random() * 20, 2 + Math.random() * 9, Math.random() * 3, 0, 7); g.fill(); } });
    { const [px, pz] = at(-1.2, D / 2 + .18), m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .72), new THREE.MeshStandardMaterial({ map: A.tex.keepOut, roughness: .8, side: THREE.DoubleSide })); m.position.set(px, 4.95, pz); m.rotation.set(0, ry, -.09, 'YXZ'); this.root.add(m); }
    const rect = [x - 5.4, x + 5.4, z - 5.4, z + 5.4], [dx, dz] = at(0, D / 2 + 4); this.zones.push(rect); this.shelters.push({ x, z, rect: [x - 4.8, x + 4.8, z - 4.8, z + 4.8] }); this.keep.push([x, z, 7], [dx, dz, 4]);
    this.lights.unshift({ x, y: 4.3, z, c: 0xffc98a, i: 46, d: 13, small: true }); { const [px, pz] = at(0, 0); put('glow', 0, H - .12, 0, .5, .06, .16, 0xffdca8); }
    this.tankSpots.push({ x, z, ry: YAW[face], kind }); this.hangars.push({ x, z, rect, face, kind, door: { x: dx, z: dz } });
  },

  // A powerful vehicle parked in the open: yellow corner marks on the ground and a small beacon.
  park(x, z, face, kind) {
    const ry = YAW[face], b = this.batch, C = Math.cos(ry), S = Math.sin(ry), at = (u, v) => [x + u * C + v * S, z - u * S + v * C]; for (const s of [-1, 1]) for (const e of [-1, 1]) { const [px, pz] = at(s * 2.2, e * 4.1), [qx, qz] = at(s * 2.6, e * 3.7); b.box('paint', px, .02, pz, .9, .03, .14, 0xd9a92a, 1, [0, ry, 0]); b.box('paint', qx, .02, qz, .14, .03, .9, 0xd9a92a, 1, [0, ry, 0]); }
    const [bx, bz] = at(2.7, -4.3); b.cyl('steel', bx, .6, bz, .04, .05, 1.2, 0x2a2b2c, 0, 10); b.cyl('glow', bx, 1.27, bz, .07, .07, .14, 0xffb347, 0, 14); this.solid(bx, 0, bz, .16, 1.3, .16); this.tankSpots.push({ x, z, ry, kind }); this.keep.push([x, z, 6.5]); (this.parks ||= []).push({ x, z, ry, kind });
  },
  onRoad(x, z, k = .55) { return this.roads.some(r => r.pts.some((p, i) => { const q = r.pts[i + 1]; if (!q) return false; const dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) < r.w * k; })); },
  // What is underfoot, for footsteps: sand, road, concrete, wood or metal.
  surface(x, z, y = 0) {
    if (y > .3) { const b = this.phys.boxes.find(b => Math.abs(b.y1 - y) < .3 && x > b.x0 - .3 && x < b.x1 + .3 && z > b.z0 - .3 && z < b.z1 + .3); return b?.mat || (b?.deck || b?.crush ? 'wood' : 'concrete'); }
    if (this.shelters.some(({ rect: r }) => x > r[0] && x < r[1] && z > r[2] && z < r[3])) return 'concrete'; return this.onRoad(x, z) ? 'road' : 'sand';
  },
});
