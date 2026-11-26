import { WALK_SPEED, RUN_SPEED } from '../src/core/movement.js';
import assert from 'node:assert/strict';
import { createRoomState, resetRoom } from '../src/sim/testRoom.js';
import { setWalking, stepExplorer, jump, board } from '../src/sim/exploration.js';
import { createState } from '../src/core/state.js';
const advance=(s,seconds)=>{for(let t=0;t<seconds;t+=.02)stepExplorer(s,.02);};
export const roomChecks=[
  ['la sala inicia a pie y no altera otra partida',()=>{
    const main=createState(),snapshot=JSON.stringify(main),s=createRoomState();
    stepExplorer(s,0);assert.equal(s.explorer.speed,0);
    assert(s.explorer.active);assert.equal(s.map,'testRoom');assert(!board(s));
    setWalking(s,1,0,true);advance(s,1);resetRoom(s);
    assert.equal(s.explorer.x,0);assert.equal(s.explorer.z,6);assert.equal(JSON.stringify(main),snapshot);
  }],
  ['paredes y pilares bloquean el movimiento',()=>{
    const s=createRoomState();setWalking(s,1,0,true);advance(s,5);assert(s.explorer.x<11.2);
    Object.assign(s.explorer,{x:5,z:6,y:0});setWalking(s,0,-1);advance(s,3);assert(s.explorer.z>3);
  }],
  ['puede saltar y aterrizar sobre el bloque intermedio',()=>{
    const s=createRoomState();Object.assign(s.explorer,{x:-2,z:0,y:0});
    assert(jump(s));setWalking(s,0,-1);advance(s,.55);setWalking(s);advance(s,1);
    assert.equal(s.explorer.y,.6);assert(s.explorer.grounded);
  }],
  ['correr avanza más que caminar y el salto regresa al suelo',()=>{
    const s=createRoomState();setWalking(s,0,-1);advance(s,.5);const walked=6-s.explorer.z;
    resetRoom(s);setWalking(s,0,-1,true);advance(s,.5);assert(Math.abs((6-s.explorer.z)/walked-RUN_SPEED/WALK_SPEED)<1e-8);
    setWalking(s);assert(jump(s));advance(s,1);assert.equal(s.explorer.y,0);
  }]
];
