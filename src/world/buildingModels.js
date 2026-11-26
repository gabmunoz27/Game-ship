import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { lamp } from './townKit.js';
import { INTERIORS } from '../maps/interiors/index.js';
// Edificios modelados del pueblo (public/models/pueblo/*.glb), con su textura aligerada a JPEG de 1024 px
// (`node scripts/glb-textura.mjs`). Si un modelo viene sin textura (colores por vértice, `scripts/glb-colores.mjs`)
// y sin normales, se calculan aquí, una por cara, y queda facetado como el resto del mundo.
//
// Nodos vacíos que vienen en el modelo (con sus "extras"):
//  · LUZ_* {solo_noche, color...}: faroles. Se marca una bombilla con el material `lamp`, así `lanterns.js` le pone
//    halo y una de sus 4 luces reales cuando Ewan pasa cerca.
//  · LUZ_* {haz_giratorio}: el faro. Un haz de luz que gira de noche.
//  · LUZ_* {interior}: faroles y fuego de adentro, siempre encendidos (con su color; el hogar parpadea).
//  · FX_Humo_*: chimeneas (por ahora sin humo).
const loader = new GLTFLoader(), cache = new Map();
// Las mallas de luces del modelo (cristales de los faroles): encendidas de noche como `lamp`, pero sin contar como
// bombilla (son muchas piezas en una malla; las bombillas las marcan los nodos LUZ_*).
export const windowLight = lamp.clone();
delete windowLight.userData.lantern;
const beamMat = new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
const beams = new Set();
// Bombillas de adentro: encendidas de día y de noche (lanterns.js lee userData.always, color y parpadeo).
const roomLamp = lamp.clone();
roomLamp.emissiveIntensity = 1.5;
// Edificios con interior: cada uno con su propio material de ventanas, para encenderlo mientras Ewan está adentro.
const rooms = new Set();

function prepare(gltf) {
  const root = gltf.scene;
  root.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    if (o.material.emissiveIntensity > 0 && o.material.emissive?.getHex()) { o.material = windowLight; o.castShadow = false; return; }
    if (!o.material.map) o.material.flatShading = true;
    o.castShadow = o.receiveShadow = true;
  });
  return root;
}

/** Promesa con un clon nuevo del edificio `kind` (CasaPescador, Taberna, Faro…). */
export function loadBuilding(kind) {
  if (!cache.has(kind)) cache.set(kind, loader.loadAsync(`${import.meta.env.BASE_URL}models/pueblo/${kind}.glb`).then(prepare));
  return cache.get(kind).then(src => {
    const g = src.clone(true);
    const add = [];
    g.traverse(o => {
      const x = o.userData;
      if (o.isMesh || !String(o.name).startsWith('LUZ_')) return;
      if (x.haz_giratorio) add.push([o, beam()]);
      else if (x.interior) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.12, 0), roomLamp); b.name = 'Bombilla interior';
        b.userData = { always: true, color: x.color || '#ffb060', flicker: !!x.parpadeo }; add.push([o, b]);
      }
      else if (x.solo_noche) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.12, 0), lamp); b.name = 'Bombilla'; add.push([o, b]); }
    });
    for (const [o, m] of add) o.add(m);
    if (INTERIORS[kind]) {
      const own = windowLight.clone();
      g.traverse(o => { if (o.isMesh && o.material === windowLight) o.material = own; });
      rooms.add({ root: g, material: own });
    }
    return g;
  });
}

function beam() {
  const g = new THREE.Group(); g.name = 'Haz del faro';
  // Dos conos opuestos, acostados, que salen de la linterna.
  for (const s of [1, -1]) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(2.2, 26, 12, 1, true), beamMat);
    c.rotation.z = s * Math.PI / 2; c.position.x = s * 13; g.add(c);
  }
  beams.add(g);
  return g;
}

/**
 * Cada cuadro: el emisivo de las ventanas sigue a `lamp` (salvo el edificio donde está Ewan, `insideRoot`, que se
 * ve encendido); el haz del faro gira y se enciende de noche.
 */
export function updateBuildings(night, t, insideRoot = null) {
  windowLight.emissiveIntensity = lamp.emissiveIntensity;
  for (const r of rooms) {
    if (!r.root.parent) { rooms.delete(r); continue; }
    r.material.emissiveIntensity = r.root === insideRoot ? Math.max(1.5, lamp.emissiveIntensity) : lamp.emissiveIntensity;
  }
  beamMat.opacity = Math.min(1, night * 1.3) * .16;
  for (const b of beams) {
    if (!b.parent) { beams.delete(b); continue; }
    b.visible = night > .05; b.rotation.y = t * .6;
  }
}
