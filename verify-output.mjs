import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import './racecore.js';
const C=globalThis.CPRace,base=process.argv[2]||'out3d/race_live148400';
const r=JSON.parse(fs.readFileSync(base+'.json'));
C.setLen(r.len);
const a=C.analyze(r.simSeed,r.names.map(x=>C.persOf(x)==='degen'));
assert.equal(r.names[a.win],r.winner);assert.equal(r.gap,a.gap);
for(const suffix of ['silent',...r.music.map(t=>t.id)]){
 const file=base+'_'+suffix+'.mp4';
 const streams=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',file])).streams;
 const [v,s]=streams;
 assert.equal(v.width,1080);assert.equal(v.height,1920);
 assert.equal(v.codec_name,'h264');if(suffix==='silent')assert.equal(streams.length,1);else assert.equal(s.codec_name,'aac');
 assert.equal(+v.nb_frames,r.frames);
 if(s)assert(Math.abs(+v.duration-Number(s.duration))<=1/r.fps);
 console.log('OK',file,r.winner,r.frames,v.duration);
}
