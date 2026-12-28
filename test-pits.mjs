import './racecore.js';
import assert from 'node:assert/strict';
const C=globalThis.CPRace,deg=Array(8).fill(false);
let falls=0;
for(let seed=0;seed<80;seed++){
  const id=2**32+seed,s=C.newSim(id,deg);
  C.advance(s,35);
  const pits=s.ev3.filter(e=>e.k==='pit');
  falls+=pits.length;
  assert.equal(new Set(pits.map(e=>e.id)).size,pits.length);
  assert.equal(s.tr.ports.filter(p=>p.closed).length,pits.length);
  for(const e of pits){
    const m=s.ms[e.id];
    assert(m.dead&&m.pit&&m.fin===null);
    assert(Math.hypot(m.x-e.x,m.y-e.y)<m.pit.r);
    assert(!s.ev3.some(q=>q.id===m.id&&q.t>e.t));
  }
  assert(!s.ev3.some(e=>['warp','oops'].includes(e.k)));
  assert(s.kills<=5&&s.ms.every(m=>Number.isFinite(m.x+m.y)));
  assert(s.finN>=1);
}
assert(falls>0);
console.log('80 tracks,',falls,'pit eliminations');
