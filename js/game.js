// Game rules: player, weapons, projectiles, missions and camera.
import * as THREE from 'three';
import { A } from './assets.js';
import { World } from './world.js';
import { FX } from './fx.js';
import { audio } from './audio.js';
import { Soldier } from './soldier.js';
import { Enemy, EnemyTank, Hostage, angDiff } from './actors.js';
import './works.js';
import { WEAPONS, GRENADES, buildGrenade } from './weapons.js';
import { Weather } from './weather.js';
import { spawnHeli, board, toggleLanding, landingPad, fly, updateHelicopter, shotDown } from './flight.js';
import { buildHeli, RIDES, buildDrone } from './vehicles.js';
import { LEVELS } from './levels.js';
import { diffFor, squad, wave } from './threat.js';
import { held, drain, release, mouse, look } from './input.js';
import { SHOTS, launch, pilot, letGo, escort, tail, bore, landed, updatePilot, pilotCamera } from './pilot.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (r, dt) => 1 - Math.exp(-r * dt), TURN = 2.5;
const fwdOf = y => V(-Math.sin(y), 0, -Math.cos(y));

export class Game {
  constructor(renderer, scene, camera, ui) { Object.assign(this, { renderer, scene, camera, ui }); this.enemies = []; this.hostages = []; this.shells = []; this.bombs = []; this.packs = []; this.state = 'menu'; this.level = 0; this.cam = { x: 0, y: 3, z: 0, yaw: 0, pitch: 0, fov: 60, dist: 3.4 }; this.t = 0; this.hq = 1; Soldier.camera = camera; }

  async load(i, seed = 7 + i * 13, sky) {
    this.weather ||= new Weather(this.scene, this.renderer); this.fx ||= new FX(this.scene); this.unload(); this.level = i; const L = this.def = LEVELS[i]; this.diff = diffFor(i); const w = this.world = new World(this.scene, L, seed); L.build(w); await w.finish(this.renderer, this.hq); this.fx.setScene(w.time); this.fx.dust = L.storm ? .9 : .05; w.fires.forEach(f => this.fx.blaze(f.x, f.y, f.z, f.s)); w.phys.boxes.forEach(b => { if (b.crush) b.prop = b.crush; }); w.props.forEach(p => { if (p.box) p.box.prop = p; });
    const [x, z] = L.start; this.player = { x, z, y: 0, vy: 0, yaw: 0, aimYaw: 0, hp: 100, max: 100, speed: 0, air: false, climb: null, zip: null, tank: null, dead: false, cool: 0, reloadT: 0, scope: false, focus: false, pitch: 0, boost: 0, vx: 0, vz: 0, hurtT: 9, stepT: 0, invuln: 0 };
    this.owned = i >= 5 ? [0, 1, 2, 3, 4, 6] : L.weapon ? [0, L.weapon, 6] : [0, 6]; this.ammo = WEAPONS.map(w => w.stock ? 0 : w.mag); this.spare = WEAPONS.map(() => 0); this.nades = 0; this.tossT = 0; this.w = this.main = L.weapon; this.roomSeen = false;
    this.rig = new Soldier(this.scene, 'marcos', WEAPONS[this.w].id); const patch = new THREE.Mesh(new THREE.PlaneGeometry(.12, .08), new THREE.MeshStandardMaterial({ map: A.tex.flag, roughness: .9 })); this.patch = patch; this.scene.add(patch);
    this.tanks = w.tankSpots.map(t => this.makeRide(t)); this.tankT = 0; this.effort = 0;
    this.chopper = spawnHeli(this); this.weather.start(w, this.fx, this.hq, L.storm, sky);
    this.addAll(L.enemies, L.tanks); this.addAll(squad(this)); (L.hostages || []).forEach(([hx, hz]) => this.hostages.push(new Hostage(this, hx, hz)));
    this.told = false; this.toldRide = false; this.lobT = 6; this.stage = -1; this.stats = { kills: 0, shots: 0, hits: 0, time: 0, deaths: 0 }; this.scatterPacks(); this.cam.yaw = 0; this.cam.x = x; this.cam.z = z + 4; this.cam.y = 2.2; this.nextStage(); if (w.tunnels[0]) this.addPack(true, w.tunnels[0]); this.shadow && w.shadowSize(this.shadow); this.ui.level(this); this.updateCamera(1);
  }
  unload() {
    this.ride = null; [...this.enemies, ...this.hostages].forEach(e => e.dispose()); this.enemies = []; this.hostages = []; this.shells.forEach(s => this.scene.remove(s.m)); this.shells = []; this.hole = null; this.packs.forEach(p => this.scene.remove(p.m)); this.packs = []; this.rig?.dispose(); this.rig = null; this.patch && this.scene.remove(this.patch); this.bombs.forEach(b => this.scene.remove(b.m)); this.bombs = []; (this.tanks || []).forEach(t => this.scene.remove(t.m.root)); this.tanks = []; if (this.chopper) { this.scene.remove(this.chopper.m.root); this.chopper = null; } if (this.heli) { this.scene.remove(this.heli.root); this.heli = null; } this.smokeMark = null; this.world?.dispose(); this.world = null;
  }
  // A vehicle you can drive: the tank, or one of the powerful ones from the hangars.
  makeRide(s) { const K = RIDES[s.kind || 'tank'], m = K.build(), hp = K.hp || 680 + this.level * 25; this.scene.add(m.root); m.root.position.set(s.x, 0, s.z); m.root.rotation.y = s.ry; const o = { x: s.x, z: s.z, y: 0, yaw: s.ry, ty: s.ry, hp, max: hp, m, K, spot: s, idle: true, speed: 0, cool: 0, kick: 0, side: 1 }; o.box = this.world.phys.add(s.x, 0, s.z, K.box * 2, 2.4, K.box * 2, { mobile: o }); return o; }
  addAll(list = [], tanks = [], alarm) { for (const [t, x, z, o] of list) this.enemies.push(new Enemy(this, t, x, z, o)); for (const [x, z] of tanks) { const t = new EnemyTank(this, x, z); t.awake = !!alarm; this.enemies.push(t); } }

  // ---------- missions ----------
  nextStage() {
    this.stage++; const S = this.def.stages[this.stage]; { const P = this.player, Z = P.zip && (P.zip.dir > 0 ? P.zip.z.b : P.zip.z.a), h = P.tank?.air ? P.tank : null; this.check = Z ? { x: Z.x, z: Z.z, y: Z.y } : { x: P.x, z: P.z, y: h ? 0 : P.tank ? 0 : P.y }; } if (!S) { this.win(); return; }
    if (S.alarm) { audio.alarm(0, 0); } this.addAll(S.spawn, S.tanks, S.alarm); this.addAll(wave(this, S));
    if (S.t === 'extract') { const h = buildHeli(), [x, z] = this.def.heli; h.root.position.set(x, 60, z - 50); this.scene.add(h.root); this.heli = { ...h, x, z, t: 0, y: 60 }; for (const b of this.world.phys.boxes.filter(b => b.crush && Math.abs((b.x0 + b.x1) / 2 - x) < 6 && Math.abs((b.z0 + b.z1) / 2 - z) < 8)) this.crush(b); }
    if (S.t === 'reach' || S.t === 'extract') this.smokeMark = this.fx.blaze(S.x, .2, S.z, 1, Infinity, [.25, .85, .32]); else if (this.smokeMark) { this.smokeMark.life = 0; this.smokeMark = null; }
    this.ui.objective(S.text, this.stage, this.def.stages.length); if (this.stage) { audio.radio(); }
  }
  targetsOf(S) { return S.t === 'destroy' ? this.world.props.filter(p => p.tag === S.tag && p.hp > 0) : S.t === 'killAll' ? this.enemies.filter(e => e.alive) : S.t === 'killGroup' ? this.enemies.filter(e => e.alive && e.tag === S.g) : S.t === 'rescue' ? this.hostages.filter(h => !h.free) : []; }
  checkStage() {
    const S = this.def.stages[this.stage], P = this.player; if (!S || P.dead) return; let done = false, mark = null; const near = l => l.reduce((b, o) => { const d = Math.hypot(o.x - P.x, o.z - P.z); return !b || d < b.d ? { x: o.x, z: o.z, y: (o.y || 0) + 2.4, d } : b; }, null);
    if (S.t === 'reach') { done = Math.hypot(P.x - S.x, P.z - S.z) < S.r && (P.y < 3 || !!P.tank?.air); mark = { x: S.x, y: 1.6, z: S.z }; }
    else if (S.t === 'climb') { const t = this.world.towers[S.tower]; done = P.y > t.y - .3 && !P.climb && !P.tank && Math.abs(P.x - t.x) < t.r + 1; mark = { x: t.x, y: t.y + 1.5, z: t.z }; const l = this.world.ladders.find(l => Math.hypot(l.topx - t.x, l.topz - t.z) < 4); if (l && P.y < 1 && Math.hypot(P.x - l.x, P.z - l.z) < 40) mark = { x: l.x, y: 1.6, z: l.z }; }
    else if (S.t === 'board') { const own = this.tanks.filter(t => !t.dead && !t.K.op); done = !!P.tank && !P.tank.air; mark = near(own.length ? own : this.tanks.filter(t => !t.dead)); }
    else if (S.t === 'extract') { const h = this.heli; if (P.tank && !P.tank.air && Math.hypot(P.x - S.x, P.z - S.z) < 9) this.leaveTank(); done = h.y < .2 && Math.hypot(P.x - S.x, P.z - S.z) < S.r && this.hostages.every(q => Math.hypot(q.x - S.x, q.z - S.z) < S.r + 6); mark = { x: S.x, y: 1.6, z: S.z }; }
    else { const l = this.targetsOf(S); done = !l.length; mark = near(l); this.left = l.length; }
    this.mark = mark; if (P.y > 4 && !P.climb && !P.tank && mark && mark.y < 4 && ['reach', 'extract', 'rescue', 'board'].includes(S.t) && !this.told) { this.told = true; this.ui.toast('Press E at a ladder to climb down'); } this.ui.count(['destroy', 'killGroup', 'rescue'].includes(S.t) ? this.left : 0); if (done) this.nextStage();
  }
  win() { this.state = 'won'; this.wonT = 0; audio.sting(true); release(); this.ui.won(this); }
  die() { const P = this.player; P.dead = true; P.scope = false; this.rig.kill(); this.stats.deaths++; this.deadT = 0; this.state = 'dying'; audio.sting(false); release(); }
  retry() { // back to where the current objective started, enemies calm down
    const P = this.player, c = this.check, w = this.world; this.rig.dispose(); this.rig = new Soldier(this.scene, 'marcos', WEAPONS[this.w].id); Object.assign(P, { x: c.x, z: c.z, y: c.y, vy: 0, dead: false, hp: 100, tank: null, climb: null, zip: null, scope: false, reloadT: 0, invuln: 3, speed: 0 }); if (c.y < 1) { const f = w.phys.nearestFree(c.x, c.z); if (f && !w.phys.free(c.x, c.z)) { P.x = f[0] + .5 - w.hx; P.z = f[1] + .5 - w.hz; } } this.ammo = WEAPONS.map((w, i) => w.stock ? this.ammo[i] : w.mag); this.shells.forEach(s => this.scene.remove(s.m)); this.shells = []; this.hole = null; letGo(this);
    for (const e of this.enemies) if (e.alive && !e.isTank) { e.state = e.hunt ? 'combat' : 'patrol'; e.aware = 0; e.shots = 0; e.rest = 3; e.path = []; if (Math.hypot(e.x - P.x, e.z - P.z) < 14 && !e.still) { const f = w.phys.nearestFree(e.hx, e.hz); if (f) { e.x = f[0] + .5 - w.hx; e.z = f[1] + .5 - w.hz; } } }
    this.enemies.forEach(e => { if (e.isTank) e.reload = 5; }); this.state = 'play'; this.ui.objective(this.def.stages[this.stage].text, this.stage, this.def.stages.length);
  }
  bossCall(b) { this.ui.toast('The Viper calls his guard'); this.addAll([['elite', b.x + 6, b.z, { hunt: 1 }], ['elite', b.x - 6, b.z, { hunt: 1 }], ['smg', b.x, b.z - 6, { hunt: 1 }]]); }
  onKill(e) { this.stats.kills++; this.ui.kill(); if (e.isTank) this.world.phys.dirty = true; }

  // ---------- health packs: random spots, reappearing elsewhere ----------
  scatterPacks() { const n = this.diff.packs; for (let i = 0; i < n; i++) this.addPack(i === 0 && this.level > 1); }
  addPack(boost, at) {
    const w = this.world; let x = at?.x, z = at?.z, k = 0; if (!at) do { x = (Math.random() * 2 - 1) * (w.hx - 5); z = (Math.random() * 2 - 1) * (w.hz - 5); } while (++k < 60 && (!w.clearOf(x, z, 1) || Math.hypot(x - this.player.x, z - this.player.z) < 9 || this.packs.some(p => Math.hypot(x - p.x, z - p.z) < 14))); const f = !at && w.phys.nearestFree(x, z); if (f) { x = f[0] + .5 - w.hx; z = f[1] + .5 - w.hz; }
    const g = new THREE.Group(), c = boost ? 0xd8902a : 0xe9e6dc, m = new THREE.MeshStandardMaterial({ color: c, roughness: .6 }), r = new THREE.MeshStandardMaterial({ color: boost ? 0x2a2622 : 0xb3201a, roughness: .6, emissive: boost ? 0 : 0x5a0805 }); const box = new THREE.Mesh(new THREE.BoxGeometry(.62, .4, .3), m); box.position.y = .22; for (const [a, b] of [[.26, .08], [.08, .26]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, .32), r); q.position.y = .22; g.add(q); } const hd = new THREE.Mesh(new THREE.TorusGeometry(.08, .018, 6, 14, Math.PI), r); hd.position.y = .42; g.add(box, hd); g.traverse(o => o.castShadow = true);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, 1.5, 20, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(boost ? 0xff9a2a : 0x46e07a) } }, vertexShader: 'varying float y,f;void main(){y=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)))*smoothstep(1.5,5.,-p.z);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float y,f;uniform vec3 c;void main(){gl_FragColor=vec4(c*pow(clamp(1.-y,0.,1.),2.5)*f*f*.3,1.);}' })); glow.position.y = .75; g.add(glow); g.position.set(x, 0, z); this.scene.add(g); this.packs.push({ x, z, m: g, box, boost, t: Math.random() * 6 });
  }
  updatePacks(dt) {
    const P = this.player; for (const p of [...this.packs]) { p.m.rotation.y += dt * .9; const full = p.boost ? P.hp >= 150 : P.hp >= P.max; if (P.dead || P.y > 1.5 || Math.hypot(P.x - p.x, P.z - p.z) > (P.tank ? 2.8 : 1.15) || (full && !P.tank)) continue;
      if (P.tank) { if (P.tank.hp >= P.tank.max) continue; P.tank.hp = Math.min(P.tank.max, P.tank.hp + 160); this.ui.toast(P.tank.air ? 'Helicopter repaired' : 'Tank repaired'); } else if (p.boost) { P.hp = Math.min(150, P.hp + 75); P.boost = 12; this.ui.toast('Adrenaline: faster and tougher for 12 seconds'); } else { P.hp = Math.min(P.max, P.hp + 45); this.ui.toast('Health restored'); }
      audio.pick(); this.scene.remove(p.m); this.packs.splice(this.packs.indexOf(p), 1); this.respawn = [...(this.respawn || []), { t: 22 + this.level * 2, boost: p.boost }]; }
    this.respawn = (this.respawn || []).filter(r => { if ((r.t -= dt) > 0) return true; this.addPack(r.boost); return false; });
  }

  // ---------- damage ----------
  hurtPlayer(d, from) {
    const P = this.player; if (P.dead || P.invuln > 0 || this.state !== 'play') return; if (from) this.ui.hitFrom(Math.atan2(-(from.x - P.x), -(from.z - P.z)) - this.cam.yaw);
    if (this.endless) { if (P.tank) this.fx.impact(V(P.x, P.y + 1.6, P.z), 'metal'); else if (P.hurtT > .4) { P.hurtT = .25; audio.hurt(); } return; } // infinite health: you feel the hit but lose nothing
    if (P.tank) { P.tank.hp -= d; this.fx.impact(V(P.x, P.y + 1.6, P.z), 'metal'); if (P.tank.air) { if (P.tank.hp <= 0) shotDown(this); return; } if (P.tank.hp <= 0) { const t = P.tank; this.leaveTank(); this.fx.explode(t.x, 1.5, t.z, 8); audio.boom(t.x, t.z); this.burn(t.m.root); this.fx.blaze(t.x, 1.8, t.z, 1.2, 40); t.dead = true; P.hp = Math.min(P.hp, 60); P.invuln = 1.5; this.tankT = 14; this.lostSpot = t.spot; this.ui.toast('Vehicle lost. A replacement is on its way.'); } return; }
    P.hp -= d * (P.boost > 0 ? .5 : 1); P.hurtT = 0; audio.hurt(); this.fx.shake = Math.max(this.fx.shake, .16); if (P.hp <= 0) { P.hp = 0; this.die(); }
  }
  burn(g) { g.traverse(o => { if (o.isMesh) o.material = A.mat.char; }); }
  crush(b) { const p = b.crush; if (p.hp > 0) { this.hitProp(p, 999); return; } this.world.phys.remove(b); this.world.root.remove(p.mesh); this.fx.puff(p.x, p.y + .5, p.z, 6, 1.6, 1.2, .5); this.fx.debris(p.x, p.y + .6, p.z, 9, 4, [.42, .3, .17]); for (let i = 0; i < 8; i++) this.fx.smoke.emit(p.x, p.y + .5, p.z, (Math.random() - .5) * 5, 2 + Math.random() * 3, (Math.random() - .5) * 5, .9, .16, .1, .3 * this.fx.lit, .22 * this.fx.lit, .13 * this.fx.lit, 1, { grav: 10, fade: .01 }); }
  hitProp(p, d) {
    if (!(p.hp > 0)) return; p.hp -= d; if (p.hp > 0) return; p.hp = 0; const w = this.world; this.fx.explode(p.x, p.ty, p.z, p.blast); audio.boom(p.x, p.z, p.big ? 1.2 : .7); const i = w.props.indexOf(p); if (i >= 0) w.props.splice(i, 1);
    if (p.big) { this.burn(p.mesh); if (p.kind === 'fuel') { p.mesh.scale.y = .55; p.mesh.rotation.z = .05; p.box.y1 *= .55; } this.fx.blaze(p.x, p.kind === 'fuel' ? 2.8 : 1.6, p.z, p.kind === 'fuel' ? 2.4 : 1.4); } else { w.phys.remove(p.box); w.root.remove(p.mesh); this.fx.blaze(p.x, .1, p.z, .5, 9); } this.blast(p.x, p.ty, p.z, p.blast, p.dmg);
  }
  blast(x, y, z, r, dmg, byEnemy) {
    const f = (o, h = 1) => { const d = Math.hypot(o.x - x, (o.y || 0) + h - y, o.z - z); return d < r ? 1 - .75 * d / r : 0; };
    for (const e of [...this.enemies]) if (e.alive) { const k = f(e); if (k) e.hurt(dmg * k * (e.isTank ? (byEnemy ? .15 : .8) : byEnemy ? .4 : 1.2), true); } const P = this.player, k = f(P); if (k) this.hurtPlayer(Math.min(byEnemy ? dmg : 60, dmg) * k * (P.tank ? 1.2 : 1), { x, z });
    setTimeout2(this, .12, () => { if (!this.world) return; for (const p of [...this.world.props]) { const q = f(p, p.ty); if (q) this.hitProp(p, dmg * q); } for (const b of [...this.world.phys.boxes]) if (b.crush && !(b.crush.hp > 0) && Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z) < r * .55) this.crush(b); }); this.noise(x, z, 60);
  }
  noise(x, z, r) { for (const e of this.enemies) if (e.alive && Math.hypot(e.x - x, e.z - z) < r) e.hear({ x: this.player.x, z: this.player.z }); }
  // Up close the end of a long barrel is already inside whatever you point it at: then the shot starts at the near side of it.
  muzzle(t, m, own) {
    const ph = this.world.phys, i = own ? ph.boxes.indexOf(own) : -1, o = V(t.x, m.y, t.z), d = m.clone().sub(o), L = d.length(); if (L < .1) return m; d.divideScalar(L); if (i >= 0) ph.boxes.splice(i, 1); const r = ph.ray(o, d, L + .1); if (i >= 0) ph.boxes.push(own); return r < L + .1 ? o.addScaledVector(d, Math.max(0, r - .15)) : m;
  }
  shoot(o) { const m = o.mesh || new THREE.Mesh(new THREE.CapsuleGeometry(o.rocket ? .05 : .07, .35, 4, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: o.rocket ? new THREE.Color(.5, .45, .36) : new THREE.Color(7, 4, 1.6) })); m.position.copy(o.from); m.lookAt(o.from.clone().add(o.dir)); this.scene.add(m); this.shells.push({ ...o, p: o.from.clone(), life: o.life || 4, m }); }
  updateShells(dt) {
    for (const s of [...this.shells]) {
      if (s.vel) { s.vel.y -= 16 * dt; s.speed = s.vel.length(); s.dir.copy(s.vel).divideScalar(s.speed); s.m.lookAt(s.p.clone().add(s.dir)); } if (s.drone) this.hunt(s, dt); if (s.lead) escort(this, s, dt); const step = s.speed * dt, P = this.player, ph = this.world.phys, own = s.enemy ? null : P.tank?.box; let hit = null, t = step; const i = own ? ph.boxes.indexOf(own) : -1; if (i >= 0) ph.boxes.splice(i, 1); const r = s.high ? 1e9 : s.pierce ? bore(this, s, step) : ph.ray(s.p, s.dir, step); if (own) ph.boxes.push(own); if (r < t) { t = r; hit = true; s.on = ph.hit; } if (s.p.y + s.dir.y * t < .05) { t = clamp((s.p.y - .05) / -s.dir.y, 0, step); hit = true; }
      const q = V(); for (let k = 0; k < 4 && !hit && !s.through; k++) { q.copy(s.p).addScaledVector(s.dir, step * k / 4); for (const e of s.enemy ? [P] : this.enemies) if ((s.enemy ? !P.dead : e.alive) && !e.isTank && Math.hypot(e.x - q.x, e.z - q.z) < (P === e && P.tank ? 2 : s.guided ? 1.2 : .7) && q.y > e.y - .2 && q.y < e.y + 2.4) { hit = true; t = step * k / 4; } }
      s.p.addScaledVector(s.dir, t); s.m.position.copy(s.p); s.life -= dt; if (s.lead || s.guided || s.kind) tail(this, s, dt); else if (s.rocket) { const n = s.nuke ? 3 : s.vel || s.drone ? +(Math.random() < .7) : Math.ceil(step / .45); for (let k = 0; k < n; k++) { const u = k * t / (n || 1), x = s.p.x - s.dir.x * u, y = s.p.y - s.dir.y * u, z = s.p.z - s.dir.z * u; this.fx.puff(x, y, z, 1, s.nuke ? 3 : 1.1, s.nuke ? 2.4 : 1.5, .4, [.8, .78, .74], .15, .12); if (k < 2) this.fx.fire.emit(x - s.dir.x * .3, y - s.dir.y * .3, z - s.dir.z * .3, 0, 0, 0, .09, .42, .12, 6, 3, .9, 1, { fade: .01 }); } this.fx.light(s.p.x, s.p.y, s.p.z, 12); } else if (Math.random() < .5) this.fx.puff(s.p.x, s.p.y, s.p.z, 1, .8, .9, .3, [.75, .72, .68], .2, .15);
      if (hit || s.life < 0) { this.scene.remove(s.m); s.m.geometry?.dispose(); this.shells.splice(this.shells.indexOf(s), 1); if (s.guided) landed(this, s); if (s.pit) { this.openPit(s.p); continue; } if (s.nuke) { this.fx.nuke(s.p.x, s.p.z); audio.boom(s.p.x, s.p.z, 2); audio.thunder(1); } else { this.fx.explode(s.p.x, Math.max(.3, s.p.y), s.p.z, s.blast); audio.boom(s.p.x, s.p.z, .8); } if (s.rocket && !s.enemy && s.on) { if (s.on.mobile?.isTank) s.on.mobile.hurt(s.dmg * .55); else if (s.on.prop?.hp > 0) this.hitProp(s.on.prop, s.dmg); this.stats.hits++; this.ui.hit(false); } this.blast(s.p.x, s.p.y, s.p.z, s.blast, s.dmg, s.enemy); }
    }
  }

  // ---------- aiming: the nearest visible target near the direction you face ----------
  findTarget(range, cone, live = false) {
    const P = this.player, eye = V(P.x, P.y + (P.tank ? P.tank.K?.eye || 2.2 : 1.5), P.z), best = { s: 1e9, o: null }, ph = this.world.phys, own = P.tank?.box, i = own ? ph.boxes.indexOf(own) : -1; if (i >= 0) ph.boxes.splice(i, 1); const S = this.def.stages[this.stage];
    const test = (o, y, w) => { const dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz); if (d > range || d < .1) return; const a = Math.abs(angDiff(P.yaw, Math.atan2(-dx, -dz))); if (a > cone + Math.min(.5, .9 / d)) return; const s = (a * 26 + d * .45 + w) * (o === this.lock ? .75 : 1); if (s >= best.s) return; const to = { x: o.x, y, z: o.z }; const v = V(to.x, to.y, to.z).sub(eye), L = v.length(); v.divideScalar(L); const r = ph.ray(eye, v, L); if (r < L - .1) { const b = ph.hit; if (!(b && (b.prop === o || b.mobile === o))) return; } best.s = s; best.o = o; best.y = y; };
    for (const e of this.enemies) if (e.alive) { test(e, e.y + (e.isTank ? 1.7 : 1.25), 0); if (live && !e.isTank && best.o !== e) test(e, e.y + 1.6, 1); } if (!live) for (const p of this.world.props) test(p, p.ty, S?.tag === p.tag && p.tag ? 4 : 22); if (own) ph.boxes.push(own); this.lock = best.o; return best.o && { o: best.o, p: V(best.o.x, best.y, best.o.z) };
  }
  // Aimbot: while you fire, zoom or throw, it takes the nearest enemy in clear sight, in any direction.
  botAim(range, dt) {
    const P = this.player; this.botT = held.fire || P.focus || P.scope ? .6 : Math.max(0, (this.botT || 0) - dt);
    const T = this.bot && this.botT > 0 ? this.findTarget(range, 4, true) : null; this.botOn = !!T; if (T) this.aimPt = T.p.clone(); return T;
  }
  // How far the view has to turn, this step, to bring the crosshair onto the target.
  botTurn(T, dt, from = this.camera.position) { const c = this.cam, v = T.p.clone().sub(from), k = ease(14, dt); return { x: angDiff(c.yaw, Math.atan2(-v.x, -v.z)) * k, y: (Math.atan2(v.y, Math.hypot(v.x, v.z)) - c.pitch) * k }; }
  // Mouse aim: whatever is under the crosshair, forgiving a near miss. Also records the exact point aimed at.
  mouseAim(range) {
    const P = this.player, cam = this.camera, ph = this.world.phys, own = P.tank?.box, free = !mouse.locked && !P.scope, tan = Math.tan(cam.fov * Math.PI / 360), d = V(free ? mouse.x * tan * cam.aspect : 0, free ? mouse.y * tan : 0, -1).applyQuaternion(cam.quaternion).normalize(), skip = P.scope ? 0 : this.cam.dist, o = cam.position.clone().addScaledVector(d, skip), i = own ? ph.boxes.indexOf(own) : -1; if (i >= 0) ph.boxes.splice(i, 1);
    let t = Math.min(ph.ray(o, d, 260), 260), box = t < 260 ? ph.hit : null, best = null, bs = 1e9; if (d.y < 0 && o.y / -d.y < t) { t = Math.max(0, o.y / -d.y); box = null; }
    this.aimPt = o.clone().addScaledVector(d, t); const eye = V(P.x, P.y + (P.tank ? P.tank.K?.eye || 2.2 : 1.5), P.z), h2 = d.x * d.x + d.z * d.z || 1e-6; if (P.scope ? false : this.aimPt.distanceTo(eye) < 1.6) this.aimPt = eye.clone().addScaledVector(d, 12);
    const clear = (p, who) => { const v = p.clone().sub(eye), L = v.length(); v.divideScalar(L); if (L > range) return false; const r = ph.ray(eye, v, L); return r >= L - .1 || ph.hit?.prop === who || ph.hit?.mobile === who; };
    for (const e of this.enemies) { if (!e.alive) continue; const k = ((e.x - o.x) * d.x + (e.z - o.z) * d.z) / h2; if (k < .3 || k > range + 6) continue; const rad = e.isTank ? 1.9 : .36, top = e.isTank ? 2.6 : 1.85, tol = .02 * k * cam.fov / 60 + .06, ax = o.x + d.x * k, az = o.z + d.z * k, off = Math.hypot(ax - e.x, az - e.z), y = o.y + d.y * k - e.y, miss = Math.max(0, off - rad) + Math.max(0, -y, y - top); if (miss > tol || miss * 40 + k * .1 >= bs) continue; const q = off > .2 ? .2 / off : 1, p = V(e.x + (ax - e.x) * q, e.y + (e.isTank ? 1.7 : clamp(y, .5, 1.7)), e.z + (az - e.z) * q); if (!clear(p, e)) continue; bs = miss * 40 + k * .1; best = { o: e, p }; }
    if (!best && box?.prop && this.world.props.includes(box.prop) && clear(this.aimPt.clone().addScaledVector(d, .05), box.prop)) best = { o: box.prop, p: this.aimPt.clone() }; if (own) ph.boxes.push(own); this.lock = best?.o; return best;
  }
  bullet(from, dir, range, dmg) {
    const ph = this.world.phys, P = this.player, own = P.tank?.box, i = own ? ph.boxes.indexOf(own) : -1; if (i >= 0) ph.boxes.splice(i, 1); let t = ph.ray(from, dir, range), box = ph.hit, who = null; if (own) ph.boxes.push(own); if (dir.y < 0) { const g = (from.y - .02) / -dir.y; if (g < t) { t = g; box = null; } }
    for (const e of this.enemies) { if (!e.alive || e.isTank) continue; const dx = e.x - from.x, dz = e.z - from.z, h = Math.hypot(dir.x, dir.z) || 1e-6, k = (dx * dir.x + dz * dir.z) / (h * h); if (k < 0 || k > Math.min(t, range)) continue; const off = Math.hypot(from.x + dir.x * k - e.x, from.z + dir.z * k - e.z), y = from.y + dir.y * k - e.y; if (off < .36 && y > 0 && y < 1.85) { t = k; who = e; this.head = y > 1.5; } }
    const end = from.clone().addScaledVector(dir, Math.min(t, range)); this.fx.tracer(from, end); let hit = false;
    if (who) { who.hurt(dmg * (this.head ? 1.8 : 1), true); this.fx.impact(end, 'blood'); hit = true; } else if (box && t < range) { if (box.mobile?.isTank) { box.mobile.hurt(dmg * .3); this.fx.impact(end, 'metal'); hit = true; } else if (box.prop?.hp > 0) { this.hitProp(box.prop, dmg); this.fx.impact(end, 'metal'); hit = true; } else { this.fx.impact(end); if (!box.mobile && !box.crush) this.fx.hole(end, faceNormal(box, end)); } } else if (t < range) { this.fx.impact(end); this.fx.hole(end, V(0, 1, 0)); } if (hit) { this.stats.hits++; this.ui.hit(who && !who.alive); audio.hit(); } return end;
  }
  setWeapon(i) { const P = this.player; if (!this.owned.includes(i) || i === this.w || P.tank) { if (!this.owned.includes(i)) this.ui.toast(WEAPONS[i].stock ? `${WEAPONS[i].name}: find a weapon room` : `${WEAPONS[i].short} unlocks in mission ${[1, 2, 3, 5, 6][i]}`); return; } if (this.dry(i)) { this.ui.toast(`${WEAPONS[i].name} is empty. Refill in a weapon room.`); return; } if (!WEAPONS[i].stock) this.main = i; this.w = i; P.reloadT = 0; P.scope = P.focus = this.rescope = false; P.cool = .3; this.rig.setGun(WEAPONS[i].id); audio.click(1700, .35); this.ui.weapon(this); }
  reload() { const P = this.player, W = WEAPONS[this.w]; if (W.melee || P.reloadT > 0 || P.tank || P.climb || this.ammo[this.w] >= W.mag || (W.stock && !this.spare[this.w])) return; P.reloadT = W.reload; this.rescope = P.scope; P.scope = false; audio.reload(W.id, W.reload); }
  dry(i) { return !!WEAPONS[i].stock && this.ammo[i] + this.spare[i] <= 0; }
  leaveTank() {
    const P = this.player, t = P.tank; if (!t) return; if (t.air) { t.auto = 0; t.land = false; t.lz = null; } P.tank = null; t.speed = 0; if (t.K) t.idle = true; const ph = this.world.phys, right = V(Math.cos(t.yaw), 0, -Math.sin(t.yaw)), k = t.air && t.y > .6 && this.deckAt(t.x, t.z, t.y); P.air = false; P.vy = 0; P.y = 0;
    if (k) { const p = [1, -1].map(s => V(t.x, 0, t.z).addScaledVector(right, s * 2.7)).concat([V(t.x, 0, t.z - 2.7), V(t.x, 0, t.z + 2.7)]).find(p => Math.abs(p.x - k.x) < k.w / 2 - .4 && Math.abs(p.z - k.z) < k.d / 2 - .4) || V(clamp(t.x + right.x * 2.7, k.x - k.w / 2 + .4, k.x + k.w / 2 - .4), 0, clamp(t.z + right.z * 2.7, k.z - k.d / 2 + .4, k.z + k.d / 2 - .4)); P.x = p.x; P.z = p.z; P.y = k.y; }
    else { const f = ph.nearestFree(t.x + right.x * 3.2, t.z + right.z * 3.2); if (f) { P.x = f[0] + .5 - this.world.hx; P.z = f[1] + .5 - this.world.hz; } }
    ph.dirty = true; this.rig.visible(true); P.yaw = t.yaw; this.ui.weapon(this);
  }
  deckAt(x, z, y, m = 0) { return this.world.decks.find(k => Math.abs(x - k.x) < k.w / 2 + m && Math.abs(z - k.z) < k.d / 2 + m && Math.abs(k.y - y) < 1.2); }
  // What E would do where the player stands on foot: { kind, o }, nearest things first on a roof.
  near() {
    const P = this.player, d = (x, z) => Math.hypot(P.x - x, P.z - z), low = P.y < 1, t = low && this.tanks.filter(t => !t.dead && d(t.x, t.z) < 4.7).sort((a, b) => d(a.x, a.z) - d(b.x, b.z))[0]; if (t) return { kind: 'ride', o: t };
    const l = this.world.ladders.find(l => P.y > l.y1 - .4 && P.y < l.y1 + 1 && d(l.topx, l.topz) < 1.9); let z = null; for (const o of this.world.zips) for (const [e, dir] of [[o.a, 1], [o.b, -1]]) if (Math.abs(P.y - e.y) < .8 && d(e.x, e.z) < 1.9 && (!z || d(e.x, e.z) < z.d)) z = { kind: 'zip', o, dir, d: d(e.x, e.z) };
    if (z && (!l || z.d < d(l.topx, l.topz))) return z; if (l) return { kind: 'ladder', o: l }; const h = this.chopper; if (h && !h.dead && Math.abs(P.y - h.y) < 1.2 && d(h.x, h.z) < 4.7) return { kind: 'heli', o: h }; return null;
  }
  use() {
    const P = this.player; if (P.tank) { if (P.tank.air) toggleLanding(this); else this.leaveTank(); return; } if (P.climb || P.zip) return; const n = this.near(); if (!n) return; const t = n.o;
    if (n.kind === 'heli') { board(this, t); return; }
    P.scope = P.focus = false; P.reloadT = 0;
    if (n.kind === 'ride') { P.tank = t; t.idle = false; this.world.phys.dirty = true; t.view = null; P.x = t.x; P.z = t.z; P.y = 0; P.yaw = t.yaw; this.rig.visible(false); this.ui.weapon(this); audio.click(500, .6); if (t.K.hello) this.ui.toast(this.fly && t.K.op ? `${t.K.hello.split(':')[0]}: click to fire, and you become ${SHOTS[t.spot.kind].as}` : t.K.hello); this.shotT = 0; this.wasF = !!held.fire; }
    else if (n.kind === 'zip') { P.zip = { z: t, dir: n.dir, s: n.dir > 0 ? 0 : t.L, v: 1.5 }; P.air = false; P.vy = 0; const e = n.dir > 0 ? t.b : t.a; P.yaw = Math.atan2(-(e.x - P.x), -(e.z - P.z)); audio.click(1900, .5); audio.click(1200, .5, .08); }
    else { P.climb = t; this.slide = true; P.x = t.x; P.z = t.z; P.y = t.y1 - .2; P.yaw = Math.atan2(-t.nx, -t.nz); }
  }
  // Riding a zipline: gravity does the work, you can look round and shoot. Space lets go.
  rideZip(dt) {
    const P = this.player, R = P.zip, z = R.z, left = R.dir > 0 ? z.L - R.s : R.s; R.v += ((left < 5 ? 5.5 : 14) - R.v) * ease(left < 5 ? 3.5 : 1.1, dt); R.s += R.dir * R.v * dt; const p = z.at(clamp(R.s, 0, z.L)); P.vx = (p.x - P.x) / dt; P.vz = (p.z - P.z) / dt; P.x = p.x; P.z = p.z; P.y = p.y - 2.32; P.speed = R.v; P.v = 0; P.air = false; P.vy = 0; audio.whirr(R.v);
    const T = this.world.trolley; T.visible = true; T.position.set(p.x, p.y, p.z); T.rotation.y = Math.atan2(-(z.b.z - z.a.z), z.b.x - z.a.x); if (Math.random() < dt * 14) this.fx.fire.emit(p.x, p.y, p.z, (Math.random() - .5) * 2, -.5, (Math.random() - .5) * 2, .3, .03, .01, 5, 3, 1, 1, { grav: 6 });
    const e = R.dir > 0 ? z.b : z.a, drop = this.jump > 0 && P.y - this.world.phys.ground(P.x, P.z, P.y, .2) > .2; if (R.s > 0 && R.s < z.L && !drop) return; this.jump = 0; P.zip = null; T.visible = false; audio.whirr(0); if (drop) { P.air = true; return; } P.x = e.x; P.z = e.z; P.y = e.y; audio.foot('land', 'concrete', null, 0, .9); this.fx.puff(P.x, P.y + .1, P.z, 4, 1, .9, .3);
  }
  prompt() {
    const P = this.player; if (P.scope) return ''; if (this.ride) return this.ride.s ? 'Click  Blow it up     Shift  Slower     Space  Faster     E  Back' : '';
    if (P.tank?.air) { const h = P.tank, m = this.mark, S = this.def.stages[this.stage]; if (h.land) return h.lz ? 'Landing on the helipad' : ''; if (h.low < .6) return 'Space  Take off     E  Get out'; const p = landingPad(this); if (p) return p.roof ? 'E  Land on the rooftop helipad' : 'E  Land on the helipad'; return m && ['rescue', 'climb', 'board'].includes(S?.t) && Math.hypot(m.x - P.x, m.z - P.z) < 16 ? 'E  Land here and get out' : ''; }
    if (P.tank) return Math.abs(P.tank.speed) < 1 && !this.target && !held.fire ? 'E  ' + P.tank.K.off : ''; if (P.zip) return ''; if (P.climb) return this.slide ? '' : 'Up  Climb';
    const n = this.near(); if (n) return 'E  ' + { ride: n.o.K?.use, heli: 'Fly helicopter', ladder: 'Climb down', zip: 'Ride the zipline' }[n.kind]; if (P.y < 1) for (const l of this.world.ladders) if (Math.hypot(P.x - l.x, P.z - l.z) < 2) return 'Hold Up  Climb ladder'; return '';
  }

  // ---------- one simulation step ----------
  step(dt) {
    if (!this.world) return; this.t += dt; const P = this.player, up = P.tank?.air, playing = this.state === 'play'; runTimers(this, dt);
    for (const a of drain()) { if (a === 'pause') { this.ui.pause(); continue; } if (a === 'mute') { audio.mute(!audio.muted); this.ui.toast(audio.muted ? 'Sound off' : 'Sound on'); continue; } if (a === 'voice') { this.ui.voice(); continue; } if (!playing) continue; if (a === 'jump') this.jump = this.ride ? 0 : .15; else if (a === 'reload') this.reload(); else if (a === 'use') this.ride ? letGo(this) : this.use(); else if (a === 'fly') this.ui.fly(); else if (a === 'next') { const l = this.owned.filter(i => i === this.w || !this.dry(i)).sort((a, b) => a - b); this.setWeapon(l[(l.indexOf(this.w) + 1) % l.length]); } else if (a === 'aimbot') this.ui.aimbot(); else if (a === 'grenade') { this.botT = .6; if (up) P.tank.want = true; else this.toss(); } else if (a === 'scope') { if (up) P.tank.want = true; else if (WEAPONS[this.w].scope && !P.tank && !P.climb && !P.reloadT) P.scope = !P.scope; else if (!P.tank && !P.climb && !WEAPONS[this.w].melee && !WEAPONS[this.w].scope) P.focus = !P.focus; } else if (a[0] === 'w') this.setWeapon(+a[1]); }
    if (this.state === 'pause' || this.state === 'menu') return; if (playing) { this.stats.time += dt; this.control(dt); }
    if (this.state === 'dying' && (this.deadT += dt) > 2.4) { this.state = 'dead'; this.ui.dead(this); } if (this.state === 'won') this.wonT += dt;
    for (const e of [...this.enemies]) e.update(dt); if (this.enemies.length > 26) { const c = this.enemies.find(e => !e.alive && !e.isTank && e.deadT > 6); if (c) { c.dispose(); this.enemies.splice(this.enemies.indexOf(c), 1); } }
    for (const h of this.hostages) { h.update(dt); if (!h.free && playing && !P.tank && P.y < 1 && Math.hypot(P.x - h.x, P.z - h.z) < 1.9) { h.free = true; audio.pick(); this.ui.toast('Hostage freed. They will follow you.'); } }
    this.updateShells(dt); updatePilot(this, dt); this.updatePit(dt); this.updateBombs(dt); updateHelicopter(this, dt); if (playing) { this.updatePacks(dt); this.updateRooms(dt); this.checkStage(); } this.updateHeli(dt); this.poseRig(dt);
    for (const t of this.tanks) { const m = t.m; t.kick *= Math.exp(-dt * 6); m.root.position.set(t.x, m.float && !t.dead ? m.float + Math.sin(this.t * 2.1 + t.x) * .07 : 0, t.z); if (m.tick && !t.dead) m.tick(t, dt, this); if (m.float && t === P.tank && Math.random() < dt * (6 + Math.abs(t.speed) * 2)) this.fx.puff(t.x + (Math.random() - .5) * 3, .15, t.z + (Math.random() - .5) * 4, 1, 2.2, 1, .25); m.root.rotation.set(t.kick * .03 - (t.acc || 0) * .02, t.yaw, 0); m.turret.rotation.y = t.ty - t.yaw; m.barrel.position.z = (m.bz ?? -1.5) + t.kick * (m.bz ? .08 : .55); for (const w of m.wheels || []) w.rotation.x -= t.speed / (m.wr || .6) * dt; m.barrel.rotation.x += ((t.pitch || 0) - m.barrel.rotation.x) * ease(8, dt); }
    if (this.tankT > 0 && (this.tankT -= dt) <= 0) this.spareTank(); this.updateCamera(dt); this.fx.update(dt, this.camera.position); this.music(dt); const E = this.ride?.p || P; audio.listen(E.x, E.z, this.cam.yaw); this.weather.update(dt, this.camera, playing); const cp = this.chopper; audio.frame((this.def.storm ? 3 : 1 + this.weather.now.wind) + (this.ride?.s ? this.ride.s.speed / 11 : 0), P.tank && !P.tank.air ? .3 + Math.abs(P.tank.speed) / 8 : 0, cp && cp.spin && !cp.dead ? cp.spin * clamp(16 / (14 + Math.hypot(P.x - cp.x, P.z - cp.z)), 0, 1) * .8 : this.heli ? clamp(18 / (12 + Math.hypot(P.x - this.heli.x, P.z - this.heli.z) + this.heli.y), 0, 1) : 0, this.weather.now.rain, this.weather.inside); this.world.follow(E.x + -Math.sin(this.cam.yaw) * 15, E.z - Math.cos(this.cam.yaw) * 15);
  }
  spareTank() { const s = this.lostSpot || this.world.tankSpots[0]; if (!s) return; this.tanks.push(this.makeRide(s)); this.ui.toast('A replacement is waiting where you found the first'); }
  music(dt) { const hot = this.enemies.some(e => e.alive && (e.state === 'combat' || e.awake)); this.heat = clamp((this.heat || 0) + (hot ? dt : -dt * .4), 0, 4); this.beat = (this.beat || 0) - dt; if (this.beat <= 0 && this.state === 'play') { this.bi = ((this.bi || 0) + 1) % 8; this.beat = .3; if (this.heat > .8 && [0, 3, 4, 6].includes(this.bi)) audio.drum(this.bi ? .55 : 1); } }

  control(dt) {
    const P = this.player, ph = this.world.phys, W = WEAPONS[this.w]; P.cool -= dt; P.boost = Math.max(0, P.boost - dt); P.invuln = Math.max(0, P.invuln - dt); P.hurtT += dt; if (P.hp > P.max && P.boost <= 0) P.hp = Math.max(P.max, P.hp - dt * 4);
    this.tossT -= dt; if (this.ride) return pilot(this, dt); if (P.tank) return P.tank.air ? fly(this, dt) : this.driveTank(dt);
    if (mouse.on && mouse.idle > 2.5 && (held.left || held.right)) mouse.on = false; // back to keyboard aiming
    const mo = mouse.on, side = mo ? (held.sideR ? 1 : 0) - (held.sideL ? 1 : 0) : 0, tn = (held.left || (!mo && held.sideL) ? 1 : 0) - (held.right || (!mo && held.sideR) ? 1 : 0); if (mo && !this.mo) this.vp = clamp(P.scope ? P.pitch : this.cam.pitch, -.9, .6); this.mo = mo;
    const lk = mo ? look(dt, this.camera.fov / 60 * (this.target?.o.alive && !W.melee ? .62 : 1), P.scope) : null; this.turnV = (this.turnV || 0) + (tn * TURN * (P.scope ? .16 : 1) - (this.turnV || 0)) * ease(tn ? 9 : 16, dt); if (P.climb) return this.climb(dt); P.yaw += this.turnV * dt; if (lk && !(this.botOn && !W.melee)) { P.yaw += lk.x; if (P.scope) P.pitch = clamp(P.pitch + lk.y, -.8, .5); else this.vp = clamp(this.vp + lk.y, -.9, .6); }
    let mv = (held.up ? 1 : 0) - (held.down ? .62 : 0); if (P.scope) { P.pitch = clamp(P.pitch + mv * .28 * dt, -.8, .5); mv = 0; }
    if (this.offL && Math.hypot(P.x - this.offL.x, P.z - this.offL.z) > 1.8) this.offL = null;
    if (held.up && !P.scope && !P.zip) for (const l of this.world.ladders) if (l !== this.offL && P.y < 1 && Math.hypot(P.x - l.x, P.z - l.z) < 1.0 && -Math.sin(P.yaw) * l.nx - Math.cos(P.yaw) * l.nz > .35) { P.climb = l; this.slide = false; P.x = l.x; P.z = l.z; return; }
    const slow = held.sink && !P.scope; if (P.zip) this.rideZip(dt); else {
    const sp = (slow ? 1.9 : 5.3) * (W.slow || 1) * (P.boost > 0 ? 1.25 : 1) * (W.melee ? 1.08 : 1) * mv, ox = P.x, oz = P.z; P.v = (P.v || 0) + (sp - (P.v || 0)) * ease(P.air ? 2.5 : 10, dt);
    let dx = -Math.sin(P.yaw) * P.v * dt, dz = -Math.cos(P.yaw) * P.v * dt; const sv = this.sv = (this.sv || 0) + ((P.scope ? 0 : side * (slow ? 1.6 : 4) * (W.slow || 1)) - (this.sv || 0)) * ease(10, dt); dx += Math.cos(P.yaw) * sv * dt; dz -= Math.sin(P.yaw) * sv * dt; if (this.lunge > 0) { this.lunge -= dt; dx += this.ld.x * 8 * dt; dz += this.ld.z * 8 * dt; } ph.move(P, dx, dz); P.speed = Math.hypot(P.x - ox, P.z - oz) / dt; P.vx = (P.x - ox) / dt; P.vz = (P.z - oz) / dt;
    this.jump = (this.jump || 0) - dt; if (this.jump > 0 && !P.air) { P.vy = 6.1; P.air = true; this.jump = 0; audio.foot('jump', this.world.surface(P.x, P.z, P.y), null, 0, 1, this.wetFeet()); } const g = ph.ground(P.x, P.z, P.y, .22); if (P.air || P.y > g + .5) { P.air = true; P.vy -= 15.5 * dt; P.y += P.vy * dt; this.topY = Math.max(this.topY ?? P.y, P.y); if (P.y <= g && P.vy <= 0) { P.y = g; P.air = false; const f = this.topY - g; this.topY = null; audio.foot('land', this.world.surface(P.x, P.z, P.y), null, 0, Math.min(1.7, .7 + Math.max(0, f) * .22), this.wetFeet()); if (f > 5) this.hurtPlayer((f - 4) * 9); P.vy = 0; } } else { P.y += (g - P.y) * ease(18, dt); this.topY = null; }
    if (!P.air && P.speed > .7 && (P.stepT -= dt * P.speed) < 0) { const how = P.speed < 2.3 ? 'walk' : P.speed < 4.1 ? 'jog' : 'run'; P.stepT = { walk: .82, jog: 1.3, run: 1.75 }[how]; audio.foot(how, this.world.surface(P.x, P.z, P.y), null, 0, W.melee ? .75 : 1, this.wetFeet()); if (P.speed > 4 && P.y < .3) this.fx.puff(P.x, .06, P.z, 1, .8, .8, .2); }
    this.effort = clamp((this.effort || 0) + (P.speed > 4.4 ? dt : -dt * 1.4), 0, 9); if (this.effort > 4 && (this.puff = (this.puff || 0) - dt) <= 0) { this.puff = 1.25 - this.effort * .05; audio.breath(Math.min(1.6, (this.effort - 3) * .35)); } // out of breath after a long run
    for (const p of this.world.hurdles) if (p.box.barb && P.y < .6 && P.x > p.box.x0 - .42 && P.x < p.box.x1 + .42 && P.z > p.box.z0 - .42 && P.z < p.box.z1 + .42 && P.speed + Math.abs(P.v) > 1 && (this.barbT = (this.barbT || 0) - dt) <= 0) { this.barbT = .7; this.hurtPlayer(5); audio.click(3400, .2); }
    }
    // running is heard: a guard close by turns round and comes to look. Walking (Shift) and the knife are silent.
    const loud = !W.melee && P.speed > 3.2 && !P.zip && !P.air, ear = (6 + this.level * .7) * (1 - .35 * this.weather.now.wet); for (const e of this.enemies) if (e.state === 'patrol' && e.alive && !e.isTank) { e.ear = loud && Math.hypot(e.x - P.x, e.z - P.z) < ear ? (e.ear || 0) + dt / (1 - this.level * .06) : Math.max(0, (e.ear || 0) - dt * .5); if (e.ear > 1) { e.ear = 0; e.hear({ x: P.x, z: P.z }); } }
    if (P.focus && W.melee) P.focus = false; const B = W.melee ? this.botOn = null : this.botAim(W.range, dt), T = this.target = B || (mo && !W.melee ? this.mouseAim(W.range) : this.findTarget(W.melee ? 3.6 : W.range, W.melee ? 1.1 : P.scope ? .12 : .62));
    if (B) { if (P.scope) { const w = B.p.clone().sub(V(P.x, P.y + 1.55, P.z)).normalize(), k = ease(14, dt); P.yaw += angDiff(P.yaw, Math.atan2(-w.x, -w.z)) * k; P.pitch = clamp(P.pitch + (Math.asin(w.y) - P.pitch) * k, -.8, .5); } else { const b = this.botTurn(B, dt); P.yaw += b.x; this.vp = clamp((this.vp || 0) + b.y, -.9, .6); } }
    else if (T && held.fire && !tn && !P.scope && !(mo && !W.melee)) P.yaw += clamp(angDiff(P.yaw, Math.atan2(-(T.p.x - P.x), -(T.p.z - P.z))), -1, 1) * ease(5, dt);
    if (P.reloadT > 0) { if ((P.reloadT -= dt) <= 0) { P.reloadT = 0; if (W.stock) { const n = Math.min(W.mag - this.ammo[this.w], this.spare[this.w]); this.ammo[this.w] += n; this.spare[this.w] -= n; } else this.ammo[this.w] = W.mag; this.ui.weapon(this); if (this.rescope) P.scope = true; this.rescope = false; } }
    P.aimT = held.fire ? 1.6 : Math.max(0, (P.aimT || 0) - dt); const fresh = held.fire && !this.was; this.was = held.fire;
    // Reloading looks after itself: at once when empty, and a top-up in a quiet moment. Firing interrupts a top-up.
    this.quiet = held.fire || (T && T.o.alive) ? 0 : (this.quiet || 0) + dt; if (P.reloadT > 0 && fresh && this.ammo[this.w] > 0) { P.reloadT = 0; this.rescope = false; }
    if (this.dry(this.w) && P.cool <= 0) { this.ui.toast(`${W.name} is empty. Refill in a weapon room.`); this.setWeapon(this.main); return; }
    if (!W.melee && !P.reloadT && (this.ammo[this.w] <= 0 ? P.cool < 1 / W.rate - .18 || P.cool <= 0 : this.quiet > 1.6 && !P.scope && this.ammo[this.w] <= W.mag * .6)) this.reload();
    if (held.fire && P.cool <= 0 && !P.reloadT && (W.auto || fresh || P.cool < -.12 || W.melee)) this.attack(W, T);
  }
  attack(W, T) {
    const P = this.player; P.cool = 1 / W.rate;
    if (W.melee) { this.rig.slash = 1; audio.slash(); if (T) { const d = V(T.p.x - P.x, 0, T.p.z - P.z), L = d.length(); d.normalize(); P.yaw = Math.atan2(-d.x, -d.z); if (L > 1.3) { this.ld = d; this.lunge = Math.min(.24, (L - 1.1) / 8); } const o = T.o; setTimeout2(this, .16, () => { if (P.dead) return; if (o.alive && Math.hypot(o.x - P.x, o.z - P.z) < 2.6) { audio.stab(); this.stats.hits++; if (o.isTank) { this.fx.impact(V(o.x, 1.4, o.z), 'metal'); return; } const back = Math.abs(angDiff(o.yaw, Math.atan2(-(o.x - P.x), -(o.z - P.z)))) < 1.3; o.hurt(o.state !== 'combat' || back ? 999 * (o.type === 'boss' ? .1 : 1) : W.dmg, true); this.fx.impact(V(o.x, o.y + 1.25, o.z), 'blood'); this.ui.hit(!o.alive); } else if (o.hp > 0 && o.kind) this.hitProp(o, 12); }); } return; }
    if (this.ammo[this.w] <= 0) { audio.dry(); this.reload(); return; } this.ammo[this.w]--; this.stats.shots++; const m = P.scope ? V(P.x, P.y + 1.55, P.z).addScaledVector(fwdOf(P.yaw), .5) : this.rig.muzzle(V()); const eye = V(P.x, P.y + 1.5, P.z);
    let d; if (P.scope) { d = this.scopeDir(); if (T) { const w = T.p.clone().sub(eye).normalize(); if (this.botOn || w.angleTo(d) < .05) d = w; } } else d = (T ? T.p.clone() : mouse.on ? this.aimPt.clone() : eye.clone().addScaledVector(fwdOf(P.yaw), 40).setY(P.y > 4 ? 0 : 1.3 + P.y)).sub(eye).normalize();
    const s = W.spread * Math.PI / 180 * (P.speed > 2 ? 1.5 : 1); d.x += (Math.random() - .5) * 2 * s; d.y += (Math.random() - .5) * 1.4 * s; d.z += (Math.random() - .5) * 2 * s; d.normalize(); if (W.rocket) { this.shoot({ from: m, dir: (T ? T.p.clone() : mouse.on ? this.aimPt.clone() : eye.clone().addScaledVector(d, 60)).sub(m).normalize(), speed: 62, dmg: W.dmg, blast: 6.2, rocket: true }); const f = fwdOf(P.yaw); this.fx.muzzle(m, d, 2.2); this.fx.puff(m.x - f.x * 1.9, m.y, m.z - f.z * 1.9, 9, 2.2, 1.1, .5, [.82, .8, .76], .5, 2.2); this.rig.recoil = 1.4; this.fx.shake = .4; audio.shot('rocket'); this.noise(P.x, P.z, W.noise); this.ui.weapon(this); return; }
    const end = this.bullet(eye.clone().addScaledVector(d, .3), d, W.range, W.dmg); if (!P.scope) { const vis = end.clone().sub(m).normalize(); this.fx.tr[this.fx.ti].m.visible = false; this.fx.tracer(m, end); this.fx.muzzle(m, vis, { pistol: .7, uzi: .8, rifle: 1, mg: 1.25, sniper: 1.5 }[W.id]); this.fx.casing(m.clone().addScaledVector(vis, W.id === 'pistol' ? -.15 : -.5), V(Math.cos(P.yaw), 0, -Math.sin(P.yaw))); }
    this.rig.recoil = Math.min(1.4, W.kick * 1.4); this.fx.shake = Math.max(this.fx.shake, W.kick * .07); if (P.scope) P.pitch += .012; else if (mouse.on) this.vp = Math.min(.6, this.vp + W.kick * .004); audio.shot(W.id); this.noise(P.x, P.z, W.noise * this.weather.sight); this.ui.weapon(this);
  }
  // ---------- grenades: an arc that lands on the target, bounces and goes off after a short fuse ----------
  toss() {
    const P = this.player; if (P.climb || P.dead || this.tossT > 0) return; if (this.nades <= 0) { audio.dry(); this.ui.toast('No grenades. Find a weapon room.'); return; }
    this.nades--; this.tossT = 1; this.rig.toss = 1; this.ui.weapon(this); audio.click(2900, .35); P.aimT = 0; if (P.scope) P.scope = false;
    setTimeout2(this, .26, () => { if (P.dead) return; const o = V(P.x, P.y + 1.75, P.z).addScaledVector(fwdOf(P.yaw), .45), T = this.target; let to = T ? T.o.alive ? V(T.o.x + (T.o.isTank ? 0 : (T.o.vx || 0)), T.o.y || 0, T.o.z) : T.p.clone() : mouse.on && this.aimPt ? this.aimPt.clone() : o.clone().addScaledVector(fwdOf(P.yaw), 16).setY(0);
      const h = V(to.x - o.x, 0, to.z - o.z), L = Math.min(34, h.length()) || 1; h.normalize(); const t = .55 + L * .036, dy = L < 33.9 ? to.y - o.y : -o.y, v = h.multiplyScalar(L / t).setY(dy / t + 4.9 * t), m = buildGrenade(); m.position.copy(o); this.scene.add(m); audio.slash(); this.bombs.push({ m, p: o, v, t: Math.max(1.5, t + .35) }); });
  }
  // An enemy throws one at where you are standing. Move when you hear it tick.
  lob(e) {
    const P = this.player; this.lobT = Math.max(3.2, 8 - this.level * .5); e.rig.toss = 1; const o = V(e.x, (e.y || 0) + 1.8, e.z), to = V(P.x + (P.vx || 0) * .35 + (Math.random() - .5) * 3, P.y, P.z + (P.vz || 0) * .35 + (Math.random() - .5) * 3), h = V(to.x - o.x, 0, to.z - o.z), L = h.length() || 1, t = .6 + L * .038, m = buildGrenade(); m.scale.setScalar(1.6);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, .6, .3) })); lamp.position.y = .06; m.add(lamp); m.position.copy(o); this.scene.add(m); this.bombs.push({ m, p: o, v: h.divideScalar(L).multiplyScalar(L / t).setY((to.y - o.y) / t + 4.9 * t), t: t + 1.5, enemy: true, lamp, tick: 0 }); this.ui.toast('Grenade! Move!');
  }
  updateBombs(dt) {
    this.lobT -= dt; for (const b of [...this.bombs]) { b.t -= dt; if (b.enemy && (b.tick -= dt) <= 0) { b.tick = Math.max(.09, b.t * .2); b.lamp.visible = !b.lamp.visible; audio.click(3100, .16); } b.v.y -= 9.8 * dt; const L = b.v.length() * dt, ph = this.world.phys; if (L > 1e-5) { const d = b.v.clone().normalize(), r = ph.ray(b.p, d, L + .06); if (r < L + .06) { b.p.addScaledVector(d, Math.max(0, r - .07)); const n = faceNormal(ph.hit, b.p); b.v.addScaledVector(n, -1.45 * b.v.dot(n)).multiplyScalar(.55); if (b.v.length() > 1) audio.click(1400, .18); } else b.p.addScaledVector(b.v, dt); }
      if (b.p.y < .06) { b.p.y = .06; if (b.v.y < -1.2) audio.click(1100, .15); b.v.y *= -.32; b.v.x *= .62; b.v.z *= .62; } b.m.position.copy(b.p); b.m.rotation.x += b.v.length() * dt * 2.4; b.m.rotation.z += dt * 3;
      if (b.t <= 0) { this.scene.remove(b.m); b.m.traverse(o => o.geometry?.dispose()); this.bombs.splice(this.bombs.indexOf(b), 1); this.fx.explode(b.p.x, b.p.y + .2, b.p.z, 5.6); audio.boom(b.p.x, b.p.z, .8); if (b.enemy) this.blast(b.p.x, b.p.y + .3, b.p.z, 5.4, 34 + this.level * 5, true); else this.blast(b.p.x, b.p.y + .3, b.p.z, 6.5, 210); } }
  }
  // ---------- weapon rooms: walk in and everything you are short of is yours; the racks fill up again after a while ----------
  updateRooms(dt) {
    const P = this.player; for (const a of this.world.armouries) {
      if (a.t > 0 && (a.t -= dt) <= 0) a.stock.forEach(m => m.visible = true); const d = Math.hypot(P.x - a.x, P.z - a.z); if (!this.roomSeen && d < 26 && !P.tank) { this.roomSeen = true; this.ui.toast('Weapon room nearby: follow the green mark on the compass'); }
      if (a.t > 0 || d > 2.9 || P.tank || P.y > 1) continue; const got = []; for (const id of ['rifle', 'launcher']) { const i = WEAPONS.findIndex(w => w.id === id), W = WEAPONS[i]; if (!a.items.includes(id) || !W.stock) continue; const isNew = !this.owned.includes(i); if (!isNew && this.spare[i] >= W.stock) continue; if (isNew) { this.owned.push(i); this.ammo[i] = W.mag; } if (this.ammo[i] <= 0) this.ammo[i] = W.mag; this.spare[i] = W.stock; got.push(isNew ? `${W.name.toLowerCase()} (${i + 1})` : W.rocket ? 'rockets' : 'rifle rounds'); }
      if (a.items.includes('nade') && this.nades < GRENADES) { this.nades = GRENADES; got.push('grenades (G)'); } if (!got.length) continue; a.t = 40; a.stock.forEach(m => m.visible = false); audio.pick(); audio.reload('mg', .7); const s = got.length > 1 ? got.slice(0, -1).join(', ') + ' and ' + got.at(-1) : got[0]; this.ui.toast(s[0].toUpperCase() + s.slice(1) + ' taken'); this.ui.weapon(this);
    }
  }
  scopeDir() { const P = this.player, c = Math.cos(P.pitch); return V(-Math.sin(P.yaw) * c, Math.sin(P.pitch), -Math.cos(P.yaw) * c); }
  wetFeet() { return this.player.y > .3 || this.weather.inside ? 0 : this.weather.now.wet; }
  climb(dt) {
    const P = this.player, l = P.climb, u = held.up ? 1 : held.down ? -1 : 0; if (u) this.slide = false; const k = u || (this.slide ? -1.9 : 0); P.speed = k * 3; P.y += k * 3.1 * dt; P.yaw += angDiff(P.yaw, Math.atan2(-l.nx, -l.nz)) * ease(10, dt); P.air = false; P.vy = 0; if (P.y >= l.y1) { P.y = l.y1; P.x = l.topx; P.z = l.topz; P.climb = null; P.speed = 0; } else if (P.y <= 0 && k < 0) { P.y = 0; P.climb = null; this.offL = l; P.z = l.z - l.nz * .7; P.x = l.x - l.nx * .7; } P.y = Math.max(0, P.y); if (k && (P.stepT -= dt) < 0) { P.stepT = .32; audio.foot('climb', 'metal', null, 0); } this.target = null;
    if (this.jump > 0) { this.jump = 0; P.climb = null; P.air = true; P.vy = 1; P.x -= l.nx * .8; P.z -= l.nz * .8; }
  }
  driveTank(dt) {
    const P = this.player, t = P.tank, K = t.K, ph = this.world.phys, i = ph.boxes.indexOf(t.box); if (i >= 0) ph.boxes.splice(i, 1); const tn = (held.left || held.sideL ? 1 : 0) - (held.right || held.sideR ? 1 : 0), mv = (held.up ? K.v : 0) - (held.down ? K.b : 0); this.turnV = (this.turnV || 0) + (tn * K.turn - (this.turnV || 0)) * ease(6, dt); const mo = mouse.on; if (mo && mouse.idle > 6 && (held.left || held.right)) mouse.on = false; const dy = this.turnV * dt * (mv < 0 ? -1 : 1); t.yaw += dy; if (mo) { if (t.view == null) { t.view = t.yaw; this.vp = -.17; } const lk = look(dt, 1); t.view += dy + lk.x; this.vp = clamp(this.vp + lk.y, -.5, .2); } else t.view = null; const v0 = t.speed; t.speed += (mv - t.speed) * ease(K.acc, dt); t.acc = clamp((t.speed - v0) / dt * .2, -1, 1); const ox = t.x, oz = t.z;
    ph.move(t, -Math.sin(t.yaw) * t.speed * dt, -Math.cos(t.yaw) * t.speed * dt, K.r, 2.3, .5, b => this.crush(b)); const real = Math.hypot(t.x - ox, t.z - oz) / dt; if (real < Math.abs(t.speed) * .4) t.speed *= .8; Object.assign(t.box, { x0: t.x - K.box, x1: t.x + K.box, z0: t.z - K.box, z1: t.z + K.box }); ph.boxes.push(t.box); P.x = t.x; P.z = t.z; P.y = 0; P.yaw = t.yaw; P.speed = real; P.vx = (t.x - ox) / dt; P.vz = (t.z - oz) / dt;
    for (const e of this.enemies) if (e.alive && !e.isTank && !e.perch && real > 1.5 && Math.hypot(e.x - t.x, e.z - t.z) < 2.3) { e.hurt(e.type === 'boss' ? 200 * dt : 999, true); } if (real > 1.5 && Math.random() < dt * 22) for (const s of [-1.4, 1.4]) this.fx.puff(t.x + Math.sin(t.yaw) * 2.8 + Math.cos(t.yaw) * s, .25, t.z + Math.cos(t.yaw) * 2.8 - Math.sin(t.yaw) * s, 1, 2.4, 1.7, .32);
    const B = this.botAim(95, dt); if (B && mo) { const b = this.botTurn(B, dt); t.view += b.x; this.vp = clamp(this.vp + b.y, -.5, .2); } const T = this.target = B || (mo ? this.mouseAim(95) : this.findTarget(95, .95)), A = T ? T.p : mo ? this.aimPt : null, want = A ? Math.atan2(-(A.x - t.x), -(A.z - t.z)) : t.yaw; t.ty += clamp(angDiff(t.ty, want), -K.tt * dt, K.tt * dt); t.pitch = A ? clamp(Math.atan2(A.y - K.h, Math.hypot(A.x - t.x, A.z - t.z)), -.2, .3) : 0; t.cool -= dt; t.mg = (t.mg || 0) - dt; const on = Math.abs(angDiff(t.ty, want)) < .06;
    if (K.ram && held.up) for (const e of this.enemies) if (e.alive && e.isTank && Math.hypot(e.x - t.x, e.z - t.z) < 5 && Math.abs(angDiff(t.yaw, Math.atan2(-(e.x - t.x), -(e.z - t.z)))) < .8) { e.hurt(K.ram * dt); if (Math.random() < dt * 14) { this.fx.impact(V((e.x + t.x) / 2, 1.1, (e.z + t.z) / 2), 'metal'); this.fx.shake = .2; } }
    const press = held.fire && !this.wasF; this.wasF = held.fire; if (this.fly && K.op) { // one click, one shot, and you are the shot
      this.shotT = press || (held.fire && this.shotT > 0) ? .9 : (this.shotT || 0) - dt; if (this.shotT > 0 && t.cool <= 0 && (on || !A)) { this.shotT = 0; this.wasF = true; launch(this, t, T, A, fwdOf(t.ty)); } return;
    }
    if (!held.fire) return; t.m.root.updateMatrixWorld(true); const f = fwdOf(t.ty), at = (T ? T.p.clone().setY(T.p.y - .3) : A ? A.clone() : null);
    if (K.mode === 'flame' || K.mode === 'sky') { this[K.mode](t, K, f, T, A, dt); return; }
    if (K.mode && t.cool <= 0 && (on || !A)) { t.cool = K.cool; if (K.mode === 'rail') this.rail(t, K, at, f); else this[K.mode](t, K, T, A, f); }
    if (!K.mode && t.cool <= 0 && (on || !A)) {
      t.cool = K.cool; t.kick = 1; t.side *= -1; const m = this.muzzle(t, t.m.barrel.localToWorld(V((K.twin || 0) * t.side, K.my || 0, K.mz)), t.box), d = (at || m.clone().addScaledVector(f, 50).setY(.8)).sub(m).normalize(); this.shoot({ from: m, dir: d, speed: K.shell, dmg: K.dmg, blast: K.blast, rocket: K.rocket });
      this.fx.muzzle(m, f, K.rocket ? 2 : 5); this.fx.puff(m.x, K.rocket ? m.y : .3, m.z, K.op ? 4 : 8, 3, 1.4, .4); this.fx.shake = K.op ? .22 : .5; audio.shot(K.rocket ? 'rocket' : 'cannon'); this.noise(t.x, t.z, 80);
    }
    if (K.mg && (K.op || (T && !T.o.isTank)) && (on || !A) && t.mg <= 0) { t.mg = K.mg; const m = this.muzzle(t, K.mgAt ? t.m.turret.localToWorld(V(K.mgAt[0] * (K.mgTwin ? t.mgS = -(t.mgS || 1) : 1), K.mgAt[1], K.mgAt[2])) : t.m.barrel.localToWorld(K.gz ? V(0, 0, K.gz) : V(.27, .05, -1)), t.box), d = (T ? T.p.clone() : A ? A.clone() : m.clone().addScaledVector(f, 50).setY(.9)).sub(m).normalize(); d.x += (Math.random() - .5) * .03; d.z += (Math.random() - .5) * .03; this.fx.muzzle(m, f, 1); this.bullet(m, d.normalize(), K.op ? 120 : 80, K.mgd); audio.shot('mg'); }
  }
  // Rocket truck: a string of rockets that climb, fly over whatever is in between and fall around the target.
  salvo(t, K, T, A, f) {
    for (let k = 0; k < K.n; k++) setTimeout2(this, .01 + k * .085, () => {
      if (t.dead) return; t.m.root.updateMatrixWorld(true); const m = t.m.tip.localToWorld(V(-.66 + (k % 4) * .44, -.42 + (k >> 2) * .35 - .1, 0)), o = T && (T.o.alive || T.o.hp > 0) ? T.o : null, c = o ? V(o.x, T.p.y - .8, o.z) : A ? A.clone() : V(t.x, 0, t.z).addScaledVector(f, 45), r = k ? 1 + Math.random() * 2.4 : 0, a = Math.random() * 6.3; let h = Math.hypot(c.x - m.x, c.z - m.z); if (h > 100) { c.x = m.x + (c.x - m.x) * 100 / h; c.z = m.z + (c.z - m.z) * 100 / h; h = 100; }
      const L = .75 + h / 42; c.x += Math.cos(a) * r + (o?.vx || 0) * L; c.z += Math.sin(a) * r + (o?.vz || 0) * L; const v = V((c.x - m.x) / L, (Math.max(0, c.y) - m.y) / L + 8 * L, (c.z - m.z) / L); this.shoot({ from: m, dir: v.clone().normalize(), speed: v.length(), vel: v, dmg: K.dmg, blast: K.blast, rocket: true }); this.fx.muzzle(m, v.clone().normalize(), 2); this.fx.puff(m.x, m.y - .4, m.z, 3, 1.8, 1.3, .4); this.fx.shake = .12; t.kick = .4; audio.shot('rocket'); if (!k) this.noise(t.x, t.z, 80);
    });
  }
  // The mech puts a foot down: whoever is near is crushed, tanks are damaged.
  stomp(t) {
    const near = Math.hypot(t.x - this.player.x, t.z - this.player.z) < 40; if (t !== this.player.tank) return; audio.stomp(); this.fx.shake = Math.max(this.fx.shake, near ? .16 : 0); for (let i = 0; i < 9; i++) { const a = Math.random() * 6.3; this.fx.puff(t.x + Math.cos(a) * 1.8, .15, t.z + Math.sin(a) * 1.8, 1, 2, 1.1, .35); }
    for (const e of [...this.enemies]) if (e.alive && !e.perch) { const d = Math.hypot(e.x - t.x, e.z - t.z); if (d < 5.5) e.hurt(e.isTank ? 300 : e.type === 'boss' ? 220 : 999, true); } for (const b of [...this.world.phys.boxes]) if (b.crush && Math.hypot((b.x0 + b.x1) / 2 - t.x, (b.z0 + b.z1) / 2 - t.z) < 3.2) this.crush(b); this.noise(t.x, t.z, 26);
  }
  // Chain lightning: hits the target, then jumps to the next nearest enemy, walls or not.
  arc(t, K, T, A, f) {
    const m = this.muzzle(t, t.m.barrel.localToWorld(V(0, 0, K.mz)), t.box), aim = T ? T.p.clone() : A ? A.clone() : V(t.x, .3, t.z).addScaledVector(f, 26); if (m.distanceTo(aim) > K.reach) aim.sub(m).setLength(K.reach).add(m); const done = new Set(); let at = aim, o = T?.o || null;
    if (!o) { let b = 7; for (const e of this.enemies) if (e.alive) { const d = Math.hypot(e.x - aim.x, e.z - aim.z); if (d < b) { b = d; o = e; at = V(e.x, (e.y || 0) + 1.2, e.z); } } }
    const hits = this.chain(m, at, o, K.jumps, 15, done);
    for (const q of [...this.world.props]) if (q.hp > 0 && !done.has(q) && Math.hypot(q.x - aim.x, q.z - aim.z) < 3) this.hitProp(q, 200); this.fx.light(m.x, m.y, m.z, 40, 0x86b8ff); this.fx.shake = Math.max(this.fx.shake, .08); t.kick = .5; audio.zap(); this.noise(t.x, t.z, 50); if (hits) { this.stats.hits++; this.ui.hit(true); }
  }
  // Lightning from p to at, then on to the nearest enemy not yet hit. Without a first point it looks for one itself.
  chain(p, at, o, jumps, reach = 15, done = new Set()) {
    let hits = 0; const next = () => { let best = reach; o = null; for (const e of this.enemies) if (e.alive && !done.has(e)) { const d = Math.hypot(e.x - p.x, (e.y || 0) + 1.2 - p.y, e.z - p.z); if (d < best) { best = d; o = e; } } if (o) at = V(o.x, (o.y || 0) + (o.isTank ? 1.6 : 1.2), o.z); return !!o; }; if (!at && !next()) return 0;
    for (let k = 0; k <= jumps; k++) {
      this.fx.bolt(p, at, k ? .7 : 1.3); if (o) { done.add(o); hits++; if (o.alive !== undefined) o.hurt(o.isTank ? 270 : o.type === 'boss' ? 130 : 420, true); else if (o.hp > 0) this.hitProp(o, 320); } this.fx.impact(at, 'metal'); if (k < 2) this.fx.light(at.x, at.y, at.z, 60, 0x86b8ff); p = at.clone(); if (!next()) break;
    }
    return hits;
  }
  // One giant missile. It flies high, and nothing near the place it lands is left standing.
  nuke(t, K, T, A, f) {
    t.m.root.updateMatrixWorld(true); const m = t.m.tip.localToWorld(V(0, 0, 0)), o = T && (T.o.alive || T.o.hp > 0) ? T.o : null, c = o ? V(o.x, 0, o.z) : A ? A.clone().setY(0) : V(t.x, 0, t.z).addScaledVector(f, 60), h0 = Math.hypot(c.x - m.x, c.z - m.z), h = clamp(h0, 14, 130); if (h !== h0) { const u = h0 > .5 ? V((c.x - m.x) / h0, 0, (c.z - m.z) / h0) : f; c.x = m.x + u.x * h; c.z = m.z + u.z * h; }
    const L = 1.25 + h / 55, v = V((c.x - m.x) / L, -m.y / L + 8 * L, (c.z - m.z) / L), d = v.clone().normalize(); this.shoot({ from: m, dir: d, speed: v.length(), vel: v, dmg: K.dmg, blast: K.blast, rocket: true, nuke: true }); const s = this.shells.at(-1); s.m.scale.set(7, 7, 7); s.m.material.color.setRGB(.8, .75, .65); this.fx.muzzle(m, d, 7); this.fx.puff(m.x, m.y - .6, m.z, 14, 4, 2.2, .5); this.fx.shake = .6; t.kick = 1; audio.shot('launcher'); audio.shot('cannon'); this.noise(t.x, t.z, 80);
  }
  // Satellite beam: it lands where you aim, follows the aim, and burns whoever it passes over.
  sky(t, K, f, T, A, dt) {
    const g = T ? V(T.o.x, 0, T.o.z) : A ? A.clone().setY(0) : V(t.x, 0, t.z).addScaledVector(f, 30), o = V(t.x, 0, t.z), d = g.clone().sub(o), L = d.length(), h = clamp(L, 8, K.reach); if (L < .5) d.copy(f); d.setLength(h); g.copy(o).add(d);
    if (!t.sky || this.t - t.skyT > .3) t.sky = g; else { const v = g.clone().sub(t.sky), l = v.length(); if (l > 0) t.sky.addScaledVector(v, Math.min(1, 36 * dt / l)); } t.skyT = this.t; const { x, z } = t.sky; this.fx.sky(x, z); if ((t.roar = (t.roar || 0) - dt) <= 0) { t.roar = .14; audio.sky(x, z); this.noise(x, z, 45); this.noise(t.x, t.z, 25); }
    if ((t.mg = (t.mg || 0) - dt) > 0) return; t.mg = .05; this.scorch(x, z);
  }
  scorch(x, z) {
    for (const e of [...this.enemies]) if (e.alive && Math.hypot(e.x - x, e.z - z) < 5.5) { e.hurt(e.isTank ? 110 : e.type === 'boss' ? 40 : 300, true); this.stats.hits++; if (!e.alive && !e.isTank) { this.ui.hit(true); this.fx.blaze(e.x, .1, e.z, .5, 5); } }
    for (const p of [...this.world.props]) if (p.hp > 0 && Math.hypot(p.x - x, p.z - z) < 4.5) this.hitProp(p, 90); for (const b of [...this.world.phys.boxes]) if (b.crush && Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z) < 3.5) this.crush(b);
  }
  // Drones: each one takes its own enemy, flies over the walls and dives.
  hive(t, K, T, A, f) {
    const near = o => Math.hypot(o.x - t.x, o.z - t.z), S = this.def.stages[this.stage], prey = this.enemies.filter(e => e.alive && near(e) < K.reach).sort((a, b) => (b === T?.o) - (a === T?.o) || near(a) - near(b)); if (prey.length < K.n) prey.push(...this.world.props.filter(p => p.hp > 0 && (p === T?.o || (p.tag && p.tag === S?.tag)) && near(p) < 80)); const goal = A ? A.clone() : V(t.x, .5, t.z).addScaledVector(f, 40);
    for (let k = 0; k < K.n; k++) setTimeout2(this, .01 + k * .07, () => { if (t.dead) return; t.m.root.updateMatrixWorld(true); const m = t.m.tip.localToWorld(V((k % 4 - 1.5) * .42, ((k >> 2) - .5) * .4, 0)), w = fwdOf(t.ty), d = V(w.x * .7 + (Math.random() - .5) * .5, 1, w.z * .7 + (Math.random() - .5) * .5).normalize(); this.shoot({ from: m, dir: d, speed: 32, dmg: K.dmg, blast: K.blast, rocket: true, drone: true, life: 8, high: true, age: 0, prey: prey.length ? prey[k % prey.length] : null, goal: goal.clone(), mesh: (this.droneM ||= buildDrone()).clone() }); this.fx.muzzle(m, d, 1.5); this.fx.puff(m.x, m.y, m.z, 2, 1.5, 1.1, .35); t.kick = .3; audio.drone(); if (!k) this.noise(t.x, t.z, 50); });
  }
  hunt(s, dt) {
    s.age += dt; const up = o => o && (o.alive ?? o.hp > 0); if (s.prey && !up(s.prey)) { let b = 70; const old = s.prey, taken = new Set(this.shells.map(q => q !== s && q.prey)); s.prey = null; for (const e of this.enemies) if (e.alive) { const d = Math.hypot(e.x - s.p.x, e.z - s.p.z) + (taken.has(e) ? 25 : 0); if (d < b) { b = d; s.prey = e; } } if (!s.prey) s.goal = V(old.x, .3, old.z); }
    const o = s.prey; if (o) s.goal = V(o.x, o.alive === undefined ? o.ty : (o.y || 0) + (o.isTank ? 1.4 : 1), o.z); const g = s.goal, h = Math.hypot(g.x - s.p.x, g.z - s.p.z); s.high = h > 10 || s.age < .4; const to = V(g.x, s.high ? Math.max(12, g.y + 9) : g.y, g.z).sub(s.p).normalize(); s.dir.lerp(to, 1 - Math.exp(-dt * (s.high ? 5 : 11))).normalize(); s.m.position.copy(s.p); s.m.lookAt(s.p.clone().sub(s.dir));
  }
  // Black hole: a dark ball flies out, opens, drags everyone in and bursts.
  pit(t, K, T, A, f) {
    const m = this.muzzle(t, t.m.barrel.localToWorld(V(0, 0, K.mz)), t.box), d = (T ? T.p.clone() : A ? A.clone() : m.clone().addScaledVector(f, 40).setY(.8)).sub(m).normalize(); this.shoot({ from: m, dir: d, speed: 58, dmg: 0, blast: 0, pit: true, life: 1.6, mesh: this.fx.orb() }); t.kick = 1; this.fx.light(m.x, m.y, m.z, 60, 0xb06aff); this.fx.shake = .25; audio.pit(true); this.noise(t.x, t.z, 50);
  }
  openPit(p) { this.hole = { x: p.x, y: clamp(p.y + .6, 1.9, 9), z: p.z, t: 0 }; audio.pit(); for (const b of [...this.world.phys.boxes]) if (b.crush && Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.z0 + b.z1) / 2 - p.z) < 7) this.crush(b); }
  updatePit(dt) {
    const h = this.hole, R = 24, end = 1.6; if (!h) return; h.t += dt; const ph = this.world.phys; this.fx.pit(h, h.t / end); this.fx.shake = Math.max(this.fx.shake, .12);
    if (h.t < end) { for (const e of this.enemies) if (e.alive && !e.isTank && !e.perch) { const dx = h.x - e.x, dz = h.z - e.z, d = Math.hypot(dx, dz); if (d > R || d < .8) continue; const v = Math.min(d - .5, (5 + 20 * h.t / end) * (1.25 - d / R) * dt) / d; ph.move(e, dx * v, dz * v, .3, 1.7, .5); } return; }
    this.hole = null; this.fx.burstPit(h); audio.boom(h.x, h.z, 1.6); let n = 0; for (const e of [...this.enemies]) if (e.alive && Math.hypot(e.x - h.x, e.z - h.z) < (e.isTank ? 13 : R)) { e.hurt(e.isTank ? 1300 : e.type === 'boss' ? 650 : 2000, true); n++; } for (const p of [...this.world.props]) if (p.hp > 0 && Math.hypot(p.x - h.x, p.z - h.z) < 12) this.hitProp(p, 2000); if (n) { this.stats.hits++; this.ui.hit(true); } this.noise(h.x, h.z, 70);
  }
  // Beam cannon: one straight line through men, tanks and crates, ending at the first wall.
  rail(t, K, at, f) {
    const ph = this.world.phys, m = this.muzzle(t, t.m.barrel.localToWorld(V(0, 0, K.mz)), t.box), d = (at || m.clone().addScaledVector(f, 50).setY(.9)).sub(m).normalize(), i = ph.boxes.indexOf(t.box); if (i >= 0) ph.boxes.splice(i, 1); let L = 130, s = 0, hits = 0; if (d.y < 0) L = Math.min(L, (m.y - .03) / -d.y); const seen = new Set();
    for (let k = 0; k < 14 && s < L; k++) { const p = m.clone().addScaledVector(d, s), r = ph.ray(p, d, L - s), b = ph.hit; if (r >= L - s || !b) break; if (!seen.has(b)) { seen.add(b); const q = p.addScaledVector(d, r); if (b.mobile?.isTank) { b.mobile.hurt(K.dmg); hits++; this.fx.impact(q, 'metal'); } else if (b.crush || b.prop?.hp > 0) { if (b.prop?.hp > 0) this.hitProp(b.prop, K.dmg); else this.crush(b); hits++; } else if (!b.soft && !b.mobile) { L = s + r; break; } } s += r + .25; }
    if (i >= 0) ph.boxes.push(t.box); for (const e of [...this.enemies]) if (e.alive && !e.isTank) { const v = V(e.x, e.y + 1, e.z).sub(m), k = v.dot(d); if (k > 0 && k < L && v.addScaledVector(d, -k).length() < 1.15) { e.hurt(e.type === 'boss' ? 380 : 999, true); hits++; } }
    const end = m.clone().addScaledVector(d, L); this.fx.beam(m, end); this.fx.explode(end.x, Math.max(.3, end.y), end.z, 3); this.blast(end.x, end.y, end.z, 3.4, 170); this.fx.muzzle(m, d, 3); this.fx.shake = .3; t.kick = 1; audio.shot('rail'); this.noise(t.x, t.z, 70); if (hits) { this.stats.hits++; this.ui.hit(true); }
  }
  // Flamethrower: a cone of fire as long as you hold the button, stopped by walls.
  flame(t, K, f, T, A, dt) {
    const ph = this.world.phys, m = this.muzzle(t, t.m.barrel.localToWorld(V(0, 0, K.mz)), t.box), d = (T ? T.p.clone().setY(T.p.y - .4) : A && !T ? A.clone() : m.clone().addScaledVector(f, 14).setY(.6)).sub(m).normalize(); { const h = Math.hypot(d.x, d.z); d.x = f.x * h; d.z = f.z * h; } d.y = clamp(d.y, -.5, .3); d.normalize(); const i = ph.boxes.indexOf(t.box); if (i >= 0) ph.boxes.splice(i, 1); const wall = Math.min(K.reach, ph.ray(m, d, K.reach)), V0 = 27;
    for (let k = 0; k < 3; k++) { const q = Math.random(), s = 2.6, l = Math.max(.12, wall / V0) * (.75 + Math.random() * .3); this.fx.fire.emit(m.x + d.x * q * .5, m.y + d.y * q * .5, m.z + d.z * q * .5, d.x * V0 + (Math.random() - .5) * s, d.y * V0 + (Math.random() - .5) * s, d.z * V0 + (Math.random() - .5) * s, l, .3, 2.5, 5, 1.7 + Math.random() * .9, .3, .8, { drag: .25, grav: -2 }); }
    if (Math.random() < dt * 16) { const e = m.clone().addScaledVector(d, wall * .85); this.fx.puff(e.x, Math.max(.8, e.y), e.z, 1, 2.6, 1.3, .3, [.16, .14, .12], 2.4, 1.2); } this.fx.light(m.x + d.x * 5, 1.8, m.z + d.z * 5, 26, 0xff8a3a);
    if ((t.mg = (t.mg || 0) - dt) <= 0) {
      t.mg = .05; for (const e of [...this.enemies]) if (e.alive) { const v = V(e.x, e.y + (e.isTank ? 1.4 : 1), e.z).sub(m), L = v.length(); if (L > K.reach) continue; v.divideScalar(L); if (v.dot(d) < Math.cos(.17 + 1.1 / Math.max(L, 1.5))) continue; const r = ph.ray(m, v, L); if (r < L - .5 && ph.hit?.mobile !== e && !ph.hit?.crush) continue; e.hurt(e.isTank ? 15 : e.type === 'boss' ? 14 : 34, true); this.stats.hits++; if (!e.alive && !e.isTank) { this.ui.hit(true); this.fx.blaze(e.x, .1, e.z, .45, 5); } }
      for (const p of [...this.world.props]) { const v = V(p.x, p.ty, p.z).sub(m), L = v.length(); if (L < K.reach && v.divideScalar(L).dot(d) > Math.cos(.17 + 1.1 / Math.max(L, 1.5))) this.hitProp(p, 14); }
    }
    if (i >= 0) ph.boxes.push(t.box); if ((t.roar = (t.roar || 0) - dt) <= 0) { t.roar = .13; audio.flame(); this.noise(t.x, t.z, 34); } if ((t.lick = (t.lick || 0) - dt) <= 0) { t.lick = .5; const e = m.clone().addScaledVector(d, wall * .9); if (e.y < 1.6) this.fx.blaze(e.x, .08, e.z, .4, 2.5); }
  }
  poseRig(dt) {
    const P = this.player, r = this.rig; if (!r) return; const show = !P.tank && !P.scope; if (show !== r.shown) { r.visible(show); r.shown = show; } this.patch.visible = show && !P.climb && !P.zip; if (!show && !P.dead) { return; } const T = this.target; let aiming = (P.aimT > 0 || P.focus || P.reloadT > 0 || (T && T.o.alive)) && !WEAPONS[this.w].melee && !(r.toss > 0), yaw = P.yaw, dir = null;
    if (aiming) { const e = V(P.x, P.y + 1.42, P.z), to = T ? T.p.clone() : mouse.on ? this.aimPt?.clone() ?? e.clone().addScaledVector(fwdOf(P.yaw), 20) : e.clone().addScaledVector(fwdOf(P.yaw), 20); dir = to.sub(e).normalize(); yaw = P.yaw + clamp(angDiff(P.yaw, Math.atan2(-dir.x, -dir.z)), -.9, .9); } P.vyaw = (P.vyaw ?? yaw) + angDiff(P.vyaw ?? yaw, yaw) * ease(14, dt);
    r.update(dt, { x: P.x, y: P.y, z: P.z, yaw: P.vyaw, speed: P.zip ? 0 : P.speed, back: P.v < -.2, aiming, dir, air: P.air || !!P.zip, climb: !!P.climb, hang: !!P.zip && !aiming, reloading: P.reloadT > 0 ? 1 - P.reloadT / WEAPONS[this.w].reload : 0 }); if (!r.dead) { const sp = r.b.Spine2; sp.updateWorldMatrix(true, false); if (!this.sewn) { const p = r.k.near.attributes.position; let z = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < .12 && Math.abs(p.getY(i) - 1.425) < .03) z = Math.max(z, p.getZ(i)); this.sewn = new THREE.Matrix4().makeTranslation(0, 1.425, z + .003); }
      const k = r.skin.skeleton; this.patch.matrixAutoUpdate = false; const bend = b => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, k.boneInverses[k.bones.indexOf(b)]).elements, m2 = bend(sp), m1 = bend(r.b.Spine1), M = this.patch.matrix; m2.forEach((v, i) => { M.elements[i] = v * .75 + m1[i] * .25; }); M.multiply(this.sewn); } // sewn to the top of the pack
  }
  updateHeli(dt) { const h = this.heli; if (!h) return; h.t += dt; const k = clamp(h.t / 9, 0, 1), e = 1 - Math.pow(1 - k, 3); h.y = 55 * (1 - e); if (this.state === 'won') { h.up = (h.up || 0) + dt; h.y = h.up * h.up * 1.6; } h.root.position.set(h.x, h.y, h.z - 60 * (1 - e) - (h.up || 0) ** 2 * 2); h.root.rotation.set(h.up ? -.12 : (1 - e) * .18, Math.PI / 2 * .0 + .5, 0); h.rotor.rotation.y += dt * 27; h.tail.rotation.x += dt * 34; if (h.y < 14 && Math.random() < dt * 40) { const a = Math.random() * 6.3, k = this.fx.lit; this.fx.smoke.emit(h.x + Math.cos(a) * 4, .3, h.z + Math.sin(a) * 4, Math.cos(a) * 9, .6, Math.sin(a) * 9, 1.6, 1.5, 4.5, .62 * k, .5 * k, .38 * k, .3, { drag: 1.3 }); } if (h.y < .1 && !h.box) h.box = this.world.phys.add(h.x, 0, h.z, 3, 3, 6); }

  updateCamera(dt) {
    if (this.ride) return pilotCamera(this, dt);
    const P = this.player, c = this.cam, cam = this.camera, sh = this.fx.shake, j = () => (Math.random() - .5) * sh; let fov = 62;
    if (P.scope) { const d = this.scopeDir(), T = this.target; if (!this.wasScope) { this.wasScope = true; let p = P.y > 4 ? -.16 : 0; if (T) { const e = V(P.x, P.y + 1.55, P.z), w = T.p.clone().sub(e).normalize(); P.yaw = Math.atan2(-w.x, -w.z); p = Math.asin(w.y); } else if (mouse.on && this.aimPt) { const w = this.aimPt.clone().sub(V(P.x, P.y + 1.55, P.z)).normalize(); P.yaw = Math.atan2(-w.x, -w.z); p = clamp(Math.asin(w.y), -.8, .5); } else { const eye = { x: P.x, y: P.y + 1.55, z: P.z }, near = this.enemies.filter(e => e.alive && this.world.phys.los(eye, { x: e.x, y: e.y + 1.3, z: e.z })).map(e => [Math.hypot(e.x - P.x, e.z - P.z) + (e.tag && e.tag === this.def.stages[this.stage]?.g ? 0 : 200), e]).sort((a, b) => a[0] - b[0])[0]; if (near) { const e = near[1]; P.yaw = Math.atan2(-(e.x - P.x), -(e.z - P.z)); p = Math.atan2(e.y + 1.2 - P.y - 1.55, Math.hypot(e.x - P.x, e.z - P.z)); } } P.pitch = p; } else if (T && !mouse.on && !held.up && !held.down && !held.left && !held.right) { const w = T.p.clone().sub(V(P.x, P.y + 1.55, P.z)).normalize(); P.yaw += angDiff(P.yaw, Math.atan2(-w.x, -w.z)) * ease(3, dt); P.pitch += (Math.asin(w.y) - P.pitch) * ease(3, dt); } cam.position.set(P.x, P.y + 1.55, P.z).addScaledVector(d, P.y > 4 ? .75 : .3); const sway = .0016; cam.rotation.set(P.pitch + Math.sin(this.t * 1.1) * sway + j() * .1, P.yaw + Math.cos(this.t * .8) * sway + j() * .1, 0, 'YXZ'); cam.fov += (13 - cam.fov) * ease(16, dt); c.yaw = P.yaw; cam.updateProjectionMatrix(); return; }
    if (this.wasScope && mouse.on) this.vp = P.pitch; this.wasScope = false; const mo = mouse.on && !P.climb && this.state === 'play'; if (mo) { c.yaw += angDiff(c.yaw, P.tank ? P.tank.view ?? P.tank.yaw : P.yaw) * ease(P.tank ? 14 : 45, dt); c.pitch += (this.vp - c.pitch) * ease(40, dt); } else if (this.state === 'dying' || this.state === 'dead') c.yaw += dt * .15; else c.yaw += angDiff(c.yaw, P.yaw) * ease(P.tank ? 3.2 : 8.5, dt);
    const T = this.target; let pitch = P.y > 4 ? -.3 : -.075; if (P.climb) pitch = .12; if (T && T.o.alive && !P.tank) { const v = T.p.clone().sub(V(P.x, P.y + 1.9, P.z)); pitch = clamp(Math.atan2(v.y, Math.hypot(v.x, v.z)) * .8 - .06, -.65, .35); } if (P.tank) pitch = P.tank.air ? (T ? clamp(Math.atan2(T.p.y - P.y - 3, Math.hypot(T.p.x - P.x, T.p.z - P.z) + 9), -.75, -.1) : -.12 - Math.min(.3, P.y * .016)) : -.17; if (!mo) c.pitch += (pitch - c.pitch) * ease(3.5, dt);
    const aim = (P.aimT > 0 || P.focus) && !P.tank, dist = P.tank ? P.tank.air ? 12.5 : P.tank.K.dist || 9.5 : this.state === 'dying' || this.state === 'dead' ? 5 : aim ? 2.5 : 3.3, side = P.tank ? 0 : P.climb ? .3 : aim ? .8 : .95, up = P.tank ? P.tank.air ? 4.4 : P.tank.K.up || 4.1 : this.state === 'dying' || this.state === 'dead' ? 2.6 : 1.86; if (aim) fov = 55; if (P.focus && !P.tank) fov = 36; else if (P.speed > 5 && !P.tank) fov = 65;
    const f = fwdOf(c.yaw), r = V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)), cp = Math.cos(c.pitch), look = V(f.x * cp, Math.sin(c.pitch), f.z * cp); const k = ease(22, dt); c.px = (c.px ?? P.x) + (P.x - (c.px ?? P.x)) * k; c.py = (c.py ?? P.y) + (P.y - (c.py ?? P.y)) * ease(12, dt); c.pz = (c.pz ?? P.z) + (P.z - (c.pz ?? P.z)) * k; if (Math.hypot(c.px - P.x, c.pz - P.z) > 6) { c.px = P.x; c.py = P.y; c.pz = P.z; }
    const own = P.tank?.box, ph = this.world.phys, bi = own ? ph.boxes.indexOf(own) : -1; if (bi >= 0) ph.boxes.splice(bi, 1); const head = V(c.px, c.py + up, c.pz), sd = Math.min(side, Math.max(.05, ph.ray(head, r, side + .3) - .3)); const piv = head.addScaledVector(r, sd), back = look.clone().negate(), room = ph.ray(piv, back, dist + .4); const want = Math.min(dist, Math.max(.5, room - .35)); c.dist += (want - c.dist) * (want < c.dist ? 1 : ease(4, dt)); if (own) ph.boxes.push(own);
    cam.position.copy(piv).addScaledVector(back, c.dist); cam.position.y = Math.max(.35, cam.position.y); for (const a of P.tank ? [] : this.world.armouries) { const [x0, x1, z0, z1] = a.rect; if (P.x > x0 + .6 && P.x < x1 - .6 && P.z > z0 + .6 && P.z < z1 - .6 && P.y < 1) { cam.position.x = clamp(cam.position.x, x0 + .95, x1 - .95); cam.position.z = clamp(cam.position.z, z0 + .95, z1 - .95); cam.position.y = Math.min(2.7, cam.position.y); } } cam.position.x += j() * .22; cam.position.y += j() * .22; cam.rotation.set(c.pitch + j() * .03, c.yaw + j() * .03, j() * .03, 'YXZ'); cam.fov += (fov - cam.fov) * ease(7, dt); cam.updateProjectionMatrix();
  }
}
function faceNormal(b, p) { let best = 1e9, n = V(0, 1, 0); if (b) for (const [k, v, x, y, z] of [['x', b.x0, -1, 0, 0], ['x', b.x1, 1, 0, 0], ['y', b.y0, 0, -1, 0], ['y', b.y1, 0, 1, 0], ['z', b.z0, 0, 0, -1], ['z', b.z1, 0, 0, 1]]) { const d = Math.abs(p[k] - v); if (d < best) { best = d; n = V(x, y, z); } } return n; }
function setTimeout2(G, t, f) { (G.timers ||= []).push({ t, f, l: G.world }); }
function runTimers(G, dt) { const l = G.timers || []; G.timers = []; for (const q of l) { if (q.l !== G.world) continue; if ((q.t -= dt) <= 0) q.f(); else G.timers.push(q); } }
