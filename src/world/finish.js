import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Acabado del mundo, en este orden:
//  1. la escena (en HDR, sin tono todavía);
//  2. oclusión ambiental GTAO, sutil: sombras de contacto en esquinas, bajo los aleros y al pie de cajas y barriles;
//  3. resplandor (bloom) solo de lo muy brillante: bombillas de los faroles, ventanas de noche, brillos del sol;
//  4. OutputPass: tono ACES y paso a sRGB, una sola vez al final.
// La GTAO necesita saber si la cámara es de perspectiva u ortográfica al crearse: hay una para cada cámara.
// "Efectos" (setEffects) apaga oclusión y resplandor para equipos modestos; la imagen sigue correcta sin ellos.
const AO = {
  follow: { radius: .55, distanceExponent: 1.6, thickness: 1.2, scale: 1, samples: 12, blend: .7 },   // cámara detrás de Ewan
  wide:   { radius: 2.2, distanceExponent: 1.4, thickness: 4,   scale: 1, samples: 12, blend: .75 }   // vista panorámica
};
const BLOOM = { strength: .35, radius: .4, threshold: .85 };

export function createFinish(renderer, scene, camera, mobile = false, followCamera = null) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 });
  const composer = new EffectComposer(renderer, target);
  const beauty = new RenderPass(scene, camera);
  const makeAO = (cam, p) => {
    const pass = new GTAOPass(scene, cam, 1, 1);
    pass.updateGtaoMaterial(p); pass.blendIntensity = p.blend;
    pass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 16 });
    // Agua, lluvia, estelas y halos no son superficies opacas: no proyectan oclusión.
    const hide = pass.overrideVisibility.bind(pass);
    pass.overrideVisibility = () => {
      hide();
      scene.traverse(o => { if (o.isSprite || (o.isMesh && [].concat(o.material).some(m => m.transparent))) o.visible = false; });
    };
    // El pase de normales no debe recalcular las sombras del sol (ya están hechas para este cuadro).
    const draw = pass.renderOverride.bind(pass);
    pass.renderOverride = (...args) => {
      const update = renderer.shadowMap.autoUpdate;
      try { renderer.shadowMap.autoUpdate = false; draw(...args); } finally { renderer.shadowMap.autoUpdate = update; }
    };
    return pass;
  };
  const aoWide = makeAO(camera, AO.wide), aoFollow = followCamera ? makeAO(followCamera, AO.follow) : null;
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  const output = new OutputPass();
  composer.addPass(beauty); composer.addPass(aoWide); if (aoFollow) composer.addPass(aoFollow); composer.addPass(bloom); composer.addPass(output);
  let effects = true;
  return {
    resize(w, h) {
      // Evita multiplicar los buffers HDR en pantallas Retina grandes. El HTML sigue nítido.
      const ratio = Math.min(renderer.getPixelRatio(), Math.sqrt(4000000 / (w * h)));
      composer.setPixelRatio(ratio); composer.setSize(w, h);
      // La oclusión se calcula a media resolución (y se suaviza con su propio filtro): cuesta la cuarta parte.
      const scale = mobile ? .5 : .6, aw = Math.max(1, Math.round(w * ratio * scale)), ah = Math.max(1, Math.round(h * ratio * scale));
      aoWide.setSize(aw, ah); aoFollow?.setSize(aw, ah);
      bloom.setSize(Math.round(w * ratio * .5), Math.round(h * ratio * .5));
    },
    /** Oclusión ambiental y resplandor: encendidos o apagados (botón "Efectos"). */
    setEffects(on) { effects = !!on; },
    render(activeCamera) {
      beauty.camera = activeCamera;
      const follow = !!aoFollow && activeCamera === aoFollow.camera;
      aoFollow && (aoFollow.enabled = effects && follow);
      // Cámaras que no son ni la de seguimiento ni la panorámica (la de la cinemática): la oclusión de la panorámica
      // sirve si es ortográfica; si no, sin oclusión ese cuadro.
      aoWide.enabled = effects && !follow && activeCamera.isOrthographicCamera;
      if (aoWide.enabled) aoWide.camera = activeCamera;
      bloom.enabled = effects;
      composer.render();
    },
    dispose() {
      aoWide.dispose(); aoFollow?.dispose(); bloom.dispose(); beauty.dispose(); output.dispose(); composer.dispose();
    }
  };
}
