import * as THREE from 'three';
import { on } from '../core/events.js';
let figures=[],tracers=[],dustTime=0;
export default {
  id:'combatWorld',label:'Muñecos y efectos de combate',
  init(ctx) {
    on('combat:shot',({from,to})=>{
      const geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(from.x,from.y,from.z),new THREE.Vector3(to.x,to.y,to.z)]);
      const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:'#ffe498',transparent:true,opacity:1}));
      ctx.world.add(line);tracers.push({line,life:.12,duration:.12});
    });
  },
  build(ctx) {
    figures=[];tracers=[];
    for(const target of ctx.state.combat.targets) {
      const root=new THREE.Group(),mat=new THREE.MeshLambertMaterial({color:target.retaliates?'#a65e4a':'#9a855b'});
      const box=(w,h,d,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;root.add(m);return m;};
      box(.7,.85,.4,0,1,0);box(.4,.4,.4,0,1.65,0);box(.15,.6,.15,-.2,.3,0);box(.15,.6,.15,.2,.3,0);
      const arm=box(1.3,.14,.14,0,1.3,0);
      const bar=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.1),new THREE.MeshBasicMaterial({color:'#91e3b3',side:THREE.DoubleSide}));bar.position.y=2.1;root.add(bar);
      const ring=new THREE.Mesh(new THREE.RingGeometry(2.35,2.5,48),new THREE.MeshBasicMaterial({color:'#f2b44b',transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}));
      ring.rotation.x=-Math.PI/2;ring.position.set(target.x,.035,target.z);ctx.world.add(root,ring);
      figures.push({root,mat,arm,bar,ring});
    }
  },
  update(ctx,dt) {
    ctx.state.combat.targets.forEach((t,i)=>{
      const f=figures[i];f.root.position.set(t.x,0,t.z);f.root.rotation.z=t.hp?Math.sin(t.flash*50)*t.flash*.4:Math.PI/2;
      f.root.rotation.y=Math.atan2(ctx.state.explorer.x-t.x,ctx.state.explorer.z-t.z);
      f.mat.color.set(t.flash>0?'#fff1c3':t.retaliates?'#a65e4a':'#9a855b');
      f.arm.rotation.y=t.windup?-.8:0;f.ring.visible=t.hp>0&&t.windup>0;
      f.ring.material.opacity=.25+.5*(1-t.windup/.85);
      f.bar.scale.x=Math.max(.001,t.hp/t.maxHp);f.bar.visible=t.hp>0;
      f.bar.quaternion.copy((ctx.viewCamera||ctx.camera).quaternion);f.bar.rotateY(-f.root.rotation.y);
    });
    const slide=ctx.state.combat.dodge,p=ctx.state.explorer;
    dustTime-=dt;
    if(slide&&p.speed>.5&&dustTime<=0) {
      dustTime=.05;
      for(const side of [-1,1]) {
        const x=p.x+slide.z*side*.2,z=p.z-slide.x*side*.2;
        const geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x,.035,z),new THREE.Vector3(x-slide.x*.65,.035,z-slide.z*.65)]);
        const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:'#a8dbdc',transparent:true,opacity:.5,depthWrite:false}));
        ctx.world.add(line);tracers.push({line,life:.2,duration:.4});
      }
    }
    tracers=tracers.filter(t=>{t.life-=dt;t.line.material.opacity=Math.max(0,t.life/t.duration);if(t.life>0)return true;t.line.removeFromParent();t.line.geometry.dispose();t.line.material.dispose();return false;});
  }
};
