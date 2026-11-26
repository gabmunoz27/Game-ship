import * as THREE from 'three';
import { ARCHETYPES, DOOR_HEIGHT, PLAYER_HEIGHT } from '../maps/puertoMarea.js';
import { glow, glowOff } from './townKit.js';
// Casas modulares de Puerto Marea, listas para cambiarlas por modelos .glb hechos en Blender:
// cada casa es un THREE.Group con el origen (0,0,0) en el umbral de la puerta, a ras del suelo, y el frente mirando a +Z.
// El cuerpo va de z = 0 (fachada) a z = -d. Todas las medidas salen de la altura de Ewan (PLAYER_HEIGHT).

const mats = new Map();
/** Material mate y facetado (sin brillo de plástico). */
export const matte = color => {
  if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: .9, metalness: 0, flatShading: true }));
  return mats.get(color);
};
const box = (g, w, h, d, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? matte(color) : color);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m;
};

const STORY = DOOR_HEIGHT + .7;                 // alto de cada planta: la puerta y su dintel
const WIN = { w: .8, h: .95, y: PLAYER_HEIGHT * .78 };   // ventanas con el centro a la altura del pecho
const DOOR_W = 1.1;
const PALETTES = {
  walls: ['#e6ddc7', '#d8cbb0', '#cbbba0', '#e2d2b8', '#bfb39b'],
  stone: ['#8d897f', '#9b958a', '#7c7970', '#a39e92'],
  roof: ['#8a6a55', '#9a5f45', '#6d7a86', '#a5794e', '#7f6c5c'],
  timber: '#3b2b21', door: ['#5b3f2b', '#3f5560', '#6a3b30', '#4d5a3a'], wood: '#7a5a3c'
};
const pick = (list, seed, k) => list[Math.abs(Math.floor(seed / k)) % list.length];

// Ventana con marco de madera que sobresale, alféizar y (si toca) jardinera con flores.
function windowAt(g, x, y, z, ry, planter, seed) {
  const w = new THREE.Group(); w.position.set(x, y, z); w.rotation.y = ry; g.add(w);
  // Vidrio: de noche la mayoría se enciende en ámbar; más o menos una de cada cuatro queda a oscuras.
  box(w, WIN.w, WIN.h, .04, (seed * 7 + Math.round(x * 3 + y * 5 + ry * 11)) % 4 === 0 ? glowOff : glow, 0, 0, .01);
  for (const sx of [-1, 1]) box(w, .1, WIN.h + .14, .14, PALETTES.timber, sx * (WIN.w / 2 + .03), 0, .05);
  box(w, WIN.w + .16, .1, .14, PALETTES.timber, 0, WIN.h / 2 + .03, .05);
  box(w, .06, WIN.h, .06, PALETTES.timber, 0, 0, .04);                          // parteluz
  box(w, WIN.w + .3, .09, .26, '#9a9184', 0, -WIN.h / 2 - .05, .12);           // alféizar de piedra
  if (planter) {
    box(w, WIN.w + .1, .24, .26, PALETTES.wood, 0, -WIN.h / 2 - .2, .2);
    for (let k = 0; k < 4; k++) box(w, .14, .14, .14, ['#c75b5b', '#e0c35a', '#c07ab8', '#e8e3d8'][(seed + k) % 4], -WIN.w / 2 + .15 + k * .22, -WIN.h / 2 - .02, .2);
  }
}
function door(g, color) {
  box(g, DOOR_W + .22, DOOR_HEIGHT + .12, .14, PALETTES.timber, 0, (DOOR_HEIGHT + .12) / 2, .02);  // marco
  box(g, DOOR_W, DOOR_HEIGHT, .08, color, 0, DOOR_HEIGHT / 2, .06);                                // hoja, a ras del piso
  box(g, .08, .08, .06, '#c9a95c', DOOR_W * .32, DOOR_HEIGHT * .48, .12);                           // tirador
  box(g, DOOR_W + .5, .18, .55, '#8e887c', 0, -.09, .27);                                          // escalón de piedra
}
// Zócalo de piedra: baja desde el piso hasta más abajo del terreno para absorber la pendiente.
function plinth(g, w, d, depth, stone, x = 0, z = -d / 2) {
  box(g, w + .3, depth + .1, d + .3, stone, x, -(depth + .1) / 2 + .05, z);
}
// Tejado a dos aguas con aleros: la cumbrera corre a lo largo del frente (x); los hastiales quedan en los costados.
function roof(g, w, d, y, color, wall, pitch = .62, along = 'x', x = 0, z = -d / 2) {
  const span = along === 'x' ? d : w, len = (along === 'x' ? w : d) + .7, rise = span / 2 * Math.tan(pitch);
  const slope = Math.hypot(span / 2, rise) + .45, t = .16;
  for (const s of [-1, 1]) {
    const m = box(g, along === 'x' ? len : slope, t, along === 'x' ? slope : len, color, 0, 0, 0);
    if (along === 'x') { m.rotation.x = s * pitch; m.position.set(x, y + rise / 2 - .05, z + s * span / 4); }
    else { m.rotation.z = -s * pitch; m.position.set(x + s * span / 4, y + rise / 2 - .05, z); }
  }
  // Hastiales (triángulos del muro).
  const shape = new THREE.Shape([new THREE.Vector2(-span / 2, 0), new THREE.Vector2(span / 2, 0), new THREE.Vector2(0, rise)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: .12, bevelEnabled: false });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(geo, matte(wall));
    // Girado 90°, el triángulo se extruye hacia +X: el de la derecha arranca .12 antes del muro, el de la izquierda en el muro.
    if (along === 'x') { m.rotation.y = Math.PI / 2; m.position.set(s > 0 ? x + w / 2 - .12 : x - w / 2, y, z); }
    else m.position.set(x, y, z + s * ((len - .7) / 2) - (s > 0 ? .12 : 0));
    g.add(m);
  }
  box(g, along === 'x' ? len : .22, .2, along === 'x' ? .22 : len, PALETTES.timber, x, y + rise + .02, z);   // cumbrera
  return rise;
}
function chimney(g, x, z, top, stone) {
  box(g, .7, top + .9, .7, stone, x, (top + .9) / 2 - .1, z);
  box(g, .86, .16, .86, '#6f6b63', x, top + .85, z);
}
// Entramado: postes en las esquinas, viga entre plantas y diagonales en la fachada.
function framing(g, w, d, y0, h, diagonals) {
  const T = PALETTES.timber, p = .16;
  for (const sx of [-1, 1]) for (const z of [.02, -d - .02]) box(g, p, h, p, T, sx * (w / 2 + .02), y0 + h / 2, z);
  box(g, w + .2, .16, .14, T, 0, y0 + h, .05); box(g, w + .2, .14, .14, T, 0, y0 + .07, .05);
  for (const sx of [-1, 1]) box(g, .14, .16, d + .2, T, sx * (w / 2 + .05), y0 + h, -d / 2);
  if (diagonals) for (const sx of [-1, 1]) {
    const len = Math.hypot(w / 2 - .9, h * .8), a = Math.atan2(h * .8, w / 2 - .9);
    box(g, len, .12, .1, T, sx * (w / 4 + .45), y0 + h / 2, .06, 0, 0, sx * a);
  }
}

/** Crea una casa del arquetipo pedido (h: datos del trazado: tipo, semilla, anexo, zócalo, detalle). */
export function makeHouse(h) {
  const a = ARCHETYPES[h.type], g = new THREE.Group(), s = h.seed;
  const wall = pick(PALETTES.walls, s, 1), stone = pick(PALETTES.stone, s, 7), roofColor = pick(PALETTES.roof, s, 13), doorColor = pick(PALETTES.door, s, 29);
  const { w, d } = a, planters = h.detail === 'planters';
  plinth(g, w, d, h.plinth, stone);
  door(g, doorColor);

  if (h.type === 'twostory') {
    // Planta baja de piedra; la de arriba sobresale (voladizo) y es de entramado con diagonales.
    box(g, w, STORY, d, stone, 0, STORY / 2, -d / 2);
    const over = .35, up = STORY, W2 = w + over * 2, D2 = d + over;
    box(g, W2 + .1, .22, D2 + .1, PALETTES.timber, 0, up + .11, -d / 2 + over / 2);                 // vigas del voladizo
    box(g, W2, STORY - .2, D2, wall, 0, up + .22 + (STORY - .2) / 2, -d / 2 + over / 2);
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) box(g, .14, .3, .14, PALETTES.timber, sx * (w / 2 - .2 - k * (w / 2 - .5) / 2), up - .1, over * .6);   // canes
    framing(g, W2, D2, up + .22, STORY - .2, true);
    for (const sx of [-1, 1]) windowAt(g, sx * w * .3, WIN.y, .02, 0, planters, s + sx);
    for (const sx of [-1, 1]) windowAt(g, sx * W2 * .28, up + .22 + WIN.y, over + .02, 0, planters, s + sx + 3);
    windowAt(g, W2 / 2 + .02, up + .22 + WIN.y, -d / 2, Math.PI / 2, false, s);
    const top = up + .22 + STORY - .2;
    const rise = roof(g, W2, D2, top, roofColor, wall, .66, 'x', 0, -d / 2 + over / 2);
    if (h.detail === 'balcony') {
      box(g, 1.9, .14, .85, PALETTES.wood, 0, up + .2, over + .42);
      for (let k = 0; k <= 6; k++) box(g, .06, .7, .06, PALETTES.wood, -.9 + k * .3, up + .6, over + .82);
      box(g, 1.9, .08, .08, PALETTES.wood, 0, up + .95, over + .82);
    }
    if (h.chimney) chimney(g, -W2 / 2 + .5, -d * .7, top + rise * .8, stone);
  } else {
    box(g, w, STORY, d, wall, 0, STORY / 2, -d / 2);
    framing(g, w, d, 0, STORY, h.type === 'lshape');
    for (const sx of [-1, 1]) windowAt(g, sx * (w / 2 - .85), WIN.y, .02, 0, planters, s + sx);
    for (const sx of [-1, 1]) windowAt(g, sx * (w / 2 + .02), WIN.y, -d / 2, sx * Math.PI / 2, false, s);
    const rise = roof(g, w, d, STORY, roofColor, wall, h.type === 'cottage' ? .7 : .6);
    if (h.chimney) chimney(g, w / 2 - .6, -d * .65, STORY + rise * .85, stone);
    if (h.type === 'lshape') {
      // Anexo al costado, un poco más bajo y retrasado, con su propio tejado.
      const A = a.annex, ax = h.annexSide * (w / 2 + A.w / 2 - .05), az = -d + A.d / 2 - .3, ah = STORY - .45;
      plinth(g, A.w, A.d, h.plinth, stone, ax, az);
      box(g, A.w, ah, A.d, wall, ax, ah / 2, az);
      windowAt(g, ax, WIN.y, az + A.d / 2 + .02, 0, planters, s + 5);
      roof(g, A.w, A.d, ah, roofColor, wall, .6, 'z', ax, az);
      box(g, .16, ah, .16, PALETTES.timber, ax + h.annexSide * A.w / 2, ah / 2, az + A.d / 2);
    }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** Barril o caja junto a la entrada. */
export function prop(kind) {
  const g = new THREE.Group();
  if (kind === 'barrel') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.3, .27, .78, 8), matte('#7a5536')); m.position.y = .39; g.add(m);
    for (const y of [.15, .63]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .05, 8), matte('#4a4440')); r.position.y = y; g.add(r); }
  } else {
    box(g, .62, .55, .62, '#a07a4f', 0, .275, 0);
    box(g, .64, .07, .64, '#7e5c3a', 0, .54, 0);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
