import * as THREE from 'three';
import { makeEwan } from './ewan.js';
import { loadEwan, createEwan } from './ewanModel.js';
import { on } from '../core/events.js';
let root, fallback, model, limbs, ripple, generation=0;
export default {
  id:'explorer',label:'Ewan a pie y nadando',
  init(ctx) { on('explorer:changed',({active})=>{ctx.snapCamera=true;if(active)ctx.cam.yaw=Math.PI/2-ctx.state.boat.heading+ctx.cam.yawOffset;}); },
  build(ctx) {
    const token=++generation; model=null;
    root=new THREE.Group(); const made=makeEwan();fallback=made.figure;limbs=made.limbs;
    root.add(fallback);ctx.world.add(root);
    loadEwan().then(gltf=>{if(!gltf||token!==generation)return;model=createEwan(gltf);root.add(model.root);fallback.visible=false;});
    ripple=new THREE.Mesh(new THREE.RingGeometry(.45,.5,32),new THREE.MeshBasicMaterial({color:'#cae7df',transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide}));
    ripple.rotation.x=-Math.PI/2;ctx.world.add(ripple);
  },
  update(ctx,dt) {
    const p=ctx.state.explorer;root.visible=!!p?.active&&!ctx.state.intro&&(!ctx.cam.firstPerson||ctx.cam.free);ripple.visible=root.visible&&p.swimming;
    if(!root.visible)return;
    root.position.set(p.x,p.y,p.z);root.rotation.set(p.swimming?-.85:0,p.heading,0,'YXZ');
    model?.update(dt,p.grounded?p.speed:0,{scratch:!p.swimming, swimming:p.swimming});
    if(!model)limbs.forEach((l,i)=>l.rotation.x=Math.sin(ctx.time*(p.input?.run?13:8)+(i<2?0:Math.PI))*(p.speed>.1?.6:0)*(i%2?-1:1));
    ripple.position.set(p.x,.055,p.z);ripple.scale.setScalar(1+(ctx.time*1.5%1)*.7);
  }
};
