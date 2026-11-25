import { makeCombatKit } from './combatKit.js';
import { WEAPONS } from '../data/combat.js';
import * as THREE from 'three';
import { makeEwan } from './ewan.js';
import { loadEwan, createEwan } from './ewanModel.js';
import { on } from '../core/events.js';
let root, fallback, model, limbs, ripple, generation=0,kit,wasGrounded=true,landing=0;
export default {
  id:'explorer',label:'Ewan a pie y nadando',
  init(ctx) { on('explorer:changed',({active})=>{ctx.snapCamera=true;if(active)ctx.cam.yaw=Math.PI/2-ctx.state.boat.heading+ctx.cam.yawOffset;}); },
  build(ctx) {
    const token=++generation; model=null;
    root=new THREE.Group(); const made=makeEwan();fallback=made.figure;limbs=made.limbs;
    root.add(fallback);ctx.world.add(root);kit=makeCombatKit(root);wasGrounded=true;landing=0;
    loadEwan().then(gltf=>{if(!gltf||token!==generation)return;model=createEwan(gltf);root.add(model.root);fallback.visible=false;});
    ripple=new THREE.Mesh(new THREE.RingGeometry(.45,.5,32),new THREE.MeshBasicMaterial({color:'#cae7df',transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide}));
    ripple.rotation.x=-Math.PI/2;ctx.world.add(ripple);
  },
  update(ctx,dt) {
    const p=ctx.state.explorer;root.visible=!!p?.active&&!ctx.state.intro;ripple.visible=root.visible&&p.swimming;
    if(!root.visible)return;
    const c=ctx.state.combat,a=c?.attack;
    const action=c?.dodge?'dodge':a?.weapon||(c?.reloading?'reload':null);
    const phase=a?Math.min(1,a.elapsed/WEAPONS[a.weapon].duration):0;
    if(p.grounded&&!wasGrounded&&!p.swimming)landing=.18;
    wasGrounded=p.grounded;landing=Math.max(0,landing-dt);
    const swimPitch=p.swimming?(p.speed>.1?-1.05:-.25):0;
    root.rotation.x=THREE.MathUtils.damp(root.rotation.x,swimPitch+(c?.dodge?-.35:0),10,dt);
    root.rotation.y=p.heading;root.rotation.z=c&&c.hp<=0?1.3:0;
    root.scale.y=1-landing*.5;
    root.position.set(p.x,p.y+(p.swimming?Math.sin(ctx.time*4)*.035:0)-(c?.dodge ? .14 : 0),p.z);
    model?.update(dt,p.grounded?p.speed:0,{scratch:!p.swimming&&!c,swimming:p.swimming,airborne:!p.grounded&&!p.swimming,vy:p.vy,action,progress:phase,armed:!!c});
    if(!model) {
      const swing=Math.sin(ctx.time*(p.input?.run?13:8))*(p.speed>.1?.6:0);
      limbs.forEach((l,i)=>{l.rotation.set((i<2?1:-1)*(i%2?-swing:swing),0,0);});
      if(p.swimming) {
        const stroke=Math.sin(ctx.time*(p.speed>.1?5:2));
        limbs[1].rotation.x=-1.3+stroke*.8;limbs[3].rotation.x=-1.3-stroke*.8;
        limbs[0].rotation.x=Math.sin(ctx.time*8)*.3;limbs[2].rotation.x=-limbs[0].rotation.x;
      } else if(!p.grounded){limbs[0].rotation.x=-.7;limbs[2].rotation.x=-.35;limbs[1].rotation.z=.7;limbs[3].rotation.z=-.7;}
      if(c){limbs[1].rotation.x=-1;limbs[3].rotation.x=-1;if(a)limbs[1].rotation.x=-1-Math.sin(phase*Math.PI)*1.4;if(c.dodge){limbs[0].rotation.x=-1;limbs[2].rotation.x=-1;}}
    }
    kit.update(c,model?.rightHand);
    ripple.position.set(p.x,.055,p.z);ripple.scale.setScalar(1+(ctx.time*1.5%1)*.7);
  }
};
