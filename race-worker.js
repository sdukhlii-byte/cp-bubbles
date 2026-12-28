// Only one frame is in flight. If the GPU is busy the next frame uses the
// current race clock, instead of accumulating an unbounded queue of draws.
import './racecore.js';
import {createRace3D} from './tokyo3d.js';
let engine,canvas,last,slow=0;
onmessage=async({data:d})=>{
  try{
    if(d.canvas){
      canvas=d.canvas;
      engine=await createRace3D({canvas,quality:d.quality});
      postMessage({type:'ready'});
      return;
    }
    const start=performance.now();
    if(d.cfg){
      const s=engine.load(d.cfg);
      postMessage({type:'timing',id:d.id,tf:s.tf,gap:s.gap,win:s.win});
      last=0;
    }
    if(canvas.width!==d.w||canvas.height!==d.h){canvas.width=d.w;canvas.height=d.h}
    d.frame.dt=last?Math.min(.1,(start-last)/1000):1/30;
    last=start;
    if(!engine.draw(d.frame))throw Error('WebGL context lost');
    const s=engine.scene;
    const cost=performance.now()-start;
    slow=cost>65?slow+1:Math.max(0,slow-1);
    if(slow>=6){engine.lower();slow=0}
    postMessage({type:'drawn',id:d.id,level:engine.level,t:s.sim.t,
      dead:s.sim.ms.map(m=>m.dead),points:d.frame.rt<=0?engine.targets():null});
  }catch(e){postMessage({type:'failed',error:String(e)})}
};
