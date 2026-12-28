import {landscape,pavement} from './worlds.js';
import * as T from './vendor/three.module.min.js';
const center={value:0};
export const bend=(z)=>{let d=z-center.value;return 70*(Math.sin(z*.0047)-Math.sin(center.value*.0047)-.0047*d*Math.cos(center.value*.0047))};
export async function initCity(archive=false){
 const src=archive?"tokyo.png":"worlds.png";
 let map;
 if(typeof document==='undefined'){
   const response=await fetch(src);
   if(!response.ok)throw Error('Track texture '+response.status);
   const bmp=await createImageBitmap(await response.blob(),{imageOrientation:'flipY'});
   map=new T.Texture(bmp);map.flipY=false;map.needsUpdate=true;
 }else map=await new T.TextureLoader().loadAsync(src);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 T.ShaderChunk.project_vertex=`
 vec4 mvPosition=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 mvPosition=instanceMatrix*mvPosition;
 #endif
 mvPosition=modelMatrix*mvPosition;
 #ifndef IS_TOKYO
 float uCenter=0.;
 #endif
 float dZ=mvPosition.z-uCenter;
 mvPosition.x+=70.*(sin(mvPosition.z*.0047)-sin(uCenter*.0047)-.0047*dZ*cos(uCenter*.0047));
 mvPosition=viewMatrix*mvPosition;
 gl_Position=projectionMatrix*mvPosition;`;
 return map;
}
export function city(sc,LEN,map,tex,glow,std,rand,theme){
 const box=new T.BoxGeometry(),metal=std({color:0xb8bec6,roughness:.24,metalness:.75}),dark=std({color:0x202533,roughness:.3,metalness:.5}),hot=glow('#fff2cf'),cold=glow('#a3eaff');
 const batches=new Map();
 function B(m,x,y,z,w,h,d,angle=0){if(!batches.has(m))batches.set(m,[]);const a=new T.Object3D();a.position.set(x,y,z);a.scale.set(w,h,d);a.rotation.z=angle;a.updateMatrix();batches.get(m).push(a.matrix)}
 let animate;
 if(theme)animate=landscape(sc,theme,map,rand);
 else {
 const face=new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide});
 const plane=(mat,x,y,z,w,h,ang=0)=>{let a=new T.Mesh(new T.PlaneGeometry(w,h,Math.ceil(w/20),Math.ceil(h/40)),mat);a.position.set(x,y,z);a.rotation.y=ang;sc.add(a);return a};
 const red=std({color:'#e83323'}),white=std({color:'#fffcee'}),amber=glow('#ff982d');
 for(const s of [-1,1]){
 for(let z=-980;z<3500;z+=350){
 const x=s*(135+rand(z,s)*12);
 plane(face,x,103,z,350,236,-s*Math.PI/2);
 plane(face,x+s*43,103,z+174,88,236);
 plane(face,x+s*55,330,z,350,236,-s*Math.PI/2);
 for(let j=0;j<4;j++){let t=z-140+j*88;B(dark,x-s*7,60,t,18,3,68);B(j%2?hot:cold,x-s*16,59,t,1,1.3,64)}
 }
 for(let z=-950;z<3400;z+=20){
 B((z+950)%40?red:white,96*s,.08,z,8,.35,20);
 B(dark,185*s,-2,z,170,4,20);
 for(let y of [5,12]){B(metal,103*s,y,z,4,5,20);B(metal,102*s,y+2,z,5,1.3,20)}
 B(white,89*s,.07,z,1.2,.15,20);
 if((z+950)%40===0){B(dark,106*s,9,z,5,18,6);B(amber,100*s,10,z,1,3,5)}
 if((z+950)%160===0){
 B(metal,120*s,46,z,2.4,92,2.4);B(metal,109*s,92,z,24,2,3);
 B(dark,96*s,92,z,12,3,8);B(hot,96*s,90,z,11,1.5,7);
 B(dark,120*s,6,z,6,12,6);
 }
 }
 }
 }
 const sign=tex(1536,256,(c,w,h)=>{
 let a=c.createLinearGradient(0,0,0,h);a.addColorStop(0,'#24365b');a.addColorStop(.8,'#080e23');c.fillStyle=a;c.fillRect(0,0,w,h);c.fillStyle='white';c.font='182px Hud';c.textAlign='center';c.textBaseline='middle';c.shadowColor='#88bbff';c.shadowBlur=10;c.fillText('coinplay.com',735,122);c.fillStyle='#ccff32';c.translate(1380,112);c.rotate(.52);c.beginPath();c.roundRect(-20,-48,40,96,20);c.fill();
 });
 const signs=[];
 for(let z of [1090]){
 const group=new T.Group();sc.add(group);group.position.z=z;signs.push(group);group.visible=false;
 function beam(m,x,y,w,h,d,zz=0,rz=0){let a=new T.Mesh(box,m.clone());a.scale.set(w,h,d);a.position.set(x,y,zz);a.rotation.z=rz;group.add(a)}
 for(let s of [-1,1]){
 for(let x of [103,112])beam(metal,x*s,44,2,88,3);
 for(let j=0;j<8;j++)beam(metal,107*s,j*10+5,1.3,14,1.3,0,j%2?.74:-.74)
 }
 for(let h of [51,88])beam(metal,0,h,222,2,5);
 const panel=new T.Mesh(new T.PlaneGeometry(207,35),new T.MeshBasicMaterial({map:sign,toneMapped:false}));panel.position.set(0,69,3);group.add(panel);
 for(let x of [-82,0,82]){beam(dark,x,92,18,7,5);beam(hot,x,92,15,4,6)}
 }
 for(const [m,arr] of batches){let a=new T.InstancedMesh(box,m,arr.length);arr.forEach((v,i)=>a.setMatrixAt(i,v));a.frustumCulled=false;sc.add(a)}
 const target=new T.WebGLRenderTarget(540,960),mirror=new T.PerspectiveCamera();
 const dim=typeof document==="undefined"?256:1024;
 const noise=tex(dim,dim,(c,w,h)=>{let p=c.createImageData(w,h);for(let i=0;i<w*h;i++){const j=i*4;p.data[j]=p.data[j+1]=p.data[j+2]=rand(i,1)*255;p.data[j+3]=255}c.putImageData(p,0,0)},true);
 const wet=std({roughness:.39,metalness:.18,color:'#515366'});
 const road=new T.Mesh(new T.PlaneGeometry(200,4600,1,460),wet);road.position.z=1200;road.rotation.x=-Math.PI/2;road.receiveShadow=true;sc.add(road);
 const size={value:new T.Vector2()};
 wet.customProgramCacheKey=()=>String(theme?.i??-1);
 wet.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,{reflection:{value:target.texture},grit:{value:noise},res:size});
 shader.fragmentShader='uniform sampler2D reflection,grit;uniform vec2 res;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 vec2 uv0=gl_FragCoord.xy/res;
 uv0.y=1.-uv0.y;
 vec2 p=vMapUv*vec2(1.,23.);
 vec3 r=texture2D(grit,p).rgb-.5;
 vec3 q=texture2D(grit,p*.09).rgb-.5;
 vec2 uv1=uv0+vec2(.006,.017)*(r.xy+.35*q.xy);
 vec3 refl=texture2D(reflection,uv1).rgb;
 refl+=texture2D(reflection,uv1+vec2(.003,.008)).rgb;
 refl+=texture2D(reflection,uv1-vec2(.003,.008)).rgb;
 float n=r.z+.22*q.z;
 float streak=pow(max(0.,cos(p.x*19.+q.x*.2)),18.);
 outgoingLight=outgoingLight*(1.+n*.94)*.53+refl*(.092+.07*n)+vec3(.06,.033,.016)*streak*(.7+n);
 outgoingLight+=pow(max(0.,r.x+r.z-.09),12.)*vec3(1.,.84,.6);
 ${theme?pavement(theme.i):''}
 #include <opaque_fragment>`);
 };
 wet.map=noise;wet.color.set(theme?.road||'#9195ab');
 sc.add(new T.HemisphereLight(0xfff8ff,0x9394c9,typeof document==="undefined"?1.3:.45));
 const hook=m=>{if(!m||m.userData.bent)return;m.userData.bent=true;let old=m.onBeforeCompile;m.onBeforeCompile=function(shader,ren){old.call(this,shader,ren);shader.uniforms.uCenter=center;shader.vertexShader='#define IS_TOKYO 1\n uniform float uCenter;\n'+shader.vertexShader}};
 const render=(ren,cam,cy,phase,level,t)=>{
 animate?.(cy,t);
 center.value=cy;sc.traverse(a=>{if(a.material)hook(a.material);if(a.castShadow&&a.isMesh&&!a.customDepthMaterial){a.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});hook(a.customDepthMaterial)}});
 signs.forEach((a,i)=>{
   const alpha=phase[i];
   if(alpha>0){
     if(!a.visible)a.userData.origin=cy;
     a.position.z=cy-196-Math.max(-30,Math.min(105,(cy-a.userData.origin)*.56));
     // Keep the entire gantry inside the portrait crop, including close-ups.
     const z=a.position.z+3;
     const middle=new T.Vector3(bend(z),69,z).project(cam);
     const edge=new T.Vector3(bend(z)+1,69,z).project(cam);
     const dx=edge.x-middle.x;
     a.position.x=-middle.x/dx;
     a.scale.x=Math.min(1,.86/(112*Math.abs(dx)));
   }
   a.visible=alpha>0;
   if(a.visible)for(const obj of a.children){obj.material.transparent=true;obj.material.opacity=alpha}
 });
 if(level===0 && render.ready){size.value.set(ren.domElement.width,ren.domElement.height);return}
 if(level===0){ren.setRenderTarget(target);ren.setClearColor(0x263044);ren.clear();ren.setRenderTarget(null);render.ready=true;size.value.set(ren.domElement.width,ren.domElement.height);return}
 target.setSize(level<2?224:540,level<2?400:960);
 size.value.set(ren.domElement.width,ren.domElement.height);
 mirror.copy(cam);mirror.position.y*=-1;let dir=cam.getWorldDirection(new T.Vector3());dir.y*=-1;mirror.lookAt(dir.add(mirror.position));
 road.visible=false;ren.shadowMap.autoUpdate=false;ren.setRenderTarget(target);ren.render(sc,mirror);ren.setRenderTarget(null);ren.shadowMap.autoUpdate=true;road.visible=true;
 };
 render.dispose=()=>target.dispose();
 return render;
}
