import * as THREE from 'three';
import { mapOf } from '../maps/index.js';
import { WALK_SPEED, RUN_SPEED } from '../core/movement.js';
import { followPose } from './followCamera.js';
import { createFinish } from './finish.js';
import { on } from '../core/events.js';
import { interiorAt } from '../maps/puertoMarea.js';
import { toModel, toWorld } from '../maps/interiors/index.js';
// Sombras del sol: nítidas cerca de Ewan (cuadro de ±45 m alrededor de la cámara de seguimiento); en la vista
// panorámica el cuadro se agranda para cubrir lo que se ve.
const SHADOW_NEAR = 45, SHADOW_MAP = 2048;
let shadowR = 0, wideR = 100;
// Cámara de seguimiento en tercera persona; la ortográfica queda como vista panorámica.
const SUN_DIR = new THREE.Vector3(70, 50, -42).normalize(), CAM_OFF = new THREE.Vector3(0, 160, 112);
const focus = new THREE.Vector3(), goal = new THREE.Vector3();
let renderer, camera, followCamera, sun, cam, finish;

function resize(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false);
  finish?.resize(w, h);
  if(followCamera){followCamera.aspect=w/h;followCamera.updateProjectionMatrix();}
  const a = w / h, vh = a < 1 ? cam.h * 1.25 : cam.h;
  Object.assign(camera, { left: -vh * a / 2, right: vh * a / 2, top: vh / 2, bottom: -vh / 2 }); camera.updateProjectionMatrix();
  // si se aleja mucho la cámara, la sombra del sol cubre más terreno
  wideR = Math.max(100, vh * a * .75);
}

// Cámara dentro de un edificio (Taberna): la caja de su zona (salón, vestíbulo) limita dónde puede ir, así no
// atraviesa muros ni techo. Al entrar, salir o cambiar de zona se pasa de una a otra suavemente (~0,35 s).
const room = { blend: 0, b: null, box: null };
const BOX_KEYS = ['minX', 'maxX', 'minZ', 'maxZ', 'minY', 'maxY'];
function roomCamera(map, actor, walking, dt) {
  const inside = walking ? interiorAt(map, actor.x, actor.z) : null;
  if (inside) {
    const goal = inside.def.camera[inside.zone] || inside.def.camera[0];
    if (!room.box || room.b !== inside.b || room.blend < .02) { room.box = { ...goal }; room.b = inside.b; }
    else for (const k of BOX_KEYS) room.box[k] = THREE.MathUtils.damp(room.box[k], goal[k], 9, dt);
  }
  room.blend = THREE.MathUtils.damp(room.blend, inside ? 1 : 0, 9, dt);
  if (room.blend < .001) { room.blend = 0; room.b = null; }
  return room.blend;
}
/** Lleva la posición de la cámara dentro de la caja de la zona (mezclada según room.blend). */
function clampToRoom(position) {
  const { b, box, blend } = room;
  if (!b || !blend) return;
  const [lx, lz] = toModel(b, position.x, position.z);
  const [x, z] = toWorld(b, THREE.MathUtils.clamp(lx, box.minX, box.maxX), THREE.MathUtils.clamp(lz, box.minZ, box.maxZ));
  const y = THREE.MathUtils.clamp(position.y, b.y + box.minY, b.y + box.maxY);
  position.set(position.x + (x - position.x) * blend, position.y + (y - position.y) * blend, position.z + (z - position.z) * blend);
}

export default {
  id: 'scene', label: 'Escena, luz y cámara',
  init(ctx) {
    const canvas = ctx.canvas;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    ctx.mobile = matchMedia('(pointer:coarse)').matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio, ctx.mobile ? 1.25 : 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#8bb8d9');
    // Neblina exponencial del color del horizonte (daylight.js la tiñe con el cielo de cada franja).
    scene.fog = new THREE.FogExp2('#8bb8d9', .0055);
    const hemi = new THREE.HemisphereLight('#8bb8d9', '#5e4d3b', 1.5);
    scene.add(hemi);
    sun = new THREE.DirectionalLight('#fff0d4', 3.1);
    sun.castShadow = true; sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    Object.assign(sun.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 1, far: 400 });
    sun.shadow.bias = -.0005; sun.shadow.normalBias = .04;
    scene.add(sun, sun.target);
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
    followCamera = new THREE.PerspectiveCamera(68, 1, .08, 1400);
    const world = new THREE.Group(); world.name = 'mapa'; scene.add(world);   // aquí va todo lo que cambia con el mapa
    // ctx.cam: zoom (h = alto visible), límites, y cámara libre (free) que mira a cam.target en vez de al barco. La usa la vista de desarrollador.
    cam = { thirdPerson: true, yaw: 0, yawOffset: 0, pitch: 0, boatDistance: 18, walkDistance: 3.6, h: 72, min: 30, max: 95, free: false, pan: new THREE.Vector3(), panLimit: 18, panning: false, target: new THREE.Vector3(), apply: () => resize(canvas) };
    Object.assign(ctx, { cam, cameraFocus: focus, scene, world, camera, followCamera, viewCamera: followCamera, renderer, lights: { sun, hemi }, sunDir: SUN_DIR.clone(), night: 0 });
    focus.set(ctx.state.boat.x, 0, ctx.state.boat.z);
    finish = createFinish(renderer, scene, camera, ctx.mobile, followCamera);
    // Botón "Efectos": oclusión ambiental y resplandor. De fábrica, encendidos en computadora y apagados en celular.
    let effects = !ctx.mobile;
    try { const saved = localStorage.getItem('lm-post-effects'); if (saved) effects = saved === 'on'; } catch {}
    ctx.graphics = { ...ctx.graphics, effects }; finish.setEffects(effects);
    on('graphics:effects', ({ enabled }) => {
      ctx.graphics.effects = !!enabled; finish.setEffects(!!enabled);
      try { localStorage.setItem('lm-post-effects', enabled ? 'on' : 'off'); } catch {}
    });
    resize(canvas);
    addEventListener('resize', () => resize(canvas));
    canvas.addEventListener('wheel', e => { e.preventDefault(); if(cam.thirdPerson&&!cam.free){const key=ctx.state.explorer?.active?'walkDistance':'boatDistance';const limits=ctx.state.explorer?.active?[2.5,6]:[15,30];cam[key]=Math.max(limits[0],Math.min(limits[1],cam[key]*(e.deltaY>0?1.08:.93)));return;} cam.h = Math.max(cam.min, Math.min(cam.max, cam.h * (e.deltaY > 0 ? 1.08 : .93))); resize(canvas); }, { passive: false });
  },
  lateUpdate(ctx, dt) {
    // Cerca de un muelle la cámara se corre hacia el pueblo para que se vea entero.
    const s = ctx.state, actor = s.explorer?.active ? s.explorer : s.boat, port = !s.explorer?.active && s.nearVillage && mapOf(s).portOf(s.nearVillage);
    if (ctx.snapCamera) { if (s.explorer?.active) { camera.zoom = 2.2; camera.updateProjectionMatrix(); } focus.set(actor.x, actor.y || 0, actor.z); cam.pan.set(0, 0, 0); ctx.snapCamera = false; }
    goal.set(actor.x, actor.y || 0, actor.z);
    if (port && !cam.free) { const c = port.center || port.land, k = port.camShift || .5; goal.x += (c[0] - goal.x) * k; goal.z += (c[1] - goal.z) * k; }
    if (!cam.free) {
      if (!cam.panning) cam.pan.multiplyScalar(Math.exp(-dt * 1.4));
      goal.add(cam.pan);
      const dx = goal.x - actor.x, dz = goal.z - actor.z, distance = Math.hypot(dx, dz);
      if (distance > cam.panLimit) goal.set(actor.x + dx / distance * cam.panLimit, actor.y || 0, actor.z + dz / distance * cam.panLimit);
    }
    if (cam.free) { goal.copy(cam.target); focus.copy(goal); }   // cámara libre: sin retraso, así arrastrar se siente pegado al dedo
    else focus.lerp(goal, Math.min(1, dt * (port ? 1.2 : 2.5)));
    const targetZoom = !cam.free && s.explorer?.active ? 2.2 : port && !cam.free ? 1.13 : 1;
    if (camera.zoom !== targetZoom) {
      camera.zoom = cam.free || Math.abs(camera.zoom - targetZoom) < .0001 ? targetZoom
        : THREE.MathUtils.damp(camera.zoom, targetZoom, 2, dt);
      camera.updateProjectionMatrix();
    }
    camera.position.copy(focus).add(CAM_OFF); camera.lookAt(focus);
    const first = cam.thirdPerson && !cam.free && !s.intro;
    ctx.viewCamera = first ? followCamera : camera;
    if(first) {
      const walking=!!s.explorer?.active,b=s.boat;
      const yaw=walking?cam.yaw:Math.PI/2-b.heading+cam.yawOffset;
      ctx.viewYaw=yaw;
      const sprint=walking&&actor.grounded&&!actor.swimming&&actor.input?.run
        ? THREE.MathUtils.clamp((actor.speed-WALK_SPEED)/(RUN_SPEED-WALK_SPEED),0,1):0;
      const fov=THREE.MathUtils.damp(followCamera.fov,68+4*sprint,8,dt);
      if(Math.abs(fov-followCamera.fov)>.0001){followCamera.fov=fov;followCamera.updateProjectionMatrix();}
      // Adentro la cámara va un poco más cerca (×0,85), sin tocar la distancia que eligió el jugador con la rueda.
      const inRoom=roomCamera(mapOf(s),actor,walking,dt);
      const pose=followPose(actor,walking,inRoom?{...cam,walkDistance:cam.walkDistance*(1-.15*inRoom)}:cam,yaw,followCamera.aspect);
      followCamera.position.set(...pose.position);
      clampToRoom(followCamera.position);
      if(mapOf(s).indoor) {
        const bounds=mapOf(s).SIZE;
        followCamera.position.x=THREE.MathUtils.clamp(followCamera.position.x,-bounds.w/2+.65,bounds.w/2-.65);
        followCamera.position.z=THREE.MathUtils.clamp(followCamera.position.z,-bounds.d/2+.65,bounds.d/2-.65);
        followCamera.position.y=THREE.MathUtils.clamp(followCamera.position.y,.2,3.8);
      }
      followCamera.lookAt(...pose.target);
      followCamera.updateMatrixWorld();
    }
    // Cuadro de sombra: chico (nítido) siguiendo a Ewan o al barco; grande en la panorámica.
    const r = ctx.viewCamera === followCamera && !ctx.introCamera ? SHADOW_NEAR : wideR;
    if (r !== shadowR) { shadowR = r; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sun.shadow.camera.updateProjectionMatrix(); }
    // El centro se mueve de a un píxel de sombra: así los bordes no tiemblan al caminar.
    const texel = 2 * r / SHADOW_MAP, center = ctx.viewCamera === followCamera ? goal : focus;
    sun.target.position.set(Math.round(center.x / texel) * texel, 0, Math.round(center.z / texel) * texel);
    sun.position.copy(sun.target.position).addScaledVector(ctx.sunDir, 180);
  },
  render(ctx) { finish.render(ctx.introCamera || ctx.viewCamera || camera); }
};
