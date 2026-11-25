import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWaterReflection } from '../src/world/waterReflection.js';

// Doble del contrato de WebGLRenderer: el canvas usa píxeles CSS y DPR;
// cada render target tiene su propio viewport en píxeles físicos.
function check({ width = 2560, height = 1300, dpr = 2, offscreen = true, fail = false, perspective = false }) {
  const canvasViewport = new THREE.Vector4(0, 0, width, height);
  const destination = offscreen ? new THREE.WebGLRenderTarget(1700, 860) : null;
  let current = destination;
  const viewport = destination ? destination.viewport.clone() : canvasViewport.clone().multiplyScalar(dpr);
  const expected = viewport.clone(), color = new THREE.Color('#263b40');
  let alpha = .7, renders = 0;
  const renderer = {
    xr: { enabled: true }, shadowMap: { autoUpdate: true },
    getSize: v => v.set(width, height), getRenderTarget: () => current,
    getViewport: v => v.copy(canvasViewport),
    setViewport: v => viewport.copy(v).multiplyScalar(dpr).round(),
    getClearColor: c => c.copy(color), getClearAlpha: () => alpha,
    setClearColor: (c, a) => { color.set(c); alpha = a; },
    setRenderTarget: t => { current = t; viewport.copy(t ? t.viewport : canvasViewport.clone().multiplyScalar(dpr)); },
    clear() {},
    render(scene, camera) {
      renders++;
      assert.equal(mesh.visible, false);
      assert.equal(scene.background, null);
      assert(camera.projectionMatrix.elements.every(Number.isFinite));
      if (fail) throw new Error('Fallo de prueba');
    }
  };
  const scene = new THREE.Scene(), background = new THREE.Color('#233d30'); scene.background = background;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshLambertMaterial());
  const camera = perspective ? new THREE.PerspectiveCamera(40, width / height, .1, 600)
    : new THREE.OrthographicCamera(-40, 40, 25, -25, 1, 600);
  camera.position.set(0, 160, 112); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  let enabled = true;
  const reflection = createWaterReflection(mesh, () => enabled);
  try {
    if (fail) assert.throws(() => mesh.onBeforeRender(renderer, scene, camera), /Fallo de prueba/);
    else mesh.onBeforeRender(renderer, scene, camera);
    assert.equal(renders, 1);
    assert.equal(current, destination);
    assert.deepEqual(viewport.toArray(), expected.toArray(), 'El agua debe conservar el viewport del terreno');
    assert.equal(mesh.visible, true); assert.equal(scene.background, background);
    assert.equal(renderer.xr.enabled, true); assert.equal(renderer.shadowMap.autoUpdate, true);
    assert.equal(alpha, .7); assert.equal(color.getHexString(), '263b40');
    scene.overrideMaterial = new THREE.MeshNormalMaterial();
    mesh.onBeforeRender(renderer, scene, camera);
    assert.equal(renders, 1, 'El pase de normales no vuelve a dibujar el reflejo');
    scene.overrideMaterial.dispose();
    scene.overrideMaterial = null;
    enabled = false;
    mesh.onBeforeRender(renderer, scene, camera);
    assert.equal(renders, 1, 'Apagado no debe renderizar la escena reflejada');
    assert.equal(reflection.uReflectionEnabled.value, 0);
    assert.equal(current, destination);
    if (!fail) {
      enabled = true;
      mesh.onBeforeRender(renderer, scene, camera);
      assert.equal(renders, 2, 'Se puede reactivar el reflejo');
      assert.equal(reflection.uReflectionEnabled.value, 1);
    }
  } finally { mesh.material.dispose(); mesh.geometry.dispose(); destination?.dispose(); }
}

export const waterReflectionChecks = [
  ['conserva el viewport reducido del compositor en Retina', () => check({})],
  ['conserva el viewport tras cambiar a ventana estrecha', () => check({ width: 720, height: 1100, dpr: 1.5 })],
  ['conserva el viewport de la cámara perspectiva del prólogo', () => check({ perspective: true })],
  ['conserva el render directo al canvas', () => check({ offscreen: false })],
  ['restaura el destino y la visibilidad incluso si falla el reflejo', () => check({ fail: true })]
];
