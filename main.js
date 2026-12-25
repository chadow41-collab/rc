import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SAVE_KEY='loopline-express-save-v1';
const STOP_MARKS=[0.15,0.40,0.65,0.90];
const $=id=>document.getElementById(id);
const freshState=()=>({credits:35,stars:0,laps:0,bestLaps:0,passengers:0,deliveries:0,speed:0,wagons:0,signals:0,perfects:0,combo:0,missionsCompleted:0,totalCoins:35,muted:false,started:false});
function loadState(){
  try{
    const raw=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');
    if(!raw||typeof raw!=='object')return freshState();
    const base=freshState();
    for(const key of Object.keys(base))if(typeof raw[key]===typeof base[key])base[key]=raw[key];
    for(const key of ['credits','stars','laps','bestLaps','passengers','deliveries','speed','wagons','signals','perfects','combo','missionsCompleted','totalCoins'])base[key]=Math.max(0,Math.floor(Number(base[key])||0));
    return base;
  }catch{return freshState();}
}
let state=loadState(),distance=0,boostUntil=0,boostCooldownUntil=0,toastTimeout=0,lastSaved=0,started=Boolean(state.started),paused=false,audioContext=null,trainCars=[],lastFrame=0,stationPointer=0,nextStopAt=STOP_MARKS[0];
let importedLocomotive = null; // Optional GLB override; the procedural engine is the safe default.
const canvas=$('world');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}
catch(error){document.body.innerHTML='<div style="padding:32px;font:16px sans-serif;color:#173c35">Ce jeu a besoin de WebGL pour afficher la scène 3D. Active l’accélération graphique de ton navigateur puis recharge la page.</div>';throw error;}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.85));renderer.setSize(window.innerWidth,window.innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
const scene=new THREE.Scene();scene.background=new THREE.Color(0xb9d3e2);scene.fog=new THREE.Fog(0xb9d3e2,28,62);
const camera=new THREE.PerspectiveCamera(38,window.innerWidth/window.innerHeight,.1,120);camera.position.set(13.6,12.4,18.2);camera.lookAt(0,.42,0);
scene.add(new THREE.HemisphereLight(0xe8f5ff,0x536d57,2.25));
const sun=new THREE.DirectionalLight(0xffedcf,3.6);sun.position.set(-8,18,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-16;sun.shadow.camera.right=16;sun.shadow.camera.top=16;sun.shadow.camera.bottom=-16;sun.shadow.bias=-.0002;scene.add(sun);
const fillLight=new THREE.DirectionalLight(0xc3e1ff,.75);fillLight.position.set(9,8,-12);scene.add(fillLight);
const mat=(color,roughness=.82,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const grassTexture=(()=>{const c=document.createElement('canvas');c.width=512;c.height=512;const ctx=c.getContext('2d');ctx.fillStyle='#8eb77d';ctx.fillRect(0,0,512,512);let seed=29;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<3200;i++){const x=rnd()*512,y=rnd()*512,r=1+rnd()*4;ctx.fillStyle=['rgba(37,88,54,.11)','rgba(227,230,151,.15)','rgba(255,255,255,.07)','rgba(42,104,65,.09)'][Math.floor(rnd()*4)];ctx.beginPath();ctx.ellipse(x,y,r,r*.45,rnd()*3,0,Math.PI*2);ctx.fill();}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(7,7);return t;})();
const ballastTexture=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#777b75';ctx.fillRect(0,0,512,256);let seed=71;const rnd=()=>{seed=(seed*1103515245+12345)>>>0;return seed/4294967296;};for(let i=0;i<2400;i++){const x=rnd()*512,y=rnd()*256,r=1+rnd()*3;ctx.fillStyle=['#a5a093','#4c5653','#8e8b7b','#626d68'][Math.floor(rnd()*4)];ctx.beginPath();ctx.ellipse(x,y,r*1.35,r,rnd()*3,0,Math.PI*2);ctx.fill();}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
const materials={
  ground:new THREE.MeshStandardMaterial({color:0xffffff,map:grassTexture,roughness:1}),darkGrass:new THREE.MeshStandardMaterial({color:0xffffff,map:grassTexture,roughness:1}),
  rail:mat(0x8b9998,.24,.82),railDark:mat(0x38494b,.36,.78),sleeper:mat(0x654b36,.94),tiePlate:mat(0x444e51,.32,.82),ballast:new THREE.MeshStandardMaterial({color:0xffffff,map:ballastTexture,roughness:1}),
  platform:mat(0xd8d0b9,.9),stationWall:mat(0xf0dfbb,.78),stationRoof:mat(0x253f4c,.65),
  window:new THREE.MeshStandardMaterial({color:0x24495b,roughness:.18,metalness:.32,emissive:0x102c38,emissiveIntensity:.42}),
  trunk:mat(0x684a34,.96),leafA:mat(0x315d3d,.9),leafB:mat(0x5f874d,.9),
  gold:new THREE.MeshStandardMaterial({color:0xe4b65d,roughness:.3,metalness:.6,emissive:0x765019,emissiveIntensity:.08}),
  engine:mat(0xe7b82f,.42,.18),engineDark:mat(0x263e4d,.4,.48),cream:mat(0xf1eee2,.38,.12),
  coral:mat(0xc76c50,.48,.12),wheel:mat(0x252c31,.3,.62),chimney:mat(0x263a3e,.34,.62),
  metal:mat(0x9aa5a4,.24,.86),navy:mat(0x203b50,.4,.35),white:mat(0xe8e5d9,.44,.12),red:mat(0xb73e36,.4,.22),
  lamp:new THREE.MeshStandardMaterial({color:0xffe4a4,emissive:0xffa93c,emissiveIntensity:2.1})
};
const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),materials.ground);ground.rotation.x=-Math.PI/2;ground.position.y=-.2;ground.receiveShadow=true;scene.add(ground);
const island=new THREE.Mesh(new THREE.CylinderGeometry(8.7,9.1,.48,96),materials.darkGrass);island.position.y=-.11;island.scale.z=.78;island.receiveShadow=true;scene.add(island);
const islandRim=new THREE.Mesh(new THREE.TorusGeometry(8.92,.17,10,96),materials.engineDark);islandRim.rotation.x=Math.PI/2;islandRim.scale.z=.78;islandRim.position.y=-.31;scene.add(islandRim);
const pathPoints=[
  new THREE.Vector3(-5.4,.11,-2.35),new THREE.Vector3(-5.15,.11,-5.0),new THREE.Vector3(-2.1,.11,-6.35),
  new THREE.Vector3(2.1,.11,-6.2),new THREE.Vector3(5.2,.11,-4.1),new THREE.Vector3(5.65,.11,-.55),
  new THREE.Vector3(4.5,.11,3.55),new THREE.Vector3(1.35,.11,5.2),new THREE.Vector3(-2.3,.11,4.95),
  new THREE.Vector3(-5.05,.11,2.45),new THREE.Vector3(-5.4,.11,-2.35)
];
const railPath=new THREE.CatmullRomCurve3(pathPoints,true,'catmullrom',.18);
const railLength=railPath.getLength();
function pathFrame(t){
  const u=(t%1+1)%1,p=railPath.getPointAt(u),tangent=railPath.getTangentAt(u).normalize();
  return {p,tangent,side:new THREE.Vector3(tangent.z,0,-tangent.x).normalize()};
}
const bed=new THREE.Mesh(new THREE.TubeGeometry(railPath,480,.205,12,true),materials.ballast);bed.position.y=-.17;bed.receiveShadow=true;scene.add(bed);
function addRail(sign){
  const pts=[];
  for(let i=0;i<=260;i++){const f=pathFrame(i/260),p=f.p.clone().addScaledVector(f.side,sign*.19);p.y=.16;pts.push(p);}
  const curve=new THREE.CatmullRomCurve3(pts,true,'catmullrom',.12);
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,420,.031,12,true),materials.rail);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  const inner=new THREE.Mesh(new THREE.TubeGeometry(curve,420,.012,8,true),materials.railDark);inner.position.y=-.027;scene.add(inner);
}
addRail(-1);addRail(1);
const sleeperGeo=new THREE.BoxGeometry(.68,.09,.26),plateGeo=new THREE.BoxGeometry(.12,.026,.16);
const plateInstances=new THREE.InstancedMesh(plateGeo,materials.tiePlate,216),plateDummy=new THREE.Object3D();
for(let i=0;i<108;i++){
  const f=pathFrame(i/108),yaw=Math.atan2(f.side.x,f.side.z),s=new THREE.Mesh(sleeperGeo,materials.sleeper);
  s.position.copy(f.p);s.position.y=.095;s.rotation.y=yaw;s.castShadow=true;s.receiveShadow=true;scene.add(s);
  for(let j=0;j<2;j++){const sign=j===0?-1:1;plateDummy.position.copy(f.p).addScaledVector(f.side,sign*.19);plateDummy.position.y=.151;plateDummy.rotation.set(0,yaw,0);plateDummy.updateMatrix();plateInstances.setMatrixAt(i*2+j,plateDummy.matrix);}
}
plateInstances.instanceMatrix.needsUpdate=true;plateInstances.castShadow=true;scene.add(plateInstances);
const stoneGeo=new THREE.DodecahedronGeometry(.055,0),stoneInstances=new THREE.InstancedMesh(stoneGeo,materials.ballast,360),stoneDummy=new THREE.Object3D();
let stoneSeed=151;const stoneRnd=()=>{stoneSeed=(stoneSeed*1664525+1013904223)>>>0;return stoneSeed/4294967296;};
for(let i=0;i<360;i++){const f=pathFrame(stoneRnd()),side=(stoneRnd()>.5?1:-1)*(.29+stoneRnd()*.27);stoneDummy.position.copy(f.p).addScaledVector(f.side,side);stoneDummy.position.y=.025+stoneRnd()*.025;const size=.035+stoneRnd()*.045;stoneDummy.scale.set(size*1.5,size,size);stoneDummy.rotation.set(stoneRnd()*2,stoneRnd()*Math.PI,stoneRnd()*2);stoneDummy.updateMatrix();stoneInstances.setMatrixAt(i,stoneDummy.matrix);}
stoneInstances.instanceMatrix.needsUpdate=true;scene.add(stoneInstances);
function makeSignTexture(label,color='#214b40'){
  const c=document.createElement('canvas');c.width=512;c.height=180;const ctx=c.getContext('2d');
  ctx.fillStyle='#fff4d8';ctx.beginPath();ctx.roundRect(10,10,492,160,24);ctx.fill();
  ctx.fillStyle=color;ctx.font='700 58px Manrope,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,89);
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
const stationLabels=['PRAIRIE','VERGER','RIVIÈRE','DÉPÔT'];
for(let i=0;i<4;i++){
  const frame=pathFrame(STOP_MARKS[i]),g=new THREE.Group();
  g.position.copy(frame.p).addScaledVector(frame.side,i%2===0?1.2:-1.2);g.position.y=.05;g.rotation.y=Math.atan2(frame.tangent.x,frame.tangent.z);
  const platform=new THREE.Mesh(new THREE.BoxGeometry(1.35,.16,2.35),materials.platform);platform.position.y=.02;platform.castShadow=true;platform.receiveShadow=true;g.add(platform);
  const building=new THREE.Mesh(new THREE.BoxGeometry(.82,.76,.72),materials.stationWall);building.position.set(-.32,.48,-.35);building.castShadow=true;g.add(building);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(.68,.42,4),materials.stationRoof);roof.position.set(-.32,.99,-.35);roof.rotation.y=Math.PI/4;roof.castShadow=true;g.add(roof);
  const window1=new THREE.Mesh(new THREE.BoxGeometry(.2,.25,.04),materials.window);window1.position.set(-.32,.52,.025);g.add(window1);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.78,8),materials.trunk);pole.position.set(.37,.5,.55);g.add(pole);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.37),new THREE.MeshBasicMaterial({map:makeSignTexture(stationLabels[i]),transparent:true,side:THREE.DoubleSide}));sign.position.set(.37,.94,.55);sign.rotation.y=Math.PI/2;g.add(sign);
  scene.add(g);
}
function addTree(x,z,scale=1,variant=0){
  const tree=new THREE.Group();tree.position.set(x,0,z);tree.scale.setScalar(scale);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.075,.17,1.05,9),materials.trunk);trunk.position.y=.5;trunk.castShadow=true;trunk.receiveShadow=true;tree.add(trunk);
  if(variant%2===0){
    for(let i=0;i<4;i++){const layer=new THREE.Mesh(new THREE.ConeGeometry(.72-i*.115,.98,9),i%2?materials.leafB:materials.leafA);layer.position.y=.78+i*.43;layer.rotation.y=i*.55;layer.castShadow=true;layer.receiveShadow=true;tree.add(layer);}
  }else{
    const crown=new THREE.Group();crown.position.y=1.42;
    for(let i=0;i<6;i++){const puff=new THREE.Mesh(new THREE.IcosahedronGeometry(.48+(i%3)*.06,1),i%2?materials.leafB:materials.leafA);const a=i*Math.PI*2/6;puff.position.set(Math.cos(a)*.34,(i%2)*.22,Math.sin(a)*.34);puff.castShadow=true;puff.receiveShadow=true;crown.add(puff);}
    tree.add(crown);
  }
  scene.add(tree);return tree;
}
[[-8,-5,.9,0],[-8,2,.8,1],[-7,6,1.05,0],[-3,7,.8,1],[3,7,.92,0],[7,5,.85,1],[8,1,1,0],[8,-5,.86,1],[-3,-8,.9,1],[3,-8,.75,0],[-10,-2,1.2,0],[10,-2,1.15,0],[-10,5,1.25,1],[10,6,1.12,0],[-5,9,.95,1],[5,9,1.05,0],[-11,-7,.9,1],[11,-7,.95,0]].forEach(v=>addTree(...v));
function addBush(x,z,scale=1){const bush=new THREE.Group();for(let i=0;i<4;i++){const part=new THREE.Mesh(new THREE.IcosahedronGeometry(.25,1),i%2?materials.leafA:materials.leafB);part.position.set((i%2)*.23,.18+(i%3)*.04,Math.floor(i/2)*.2);part.scale.setScalar(scale);part.castShadow=true;bush.add(part);}bush.position.set(x,0,z);scene.add(bush);}
[[-6,-6.2],[6,-6.8],[-7.6,4.2],[7.5,3.9],[-2,7.8],[2.5,-7.8]].forEach(([x,z])=>addBush(x,z,.85));
function addHill(x,z,rx,rz,height,color){const hill=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),mat(color,.95));hill.position.set(x,height*.16-.1,z);hill.scale.set(rx,height,rz);hill.castShadow=true;hill.receiveShadow=true;scene.add(hill);}
addHill(-12,-7,4,3,2.8,0xa7c99a);addHill(12,-7,4,3,2.2,0xb7d2a3);addHill(-12,7,5,4,2.7,0x93bd91);addHill(12,8,4,3,2.4,0xa6c99b);
const windmillRotors=[];
const balloonActors=[];
function addWindmill(x,z){
  const windmill=new THREE.Group();
  const tower=new THREE.Mesh(new THREE.CylinderGeometry(.22,.38,1.8,7),materials.stationWall);tower.position.y=.9;tower.castShadow=true;tower.receiveShadow=true;windmill.add(tower);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(.38,.48,7),materials.coral);roof.position.y=1.96;roof.castShadow=true;windmill.add(roof);
  const rotor=new THREE.Group();rotor.position.set(0,2.08,.27);
  for(let i=0;i<4;i++){const blade=new THREE.Mesh(new THREE.BoxGeometry(.14,.92,.07),materials.cream);blade.position.y=.52;blade.rotation.z=i*Math.PI/2;blade.castShadow=true;rotor.add(blade);}
  const hub=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),materials.gold);rotor.add(hub);
  windmill.add(rotor);windmill.position.set(x,0,z);scene.add(windmill);windmillRotors.push(rotor);
}
function addBalloon(x,y,z){
  const group=new THREE.Group();
  const envelope=new THREE.Mesh(new THREE.SphereGeometry(.58,14,12),materials.coral);envelope.scale.set(.84,1.12,.84);envelope.position.y=.78;envelope.castShadow=true;group.add(envelope);
  for(const yy of [.45,.85,1.2]){const band=new THREE.Mesh(new THREE.TorusGeometry(.48,.035,6,20),materials.gold);band.position.y=yy;band.scale.set(.84,1,1);group.add(band);}
  const ropes=new THREE.Group();
  for(const xx of [-.2,.2])for(const zz of [-.16,.16]){const rope=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.48,5),materials.trunk);rope.position.set(xx,.08,zz);ropes.add(rope);}
  group.add(ropes);
  const basket=new THREE.Mesh(new THREE.BoxGeometry(.38,.25,.36),materials.trunk);basket.position.y=-.23;group.add(basket);
  group.position.set(x,y,z);scene.add(group);balloonActors.push({group,baseY:y,phase:x*.7+z});
}
addWindmill(7,-6.5);addBalloon(-7,4.7,-4.2);
function addBox(parent,geometry,material,x,y,z,rx=0,ry=0,rz=0){const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
function makeLocomotive(){
  if(importedLocomotive)return importedLocomotive.clone(true);
  const g=new THREE.Group();g.name='V3 yellow diesel locomotive';g.userData.wheels=[];
  addBox(g,new THREE.BoxGeometry(.92,.24,1.5),materials.engineDark,0,.02,0);
  addBox(g,new THREE.BoxGeometry(.82,.58,.86),materials.engine,0,.48,-.28);
  addBox(g,new THREE.BoxGeometry(.84,.16,.9),materials.white,0,.35,-.28);
  addBox(g,new THREE.BoxGeometry(.86,.075,.92),materials.navy,0,.27,-.28);
  addBox(g,new THREE.BoxGeometry(.78,.74,.66),materials.engine,0,.79,.38);
  addBox(g,new THREE.BoxGeometry(.76,.11,.68),materials.engineDark,0,1.18,.38);
  addBox(g,new THREE.BoxGeometry(.57,.34,.028),materials.window,0,.89,.716);
  addBox(g,new THREE.BoxGeometry(.58,.035,.035),materials.engineDark,0,1.085,.72);
  for(const side of [-1,1]){
    addBox(g,new THREE.BoxGeometry(.028,.28,.37),materials.window,side*.405,.91,.39,0,side*Math.PI/2,0);
    addBox(g,new THREE.BoxGeometry(.035,.44,.58),materials.engineDark,side*.425,.54,-.27,0,side*Math.PI/2,0);
    addBox(g,new THREE.BoxGeometry(.045,.08,.54),materials.white,side*.45,.45,-.27,0,side*Math.PI/2,0);
    for(let i=0;i<5;i++)addBox(g,new THREE.BoxGeometry(.012,.22,.025),materials.metal,side*.452,.56,-.49+i*.105,0,side*Math.PI/2,0);
    for(let i=0;i<3;i++){const grab=addBox(g,new THREE.BoxGeometry(.035,.025,.22),materials.gold,side*.43,.78,.02+i*.12);grab.rotation.z=side*.16;}
  }
  addBox(g,new THREE.BoxGeometry(.92,.12,.14),materials.engineDark,0,.08,.78);
  addBox(g,new THREE.BoxGeometry(.54,.075,.22),materials.metal,0,-.03,.82);
  addBox(g,new THREE.BoxGeometry(.16,.18,.12),materials.navy,0,-.1,.9);
  for(const x of [-.25,.25]){
    const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.055,16),materials.lamp);lamp.rotation.x=Math.PI/2;lamp.position.set(x,.49,.755);g.add(lamp);
    addBox(g,new THREE.BoxGeometry(.12,.035,.04),materials.engineDark,x,.62,.73);
    addBox(g,new THREE.BoxGeometry(.12,.22,.32),materials.engineDark,Math.sign(x)*.39,.18,.42);
  }
  addBox(g,new THREE.BoxGeometry(.48,.12,.03),materials.navy,0,.55,.72);
  const exhaust=addBox(g,new THREE.CylinderGeometry(.075,.09,.24,12),materials.engineDark,-.22,.93,-.42);
  for(const x of [-.2,.2])addBox(g,new THREE.CylinderGeometry(.045,.055,.12,10),materials.metal,x,1.28,.22);
  for(const side of [-1,1])for(let i=0;i<2;i++)addBox(g,new THREE.BoxGeometry(.018,.28,.025),materials.metal,side*.423,.52,-.02+i*.11,0,side*Math.PI/2,0);
  for(const z of [-.49,0,.49]){
    const axle=new THREE.Group();axle.position.set(0,-.16,z);g.add(axle);
    addBox(axle,new THREE.BoxGeometry(.94,.13,.28),materials.navy,0,-.03,0);
    for(const x of [-.19,.19]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.145,.145,.12,20),materials.wheel);wheel.rotation.z=Math.PI/2;wheel.position.set(x,-.08,0);wheel.castShadow=true;axle.add(wheel);g.userData.wheels.push(wheel);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,.132,14),materials.metal);hub.rotation.z=Math.PI/2;hub.position.set(x,-.08,0);axle.add(hub);
    }
  }
  for(const z of [-.82,.82]){addBox(g,new THREE.BoxGeometry(.9,.12,.08),materials.red,0,-.01,z);addBox(g,new THREE.BoxGeometry(.18,.14,.2),materials.engineDark,0,-.09,z+(z>0?.11:-.11));}
  return g;
}
function makeWagon(index){
  const g=new THREE.Group();g.name='V3 rail wagon '+(index+1);g.userData.wheels=[];
  const palette=[materials.navy,materials.engine,materials.red,materials.cream],bodyMaterial=palette[index%palette.length];
  addBox(g,new THREE.BoxGeometry(.9,.16,1.22),materials.engineDark,0,-.04,0);
  addBox(g,new THREE.BoxGeometry(.82,.53,1.12),bodyMaterial,0,.31,0);
  addBox(g,new THREE.BoxGeometry(.84,.07,1.15),materials.metal,0,.61,0);
  addBox(g,new THREE.BoxGeometry(.86,.08,1.16),materials.white,0,.12,0);
  if(index%2===0){
    for(const side of [-1,1])for(let j=0;j<3;j++){
      addBox(g,new THREE.BoxGeometry(.035,.19,.22),materials.window,side*.414,.38,-.34+j*.34,0,side*Math.PI/2,0);
      addBox(g,new THREE.BoxGeometry(.04,.035,.26),materials.engineDark,side*.438,.49,-.34+j*.34,0,side*Math.PI/2,0);
    }
    addBox(g,new THREE.BoxGeometry(.86,.075,.08),materials.navy,0,.22,.02);
  }else{
    addBox(g,new THREE.BoxGeometry(.035,.37,.48),materials.engineDark,.422,.31,0,0,Math.PI/2,0);
    addBox(g,new THREE.BoxGeometry(.04,.04,.5),materials.metal,.444,.31,0,0,Math.PI/2,0);
    for(let j=0;j<4;j++)addBox(g,new THREE.BoxGeometry(.02,.36,.025),materials.metal,.448,.31,-.18+j*.12,0,Math.PI/2,0);
  }
  for(const side of [-1,1]){
    addBox(g,new THREE.BoxGeometry(.045,.27,.045),materials.gold,side*.44,.35,-.48);
    addBox(g,new THREE.BoxGeometry(.045,.27,.045),materials.gold,side*.44,.35,.48);
  }
  for(const z of [-.43,.43]){
    const axle=new THREE.Group();axle.position.set(0,-.12,z);g.add(axle);
    addBox(axle,new THREE.BoxGeometry(.96,.11,.22),materials.navy,0,0,0);
    for(const x of [-.19,.19]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.11,18),materials.wheel);wheel.rotation.z=Math.PI/2;wheel.position.set(x,-.07,0);wheel.castShadow=true;axle.add(wheel);g.userData.wheels.push(wheel);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.12,12),materials.metal);hub.rotation.z=Math.PI/2;hub.position.set(x,-.07,0);axle.add(hub);
    }
  }
  for(const z of [-.66,.66])addBox(g,new THREE.BoxGeometry(.76,.09,.07),materials.red,0,-.01,z);
  return g;
}
function rebuildTrain(){trainCars.forEach(c=>scene.remove(c));trainCars=[];const engine=makeLocomotive();scene.add(engine);trainCars.push(engine);for(let i=0;i<Math.min(1+state.wagons,5);i++){const wagon=makeWagon(i);scene.add(wagon);trainCars.push(wagon);}}
rebuildTrain();

// Optional exported GLB: if present, it replaces the procedural locomotive.
// The fallback keeps the game fully playable when no external asset is installed.
new GLTFLoader().load('./assets/loopline-locomotive.glb',(gltf)=>{
  const model=gltf.scene;
  const bounds=new THREE.Box3().setFromObject(model);
  const size=bounds.getSize(new THREE.Vector3());
  const center=bounds.getCenter(new THREE.Vector3());
  if(size.x>0 && size.y>0 && size.z>0){
    const target=new THREE.Vector3(.82,.96,1.22);
    const scale=Math.min(target.x/size.x,target.y/size.y,target.z/size.z);
    model.scale.setScalar(scale);
    model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
    model.traverse((object)=>{
      if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}
    });
    importedLocomotive=model;
    rebuildTrain();
  }
},undefined,()=>{ /* no optional GLB: keep the built-in locomotive */ });

const floatingEffects=[];
function addDeliveryPop(t,amount,perfect=false){
  const frame=pathFrame(t),g=new THREE.Group();
  const dot=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),(perfect?materials.gold:materials.lamp).clone());dot.position.y=.28;g.add(dot);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.24,.035,6,24),(perfect?materials.gold:materials.cream).clone());ring.position.y=.28;g.add(ring);
  const tagCanvas=document.createElement('canvas');tagCanvas.width=384;tagCanvas.height=112;
  const tagCtx=tagCanvas.getContext('2d');
  tagCtx.fillStyle=perfect?'#f2bf65':'#fff4d8';tagCtx.beginPath();tagCtx.roundRect(8,8,368,96,26);tagCtx.fill();
  tagCtx.fillStyle='#21483c';tagCtx.font='700 54px Manrope,sans-serif';tagCtx.textAlign='center';tagCtx.textBaseline='middle';
  tagCtx.fillText('+'+Math.round(amount)+' ¢',192,57);
  const tagTexture=new THREE.CanvasTexture(tagCanvas);tagTexture.colorSpace=THREE.SRGBColorSpace;
  const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:tagTexture,transparent:true,depthWrite:false}));
  tag.position.y=1.08;tag.scale.set(1.3,.38,1);g.add(tag);
  g.position.copy(frame.p);scene.add(g);floatingEffects.push({group:g,born:performance.now(),duration:900});
}
function playTone(freq=520,duration=.08){
  if(state.muted)return;
  try{audioContext||=new(window.AudioContext||window.webkitAudioContext)();if(audioContext.state==='suspended')audioContext.resume();const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(.055,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+duration);}catch{}
}
function showToast(message){const node=$('toast');node.textContent=message;node.classList.add('show');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>node.classList.remove('show'),1750);}
function save(){try{state.started=started;localStorage.setItem(SAVE_KEY,JSON.stringify(state));lastSaved=performance.now();}catch{}}
function upgradeCost(type){if(type==='speed')return Math.round(45*Math.pow(1.55,state.speed));if(type==='wagon')return Math.round(65*Math.pow(1.66,state.wagons));return Math.round(90*Math.pow(1.75,state.signals));}
function buyUpgrade(type){
  const key=type==='speed'?'speed':type==='wagon'?'wagons':'signals',cost=upgradeCost(type);
  if(type==='wagon'&&state.wagons>=4){showToast('Tous les wagons sont déjà attachés.');return;}
  if(state.credits<cost){showToast('Encore quelques livraisons pour financer ça !');return;}
  state.credits-=cost;state[key]++;if(type==='wagon')rebuildTrain();
  playTone(type==='speed'?620:type==='wagon'?430:760,.12);
  showToast(type==='speed'?'LOCOMOTIVE AMÉLIORÉE !':type==='wagon'?'NOUVEAU WAGON ATTACHÉ !':'SIGNALISATION OPTIMISÉE !');
  save();renderHud();
}
const missions=[
  {title:'Première tournée',copy:'Effectue 3 tours complets pour valider ton contrat.',target:3,reward:120,kind:'laps'},
  {title:'La gare est pleine',copy:'Livre 12 voyageurs pour remplir ce contrat.',target:12,reward:150,kind:'deliveries'},
  {title:'Départ parfait',copy:'Réussis 3 boosts dans la zone verte.',target:3,reward:180,kind:'perfects'},
  {title:'Chef de ligne',copy:'Effectue 6 nouveaux tours sans perdre le rythme.',target:6,reward:260,kind:'laps'}
];
function currentMission(){return missions[state.missionsCompleted%missions.length];}
function missionValue(m){return m.kind==='laps'?state.laps:m.kind==='deliveries'?state.deliveries:state.perfects;}
function checkMission(){const m=currentMission();if(missionValue(m)>=m.target){state.credits+=m.reward;state.totalCoins+=m.reward;state.missionsCompleted++;playTone(820,.2);showToast('CONTRAT RÉUSSI  +'+m.reward+' ¢');save();}}
function handleStop(index){
  const base=8+state.wagons*3+state.signals*4+state.stars*8,reward=Math.round(base*(1+state.signals*.08+state.stars*.12)),delivered=1+state.wagons;
  state.credits+=reward;state.totalCoins+=reward;state.passengers+=delivered;state.deliveries+=delivered;
  if(index===0&&distance>1){state.laps++;state.bestLaps=Math.max(state.bestLaps,state.laps);showToast('TOUR COMPLET  +'+reward+' ¢');playTone(600,.09);}
  else{showToast(stationLabels[index]+'  +'+reward+' ¢');playTone(360+index*90,.07);}
  addDeliveryPop(STOP_MARKS[index],reward);checkMission();save();renderHud();
}
function doBoost(){
  const now=performance.now();if(now<boostCooldownUntil||paused||!started)return;
  const phase=((now/1000)*.34)%1,perfect=phase>=.42&&phase<=.60;
  if(perfect){
    state.combo=Math.min(99,state.combo+1);state.perfects++;
    const bonus=18+state.combo*5+state.stars*7;state.credits+=bonus;state.totalCoins+=bonus;boostUntil=now+7200;
    showToast('BOOST PARFAIT  +'+bonus+' ¢  ·  COMBO ×'+(state.combo+1));playTone(920,.14);addDeliveryPop(distance%1,bonus,true);
  }else{state.combo=0;boostUntil=now+4300;showToast('BOOST ACTIVÉ  ·  BIEN JOUÉ !');playTone(520,.1);}
  boostCooldownUntil=now+4800;checkMission();save();renderHud();
}
function doPrestige(){
  if(state.laps<12)return;
  const earned=1+Math.floor(state.laps/12);
  if(!window.confirm('Créer une nouvelle ligne ? Tu gardes tes étoiles, mais tes crédits, tours et améliorations repartent à zéro.'))return;
  state.stars+=earned;state.credits=45;state.laps=0;state.speed=0;state.wagons=0;state.signals=0;state.passengers=0;state.deliveries=0;state.perfects=0;state.combo=0;state.missionsCompleted=0;
  distance=0;stationPointer=0;nextStopAt=STOP_MARKS[0];rebuildTrain();save();renderHud();showToast('NOUVELLE LIGNE OUVERTE  +'+earned+' ✦');playTone(740,.2);
}
function renderHud(){
  const level=Math.max(1,Math.floor(state.totalCoins/450)+1);$('level').textContent=level.toString();
  $('credits').textContent=Math.floor(state.credits).toLocaleString('fr-FR');$('stars').textContent=state.stars.toLocaleString('fr-FR');$('laps').textContent=state.laps.toString();$('passengers').textContent=state.passengers.toLocaleString('fr-FR');$('combo').textContent='×'+(state.combo+1);
  $('speed-level').textContent=state.speed;$('wagon-level').textContent=state.wagons;$('signal-level').textContent=state.signals;
  $('speed-cost').textContent=state.speed>=12?'MAX':upgradeCost('speed').toLocaleString('fr-FR');$('wagon-cost').textContent=state.wagons>=4?'MAX':upgradeCost('wagon').toLocaleString('fr-FR');$('signal-cost').textContent=upgradeCost('signal').toLocaleString('fr-FR');
  document.querySelector('[data-upgrade="speed"]').disabled=state.speed>=12||state.credits<upgradeCost('speed');document.querySelector('[data-upgrade="wagon"]').disabled=state.wagons>=4||state.credits<upgradeCost('wagon');document.querySelector('[data-upgrade="signal"]').disabled=state.credits<upgradeCost('signal');
  $('best-laps').textContent=state.bestLaps+' TOURS';$('deliveries').textContent=state.deliveries.toLocaleString('fr-FR');const m=currentMission(),value=missionValue(m);
  $('mission-title').textContent=m.title;$('mission-copy').textContent=m.copy;$('mission-count').textContent=Math.min(value,m.target)+' / '+m.target;$('mission-bar').style.width=Math.min(100,(value/m.target)*100)+'%';$('mission-reward').textContent='+'+m.reward+' ¢';$('new-line-button').hidden=state.laps<12;
  $('sound-button').textContent=state.muted?'♪':'♫';$('sound-button').setAttribute('aria-label',state.muted?'Activer le son':'Couper le son');
}
function setPaused(value){paused=value;$('pause-overlay').hidden=!paused;$('pause-symbol').textContent=paused?'▶':'Ⅱ';$('pause-label').textContent=paused?'REPRENDRE':'PAUSE';$('status-label').textContent=paused?'HALTE AU DÉPÔT':'LE TRAIN EST EN ROUTE';}
document.querySelectorAll('[data-upgrade]').forEach(button=>button.addEventListener('click',()=>buyUpgrade(button.dataset.upgrade)));
$('boost-button').addEventListener('click',doBoost);
$('start-button').addEventListener('click',()=>{started=true;state.started=true;$('start-overlay').hidden=true;setPaused(false);playTone(540,.1);save();});
$('pause-button').addEventListener('click',()=>{if(started)setPaused(!paused);});
$('resume-button').addEventListener('click',()=>setPaused(false));
$('sound-button').addEventListener('click',()=>{state.muted=!state.muted;renderHud();save();if(!state.muted)playTone(650,.1);});
$('reset-button').addEventListener('click',()=>{if(!window.confirm('Recommencer la partie depuis le début ? La sauvegarde locale sera effacée.'))return;state=freshState();distance=0;stationPointer=0;nextStopAt=STOP_MARKS[0];started=false;boostUntil=0;boostCooldownUntil=0;rebuildTrain();setPaused(false);$('start-overlay').hidden=false;save();renderHud();});
$('new-line-button').addEventListener('click',doPrestige);
window.addEventListener('keydown',event=>{if(event.code==='Space'){event.preventDefault();doBoost();}if(event.key.toLowerCase()==='p'&&started)setPaused(!paused);if(event.key.toLowerCase()==='m')$('sound-button').click();if(event.key==='Escape'&&paused)setPaused(false);});
function setTrainPositions(){
  const progress=((distance%1)+1)%1,spacing=1.55/railLength;
  trainCars.forEach((car,i)=>{const t=(progress-i*spacing+1)%1,frame=pathFrame(t);car.position.copy(frame.p);car.position.y=.34;car.lookAt(frame.p.clone().add(new THREE.Vector3(frame.tangent.x,0,frame.tangent.z)));const wheelSpin=distance*railLength/.145;car.userData.wheels?.forEach(wheel=>{wheel.rotation.x=wheelSpin;});});
}
function updateEffects(now){
  for(let i=floatingEffects.length-1;i>=0;i--){
    const effect=floatingEffects[i],p=(now-effect.born)/effect.duration;
    if(p>=1){scene.remove(effect.group);floatingEffects.splice(i,1);continue;}
    effect.group.position.y=.25+p*1.2;effect.group.scale.setScalar(1+p*.65);
    effect.group.children.forEach(child=>{child.material.transparent=true;child.material.opacity=1-p;});
  }
}
function updateMeter(now){
  const phase=((now/1000)*.34)%1;$('meter-needle').style.left=(phase*100)+'%';
  $('next-stop').textContent=stationLabels[stationPointer]||stationLabels[0];
  const travelSpeed=.034*(1+state.speed*.115+state.stars*.12)*(now<boostUntil?2.05:1);
  const seconds=Math.max(1,Math.ceil((nextStopAt-distance)/Math.max(.001,travelSpeed)));
  $('next-stop-distance').textContent=seconds+' s';
  const ready=phase>=.42&&phase<=.60;$('boost-hint').textContent=now<boostCooldownUntil?'RECHARGE…':ready?'ZONE PARFAITE !':'VISE LA ZONE VERTE';
  $('boost-button').disabled=now<boostCooldownUntil||paused||!started;
  $('boost-button').classList.toggle('boost-active',now<boostUntil);
}
function animate(now){
  requestAnimationFrame(animate);if(!lastFrame)lastFrame=now;const dt=Math.min(.05,(now-lastFrame)/1000);lastFrame=now;
  if(started&&!paused){
    const speed=.034*(1+state.speed*.115+state.stars*.12)*(now<boostUntil?2.05:1);distance+=speed*dt;
    while(distance>=nextStopAt){
      handleStop(stationPointer);stationPointer=(stationPointer+1)%STOP_MARKS.length;
      nextStopAt=stationPointer===0?Math.floor(nextStopAt)+1+STOP_MARKS[0]:Math.floor(nextStopAt)+STOP_MARKS[stationPointer];
    }
  }
  setTrainPositions();updateEffects(now);windmillRotors.forEach(rotor=>{rotor.rotation.z+=dt*.32;});balloonActors.forEach(actor=>{actor.group.position.y=actor.baseY+Math.sin(now/1450+actor.phase)*.13;});updateMeter(now);if(now-lastSaved>5000)save();renderer.render(scene,camera);
}
requestAnimationFrame(animate);
function resize(){camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();renderer.setSize(window.innerWidth,window.innerHeight);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));}
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started&&!paused)setPaused(true);});
renderHud();if(started)$('start-overlay').hidden=true;
