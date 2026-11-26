import * as THREE from 'three';
import { phaseOf, blend } from '../sim/time.js';
import { bakeSkyLight } from './skyLight.js';
// Ciclo de luz del día. Lee la franja (Mañana, Tarde, Noche) y mueve el sol, cambia los colores y avisa a los demás
// cuánto de noche es (ctx.night, de 0 a 1). Al cambiar de franja la luz se desliza en un par de segundos.
const KEYS = [
  { sun: '#fff0d4', sunI: 2.8, dir: [70, 50, -42],  sky: '#8bb8d9', ground: '#5e4d3b', hemiI: 1.2,  bg: '#22382c', night: 0 }, // Mañana
  { sun: '#ffc27a', sunI: 2.9, dir: [-72, 34, -26], sky: '#d9cbc0', ground: '#615549', hemiI: 1.0, bg: '#2c3a28', night: 0 }, // Tarde
  { sun: '#a5bbd6', sunI: 1.1,  dir: [-26, 58, 44],  sky: '#71849b', ground: '#303b43', hemiI: .65,  bg: '#0a1018', night: 1 }  // Noche
];
const SPEED = .5; // franjas por segundo
const ca = new THREE.Color(), cb = new THREE.Color(), va = new THREE.Vector3(), vb = new THREE.Vector3();
let phase = null;
const sky = new THREE.Color(), horizon = new THREE.Color(), ground = new THREE.Color();
const mix = (a, b, t) => a + (b - a) * t;
const color = (target, key, t) => target.copy(ca.set(KEYS[key.from][key.name])).lerp(cb.set(KEYS[key.to][key.name]), t);

export default {
  id: 'daylight', label: 'Luz del día y la noche',
  update(ctx, dt) {
    const goal = phaseOf(ctx.state);
    if (phase === null) phase = goal;                       // al abrir la partida no hay transición
    const d = goal - phase; phase += Math.sign(d) * Math.min(Math.abs(d), SPEED * dt);
    const { from, to, t: raw } = blend(phase), t = raw * raw * (3 - 2 * raw);
    const A = KEYS[from], B = KEYS[to], { sun, hemi } = ctx.lights;
    sun.color.copy(ca.set(A.sun)).lerp(cb.set(B.sun), t); sun.intensity = mix(A.sunI, B.sunI, t);
    hemi.color.copy(ca.set(A.sky)).lerp(cb.set(B.sky), t); hemi.groundColor.copy(ca.set(A.ground)).lerp(cb.set(B.ground), t); hemi.intensity = mix(A.hemiI, B.hemiI, t);
    ctx.scene.background.copy(ca.set(ctx.cam.thirdPerson ? A.sky : A.bg)).lerp(cb.set(ctx.cam.thirdPerson ? B.sky : B.bg), t);
    ctx.sunDir.copy(va.set(...A.dir).normalize()).lerp(vb.set(...B.dir).normalize(), t).normalize();
    ctx.night = mix(A.night, B.night, t);
    // Luz rebotada del cielo: se hornea con los colores de esta franja; durante el cambio, unas pocas veces (cada 1/6).
    if (ctx.renderer) {
      const q = Math.round(t * 6) / 6;
      sky.copy(ca.set(A.sky)).lerp(cb.set(B.sky), q); ground.copy(ca.set(A.ground)).lerp(cb.set(B.ground), q);
      horizon.copy(sky).lerp(ground, .25).offsetHSL(0, 0, .06);
      bakeSkyLight(ctx.renderer, ctx.scene, sky, horizon, ground);
    }
    // La neblina toma el color del horizonte; en la vista panorámica (cámara alta y lejana) es mucho más tenue.
    if (ctx.scene.fog) { ctx.scene.fog.color.copy(ctx.scene.background); ctx.scene.fog.density = ctx.cam.thirdPerson ? .0055 : .0016; }
  }
};
