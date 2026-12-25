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
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));renderer.setSize(window.innerWidth,window.innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();scene.background=new THREE.Color(0xd6e8d5);scene.fog=new THREE.Fog(0xd6e8d5,23,48);
const camera=new THREE.PerspectiveCamera(35,window.innerWidth/window.innerHeight,.1,100);camera.position.set(12.8,15.2,17.5);camera.lookAt(0,.3,0);
scene.add(new THREE.HemisphereLight(0xfff8df,0x65836c,2));
const sun=new THREE.DirectionalLight(0xfff2d5,3.2);sun.position.set(-7,15,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-13;sun.shadow.camera.right=13;sun.shadow.camera.top=13;sun.shadow.camera.bottom=-13;sun.shadow.bias=-.00025;scene.add(sun);
const mat=(color,roughness=.82,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const materials={
  ground:mat(0x9bc68f),darkGrass:mat(0x77a97b),rail:mat(0x566d6b,.42,.55),sleeper:mat(0x755b49),
  platform:mat(0xe4d9b8),stationWall:mat(0xffe6bb),stationRoof:mat(0x287a61),
  window:new THREE.MeshStandardMaterial({color:0x8bc4c1,roughness:.25,metalness:.1,emissive:0x173b38,emissiveIntensity:.3}),
  trunk:mat(0x765844),leafA:mat(0x4a986d),leafB:mat(0x7dbb77),
  gold:new THREE.MeshStandardMaterial({color:0xf2bf65,roughness:.4,metalness:.22,emissive:0x7d4a0b,emissiveIntensity:.12}),
  engine:mat(0x40a984,.42,.08),engineDark:mat(0x1d5448,.5,.08),cream:mat(0xffe8c4,.46),
  coral:mat(0xef8d70,.5),wheel:mat(0x253d3b,.35,.2),chimney:mat(0x31564f,.38,.2),
  lamp:new THREE.MeshStandardMaterial({color:0xffe3a1,emissive:0xffa93f,emissiveIntensity:1.3})
};
const ground=new THREE.Mesh(new THREE.PlaneGeometry(80,80),materials.ground);ground.rotation.x=-Math.PI/2;ground.position.y=-.17;ground.receiveShadow=true;scene.add(ground);
const island=new THREE.Mesh(new THREE.CylinderGeometry(8.7,9.1,.34,64),materials.darkGrass);island.position.y=-.05;island.scale.z=.78;island.receiveShadow=true;scene.add(island);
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
function addRail(sign){
  const pts=[];
  for(let i=0;i<=220;i++){const f=pathFrame(i/220),p=f.p.clone().addScaledVector(f.side,sign*.19);p.y=.16;pts.push(p);}
  const curve=new THREE.CatmullRomCurve3(pts,true,'catmullrom',.12);
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,360,.055,8,true),materials.rail);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
}
addRail(-1);addRail(1);
const sleeperGeo=new THREE.BoxGeometry(.52,.085,.31);
for(let i=0;i<92;i++){const f=pathFrame(i/92),s=new THREE.Mesh(sleeperGeo,materials.sleeper);s.position.copy(f.p);s.position.y=.1;s.rotation.y=Math.atan2(f.side.x,f.side.z);s.castShadow=true;s.receiveShadow=true;scene.add(s);}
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
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.09,.15,.65,7),materials.trunk);trunk.position.y=.32;trunk.castShadow=true;tree.add(trunk);
  for(let i=0;i<3;i++){const cone=new THREE.Mesh(new THREE.ConeGeometry(.52-i*.08,.84,7),variant%2?materials.leafB:materials.leafA);cone.position.y=.75+i*.38;cone.castShadow=true;tree.add(cone);}
  scene.add(tree);
}
[[-8,-5,.9,0],[-8,2,.8,1],[-7,6,1.05,0],[-3,7,.8,1],[3,7,.92,0],[7,5,.85,1],[8,1,1,0],[8,-5,.86,1],[-3,-8,.9,1],[3,-8,.75,0]].forEach(v=>addTree(...v));
function addHill(x,z,rx,rz,height,color){const hill=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),mat(color));hill.position.set(x,height*.16-.1,z);hill.scale.set(rx,height,rz);hill.castShadow=true;hill.receiveShadow=true;scene.add(hill);}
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
function makeLocomotive(){
  if(importedLocomotive) return importedLocomotive.clone(true);
  const g=new THREE.Group();
  const under=new THREE.Mesh(new THREE.BoxGeometry(.86,.2,1.26),materials.engineDark);under.position.y=-.12;g.add(under);
  const body=new THREE.Mesh(new THREE.BoxGeometry(.82,.47,1.22),materials.engine);body.position.y=.19;body.castShadow=true;g.add(body);
  const hood=new THREE.Mesh(new THREE.BoxGeometry(.72,.31,.52),materials.coral);hood.position.set(0,.35,.37);hood.castShadow=true;g.add(hood);
  const cab=new THREE.Mesh(new THREE.BoxGeometry(.67,.62,.5),materials.cream);cab.position.set(0,.58,-.32);cab.castShadow=true;g.add(cab);
  const cabFront=new THREE.Mesh(new THREE.BoxGeometry(.51,.32,.035),materials.window);cabFront.position.set(0,.67,-.064);g.add(cabFront);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(.77,.12,.59),materials.engineDark);roof.position.set(0,.92,-.32);roof.castShadow=true;g.add(roof);
  const chimney=new THREE.Mesh(new THREE.CylinderGeometry(.105,.14,.3,9),materials.chimney);chimney.position.set(0,.67,.39);chimney.castShadow=true;g.add(chimney);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.17,.14,.07,9),materials.gold);cap.position.set(0,.84,.39);g.add(cap);
  const frontLight=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),materials.lamp);frontLight.position.set(0,.37,.66);g.add(frontLight);
  const bumper=new THREE.Mesh(new THREE.BoxGeometry(.9,.13,.12),materials.engineDark);bumper.position.set(0,-.05,.66);g.add(bumper);
  for(const x of [-.36,.36])for(const z of [-.42,.42]){
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.12,12),materials.wheel);wheel.rotation.z=Math.PI/2;wheel.position.set(x,-.17,z);wheel.castShadow=true;g.add(wheel);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.13,10),materials.gold);hub.rotation.z=Math.PI/2;hub.position.set(x,-.17,z);g.add(hub);
  }
  return g;
}
function makeWagon(index){
  const g=new THREE.Group(),base=new THREE.Mesh(new THREE.BoxGeometry(.8,.19,1.15),materials.engineDark);base.position.y=-.1;g.add(base);
  const palette=[materials.coral,materials.gold,materials.cream,materials.engine],box=new THREE.Mesh(new THREE.BoxGeometry(.77,.46,1.05),palette[index%palette.length]);box.position.y=.22;box.castShadow=true;g.add(box);
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(.79,.08,1.08),materials.engineDark);stripe.position.y=.34;g.add(stripe);
  for(const x of [-.34,.34])for(const z of [-.38,.38]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.11,10),materials.wheel);wheel.rotation.z=Math.PI/2;wheel.position.set(x,-.16,z);wheel.castShadow=true;g.add(wheel);}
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
  trainCars.forEach((car,i)=>{const t=(progress-i*spacing+1)%1,frame=pathFrame(t);car.position.copy(frame.p);car.position.y=.34;car.lookAt(frame.p.clone().add(new THREE.Vector3(frame.tangent.x,0,frame.tangent.z)));});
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
