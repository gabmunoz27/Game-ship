import * as THREE from 'three';
import { mapOf } from '../maps/index.js';
import { walkTime, boardTime, returnTime, progress } from '../sim/intro.js';
import { dialogue } from '../data/intro.js';
import { townFrame } from './townKit.js';
import { makeEwan, makeMairead } from './ewan.js';
import { loadEwan, createEwan } from './ewanModel.js';
import { loadCharacter, createCharacter } from './characterModel.js';

const ease = x => THREE.MathUtils.smoothstep(x, 0, 1);
const aim = new THREE.Vector3(), helm = new THREE.Vector3();
let ewan, mairead, P, camera, side, model = null, maireadModel = null, generation = 0;
const last = new THREE.Vector3();

export default {
  id: 'introScene', label: 'Ewan en el muelle',
  init(ctx) { camera = ctx.camera.clone(); },
  build(ctx) {
    const build = ++generation;
    model = maireadModel = null;
    ewan = mairead = null;
    const map = mapOf(ctx.state), port = map.portOf('portDun');
    if (!port) return;
    P = townFrame(map, port);
    // La cámara mira desde un costado del muelle: así Ewan y Mairead se ven frente a frente y el barco queda detrás.
    side = [-14 * port.t[0] - 6 * port.n[0], -14 * port.t[1] - 6 * port.n[1]];
    ewan = makeEwan(); mairead = new THREE.Group(); mairead.name = 'Mairead';
    const fallback = makeMairead(); fallback.scale.setScalar(1.45); mairead.add(fallback);
    ewan.figure.scale.setScalar(1.3);
    mairead.position.set(...P(-.45, -8.6));
    mairead.rotation.y = Math.atan2(-port.n[0], -port.n[1]);
    mairead.visible = true; ewan.figure.visible = false;
    ctx.world.add(ewan.figure, mairead);
    // Ewan modelado en 3D (public/models/ewan.glb): cuando termina de cargar reemplaza a la figura de bloques.
    const world = ctx.world;
    loadEwan().then(gltf => {
      if (!gltf || build !== generation) return;
      model = createEwan(gltf); model.root.scale.setScalar(1.05); model.root.visible = false;
      world.add(model.root);
    });
    loadCharacter('models/Mairead.glb').then(gltf => {
      if (!gltf || build !== generation) return;
      const character = createCharacter(gltf);
      character.root.scale.setScalar(1.05); // Misma altura de referencia que Ewan, pies sobre las tablas.
      character.update(0, 0, { scratch: false });
      mairead.add(character.root); fallback.visible = false; maireadModel = character;
    }).catch(err => console.warn('No se pudo preparar Mairead; sigue la figura de bloques.', err));
  },
  update(ctx, dt = 0) {
    const i = ctx.state.intro;
    ctx.introCamera = null;
    if (maireadModel) maireadModel.update(dt, 0, {
      talking: i?.stage === 'talk' && dialogue[i.line]?.speaker === 'Mairead' && progress(i) < 1,
      scratch: false
    });
    if (!i) { if (ewan) ewan.figure.visible = false; if (model) model.root.visible = false; return; }
    const walk = ['waiting','black'].includes(i.stage) ? 0 : i.stage === 'walk' ? ease(i.elapsed / walkTime) : 1;
    const boarding = i.stage === 'return' ? 1 : i.stage === 'board' ? ease(i.elapsed / boardTime) : 0;
    const pullback = i.stage === 'return' ? ease(i.elapsed / returnTime) : 0;
    const actor = model ? model.root : ewan.figure;
    if (model) ewan.figure.visible = false;
    actor.visible = boarding < 1;
    last.copy(actor.position);
    actor.position.set(...P(.3, 1.3 - 7.4 * walk));   // se detiene a unos pasos de Mairead, sin encimarse
    ctx.helm.getWorldPosition(helm);
    // Dos pasos hasta el borde y un último impulso hasta el timón.
    actor.position.lerp(helm, boarding);
    actor.position.y += Math.sin(Math.PI * boarding) * .8;
    const stride = i.stage === 'walk' ? Math.sin(walk * Math.PI * 14) : 0;
    if (!model) actor.position.y += .055 * Math.abs(stride);   // el modelo 3D ya sube y baja con su animación
    actor.rotation.y = Math.atan2(helm.x - actor.position.x, helm.z - actor.position.z);
    if (i.stage === 'walk') {
      const [x,,z] = P(.3, -9);
      actor.rotation.y = Math.atan2(x - actor.position.x, z - actor.position.z);
    }
    if (i.stage === 'talk') actor.rotation.y = Math.atan2(mairead.position.x - actor.position.x, mairead.position.z - actor.position.z);
    mairead.rotation.y = Math.atan2(actor.position.x - mairead.position.x, actor.position.z - mairead.position.z);
    if (model) {
      // Velocidad sobre el muelle (sin contar el salto al barco) para que los pasos acompañen lo que avanza.
      const speed = dt > 0 && i.stage === 'walk' ? Math.hypot(actor.position.x - last.x, actor.position.z - last.z) / dt / actor.scale.x : 0;
      // Mueve las manos mientras dice su línea (el texto termina de aparecer cuando termina la voz).
      const talking = i.stage === 'talk' && dialogue[i.line]?.speaker === 'Ewan' && progress(i) < 1;
      model.update(dt, speed, { talking, scratch: i.stage === 'talk' });
    } else {
      actor.rotation.z = stride * .04;
      ewan.limbs.forEach((limb, n) => { limb.rotation.x = stride * ([1,-1,-1,1][n]) * .58; });
    }

    camera.copy(ctx.camera);
    aim.copy(actor.position).lerp(mairead.position, .33 * walk);
    aim.y += .85;
    camera.position.copy(aim);
    camera.position.x += side[0]; camera.position.y += 6 + 9 * (1 - walk); camera.position.z += side[1];

    camera.position.lerp(ctx.camera.position, pullback);
    camera.lookAt(aim.lerp(ctx.cameraFocus, pullback));
    const width = ctx.canvas.clientWidth / ctx.canvas.clientHeight;
    const shotHeight = Math.max(6.8, 6 / width) + 15 * (1 - walk);
    camera.zoom = THREE.MathUtils.lerp((camera.top - camera.bottom) / shotHeight, ctx.camera.zoom, pullback);
    camera.updateProjectionMatrix();
    ctx.introCamera = camera;
  }
};
