import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const game='http://127.0.0.1:18763',studio='http://127.0.0.1:18764';
const children=[];
async function ready(url,check){
 try{const r=await fetch(url,{signal:AbortSignal.timeout(1800)});return r.ok&&check(await r.json())}catch{return false}
}
async function start(file,env,url,check){
 if(await ready(url,check))return;
 const child=spawn(process.execPath,[file],{env:{...process.env,...env},stdio:'inherit'});
 children.push(child);
 for(let i=0;i<60;i++){
 if(child.exitCode!==null)break;
 if(await ready(url,check))return;
 await wait(300)
 }
 throw Error('Не удалось запустить '+file)
}
function stop(){for(const c of children)if(c.exitCode===null)c.kill('SIGTERM')}
process.once('SIGINT',stop);process.once('SIGTERM',stop);
try{
 fs.mkdirSync('tracks',{recursive:true});
 const downloads=path.join(os.homedir(),'Downloads');
 for(const name of ['delosound-drift-phonk-phonk-music-432222.mp3','freemusicforvideo-phonk-drift-phonk-446638.mp3','solarflex-phonk-phonk-drift-523968.mp3']){
 const f=path.join(downloads,name),dest=path.join('tracks',name);
 if(!fs.existsSync(dest)&&fs.existsSync(f))fs.copyFileSync(f,dest,fs.constants.COPYFILE_EXCL);
 }
 await start('server.mjs',{HOST:'127.0.0.1',PORT:'18763'},game+'/race/last.json',Array.isArray);
 await start('studio.mjs',{STUDIO_PORT:'18764'},studio+'/state',s=>Array.isArray(s.races));
 const live=process.env.RACE_URL||'https://cp-bubbles-production.up.railway.app';
 console.log('Игра '+live+'/race.html\nСтудия '+studio);
 if(process.platform==='darwin'&&!process.argv.includes('--no-open'))spawn('open',[live+'/race.html',studio]);
 if(children.length)console.log('Оставьте окно открытым. Для остановки нажмите Ctrl+C.');
}catch(e){stop();console.error(e.message);process.exitCode=1}
