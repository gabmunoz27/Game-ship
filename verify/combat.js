import assert from 'node:assert/strict';
import { createRoomState, resetRoom } from '../src/sim/testRoom.js';
import { attack, dodge, equip, reload, stepCombat, damagePlayer, slideSpeed } from '../src/sim/combat.js';
import { setWalking, stepExplorer, jump } from '../src/sim/exploration.js';
const setup=()=>{
  const s=createRoomState();s.combat.targets=[{id:'target',x:0,z:4.4,hp:100,maxHp:100,windup:0,cooldown:10,flash:0,retaliates:false}];return s;
};
export const combatChecks=[
  ['slide: impulso inicial y frenado progresivo sin invertir dirección',()=>{
    const speeds=[0,.1,.2,.3,.4,.52].map(slideSpeed);
    assert(speeds[0]>12);assert(speeds.at(-1)>0);
    for(let i=1;i<speeds.length;i++)assert(speeds[i]<speeds[i-1]);
    const s=setup();setWalking(s,-1,0);assert(dodge(s,0));
    stepExplorer(s,.05);assert(s.explorer.x<0);assert.equal(s.explorer.z,6);
  }],
  ['puños: alcance, dirección, impacto único y recuperación',()=>{
    const s=setup();assert(attack(s,Math.PI));assert(!attack(s,Math.PI));stepCombat(s,.2);
    assert.equal(s.combat.targets[0].hp,88);stepCombat(s,.1);assert.equal(s.combat.targets[0].hp,88);
    stepCombat(s,.2);assert(attack(s,0));stepCombat(s,.2);assert.equal(s.combat.targets[0].hp,88);
  }],
  ['espada alcanza más lejos y no cambia arma durante el ataque',()=>{
    const s=setup();s.combat.targets[0].z=3.2;equip(s,'sword');attack(s,Math.PI);
    assert(!equip(s,'pistol'));stepCombat(s,.3);assert.equal(s.combat.targets[0].hp,75);
  }],
  ['pistola: munición, recarga y obstáculos que detienen el disparo',()=>{
    const s=setup();equip(s,'pistol');attack(s,Math.PI);stepCombat(s,.7);
    assert.equal(s.combat.ammo,2);assert.equal(s.combat.targets[0].hp,70);
    assert(reload(s));assert(!attack(s,Math.PI));stepCombat(s,1.6);assert.equal(s.combat.ammo,3);
    Object.assign(s.explorer,{x:5,z:6});Object.assign(s.combat.targets[0],{x:5,z:-7});
    attack(s,Math.PI);stepCombat(s,.7);assert.equal(s.combat.targets[0].hp,70);
  }],
  ['esquive consume resistencia, protege brevemente y respeta paredes',()=>{
    const s=setup();setWalking(s,1,0);assert(dodge(s,Math.PI));assert.equal(s.combat.stamina,75);
    assert(!damagePlayer(s,15));assert(!dodge(s));assert(!jump(s));
    s.explorer.x=11.1;stepExplorer(s,.2);assert(s.explorer.x<11.2);
    stepCombat(s,.26);assert(damagePlayer(s,15));assert.equal(s.combat.hp,85);
    stepCombat(s,.5);s.combat.stamina=10;assert(!dodge(s));
  }],
  ['el guardián anuncia el golpe y se puede evitar saliendo de alcance',()=>{
    const s=setup(),t=s.combat.targets[0];t.retaliates=true;t.cooldown=0;
    stepCombat(s,.01);assert(t.windup>0);s.explorer.z=8;stepCombat(s,.9);assert.equal(s.combat.hp,100);
    s.explorer.z=6;t.cooldown=0;stepCombat(s,.01);stepCombat(s,.9);assert.equal(s.combat.hp,85);
  }],
  ['fuera de combate se detiene y reiniciar restaura todo; el estado es JSON',()=>{
    const s=setup();damagePlayer(s,100);setWalking(s,1,0,true);stepExplorer(s,.5);
    assert.equal(s.explorer.x,0);assert(!attack(s));assert(!dodge(s));
    resetRoom(s);assert.equal(s.combat.hp,100);assert.equal(s.combat.targets.length,3);
    assert.deepEqual(JSON.parse(JSON.stringify(s)),s);
  }],
  ['sin combate, en el aire o nadando no se puede atacar',()=>{
    const s=setup();s.explorer.grounded=false;assert(!attack(s));s.explorer.grounded=true;s.explorer.swimming=true;assert(!attack(s));
    s.combat=null;assert(!attack(s));assert(!dodge(s));
  }]
];
