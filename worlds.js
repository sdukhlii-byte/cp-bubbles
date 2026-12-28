import * as T from './vendor/three.module.min.js';

// tile in the scenery atlas, haze, pavement, edge, accent, fill light
const themes=[
 [0,'#ffb4a0','#955e89','#ff469b','#66fff4','#ffd4c0'],
 [1,'#b4dfff','#94bad0','#2165c3','#faffff','#e1f4ff'],
 [2,'#ffb572','#b46d48','#713936','#ffcd57','#ffe2ad'],
 [3,'#fbc3ce','#874f4b','#cb2526','#ffdb83','#ffbfda'],
 [4,'#057490','#12627b','#00a4be','#80fff3','#68f4ff'],
 [5,'#402476','#332455','#e02ded','#00eaff','#cf87ff'],
 [6,'#89d9fe','#99aaa9','#0756b5','#ffffff','#fffbee'],
 [7,'#a43215','#432e35','#fd4318','#ffac1d','#ff733c'],
 [8,'#70a880','#4e6655','#294431','#b3df54','#bbff90'],
 [-1,'#04091e','#374562','#4564bf','#a4ebff','#88acff']
];
export function theme(id){
 const i=globalThis.CPRace.locations.indexOf(id);
 if(i<0)return null;
 const [tile,sky,road,edge,accent,rim]=themes[i];
 return {i,tile,sky,road,edge,accent,rim};
}

// A handful of shared geometry buffers per environment. No per-object draw loops.
export function landscape(sc,p,map,rand){
 const {i,tile,sky,road,edge,accent}=p;
 const groups=new Map(), dummy=new T.Object3D();
 const solid=new T.MeshStandardMaterial({roughness:.72,flatShading:true});
 const lit=new T.MeshBasicMaterial({toneMapped:false});
 const shapes={block:new T.BoxGeometry(),stone:new T.DodecahedronGeometry(.5),cone:new T.ConeGeometry(.5,1,7),round:new T.SphereGeometry(.5,12,8),light:new T.BoxGeometry(),orb:new T.SphereGeometry(.5,8,6)};
 function add(k,c,x,y,z,w,h,d,angle=0,turn=0,tilt=0){
   if(!groups.has(k))groups.set(k,[]);
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(tilt,turn,angle);dummy.updateMatrix();
   groups.get(k).push([dummy.matrix.clone(),new T.Color(c)]);
 }
 const box=(...a)=>add('block',...a),lamp=(...a)=>add('light',...a);
 sc.background=new T.Color(sky);sc.fog=new T.Fog(sky,505,i===4?965:1280);
 if(tile>=0){
   const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false});
   // Leave a gutter within each atlas tile to avoid neighbour bleed under mipmapping.
   for(const s of [-1,1])for(let n=0;n<11;n++){
     const geo=new T.PlaneGeometry(460,265,24,4),uv=geo.attributes.uv;
     for(let j=0;j<uv.count;j++){
       const u=n%2?1-uv.getX(j):uv.getX(j);
       uv.setXY(j,(tile%3+.025+.95*u)/3,(2-Math.floor(tile/3)+.03+.94*uv.getY(j))/3);
     }
     const wall=new T.Mesh(geo,mat);
     wall.position.set(157*s,118,n*459-1120);wall.rotation.y=-s*Math.PI/2;sc.add(wall);
   }
 }else{
   const V=[];
   for(let j=0;j<3800;j++)V.push((rand(j,11)-.5)*1300,rand(j,12)*580-300,rand(j,13)*4900-1200);
   const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(V,3)),new T.PointsMaterial({color:'#def7ff',size:1.55}));
   stars.frustumCulled=false;sc.add(stars);
   for(let j=0;j<8;j++){
     const x=j%2?225:-225,z=j*580-720;
     add('round',j%2?'#419bec':'#db9565',x,100,z,184,184,184);
     const ring=new T.Mesh(new T.TorusGeometry(128,5,6,56),new T.MeshBasicMaterial({color:'#ffdc96'}));
     ring.position.set(x,100,z);ring.rotation.x=1.35;ring.rotation.y=.27;sc.add(ring);
   }
 }
 for(const s of [-1,1]){
   const X=s*116;
   for(let z=-960;z<3480;z+=40){
     if(i!==9)box(i===1?'#e7faff':i===7?'#241820':road,s*143,-4,z,87,7,40);
     box(edge,96*s,.3,z,8,1,40);
     lamp(accent,90*s,.25,z,1.3,.4,40);
     const alt=z%80===0;
     if([1,2,6,8].includes(i)){
       box(alt?edge:accent,s*104,5,z,8,11,39);
       box(i===1?'#f7ffff':accent,s*104,11,z,9,1,39);
     }else{
       box(edge,104*s,6,z,5,13,5);
       box(i===3?'#812421':road,104*s,5,z,4,4,40);
       lamp(accent,s*103,12,z,3,2,40);
     }
   }
   for(let z=-910;z<3450;z+=110){
     const n=rand(z,s),h=46+n*38,x=s*(122+12*n);
     if(i===0||i===8){
       box('#70412e',x,h/2,z,5,h,5,-s*.07);
       for(let j=0;j<9;j++){
         const a=j*6.28/9;
         add('stone',j%2?'#157763':'#54a941',x+Math.cos(a)*15,h-2,z+Math.sin(a)*15,44,6,10,.12,a*-1,.12);
       }
       if(i===0){lamp('#ff76c9',X,19,z+41,2,36,2);add('orb','#fff2c5',X,38,z+41,9,9,9)}
       else{
         for(let j=0;j<3;j++)box('#657650',X,5+j*8,z+48,24-4*j,8,37-5*j);
         add('stone','#5daa41',X,26,z+48,26,10,26);
       }
     }
     if(i===1){
       for(let j=0;j<3;j++){
         const k=1-j*.21;
         add('cone','#154b50',x,21+h*j*.26,z,49*k,h*.71,49*k);
         add('cone','#effaff',x,26+h*j*.26,z,45*k,h*.65,45*k);
       }
       add('stone','#e1f6ff',X,4,z+45,34,25,76);
     }
     if(i===2){
       for(let j=0;j<4;j++)add('stone',j%2?'#be5932':'#df7943',s*149,5+j*h*.23,z,65-j*8,35,60-j*7,.04*j);
       box('#377c48',X,22,z+45,6,44,6);
       for(const a of [-1,1]){box('#49914e',X,18+5*a,z+45+a*5,5,5,13);box('#49914e',X,24+5*a,z+45+a*10,5,16,5)}
     }
     if(i===3){
       box('#be251e',X,32,z,6,64,6);box('#302234',X,65,z,16,5,29);
       add('orb','#ff9236',s*109,40,z,12,19,12);
       box('#53252a',x,25,z+55,6,50,6);
       for(let j=0;j<6;j++)add('stone',j%2?'#ff8cad':'#ffc5d4',x+13*Math.cos(j),46+12*rand(j,z),z+55+20*Math.sin(j),38,30,39);
     }
     if(i===4){
       add('stone','#22617b',x,5,z,43,30,58);
       for(let j=-3;j<=3;j++){
         const c=j%2?'#ff9078':'#dd4bb2';
         add('round',c,X,16+rand(j,z)*9,z+8*j,6,28+rand(z,j)*24,6,0,0,j*.2);
         add('orb','#97ffff',X,36+rand(j,z)*27,z+8*j,3,3,3);
       }
     }
     if(i===5||i===9){
       const c=i===5?'#332450':'#9db0ce';
       box(c,X,27,z,15,54,10);lamp(accent,s*108,28,z,1,42,6);
       box(c,s*108,71,z,12,45,10,s*.42);
       lamp(i===5?'#fc49ff':accent,s*102,71,z,2,42,6,s*.42);
       if(i===9)for(let j=0;j<4;j++){box('#8ea8ff',s*145,15,z+12+j*14,49,1,14,0);box('#18295a',s*145,16,z+12+j*14,47,1,12)}
     }
     if(i===6){
       box('#fcf5e3',s*142,16,z,54,36,42);
       add('round','#1971ce',s*142,34,z,44,39,42);
       box('#1662a5',s*114,13,z,2,24,13);
       for(let j=0;j<4;j++)add('stone',j%2?'#cf187b':'#ff499d',X,14+4*j,z+29+j*5,19,17,24);
     }
     if(i===7){
       for(let j=0;j<6;j++){
         const a=h*rand(z,j)+14;
         add('stone',j%2?'#412337':'#271d2a',s*(124+j*4),a*.36,z+j*17,29,a,28);
         lamp(j%2?'#ff4212':'#ff9810',s*116,1,z+j*17,28,2,6);
       }
     }
   }
 }
 for(const [k,list] of groups){
   const mesh=new T.InstancedMesh(shapes[k],k==='light'||k==='orb'?lit:solid,list.length);
   list.forEach(([m,c],j)=>{mesh.setMatrixAt(j,m);mesh.setColorAt(j,c)});
   mesh.frustumCulled=false;sc.add(mesh);
 }
 const motes={1:['#ffffff',1.25,-29],3:['#ffa4c3',1.8,-21],4:['#97faff',1.65,33],7:['#ffad18',1.25,44],8:['#fbff83',1.15,5]};
 if(!motes[i])return;
 const [color,r,speed]=motes[i], count=145;
 const geo=i===4?new T.TorusGeometry(1,.14,4,9):new T.OctahedronGeometry(1);
 const dust=new T.InstancedMesh(geo,new T.MeshBasicMaterial({color,toneMapped:false,transparent:true,opacity:.8,depthWrite:false}),count);
 dust.frustumCulled=false;sc.add(dust);
 return (cy,t)=>{
   for(let j=0;j<count;j++){
     const z=((rand(j,13)*900-cy+9000)%900)+cy-600;
     const x=(rand(j,27)-.5)*315+10*Math.sin(t*1.6+j);
     const y=(rand(j,94)*125+speed*t+12500)%125;
     dummy.position.set(x,y,z);
     dummy.rotation.set(i===4?-.5:j+t*2,0,j+t);
     const k=r*(.45+rand(j,44));dummy.scale.set(k,i===3?k*.5:k,k);
     dummy.updateMatrix();dust.setMatrixAt(j,dummy.matrix);
   }
   dust.instanceMatrix.needsUpdate=true;
 };
}

// Subtle pavement detail in world space. Keep the centre clear for marbles.
export function pavement(i){
 const patterns=[
 'float lines=smoothstep(.945,.99,cos(p.y*11.)); outgoingLight+=vec3(.11,.024,.08)*lines; outgoingLight+=vec3(.0,.21,.23)*edge;',
 'outgoingLight+=vec3(.15,.23,.29)*(.5+.5*cos(p.x*19.+p.y*2.+q.x)); outgoingLight+=vec3(.35)*smoothstep(.72,.93,abs(p.x*2.-1.)+n*.25);',
 'outgoingLight+=vec3(.16,.064,.012)*smoothstep(.0,.65,.38+sin(18.*p.y+sin(p.x*12.))*.19+n); outgoingLight*=1.-.25*step(.97,cos(p.x*10.));',
 'outgoingLight*=.95+.10*sin(p.y*80.+sin(p.x*37.)); outgoingLight*=1.-.38*step(.955,fract(p.y*8.)); outgoingLight+=vec3(.13,.04,.01)*edge;',
 'float a=sin(p.x*24.+sin(p.y*14.))+cos(p.y*25.+sin(p.x*16.));outgoingLight+=vec3(.06,.27,.25)*pow(1.-abs(a)*.5,6.);',
 'vec2 grid=abs(fract(p*5.)-.5);outgoingLight+=vec3(.025,.12,.19)*smoothstep(.475,.499,max(grid.x,grid.y));outgoingLight+=vec3(.28,.02,.28)*edge;',
 'vec2 tile=fract(p*7.);outgoingLight*=1.-.28*step(.965,max(tile.x,tile.y));outgoingLight+=vec3(.09,.09,.08);',
 'float a=sin(p.x*18.+sin(p.y*18.))+cos(p.y*24.+sin(p.x*9.));outgoingLight+=vec3(.94,.12,.004)*pow(1.-abs(a)*.5,24.)*(.22+edge);',
 'vec2 brick=fract(vec2(p.x*5.+.5*mod(floor(p.y*8.),2.),p.y*8.));outgoingLight*=1.-.38*step(.945,max(brick.x,brick.y));outgoingLight+=vec3(.02,.13,.01)*edge;',
 'float joint=step(.973,fract(p.y*3.));outgoingLight*=1.-.48*joint; outgoingLight+=vec3(.3,.4,.6)*step(.98,cos(34.*p.x))*step(.42,fract(p.y*4.))*edge;'
 ];
 return 'float edge=smoothstep(.56,.94,abs(p.x*2.-1.));'+patterns[i];
}
