import * as THREE from 'three';
import { vessels, condition } from '../sim/vessels.js';

// Solo presentación: la resistencia y los contactos se resuelven en sim/vessels.
let effects = [];
export default {
  id: 'vesselDamage', label: 'Daño visible de los barcos',
  build(ctx) {
    effects = vessels(ctx.state).map(v => {
      const root = new THREE.Group(), bar = new THREE.Group(), cracks = new THREE.Group();
      const dark = new THREE.LineBasicMaterial({ color: '#21180f' });
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        const z = (i - 1) * v.depth * .2;
        // Fisuras sobre las tablas de cubierta; el casco conserva su geometría.
        const points = [[side*v.width*.30,.4,z-.22],[side*v.width*.12,.405,z-.08],
          [side*v.width*.23,.41,z+.04],[side*v.width*.03,.415,z+.24]].map(p => new THREE.Vector3(...p));
        cracks.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), dark));
      }
      const smoke = [], flames = [], blocks = [];
      const smokeGeo = new THREE.IcosahedronGeometry(.35, 1);
      for (let i = 0; i < 6; i++) {
        const puff = new THREE.Mesh(smokeGeo, new THREE.MeshBasicMaterial({ color:'#6b7171', transparent:true, opacity:.4, depthWrite:false }));
        smoke.push(puff); root.add(puff);
      }
      const flameMat = new THREE.MeshBasicMaterial({ color:'#ff9638', toneMapped:false });
      for (let i = 0; i < 3; i++) {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(.17,.85,5), flameMat);
        flames.push(flame); root.add(flame);
      }
      for (let i = 0; i < v.hp; i++) {
        const block = new THREE.Mesh(new THREE.PlaneGeometry(.32,.22), new THREE.MeshBasicMaterial({ color:'#e6c77d', depthTest:false, toneMapped:false }));
        block.position.x = (i - (v.hp-1)/2)*.39; block.renderOrder=20; blocks.push(block); bar.add(block);
      }
      root.scale.y = v.rig === 'queche' ? 1.8 : 1;
      root.add(cracks); ctx.world.add(root, bar);
      return { id:v.id, root,bar,cracks,smoke,flames,blocks };
    });
  },
  update(ctx) {
    const all = vessels(ctx.state);
    for (const e of effects) {
      const v = all.find(v => v.id === e.id); if (!v) continue;
      const c = condition(ctx.state, v), damage = 1 - c.hp/c.maxHP;
      e.root.visible = damage > 0 && !ctx.state.intro;
      e.bar.visible = e.root.visible && Math.hypot(v.x-ctx.state.boat.x,v.z-ctx.state.boat.z)<40;
      if (!e.root.visible) continue;
      e.root.position.set(v.x,.14,v.z); e.root.rotation.y=Math.atan2(v.n[0],v.n[1]);
      e.bar.position.set(v.x,4.5,v.z); e.bar.quaternion.copy((ctx.introCamera || ctx.camera).quaternion);
      e.blocks.forEach((b,i)=>b.material.color.set(i<c.hp ? '#e6c77d' : '#463c34'));
      e.cracks.children.forEach((c,i)=>c.visible=i<Math.ceil(damage*6));
      e.smoke.forEach((p,i)=>{
        const life=(ctx.time*.28+i/6)%1;
        p.position.set(Math.sin(i*2.1+life)*.3+life*.7,.6+life*(2+damage*2),Math.cos(i*1.3)*.3);
        p.scale.setScalar((.35+life*1.5)*(.5+damage)); p.material.opacity=(1-life)*.5*damage;
      });
      e.flames.forEach((f,i)=>{
        f.visible=c.hp/c.maxHP<=.34;
        f.position.set((i-1)*.23,.75+Math.sin(ctx.time*8+i)*.08,0);
        f.scale.y=.8+.3*Math.sin(ctx.time*13+i*2);
      });
    }
  }
};
