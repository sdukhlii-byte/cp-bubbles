import http from 'node:http';
import fs from 'node:fs';
import {createHash,timingSafeEqual} from 'node:crypto';
import {spawn} from 'node:child_process';
import {playlist} from './soundtrack.mjs';

const env=process.env, dir=env.MUSIC_DIR, root=dir+'/..', key=Buffer.from(env.CLIP_KEY_HASH||'','hex');
const interval=21600000, first=Number(env.FIRST_SLOT);
if(!dir || key.length!==32 || !Number.isSafeInteger(first) || first<=0) throw Error('Missing configuration');
fs.mkdirSync(dir,{recursive:true});
const tracks={
 A:['432222','1b7a4df4cab7c86a800b8bd440c8967cb6d2b87aeb61f3822bbaf261ed412888'],
 B:['446638','0e364f7bca3aace836165d93f8ddf99953274bfa85a878a4313aee473f45d5de'],
 C:['523968','226b741c24ddda7dd7a6184c3e8767ab0bf74fd748c9dc97f36179d997be91d7']
};
const hash=x=>createHash('sha256').update(x).digest();
const files=()=>fs.readdirSync(root).filter(x=>/^\d{13}-race_live\d+_[ABC]\.mp4$/.test(x)).sort().reverse();
const free=()=>{const s=fs.statfsSync(root); return Math.floor(s.bavail*s.bsize/1048576)};
const game='https://cp-bubbles-production.up.railway.app';
let busy=false,status='waiting',retry=0,probe=false;
function run(command,args){
 return new Promise((resolve,reject)=>{
  const child=spawn(command,args,{detached:true,stdio:['ignore','pipe','inherit']});
  const timer=setTimeout(()=>{try{process.kill(-child.pid,'SIGKILL')}catch{}},3*3600000);
  child.stdout.on('data',buf=>{const progress=buf.toString().match(/^(\d+\/\d+)/m);if(progress)status=progress[1]});
  child.once('error',reject);
  child.once('close',code=>{clearTimeout(timer);code===0?resolve():reject(Error(command+' '+code))});
 });
}
function schedule(){
 const now=Date.now(), slot=first+Math.max(0,Math.floor((now-first)/interval))*interval;
 return files().some(x=>x.startsWith(slot+'-'))?slot+interval:slot;
}
const requestFile=root+'/.manual';
function pending(){
 if(!fs.existsSync(requestFile))return 0;
 const t=Number(fs.readFileSync(requestFile,'utf8'));
 if(files().some(f=>f.startsWith(t+'-'))){fs.unlinkSync(requestFile);return 0}
 return t;
}
async function tick(){
 if(busy||Date.now()<retry||playlist('all',0).length!==3)return;
 const next=schedule(), manual=next>Date.now()?pending():0;
 const slot=manual||next, test=!manual&&slot>Date.now();
 if(test&&probe)return;
 busy=true;
 const tmp=root+'/.render';
 try{
  if(free()<250)throw Error('Insufficient volume space');
  fs.rmSync(tmp,{force:true,recursive:true});fs.mkdirSync(tmp);
  const track=manual?'C':'BCA'[((slot-first)/interval)%3];
  status=test?'test':'render';
  const args=['record3d.mjs','--from',game,'--best','1','--music',track,'--out',tmp];
  if(test)args.push('--stills','1,10,-1');
  await run('node',args);
  if(test){
   const frames=fs.readdirSync(tmp).filter(x=>x.endsWith('.jpg'));
   if(frames.length!==3)throw Error('No test frames');
   await run('ffmpeg',['-v','error','-loop','1','-i',tmp+'/'+frames[0],'-i',playlist(track,0)[0].file,'-t','1','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-c:a','aac',tmp+'/test.mp4']);
   await run('ffmpeg',['-v','error','-i',tmp+'/test.mp4','-map','0:v','-map','0:a','-f','null','-']);
  }else{
   const file=fs.readdirSync(tmp).find(x=>/^race_live\d+_[ABC]\.mp4$/.test(x));
   if(!file)throw Error('No completed race');
   await run('node',['verify-output.mjs',tmp+'/'+file.slice(0,-6)]);
   fs.renameSync(tmp+'/'+file,root+'/'+slot+'-'+file);
   if(manual)pending();
  }
  fs.rmSync(tmp,{recursive:true,force:true});probe=true;status='ready';retry=0;
  console.log(test?'WebGL + AAC test passed':'Saved '+slot);
 }catch(e){
  console.error(e.message);status=free()<250?'disk':'retry';retry=Date.now()+300000;
 }finally{busy=false}
}
setInterval(tick,15000);tick();
const page=fs.readFileSync('cloud.html');
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
 const send=(code,data='',type='text/plain')=>{res.writeHead(code,{'Content-Type':type+'; charset=utf-8'});res.end(data)};
 try{
  const path=req.url;
  if(req.method==='GET'&&path==='/')return send(200,page,'text/html');
  const auth=req.headers.authorization||'';
  if(!auth.startsWith('Bearer ')||!timingSafeEqual(hash(auth.slice(7)),key))return send(401);
  if(req.method==='POST'&&path==='/render'){
   const t=Date.now();
   if(busy||pending()||schedule()<=t||playlist('all',0).length!==3)return send(409);
   if(free()<250)return send(507);
   fs.writeFileSync(requestFile+'.tmp',String(t));fs.renameSync(requestFile+'.tmp',requestFile);
   retry=0;tick();return send(202,String(t));
  }
  if(req.method==='GET'&&path==='/state')return send(200,JSON.stringify({next:schedule(),manual:pending(),status,probe,retry,tracks:playlist('all',0).map(x=>x.id),free:free(),files:files()}),'application/json');
  if(req.method==='POST'&&/^\/track\/[ABC]$/.test(path)){
   const [id,expected]=tracks[path.at(-1)],file=dir+'/'+id+'.mp3';
   if(fs.existsSync(file))return send(409);
   const chunks=[];let size=0;
   for await(const b of req){if((size+=b.length)>10000000)return send(413);chunks.push(b)}
   const data=Buffer.concat(chunks);
   if(hash(data).toString('hex')!==expected)return send(422);
   fs.writeFileSync(file+'.part',data);fs.renameSync(file+'.part',file);
   send(201);tick();return;
  }
  if(req.method==='GET'&&files().includes(path.slice(1))){
   const file=root+path;
   res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':fs.statSync(file).size,'Content-Disposition':'attachment; filename="'+path.slice(1)+'"'});
   const stream=fs.createReadStream(file);res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);return;
  }
  send(404)
 }catch(e){if(!res.headersSent)send(500);else res.destroy()}
}).listen(Number(env.PORT||8080),'0.0.0.0');
