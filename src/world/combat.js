import * as THREE from 'three';
import { on } from '../core/events.js';
import { DUELIST } from '../data/combat.js';
import { loadCharacter, createCharacter } from './characterModel.js';
import { makeCombatKit } from './combatKit.js';
let figures=[],tracers=[],sparks=[],dustTime=0;
const sparkAt=new THREE.Vector3();
export default {
  id:'combatWorld',label:'Muñecos y efectos de combate',
  init(ctx) {
    on('combat:shot',({from,to})=>{
      const geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(from.x,from.y,from.z),new THREE.Vector3(to.x,to.y,to.z)]);
      const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:'#ffe498',transparent:true,opacity:1}));
      ctx.world.add(line);tracers.push({line,life:.12,duration:.12});
    });
    // Chispas cuando Mairead bloquea (más grandes si se le rompe la guardia).
    on('combat:block',({id,broken})=>{
      const f=figures.find(x=>x.id===id);if(!f)return;
      (f.model?.weaponGrip||f.root).getWorldPosition(sparkAt);sparkAt.y+=f.model?.weaponGrip?.25:1.4;
      for(let i=0;i<(broken?14:8);i++){
        const m=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,.05),new THREE.MeshBasicMaterial({color:i%2?'#fff4c8':'#ffc35a',transparent:true}));
        m.position.copy(sparkAt);ctx.world.add(m);
        const a=Math.random()*Math.PI*2,u=Math.random()*1.5+.5,v=(broken?4:2.6)*(.6+Math.random()*.6);
        sparks.push({m,vel:new THREE.Vector3(Math.cos(a)*v*.7,u*v*.5,Math.sin(a)*v*.7),life:.35});
      }
    });
  },
  build(ctx) {
    figures=[];tracers=[];sparks=[];
    for(const target of ctx.state.combat.targets) {
      const root=new THREE.Group(),mat=new THREE.MeshLambertMaterial({color:target.retaliates?'#a65e4a':'#9a855b'});
      const box=(w,h,d,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;root.add(m);return m;};
      box(.7,.85,.4,0,1,0);box(.4,.4,.4,0,1.65,0);box(.15,.6,.15,-.2,.3,0);box(.15,.6,.15,.2,.3,0);
      const arm=box(1.3,.14,.14,0,1.3,0);
      const bar=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.1),new THREE.MeshBasicMaterial({color:'#91e3b3',side:THREE.DoubleSide}));bar.position.y=2.1;root.add(bar);
      const ring=new THREE.Mesh(new THREE.RingGeometry(2.35,2.5,48),new THREE.MeshBasicMaterial({color:'#f2b44b',transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}));
      ring.rotation.x=-Math.PI/2;ring.position.set(target.x,.035,target.z);ctx.world.add(root,ring);
      const figure={id:target.id,root,mat,arm,bar,ring,block:0};figures.push(figure);
      // Mairead: el modelo 3D con espada reemplaza a los bloques en cuanto carga.
      if(target.kind==='duelist') {
        mat.color.set('#7c4a5a');
        const world=ctx.world;
        loadCharacter('models/Mairead.glb').then(gltf=>{
          if(!gltf||ctx.world!==world)return;
          figure.model=createCharacter(gltf);root.add(figure.model.root);
          root.children.forEach(o=>{if(o!==figure.model.root&&o!==bar)o.visible=false;});
          figure.kit=makeCombatKit(root);
        });
      }
    }
  },
  update(ctx,dt) {
    const c=ctx.state.combat,ewan=ctx.state.explorer;
    ctx.state.combat.targets.forEach((t,i)=>{
      const f=figures[i];f.root.position.set(t.x,0,t.z);
      if(t.kind==='duelist'){updateDuelist(f,t,c,ewan,ctx,dt);return;}f.root.rotation.z=t.hp?Math.sin(t.flash*50)*t.flash*.4:Math.PI/2;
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
    sparks=sparks.filter(k=>{
      k.life-=dt;k.vel.y-=9*dt;k.m.position.addScaledVector(k.vel,dt);k.m.material.opacity=Math.max(0,k.life/.35);
      if(k.life>0)return true;k.m.removeFromParent();k.m.geometry.dispose();k.m.material.dispose();return false;
    });
    tracers=tracers.filter(t=>{t.life-=dt;t.line.material.opacity=Math.max(0,t.life/t.duration);if(t.life>0)return true;t.line.removeFromParent();t.line.geometry.dispose();t.line.material.dispose();return false;});
  }
};

// Mairead en duelo: mira hacia donde la orienta la simulación, levanta el bloqueo cuando Ewan ataca de cerca,
// hace el corte diagonal cuando contraataca y se tambalea si le rompen la guardia.
function updateDuelist(f,t,c,p,ctx,dt) {
  const D=DUELIST,d=Math.hypot(p.x-t.x,p.z-t.z),alive=t.hp>0;
  f.root.rotation.set(0,t.heading,alive?0:Math.PI/2);
  f.ring.position.set(t.x,.035,t.z);f.ring.visible=alive&&t.state==='windup';f.ring.material.opacity=.25+.5*(1-t.timer/D.windup);
  f.bar.scale.x=Math.max(.001,t.hp/t.maxHp);f.bar.visible=alive;f.bar.position.y=2.1;
  f.bar.quaternion.copy((ctx.viewCamera||ctx.camera).quaternion);f.bar.rotateY(-f.root.rotation.y);
  f.mat.color.set(t.flash>0?'#fff1c3':'#7c4a5a');
  if(!f.model)return;
  // Del estado de la simulación a la fase del corte (combatMotion): carga hasta justo antes de pegar, pega, se recupera.
  let action=null,progress=0;
  if(t.state==='windup'){action='sword';progress=.38*(1-t.timer/D.windup);}
  else if(t.state==='strike'){action='sword';progress=.38+.14*(1-t.timer/D.strike);}
  else if(t.state==='recover'){action='sword';progress=.52+.48*(1-t.timer/D.recover);}
  const threatened=t.state==='guard'&&!!c.attack&&d<3.5;
  f.block=THREE.MathUtils.damp(f.block,t.blockShow>0||threatened?1:0,14,dt);
  f.model.update(dt,alive?t.speed:0,{armed:true,weapon:'sword',action,progress,move:'diagonal',blocking:t.state==='guard'?f.block:0,stunned:t.state==='stagger',scratch:false});
  // Aturdida: se tambalea.
  if(t.state==='stagger')f.model.root.rotation.z=Math.sin(ctx.time*11)*.09;else f.model.root.rotation.z=0;
  f.kit?.update(alive?{weapon:'sword',hp:t.hp,attack:null}:null,f.model.rightHand,f.model.weaponGrip);
}
