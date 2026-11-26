import * as THREE from 'three';
import { on } from '../core/events.js';
// Todos los faroles del mapa, en un solo lugar. Después de armar el mundo busca cada bombilla (material `lamp` de townKit)
// y le pone:
//  · un halo suave (sprite con degradado radial, suma de luz, sin escribir profundidad) que se corre un poco hacia la
//    cámara para que el poste o una pared cercana no lo corten;
//  · y, solo a los 4 faroles más cercanos a Ewan (o al barco), una luz real cálida. Así no se pasa del límite de luces
//    de WebGL y el celular no sufre; las luces se reasignan mientras se mueve.
const MAX_LIGHTS = 4, TOWARD_CAMERA = .45;
let bulbs = [], halos = [], halo = null, pool = [], recheck = 0, haloGroup = null, context = null;
const v = new THREE.Vector3(), cam = new THREE.Vector3();

function haloTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,236,190,1)'); g.addColorStop(.16, 'rgba(255,196,110,.7)'); g.addColorStop(.45, 'rgba(255,165,70,.22)'); g.addColorStop(1, 'rgba(255,150,50,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export default {
  id: 'lanterns', label: 'Faroles: halos y luces',
  init(ctx) {
    halo = new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });
    // Las luces viven en la escena (no en el mapa): sobreviven al cambio de mapa y siempre son las mismas 4.
    for (let i = 0; i < MAX_LIGHTS; i++) { const l = new THREE.PointLight('#ffaa44', 0, 12, 2); ctx.scene.add(l); pool.push(l); }
    // Los edificios modelados llegan después de armar el mapa: al cargar uno se vuelven a buscar las bombillas.
    on('lanterns:refresh', () => context && this.build(context));
  },
  build(ctx) {
    context = ctx;
    haloGroup?.removeFromParent();
    bulbs = []; halos = []; recheck = 0;
    ctx.world.updateMatrixWorld(true);
    ctx.world.traverse(o => { if (o.isMesh && o.material?.userData?.lantern && o.geometry.type !== 'CylinderGeometry') {
      const position=o.getWorldPosition(new THREE.Vector3());
      if(!(ctx.houseBounds||[]).some(box=>box.containsPoint(position)))bulbs.push(o);
    } });
    const group = haloGroup = new THREE.Group(); group.name = 'Halos de faroles';
    for (const b of bulbs) {
      const s = new THREE.Sprite(halo); s.scale.setScalar(1.9); s.renderOrder = 2;
      b.getWorldPosition(s.position); s.userData.base = s.position.clone(); s.userData.bulb = b.userData; group.add(s); halos.push(s);
    }
    ctx.world.add(group);
  },
  update(ctx, dt) {
    const night = ctx.night || 0, on = night > .02, camera = ctx.viewCamera || ctx.camera;
    halo.opacity = Math.min(1, night * 1.2) * .7;
    camera.getWorldPosition(cam);
    for (const s of halos) {
      s.visible = on;
      if (!on) continue;
      // Un poco hacia la cámara: el halo queda por delante del poste y de la pared donde cuelga el farol.
      v.copy(cam).sub(s.userData.base); const d = v.length();
      s.position.copy(s.userData.base).addScaledVector(v, Math.min(TOWARD_CAMERA, d * .5) / (d || 1));
    }
    // Las 4 luces reales van a los faroles más cercanos a Ewan; se recalcula unas 4 veces por segundo.
    recheck -= dt;
    if (recheck <= 0) {
      recheck = .25;
      const p = ctx.state.explorer?.active ? ctx.state.explorer : ctx.state.boat;
      const near = halos.map(s => ({ s, d: (s.userData.base.x - p.x) ** 2 + (s.userData.base.z - p.z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, MAX_LIGHTS);
      pool.forEach((l, i) => { const n = near[i]; l.visible = !!n; if (n) { l.position.copy(n.s.userData.base); l.userData.src = n.s.userData.bulb; } });
    }
    // Faroles de la calle: solo de noche. Los de adentro (userData.always): siempre, con su color; el hogar parpadea.
    for (const l of pool) {
      const src = l.userData.src;
      if (src?.always) {
        l.color.set(src.color);
        l.intensity = 6 * (src.flicker ? .82 + .1 * Math.sin(ctx.time * 11) + .08 * Math.sin(ctx.time * 23.7) : 1);
      } else { l.color.set('#ffaa44'); l.intensity = on ? night * 9 : 0; }
    }
  }
};
