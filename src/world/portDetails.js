import * as THREE from 'three';
import { box, glow, lamp } from './townKit.js';

function fence(length, iron = false) {
  const g=new THREE.Group(), color=iron?'#38464c':'#79613f', height=iron?1.05:.85;
  for(let x=-length/2;x<=length/2+.01;x+=length/6) {
    g.add(box(iron?.055:.11,height,iron?.055:.11,color,x,height/2,0));
    if(iron) { const cap=new THREE.Mesh(new THREE.ConeGeometry(.08,.15,4),new THREE.MeshLambertMaterial({color})); cap.position.set(x,height+.075,0);g.add(cap); }
  }
  for(const y of [.25,height-.12]) g.add(box(length,iron?.05:.1,.07,color,0,y,0));
  return g;
}
export function buildPortDetails(ctx, town, place, P) {
  // Cercas laterales de jardines: dejan libres puertas, calle central y paseo del puerto.
  for(let row=0;row<3;row++) for(const j of [0,1,2,6]) {
    const u=-31+j*7.2+(row%2)*2, v=7+row*7+Math.sin(j)*.8;
    const f=place(fence(3.1,row===2),u+2.4,v+.5);
    f.rotation.y+=Math.PI/2;
    place(box(2.6,.16,.65,'#677344'),u,v+2.2);
  }
  place(fence(2,true),-4.5,4.7); place(fence(2,true),3.1,4.7);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const c=canvas.getContext('2d'), grad=c.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,230,165,1)');grad.addColorStop(.18,'rgba(255,193,90,.65)');grad.addColorStop(1,'rgba(255,160,50,0)');
  c.fillStyle=grad;c.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,opacity:0});
  const halos=new THREE.Group();town.updateMatrixWorld(true);
  town.traverse(o=>{
    if(!o.isMesh || (o.material!==glow && o.material!==lamp))return;
    const sprite=new THREE.Sprite(material);o.getWorldPosition(sprite.position);
    sprite.scale.setScalar(o.material===lamp?1.65:1.05);halos.add(sprite);
  });
  ctx.world.add(halos);
  const lights=[];
  for(const u of [-32,-19,-5,1]) {
    const l=new THREE.PointLight('#ffd08a',0,8,2);const [x,,z]=P(u,.45);l.position.set(x,3.05,z);lights.push(l);ctx.world.add(l);
  }
  return night=>{halos.visible=night>.02;material.opacity=night*.55;lights.forEach(l=>l.intensity=night*14);};
}
