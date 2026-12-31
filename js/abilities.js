// Special powers you can use while you fly a shot. Keys 1 to 4, or tap them on the screen.
import * as THREE from 'three';
import { audio } from './audio.js';
import { buildDrone } from './vehicles.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = a => (Math.random() - .5) * 2 * a;
// t: how long it lasts, cool: seconds until it can be used again.
export const POWERS = [
  { name: 'Slow time', t: 4, cool: 9, say: 'Slow time: everyone else almost stops' },
  { name: 'Ghost', t: 3.5, cool: 8, say: 'Ghost: fly through walls and men' },
  { name: 'Swarm', t: 0, cool: 6, say: 'Swarm: eight drones, each after its own enemy' },
  { name: 'Shockwave', t: 0, cool: 4, say: 'Shockwave: everyone around you goes down' },
];
const [SLOW, GHOST, SWARM, WAVE] = [0, 1, 2, 3];

export const fresh = () => POWERS.map(() => ({ on: 0, cool: 0 }));
export const slowed = G => G.ride?.s && G.ride.powers[SLOW].on > 0;
// How fast time runs for a shell while time is slow. The one you fly keeps half its speed, so you have time to steer.
export const pace = (G, s) => !slowed(G) ? 1 : s === G.ride.s || s.lead ? .5 : s.enemy ? .12 : .8;

export function usePower(G, i) {
  const Q = G.ride, p = POWERS[i], q = Q?.powers[i], s = Q?.s; if (!p || !s) return; if (q.cool > 0) { audio.dry(); return; } if (i === GHOST && s.dig) { G.ui.toast('The drill goes under walls already'); return; }
  q.cool = p.cool; q.on = p.t; (G.taught ||= new Set()).has(i) || G.ui.toast(p.say); G.taught.add(i); const F = G.fx, o = s.p;
  if (i === SLOW) audio.warp(); else if (i === GHOST) { s.ghost = p.t; audio.ghost(); } else if (i === SWARM) swarm(G, s); else {
    const k = F.lit; for (let n = 0; n < 60; n++) { const a = n / 60 * 6.283, v = 26 + R(3); F.smoke.emit(o.x + Math.cos(a), o.y, o.z + Math.sin(a), Math.cos(a) * v, R(2), Math.sin(a) * v, .7 + Math.random() * .3, 1, 4.5, .8 * k, .72 * k, .6 * k, .5, { drag: 1.9 }); if (n % 2) F.fire.emit(o.x, o.y, o.z, Math.cos(a) * 34, R(5), Math.sin(a) * 34, .4, .5, .1, 4, 2.4, 1, 1, { drag: 1.5 }); }
    F.fire.emit(o.x, o.y, o.z, 0, 0, 0, .14, 5, 15, 3, 2.4, 1.6, .7, { fade: .01, drag: 0 }); if (o.y < 14) { const g = F.ringsP[F.ri = (F.ri + 1) % 5]; g.t = 1; g.s = 13; g.m.position.set(o.x, .14, o.z); g.m.visible = true; } F.light(o.x, o.y + 1, o.z, 500, 0xffd9a0); F.shake = Math.max(F.shake, .35); audio.boom(o.x, o.z, .9); audio.stomp(); let hits = 0;
    for (const e of [...G.enemies]) if (e.alive && Math.hypot(e.x - o.x, (e.y || 0) + 1 - o.y, e.z - o.z) < 14) { e.hurt(e.isTank ? 950 : e.type === 'boss' ? 350 : 1500, true); hits++; } for (const e of [...G.world.props]) if (e.hp > 0 && Math.hypot(e.x - o.x, e.ty - o.y, e.z - o.z) < 11) { G.hitProp(e, 900); hits++; } for (const b of [...G.world.phys.boxes]) if (b.crush && !(b.crush.hp > 0) && Math.hypot((b.x0 + b.x1) / 2 - o.x, b.y0 - o.y, (b.z0 + b.z1) / 2 - o.z) < 9) G.crush(b); if (hits) { G.stats.hits += hits; G.ui.hit(true); } G.noise(o.x, o.z, 45);
  }
}

function swarm(G, s) {
  const o = s.p, d = e => Math.hypot(e.x - o.x, e.z - o.z), tag = G.def.stages[G.stage]?.tag, taken = new Set(G.shells.map(q => q.prey)), prey = G.enemies.filter(e => e.alive && d(e) < 130).sort((a, b) => d(a) + (taken.has(a) ? 60 : 0) - d(b) - (taken.has(b) ? 60 : 0)); if (prey.length < 8) prey.push(...G.world.props.filter(p => p.hp > 0 && d(p) < 80 && p.tag && p.tag === tag));
  const side = V(-s.dir.z, 0, s.dir.x).normalize(); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, dir = s.dir.clone().multiplyScalar(.7).addScaledVector(side, Math.cos(a)).add(V(0, Math.sin(a) * .7 + .5, 0)).normalize(), from = o.clone().addScaledVector(dir, .8); from.y = Math.max(.6, from.y); G.shoot({ from, dir, speed: 34, dmg: 950, blast: 5.5, rocket: true, drone: true, life: 9, high: true, age: 0, prey: prey.length ? prey[k % prey.length] : null, goal: o.clone().addScaledVector(s.dir, 30 + k * 3).setY(.4), mesh: (G.droneM ||= buildDrone()).clone() }); } G.fx.light(o.x, o.y, o.z, 60, 0xffc04a); audio.drone(); audio.drone();
}

// Runs every step of a flight.
export function updatePowers(G, dt) {
  const Q = G.ride; Q.powers.forEach(q => { q.on = Math.max(0, q.on - dt); q.cool = Math.max(0, q.cool - dt); }); const s = Q.s; if (!s) return; const p = s.p;
  if (s.ghost > 0) { s.ghost -= dt; p.y = Math.max(.6, p.y); for (let i = 0; i < 3; i++) G.fx.fire.emit(p.x + R(.5), p.y + R(.5), p.z + R(.5), R(1), R(1), R(1), .3, .3, .05, 1.2, .9, 2.6, .8, { drag: 0 }); G.fx.light(p.x, p.y, p.z, 34, 0xb9a0ff); for (const e of [...G.enemies]) if (e.alive && !(Q.passed ||= new Set()).has(e) && Math.hypot(e.x - p.x, (e.y || 0) + 1 - p.y, e.z - p.z) < (e.isTank ? 3 : 2.2)) { Q.passed.add(e); e.hurt(e.isTank ? 900 : e.type === 'boss' ? 300 : 999, true); G.stats.hits++; G.ui.hit(!e.alive); } }
}
