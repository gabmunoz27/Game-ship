import assert from 'node:assert/strict';
import { ATLAS } from '../src/data/atlas.js';
import { createState } from '../src/core/state.js';
import { getMap } from '../src/maps/index.js';
import { enterArchipelago } from '../src/sim/worldStart.js';
import { step } from '../src/sim/navigation.js';
import { stepExplorer, setWalking } from '../src/sim/exploration.js';
export const atlasChecks=[
 ['solo las cuatro localidades indicadas están abiertas y tienen muelle',()=>{
  const map=getMap('archipelago');assert.deepEqual(ATLAS.filter(p=>p.open).map(p=>p.name),['Villa del Bosque','Puerto Marea','Villa Interior','Bahía Comercial']);
  assert.equal(map.ports.length,4);assert.equal(map.regions.filter(r=>r.locked).length,13);
  ATLAS.forEach((p,i)=>{const r=map.regions[i];assert.equal(r.x,(p.x-50)*9);assert.equal(r.z,(p.y-50)*5.2);assert.equal(r.locked,!p.open);if(p.open)assert(map.portOf(p.village));else assert(!map.accessible(r.x,r.z));});
 }],
 ['el barco no atraviesa la frontera de una isla bloqueada',()=>{
  const s=createState(),map=getMap(s.map),r=map.regions.find(r=>r.id==='faros');Object.assign(s.boat,{x:r.x-r.rx-14,z:r.z,speed:14,heading:0,helm:{throttle:1,steer:0,boost:true}});
  step(s,5);assert(map.accessible(s.boat.x,s.boat.z));assert(s.boat.x<r.x);
 }],
 ['nadar tampoco evita el bloqueo',()=>{
  const s=createState(),map=getMap(s.map),r=map.regions.find(r=>r.id==='faros');
  s.explorer={active:true,x:r.x-r.rx-14,z:r.z,y:-.55,vy:0,grounded:true,swimming:true,heading:0};setWalking(s,1,0,true);stepExplorer(s,4);assert(map.accessible(s.explorer.x,s.explorer.z));
 }],
 ['la migración conserva progreso y la partida nueva usa el atlas',()=>{
  assert.equal(createState().map,'archipelago');const s=createState('lochMorag');s.coins=321;s.quests.arenque='done';s.boat.upgrades.push('reinforced_hull');
  assert(enterArchipelago(s));assert.equal(s.coins,321);assert.equal(s.quests.arenque,'done');assert(s.boat.upgrades.includes('reinforced_hull'));assert(getMap(s.map).navigable(s.boat.x,s.boat.z));assert(!enterArchipelago(s));
 }]
];
