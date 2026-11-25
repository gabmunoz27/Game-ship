import * as THREE from 'three';
import { WEAPONS } from '../data/combat.js';
export function makeCombatKit(parent) {
  const root=new THREE.Group(),sword=new THREE.Group(),pistol=new THREE.Group();root.add(sword,pistol);parent.add(root);
  const box=(group,w,h,d,x,y,z,color)=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color}));m.position.set(x,y,z);m.castShadow=true;group.add(m);
  };
  box(sword,.07,.22,.07,0,-.04,0,'#5d3725');box(sword,.35,.05,.09,0,.09,0,'#c9ac66');
  box(sword,.1,.85,.035,0,.53,0,'#cfdee4');
  box(pistol,.1,.13,.45,0,.06,.18,'#354754');box(pistol,.11,.23,.1,0,-.07,0,'#734b2f');
  const point=new THREE.Vector3();
  return {update(c,hand) {
    root.visible=!!c&&c.hp>0;if(!c)return;
    sword.visible=c.weapon==='sword';pistol.visible=c.weapon==='pistol';
    if(hand){hand.getWorldPosition(point);parent.worldToLocal(point);root.position.copy(point);}else root.position.set(-.32,.92,.3);
    const a=c.attack,phase=a?Math.min(1,a.elapsed/WEAPONS[a.weapon].duration):0;
    root.rotation.set(c.weapon==='sword'?(a?-.3-Math.sin(phase*Math.PI)*2.1:.2):0,0,c.weapon==='sword'?-.2:0);
    if(c.reloading)root.rotation.x=.8;
  }};
}
