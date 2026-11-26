import assert from 'node:assert/strict';
import { createRoomState, resetRoom } from '../src/sim/testRoom.js';
import { attack, dodge, equip, reload, stepCombat, damagePlayer, slideSpeed, createCombat } from '../src/sim/combat.js';
import { DUELIST } from '../src/data/combat.js';
import { on, clear } from '../src/core/events.js';
import { setWalking, stepExplorer, jump } from '../src/sim/exploration.js';
// Duelo: Mairead sola, delante de Ewan (que mira hacia ella, en -Z) y mirándolo.
const duel=s=>{const m=createCombat().targets.find(t=>t.kind==='duelist');Object.assign(m,{x:0,z:-1.8+0,heading:0,cooldown:99});
  s.combat.targets=[m];Object.assign(s.explorer,{x:0,z:0,heading:Math.PI});return m;};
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
    resetRoom(s);assert.equal(s.combat.hp,100);assert.equal(s.combat.targets.length,4);
    assert.deepEqual(JSON.parse(JSON.stringify(s)),s);
  }],
  ['saltando contra un bloque alto se agarra del borde y trepa hasta arriba',()=>{
    const s=setup(),p=s.explorer;s.combat.targets=[];
    Object.assign(p,{x:3.4,z:2,y:0,heading:Math.PI/2,grounded:true,vy:0});        // frente al bloque de 2,8 m en x=5
    setWalking(s,1,0);assert(jump(s));
    let grabbed=false;
    for(let i=0;i<200&&!p.climb;i++)stepExplorer(s,.02);
    grabbed=!!p.climb;assert(grabbed,'se agarra del borde');
    assert(!attack(s),'mientras trepa no ataca');assert(!jump(s),'ni salta');
    for(let i=0;i<200&&p.climb;i++)stepExplorer(s,.02);
    assert.equal(p.climb,null);assert(Math.abs(p.y-2.8)<1e-6,'termina parado arriba');
    assert(p.x>4&&p.x<6,'arriba del bloque');assert(p.grounded);
    assert.deepEqual(JSON.parse(JSON.stringify(s)),s);
  }],
  ['no se agarra de bordes bajos (se sube saltando) ni de lo que no alcanza',()=>{
    const s=setup(),p=s.explorer;s.combat.targets=[];
    Object.assign(p,{x:-1.2,z:-2+0,y:0,heading:Math.PI/2,grounded:true,vy:0});   // frente al bloque de 0,9 m en x=1
    setWalking(s,1,0);jump(s);for(let i=0;i<80;i++){stepExplorer(s,.02);assert(!p.climb);}
    Object.assign(p,{x:3.4,z:2,y:0,heading:Math.PI/2,grounded:true,vy:0});        // al de 2,8 m, pero sin saltar
    setWalking(s,1,0);for(let i=0;i<50;i++){stepExplorer(s,.02);assert(!p.climb,'caminando contra la pared no trepa');}
  }],
  ['Mairead bloquea lo que le llega de frente y recibe lo que le llega por la espalda',()=>{
    clear();const s=setup(),m=duel(s);let blocked=0;on('combat:block',()=>blocked++);
    equip(s,'sword');attack(s,Math.PI);stepCombat(s,.3);
    assert.equal(m.hp,150,'de frente: bloqueado');assert.equal(blocked,1);assert(m.blockShow>0);
    stepCombat(s,1);m.heading=Math.PI;m.cooldown=99;          // ahora mira hacia el otro lado
    attack(s,Math.PI);stepCombat(s,.3);assert.equal(m.hp,125,'por la espalda: entra');
  }],
  ['tres bloqueos (o el remate) le rompen la guardia y queda aturdida',()=>{
    const s=setup(),m=duel(s);equip(s,'sword');
    attack(s,Math.PI);stepCombat(s,.25);attack(s,Math.PI);stepCombat(s,.25);stepCombat(s,.25);
    attack(s,Math.PI);stepCombat(s,.2);stepCombat(s,.4);
    assert.equal(m.hp,150,'diagonal y revés bloqueados');assert.equal(m.state,'stagger','el remate rompe la guardia');
    stepCombat(s,.5);assert(attack(s,Math.PI));stepCombat(s,.3);assert(m.hp<150,'aturdida, el golpe entra');
  }],
  ['Mairead se acerca, avisa y golpea; esquivando a tiempo no duele',()=>{
    const s=setup(),m=duel(s);m.z=7;m.cooldown=0;s.explorer.z=4.4-4.4;  // empieza lejos: Ewan en z=0, ella en z=7
    Object.assign(s.explorer,{x:0,z:0});m.x=0;m.heading=Math.PI;
    for(let i=0;i<120&&m.state==='guard';i++)stepCombat(s,.05);
    assert(Math.hypot(m.x-s.explorer.x,m.z-s.explorer.z)<DUELIST.attackRange+.1,'se acercó');assert.equal(m.state,'windup');
    stepCombat(s,DUELIST.windup+.01);assert.equal(s.combat.hp,100-DUELIST.damage,'el corte de frente pega');
    for(let i=0;i<80&&m.state!=='windup';i++)stepCombat(s,.05);
    setWalking(s,1,0);assert(dodge(s,0));stepCombat(s,DUELIST.windup-.1);
    assert.equal(s.combat.hp,100-DUELIST.damage,'el slide la esquiva');
    assert.deepEqual(JSON.parse(JSON.stringify(s)),s);
  }],
  ['sin combate o nadando no se puede atacar',()=>{
    const s=setup();s.explorer.swimming=true;assert(!attack(s));
    s.combat=null;assert(!attack(s));assert(!dodge(s));
  }],
  ['tres toques de espada hacen el combo: diagonal, revés y remate (más fuerte)',()=>{
    const s=setup(),t=s.combat.targets[0];t.z=3.2;equip(s,'sword');
    const moves=[];
    assert(attack(s,Math.PI));moves.push(s.combat.attack.move);
    stepCombat(s,.25);assert.equal(t.hp,75);
    assert(attack(s,Math.PI),'el segundo toque durante el corte queda guardado');
    stepCombat(s,.25);moves.push(s.combat.attack.move);
    stepCombat(s,.25);assert.equal(t.hp,50);
    assert(attack(s,Math.PI));stepCombat(s,.2);moves.push(s.combat.attack.move);
    stepCombat(s,.4);assert.equal(t.hp,10,'el remate quita 40');
    assert.deepEqual(moves,['diagonal','reves','remate']);
    stepCombat(s,1);assert.equal(s.combat.attack,null);
    assert(attack(s,Math.PI));assert.equal(s.combat.attack.move,'diagonal','después del remate el combo vuelve a empezar');
  }],
  ['si se espera demasiado entre toques, el combo vuelve al primer corte',()=>{
    const s=setup();equip(s,'sword');
    attack(s,Math.PI);stepCombat(s,.6);assert.equal(s.combat.attack,null);
    attack(s,Math.PI);assert.equal(s.combat.attack.move,'reves','dentro de la ventana sigue el combo');
    stepCombat(s,.6);stepCombat(s,1);
    attack(s,Math.PI);assert.equal(s.combat.attack.move,'diagonal','fuera de la ventana empieza de nuevo');
  }],
  ['se puede golpear saltando, una vez por salto, y pega desde el aire',()=>{
    const s=setup(),t=s.combat.targets[0];t.z=3.2;equip(s,'sword');
    Object.assign(s.explorer,{grounded:false,y:1.2,vy:0});
    assert(attack(s,Math.PI));assert.equal(s.combat.attack.move,'aire');assert(s.explorer.vy>0,'un pequeño impulso hacia arriba');
    stepCombat(s,.2);assert.equal(t.hp,70);
    stepCombat(s,.4);assert(!attack(s,Math.PI),'un solo golpe por salto');
    s.explorer.grounded=true;stepCombat(s,.01);s.explorer.grounded=false;
    assert(attack(s,Math.PI),'al volver a tocar el suelo se recupera');
    s.combat.attack=null;s.combat.airUsed=false;assert(equip(s,'pistol'));assert(!attack(s,Math.PI),'la pistola no se dispara en el aire');
  }]
];
