// Ролики из гонок. Картинка и звук те же, что в игре.
//   node record3d.mjs --from https://cp-bubbles.onrender.com --last 5     последние 5 настоящих гонок с сайта (имена из чата, та же трасса, тот же победитель)
//   node record3d.mjs --seeds 31-33                                      гонки по номеру, без сайта
// Ещё: [--best 3] самые драматичные из последних · [--stills 0.3,5,-1] только кадры · [--pal violet] · [--swear bleep|full|off] · [--names a,b] · [--max 17] секунд гонки · [--fps 30] · [--out out3d]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process';
import { chromium } from 'playwright'; import { mixClip } from './sound8.js';
const A = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const n = process.argv[i + 1]; A[process.argv[i].slice(2)] = n && !n.startsWith('--') ? (i++, n) : true; }
const root = path.dirname(new URL(import.meta.url).pathname), out = path.resolve(A.out || 'out3d'), fps = +A.fps || 30; fs.mkdirSync(out, { recursive: true });
let jobs; const seeds = String(A.seeds || '1').split(',').flatMap((s) => { const [a, b] = s.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; });
if (A.from) {
  const all = await (await fetch(new URL('/race/last.json', A.from))).json(); if (!all.length) { console.error('На сайте ещё нет завершённых гонок: подождите минуту и повторите'); process.exit(1); }
  jobs = all.slice(0, +(A.best || A.last) ? (A.best ? 60 : +A.last) : 3).map((x) => ({ id: 'live' + x.n, seed: x.n, names: x.names, simSeed: x.simSeed, len: x.len }));
} else jobs = seeds.map((seed) => ({ id: 's' + seed, seed, names: A.names ? String(A.names).split(',') : null }));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1'); await new Promise((r) => srv.on('listening', r));
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=' + (process.env.ANGLE || 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (A.from && A.best) {   // драма: выбывания, смены лидера, плотный финиш
  const pg = await br.newPage(); await pg.goto(`http://127.0.0.1:${srv.address().port}/race3d.html`); await pg.waitForFunction(() => window.__ready);
  const sc = await pg.evaluate((js) => js.map((j) => { const deg = j.names.map((n) => CPRace.persOf(n) === 'degen'); CPRace.setLen(j.len); const a = CPRace.analyze(j.simSeed, deg); return a.kc * 3 + a.lc + (a.gap < .16 ? 4 : 0); }), jobs); await pg.close();
  jobs = jobs.map((j, i) => ({ ...j, sc: sc[i] })).sort((a, b) => b.sc - a.sc).slice(0, +A.best);
}
for (const job of jobs) {
  const pg = await br.newPage(); pg.on('pageerror', (e) => console.error('PAGE', e.message)); pg.on('console', (m) => m.type() === 'error' && console.error('CONSOLE', m.text()));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/race3d.html`); await pg.waitForFunction(() => window.__ready);
  const info = await pg.evaluate((o) => window.setup(o), { ...job, pal: A.pal, swear: A.swear, max: +A.max || undefined });
  const { events, ...meta } = info; console.log(job.id, JSON.stringify(meta));
  const shot = (t) => pg.evaluate((t) => { window.renderFrame(t); return document.getElementById('out').toDataURL('image/jpeg', .94).slice(23); }, t);
  if (A.stills) { for (const s of String(A.stills).split(',')) { const T0 = Date.now(), t = +s < 0 ? info.duration + +s : +s; fs.writeFileSync(path.join(out, `${job.id}_${s}.jpg`), Buffer.from(await shot(t), 'base64')); console.log(s, Date.now() - T0, 'ms'); } await pg.close(); continue; }
  const base = path.join(out, `race_${job.id}`), N = Math.round(info.duration * fps);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', fps, '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', base + '.video.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] }); const T0 = Date.now();
  for (let i = 0; i < N; i++) { const b = Buffer.from(await shot(i / fps), 'base64'); if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once('drain', r)); if (i % 60 === 0) console.log(`${i}/${N} ${((Date.now() - T0) / 1000).toFixed(0)}s`); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  for (const [suf, music] of [['', true], ['_sfx', false]]) { fs.writeFileSync(base + '.wav', mixClip({ ...info, music })); execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', base + '.video.mp4', '-i', base + '.wav', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=9', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', base + suf + '.mp4']); }
  fs.rmSync(base + '.wav'); fs.rmSync(base + '.video.mp4'); fs.writeFileSync(base + '.json', JSON.stringify(info, null, 1)); await pg.close(); console.log('OK', base);
}
await br.close(); srv.close();
