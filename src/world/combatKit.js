import { swordFrame } from './combatMotion.js';
import * as THREE from 'three';
import { WEAPONS } from '../data/combat.js';
export function makeCombatKit(parent) {
  const root=new THREE.Group(),sword=new THREE.Group(),pistol=new THREE.Group();root.add(sword,pistol);parent.add(root);
  const box=(group,w,h,d,x,y,z,color)=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color}));m.position.set(x,y,z);m.castShadow=true;group.add(m);
  };
  box(sword,.07,.32,.07,0,-.1,0,'#5d3725');box(sword,.35,.05,.09,0,.09,0,'#c9ac66');
  box(sword,.1,.07,.1,0,-.28,0,'#c9ac66');
  box(sword,.1,.85,.035,0,.53,0,'#cfdee4');
  box(pistol,.1,.13,.45,0,.06,.18,'#354754');box(pistol,.11,.23,.1,0,-.07,0,'#734b2f');
  const point=new THREE.Vector3(),rotation=new THREE.Quaternion(),parentRotation=new THREE.Quaternion();
  return {update(c,hand,grip) {
    root.visible=!!c&&c.hp>0;if(!c)return;
    sword.visible=c.weapon==='sword';pistol.visible=c.weapon==='pistol';
    if(c.weapon==='sword'&&grip) {
      grip.getWorldPosition(point);parent.worldToLocal(point);root.position.copy(point);
      grip.getWorldQuaternion(rotation);parent.getWorldQuaternion(parentRotation).invert();root.quaternion.copy(parentRotation.multiply(rotation));
      return;
    }
    if(c.weapon==='sword') {
      const a=c.attack,f=swordFrame(a?a.elapsed/(a.duration||WEAPONS.sword.duration):null,!!c.dodge,a?.move);
      root.position.set(f.grip[0],.7+f.grip[1],f.grip[2]);root.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...f.blade).normalize());return;
    }
    if(hand){hand.getWorldPosition(point);parent.worldToLocal(point);root.position.copy(point);}else root.position.set(-.32,.92,.3);
    const a=c.attack,phase=a?Math.min(1,a.elapsed/(a.duration||WEAPONS[a.weapon].duration)):0;
    root.rotation.set(c.weapon==='sword'?(a?-.3-Math.sin(phase*Math.PI)*2.1:.2):0,0,c.weapon==='sword'?-.2:0);
    if(c.reloading)root.rotation.x=.8;
  }};
}
