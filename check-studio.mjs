import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const br=await chromium.launch({channel:'chrome',args:['--disable-gpu']});
try {
 const p=await br.newPage({viewport:{width:1250,height:910}});p.on('pageerror',console.error);
 await p.goto('http://127.0.0.1:18764/');await p.waitForSelector('#race option',{state:'attached'});
 const s=await p.evaluate(()=>fetch('/state').then(x=>x.json()));
 console.log(s.tracks,s.races.length,s.history[0],s.lastError);
 assert(s.tracks.length===3&&s.races.length);
 await p.waitForFunction(()=>document.querySelector('#v').readyState>0,null,{timeout:120000});
 await p.evaluate(()=>document.querySelector('#v').currentTime=1.2);
 await p.waitForFunction(()=>document.querySelector("#v").readyState>=2);await p.screenshot({path:'test-studio.jpg'});
 for(const b of await p.locator('#versions button').all()){await b.click();await p.waitForFunction(()=>document.querySelector('#v').readyState>1);console.log(await p.evaluate(()=>[document.querySelector('#v').src,document.querySelector('#v').currentTime]))}
}finally{await br.close()}
