import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const br=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
try {
 const url=process.env.RACE_URL||'http://127.0.0.1:18763';
 for(const [width,height] of [[390,844],[1280,820]]){
 const p=await br.newPage({viewport:{width,height}});p.on('pageerror',e=>console.error(e));p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,200))});
 await p.route('https://www.googletagmanager.com/**',r=>r.abort());
 await p.goto(url+'/race.html');await p.waitForFunction(()=>window.R3?.eng.scene?.sim?.ms?.length===8&&!document.body.classList.contains('loading3d'),null,{timeout:35000});
 await p.waitForTimeout(1400);await p.screenshot({path:'test-'+width+'.jpg'});
 console.log(await p.evaluate(()=>[document.body.className,R3.eng.scene.names,R3.eng.scene.sim.t,R3.eng.info()]));
 assert.equal(await p.locator('#snd').count(),0);
 await p.waitForFunction(()=>window.R3?.eng.scene?.firstFrame&&R3.eng.scene.sim.t===0&&!document.querySelector('#btns button').disabled,null,{timeout:50000});
 await p.waitForTimeout(450);await p.screenshot({path:'lobby-'+width+'.jpg'});
 const picks=await p.evaluate(()=>{let s=new Set;for(let x=0;x<1;x+=.02)for(let y=0;y<1;y+=.02)s.add(R3.eng.pick(x,y));return [...s]});assert.equal(picks.length,9);console.log('picks',picks);
 await p.close();
 }
}finally{await br.close()}
