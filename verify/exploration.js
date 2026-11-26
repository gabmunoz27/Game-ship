import assert from 'node:assert/strict';
import { createState, save, load } from '../src/core/state.js';
import { mapOf, MAPS } from '../src/maps/index.js';
import { surface, pedestrianObstacles, obstructed } from '../src/maps/exploration.js';
import { leaveBoat, board, canBoard, setWalking, jump, stepExplorer } from '../src/sim/exploration.js';
import { step, plotCourse, setHelm } from '../src/sim/navigation.js';
import { cross } from '../src/sim/travel.js';
function docked() {
  const s=createState('lochMorag'),p=mapOf(s).portOf('portDun');
  Object.assign(s.boat,{x:p.berth[0],z:p.berth[1],heading:p.berthHeading});s.docked='portDun';leaveBoat(s);return s;
}
// Mapa sintético sin obstáculos: aísla contacto con pendientes de decoraciones y puertos.
function slopeTest(fn, height=x=>4-x*.9) {
  const id='slopeRegression';
  MAPS[id]={id,SIZE:{w:100,d:100},ports:[],pedestrianObstacles:[],height,
    explorationSurface:(x,z)=>({y:height(x,z),swimming:false})};
  const s=createState('lochMorag');s.map=id;
  s.explorer={active:true,x:0,z:0,y:height(0,0),vy:0,heading:0,grounded:true,swimming:false,speed:0,input:{x:1,z:0,run:false}};
  try{fn(s);}finally{delete MAPS[id];}
}
export const explorationChecks=[
 ['bajar pendientes caminando/corriendo conserva apoyo y permite saltar en cualquier cuadro',()=>{
   for(const dt of [1/144,1/60,1/30,.1])for(const run of [false,true])slopeTest(s=>{
     s.explorer.input.run=run;
     for(let i=0;i<20;i++){
       stepExplorer(s,dt);const p=s.explorer;
       assert(p.grounded,`sin apoyo dt=${dt} run=${run} cuadro=${i}`);
       assert(Math.abs(p.y-mapOf(s).height(p.x,p.z))<1e-8);
       const copy=structuredClone(s);assert(jump(copy));stepExplorer(copy,dt);
       assert(!copy.explorer.grounded);assert(copy.explorer.vy>0);assert(!jump(copy));
     }
   });
 }],
 ['un borde alto provoca caída real, sin pegar los pies al piso ni habilitar salto aéreo',()=>{
   slopeTest(s=>{stepExplorer(s,.2);assert(!s.explorer.grounded);assert(s.explorer.y>0);assert(!jump(s));
     setWalking(s,0,0);stepExplorer(s,1);assert(s.explorer.grounded);assert.equal(s.explorer.y,0);
   },x=>x<.3?3:0);
 }],
 ['los muelles de todos los mapas permiten desembarcar y volver',()=>{
   for(const map of Object.values(MAPS)) for(const port of map.ports) {
     const s=createState('lochMorag');s.map=map.id;s.docked=port.village;
     Object.assign(s.boat,{x:port.berth[0],z:port.berth[1]});
     assert(leaveBoat(s));assert(!s.explorer.swimming);assert(canBoard(s));assert(board(s));
   }
 }],
 ['desembarcar al muelle y volver al barco sin moverlo',()=>{
   const s=docked(),p=s.explorer;assert(p.active);assert(!p.swimming);assert.equal(p.y,mapOf(s).portOf('portDun').deckHeight??.78);assert.equal(s.docked,null);assert(canBoard(s));
   const b=JSON.stringify(s.boat);setHelm(s,1,1,true);step(s,2);assert.equal(JSON.stringify(s.boat),b);
   assert(!plotCourse(s,0,0).ok);assert(!cross(s,'pasoPiedras').ok);assert(board(s));assert(!p.active);
 }],
 ['caminar, correr y normalizar las diagonales',()=>{
   const a=docked(),b=docked(),p=mapOf(a).portOf('portDun');
   setWalking(a,...p.n);setWalking(b,...p.n,true);stepExplorer(a,.5);stepExplorer(b,.5);
   assert(Math.hypot(b.explorer.x-a.explorer.x,b.explorer.z-a.explorer.z)>.9);
   setWalking(a,1,1);assert(Math.abs(Math.hypot(a.explorer.input.x,a.explorer.input.z)-1)<1e-8);
 }],
 ['saltar con gravedad sin salto infinito',()=>{
   const s=docked(),y=s.explorer.y;assert(jump(s));assert(!jump(s));stepExplorer(s,.2);assert(s.explorer.y>y+.5);
   stepExplorer(s,1);assert.equal(s.explorer.y,y);assert(s.explorer.grounded);
 }],
 ['nadar, salir por la playa y regresar al agua',()=>{
   const s=createState('lochMorag'),m=mapOf(s),port=m.portOf('portDun');leaveBoat(s);assert(s.explorer.swimming);assert(!jump(s));
   // Playa despejada a la derecha del muelle, con entrada gradual.
   const p=s.explorer; p.x=port.shore[0]+port.t[0]*10-port.n[0]*5;p.z=port.shore[1]+port.t[1]*10-port.n[1]*5;
   p.y=-.55;p.swimming=true;setWalking(s,...port.n);stepExplorer(s,5);assert(!p.swimming);assert(p.y>=0);
   setWalking(s,-port.n[0],-port.n[1]);stepExplorer(s,6);assert(p.swimming);assert.equal(p.y,-.55);
 }],
 ['casas sólidas y límites del mapa',()=>{
   const s=docked(),m=mapOf(s),obs=pedestrianObstacles(m),o=obs[0];assert(obstructed(m,obs,o.x,o.z,m.height(o.x,o.z)));
   assert(obstructed(m,obs,m.SIZE.w,0,0));
   const p=s.explorer;
   const r=Math.max(o.w,o.d)/2+1.5;for(let a=0;a<Math.PI*2;a+=.2) {p.x=o.x+Math.cos(a)*r;p.z=o.z+Math.sin(a)*r;p.y=surface(m,p.x,p.z).y;if(!obstructed(m,obs,p.x,p.z,p.y))break;}
   assert(!obstructed(m,obs,p.x,p.z,p.y));setWalking(s,o.x-p.x,o.z-p.z,true);stepExplorer(s,2);
   assert(!obstructed(m,obs,p.x,p.z,p.y));
 }],
 ['no subir desde lejos ni salir durante el prólogo',()=>{
   const s=docked();s.explorer.x+=50;assert(!board(s));
   s.explorer.active=false;s.intro={stage:'arrival'};assert(!leaveBoat(s));
 }],
 ['guardar posición del personaje pero soltar los controles al cargar',()=>{
   const s=docked();setWalking(s,1,0,true);const old=globalThis.localStorage;let stored;
   globalThis.localStorage={setItem:(k,v)=>stored=v,getItem:()=>stored};
   try{save(s);const loaded=load();assert(loaded.explorer.active);assert.equal(loaded.explorer.x,s.explorer.x);assert.equal(loaded.explorer.input.x,0);}
   finally{if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old;}
 }]
];
