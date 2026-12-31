// The map in the corner: a drawing of the level made once, turned so that up is where you look, with a compass ring round it.
// It also works out the arrow that points the way: along the walkable route, not straight through walls.
const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), K = 4, SIZE = 400, C = SIZE / 2, RIM = 172;
export class MiniMap {
  constructor(canvas, way) { canvas.width = canvas.height = SIZE; this.c = canvas.getContext('2d'); this.way = way; this.arrow = way.querySelector('svg'); this.route = []; this.t = 0; this.n = 0; this.r = 45; }
  load(G) {
    const w = G.world, M = 14, cv = this.base = document.createElement('canvas'), g = cv.getContext('2d'), X = x => (x + w.hx + M) * K, Z = z => (z + w.hz + M) * K; cv.width = (w.hx + M) * 2 * K; cv.height = (w.hz + M) * 2 * K; this.X = X; this.Z = Z; this.route = []; this.t = 0; this.world = w; this.a = null;
    g.fillStyle = '#2b2820'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#4a4433'; g.fillRect(X(-w.hx), Z(-w.hz), w.hx * 2 * K, w.hz * 2 * K);
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#857857'; for (const r of w.roads) { g.lineWidth = r.w * K; g.beginPath(); r.pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.stroke(); }
    const rect = (b, k = 0) => [X(b.x0 - k), Z(b.z0 - k), (b.x1 - b.x0 + k * 2) * K, (b.z1 - b.z0 + k * 2) * K], inT = b => [...w.tunnels, ...w.hangars].some(t => { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, r = t.rect; return x > r[0] - .1 && x < r[1] + .1 && z > r[2] - .1 && z < r[3] + .1; });
    for (const b of w.phys.boxes) { if (b.mobile || b.deck || b.y0 > 1.5 || inT(b)) continue; const thin = Math.min(b.x1 - b.x0, b.z1 - b.z0) < .5; if (b.crush) { g.fillStyle = '#1f1c16'; g.fillRect(...rect(b)); continue; } g.fillStyle = b.soft ? '#9c937c' : '#c9bda1'; g.fillRect(...rect(b, thin ? .15 : 0)); }
    for (const t of w.tunnels) { const r = t.rect, q = t.room; g.fillStyle = '#6e5636'; g.fillRect(X(r[0]), Z(r[2]), (r[1] - r[0]) * K, (r[3] - r[2]) * K); g.fillStyle = '#14110c'; g.fillRect(X(q[0]), Z(q[2]), (q[1] - q[0]) * K, (q[3] - q[2]) * K); g.setLineDash([7, 6]); g.strokeStyle = '#e8b36a'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(t.x0), Z(t.z0)); g.lineTo(X(t.x1), Z(t.z1)); g.stroke(); g.setLineDash([]); }
    for (const h of w.hangars) { const r = h.rect; g.fillStyle = '#3a2f12'; g.fillRect(X(r[0]), Z(r[2]), (r[1] - r[0]) * K, (r[3] - r[2]) * K); g.strokeStyle = '#ffd34d'; g.lineWidth = 4; g.strokeRect(X(r[0]) + 2, Z(r[2]) + 2, (r[1] - r[0]) * K - 4, (r[3] - r[2]) * K - 4); }
    for (const d of w.decks) { g.fillStyle = '#efe5cd'; g.fillRect(X(d.x - d.w / 2), Z(d.z - d.d / 2), d.w * K, d.d * K); g.strokeStyle = '#6d6248'; g.lineWidth = 2; g.strokeRect(X(d.x - d.w / 2), Z(d.z - d.d / 2), d.w * K, d.d * K); }
    g.strokeStyle = '#46c8ea'; g.lineWidth = 5; for (const z of w.zips) { g.beginPath(); g.moveTo(X(z.a.x), Z(z.a.z)); g.lineTo(X(z.b.x), Z(z.b.z)); g.stroke(); for (const e of [z.a, z.b]) { g.fillStyle = '#46c8ea'; g.beginPath(); g.arc(X(e.x), Z(e.z), 6, 0, TAU); g.fill(); } }
  }
  // Which way to go: a point some metres along the route to the objective.
  guide(G, dt, P) {
    const m = G.mark; if (!m) { this.route = []; return null; } const direct = G.ride || P.y > 1.5 || !!P.tank?.air || Math.hypot(m.x - P.x, m.z - P.z) < 5;
    if ((this.t -= dt) <= 0 || (this.goal && Math.hypot(this.goal.x - m.x, this.goal.z - m.z) > 6)) { this.t = .8; this.goal = { x: m.x, z: m.z }; this.route = direct ? [] : G.world.phys.path(P.x, P.z, m.x, m.z, !!P.tank); }
    if (direct || !this.route.length) return m; while (this.route.length > 1 && Math.hypot(this.route[0].x - P.x, this.route[0].z - P.z) < 2.5) this.route.shift();
    let left = 8, p = P; for (const q of this.route) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d >= left) return { x: p.x + (q.x - p.x) * left / d, z: p.z + (q.z - p.z) * left / d }; left -= d; p = q; } return this.route.at(-1);
  }
  update(G, dt) {
    if (!this.base || G.world !== this.world) return; const U = G.player, Q = G.ride, P = Q ? { x: Q.p.x, y: Q.p.y, z: Q.p.z, yaw: Q.yaw, tank: U.tank } : U, yaw = G.cam.yaw, m = G.mark, to = this.guide(G, dt, P);
    const far = m ? Math.hypot(m.x - P.x, m.z - P.z) : 0; this.way.hidden = !to || far < 4 || P.scope || G.state !== 'play';
    if (to) { const a = wrap(Math.atan2(-(to.x - P.x), -(to.z - P.z)) - yaw); this.a = this.a == null ? a : this.a + wrap(a - this.a) * Math.min(1, dt * 9); this.arrow.style.transform = `perspective(140px) rotateX(38deg) rotate(${-this.a}rad)`; }
    if (this.n++ % 2) return; // the picture itself is redrawn every other frame
    const c = this.c, cs = Math.cos(yaw), sn = Math.sin(yaw), want = P.tank ? P.tank.air ? 75 : 60 : 42; this.r += (want - this.r) * Math.min(1, dt * 5); const k = RIM / this.r;
    c.clearRect(0, 0, SIZE, SIZE); c.save(); c.beginPath(); c.arc(C, C, RIM, 0, TAU); c.clip(); c.fillStyle = '#2b2820'; c.fillRect(0, 0, SIZE, SIZE); c.translate(C, C); c.rotate(yaw); c.scale(k / K, k / K); c.drawImage(this.base, -this.X(P.x), -this.Z(P.z)); c.restore();
    const at = (x, z) => { const dx = (x - P.x) * k, dz = (z - P.z) * k; return [C + dx * cs - dz * sn, C + dx * sn + dz * cs]; }, inside = (p, r = RIM) => Math.hypot(p[0] - C, p[1] - C) < r, clampTo = p => { const d = Math.hypot(p[0] - C, p[1] - C), q = Math.min(1, (RIM - 14) / (d || 1)); return [C + (p[0] - C) * q, C + (p[1] - C) * q]; };
    c.save(); c.beginPath(); c.arc(C, C, RIM, 0, TAU); c.clip(); if (m) { c.strokeStyle = '#ffa03c'; c.lineWidth = 6; c.lineCap = 'round'; c.setLineDash([3, 13]); c.beginPath(); c.moveTo(C, C); for (const q of this.route.length ? this.route : [m]) c.lineTo(...at(q.x, q.z)); c.stroke(); c.setLineDash([]); } c.restore();
    const disc = (p, r, col, txt, ink = '#14110c') => { c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,.75)'; c.lineWidth = 3; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill(); c.stroke(); if (txt) { c.fillStyle = ink; c.font = `700 ${Math.round(r * 1.5)}px "Saira Condensed","Arial Narrow",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, p[0], p[1] + 1); } }, show = (o, ...a) => { const p = at(o.x, o.z); if (inside(p, RIM - 8)) disc(p, ...a); };
    for (const a of this.world.armouries) show(a, 11, a.t > 0 ? '#4f7f60' : '#6cff9a', 'W'); for (const p of this.world.pads) show(p, 12, '#eef6ff', 'H', '#1d4f7a');
    for (const p of G.packs) show(p, 7, p.boost ? '#ff9a2a' : '#46e07a'); for (const t of G.tanks) if (!t.dead && (Q || t !== P.tank)) show(t, 11, t.K.op ? '#ffd34d' : '#d8c48a', t.K.op ? '★' : 'T');
    if (G.chopper && !G.chopper.dead && G.chopper !== P.tank) disc(clampTo(at(G.chopper.x, G.chopper.z)), 11, '#8fd0ff', '✈'); 
    // every living enemy: a full dot when near, a small one on the rim pointing at those further off; a white edge means he is after you
    for (const e of G.enemies) if (e.alive) { const q = at(e.x, e.z), far = !inside(q, RIM - 8), p = far ? clampTo(q) : q, on = e.isTank ? e.awake : e.see || e.state === 'combat'; c.fillStyle = on ? '#ff3a24' : '#e2685a'; c.strokeStyle = on && !far ? '#fff' : 'rgba(0,0,0,.8)'; c.lineWidth = 3; c.beginPath(); c.arc(p[0], p[1], far ? 6 : e.isTank ? 12 : 8.5, 0, TAU); c.fill(); c.stroke(); }
    for (const h of G.hostages) show(h, 8, '#ffffff');
    if (m) { const p = clampTo(at(m.x, m.z)); c.fillStyle = '#ff9a2e'; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.moveTo(p[0], p[1] - 14); c.lineTo(p[0] + 12, p[1]); c.lineTo(p[0], p[1] + 14); c.lineTo(p[0] - 12, p[1]); c.closePath(); c.fill(); c.stroke(); }
    c.save(); c.translate(C, C); c.rotate(-wrap(P.yaw - yaw)); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -17); c.lineTo(12, 13); c.lineTo(0, 6); c.lineTo(-12, 13); c.closePath(); c.fill(); c.stroke(); c.restore();
    // compass ring
    c.strokeStyle = 'rgba(14,11,8,.86)'; c.lineWidth = 27; c.beginPath(); c.arc(C, C, RIM + 11, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(244,236,220,.75)'; for (let i = 0; i < 24; i++) if (i % 6) { const a = i * TAU / 24 + yaw; c.lineWidth = 2; c.beginPath(); c.moveTo(C + Math.sin(a) * (RIM + 5), C - Math.cos(a) * (RIM + 5)); c.lineTo(C + Math.sin(a) * (RIM + (i % 3 ? 11 : 17)), C - Math.cos(a) * (RIM + (i % 3 ? 11 : 17))); c.stroke(); }
    c.font = '700 27px "Saira Condensed","Arial Narrow",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['N', 'E', 'S', 'W'].forEach((l, i) => { const a = i * TAU / 4 + yaw; c.fillStyle = i ? '#f4ecdc' : '#ff9a2e'; c.fillText(l, C + Math.sin(a) * (RIM + 11), C - Math.cos(a) * (RIM + 11) + 1); });
  }
}
