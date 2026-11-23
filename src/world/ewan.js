import * as THREE from 'three';
import { box, cyl, mat } from './townKit.js';

const cream = '#eee1bc', gold = '#d8ae57', leather = '#67422f', skin = '#deb38d';
const fabrics = new Map();
function tartan(name, base, stripe, thread) {
  if (fabrics.has(name)) return fabrics.get(name);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const brush = tile.getContext('2d');
  brush.fillStyle = base; brush.fillRect(0, 0, 64, 64);
  for (const [color, offset, width] of [[stripe,8,21], ['#261f30',34,6], [thread,46,3], [thread,52,2]]) {
    brush.fillStyle = color; brush.globalAlpha = .7;
    brush.fillRect(offset,0,width,64); brush.fillRect(0,offset,64,width);
  }
  const map = new THREE.CanvasTexture(tile);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3,2); map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshLambertMaterial({ map, flatShading:true });
  fabrics.set(name, material);
  return material;
}
function oval(x,y,z,w,h,d,color) {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1,1), mat(color));
  mesh.scale.set(w,h,d); mesh.position.set(x,y,z);
  return mesh;
}
function face(group, y) {
  for (const side of [-1, 1]) group.add(oval(side*.061,y,.148,.018,.014,.012,'#423430'));
  group.add(oval(0,y-.039,.155,.031,.033,.033,skin));
}
function dress(figure, cloth, fringed) {
  const wrap = box(.21,.13,.43,cloth,.16,.97,0);
  wrap.rotation.z = -.14;
  const back = box(.32,.58,.09,cloth,.09,.72,-.2);
  back.rotation.z = -.19;
  const pin = cyl(.057,.057,.025,10,gold,.17,.93,.215);
  pin.rotation.x = Math.PI/2;
  figure.add(wrap, back, pin, box(.17,.17,.17,leather,-.235,.51,.03),
    cyl(.237,.244,.075,8,leather,0,.58), box(.081,.056,.035,gold,0,.58,.235));
  if (fringed) for (let j=0;j<5;j++)
    back.add(box(.02,.065,.027,'#b29c69',-.13+j*.065,-.31,0));
}
function boots(leg) {
  leg.add(cyl(.09,.084,.17,7,leather,0,-.33),
    cyl(.105,.097,.055,7,'#946748',0,-.26),
    box(.17,.085,.24,leather,0,-.395,.03));
}
export function makeEwan() {
  const figure = new THREE.Group(), head = new THREE.Group(), limbs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group(), arm = new THREE.Group();
    leg.position.set(side * .12, .44, 0);
    leg.add(box(.16,.32,.18,'#584337',0,-.13)); boots(leg);
    arm.position.set(side * .246,.92,0);
    arm.add(cyl(.095,.08,.21,7,cream,0,-.085), cyl(.095,.09,.063,7,'#d6c79f',0,-.19),
      oval(0,-.29,.015,.069,.13,.075,skin));
    limbs.push(leg, arm); figure.add(leg, arm);
  }
  figure.add(cyl(.245,.225,.41,8,'#994a36',0,.77), cyl(.14,.21,.085,8,cream,0,.985));
  for (const y of [.67,.77,.87]) figure.add(oval(0,y,.223,.021,.021,.016,gold));
  head.position.y = 1.16;
  head.add(cyl(.18,.15,.31,8,skin), oval(0,.125,-.02,.195,.12,.18,'#362b29'));
  for (let j=0;j<4;j++) {
    const lock = oval(-.12+j*.078,.11+Math.sin(j)*.018,.115,.059,.085,.08,'#423430');
    lock.rotation.z = -.6+j*.12; head.add(lock);
  }
  face(head,.022);
  figure.add(head);
  dress(figure,tartan('Ewan','#364d78','#645888','#a6a2b0'),false);
  return { figure, head, limbs };
}

export function makeMairead() {
  const figure = new THREE.Group(), cloth = tartan('Mairead','#823d50','#67704a','#c7ae7d');
  for (const side of [-1,1]) {
    const leg = new THREE.Group(); leg.position.set(side*.115,.44,0);
    leg.add(cyl(.069,.067,.21,7,'#383036',0,-.17)); boots(leg);
    figure.add(leg, oval(side*.24,.87,0,.12,.135,.13,cream),
      oval(side*.255,.685,.02,.064,.13,.069,skin));
  }
  figure.add(cyl(.19,.317,.37,10,cloth,0,.405),
    cyl(.205,.303,.22,9,cloth,0,.5), cyl(.235,.176,.35,8,'#772e45',0,.785),
    cyl(.153,.202,.07,8,cream,0,.969), cyl(.156,.14,.26,8,skin,0,1.105));
  for (const side of [-1,1]) for (const y of [.73,.79,.85]) {
    const lace = box(.012,.11,.011,'#d1b68e',0,y,.212);
    lace.rotation.z = side*.96; figure.add(lace);
  }
  face(figure,1.125);
  const hair = '#d6b68a';   // rubio ceniza cálido, como en el diseño
  figure.add(oval(0,1.224,-.024,.18,.105,.165,hair),
    oval(0,1.134,-.092,.17,.13,.105,hair));
  for (const side of [-1,1]) figure.add(oval(side*.142,1.134,0,.05,.13,.111,hair));
  dress(figure,cloth,true);
  return figure;
}
