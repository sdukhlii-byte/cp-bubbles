import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:1250,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url=(process.env.RACE_URL||'http://127.0.0.1:18763')+'/race.html?gl=0';
 await page.addInitScript(()=>{
   const old=CanvasRenderingContext2D.prototype.clearRect;
   window.legacyFrames=0;
   CanvasRenderingContext2D.prototype.clearRect=function(...args){
     if(this.canvas.id==='c')legacyFrames++;
     return old.apply(this,args);
   }
 });
 let fail=true;
 await page.route('**/race-worker.js',r=>fail?r.fulfill({contentType:'text/javascript',body:"self.onmessage=()=>postMessage({type:'failed',error:'test failure'})"}):r.continue());
 await page.goto(url);
 await page.waitForSelector('#retry',{timeout:15000});
 assert(!await page.locator('#c').isVisible());
 fail=false;
 await page.locator('#retry').click();
 await page.waitForSelector('body.gl:not(.loading3d) #c3',{timeout:85000});
 const info=await page.evaluate(()=>[CPRace.liveClock,window.R3.eng.scene.seed,window.legacyFrames]);
 console.log(info,errors);
 assert.equal(info[2],0);assert.equal(info[0].CYC,60);assert.deepEqual(errors,[]);
}finally{await browser.close()}
