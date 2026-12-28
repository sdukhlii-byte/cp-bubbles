import assert from 'node:assert/strict';
const url='http://127.0.0.1:18763';
for(const path of ['/tracks/delosound-drift-phonk-phonk-music-432222.mp3','/studio.html','/out3d/race_live148400.json','/data/scores.json']){
 const r=await fetch(url+path);assert.equal(r.status,404);console.log('private',path)
}
const hist=await (await fetch(url+'/race/last.json')).json();
const item=hist.find(x=>x.n===148400);
if(item){assert.equal(item.win,'ton');assert.equal(item.simSeed,19440407);console.log(item)}
const state=await (await fetch('http://127.0.0.1:18764/state')).json();
assert(!state.active);assert.deepEqual(state.tracks,['A','B','C']);console.log('Races',state.races.length);
