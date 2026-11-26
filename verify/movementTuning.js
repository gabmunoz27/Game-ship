import assert from 'node:assert/strict';
import { Box3, Mesh, BoxGeometry, MeshBasicMaterial, Vector3 } from 'three';
import { WALK_SPEED, RUN_SPEED, PLAYER_HEIGHT } from '../src/core/movement.js';
import { createRoomState } from '../src/sim/testRoom.js';
import { setWalking, stepExplorer } from '../src/sim/exploration.js';
import { MAPS } from '../src/maps/index.js';
import { villageLayout } from '../src/maps/puertoMarea.js';
import { makeHouse } from '../src/world/houseKit.js';
import { houseBounds, propFits } from '../src/world/propPlacement.js';
export const movementChecks=[
 ['60 y 120 Hz recorren la misma distancia al acelerar y detenerse',()=>{
   const states=[60,120].map(hz=>{
     const s=createRoomState();setWalking(s,1,0);
     for(let i=0;i<hz;i++)stepExplorer(s,1/hz);
     assert(s.explorer.vx>WALK_SPEED*.99);setWalking(s);
     for(let i=0;i<hz;i++)stepExplorer(s,1/hz);
     assert(s.explorer.vx<.001);return s;
   });
   assert(Math.abs(states[0].explorer.x-states[1].explorer.x)<1e-8);
   assert.equal(WALK_SPEED,PLAYER_HEIGHT*1.7);assert.equal(RUN_SPEED,PLAYER_HEIGHT*3.2);
 }],
 ['arranque progresivo y reversión con inercia, sin atravesar paredes',()=>{
   const s=createRoomState();setWalking(s,1,0,true);stepExplorer(s,.01);
   assert(s.explorer.vx>0&&s.explorer.vx<RUN_SPEED*.2);
   for(let i=0;i<60;i++)stepExplorer(s,1/60);
   setWalking(s,-1,0);stepExplorer(s,.01);assert(s.explorer.vx>0);
   for(let i=0;i<480;i++)stepExplorer(s,1/60);
   assert(s.explorer.x>=-11.2);assert.equal(s.explorer.vx,0);
 }],
 ['cajas completas de casas incluyen anexos y aleros; accesorios dentro del margen se rechazan',()=>{
   const houses=villageLayout(MAPS.lochMorag).houses.map(h=>{
     const m=makeHouse(h);m.position.set(h.x,h.y,h.z);m.rotation.y=h.yaw;return m;
   });
   const bounds=houseBounds(houses);
   for(let i=0;i<houses.length;i++){
     const raw=new Box3().setFromObject(houses[i],true);
     assert(Math.abs(raw.min.x-bounds[i].min.x-1.2)<1e-8);
     const prop=new Mesh(new BoxGeometry(.2,3,.2),new MeshBasicMaterial());
     prop.position.copy(raw.getCenter(new Vector3()));assert(!propFits(prop,bounds));
     prop.position.set(raw.max.x+.8,(raw.min.y+raw.max.y)/2,raw.max.z);assert(!propFits(prop,[bounds[i]]));
     prop.position.x=raw.max.x+2;assert(propFits(prop,[bounds[i]]));
   }
 }]
];
