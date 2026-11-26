import * as THREE from 'three';
// IK de dos segmentos con codo explícito. El objetivo y el polo están en coordenadas mundiales.
export function solveArm(upper, lower, hand, target, pole) {
  upper.updateWorldMatrix(true,true);
  const shoulder=upper.getWorldPosition(new THREE.Vector3()),elbow=lower.getWorldPosition(new THREE.Vector3()),wrist=hand.getWorldPosition(new THREE.Vector3());
  const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist),direction=target.clone().sub(shoulder);
  const distance=THREE.MathUtils.clamp(direction.length(),Math.abs(a-b)+.001,a+b-.001);direction.normalize();
  const bend=pole.clone().sub(shoulder);bend.addScaledVector(direction,-bend.dot(direction)).normalize();
  const along=(a*a-b*b+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,a*a-along*along));
  const wantedElbow=shoulder.clone().addScaledVector(direction,along).addScaledVector(bend,height);
  const wantedHand=shoulder.clone().addScaledVector(direction,distance);
  const point=(bone,child,goal)=>{
    bone.updateWorldMatrix(true,true);
    const p=bone.getWorldPosition(new THREE.Vector3()),from=child.getWorldPosition(new THREE.Vector3()).sub(p).normalize(),to=goal.clone().sub(p).normalize();
    const delta=new THREE.Quaternion().setFromUnitVectors(from,to),world=bone.getWorldQuaternion(new THREE.Quaternion()),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    bone.quaternion.copy(parent.multiply(delta.multiply(world)));bone.updateWorldMatrix(false,true);
  };
  point(upper,lower,wantedElbow);point(lower,hand,wantedHand);
}
