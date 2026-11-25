// Encuadre visual: barco completo o seguimiento cercano a la altura de Ewan.
export function followPose(actor, walking, cam, yaw, aspect = 1) {
  const distance = walking ? cam.walkDistance : cam.boatDistance * Math.max(1, 1 / aspect);
  const elevation = (walking ? .04 : .32) + cam.pitch;
  const height = walking ? (actor.swimming ? .7 : 1.35) : 2;
  const target = [actor.x, (actor.y || 0) + height, actor.z];
  const horizontal = distance * Math.cos(elevation);
  const shoulder = walking ? .8 : 0;
  return {
    target,
    position: [target[0] - Math.sin(yaw) * horizontal - Math.cos(yaw) * shoulder,
      target[1] + distance * Math.sin(elevation),
      target[2] - Math.cos(yaw) * horizontal + Math.sin(yaw) * shoulder]
  };
}
