import * as THREE from 'three';
import { box, cyl, mat, house } from './townKit.js';
import { seeded } from './helpers.js';

export function portHouses() {
  const stone = house(3.5,3,2.3,'#525d65','#bbb6a3');
  const brick = house(3.5,3,2.4,'#525d65','#a36650');
  const tall = house(3.5,3,4.2,'#756955','#b3ad98');
  const terrace = house(3.5,3,4.1,'#525d65','#985f4d');
  for (const h of [brick,terrace]) {
    for (let y=.26;y<(h===brick?2.4:4.1);y+=.32) h.add(box(3.51,.023,3.01,'#b8856d',0,y));
  }
  tall.add(box(2.6,.14,.85,'#70523d',0,2.05,1.85),box(2.6,.1,.09,'#70523d',0,2.65,2.22));
  for (const x of [-1.22,-.62,0,.62,1.22]) tall.add(box(.07,.55,.07,'#70523d',x,2.35,2.22));
  return [stone,terrace,brick,stone,tall];
}
export function buildStreets(place,P) {
  const random = seeded(53), tones = ['#8c8980','#a09a90','#787a73'];
  function stone(u,v) {
    const p = place(cyl(.45,.49,.24,6,tones[Math.floor(random()*3)]),u,v,P(u,v)[1]+.045);
    p.scale.z = .84; p.rotation.y += random()*.4;
  }
  for (let row=0; row<35; row++) {
    const v=.8+row*.67;
    const center=-3+Math.min(v/4,1)*2;
    const span = row>=3 && row<=7 ? 4 : 1;
    for (let j=-span;j<=span;j++) stone(center+j*.8+(row%2)*.2,v);
  }
}
export function anchorMonument() {
  const g = new THREE.Group(), iron='#344044';
  // Pedestal escalonado de piedra: tres gradas, cuerpo con molduras biseladas arriba y abajo, y placa de bronce.
  const chamfer = (w, h, d, color, y) => {             // caja con el borde superior biselado (tronco de pirámide de 4 lados)
    const m = new THREE.Mesh(new THREE.CylinderGeometry(Math.SQRT1_2 * (w - .14), Math.SQRT1_2 * w, h, 4, 1), mat(color));
    m.rotation.y = Math.PI / 4; m.scale.z = d / w; m.position.y = y; return m;
  };
  const steps = new THREE.Group();
  steps.add(box(2.5,.22,2.5,'#7f7b72',0,.11), box(2.1,.2,2.1,'#8d897f',0,.32), box(1.75,.18,1.75,'#9a958a',0,.51));
  steps.add(chamfer(1.55,.16,1.55,'#aaa599',.68), box(1.3,.8,1.3,'#a4a093',0,1.16), chamfer(1.5,.16,1.5,'#aaa599',1.64));
  steps.children.at(-1).rotation.x = Math.PI; steps.children.at(-1).rotation.y = Math.PI / 4;   // moldura de arriba, bisel hacia abajo
  g.add(steps, box(.72,.3,.04,'#b79b65',0,1.16,.66));
  // El ancla se apoya sobre el pedestal (más alto que antes: todo sube 0,9).
  const anchor = new THREE.Group(); anchor.position.y = .9; g.add(anchor);
  anchor.add(box(.23,2.6,.23,iron,0,2.45), box(1.45,.17,.2,iron,0,3.22));
  for(const side of [-1,1]) {
    const arm=box(.22,1.35,.23,iron,side*.54,1.77);
    arm.rotation.z=-side*.96;
    anchor.add(arm,cyl(0,.28,.68,3,iron,side*1.06,2.34));
  }
  const eye=new THREE.Mesh(new THREE.TorusGeometry(.27,.085,5,12),mat(iron));
  eye.position.y=3.94; anchor.add(eye); return g;
}
