import assert from 'node:assert/strict';
import { createState, load, save } from '../src/core/state.js';
import { setHelm, step, plotCourse } from '../src/sim/navigation.js';
import { vessels, condition, blocksVesselMotion, tickContacts, hitVessel } from '../src/sim/vessels.js';
import { stepTraffic } from '../src/sim/traffic.js';
import { mapOf } from '../src/maps/index.js';
import { goTo } from '../src/sim/dev.js';
// Agua abierta al oeste del lago (el este lo ocupan los embarcaderos de Puerto Marea).
const fresh=()=>{const s=createState('lochMorag');Object.assign(s.boat,{x:-30,z:0,heading:0});return s;};
const run=(s,n=20)=>{for(let i=0;i<n;i++)step(s,.05);};
export const helmChecks=[
 ['teclas sustituyen el rumbo, aceleran y sueltan con inercia',()=>{
  const s=fresh();assert(plotCourse(s,-25,0).ok);setHelm(s,1,0);assert.equal(s.boat.course,null);
  run(s);assert(s.boat.x>-30 && s.boat.speed>1);const speed=s.boat.speed;
  setHelm(s);run(s);assert(s.boat.speed<speed);assert.equal(s.boat.helm,null);
 }],
 ['espacio aumenta la velocidad y el timón cambia de dirección',()=>{
  const a=fresh(),b=fresh();setHelm(a,1,0);setHelm(b,1,0,true);run(a);run(b);
  assert(b.boat.speed>a.boat.speed);setHelm(a,0,1);run(a,10);assert(a.boat.heading>0);
 }],
 ['marcha atrás y pasos grandes respetan tierra y muelles',()=>{
  const s=fresh();setHelm(s,-1,0);run(s);assert(s.boat.x<-30);
  setHelm(s,1,0,true);for(let i=0;i<100;i++) {step(s,.4);assert(mapOf(s).navigable(s.boat.x,s.boat.z));}
 }],
 ['no mueve durante prólogo o atraque; un salto elimina teclas mantenidas',()=>{
  const s=fresh();s.docked='portDun';setHelm(s,1,1,true);run(s);assert.equal(s.boat.x,-30);
  s.docked=null;s.intro={stage:'talk'};setHelm(s,1,0);run(s);assert.equal(s.boat.x,-30);
  s.intro=null;setHelm(s,1,0);goTo(s,'lochMorag','villa:portDun');assert.equal(s.boat.helm,null);
 }]
];
export const collisionChecks=[
 ['un contacto quita solo un bloque y separarse permite otro golpe',()=>{
  const s=fresh(),v=vessels(s)[0];s.boat.x=v.x+7;s.boat.z=v.z;s.boat.speed=9;
  assert(blocksVesselMotion(s,v.x,v.z));assert.equal(condition(s,v).hp,v.hp-1);
  for(let i=0;i<30;i++){s.boat.speed=9;blocksVesselMotion(s,v.x,v.z);}
  assert.equal(condition(s,v).hp,v.hp-1);
  s.boat.x=v.x+20;tickContacts(s,.05);s.boat.speed=9;
  assert(blocksVesselMotion(s,v.x,v.z));assert.equal(condition(s,v).hp,v.hp-2);
 }],
 ['los cascos atracados también reciben daño y el queche tiene más bloques',()=>{
  const s=fresh(),all=vessels(s),small=all.find(v=>!v.moving),large=all.find(v=>v.rig==='queche');
  assert(large.hp>small.hp);s.boat.x=large.x+large.t[0]*15;s.boat.z=large.z+large.t[1]*15;s.boat.speed=14;
  assert(blocksVesselMotion(s,large.x,large.z));assert.equal(condition(s,large).hp,large.hp-1);
 }],
 ['no daña por reposar y permite salir del solapamiento',()=>{
  const s=fresh(),v=vessels(s)[0];s.boat.x=v.x;s.boat.z=v.z;s.boat.speed=0;
  blocksVesselMotion(s,v.x,v.z);assert.equal(condition(s,v).hp,v.hp);
  assert.equal(blocksVesselMotion(s,v.x-20,v.z),false);
 }],
 ['cero bloques inmoviliza el tráfico y el daño persiste como JSON',()=>{
  const s=fresh();stepTraffic(s,.05);const v=vessels(s)[0];
  for(let i=0;i<v.hp+4;i++)hitVessel(s,v);assert.equal(condition(s,v).hp,0);
  const phase=s.traffic[0].phase;stepTraffic(s,1);assert.equal(s.traffic[0].phase,phase);
  const copy=JSON.parse(JSON.stringify(s));assert.deepEqual(copy.vesselDamage,s.vesselDamage);
 }],
 ['cargar conserva vida pero libera controles y contactos',()=>{
  const original=globalThis.localStorage;let saved;
  globalThis.localStorage={setItem:(k,v)=>saved=v,getItem:()=>saved};
  try{const s=fresh(),v=vessels(s)[0];hitVessel(s,v);setHelm(s,1,0,true);s.vesselContacts=[v.id];save(s);
   const restored=load();assert.equal(condition(restored,v).hp,v.hp-1);assert.equal(restored.boat.helm,null);assert.deepEqual(restored.vesselContacts,[]);
  }finally{if(original===undefined)delete globalThis.localStorage;else globalThis.localStorage=original;}
 }]
];
