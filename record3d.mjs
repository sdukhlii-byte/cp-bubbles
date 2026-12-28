import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {playlist,mix} from './soundtrack.mjs';
import './racecore.js';
const C=globalThis.CPRace,root=fileURLToPath(new URL('.',import.meta.url));
const args={};
for(let i=2;i<process.argv.length;i++){
 const key=process.argv[i].replace(/^--/,'');
 args[key]=process.argv[i+1]&&!process.argv[i+1].startsWith('--')?process.argv[++i]:true;
}
const out=path.resolve(args.out||'out3d'),fps=Number(args.fps||30);
if(!(fps>=12&&fps<=60))throw Error('Use 12 to 60 fps');
fs.mkdirSync(out,{recursive:true});
const watch=args.watch===true,mode=String(args.music||'rotate');
const from=args.from||(watch?(process.env.RACE_URL||'https://cp-bubbles-production.up.railway.app'):null);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function replay(r){
 const seed=r.n??r.seed,expected=r.win??r.winner;
 if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(r.simSeed)||!(Number.isInteger(r.len)&&r.len>=500&&r.len<=12000)||!Array.isArray(r.names)||r.names.length!==8||r.names.some(n=>typeof n!=='string'||n.length>48))throw Error('Invalid race record');
 C.setLen(r.len);
 const a=C.analyze(r.simSeed,r.names.map(n=>C.persOf(n)==='degen'));
 if(expected&&expected!==r.names[a.win]||r.tf!=null&&Math.abs(a.tf-r.tf)>.011)throw Error('Replay mismatch '+seed);
 return {seed,location:r.location||r.scene||'Tokyo Night',names:r.names,len:r.len,simSeed:r.simSeed,id:'live'+seed,expected:r.names[a.win],score:a.kc*3+a.lc+(a.gap<.16?4:0)};
}
async function jobs(){
 if(from){
 const response=await fetch(new URL('/race/last.json',from),{signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('History HTTP '+response.status);
 let list=(await response.json()).slice(0,60).map(replay);
 if(watch)list=list.filter(j=>!fs.existsSync(path.join(out,'race_'+j.id+'.json')));
 if(args.best||watch)list.sort((a,b)=>b.score-a.score);
 return list.slice(0,Number(args.best||args.last||1));
 }
 if(args.seeds)return String(args.seeds).split(',').flatMap(range=>{
 if(!/^\d+(-\d+)?$/.test(range))throw Error('Bad seed range');
 const [a,b=a]=range.split('-').map(Number);
 return Array.from({length:b-a+1},(_,i)=>({id:'s'+(a+i),seed:a+i,names:args.names?String(args.names).split(','):null}));
 });
 return [replay(JSON.parse(fs.readFileSync(args.replay||path.join(root,'replay148313.json'),'utf8')))];
}
const types={'.html':'text/html','.js':'text/javascript','.png':'image/png','.ttf':'font/ttf'};
const allowed=new Set(['tokyo.html','racecore.js','tokyo3d.js','city.js','worlds.js','worlds.png','tokyo.png','vendor/three.module.min.js','vendor/RoomEnvironment.js','fonts/Anton-Regular.ttf','fonts/Montserrat-ExtraBold.ttf']);
async function record(job,browser,url){
 const page=await browser.newPage(),base=path.join(out,'race_'+job.id);
 const work=fs.mkdtempSync(path.join(out,'.work-'));
 let encoder;
 try{
 page.on('pageerror',err=>console.error(err.message));
 await page.goto(url+(job.location==='Tokyo Night'?'?archive=1':''));await page.waitForFunction(()=>window.__ready);
 const info=await page.evaluate(o=>window.setup(o),{...job,pal:'ember',max:Number(args.max)||undefined});
 if(job.expected&&job.expected!==info.winner)throw Error('WebGL replay winner mismatch');
 const {events,...summary}=info;
 console.log(job.id,JSON.stringify(summary));
 const shot=async t=>Buffer.from(await page.evaluate(t=>{window.renderFrame(t);return document.querySelector('#out').toDataURL('image/jpeg',.94).split(',')[1]},t),'base64');
 if(args.stills){
 for(const pos of String(args.stills).split(',').map(Number)){
 if(!Number.isFinite(pos))throw Error('Invalid timestamp');
 fs.writeFileSync(base+'_'+pos+'.jpg',await shot(pos<0?info.duration+pos:pos));
 }
 return;
 }
 const tracks=playlist(mode,job.seed),video=path.join(work,'video.mp4');
 if(!tracks.length)throw Error('Нет музыки в tracks');
 const N=Math.round(info.duration*fps);
 encoder=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',String(fps),'-i','-','-c:v','libx264','-threads','3','-preset','fast','-crf','19','-maxrate','18M','-bufsize','32M','-pix_fmt','yuv420p',video],{stdio:['pipe','inherit','inherit']});
 const closed=once(encoder,'close');closed.catch(()=>{});
 let error;encoder.stdin.on('error',e=>error=e);
 for(let i=0;i<N;i++){
 const frame=await shot(i/fps);
 if(error||encoder.stdin.destroyed)throw error||Error('Encoder stopped');
 if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
 if(args.preview&&[0,31,49,86,127,470,677].includes(i))fs.writeFileSync(path.join(out,'frame'+i+'.jpg'),frame);if(i%25===0||i===N-1)console.log(i+'/'+N);
 }
 encoder.stdin.end();if((await closed)[0]!==0)throw Error('ffmpeg failed');
 const tmp=path.join(work,'race');
 const music=mix(info,video,tmp,tracks,work);
 for(const suffix of music.map(t=>t.id))fs.renameSync(tmp+'_'+suffix+'.mp4',base+'_'+suffix+'.mp4');
 fs.writeFileSync(tmp+'.json',JSON.stringify({...info,scene:info.location,music,fps,frames:N},null,2));
 fs.renameSync(tmp+'.json',base+'.json');
 console.log('Saved',base);
 }finally{
 if(encoder&&encoder.exitCode===null)encoder.kill();
 await page.close().catch(()=>{});
 fs.rmSync(work,{recursive:true,force:true});
 }
}
async function batch(list){
 if(!list.length){console.log('No finished races yet');return}
 const srv=http.createServer((q,r)=>{
 const name=q.url.slice(1).split('?')[0];
 if(!allowed.has(name)){r.writeHead(404);return r.end()}
 r.setHeader('content-type',types[path.extname(name)]);fs.createReadStream(path.join(root,name)).pipe(r)
 }).listen(0,'127.0.0.1');
 await once(srv,'listening');let browser;
 try{
 const mac=process.platform==='darwin';
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,channel:!process.env.CHROME_PATH&&mac?'chrome':undefined,args:['--enable-gpu','--use-angle='+(process.env.ANGLE||(mac?'metal':'swiftshader')),'--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 for(const job of list)await record(job,browser,'http://127.0.0.1:'+srv.address().port+'/tokyo.html');
 }finally{await browser?.close();srv.close()}
}
do{
 try{await batch(await jobs())}catch(e){if(!watch)throw e;console.error(e.message)}
 if(watch)await pause(Math.max(10,Number(args.interval)||300)*1000);
}while(watch);
