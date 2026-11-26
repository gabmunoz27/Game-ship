import { WEAPONS, COMBAT, TRAINING_TARGETS, SWORD_COMBO, SWORD_AIR, COMBO, DUELIST } from '../data/combat.js';
import { mapOf } from '../maps/index.js';
import { pedestrianObstacles, obstructed } from '../maps/exploration.js';
import { emit } from '../core/events.js';

export function createCombat() {
  return { weapon:'fists',hp:COMBAT.health,stamina:COMBAT.stamina,ammo:COMBAT.magazine,reloading:0,attack:null,dodge:null,dodgeCooldown:0,hurt:0,
    comboStep:0,comboTimer:0,airUsed:false,
    targets:TRAINING_TARGETS.map(t=>({...t,maxHp:t.hp,windup:0,cooldown:1,flash:0,
      ...(t.kind==='duelist'?{state:'guard',timer:0,heading:0,poise:DUELIST.poise,blockShow:0,speed:0,cooldown:1.5}:{})})),hits:0,blocks:0 };
}
const ready=s=>s.combat&&s.combat.hp>0&&s.explorer?.active&&!s.intro&&!s.explorer.swimming&&!s.explorer.climb&&s.explorer.grounded;
export function equip(s,weapon) {
  if(!s.combat||!WEAPONS[weapon]||s.combat.attack||s.combat.dodge||s.combat.reloading)return false;
  s.combat.weapon=weapon;return true;
}
// Qué golpe sale ahora: con espada, el paso del combo que toca (o el corte aéreo); con las otras armas, el de siempre.
function nextBlow(c,air) {
  if(c.weapon!=='sword')return { ...WEAPONS[c.weapon], move:null, step:0 };
  if(air)return { ...SWORD_AIR, step:0 };
  const step=c.comboTimer>0?(c.comboStep+1)%SWORD_COMBO.length:0;
  return { ...SWORD_COMBO[step], step };
}
export function attack(s,heading=s.explorer?.heading) {
  const c=s.combat,p=s.explorer;
  if(!c||c.hp<=0||!p?.active||s.intro||p.swimming||p.climb||!Number.isFinite(heading))return false;
  const air=!p.grounded;
  // Durante un corte de espada, otro toque queda guardado y encadena el siguiente del combo.
  if(c.attack) {
    const a=c.attack;
    if(a.weapon==='sword'&&!a.air&&a.step<SWORD_COMBO.length-1&&a.elapsed>=a.duration*COMBO.buffer){a.queued=true;a.nextHeading=heading;return true;}
    return false;
  }
  if(c.dodge||c.reloading)return false;
  if(air&&(c.weapon==='pistol'||c.airUsed))return false;    // en el aire: un golpe por salto y sin disparar
  const w=nextBlow(c,air);
  if(c.stamina<w.stamina)return false;
  if(c.weapon==='pistol'&&!c.ammo)return reload(s);
  c.stamina-=w.stamina;
  if(c.weapon==='pistol')c.ammo--;
  c.attack={weapon:c.weapon,elapsed:0,resolved:false,heading,step:w.step,move:w.move,air,
    damage:w.damage,range:w.range,windup:w.windup,duration:w.duration};
  if(air){c.airUsed=true;p.vy=Math.max(p.vy,2);}      // un pequeño impulso para que el corte se lea en el aire
  p.heading=heading;
  emit('combat:attack',{weapon:c.weapon,step:w.step,move:w.move,air});
  return true;
}
export function reload(s) {
  const c=s.combat;
  if(!ready(s)||c.weapon!=='pistol'||c.ammo===COMBAT.magazine||c.reloading||c.attack||c.dodge)return false;
  c.reloading=COMBAT.reload;return true;
}
export function dodge(s,heading=s.explorer?.heading) {
  if(!ready(s))return false;
  const c=s.combat,p=s.explorer;
  if(c.attack||c.dodge||c.reloading||c.dodgeCooldown>0||c.stamina<COMBAT.dodgeCost)return false;
  const input=p.input||{},length=Math.hypot(input.x||0,input.z||0);
  if(!length&&!Number.isFinite(heading))return false;
  c.dodge={elapsed:0,x:length?input.x/length:-Math.sin(heading),z:length?input.z/length:-Math.cos(heading)};
  c.stamina-=COMBAT.dodgeCost;c.dodgeCooldown=COMBAT.dodgeCooldown;return true;
}
export function damagePlayer(s,amount) {
  const c=s.combat;
  if(!c||c.hp<=0||c.hurt>0||(c.dodge&&c.dodge.elapsed<COMBAT.dodgeInvulnerable))return false;
  c.hp=Math.max(0,c.hp-amount);c.hurt=.45;
  if(!c.hp){c.attack=null;c.dodge=null;c.reloading=0;}
  emit('combat:hurt',{hp:c.hp});return true;
}
function clearLine(s,a,b) {
  const map=mapOf(s),obs=pedestrianObstacles(map),distance=Math.hypot(b.x-a.x,b.z-a.z),steps=Math.ceil(distance/.15);
  for(let i=1;i<steps;i++) {
    const k=i/steps;
    if(obstructed(map,obs,a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k,a.y+1))return false;
  }
  return true;
}
const angleTo=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Mairead bloquea si está en guardia y el golpe le llega de frente (dentro de blockCone a cada lado de donde mira).
function blocks(t,p,a) {
  return t.kind==='duelist'&&t.state==='guard'&&Math.abs(wrap(angleTo(t,p)-t.heading))<=DUELIST.blockCone;
}
function block(c,t,a) {
  t.blockShow=DUELIST.blockShow;c.blocks++;
  t.poise-=a.move==='remate'||a.air?2:1;
  const broken=t.poise<=0;
  if(broken){t.state='stagger';t.timer=DUELIST.stagger;t.poise=DUELIST.poise;t.windup=0;}
  emit('combat:block',{id:t.id,broken});
}
// Mairead: se acerca o se aleja para quedar a "keep" metros, gira hacia Ewan y ataca cada tanto.
function stepDuelist(s,t,dt) {
  const p=s.explorer,c=s.combat,d=Math.hypot(p.x-t.x,p.z-t.z),D=DUELIST;
  t.blockShow=Math.max(0,t.blockShow-dt);t.speed=0;
  if(t.state==='stagger'){t.timer-=dt;if(t.timer<=0){t.state='guard';t.cooldown=.6;}return;}
  if(t.state!=='strike'&&d<D.aggro){const want=angleTo(t,p),diff=wrap(want-t.heading);t.heading=wrap(t.heading+Math.sign(diff)*Math.min(Math.abs(diff),D.turn*dt));}
  if(t.state==='windup') {
    t.timer-=dt;t.windup=Math.max(0,t.timer);
    if(t.timer<=0) {
      t.state='strike';t.timer=D.strike;t.windup=0;
      const facing=Math.abs(wrap(angleTo(t,p)-t.heading))<=D.hitCone;
      if(d<=D.attackRange+.3&&facing&&p.y<t.y+1.2&&clearLine(s,t,p))damagePlayer(s,D.damage);
    }
    return;
  }
  if(t.state==='strike'){t.timer-=dt;if(t.timer<=0){t.state='recover';t.timer=D.recover;}return;}
  if(t.state==='recover'){t.timer-=dt;if(t.timer<=0){t.state='guard';t.cooldown=D.cooldown[0]+Math.random()*(D.cooldown[1]-D.cooldown[0]);}return;}
  // En guardia: acomoda la distancia y, si está a tiro y mirando a Ewan, empieza a atacar.
  if(d<D.aggro) {
    const dir=d>D.keep+.25?1:d<D.keep-.4?-.6:0;
    if(dir) {
      const map=mapOf(s),obs=pedestrianObstacles(map),step=D.speed*dir*dt;
      const nx=t.x+(p.x-t.x)/d*step,nz=t.z+(p.z-t.z)/d*step;
      if(!obstructed(map,obs,nx,nz,0)&&Math.hypot(p.x-nx,p.z-nz)>.9){t.x=nx;t.z=nz;t.speed=Math.abs(step)/dt;}
    }
    t.cooldown=Math.max(0,t.cooldown-dt);
    if(!t.cooldown&&d<=D.attackRange&&Math.abs(wrap(angleTo(t,p)-t.heading))<.35){t.state='windup';t.timer=D.windup;t.windup=D.windup;}
  }
}
function resolveAttack(s,a) {
  const c=s.combat,p=s.explorer,w={...WEAPONS[a.weapon],damage:a.damage??WEAPONS[a.weapon].damage,range:a.range??WEAPONS[a.weapon].range};
  const candidates=c.targets.filter(t=>{
    const dx=t.x-p.x,dz=t.z-p.z,d=Math.hypot(dx,dz);
    const angle=Math.atan2(Math.sin(Math.atan2(dx,dz)-a.heading),Math.cos(Math.atan2(dx,dz)-a.heading));
    return t.hp>0&&d<=w.range+.35&&Math.abs(p.y)<(a.air?COMBO.airHeight:1.3)&&Math.abs(angle)<=w.cone+Math.atan2(.35,d)&&clearLine(s,p,t);
  }).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
  const hits=a.weapon==='sword'?candidates:candidates.slice(0,1);
  for(const t of hits){
    if(blocks(t,p,a)){block(c,t,a);continue;}
    t.hp=Math.max(0,t.hp-w.damage);t.flash=.22;c.hits++;if(!t.hp)t.windup=0;emit('combat:hit',{id:t.id,damage:w.damage});
  }
  if(a.weapon==='pistol') {
    let end=hits[0]||{x:p.x+Math.sin(a.heading)*w.range,z:p.z+Math.cos(a.heading)*w.range};
    if(!hits.length) {
      for(let d=.2;d<w.range;d+=.2){const q={x:p.x+Math.sin(a.heading)*d,z:p.z+Math.cos(a.heading)*d};if(!clearLine(s,p,q)){end=q;break;}}
    }
    emit('combat:shot',{from:{x:p.x,y:p.y+1,z:p.z},to:{x:end.x,y:1,z:end.z}});
  }
}
export function stepCombat(s,dt) {
  const c=s.combat;if(!c||dt<=0)return;
  c.hurt=Math.max(0,c.hurt-dt);c.dodgeCooldown=Math.max(0,c.dodgeCooldown-dt);
  if(c.dodge){c.dodge.elapsed+=dt;if(c.dodge.elapsed>=COMBAT.dodgeDuration)c.dodge=null;}
  if(c.reloading){c.reloading=Math.max(0,c.reloading-dt);if(!c.reloading)c.ammo=COMBAT.magazine;}
  c.comboTimer=Math.max(0,(c.comboTimer||0)-dt);
  if(s.explorer?.grounded)c.airUsed=false;
  if(c.attack) {
    const a=c.attack,w=WEAPONS[a.weapon];a.elapsed+=dt;
    if(!a.resolved&&a.elapsed>=(a.windup??w.windup)){a.resolved=true;resolveAttack(s,a);}
    const duration=a.duration??w.duration;
    if(a.elapsed>=duration||(a.queued&&a.resolved&&a.elapsed>=duration*COMBO.chainAt)) {
      // Deja abierta la ventana del combo; si ya se pidió el siguiente, arranca enseguida.
      c.comboStep=a.step||0;c.comboTimer=a.weapon==='sword'&&!a.air&&c.comboStep<SWORD_COMBO.length-1?COMBO.grace:0;
      c.attack=null;
      if(a.queued)attack(s,a.nextHeading??a.heading);
    }
  }
  if(!c.attack&&!c.dodge)c.stamina=Math.min(COMBAT.stamina,c.stamina+COMBAT.regen*dt);
  for(const t of c.targets) {
    t.flash=Math.max(0,t.flash-dt);if(!t.hp||!c.hp)continue;
    if(t.kind==='duelist'){t.y??=0;stepDuelist(s,t,dt);continue;}
    t.cooldown=Math.max(0,t.cooldown-dt);
    if(t.windup>0) {
      t.windup=Math.max(0,t.windup-dt);
      if(!t.windup){if(Math.hypot(t.x-s.explorer.x,t.z-s.explorer.z)<2.5&&s.explorer.y<1&&clearLine(s,s.explorer,t))damagePlayer(s,15);t.cooldown=2.5;}
    } else if(t.retaliates&&!t.cooldown&&Math.hypot(t.x-s.explorer.x,t.z-s.explorer.z)<2.5)t.windup=.85;
  }
}

// Impulso fuerte al iniciar y frenado progresivo, conservando las colisiones del personaje.
export function slideSpeed(elapsed) {
  const t=Math.max(0,Math.min(1,elapsed/COMBAT.dodgeDuration));
  return COMBAT.dodgeSpeed*(.15+.95*Math.pow(1-t,.7));
}
