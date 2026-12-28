import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const catalog=[
 ['A','DELOSound',432222,8.10,[22.22,24.23,26.25,28.76,30.28,32.29,33.81]],
 ['B','FreeMusicForVideo',446638,9.89,[23.88,25.37,27.75,29.39,31.03,32.51,33.7]],
 ['C','SolarFLEX',523968,1.90,[16.67,18.51,20.35,22.66,24.05,25.9,27.74,29.59]]
];
const dir=process.env.MUSIC_DIR||fileURLToPath(new URL('tracks/',import.meta.url));
export function playlist(mode,seed){
 const files=fs.existsSync(dir)?fs.readdirSync(dir):[];
 const available=catalog.map(([id,artist,num,drop,kicks])=>{
 const file=files.find(f=>f.endsWith(num+'.mp3'));
 return file&&{id,artist,num,drop,kicks,file:path.join(dir,file)}
 }).filter(Boolean);
 if(mode==='off')return [];
 if(mode==='all'||mode==='rotate'){
 if(!available.length){console.warn('No MP3s in tracks. Silent output.');return []}
 return mode==='all'?available:[available[Math.abs(seed)%available.length]];
 }
 const track=available.find(x=>x.id===mode.toUpperCase());
 if(!track)throw Error('Missing track '+mode+' in '+dir);
 return [track]
}
function ff(...args){execFileSync('ffmpeg',['-hide_banner','-v','error','-y',...args],{stdio:['ignore','ignore','inherit']})}
export function mix(info,video,base,tracks,work){
 const mux=(sound,file)=>ff('-i',video,'-i',sound,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','224k','-movflags','+faststart',file);
 fs.copyFileSync(video,base+'_silent.mp4');
 const result=[];
 for(const {id,artist,num,drop,kicks,file} of tracks){
 const {duration,finish,raceStart}=info,span=finish-raceStart;
 const kick=kicks.reduce((a,b)=>Math.abs(b-drop-span)<Math.abs(a-drop-span)?b:a);
 const rate=(kick-drop)/span, start=drop-raceStart*rate;
 const cut=path.join(work,'cut.wav'),mixed=path.join(work,'mix.wav');
 ff('-ss',String(Math.max(0,start)),'-i',file,'-t',String(duration),'-af',
 'aresample=48000,asetrate='+Math.round(48000*rate)+',aresample=48000,afade=in:d=0.025,afade=out:st='+(duration-.55)+':d=0.54','-ac','2',cut);
 const log=execFileSync('ffmpeg',['-v','error','-i',cut,'-af','ebur128=metadata=1,ametadata=mode=print:key=lavfi.r128.I:file=-','-f','null','-'],{encoding:'utf8'});
 const level=Number(log.trim().split('=').pop());
 if(!Number.isFinite(level)||level< -60)throw Error('Audio meter failed for '+artist);
 ff('-i',cut,'-af','volume='+(-17.5-level)+'dB,alimiter=limit=0.89:latency=1:level=0',mixed);
 mux(mixed,base+'_'+id+'.mp4');
 result.push({id,artist,num,start,rate,kick});
 }
 return result
}
