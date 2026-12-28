import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {playlist} from './soundtrack.mjs';
import './racecore.js';
const C=globalThis.CPRace, root=fileURLToPath(new URL('.',import.meta.url));
process.chdir(root);
const port=Number(process.env.STUDIO_PORT||18764),host='127.0.0.1:'+port;
const sources={local:'http://127.0.0.1:18763',live:process.env.RACE_URL||'https://cp-bubbles-production.up.railway.app'};
let source='live', from=sources[source];
let out=source==='live'?'out3d/live':'out3d';const ids=['A','B','C'];
fs.mkdirSync(out,{recursive:true});
let races=[],active=null,lastError='',automatic=false,music='rotate',every=21600,next=0,refreshing=false,cursor=0;
const tracks=playlist('all',0).map(t=>t.id);
function history(){
 return fs.readdirSync(out).filter(f=>/^race_live\d+\.json$/.test(f)).map(f=>{
 const stem=f.slice(0,-5),m=JSON.parse(fs.readFileSync(path.join(out,f)));
 return {n:m.seed,location:m.location||m.scene||'Tokyo Night',win:m.winner,duration:m.duration,files:ids.filter(id=>fs.existsSync(path.join(out,stem+'_'+id+'.mp4'))),time:fs.statSync(path.join(out,f)).mtimeMs}
 }).filter(v=>v.files.length).sort((a,b)=>b.time-a.time)
}
function render(n,mode){
 if(active)throw Error('Запись уже идёт');
 if(!tracks.length)throw Error('Нет музыки в tracks');
 if(!['rotate','all',...tracks].includes(mode))throw Error('Трек недоступен');
 const race=n===148313&&source==='local'?JSON.parse(fs.readFileSync('replay148313.json')):races.find(r=>r.n===n);
 if(!race)throw Error('Гонка недоступна');
 const stat=fs.statfsSync(out);
 if(stat.bavail*stat.bsize<1500000000){automatic=false;throw Error('Осталось меньше 1,5 ГБ дискового пространства')}
 const snapshot=path.resolve(out,'.selected.json');
 fs.writeFileSync(snapshot,JSON.stringify(race));
 const selected=mode==='rotate'&&tracks.length?tracks[cursor++%tracks.length]:mode;
 const child=spawn(process.execPath,['record3d.mjs','--out',out,'--replay',snapshot,'--music',selected],{stdio:['ignore','pipe','pipe']});
 active={n,mode:selected,percent:0};lastError='';
 let errors='';
 child.stderr.on('data',b=>{errors=(errors+b).slice(-2000);process.stderr.write(b)});
 child.stdout.on('data',b=>{process.stdout.write(b);let m=String(b).match(/(\d+)\/(\d+)/);if(m)active.percent=Math.round(100*m[1]/m[2])});
 child.on('close',code=>{if(code!==0)lastError=errors.slice(0,350)||'Запись прервана';active=null});
}
async function refresh(){
 if(refreshing)return;
 refreshing=true;
 try{
 const requestSource=source;
 const r=await fetch(new URL('/race/last.json',from),{signal:AbortSignal.timeout(6000)});
 if(requestSource!==source)return;
 if(!r.ok)throw Error('HTTP '+r.status);
 const rows=await r.json();
 if(requestSource!==source)return;
 races=rows.slice(0,60).map(x=>{
 const cached=races.find(z=>z.n===x.n&&z.simSeed===x.simSeed);if(cached)return cached;
 C.setLen(x.len);
 const a=C.analyze(x.simSeed,x.names.map(n=>C.persOf(n)==='degen'));
 return {...x,kills:a.kc,leads:a.lc,score:3*a.kc+a.lc+(a.gap<.16?4:0)}
 }).sort((a,b)=>b.score-a.score);
 if(lastError.startsWith('Нет соединения'))lastError='';
 if(automatic&&!active&&Date.now()>=next){
 const recent=history(),done=new Set(recent.map(v=>v.n));
 const candidates=races.filter(x=>!done.has(x.n));
 const last=recent.slice(0,3).map(v=>v.location);
 const best=candidates.find(x=>!last.includes(x.location))||candidates[0];
 if(best){
   if(!tracks.length)throw Error('Нет музыки в tracks');
   render(best.n,'rotate');
   next=Date.now()+every*1000;
   saveSchedule();
 }
 }
 }catch(e){lastError='Нет соединения с игрой или ошибка записи. '+e.message}
 finally{refreshing=false}
}
const schedule='out3d/.world-tour-schedule.json';
function saveSchedule(){
 fs.writeFileSync(schedule+'.tmp',JSON.stringify({automatic,next,cursor,every,source}));
 fs.renameSync(schedule+'.tmp',schedule);
}
if(fs.existsSync(schedule)){
 const saved=JSON.parse(fs.readFileSync(schedule));
 if(saved.automatic&&saved.source===source){
   automatic=true;next=saved.next;cursor=saved.cursor;every=saved.every;
 }
}else if(process.env.STUDIO_RESUME_SECONDS){
 const recent=history()[0];
 next=(recent?.time||Date.now())+every*1000;
 cursor=tracks.length?(tracks.indexOf(recent?.files[0])+1)%tracks.length:0;
 automatic=true;saveSchedule();
}
setInterval(refresh,8000);refresh();
const server=http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store');
 const send=(code,v,type='application/json')=>{res.writeHead(code,{'Content-Type':type});res.end(type==='application/json'?JSON.stringify(v):v)};
 if(req.headers.host!==host)return send(403,{});
 try{
 const u=new URL(req.url,'http://'+host),p=u.pathname;
 if(req.method==='POST'){
 if(req.headers.origin!=='http://'+host||req.headers['x-studio']!=='1')return send(403,{});
 const mode=u.searchParams.get('music');
 if(p==='/source'){
 if(active||automatic)throw Error('Сначала завершите запись');
 const value=u.searchParams.get('source');
 if(!Object.hasOwn(sources,value))throw Error('Источник недоступен');
 source=value;from=sources[value];out=source==='live'?'out3d/live':'out3d';
 fs.mkdirSync(out,{recursive:true});races=[];lastError='';refresh();
 }else if(p==='/render')render(Number(u.searchParams.get('n')),mode);
 else if(p==='/auto'){
 const enable=u.searchParams.get('on')==='1';
 if(enable&&!tracks.length)throw Error('Нет музыки в tracks');
 if(enable!==automatic){automatic=enable;music='rotate';every=21600;next=0;saveSchedule()}
 refresh()
 }else return send(404,{});
 return send(200,{ok:true})
 }
 if(p==='/')return send(200,fs.readFileSync('studio.html'),'text/html; charset=utf-8');
 if(p==='/state')return send(200,{source,races,active,lastError,automatic,music,every,next,tracks,history:history().slice(0,40),game:new URL('/race.html',from).href});
 if(/^\/race_live\d+_(A|B|C|silent)\.mp4$/.test(p)){
 const file=path.join(out,p.slice(1)),len=fs.statSync(file).size;
 const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||''),start=m?+m[1]:0,end=m&&m[2]?Math.min(+m[2],len-1):len-1;
 if(start>end)return send(416,{});
 if(m)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+len);
 res.writeHead(m?206:200,{'Content-Type':'video/mp4','Content-Length':end-start+1,'Accept-Ranges':'bytes'});
 const s=fs.createReadStream(file,{start,end});res.on('close',()=>s.destroy());s.pipe(res);return
 }
 send(404,{})
 }catch(e){send(400,{error:e.message})}
});
server.listen(port,'127.0.0.1',()=>console.log('World Tour Studio http://'+host));
