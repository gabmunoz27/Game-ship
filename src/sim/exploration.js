import { WALK_SPEED, RUN_SPEED, dampMotion } from '../core/movement.js';
import { slideSpeed } from './combat.js';
import { mapOf } from '../maps/index.js';
import { surface, pedestrianObstacles, obstructed } from '../maps/exploration.js';
import { emit } from '../core/events.js';

export const exploring = s => !!s.explorer?.active;
const caches=new WeakMap();
function obstacles(map) { if(!caches.has(map)) caches.set(map,pedestrianObstacles(map)); return caches.get(map); }
export function setWalking(s,x=0,z=0,run=false) {
  if(!exploring(s)||s.intro)return;
  const k=Math.max(1,Math.hypot(x,z)); s.explorer.input={x:x/k,z:z/k,run:!!run};
}
export function jump(s) {
  const p=s.explorer;
  if(!p?.active||s.intro||!p.grounded||p.swimming||s.combat?.dodge||s.combat?.attack||(s.combat&&s.combat.hp<=0))return false;
  p.vy=6; p.grounded=false; return true;
}
export function canBoard(s) {
  if(!exploring(s)||mapOf(s).indoor)return false;
  const p=s.explorer,b=s.boat;
  return Math.hypot(p.x-b.x,p.z-b.z)<5.8 && p.y<3;
}
export function leaveBoat(s) {
  if(s.intro||exploring(s)||mapOf(s).indoor)return false;
  const map=mapOf(s),b=s.boat,port=s.docked&&map.portOf(s.docked);
  let x,z;
  if(port) { x=port.shore[0]-port.n[0]*9;z=port.shore[1]-port.n[1]*9; }
  else {
    // Busca un lateral libre del casco sin colocar al personaje dentro de una casa.
    for(const a of [Math.PI/2,-Math.PI/2,Math.PI,0]) {
      x=b.x+Math.cos(b.heading+a)*3.8;z=b.z+Math.sin(b.heading+a)*3.8;
      if(!obstructed(map,obstacles(map),x,z,surface(map,x,z).y))break;
    }
    if(obstructed(map,obstacles(map),x,z,surface(map,x,z).y))return false;
  }
  const ground=surface(map,x,z);
  s.explorer={active:true,x,z,y:ground.swimming?-.55:ground.y,heading:b.heading,vy:0,vx:0,vz:0,grounded:true,swimming:ground.swimming,speed:0,input:{x:0,z:0,run:false}};
  Object.assign(b,{speed:0,turn:0,course:null,approach:null,helm:null});
  const villageId=s.docked;s.docked=null;
  if(villageId)emit('dock:left',{villageId});
  emit('controls:release');emit('explorer:changed',{active:true}); return true;
}
export function board(s) {
  if(!canBoard(s))return false;
  s.explorer.active=false;s.explorer.input={x:0,z:0,run:false};
  emit('controls:release');emit('explorer:changed',{active:false});return true;
}
export function stepExplorer(s,dt) {
  if(!exploring(s)||s.intro||dt<=0)return;
  const p=s.explorer,map=mapOf(s),obs=obstacles(map),steps=Math.max(1,Math.ceil(dt/.025)),h=dt/steps;
  for(let i=0;i<steps;i++) {
    const c=s.combat, input=c?.dodge||p.input||{x:0,z:0};
    const speed=c&&c.hp<=0?0:c?.dodge?slideSpeed(c.dodge.elapsed):(p.swimming?2.5:input.run?RUN_SPEED:WALK_SPEED)*(c?.attack?.weapon==='pistol'?0:c?.attack ? .35 : 1);
    const stopped=c&&c.hp<=0;
    const motion={};
    for(const axis of ['x','z']) {
      const target=(input[axis]||0)*speed, key='v'+axis;
      motion[axis]=c?.dodge?{velocity:target,distance:target*h}:stopped?{velocity:0,distance:0}:dampMotion(p[key]||0,target,h);
      p[key]=motion[axis].velocity;
    }
    const oldX=p.x,oldZ=p.z, supported=p.grounded&&!p.swimming&&p.vy<=0;
    for(const axis of ['x','z']) {
      const x=p.x+(axis==='x'?motion.x.distance:0),z=p.z+(axis==='z'?motion.z.distance:0),floor=surface(map,x,z);
      const rise=floor.y-surface(map,p.x,p.z).y;
      const bodyBlocked=s.combat?.targets.some(t=>t.hp>0&&Math.hypot(x-t.x,z-t.z)<.65&&p.y<1.8);
      if(!bodyBlocked&&!obstructed(map,obs,x,z,p.y) && (floor.y<=p.y+.45 || rise<.18)) {p.x=x;p.z=z;} else p['v'+axis]=0;
    }
    p.speed=Math.hypot(p.x-oldX,p.z-oldZ)/h;
    if(c?.attack)p.heading=c.attack.heading;
    else if(!c?.dodge&&(input.x||input.z))p.heading=Math.atan2(input.x,input.z);
    const ground=surface(map,p.x,p.z), level=ground.swimming?-.55:ground.y;
    // Sigue el suelo al bajar una pendiente transitable (hasta 1,5 m por metro).
    // La tolerancia depende del avance, no del tiempo: no pega al suelo un salto
    // ni absorbe una caída desde un borde, aunque el cuadro dure más de lo normal.
    const drop=p.y-level, travel=Math.hypot(p.x-oldX,p.z-oldZ);
    const followGround=supported&&!ground.swimming&&drop>=0&&drop<=Math.min(.3,travel*1.5+.02);
    if(followGround){p.y=level;p.vy=0;}
    else {p.vy-=16*h;p.y+=p.vy*h;}
    if(p.y<=level) {p.y=level;p.vy=0;p.grounded=true;} else p.grounded=false;
    p.swimming=ground.swimming && p.y<.1;
  }
}
