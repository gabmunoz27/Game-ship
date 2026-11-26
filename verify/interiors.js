import assert from 'node:assert/strict';
import { MAPS } from '../src/maps/index.js';
import { villageLayout, interiorAt, BUILDINGS } from '../src/maps/puertoMarea.js';
import { INTERIORS, toModel, toWorld, clampToBox } from '../src/maps/interiors/index.js';
import { surface, pedestrianObstacles, obstructed } from '../src/maps/exploration.js';
// Interiores sin pantalla de carga: la Taberna de Puerto Marea (docs/INTERIORES-TABERNA.md).
const map = MAPS.lochMorag, def = INTERIORS.Taberna;
const tavern = () => villageLayout(map).buildings.find(b => b.kind === 'Taberna');
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

export const interiorChecks = [
  ['mundo ↔ modelo: ida y vuelta para varios giros', () => {
    for (const yaw of [0, .7, -1.9, Math.PI, 2.6]) {
      const b = { x: 12.5, z: -40, y: 2, yaw };
      for (const [lx, lz] of [[0, 0], [3.2, -1.4], [-4.7, 4.25]]) {
        const [x, z] = toWorld(b, lx, lz), [bx, bz] = toModel(b, x, z);
        assert(near(bx, lx) && near(bz, lz), `giro ${yaw}: (${lx}, ${lz}) → (${bx}, ${bz})`);
      }
    }
  }],
  ['la caja del modelo coincide con BUILDINGS.Taberna', () => {
    const a = def.bounds, b = BUILDINGS.Taberna;
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) assert(Math.abs(a[k] - b[k]) <= .1, `${k}: ${a[k]} / ${b[k]}`);
    assert(Math.abs(a.h - b.h) <= .1, 'alto');
  }],
  ['el hueco de la puerta está libre y los muros bloquean', () => {
    const b = tavern(), obs = pedestrianObstacles(map);
    const [dx, dz] = toWorld(b, def.door.x, def.door.z);
    assert(!obstructed(map, obs, dx, dz, surface(map, dx, dz).y), 'hueco de la puerta');
    for (const w of def.solids.filter(s => s.n.startsWith('Muro'))) {
      const [x, z] = toWorld(b, w.x, w.z);
      assert(obstructed(map, obs, x, z, b.y + .15), `${w.n} no bloquea`);
    }
  }],
  ['se entra caminando en línea recta desde 3 m afuera hasta el centro del salón', () => {
    const b = tavern(), obs = pedestrianObstacles(map);
    for (let lz = def.door.z + 3; lz >= 0; lz -= .1) {
      const [x, z] = toWorld(b, 0, lz);
      assert(!obstructed(map, obs, x, z, surface(map, x, z).y), `obstruido en lz ${lz.toFixed(2)}`);
    }
  }],
  ['la escalera sube de 0,15 a 2,8 m y la galería queda a 2,8 m', () => {
    const b = tavern(), st = def.floors.find(f => f.rampa), r = st.rampa;
    let last = -Infinity;
    for (let k = 0; k <= 10; k++) {
      const lz = r.desde + (r.hasta - r.desde) * k / 10, [x, z] = toWorld(b, st.x, lz), y = surface(map, x, z).y - b.y;
      assert(y >= last - 1e-9, `la rampa baja en lz ${lz.toFixed(2)}`); last = y;
    }
    const [x0, z0] = toWorld(b, st.x, r.desde), [x1, z1] = toWorld(b, st.x, r.hasta);
    assert(near(surface(map, x0, z0).y - b.y, r.y0, .01) && near(surface(map, x1, z1).y - b.y, r.y1, .01), 'extremos de la rampa');
    const [gx, gz] = toWorld(b, 0, -2.2);
    assert(near(surface(map, gx, gz).y, b.y + 2.8, .01), 'galería');
  }],
  ['bajo la galería: bloqueado desde el suelo, libre desde la galería', () => {
    const b = tavern(), obs = pedestrianObstacles(map), [x, z] = toWorld(b, 0, -2.05);
    assert(obstructed(map, obs, x, z, b.y + .15), 'desde el suelo');
    assert(!obstructed(map, obs, x, z, b.y + 2.8), 'desde la galería');
  }],
  ['interiorAt: null afuera (también junto al cuerpo saliente) y adentro en salón y vestíbulo', () => {
    const b = tavern(), at = (lx, lz) => interiorAt(map, ...toWorld(b, lx, lz));
    assert.equal(at(0, 8), null, 'frente a la puerta');
    assert.equal(at(3.5, 3.6), null, 'costado del cuerpo saliente');
    assert.equal(at(0, 0)?.zone, 0, 'salón');
    assert.equal(at(0, 3.6)?.zone, 1, 'vestíbulo');
  }],
  ['la cámara limitada cae dentro de la caja de su zona y bajo el techo', () => {
    const b = tavern();
    for (const [lx, lz] of [[0, 0], [3, -2], [0, 3.6], [-4, 2]]) {
      const inside = interiorAt(map, ...toWorld(b, lx, lz)), box = def.camera[inside.zone];
      // Poses de cámara simuladas: 3–4 m detrás de Ewan, a varias alturas y direcciones (algunas fuera de los muros).
      for (let a = 0; a < Math.PI * 2; a += .5) for (const h of [.1, 1.8, 7]) {
        const [px, pz] = toWorld(b, lx + Math.sin(a) * 3.6, lz + Math.cos(a) * 3.6);
        const [x, y, z] = clampToBox(b, box, px, b.y + h, pz), [mx, mz] = toModel(b, x, z);
        assert(mx >= box.minX - 1e-6 && mx <= box.maxX + 1e-6 && mz >= box.minZ - 1e-6 && mz <= box.maxZ + 1e-6, 'fuera de la caja');
        assert(y <= b.y + box.maxY + 1e-6 && y >= b.y + box.minY - 1e-6, 'atraviesa techo o piso');
      }
    }
  }]
];
