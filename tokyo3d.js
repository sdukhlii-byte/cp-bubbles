import {theme} from './worlds.js';
import {initCity,city,bend} from './city.js';
/* Coinplay Race 3D: один движок и для живой гонки на сайте, и для записи роликов. Физика и результат: racecore.js.
   createRace3D({canvas, quality}) -> {load(cfg), draw(state), pick(x, y), quality()}; картинка целиком зависит от (cfg, state), поэтому запись повторяет эфир. */
import * as THREE from './vendor/three.module.min.js';
const threaded=typeof document==='undefined';
const surface=()=>threaded?new OffscreenCanvas(1,1):document.createElement('canvas');

const C = globalThis.CPRace, WW = C.WW, R = C.R, DT = C.DT;
export const COL = ['#ff3b5c', '#ffc61a', '#22d98b', '#2ea8ff', '#9b6bff', '#ff7a1a', '#f2f4f8', '#ff5fc4'];
export const PAL = [   // локации: цвета, узор пола, реквизит за бортами
  { id: 'violet', bg: '#0b0418', floor: '#1a0b33', a: '#c969ff', b: '#ffe145', pat: 'chev', prop: 'box', grid: .2 },
  { id: 'toxic', bg: '#03120c', floor: '#0a2419', a: '#3dffa2', b: '#ff4d6d', pat: 'candle', prop: 'box', grid: .16 },
  { id: 'ember', bg: '#140503', floor: '#2b0f0a', a: '#ff7a2e', b: '#ffd23f', pat: 'crack', prop: 'cone', grid: .06 },
  { id: 'ice', bg: '#030b18', floor: '#0a1d38', a: '#4cc9ff', b: '#ff5fc4', pat: 'hex', prop: 'gem', grid: .05 },
  { id: 'gold', bg: '#0f0b03', floor: '#251b08', a: '#ffc933', b: '#ffb300', pat: 'coin', prop: 'coin', grid: .08 },
  { id: 'blood', bg: '#120208', floor: '#2a0716', a: '#ff2e63', b: '#ffe145', pat: 'suit', prop: 'box', grid: .1 },
  { id: 'ocean', bg: '#021016', floor: '#06303c', a: '#21e6d2', b: '#ffcf4a', pat: 'wave', prop: 'gem', grid: .04 },
  { id: 'mono', bg: '#08090c', floor: '#191c24', a: '#e9eefc', b: '#ff2e4d', pat: 'chev', prop: 'box', grid: .16 },
  { id: 'rose', bg: '#16040f', floor: '#3a0f2c', a: '#ff7ac8', b: '#7cf5ff', pat: 'coin', prop: 'gem', grid: .1 },
  { id: 'acid', bg: '#0a0f02', floor: '#1b2607', a: '#c4ff2e', b: '#b56bff', pat: 'hex', prop: 'cone', grid: .08 }];
export const palOf = (n) => PAL[((n * 7) % PAL.length + PAL.length) % PAL.length];
const h01 = (a, b) => { let x = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); x = Math.imul(x ^ (x >>> 13), 1274126177); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const cl = (x, a, b) => x < a ? a : x > b ? b : x, sm = (x) => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
const X = (x) => x - WW / 2;
function tex(w, h, fn, rep) { const c = surface(); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.4, metalness: 0.1 }, o));
const glow = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, toneMapped: false });
function capsule(len, r, mat) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat); m.castShadow = true; return m; }
function floorPattern(c, w, h, pal) {
  c.fillStyle = c.strokeStyle = '#fff'; c.globalAlpha = .055; const P = pal.pat;
  if (P === 'chev') for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(0, k * 256); c.lineTo(w / 2, k * 256 + 128); c.lineTo(w, k * 256); c.lineTo(w, k * 256 + 90); c.lineTo(w / 2, k * 256 + 218); c.lineTo(0, k * 256 + 90); c.fill(); }
  else if (P === 'candle') for (let k = 0; k < 9; k++) { const u = h01(k, 41) > .45, y = 90 + h01(k, 42) * 300, l = 40 + h01(k, 43) * 90, x = 28 + k * 56; c.globalAlpha = .16; c.fillStyle = u ? pal.a : pal.b; c.fillRect(x - 13, y - l / 2, 26, l); c.fillRect(x - 2, y - l, 4, l * 2); }
  else if (P === 'crack') { c.strokeStyle = pal.a; c.globalAlpha = .34; for (let k = 0; k < 9; k++) { c.lineWidth = 2 + h01(k, 9) * 4; c.beginPath(); let x = h01(k, 1) * w, y = h01(k, 2) * h; c.moveTo(x, y); for (let q = 0; q < 6; q++) c.lineTo(x += (h01(k, 20 + q) - .5) * 130, y += (h01(k, 30 + q) - .5) * 130); c.stroke(); } }
  else if (P === 'hex') { c.lineWidth = 4; c.globalAlpha = .1; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { const cx = x * 85.4 + (y % 2) * 42, cy = y * 128; c.beginPath(); for (let k = 0; k < 7; k++) c.lineTo(cx + 46 * Math.sin(k * 1.0472), cy + 62 * Math.cos(k * 1.0472)); c.stroke(); } }
  else if (P === 'coin') { c.lineWidth = 7; c.globalAlpha = .09; for (const [x, y] of [[128, 128], [384, 384]]) { c.beginPath(); c.arc(x, y, 88, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, 62, 0, 7); c.stroke(); } }
  else if (P === 'suit') { c.globalAlpha = .09; for (const [x, y] of [[128, 128], [384, 128], [256, 384], [0, 384], [512, 384]]) { c.beginPath(); c.moveTo(x, y - 74); c.lineTo(x + 52, y); c.lineTo(x, y + 74); c.lineTo(x - 52, y); c.fill(); } }
  else if (P === 'wave') { c.lineWidth = 9; c.globalAlpha = .085; for (let y = 0; y < 8; y++) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, y * 64 + Math.sin(x / w * 12.566) * 16); c.stroke(); } }
  c.globalAlpha = 1;
}
function ballTex(col){return tex(512,256,(c,w,h)=>{c.fillStyle=col;c.fillRect(0,0,w,h);for(let i=0;i<500;i++){c.fillStyle='rgba(255,255,255,.22)';c.fillRect(h01(i,1)*w,h01(i,2)*h,1.3,1.3)}})}

function knifeMesh() {
  const k = new THREE.Group(), s = new THREE.Shape();
  s.moveTo(0, -3); s.lineTo(19, -3); s.quadraticCurveTo(27, -2, 30, 3.4); s.lineTo(0, 3.4);
  const bl = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: true, bevelSize: .5, bevelThickness: .4, bevelSegments: 1 }), std({ color: '#f4f8ff', metalness: 1, roughness: .14, emissive: '#8a94a8', emissiveIntensity: .35 }));
  const gd = new THREE.Mesh(new THREE.BoxGeometry(2.4, 10, 5), std({ color: '#c9a13a', metalness: 1, roughness: .3 }));
  const hd = capsule(10, 2.7, std({ color: '#17171c', roughness: .6 })); hd.rotation.z = Math.PI / 2; hd.position.x = -8;
  k.add(bl, gd, hd); k.traverse((o) => { o.castShadow = true; }); return k;
}

/* персонажи: у каждого имени свой аксессуар, внутри гонки аксессуары не повторяются */
const ACC = ['shades', 'band', 'horns', 'tophat', 'halo', 'cap', 'cone', 'mohawk', 'phones', 'patch', 'antenna', 'bow', 'visor', 'ears'];
const FAV = { bitcoin: 'tophat', whale: 'shades', degen: 'band', bear: 'ears', chad: 'visor', hodl: 'patch', wagmi: 'halo', moon: 'antenna', lambo: 'cap', rekt: 'mohawk', doge: 'ears', shiba: 'ears', ethereum: 'halo', solana: 'phones', pepe: 'bow', avax: 'ears', bnb: 'none', xrp: 'shades', fomo: 'band', pump: 'mohawk', dump: 'horns', cardano: 'phones', tether: 'bow', ton: 'cap', chainlink: 'antenna', litecoin: 'cone', sats: 'antenna' };
export function accFor(names) { const used = {}; return names.map((n) => { let k = ACC.indexOf(FAV[n]); if (k < 0) { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; k = h % ACC.length; } while (used[k]) k = (k + 1) % ACC.length; used[k] = 1; return ACC[k]; }); }
function dress(f, a, col) {
  const add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; f.add(o); return o; };
  const blk = std({ color: '#0b0b10', roughness: .25 }), red = std({ color: '#e01030' }), wht = std({ color: '#f4f1ea' }), gold = std({ color: '#ffc21a', metalness: .8, roughness: .25, emissive: '#6a4200', emissiveIntensity: .5 });
  if (a === 'shades') { for (const s of [-1, 1]) add(new THREE.BoxGeometry(8.6, 6.4, 1.6), std({ color: '#050507', roughness: .06 }), s * 4.9, 1.6, R + 1.6); add(new THREE.BoxGeometry(20, 1.6, 1.6), blk, 0, 4.6, R + 1.4); }
  else if (a === 'visor') add(new THREE.CylinderGeometry(R + 1.6, R + 1.6, 6, 28, 1, true, -1.1, 2.2), Object.assign(std({ color: '#19e0ff', emissive: '#19e0ff', emissiveIntensity: .55, roughness: .1, transparent: true, opacity: .78 }), { side: THREE.DoubleSide }), 0, 1.8, 0);
  else if (a === 'band') { add(new THREE.TorusGeometry(R * .93, 1.9, 8, 40), red, 0, 6.5, -1, 1.25); for (const s of [0, 1]) add(new THREE.BoxGeometry(9, 2.6, .8), red, R + 3, 6 - s * 4, -5, 0, 0, -.4 - s * .5); }
  else if (a === 'horns') for (const s of [-1, 1]) add(new THREE.ConeGeometry(3.4, 10, 14), wht, s * 8, 12.5, 2, 0, 0, -s * .5);
  else if (a === 'tophat') { add(new THREE.CylinderGeometry(11, 11, 1.4, 26), blk, 0, 11.4, 1, .2); add(new THREE.CylinderGeometry(7.4, 6.8, 12, 26), blk, 0, 17.5, 0, .2); add(new THREE.CylinderGeometry(7.1, 7, 2.6, 26), red, 0, 13.4, .7, .2); }
  else if (a === 'halo') add(new THREE.TorusGeometry(8, 1.2, 8, 32), Object.assign(std({ color: '#fff2a8', emissive: '#ffe145', emissiveIntensity: 1 })), 0, 18, 0, 1.25);
  else if (a === 'cap') { const m = std({ color: '#ffffff' }), d = add(new THREE.SphereGeometry(R + .9, 26, 10, 0, 6.2832, 0, 1.05), red, 0, .6, -.6); d.castShadow = true; add(new THREE.CylinderGeometry(8.6, 8.6, 1.2, 22, 1, false, -1.571, 3.1416), red, 0, 7.6, R - 3, .35); add(new THREE.SphereGeometry(1.5, 8, 6), m, 0, R + 1.8, -.6); }
  else if (a === 'cone') { add(new THREE.ConeGeometry(6.4, 17, 20), std({ color: '#ff5fc4' }), 0, 19, 0, 0, 0, -.15); for (const y of [15, 19.5]) add(new THREE.TorusGeometry(y > 16 ? 3.6 : 5.4, .9, 6, 22), gold, (y - 12) * .1, y, 0, 1.571); add(new THREE.SphereGeometry(2.6, 12, 8), wht, 1.4, 28, 0); }
  else if (a === 'mohawk') for (let k = 0; k < 5; k++) add(new THREE.ConeGeometry(2.6, 10 - Math.abs(k - 1.5), 8), std({ color: k % 2 ? '#3dffa2' : '#19e0a0' }), 0, 15.6 - k * k * .55, 6 - k * 4.2, .5 - k * .32);
  else if (a === 'phones') { add(new THREE.TorusGeometry(R + 1.6, 1.4, 8, 30, 3.1416), blk, 0, 0, 0); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(5, 5, 4, 18), std({ color: '#19e0ff', emissive: '#19e0ff', emissiveIntensity: .25 }), s * (R + 1.4), 0, 0, 0, 0, 1.571); }
  else if (a === 'patch') { add(new THREE.CylinderGeometry(5, 5, 1.6, 20), blk, 4.8, 1.6, R + 1.2, 1.4); add(new THREE.TorusGeometry(R + .3, .7, 6, 36), blk, 0, 2.5, 0, .1, 0, -.45); }
  else if (a === 'antenna') for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.7, .7, 9, 6), blk, s * 5, 16, 0, 0, 0, -s * .3); add(new THREE.SphereGeometry(2.4, 12, 8), Object.assign(std({ color: '#c4ff2e', emissive: '#c4ff2e', emissiveIntensity: .8 })), s * 6.6, 21, 0); }
  else if (a === 'bow') { for (const s of [-1, 1]) add(new THREE.ConeGeometry(4.4, 8.5, 12), red, s * 4.6, 13.8, 3, 0, 0, s * 1.571); add(new THREE.SphereGeometry(2.65, 12, 8), red, 0, 13.8, 4); }
  else if (a === 'ears') for (const s of [-1, 1]) { add(new THREE.SphereGeometry(4.6, 16, 12), std({ color: col }), s * 9, 11, -1); add(new THREE.SphereGeometry(2.8, 12, 8), wht, s * 9.2, 11.4, 2.6); }
}
function marble(i, pers, acc) {
  const gr = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(R, 36, 24), new THREE.MeshPhysicalMaterial({ map: ballTex(COL[i]), roughness: .2, metalness: .05, clearcoat: 1, clearcoatRoughness: .06 }));
  ball.castShadow = true; gr.add(ball);
  const face = new THREE.Group(), white = std({ color: '#ffffff', roughness: .15 }), blk = std({ color: '#08080c', roughness: .1 }), eyes = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(sx * 4.7, 1.5, R * .85);
    const w = new THREE.Mesh(new THREE.SphereGeometry(4.6, 18, 14), white); w.scale.z = .75;
    const p = new THREE.Mesh(new THREE.SphereGeometry(2.3, 14, 10), blk); p.position.z = 3.2; p.scale.z = .6;
    const lid = new THREE.Mesh(new THREE.SphereGeometry(4.95, 18, 10, 0, 6.2832, 0, 1.15), std({ color: COL[i], roughness: .25 }));
    lid.scale.z = .8; lid.rotation.z = sx * (['chad', 'whale', 'bear', 'degen'].includes(pers) ? .5 : pers === 'pepe' || pers === 'rekt' ? -.45 : .1);
    let brow=capsule(6,.83,blk);brow.position.set(0,3.4,3.4);brow.rotation.z=sx>0?-1.12:1.12;e.add(w,p,brow);let glint=new THREE.Mesh(new THREE.SphereGeometry(.7,12,8),glow('#fff'));glint.position.set(-.7,.8,2.1);p.add(glint); face.add(e); eyes.push(p);
  }
  dress(face, acc, COL[i]); gr.add(face);
  const crown = new THREE.Group(), gold = std({ color: '#ffc21a', metalness: 1, roughness: .18, emissive: '#7a4a00', emissiveIntensity: .6, side: THREE.DoubleSide });
  crown.add(new THREE.Mesh(new THREE.CylinderGeometry(7.4, 6.8, 4, 20, 1, true), gold));
  for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(2, 6, 8), gold); sp.position.set(Math.cos(k * 1.047) * 7, 4.4, Math.sin(k * 1.047) * 7); crown.add(sp); }
  crown.position.set(0, R + ({ tophat: 13, cone: 17, halo: 7, antenna: 4 }[acc] || 1.5), 1); crown.rotation.x = .28;crown.rotation.z=-.22; crown.scale.setScalar(1.12); face.add(crown);
  const kn = knifeMesh(); kn.scale.setScalar(.8); gr.add(kn);
  return { gr, ball, face, eyes, crown, kn };
}
function chevrons(col, bg) { return tex(256, 128, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = col; c.lineWidth = 20; c.lineJoin = 'miter'; for (let i = -1; i < 5; i++) { c.beginPath(); c.moveTo(i * 64, 14); c.lineTo(i * 64 + 40, h / 2); c.lineTo(i * 64, h - 14); c.stroke(); } }, true); }


const _ax = new THREE.Vector3(), _dq = new THREE.Quaternion(), V = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), CC = new THREE.Color(), EU = new THREE.Euler();
const FX = { stab: 1, warp: 1, oops: 1 };

export async function createRace3D({ canvas, quality = 2, archive=false }) {
  if(threaded){
    const font=new FontFace('Hud','url('+new URL('fonts/Montserrat-ExtraBold.ttf',import.meta.url)+')');
    self.fonts.add(await font.load());
  }else await Promise.all([document.fonts.load('40px Hud'), document.fonts.load('40px Big')]);
  const g = canvas.getContext('2d'), small = surface(), sg = small.getContext('2d'), canBlur = 'filter' in sg;
  const Q = { lvl: quality, shadow: quality > 1 ? 1536 : 1024 };
  const ren = new THREE.WebGLRenderer({ ...(threaded?{canvas:surface()}:{}), antialias: !threaded||quality>1, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.toneMapping = THREE.NeutralToneMapping; ren.toneMappingExposure = 1.06;
  const shops=await initCity(archive);
  let envTex=null;
  if(!threaded){
    const {RoomEnvironment}=await import('./vendor/RoomEnvironment.js');
    const gen=new THREE.PMREMGenerator(ren);
    envTex=gen.fromScene(new RoomEnvironment(),.03).texture;gen.dispose();
  }
  const cam = new THREE.PerspectiveCamera(34, 1, 10, 2500);
  let S = null, W = 0, H = 0, lost = false, old = null; ren.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  function buildScene(tr, pal, LEN, world) {
    const sc = new THREE.Scene(); sc.background = new THREE.Color('#597197'); sc.fog = new THREE.Fog('#597197', 490, 1270); sc.environment = envTex; sc.environmentIntensity = .48;
    const key = new THREE.DirectionalLight('#fff4e6', 1.45); key.castShadow = true; key.shadow.mapSize.set(Q.shadow, Q.shadow); key.shadow.bias = -.0006; key.shadow.normalBias = 1;
    Object.assign(key.shadow.camera, { left: -150, right: 150, top: 260, bottom: -260, near: 50, far: 900 }); sc.add(key, key.target);
    const rim = new THREE.DirectionalLight('#8dcfff', 2.2); sc.add(rim, rim.target);
    const renderCity=city(sc,LEN,shops,tex,glow,std,h01,world);
    if(world){rim.color.set(world.rim);key.intensity=[1,2,6].includes(world.i)?1.9:1.55;}

    const o = { renderCity,sc, key, rim, sl: [], pegs: [], ports: [], belts: [], knives: [], pal };
    const beam = std({ color: '#ff7224', roughness: .25, metalness: .2, emissive: '#ff4300', emissiveIntensity: .07 });
    tr.segs.forEach((s) => { const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = Math.hypot(dx, dy), m = capsule(L, 4.4, beam); m.rotation.z = Math.PI / 2; const p = new THREE.Group(); p.add(m); p.rotation.y = -Math.atan2(dy, dx); p.position.set(X((s.x1 + s.x2) / 2), 7, (s.y1 + s.y2) / 2); sc.add(p); });
    tr.sl.forEach((q) => { const m = capsule(q.len * 2 - 8, q.th + 1.5, std({ color: '#ff2e4d', emissive: '#ff1030', emissiveIntensity: .3, roughness: .3 })); m.rotation.z = Math.PI / 2; m.position.set(0, 7, q.y); sc.add(m); o.sl.push({ m, q }); });
    tr.pegs.forEach((p) => {
      const gp = new THREE.Group(); gp.position.set(X(p.x), 0, p.y); let gm = null;
      if (p.b) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.1, 12, 28), std({ color: '#15151d', roughness: .25, metalness: .6 })); b.position.y = 6; b.castShadow = true;
        gm = std({ color: pal.b, emissive: pal.b, emissiveIntensity: .45 }); const t = new THREE.Mesh(new THREE.TorusGeometry(p.r - 1, 2.2, 10, 32), gm); t.rotation.x = Math.PI / 2; t.position.y = 12.5; const lid=new THREE.Mesh(new THREE.SphereGeometry(p.r*.94,24,12),std({color:pal.b,metalness:.22,roughness:.27}));
        lid.scale.y=.48;lid.position.y=12;gp.add(b,t,lid);
      } else { const b = new THREE.Mesh(new THREE.CylinderGeometry(p.r * .85, p.r, 15, 20), std({ color: '#f1f4fb', metalness: .15, roughness: .22 })); b.position.y = 7.5; b.castShadow = true; const t = new THREE.Mesh(new THREE.SphereGeometry(p.r * .85, 18, 10, 0, 6.2832, 0, 1.571), b.material); t.position.y = 15; gp.add(b, t); }
      sc.add(gp); o.pegs.push({ gp, gm, p });
    });
    tr.zones.forEach((z) => {
      if (z.k === 'belt') { const t = chevrons('#7fe0ff', '#0b3a55'); t.repeat.set(3, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(WW, z.h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .35, roughness: .5 })); m.rotation.x = -Math.PI / 2; if (z.dir < 0) m.rotation.z = Math.PI; m.position.set(0, .5, z.y); m.receiveShadow = true; sc.add(m); o.belts.push(t); }
      else { const t = tex(512, 96, (c, w, h) => { c.fillStyle = '#120c08'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.strokeStyle = i % 2 ? 'rgba(255,190,110,.16)' : 'rgba(255,190,110,.07)'; c.lineWidth = 2 + h01(i, 9) * 5; c.beginPath(); const y = h01(i, 8) * h; for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * .03 + i) * 7); c.stroke(); } c.fillStyle = 'rgba(255,190,110,.6)'; c.fillRect(0, 0, w, 4); c.fillRect(0, h - 4, w, 4); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(WW, z.h), std({ map: t, roughness: .08, metalness: .2 })); m.rotation.x = -Math.PI / 2; m.position.set(0, .5, z.y); m.receiveShadow = true; sc.add(m); }
    });
    const pt = chevrons('#d9ffe9', '#10a35d');
    tr.pads.forEach((p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, 1.6, 17), new THREE.MeshStandardMaterial({ map: pt, emissiveMap: pt, emissive: '#fff', emissiveIntensity: .5 })); m.position.set(X(p.x), .9, p.y); m.receiveShadow = true; sc.add(m); });
    o.pt = pt;
    tr.ports.forEach((p) => {
      const w = p.k === 'warp', c = w ? '#2bff9a' : '#ff2e4d', gp = new THREE.Group(); gp.position.set(X(p.x), 1, p.y);
      const d = new THREE.Mesh(new THREE.CircleGeometry(p.r, 36), glow('#020204')); d.rotation.x = -Math.PI / 2; gp.add(d); const rs = [];
      for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(p.r * (1.05 - i * .3), 1.7 - i * .35, 8, 40, 5), glow(c)); t.rotation.x = Math.PI / 2; t.position.y = 3 - i * 1.4; gp.add(t); rs.push(t); }
      sc.add(gp); o.ports.push({ gp, rs, w, p });
    });
    tr.knives.forEach((k) => { const m = knifeMesh(); m.position.set(X(k.x), 16, k.y); sc.add(m); const d = new THREE.Mesh(new THREE.RingGeometry(12, 15, 32), glow('#ff2e4d')); d.rotation.x = -Math.PI / 2; d.position.set(X(k.x), .8, k.y); sc.add(d); o.knives.push({ m, d }); });
    const ck = tex(512, 64, (c, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#08080c'; c.fillRect(i * w / 16, j * h / 2, w / 16, h / 2); } });
    const fin = new THREE.Mesh(new THREE.PlaneGeometry(WW, 25), new THREE.MeshStandardMaterial({ map: ck, roughness: .3, emissive: '#fff', emissiveMap: ck, emissiveIntensity: .25 })); fin.rotation.x = -Math.PI / 2; fin.position.set(0, .6, LEN); fin.receiveShadow = true; sc.add(fin);
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(5, 60, 5), glow(pal.b)); p.position.set(sx * 103, 30, LEN); sc.add(p); }
    // искры: общий пул
    o.ring = new THREE.Mesh(new THREE.RingGeometry(R + 4, R + 8.5, 40), glow('#ffffff')); o.ring.rotation.x = -Math.PI / 2; o.ring.visible = false; sc.add(o.ring);
    o.spk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 420); o.spk.frustumCulled = false; sc.add(o.spk);
    return o;
  }

  function fresh() { S.sim = C.newSim(S.simSeed, S.deg); S.q = S.sim.ms.map((m, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(i * .7, 0, i * 1.3))); }
  function goTo(rt) {
    if (S.sim.t > rt + DT + 1e-6) fresh(); C.setLen(S.LEN);
    while (S.sim.t <= rt - DT + 1e-9) { C.advance(S.sim, S.sim.t + DT * .5); S.sim.ms.forEach((m, i) => { const v = Math.hypot(m.vx, m.vy); if (v < 1) return; _ax.set(m.vy / v, 0, -m.vx / v); _dq.setFromAxisAngle(_ax, v * DT / R); S.q[i].premultiply(_dq); }); }
    return Math.max(0, rt) - S.sim.t;
  }
  function dispose(o) { o.sc.traverse((m) => { if (m.geometry) m.geometry.dispose(); const mt = m.material; if (mt) (Array.isArray(mt) ? mt : [mt]).forEach((x) => { for (const k of ['map', 'emissiveMap']) if (x[k] && x[k]!==shops) x[k].dispose(); x.dispose(); }); m.customDepthMaterial?.dispose(); if (m.dispose) m.dispose(); }); o.key.shadow.dispose();o.renderCity.dispose(); }

  /* cfg: {names, pers, deg, simSeed, seed, len, pal?, speech?} */
  function load(cfg) {
    const LEN = cfg.len; C.setLen(LEN); const a = cfg.provisional?{win:0,tf:26,gap:1}:C.analyze(cfg.simSeed, cfg.deg), full = C.newSim(cfg.simSeed, cfg.deg); if(!cfg.provisional)C.advance(full, a.tf + 2.4);
    if(old){dispose(old);old=null} if (S) old = S.o;
    S = { ...cfg, LEN, win: a.win, tf: a.tf, gap: a.gap, ev: full.ev, ev3: full.ev3, ev2: full.ev2, full, pal: PAL.find((p) => p.id === cfg.pal) || palOf(cfg.seed) };
    S.falls=full.ev3.filter(e=>e.k==='pit'&&e.t<a.tf);
    S.runner=full.ms.filter(m=>m.fin!==null&&m.id!==a.win).sort((a,b)=>a.fin-b.fin)[0];
    S.stabs = full.ev3.filter((e) => e.k === 'stab' && e.t < a.tf + 1); S.fxEv = full.ev3.filter((e) => FX[e.k]);
    const sp = cfg.speech || [], keep = []; let last = -9; for (const x of sp) { const pri = S.stabs.some((s) => Math.abs(s.t - x.t) < .2); if (x.text.length < 22 && x.t - last > (pri ? .5 : 1.7) && x.t < a.tf - .9) { keep.push(x); last = x.t; } } S.speech = keep;
    S.location=archive?'Tokyo Night':C.locations.includes(cfg.location)?cfg.location:C.locationOf(cfg.seed);
    const world=theme(S.location);
    S.o = buildScene(full.tr, S.pal, LEN,world); const ac = accFor(cfg.names); S.mb = cfg.names.map((n, i) => { const m = marble(i, cfg.pers[i], ac[i]);let sh=new THREE.Mesh(new THREE.PlaneGeometry(42,42),new THREE.MeshBasicMaterial({map:tex(128,128,c=>{let f=c.createRadialGradient(64,64,0,64,64,64);f.addColorStop(0,'#000');f.addColorStop(.46,'#000a');f.addColorStop(1,'#0000');c.fillStyle=f;c.fillRect(0,0,128,128)}),transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=-12.3;m.gr.add(sh); S.o.sc.add(m.gr); return m; }); S.cy = null; fresh();
    return S;
  }
  const proj = (x, y, z) => { V.set(x+bend(z), y, z).project(cam); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H]; };
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  function txt(s, x, y, size, fill, o = {}) { g.font = size + 'px ' + (o.f || 'Hud'); g.textAlign = o.al || 'center'; g.textBaseline = 'middle'; if (o.st !== 0) { g.lineJoin = 'round'; g.lineWidth = o.st || size * .2; g.strokeStyle = '#07040d'; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); }
  function pop(x, y, k, fn) { g.save(); g.translate(x, y); g.scale(k, k); fn(); g.restore(); }

  /* st: {rt время гонки, t часы картинки, dt, phase: lobby|count|run|end|tease, count, pick, title, title2, hud: clip|live|bare, slow, brand} */
  function draw(st) {
    if (!S || lost) return false; const pw = canvas.width, ph = canvas.height; if (!pw || !ph) return true;
    const cs = ren.getSize(V).x; if (cs !== pw || ren.domElement.height !== ph) { ren.setSize(pw, ph, false); small.width = Math.max(8, Math.round(pw / 6)); small.height = Math.max(8, Math.round(ph / 6)); }
    const u = pw / 1080; W = 1080; H = ph / u; const asp = pw / ph; cam.aspect = asp; cam.fov = 2 * Math.atan(Math.tan(17 * Math.PI / 180) * .5625 / asp) * 180 / Math.PI; cam.updateProjectionMatrix();
    const rt = st.rt, t = st.t, rem = goTo(Math.max(0, rt)), sim = S.sim, O = S.o, pal = S.pal, tease = st.phase === 'tease', short = H < 1250, done = rt >= S.tf, lobby = rt <= 0;
    const pos = sim.ms.map((m) => m.dead ? null : [X(m.x + m.vx * rem), m.y + m.vy * rem]);
    const alive = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => pos[i]).sort((a, b) => sim.ms[b].y - sim.ms[a].y), lead = alive[0];

    if(rt<.48)for(let i=0;i<8;i++){
      const spread=1-sm(rt/.48);
      pos[i][0]*=1-.1*spread;
      pos[i][1]+=spread*((i<4?30:99)-pos[i][1]);
    }
    const ly=pos[lead][1], end=sm((rt-S.tf+1.15)/.9);
    let focus=0,tx=0,tz=0;
    for(const e of S.stabs){let q=tease?(e===st.hero?1:0):sm((rt-e.t+.6)/.45)*(1-sm((rt-e.t-.24)/.6));if(q>focus){focus=q;let m=sim.ms[e.id],v=sim.ms[e.v];tx=X((m.x+v.x)/2);tz=(m.y+v.y)/2;}}
    // Keep the leaders in frame for eliminations far behind the pack.
    focus*=.68*(1-sm((Math.abs(tz-ly)-65)/160));
    for(const e of S.falls){
      const f=.48*sm((rt-e.t+.52)/.48)*(1-sm((rt-e.t-.23)/.55))*(1-sm((ly-e.y-55)/120));
      if(f>focus){focus=f;tx=X(e.x);tz=e.y}
    }
    const dt=cl(st.dt||1/30,.001,.1);
    let targetY=ly-44+focus*(tz+4-ly+44);
    if(tease||S.cy===null||Math.abs(S.cy-targetY)>220)S.cy=targetY;
    S.cy+=cl((targetY-S.cy)*(1-Math.exp(-9*dt)),-115*dt,370*dt);
    S.aim=(S.aim??0)+(tx*focus*.9-(S.aim??0))*(1-Math.exp(-8*dt));
    let cy=S.cy+end*(Math.min(S.LEN+40,ly-8)-S.cy),cx=S.aim*(1-end)+end*X(sim.ms[S.win].x)*.74;
    const low=.5+.5*Math.cos(t*1.14),d=1.19-.5*focus-.58*end+(archive?0:.18*(1-end)*(1-focus));
    const shift=cl(pos[lead][0]*.37,-29,29);
    S.pan=(S.pan||0)+(shift-(S.pan||0))*(1-Math.exp(-4.5*dt));
    cx+=S.pan*(1-focus)*(1-end);
    if(tease)cx*=.4;
    if(done)cx+=sm((rt-S.tf)/.45)*(pos[S.win][0]-cx);
    cy+=20*(1-focus)*(1-end);
    const height=(213-80*low-36*end)*d,back=(210+66*low)*d;
    const grid=1-sm(rt/.94);cx*=1-grid;cy+=(91-cy)*grid;
    cam.fov=2*Math.atan(Math.tan(26*Math.PI/180)*.5625/asp)*180/Math.PI;cam.updateProjectionMatrix();cam.position.set(cx+Math.sin(t*.8)*16,height,cy+back);cam.lookAt(cx,10,cy-44*d);
    if(short){cam.position.y*=.82;cam.position.z+=50}
    if(grid>0||short){
      cam.position.lerp(new THREE.Vector3(0,310,244),grid);
      const target=short?cy+18:cy-44*d;
      cam.lookAt(cx,10,target+(65-target)*grid);
    }
    O.key.target.position.set(0,0,cy);O.key.position.set(-180,360,cy+120);O.rim.target.position.set(0,0,cy);O.rim.position.set(90,110,cy-260);

    // трасса
    const st2 = Math.max(0, rt); O.sl.forEach(({ m, q }) => { m.position.x = X(C.slx(q, st2)); }); O.belts.forEach((b) => { b.offset.x = -t * 1.4; }); O.pt.offset.x = -t * 2;
    O.ports.forEach(({gp,rs,w},k)=>{
      const p=sim.tr.ports[k];
      const size=p.closed?1-sm((rt-p.hit-.19)/.17):sim.pits&&sim.kills>=5?0:1;
      gp.visible=size>0;gp.scale.setScalar(size);
      rs.forEach((r,i)=>{r.rotation.z=t*(w?4:-4)*(1+i*.4)});
    });
    O.pegs.forEach(({ gp, gm, p }) => { if (!gm || Math.abs(p.y - cy) > 400) return; let h = 0; for (let j = S.ev.length - 1; j >= 0; j--) { const e = S.ev[j], a = rt - e.t; if (a < 0) continue; if (a > .25) break; if (Math.abs(e.y - p.y) < R + p.r + 3 && Math.abs(e.x - p.x) < R + p.r + 3) h = Math.max(h, 1 - a / .25); } gm.emissiveIntensity = .45 + h * 4; gp.scale.setScalar(1 + h * .16); });
    O.knives.forEach(({ m, d }, i) => { m.visible = d.visible = !sim.kt[i]; m.rotation.set(-1.1, 0, t * 3); m.position.y = 17 + Math.sin(t * 5) * 3; d.scale.setScalar(1 + .15 * Math.sin(t * 9)); });
    // шарики
    S.mb.forEach((b, i) => {
      const m = sim.ms[i]; let x, y, z; b.gr.visible = true; b.gr.scale.setScalar(1); b.ball.quaternion.copy(S.q[i]);
      if(m.pit){
        const age=rt-m.deadT;
        if(age>=.31){b.gr.visible=false;return}
        const pull=1-(1-cl(age/.24,0,1))**2, sink=sm(age/.31);
        x=X(m.x+(m.pit.x-m.x)*pull);z=m.y+(m.pit.y-m.y)*pull;
        y=R-(R+3)*sink;
        b.gr.scale.setScalar(1-sink);b.gr.rotation.set(0,0,age*3);
        b.face.quaternion.copy(cam.quaternion);
      }else if (m.dead) { const a = rt - m.deadT; if (a > 1.1) { b.gr.visible = false; return; } x = X(m.x) + m.vx * a * .55; z = m.y + 30 * a; y = R + 330 * a - 330 * a * a; b.gr.rotation.set(a * 9, a * 5, a * 7); b.face.quaternion.identity(); }
      else {
        [x, z] = pos[i]; y = R; b.gr.rotation.set(0, 0, 0); if (lobby) y += Math.max(0, Math.sin(t * 5 + i * 1.7)) * (i === st.pick ? 9 : 3.5);
        for (let j = S.fxEv.length - 1; j >= 0; j--) { const e = S.fxEv[j]; if (e.id !== i || e.k === 'stab') continue; const a = rt - e.t; if(a<0&&a>-.12)b.gr.scale.setScalar(sm(-a/.12));
        if (a >= 0 && a < .35) { b.gr.scale.setScalar(sm(a / .23)); y += Math.sin(a / .35 * 3.14) * 26; } }
        if (done && i === S.win) y += Math.abs(Math.sin((rt - S.tf) * 6)) * 14; b.face.quaternion.copy(cam.quaternion); b.face.rotateZ(-.18*m.vx/190); b.face.rotateY(-.1*m.vx/190);
      }
      b.gr.position.set(x, y, z);
      let lx = m.vx / 190, ly = -m.vy / 190; if (lobby) { lx = Math.sin(t * 1.3 + i * 2) * .9; ly = Math.cos(t * .9 + i) * .5; }
      const near = lobby ? undefined : alive.find((j) => j !== i && sim.ms[j].knife > rt && Math.hypot(sim.ms[j].x - m.x, sim.ms[j].y - m.y) < 80), scared = near !== undefined && !m.dead; if (scared) { lx = (sim.ms[near].x - m.x) / 50; ly = -(sim.ms[near].y - m.y) / 50; }
      b.eyes.forEach((e) => { e.position.x = cl(lx, -1, 1) * 1.9; e.position.y = cl(ly, -1, 1) * 1.9; e.scale.set(1, 1, .6).multiplyScalar(scared ? .62 : 1); });
      b.crown.visible = !lobby && !tease && !m.dead && i===(done?S.win:lead);
      b.kn.visible = !m.dead && m.knife > rt && rt > 0; if (b.kn.visible) { let tg = 0, nd = 1e9; alive.forEach((j) => { if (j === i) return; const d = Math.hypot(sim.ms[j].x - m.x, sim.ms[j].y - m.y); if (d < nd) { nd = d; tg = Math.atan2(sim.ms[j].y - m.y, sim.ms[j].x - m.x); } }); b.kn.position.set(Math.cos(tg) * (R + 6), 5, Math.sin(tg) * (R + 6)); b.kn.rotation.set(-Math.PI / 2, 0, -tg); b.kn.scale.setScalar(.85 + .12 * Math.sin(t * 22)); }
    });
    // кольцо под шариком игрока
    const mine = st.pick >= 0 && pos[st.pick]; O.ring.visible = !!mine; if (mine) { O.ring.position.set(pos[st.pick][0], 1, pos[st.pick][1]); O.ring.scale.setScalar(1 + .08 * Math.sin(t * 7)); }
    // искры
    let n = 0; const MAX = Q.lvl ? 420 : 160, spark = (e, cnt, col, spd, life, size) => { const a = rt - e.t; if (a < 0 || a > life) return; if (!Q.lvl) cnt >>= 1; for (let j = 0; j < cnt && n < MAX; j++) { const an = h01(j, e.t * 997) * 6.283, v = spd * (.35 + h01(j, e.t * 777)), up = spd * (.3 + h01(j, 5 + e.t * 91)); P3.set(X(e.x) + Math.cos(an) * v * a, Math.max(1, R + up * a - 420 * a * a), e.y + Math.sin(an) * v * a); S3.setScalar(size * (1 - a / life) * (.5 + h01(j, 9))); Q0.setFromEuler(EU.set(a * 9 + j, a * 7, j)); M4.compose(P3, Q0, S3); O.spk.setMatrixAt(n, M4); O.spk.setColorAt(n, CC.set(Array.isArray(col) ? col[j % col.length] : col)); n++; } };
    for (let j = S.ev.length - 1; j >= 0; j--) { const e = S.ev[j], a = rt - e.t; if (a < 0) continue; if (a > 1) break; if (e.mag >= 419) spark(e, 70, ['#ff2e4d', '#ffffff', '#ff8a9c', '#ffd23f'], 185, .7, 2.6); else if (e.mag > 95) spark(e, 7, ['#ffffff', pal.b], 95, .3, 2.6); }
    if (done) spark({ t: S.tf, x: sim.ms[S.win].x, y: sim.ms[S.win].y }, 115, COL, 205, 1.4, 2.2);
    O.spk.count = n; O.spk.instanceMatrix.needsUpdate = true; if (O.spk.instanceColor) O.spk.instanceColor.needsUpdate = true;
    cam.updateMatrixWorld(); const clip=st.hud==='clip', elapsed=clip?t:rt, total=clip?st.finish:S.tf;
    const windowAt=(start,len)=>sm((elapsed-start)/.24)*sm((start+len-elapsed)/.28);
    const marks=[windowAt(clip?3.2:1.7,1.9)];
    O.renderCity(ren,cam,cy,marks,Q.lvl,t);ren.render(O.sc, cam); if (old) { dispose(old); old = null; }

    // композит
    g.setTransform(u, 0, 0, u, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(ren.domElement, 0, 0, W, H);
    if (canBlur && Q.lvl > 1) { sg.filter = 'blur(5px) brightness(.72) contrast(1.9) saturate(1.5)'; sg.drawImage(ren.domElement, 0, 0, small.width, small.height); sg.filter = 'none'; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .16; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    { const v = g.createLinearGradient(0, 0, 0, H), q = short ? .35 : .72; v.addColorStop(0, `rgba(4,2,10,${q})`); v.addColorStop(.2, 'rgba(4,2,10,0)'); v.addColorStop(.8, 'rgba(4,2,10,0)'); v.addColorStop(1, `rgba(4,2,10,${short ? .3 : .6})`); g.fillStyle = v; g.fillRect(0, 0, W, H); }

    const cap=(s,x,y,sz,col='#ffffff')=>{g.font=sz+'px Hud';let w=g.measureText(s).width+44;x=cl(x,w/2+18,1062-w/2);g.fillStyle='rgba(6,10,21,.88)';g.strokeStyle=col;g.lineWidth=2;rr(x-w/2,y-sz*.78,w,sz*1.56,sz*.48);g.fill();g.stroke();txt(s,x,y,sz,'white',{st:0})};
    let placed=[];const faces=alive.map(i=>{let b=S.mb[i].gr.position;return proj(b.x,b.y,b.z)});
    for(const i of alive.filter(i=>i!==st.pick).slice(0,done?0:lobby?8:focus>.55?1:2).concat(st.pick>=0&&alive.includes(st.pick)&&!done?[st.pick]:[])){
      const b=S.mb[i].gr.position;let [x,y]=proj(b.x,0,b.z+R+4);y+=36;
      if(tease||(!lobby&&faces.some(([u,v])=>Math.abs(x-u)<152&&Math.abs(y-v)<105))||x<65||x>1015||y>H-80||y<(short?65:240)||placed.some(p=>Math.abs(p[0]-x)<(lobby?180:230)&&Math.abs(p[1]-y)<63))continue;
      placed.push([x,y]);cap(S.names[i].toUpperCase(),x,y,lobby?29:36,COL[i]);
    }
    if(done){
      // Keep the sponsor locked to the winner shot, clear of the track.
      const age=clip?t-total:rt-S.tf;
      g.save();
      g.globalAlpha=sm(age/.18);
      g.translate(W/2,H*(short?.16:.185));
      const scale=(short?.82:1)*(.96+.04*sm(age/.25));g.scale(scale,scale);
      const bg=g.createLinearGradient(0,-82,0,82);
      bg.addColorStop(0,'#1c2945');bg.addColorStop(1,'#060b18');
      g.fillStyle=bg;g.strokeStyle='#b8d7ff';g.lineWidth=2;
      g.shadowColor='#080c22';g.shadowBlur=22;
      rr(-353,-82,706,164,26);g.fill();g.stroke();g.shadowBlur=0;
      g.fillStyle='#ccff32';for(const side of [-1,1])g.fillRect(side*179-39,-47,78,4);
      txt('RACE SPONSOR',0,-44,25,'#ccff32',{st:0});
      txt('coinplay.com',0,19,83,'#ffffff',{st:0});
      g.restore();
      cap(S.names[S.win].toUpperCase(),540,H*.78,short?51:66,COL[S.win]);
    }else if(rt>=(clip?-1.5:-3)&&rt<.42){
      const green=rt>=0, lit=Math.floor(rt*(clip?2:1))+4;
      g.save();
      g.globalAlpha=1-sm((rt-.22)/.2);
      g.translate(W/2,H*.205);
      if(short)g.scale(.72,.72);
      g.fillStyle='#080e19';g.strokeStyle='#657280';g.lineWidth=3;
      rr(-161,-56,322,112,56);g.fill();g.stroke();
      for(let j=0;j<3;j++){
        const x=(j-1)*98, color=green?'#38ff94':j<lit?'#ff303d':'#252a36';
        g.shadowBlur=green||j<lit?28:0;g.shadowColor=color;g.fillStyle=color;
        g.beginPath();g.arc(x,0,35,0,Math.PI*2);g.fill();
        g.shadowBlur=0;g.fillStyle='rgba(255,255,255,.24)';
        g.beginPath();g.ellipse(x,-16,19,7,0,0,Math.PI*2);g.fill();
      }
      g.restore();
    }
    g.save();g.globalCompositeOperation='screen';
    for(let i of alive){const m=sim.ms[i],v=Math.min(1,Math.hypot(m.vx,m.vy)/160);if(v<.2||done)continue;
      for(let j=0;j<(Q.lvl===2?68:Q.lvl===1?22:0);j++){let l=(h01(i,j)+rt*4.2)%1,r=(h01(j,i+80)-.5)*2;
      let [x,y]=proj(X(m.x)-m.vx*l*.22+r*(6+l*18),1+36*l*(1-l)*h01(j,64),m.y-m.vy*l*.22);
      g.fillStyle='rgba(200,225,255,'+(.66*v*(1-l))+')';g.fillRect(x,y,1+h01(j,62)*3,1+h01(j,66)*4)}
    }g.restore();
    if(st.flash>0){g.fillStyle='rgba(255,255,255,'+st.flash+')';g.fillRect(0,0,W,H)}
    return true;
  }

  /* номер шарика под точкой (доли холста 0..1) */
  function pickAt(fx, fy) { if (!S) return -1; let b = -1, bd = 95; S.mb.forEach((m, i) => { if (!m.gr.visible) return; const [px, py] = proj(m.gr.position.x, R, m.gr.position.z), d = Math.hypot(px - fx * W, py - fy * H); if (d < bd) { bd = d; b = i; } }); return b; }
  function lower() { if (Q.lvl === 0) return false; Q.lvl--; if (Q.lvl === 0) { ren.shadowMap.type = THREE.BasicShadowMap; Q.shadow = 512; if (S) { S.o.key.shadow.mapSize.set(512, 512); if (S.o.key.shadow.map) { S.o.key.shadow.map.dispose(); S.o.key.shadow.map = null; } } } return true; }
  return { load, draw, targets:()=>S.mb.map(m=>{const p=m.gr.position;return proj(p.x,R,p.z)}), pick: pickAt, lower, get scene() { return S; }, get level() { return Q.lvl; }, get lost() { return lost; }, info: () => ren.info.render };
}
