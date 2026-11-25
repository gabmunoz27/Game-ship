import * as THREE from 'three';

// Pase auxiliar del agua: refleja la cámara activa sobre y = 0, también en la cinemática.
// La textura pequeña suaviza el reflejo y evita otro render a la resolución de la pantalla.
export function createWaterReflection(mesh, enabled = () => true) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
  const textureMatrix = new THREE.Matrix4(), inverseProjection = new THREE.Matrix4();
  const position = new THREE.Vector3(), direction = new THREE.Vector3(), up = new THREE.Vector3();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), corner = new THREE.Vector4();
  const size = new THREE.Vector2(), clearColor = new THREE.Color();
  let reflectedCamera;
  const strength = { value: enabled() ? 1 : 0 };

  mesh.onBeforeRender = (renderer, scene, camera) => {
    strength.value = enabled() ? 1 : 0;
    if (!strength.value) return; // Desactiva el render adicional, no solo su apariencia.
    if (scene.overrideMaterial) return; // El pase de normales no necesita otro reflejo.
    position.setFromMatrixPosition(camera.matrixWorld);
    if (position.y <= 0) return;
    if (!reflectedCamera || reflectedCamera.type !== camera.type) reflectedCamera = camera.clone();
    reflectedCamera.copy(camera, false);
    direction.set(0, 0, -1).transformDirection(camera.matrixWorld);
    up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    position.y *= -1; direction.y *= -1; up.y *= -1;
    reflectedCamera.position.copy(position);
    reflectedCamera.up.copy(up);
    reflectedCamera.lookAt(direction.add(position));
    reflectedCamera.updateMatrixWorld();

    textureMatrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
    textureMatrix.multiply(camera.projectionMatrix).multiply(reflectedCamera.matrixWorldInverse);

    // Recorte oblicuo general: excluye el fondo sumergido sin asumir cámara perspectiva.
    plane.set(up.set(0, 1, 0), -.015).applyMatrix4(reflectedCamera.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    inverseProjection.copy(camera.projectionMatrix).invert();
    corner.set(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(inverseProjection);
    clip.multiplyScalar(2 / clip.dot(corner));
    const p = reflectedCamera.projectionMatrix.elements;
    p[2] = clip.x - p[3]; p[6] = clip.y - p[7]; p[10] = clip.z - p[11]; p[14] = clip.w - p[15];
    reflectedCamera.projectionMatrixInverse.copy(reflectedCamera.projectionMatrix).invert();

    renderer.getSize(size);
    const scale = Math.min(.65, 768 / Math.max(size.x, size.y));
    const width = Math.max(1, Math.round(size.x * scale)), height = Math.max(1, Math.round(size.y * scale));
    if (target.width !== width || target.height !== height) target.setSize(width, height);

    const previousTarget = renderer.getRenderTarget(), background = scene.background;
    const clearAlpha = renderer.getClearAlpha(), xr = renderer.xr.enabled;
    const shadowUpdate = renderer.shadowMap.autoUpdate, visible = mesh.visible;
    renderer.getClearColor(clearColor);
    try {
      mesh.visible = false; // Evita reflejar el agua y entrar de nuevo en este pase.
      scene.background = null; // Alfa cero donde no hay objetos: conserva el azul del lago.
      renderer.setClearColor(0, 0);
      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false; // Reutiliza las sombras del render principal.
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, reflectedCamera);
    } finally {
      mesh.visible = visible; scene.background = background;
      renderer.setClearColor(clearColor, clearAlpha);
      renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = shadowUpdate;
      // Restaura también el viewport del destino. El composer puede tener otra
      // resolución que el canvas: setViewport(getViewport()) lo agrandaría por DPR
      // y desplazaría el agua respecto del terreno ya dibujado.
      renderer.setRenderTarget(previousTarget);
    }
  };

  // clearWorld libera el material; este recurso de GPU no es una textura del material.
  mesh.material.addEventListener('dispose', () => target.dispose());
  return { uReflectionEnabled: strength, uReflection: { value: target.texture }, uReflectionMatrix: { value: textureMatrix } };
}
