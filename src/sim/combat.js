import { WEAPONS, COMBAT, TRAINING_TARGETS } from '../data/combat.js';
import { mapOf } from '../maps/index.js';
import { pedestrianObstacles, obstructed } from '../maps/exploration.js';
import { emit } from '../core/events.js';

export function createCombat() {
  return { weapon:'fists',hp:COMBAT.health,stamina:COMBAT.stamina,ammo:COMBAT.magazine,reloading:0,attack:null,dodge:null,dodgeCooldown:0,hurt:0,
    targets:TRAINING_TARGETS.map(t=>({...t,maxHp:t.hp,windup:0,cooldown:1,flash:0})),hits:0 };
}
const ready=s=>s.combat&&s.combat.hp>0&&s.explorer?.active&&!s.intro&&!s.explorer.swimming&&s.explorer.grounded;
export function equip(s,weapon) {
  if(!s.combat||!WEAPONS[weapon]||s.combat.attack||s.combat.dodge||s.combat.reloading)return false;
  s.combat.weapon=weapon;return true;
}
export function attack(s,heading=s.explorer?.heading) {
  if(!ready(s)||!Number.isFinite(heading))return false;
  const c=s.combat,w=WEAPONS[c.weapon];
  if(c.attack||c.dodge||c.reloading||c.stamina<w.stamina)return false;
  if(c.weapon==='pistol'&&!c.ammo)return reload(s);
  c.stamina-=w.stamina;
  if(c.weapon==='pistol')c.ammo--;
  c.attack={weapon:c.weapon,elapsed:0,resolved:false,heading};s.explorer.heading=heading;
  emit('combat:attack',{weapon:c.weapon});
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
function resolveAttack(s,a) {
  const c=s.combat,p=s.explorer,w=WEAPONS[a.weapon];
  const candidates=c.targets.filter(t=>{
    const dx=t.x-p.x,dz=t.z-p.z,d=Math.hypot(dx,dz);
    const angle=Math.atan2(Math.sin(Math.atan2(dx,dz)-a.heading),Math.cos(Math.atan2(dx,dz)-a.heading));
    return t.hp>0&&d<=w.range+.35&&Math.abs(p.y)<1.3&&Math.abs(angle)<=w.cone+Math.atan2(.35,d)&&clearLine(s,p,t);
  }).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
  const hits=a.weapon==='sword'?candidates:candidates.slice(0,1);
  for(const t of hits){t.hp=Math.max(0,t.hp-w.damage);t.flash=.22;c.hits++;if(!t.hp)t.windup=0;emit('combat:hit',{id:t.id,damage:w.damage});}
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
  if(c.attack) {
    const a=c.attack,w=WEAPONS[a.weapon];a.elapsed+=dt;
    if(!a.resolved&&a.elapsed>=w.windup){a.resolved=true;resolveAttack(s,a);}
    if(a.elapsed>=w.duration)c.attack=null;
  }
  if(!c.attack&&!c.dodge)c.stamina=Math.min(COMBAT.stamina,c.stamina+COMBAT.regen*dt);
  for(const t of c.targets) {
    t.flash=Math.max(0,t.flash-dt);if(!t.hp||!c.hp)continue;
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
