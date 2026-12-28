/* 8-битный звук гонки в духе приставок: два импульсных канала, треугольный бас, шумовой канал, громкость ступеньками, огибающие 60 раз в секунду.
   Мелодия и эффекты свои, чужих записей нет. Один модуль и для игры (WebAudio), и для записи роликов (Node). */
export const SR = 44100;
const N0 = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const note = (s) => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); return 440 * Math.pow(2, (N0[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] - 4) * 12 - 9) / 12); };
const v4 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 15) / 15;
const blep = (t, d) => { if (t < d) { t /= d; return t + t - t * t - 1; } if (t > 1 - d) { t = (t - 1) / d; return t * t + t + t + 1; } return 0; };
/* f(кадр), v(кадр): частота и громкость меняются по кадрам 1/60 с, как в приставке */
function pulse(out, t0, len, f, v, duty = .5, g = .22) { let p = 0; const a = Math.floor(t0 * SR), n = Math.floor(len * SR); for (let i = 0; i < n; i++) { const k = a + i; if (k >= out.length) break; const fr = Math.floor(i / SR * 60), fq = f(fr), d = fq / SR; p += d; if (p >= 1) p -= 1; const q = (p + 1 - duty) % 1; out[k] += ((p < duty ? 1 : -1) + blep(p, d) - blep(q, d) - (2 * duty - 1)) * v4(v(fr)) * g; } }
function tri(out, t0, len, f, g = .34, v = () => 1) { let p = 0; const a = Math.floor(t0 * SR), n = Math.floor(len * SR); for (let i = 0; i < n; i++) { const k = a + i; if (k >= out.length) break; const fr = Math.floor(i / SR * 60); p = (p + f(fr) / SR) % 1; const x = Math.round((p < .5 ? p * 4 - 1 : 3 - p * 4) * 7.5) / 7.5; out[k] += x * g * v(fr) * Math.min(1, (n - i) / 200); } }
function noise(out, t0, len, hz, v, g = .2, short = false) { let r = 1, c = 0, x = 1; const a = Math.floor(t0 * SR), n = Math.floor(len * SR); for (let i = 0; i < n; i++) { const k = a + i; if (k >= out.length) break; const fr = Math.floor(i / SR * 60); c += hz(fr) / SR; while (c >= 1) { c -= 1; const b = (r ^ (r >> (short ? 6 : 1))) & 1; r = (r >> 1) | (b << 14); x = r & 1 ? 1 : -1; } out[k] += x * v4(v(fr)) * g; } }

/* ---------- эффекты ---------- */
const dec = (n, a = 1) => (f) => a * Math.max(0, 1 - f / n), K = (c) => () => c;
export const SFX = {
  hit0: [.05, (o) => pulse(o, 0, .05, (f) => 1180 - f * 160, dec(3, .7), .125)], hit1: [.05, (o) => pulse(o, 0, .05, (f) => 990 - f * 140, dec(3, .7), .125)], hit2: [.05, (o) => pulse(o, 0, .05, (f) => 1400 - f * 180, dec(3, .6), .25)],
  bump: [.12, (o) => { pulse(o, 0, .12, (f) => 260 + (f % 2) * 260 - f * 12, dec(7, .9), .5); noise(o, 0, .04, K(6000), dec(3, .6)); }],
  stab: [.62, (o) => { noise(o, 0, .1, K(16000), dec(6, 1), .3, true); pulse(o, .02, .5, (f) => 1600 * Math.pow(.86, f), dec(26, 1), .25, .26); noise(o, .08, .5, (f) => 5200 * Math.pow(.92, f) + 300, dec(28, 1), .34); tri(o, .04, .3, (f) => 190 * Math.pow(.9, f) + 30, .5); }],
  knife: [.3, (o) => { ['E5', 'B5', 'G#6'].forEach((n, i) => pulse(o, i * .05, i === 2 ? .2 : .05, K(note(n)), i === 2 ? dec(12, 1) : K(.9), .125, .24)); }],
  pump: [.42, (o) => { for (let i = 0; i < 12; i++) pulse(o, i * .033, .033, K(note('C4') * Math.pow(2, [0, 4, 7, 12, 16, 19, 24, 28, 31, 36, 40, 43][i] / 12)), K(1 - i * .05), .25, .24); }],
  rug: [.55, (o) => { pulse(o, 0, .55, (f) => (740 - (f % 4) * 90) * Math.pow(.93, f) + 60, dec(33, 1), .5, .24); }],
  boost: [.26, (o) => { noise(o, 0, .26, (f) => 1500 + f * 900, (f) => Math.min(1, f / 4) * (1 - f / 16), .22); pulse(o, 0, .2, (f) => 300 + f * 70, dec(12, .6), .125, .16); }],
  mud: [.24, (o) => pulse(o, 0, .24, (f) => 130 - (f % 6) * 12, dec(14, .9), .5, .22)],
  over: [.1, (o) => { pulse(o, 0, .045, K(note('A5')), K(.8), .25, .16); pulse(o, .045, .055, K(note('E6')), dec(4, .8), .25, .16); }],
  tick: [.09, (o) => pulse(o, 0, .09, K(note('A4')), dec(6, 1), .5, .28)], go: [.5, (o) => pulse(o, 0, .5, K(note('A5')), dec(32, 1), .5, .28)],
  bet: [.2, (o) => { pulse(o, 0, .06, K(note('B4')), K(1), .5, .22); pulse(o, .06, .14, K(note('E5')), dec(9, 1), .5, .22); }],
  start: [.7, (o) => { noise(o, 0, .7, (f) => 700 + f * 260, (f) => .2 + f / 60, .18); pulse(o, 0, .7, (f) => 110 * Math.pow(1.035, f), (f) => .3 + f / 60, .125, .2); }],
  win: [1.75, (o) => { const st = .1, m = [['A4', 1], ['A4', 1], ['A4', 1], ['C5', 2], ['B4', 1], ['C5', 1], ['E5', 2], ['A5', 7]]; let t = 0; for (const [n, l] of m) { const f = note(n), e = l > 3 ? (x) => 1 - Math.max(0, x - 14) / 40 : dec(l * 7, 1), vb = l > 3 ? (x) => f * (1 + .006 * Math.sin(x * .7)) : K(f); pulse(o, t, l * st, vb, e, .25, .22); pulse(o, t, l * st, K(f * (l > 3 ? 1.26 : .75)), (x) => e(x) * .7, .5, .16); t += l * st; } [['A2', 0, 3], ['F2', 3, 3], ['G2', 6, 3], ['A2', 9, 7]].forEach(([n, a, l]) => tri(o, a * st, l * st, K(note(n)), .42)); for (const a of [0, 1, 2, 3, 5, 6, 7, 9]) noise(o, a * st, .08, K(a === 9 ? 9000 : 5000), dec(a === 9 ? 5 : 3, .9), .2); }],
};
/* ---------- музыка ---------- */
const LEAD = [ // по 8 восьмых на такт: '-' тянется, '.' пауза
  'A4 C5 E5 A5 - G5 E5 -', 'D5 E5 - C5 A4 - G4 A4', 'F4 A4 C5 F5 - E5 C5 -', 'D5 B4 - G4 B4 D5 G5 -',
  'A4 C5 E5 A5 - B5 C6 -', 'B5 A5 - E5 C5 - D5 E5', 'F5 - E5 F5 A5 - G5 F5', 'E5 - G#5 - B5 G#5 E5 -',
  'G5 - - E5 C5 - E5 G5', 'B5 - A5 G5 D5 - . .', 'A5 - - E5 C5 - E5 A5', 'C6 - B5 A5 F5 - . .',
  'E5 G5 C6 - B5 C6 D6 -', 'B5 - G5 - D5 G5 B5 -', 'E5 F5 E5 D5 E5 - G#5 -', 'B5 - - G#5 E5 - G#5 B5'].map((x) => x.split(' '));
const CH = { Am: ['A', 0, 3, 7], F: ['F', 0, 4, 7], G: ['G', 0, 4, 7], C: ['C', 0, 4, 7], E: ['E', 0, 4, 7] }, PROG = ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E', 'C', 'G', 'Am', 'F', 'C', 'G', 'E', 'E'];
export function music(kind = 'race') {   // race: бодрая гоночная тема; fast: она же быстрее и выше на последнем отрезке; lobby: спокойная подложка на время ставок
  const bpm = { race: 152, fast: 182, lobby: 116 }[kind], up = kind === 'fast' ? Math.pow(2, 2 / 12) : 1, e = 30 / bpm, bars = kind === 'lobby' ? 4 : 16, len = bars * 8 * e, o = new Float32Array(Math.round(len * SR));
  for (let b = 0; b < bars; b++) {
    const ch = CH[kind === 'lobby' ? ['Am', 'F', 'C', 'G'][b] : PROG[b]], root = note(ch[0] + '2') * up, t = b * 8 * e, ar = [ch[1], ch[2], ch[3], 12];
    if (kind === 'lobby') { for (let i = 0; i < 8; i++) { pulse(o, t + i * e, e, K(root * 4 * Math.pow(2, ar[[0, 1, 2, 3, 2, 1, 2, 1][i]] / 12)), dec(13, .7), .25, .13); if (i % 4 === 0) tri(o, t + i * e, e * 1.6, K(root * 2), .34); if (i % 4 === 2) noise(o, t + i * e, .04, K(12000), dec(2, .5), .09); } continue; }
    for (let i = 0; i < 16; i++) pulse(o, t + i * e / 2, e / 2, K(root * 4 * Math.pow(2, ar[[0, 2, 1, 3][i % 4]] / 12)), dec(7, .62), .125, .115);           // арпеджио
    for (let i = 0; i < 8; i++) tri(o, t + i * e, e * .86, K(root * (i % 2 ? 2 : 1) * (b % 4 === 3 && i > 5 ? 1.5 : 1)), .4);                                         // бас октавами
    for (let i = 0; i < 8; i++) { if (i % 4 === 0 || (b % 2 && i === 3)) { tri(o, t + i * e, .09, (f) => 170 * Math.pow(.72, f) + 40, .5); noise(o, t + i * e, .03, K(3000), dec(2, .7), .16); } if (i % 4 === 2) noise(o, t + i * e, .13, K(7000), dec(8, .95), .2); noise(o, t + i * e + e / 2, .025, K(22000), dec(2, .5), .08); if (b % 8 === 7 && i > 5) for (const q of [0, .5]) noise(o, t + (i + q) * e, .06, K(6000), dec(4, .9), .18); }
    const L = LEAD[b]; for (let i = 0; i < 8; i++) { if (L[i] === '-' || L[i] === '.') continue; let l = 1; while (i + l < 8 && L[i + l] === '-') l++; const f = note(L[i]) * up, env = (x) => (x < 2 ? 1 : .82 - x * .012), vib = (x) => (x > 9 ? f * (1 + .007 * Math.sin((x - 9) * .75)) : f); pulse(o, t + i * e, l * e * .94, vib, env, .5, .17); pulse(o, t + i * e + e * .75, l * e * .8, K(f), (x) => env(x) * .32, .25, .13); }   // мелодия и эхо
  }
  return o;
}
export function sfx(name) { const [len, fn] = SFX[name], o = new Float32Array(Math.ceil(len * SR)); fn(o); return o; }
export const EVENT = { stab: 'stab', knife: 'knife', warp: 'pump', oops: 'rug', boost: 'boost', allin: 'boost', scam: 'mud', over: 'over' };

/* ---------- сведение ролика: те же звуки, что в игре ---------- */
export function mixClip({ duration, raceStart, finish, fin, fastAt, tease, events, music: withMusic = true }) {
  const out = new Float32Array(Math.ceil(duration * SR)), cache = {}, get = (n) => cache[n] || (cache[n] = sfx(n));
  const put = (b, t, g = 1, from = 0, max = 1e9) => { const a = Math.round(t * SR), n = Math.min(b.length - from, Math.round(max * SR)); for (let i = 0; i < n; i++) { const k = a + i; if (k >= 0 && k < out.length) out[k] += b[from + i] * g * Math.min(1, (n - i) / 300); } };
  if (withMusic) { const R = music('race'), F = music('fast'); let t = raceStart; const cut = Math.min(fastAt, fin); while (t < cut) { put(R, t, .8, 0, cut - t); t += R.length / SR; } t = cut; while (t < fin) { put(F, t, .8, 0, fin - t); t += F.length / SR; } }
  if (tease) put(get('start'), Math.max(0, raceStart - .72), .9); put(get('go'), raceStart, .8);
  for (let t = fin, d = .2; t < finish - .05; t += d, d = Math.max(.07, d * .9)) put(get('tick'), t, .9);
  put(get('win'), finish, 1); let last = -1;
  for (const e of events) { if (e.t >= finish + .02 && e.k !== 'stab') continue; if (e.k === 'hit') { if (e.t - last < .045) continue; last = e.t; put(get(e.mag > 170 ? 'bump' : 'hit' + e.id % 3), e.t, Math.min(1, .35 + e.mag / 500)); } else if (EVENT[e.k]) put(get(EVENT[e.k]), e.t, e.k === 'stab' ? 1.25 : .9); }
  let pk = 0; for (let i = 0; i < out.length; i++) { out[i] = Math.tanh(out[i] * 1.15); pk = Math.max(pk, Math.abs(out[i])); } const b = Buffer.alloc(44 + out.length * 2), fd = SR * .15;
  b.write('RIFF', 0); b.writeUInt32LE(36 + out.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(out.length * 2, 40);
  for (let i = 0; i < out.length; i++) b.writeInt16LE(Math.round(out[i] / pk * .9 * 32767 * Math.min(1, (out.length - i) / fd)), 44 + i * 2); return b;
}
/* ---------- игра в браузере ---------- */
export function createSound() {
  let ac = null, on = false, bufs = {}, src = null, cur = '', mg = null, sg = null;
  const buf = (n, mk) => { if (!bufs[n]) { const d = mk(), b = ac.createBuffer(1, d.length, SR); b.copyToChannel ? b.copyToChannel(d, 0) : b.getChannelData(0).set(d); bufs[n] = b; } return bufs[n]; };
  return {
    get on() { return on; },
    async set(v) { on = v; if (v && !ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); mg = ac.createGain(); sg = ac.createGain(); const c = ac.createDynamicsCompressor(); mg.gain.value = .5; sg.gain.value = .75; mg.connect(c); sg.connect(c); c.connect(ac.destination); } if (ac) { if (v) await ac.resume(); else { this.track(''); await ac.suspend(); } } },
    play(n, g = 1) { if (!on || !ac || ac.state !== 'running') return; const s = ac.createBufferSource(), q = ac.createGain(); q.gain.value = g; s.buffer = buf(n, () => sfx(n)); s.connect(q); q.connect(sg); s.start(); },
    track(n) { if (!ac || (n && !on)) return; if (n === cur) return; if (src) { try { src.stop(); } catch (e) {} src = null; } cur = n; if (!n) return; src = ac.createBufferSource(); src.buffer = buf('m_' + n, () => music(n)); src.loop = true; src.connect(mg); src.start(); },
  };
}
