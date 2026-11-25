import * as THREE from 'three';
import { mapOf } from '../maps/index.js';
import { ATLAS } from '../data/atlas.js';
import { house, box, cyl } from './townKit.js';
const colors={snow:'#dfe8ed',ice:'#72c9df',crystal:'#af84c6',autumn:'#d59136',mist:'#829b98',red:'#b94c40',lavender:'#a293c9',tropical:'#56a27c',ruins:'#b6ab89',desert:'#dabb7d',forest:'#7d9460'};
export default {
  id:'regions',label:'Localidades y fronteras del atlas',
  build(ctx) {
    const map=mapOf(ctx.state);if(!map.regions)return;
    for(const [index,r] of map.regions.entries()) {
      if(!r.locked)continue;
      const g=new THREE.Group(),color=colors[r.biome],base=map.height(r.x,r.z);
      const put=(mesh,x,z)=>{mesh.position.set(x,map.height(x,z),z);g.add(mesh);return mesh;};
      for(let i=0;i<9;i++) {
        const a=i*2.4,d=6+(i%3)*6,x=r.x+Math.cos(a)*d,z=r.z+Math.sin(a)*d;
        const h=put(house(4+i%2,3.4,3+i%3,color,'#c9bc9d'),x,z);h.rotation.y=-a;
      }
      const tower=new THREE.Group();tower.add(cyl(3,4,18,8,color,0,9),cyl(4,4,.8,8,'#c3b391',0,18),new THREE.Mesh(new THREE.ConeGeometry(4.8,7,6),new THREE.MeshLambertMaterial({color})));
      tower.children[2].position.y=22;
      put(tower,r.x,r.z);
      if(['snow','ice','crystal','desert'].includes(r.biome))for(let i=0;i<5;i++) {
        const h=12+i*4,peak=new THREE.Mesh(new THREE.ConeGeometry(6+i,h,r.biome==='desert'?12:5),new THREE.MeshLambertMaterial({color,flatShading:true}));
        const x=r.x-22+i*9,z=r.z-13;peak.position.set(x,map.height(x,z)+h/2,z);g.add(peak);
      }
      const points=[];for(let i=0;i<=96;i++){const a=i/96*Math.PI*2;points.push(new THREE.Vector3(r.x+Math.cos(a)*(r.rx+12),.3,r.z+Math.sin(a)*(r.rz+12)));}
      const boundary=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineDashedMaterial({color:'#d6bc80',dashSize:2,gapSize:2,transparent:true,opacity:.7}));boundary.computeLineDistances();g.add(boundary);
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d');c.fillStyle='#183438dd';c.fillRect(0,0,512,96);c.strokeStyle='#d6bc80';c.strokeRect(2,2,508,92);c.fillStyle='#f3e0ad';c.textAlign='center';c.font='bold 25px Georgia';c.fillText(ATLAS[index].name,256,38);c.font='18px Georgia';c.fillText('REGIÓN BLOQUEADA',256,73);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthWrite:false}));label.position.set(r.x,base+31,r.z);label.scale.set(34,6.4,1);g.add(label);
      g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});ctx.world.add(g);
    }
  }
};
