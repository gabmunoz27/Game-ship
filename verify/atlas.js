import assert from 'node:assert/strict';
import { createState } from '../src/core/state.js';
import { getMap, MAPS } from '../src/maps/index.js';
import { leaveArchipelago } from '../src/sim/worldStart.js';
export const atlasChecks=[
 ['la partida nueva empieza en Loch Morag y el archipiélago ya no existe',()=>{
  assert.equal(createState().map,'lochMorag');assert(!MAPS.archipelago);assert(!getMap('archipelago'));
 }],
 ['una partida guardada en el archipiélago pasa a Loch Morag conservando el progreso',()=>{
  const s=createState('lochMorag');s.map='archipelago';s.coins=321;s.quests.arenque='done';s.boat.upgrades.push('reinforced_hull');
  assert(leaveArchipelago(s));assert.equal(s.map,'lochMorag');assert.equal(s.coins,321);assert.equal(s.quests.arenque,'done');
  assert(s.boat.upgrades.includes('reinforced_hull'));assert(getMap(s.map).navigable(s.boat.x,s.boat.z));assert(!leaveArchipelago(s));
 }]
];
