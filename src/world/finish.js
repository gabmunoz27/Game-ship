import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Acabado del mundo: contacto a media resolución y salida de color una sola vez.
// Sin desenfoque de cámara: los muelles y obstáculos deben seguir siendo legibles.
export function createFinish(renderer, scene, camera, mobile = false) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 });
  const composer = new EffectComposer(renderer, target);
  const beauty = new RenderPass(scene, camera), ao = new SSAOPass(scene, camera, 1, 1, 16);
  ao.kernelRadius = 1.8;
  const output = new OutputPass();
  ao.enabled = !mobile;
  composer.addPass(beauty); composer.addPass(ao); composer.addPass(output);
  // Agua, lluvia y estelas no son superficies opacas en el pase de contacto.
  const override = ao.overrideVisibility.bind(ao);
  ao.overrideVisibility = () => {
    override();
    scene.traverse(o => {
      if (o.isMesh && [].concat(o.material).some(m => m.transparent)) o.visible = false;
    });
  };
  const renderNormals = ao.renderOverride.bind(ao);
  ao.renderOverride = (...args) => {
    const update = renderer.shadowMap.autoUpdate;
    try {
      renderer.shadowMap.autoUpdate = false;
      renderNormals(...args);
    } finally { renderer.shadowMap.autoUpdate = update; }
  };
  let perspective;
  return {
    resize(w, h) {
      // Evita multiplicar los buffers HDR en pantallas Retina grandes. El HTML sigue nítido.
      composer.setPixelRatio(Math.min(renderer.getPixelRatio(), Math.sqrt(4000000 / (w * h))));
      composer.setSize(w, h);
      const scale = Math.min(.75, 960 / Math.max(w, h));
      ao.setSize(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
    },
    render(activeCamera) {
      beauty.camera = ao.camera = activeCamera;
      const p = activeCamera.isPerspectiveCamera ? 1 : 0;
      // En seguimiento cercano el SSAO reducido crea halos alrededor de las extremidades.
      // La luz del sol sigue proyectando la sombra real del personaje.
      ao.enabled = !mobile && !p;
      if (p !== perspective) {
        ao.ssaoMaterial.defines.PERSPECTIVE_CAMERA = p;
        ao.ssaoMaterial.needsUpdate = true; perspective = p;
      }
      const u = ao.ssaoMaterial.uniforms;
      u.cameraNear.value = activeCamera.near; u.cameraFar.value = activeCamera.far;
      u.cameraProjectionMatrix.value.copy(activeCamera.projectionMatrix);
      u.cameraInverseProjectionMatrix.value.copy(activeCamera.projectionMatrixInverse);
      // Umbrales en unidades de mundo, independientes del alcance de cada cámara.
      const range = activeCamera.far - activeCamera.near;
      ao.minDistance = .04 / range; ao.maxDistance = 2.5 / range;
      composer.render();
    },
    dispose() {
      ao.dispose(); ao.ssaoMaterial.dispose(); ao.noiseTexture.dispose();
      beauty.dispose(); output.dispose(); composer.dispose();
    }
  };
}
