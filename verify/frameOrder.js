import assert from 'node:assert/strict';
import { register, updateAll } from '../src/core/systems.js';
import scene from '../src/world/scene.js';
import { followPose } from '../src/world/followCamera.js';
export const frameChecks=[['la cámara ve el desplazamiento del mismo cuadro con tiempos variables',()=>{
  assert.equal(typeof scene.lateUpdate,'function');assert.equal(scene.update,undefined);
  const ctx={actor:{x:0,y:0,z:0},cam:{walkDistance:3.6,pitch:0}};
  register({id:'test-camera',lateUpdate(c){c.pose=followPose(c.actor,true,c.cam,0);}});
  register({id:'test-move',update(c,dt){c.actor.x+=3*dt;}});
  for(const dt of [1/60,1/30,1/144,.05]){
    updateAll(ctx,dt);assert.equal(ctx.pose.target[0],ctx.actor.x);
    assert(Math.abs(ctx.pose.position[0]-(ctx.actor.x-.8))<1e-10);
  }
}]];
