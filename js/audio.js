// All sound is synthesised with Web Audio, so there are no audio files to load.
// Footstep recipes. t: thump pitch, f: crunch pitch, d: crunch length, n: crunch level; then how each way of moving changes them.
const GROUND = {
  sand: { t: 72, tv: .5, td: .07, f: 850, d: .13, n: .95, type: 'bandpass', q: .6 }, road: { t: 84, tv: .55, td: .06, f: 1800, d: .08, n: .85, type: 'bandpass', q: .9 }, concrete: { t: 125, tv: .75, td: .05, f: 2900, d: .034, n: .8, type: 'bandpass', q: 1.3 },
  wood: { t: 170, tv: 1.15, td: .1, f: 700, d: .06, n: .6, type: 'lowpass', q: 1 }, metal: { t: 215, tv: .6, td: .1, f: 3300, d: .05, n: .5, type: 'bandpass', q: 2.2, ring: 910 },
}, GAIT = {
  walk: { v: .15, p: .86, d: 1.1, t: .7, lag: .11 }, jog: { v: .22, p: 1, d: 1, t: 1, lag: .055, gear: .5 }, run: { v: .32, p: 1.12, d: .85, t: 1.35, lag: .03, gear: 1 },
  climb: { v: .2, p: 1.15, d: .8, t: .8, lag: .07 }, jump: { v: .2, p: 1.3, d: 1.5, t: .7, gear: 1.2 }, land: { v: .38, p: .72, d: 2, t: 1.7, lag: .05, gear: 1.6 },
};
let ctx, master, verb, noise, wind, engine, rotor, rain, patter, trolley, muted = false; const L = { x: 0, z: 0, yaw: 0 };
export const audio = {
  start() {
    if (ctx) { ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; master = ctx.createGain(); master.gain.value = muted ? 0 : .8; master.connect(comp).connect(ctx.destination);
    const n = ctx.sampleRate * 2; noise = ctx.createBuffer(1, n, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.8, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / q.length; lp += ((Math.random() * 2 - 1) - lp) * (.5 - .4 * t); q[i] = lp * Math.pow(1 - t, 3.2) * (i < 900 ? 0 : 1); } }
    verb = ctx.createConvolver(); verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = .55; verb.connect(vg).connect(master);
    const loop = (f, q, type = 'lowpass') => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(); return { g: g.gain, f: b.frequency }; };
    wind = loop(420, .8, 'bandpass'); rotor = loop(160, 1); rain = loop(1900, .4, 'bandpass'); patter = loop(5200, .5, 'highpass'); trolley = loop(1500, 5, 'bandpass'); const lfo = ctx.createOscillator(), la = ctx.createGain(); lfo.frequency.value = 13; lfo.type = 'sawtooth'; la.gain.value = 120; lfo.connect(la).connect(rotor.f); lfo.start();
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 38; o2.frequency.value = 57; f.type = 'lowpass'; f.frequency.value = 190; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(master); o.start(); o2.start(); engine = { g: g.gain, o, o2 };
  },
  mute(v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : .8, ctx.currentTime, .05); }, get muted() { return muted; },
  pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
  listen(x, z, yaw) { L.x = x; L.z = z; L.yaw = yaw; },
  out(x, z, vol, ref = 14) { // distance and left/right placement
    const g = ctx.createGain(), p = ctx.createStereoPanner(); let v = vol, pan = 0, d = 0;
    if (x != null) { const dx = x - L.x, dz = z - L.z; d = Math.hypot(dx, dz); v *= ref / (ref + d); pan = d > 1 ? (dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw)) / d * .75 : 0; }
    g.gain.value = v; p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(master); const s = ctx.createGain(); s.gain.value = .35 + Math.min(1, d / 50); p.connect(s).connect(verb); return g;
  },
  burst(o, f0, f1, dur, vol, type = 'lowpass', q = .7, at = 0) { const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(g).connect(o); s.start(t, Math.random() * 1.5, dur + .05); },
  tone(o, f0, f1, dur, vol, type = 'sine', at = 0) { const t = ctx.currentTime + at, s = ctx.createOscillator(), g = ctx.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(g).connect(o); s.start(t); s.stop(t + dur + .03); },
  shot(id, x, z) {
    if (!ctx || muted) return; const k = { pistol: [5200, .16, .55, 170], uzi: [6200, .11, .42, 190], ak: [4600, .17, .5, 140], mg: [4200, .2, .62, 110], sniper: [5200, .5, 1, 85], cannon: [2600, .9, 1.3, 58], rifle: [5600, .16, .5, 155], launcher: [2400, .7, .9, 80], rocket: [2400, .7, .9, 80], rail: [7000, .3, .8, 130] }[id] || [5000, .15, .5, 150], o = this.out(x, z, k[2]);
    this.burst(o, k[0] * (.9 + Math.random() * .2), 260, k[1], 1); this.burst(o, 9000, 3000, .022, .8, 'highpass'); this.tone(o, k[3], 38, k[1] * 1.1, 1, 'triangle');
    if (id === 'rail') { this.tone(o, 2600, 90, .42, .5, 'sawtooth'); this.tone(o, 5200, 400, .22, .25, 'square'); this.burst(this.out(x, z, .5), 5200, 1200, .7, .5, 'bandpass', 2.5, .05); }
    if (id === 'rocket' || id === 'launcher') this.burst(this.out(x, z, .6), 900, 3800, .8, 1, 'bandpass', .8, .04);
    if (id === 'sniper') { this.burst(this.out(x, z, .2), 2500, 1800, .05, 1, 'bandpass', 4, .5); this.burst(this.out(x, z, .2), 1900, 2600, .05, 1, 'bandpass', 4, .72); }
  },
  boom(x, z, s = 1) { if (!ctx || muted) return; const o = this.out(x, z, 1.5 * s, 26); this.burst(o, 1400, 50, 1.7 * s, 1); this.tone(o, 72, 22, 1.1 * s, 1.2, 'sine'); this.burst(o, 5000, 700, .16, .7); this.burst(o, 900, 300, 1.8, .16, 'bandpass', 1, .35); },
  thunder(near = .5) { if (!ctx || muted) return; const o = this.out(null, 0, .35 + .6 * near); if (near > .45) { this.burst(o, 7000, 900, .22, .8 * near); this.burst(o, 4200, 500, .3, .6 * near, 'lowpass', .7, .1); } for (let i = 0; i < 6; i++) this.burst(o, 420 - i * 45, 45, 1.2 + Math.random() * .9, .9 - i * .11, 'lowpass', .8, .06 + i * (.28 + Math.random() * .22)); this.tone(o, 58, 24, 1.9, .55, 'sine', .08); },
  click(f = 2200, v = .25, at = 0) { if (!ctx || muted) return; this.burst(this.out(null, 0, v), f, f * .6, .04, 1, 'bandpass', 5, at); },
  reload(id, dur) { this.click(1500, .4, .08); this.click(900, .5, dur * .35); this.click(1800, .5, dur * .68); this.click(2600, .5, dur * .88); this.click(2100, .5, dur * .94); },
  foot(how, ground, x, z, v = 1, wet = 0) {
    if (!ctx || muted) return; const G = GROUND[ground] || GROUND.sand, M = GAIT[how] || GAIT.walk, far = x != null && Math.hypot(x - L.x, z - L.z) > 12, o = this.out(x, z, M.v * v, 6), r = () => .9 + Math.random() * .2;
    this.tone(o, G.t * M.p * r(), G.t * .5, G.td * M.d, G.tv * M.t); this.burst(o, G.f * M.p * r(), G.f * .4, G.d * M.d, G.n, G.type, G.q); if (far) return; // heel, then toe
    if (M.lag) this.burst(o, G.f * 1.3 * r(), G.f * .6, G.d * .75, G.n * .5, G.type, G.q, M.lag); if (G.ring) { this.tone(o, G.ring * r(), G.ring * .96, .17 * M.d, .2 * M.t); this.tone(o, G.ring * 2.41 * r(), G.ring * 2.3, .09, .08 * M.t); }
    if (M.gear) this.burst(o, 4300 * r(), 3000, .045, .2 * M.gear, 'bandpass', 3.5, .025); // straps and pouches
    if (wet > .3) { this.burst(o, 2500, 700, .17, .55 * wet, 'bandpass', .6, .012); this.burst(o, 6000, 3600, .08, .16 * wet, 'highpass', .7, .05); }
  },
  breath(v) { if (!ctx || muted) return; const o = this.out(null, 0, .05 * v); this.burst(o, 1500, 2100, .26, .55, 'bandpass', 1.6); this.burst(o, 1150, 620, .4, 1, 'bandpass', 1.4, .34); },
  flame() { if (!ctx || muted) return; const o = this.out(null, 0, 1.4), r = .85 + Math.random() * .3; this.burst(o, 620 * r, 300, .3, 1, 'bandpass', .7); this.burst(o, 2300 * r, 900, .22, .28, 'bandpass', .8); },
  sky(x, z) { if (!ctx || muted) return; const o = this.out(x, z, 1.8, 45), r = .9 + Math.random() * .2; this.burst(o, 900 * r, 120, .32, 1, 'lowpass', 1); this.burst(o, 3400 * r, 1900, .24, .3, 'bandpass', 1.2); this.tone(o, 74 * r, 58, .3, .7, 'sawtooth'); },
  drone() { if (!ctx || muted) return; const o = this.out(null, 0, .9), r = .85 + Math.random() * .4; this.tone(o, 330 * r, 880 * r, .32, .5, 'sawtooth'); this.burst(o, 2600, 500, .22, .8, 'bandpass', 1); },
  pit(fire) { if (!ctx || muted) return; const o = this.out(null, 0, .6); if (fire) { this.tone(o, 520, 48, .5, 1, 'sine'); this.burst(o, 900, 90, .3, .8); return; } this.tone(o, 34, 128, 1.6, 1.1, 'sine'); this.tone(o, 51, 210, 1.6, .35, 'sawtooth'); this.burst(o, 260, 2400, 1.6, .5, 'bandpass', 1.4); },
  zap() { if (!ctx || muted) return; const o = this.out(null, 0, .55); for (let i = 0; i < 4; i++) this.burst(o, 5200 + Math.random() * 3500, 1500, .035 + Math.random() * .04, .9, 'highpass', .8, i * .035 + Math.random() * .02); this.tone(o, 190, 70, .2, .55, 'sawtooth'); this.tone(o, 2400 + Math.random() * 900, 300, .09, .3, 'square'); },
  // The railgun: up it goes, then the hole drinks everything, then the burst.
  orbital() { if (!ctx || muted) return; const o = this.out(null, 0, .9); this.tone(o, 90, 1500, .32, .5, 'sawtooth'); this.burst(o, 9000, 500, .5, 1, 'lowpass', .8, .3); this.tone(o, 1900, 60, .7, .7, 'sawtooth', .3); this.tone(o, 70, 26, 1.1, 1.2, 'sine', .3); },
  ray(x, z) { if (!ctx || muted) return; const o = this.out(x, z, 1.5, 45); this.tone(o, 58 + Math.random() * 6, 52, .24, .5, 'sawtooth'); this.burst(o, 3400, 900, .2, .35, 'bandpass', 1.1); },
  swallow(t) { if (!ctx || muted) return; const o = this.out(null, 0, .75); this.tone(o, 28, 92, t, 1.1, 'sine'); this.tone(o, 42, 260, t, .3, 'sawtooth'); this.tone(o, 63, 390, t, .18, 'sawtooth'); this.burst(o, 160, 3600, t, .9, 'bandpass', 1.1); for (let i = 0; i < 14; i++) this.burst(o, 1600 + Math.random() * 1500, 260, .28, .35, 'bandpass', 1.4, .5 + i * .27 + Math.random() * .15); },
  cataclysm() { if (!ctx || muted) return; const o = this.out(null, 0, 1.5); this.tone(o, 64, 17, 3.4, 1.3, 'sine'); this.burst(o, 2600, 40, 3.6, 1.1); this.burst(o, 8000, 700, .5, .9); for (let i = 0; i < 9; i++) this.burst(o, 520 - i * 40, 45, 1.3, .6 - i * .05, 'lowpass', .8, .25 + i * .3); },
  warp() { if (!ctx || muted) return; const o = this.out(null, 0, .55); this.tone(o, 620, 58, 1.1, .8, 'sine'); this.tone(o, 930, 82, 1.1, .3, 'triangle'); this.burst(o, 3200, 180, 1, .4, 'bandpass', 1.2); for (let i = 0; i < 5; i++) this.tone(o, 62, 40, .16, .7, 'sine', .7 + i * .62); },
  ghost() { if (!ctx || muted) return; const o = this.out(null, 0, .4); for (const [f, d] of [[392, 0], [587, .06], [880, .12]]) { this.tone(o, f, f * 1.02, 1.3, .35, 'sine', d); this.tone(o, f * 1.008, f * 1.03, 1.3, .25, 'sine', d); } this.burst(o, 900, 4200, .7, .4, 'bandpass', 2.4); },
  quake() { if (!ctx || muted) return; const o = this.out(null, 0, 1.2); this.tone(o, 58, 24, 1.1, 1.1, 'sine'); this.burst(o, 340, 60, 1.2, 1, 'lowpass', 1); for (let i = 0; i < 5; i++) this.burst(o, 900 + Math.random() * 700, 200, .12, .4, 'bandpass', 1.2, .06 + i * .13); },
  grind(x, z) { if (!ctx || muted) return; const o = this.out(x, z, .9, 20), r = .85 + Math.random() * .3; this.burst(o, 420 * r, 150, .26, 1, 'bandpass', .9); this.tone(o, 62 * r, 48, .24, .6, 'sawtooth'); this.burst(o, 1900 * r, 900, .09, .3, 'bandpass', 2.4, .04); },
  frost(x, z, big) { if (!ctx || muted) return; const o = this.out(x, z, big ? 1.1 : .5, 30), r = .9 + Math.random() * .2; this.burst(o, 3600 * r, 1700, big ? .9 : .3, .8, 'bandpass', .8); this.burst(o, 8200 * r, 5200, big ? .7 : .22, .35, 'highpass', .7); if (big) this.tone(o, 1500, 240, .5, .25, 'sine'); },
  ice(x, z, crack) { if (!ctx || muted) return; const o = this.out(x, z, crack ? .55 : .3, 24); for (let i = 0; i < (crack ? 7 : 3); i++) { const f = 2300 + Math.random() * 3600; this.tone(o, f, f * .94, .06 + Math.random() * .14, .3, 'sine', i * .03 + Math.random() * .03); } if (crack) this.burst(o, 5200, 1500, .16, .9, 'highpass', .8); },
  meteor() { if (!ctx || muted) return; const o = this.out(null, 0, .8); this.burst(o, 2600, 220, 1.3, .9, 'bandpass', 1.1); this.tone(o, 620, 70, 1.2, .5, 'sawtooth'); this.tone(o, 46, 38, .9, .8, 'sine'); },
  disc(fire, x, z) { if (!ctx || muted) return; const o = this.out(x, z, fire ? .5 : .35, 22), r = .92 + Math.random() * .16; if (fire) { this.tone(o, 420, 1500, .22, .5, 'triangle'); this.burst(o, 1800, 5200, .2, .6, 'bandpass', 2); return; } for (const k of [1, 2.76, 5.4]) this.tone(o, 940 * r * k, 930 * r * k, .3 / k + .08, .4 / k, 'sine'); this.burst(o, 6200, 3000, .05, .6, 'highpass'); },
  lift(in_) { if (!ctx || muted) return; const o = this.out(null, 0, .32); if (in_) { this.tone(o, 880, 1760, .16, .6, 'sine'); this.tone(o, 1320, 2640, .2, .3, 'sine', .05); } else { this.tone(o, 190, 760, .5, .8, 'sine'); this.tone(o, 196, 790, .5, .4, 'triangle'); } },
  stomp() { if (!ctx || muted) return; const o = this.out(null, 0, 1); this.tone(o, 66, 26, .34, 1.1, 'sine'); this.burst(o, 520, 90, .26, .8); this.burst(o, 2100, 700, .07, .22, 'bandpass', 3); this.tone(this.out(null, 0, .06), 210, 330, .22, .6, 'sawtooth', .16); },
  whirr(v) { if (!ctx) return; const t = ctx.currentTime; trolley.g.setTargetAtTime(v ? .1 + v * .012 : 0, t, .08); trolley.f.setTargetAtTime(700 + v * 120, t, .1); },
  // The Infinity Sword: drawing it, a swing, a cut, and taking a power.
  draw() { if (!ctx || muted) return; const o = this.out(null, 0, .3); this.burst(o, 2600, 7800, .3, .5, 'bandpass', 3); this.tone(o, 1480, 1500, .9, .35, 'sine', .05); this.tone(o, 2220, 2230, .7, .2, 'sine', .08); },
  blade() { if (!ctx || muted) return; const o = this.out(null, 0, .5), r = .9 + Math.random() * .2; this.burst(o, 700 * r, 3600 * r, .22, 1, 'bandpass', 1.8); this.tone(o, 210 * r, 420 * r, .24, .4, 'sawtooth'); this.tone(o, 1180 * r, 760 * r, .3, .14, 'sine'); },
  slice() { if (!ctx || muted) return; const o = this.out(null, 0, .7), r = .92 + Math.random() * .16; this.burst(o, 6400, 1500, .16, .9, 'highpass', .8); for (const k of [1, 2.4, 3.9]) this.tone(o, 1260 * r * k, 1230 * r * k, .5 / k, .3 / k, 'sine'); this.tone(o, 150, 52, .16, .9, 'sine'); },
  gift() { if (!ctx || muted) return; const o = this.out(null, 0, .3); [392, 523, 784, 1046, 1568].forEach((f, i) => this.tone(o, f, f * 1.005, .5, .5, 'sine', .08 + i * .06)); this.tone(o, 98, 196, .6, .6, 'triangle'); },
  thud(x, z) { if (!ctx || muted) return; const o = this.out(x, z, .8, 16); this.tone(o, 84, 34, .24, 1, 'sine'); this.burst(o, 700, 120, .22, .8); },
  slash() { if (!ctx || muted) return; this.burst(this.out(null, 0, .35), 900, 4200, .16, 1, 'bandpass', 2.5); }, stab() { if (!ctx || muted) return; this.burst(this.out(null, 0, .7), 900, 160, .12, 1); this.tone(this.out(null, 0, .4), 120, 50, .1, 1); },
  hurt() { if (!ctx || muted) return; const o = this.out(null, 0, .5); this.tone(o, 130, 62, .17, .8, 'sawtooth'); this.burst(o, 700, 200, .14, .8); }, hit() { this.click(3200, .22); }, dry() { this.click(2600, .3); },
  pick() { if (!ctx || muted) return; const o = this.out(null, 0, .16); [523, 659, 784].forEach((f, i) => this.tone(o, f, f, .28, .7, 'sine', i * .08)); }, radio() { if (!ctx || muted) return; const o = this.out(null, 0, .11); this.burst(o, 2400, 1900, .12, 1, 'bandpass', 3); this.tone(o, 1150, 1150, .07, .5, 'square', .12); },
  alarm(x, z) { if (!ctx || muted) return; const o = this.out(x, z, .16, 40); for (let i = 0; i < 4; i++) this.tone(o, 420, 760, .55, .7, 'sawtooth', i * .65); },
  drum(v = 1) { if (!ctx || muted) return; const o = this.out(null, 0, .3 * v); this.tone(o, 92, 42, .3, 1); this.burst(o, 700, 120, .08, .35); },
  sting(win) { if (!ctx || muted) return; const o = this.out(null, 0, .16); (win ? [196, 247, 294, 392] : [220, 208, 165, 110]).forEach((f, i) => { this.tone(o, f, f * .998, 1.5, .5, 'sawtooth', i * .16); this.tone(o, f / 2, f / 2, 1.7, .6, 'triangle', i * .16); }); },
  frame(w, eng, heli, wet = 0, inside = false) { if (!ctx) return; const t = ctx.currentTime; wind.g.setTargetAtTime(w * .13, t, .6); wind.f.setTargetAtTime(330 + 170 * Math.sin(t * .4) + w * 160, t, .5); engine.g.setTargetAtTime(eng ? .1 + eng * .07 : 0, t, .15); engine.o.frequency.setTargetAtTime(34 + eng * 26, t, .25); engine.o2.frequency.setTargetAtTime(51 + eng * 38, t, .25); rotor.g.setTargetAtTime(heli * .8, t, .3); rain.g.setTargetAtTime(wet * (inside ? .2 : .15), t, .35); rain.f.setTargetAtTime(inside ? 700 : 1900, t, .2); patter.g.setTargetAtTime(wet * (inside ? .004 : .035), t, .35); },
};
