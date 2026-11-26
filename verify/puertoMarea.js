import assert from 'node:assert/strict';
import { MAPS } from '../src/maps/index.js';
import { villageLayout, villageObstacles, PLAYER_HEIGHT, DOOR_HEIGHT } from '../src/maps/puertoMarea.js';
import { surface, pedestrianObstacles, obstructed } from '../src/maps/exploration.js';
// Puerto Marea: el terreno es la única fuente de verdad y el trazado del pueblo respeta pendientes, caminos y distancias.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const maps = [MAPS.lochMorag];
export const puertoMareaChecks = [
  ['el terreno del pueblo es el mismo que pisa Ewan y es llano en el puerto y la plaza', () => {
    for (const map of maps) {
      const L = villageLayout(map);
      assert.equal(map.height, map.getTerrainHeight, 'una sola función de altura');
      assert(Math.abs(L.plaza.y - 1.45) < .01, 'plaza a nivel del puerto');
      assert(map.getTerrainSlope(L.plaza.x, L.plaza.z) < .05, 'plaza llana');
      assert.equal(surface(map, L.plaza.x + 2, L.plaza.z).y, map.getTerrainHeight(L.plaza.x + 2, L.plaza.z));
    }
  }],
  ['el pueblo son solo casas modeladas (pescador y comerciante), varias y algunas en lo alto', () => {
    for (const map of maps) {
      const L = villageLayout(map), casas = L.buildings.filter(b => b.kind.startsWith('Casa'));
      assert.equal(L.houses.length, 0, 'sin casas modulares');
      assert(casas.length >= 10, `${map.id}: ${casas.length} casas`);
      for (const k of ['CasaPescador', 'CasaComerciante']) assert(casas.some(c => c.kind === k), `falta ${k}`);
      assert(Math.max(...casas.map(c => c.y)) > 6, 'algunas casas escalonadas en la colina');
    }
  }],
  ['las casas no se pisan, dejan callejones y no invaden caminos ni plaza', () => {
    for (const map of maps) {
      const L = villageLayout(map);
      L.houses.forEach((a, i) => L.houses.slice(i + 1).forEach(b =>
        assert(Math.hypot(a.cx - b.cx, a.cz - b.cz) >= a.r + b.r + 1.4 - 1e-9, `casas ${a.id} y ${b.id} demasiado juntas`)));
      for (const h of L.houses) {
        assert(L.nearestPath(h.cx, h.cz).distance >= h.d / 2 + L.pathWidth / 2 + .5 - 1e-9, 'casa sobre el camino');
        assert(Math.hypot(h.cx - L.plaza.x, h.cz - L.plaza.z) >= L.plaza.r, 'casa sobre la plaza');
      }
    }
  }],
  ['cada puerta mira al camino o a la plaza más cercanos (con su pequeña variación)', () => {
    for (const map of maps) {
      const L = villageLayout(map);
      for (const h of L.houses) {
        const p = L.nearestPath(h.x, h.z).point;
        const toPath = Math.abs(wrap(Math.atan2(p.x - h.x, p.z - h.z) - h.yaw)), toPlaza = Math.abs(wrap(Math.atan2(L.plaza.x - h.x, L.plaza.z - h.z) - h.yaw));
        assert(Math.min(toPath, toPlaza) < .7, `casa ${h.id} de espaldas (${toPath.toFixed(2)} / ${toPlaza.toFixed(2)})`);
      }
    }
  }],
  ['escala humana: puertas de 1,25 veces la altura de Ewan', () => {
    assert(Math.abs(DOOR_HEIGHT - PLAYER_HEIGHT * 1.25) < 1e-9);
  }],
  ['el bosque deja libres caminos, plaza y casas; Ewan choca con casas y troncos', () => {
    for (const map of maps) {
      const L = villageLayout(map), obs = pedestrianObstacles(map);
      assert(L.trees.length > 80 && L.trees.some(t => t.kind === 'pine') && L.trees.some(t => t.kind === 'round'));
      for (const t of L.trees) {
        assert(L.nearestPath(t.x, t.z).distance >= 3.2 - 1e-9 && Math.hypot(t.x - L.plaza.x, t.z - L.plaza.z) >= L.plaza.r + 6 - 1e-9);
        assert(t.scale >= .8 && t.scale <= 1.3);
      }
      assert(villageObstacles(map).length >= L.houses.length + L.trees.length);
      const h = L.buildings.find(b => b.kind.startsWith('Casa'));
      assert(obstructed(map, obs, h.cx, h.cz, h.y), 'no se atraviesan las casas');
      const s = L.paths[0].samples[10];
      assert(!obstructed(map, obs, s.x, s.z, map.getTerrainHeight(s.x, s.z)), 'el camino queda libre');
    }
  }],
  ['edificios modelados: todos tienen lugar, sobre su explanada, sin pisarse ni tapar caminos, plaza o el paso del muelle', () => {
    for (const map of maps) {
      const L = villageLayout(map), obs = pedestrianObstacles(map), port = map.portOf('portDun');
      const kinds = new Set(L.buildings.map(b => b.kind));
      for (const k of ['CasaPescador', 'CasaComerciante', 'Taberna', 'AlmacenPortuario', 'Ahumadero', 'Astillero', 'Faro', 'Mercado'])
        assert(kinds.has(k), `${map.id}: falta ${k} (${JSON.stringify(L.rejects)})`);
      const inside = (b, x, z, m) => { const dx = x - b.cx, dz = z - b.cz, c = Math.cos(b.yaw), s = Math.sin(b.yaw);
        return Math.abs(c * dx - s * dz) < b.w / 2 + m && Math.abs(s * dx + c * dz) < b.d / 2 + m; };
      for (const b of L.buildings) {
        assert(Math.abs(map.getTerrainHeight(b.cx, b.cz) - b.y) < .05, `${b.kind}: el suelo bajo el edificio está a nivel`);
        if (b.kind !== 'Taberna') assert(obstructed(map, obs, b.cx, b.cz, b.y), `${b.kind}: no se atraviesa`);   // la Taberna tiene interior
        assert(!L.paths.some(p => p.samples.some(s => inside(b, s.x, s.z, L.pathWidth / 2))), `${b.kind}: tapa un camino`);
        assert(!inside(b, L.plaza.x, L.plaza.z, L.plaza.r), `${b.kind}: sobre la plaza`);
        assert(!inside(b, port.shore[0] + port.n[0] * 3, port.shore[1] + port.n[1] * 3, 1), `${b.kind}: tapa la salida del muelle`);
        assert(!L.houses.some(h => inside(b, h.cx, h.cz, h.r)), `${b.kind}: encima de una casa`);
        assert(!L.buildings.some(o => o !== b && inside(b, o.cx, o.cz, 0)), `${b.kind}: encima de otro edificio`);
      }
      const faro = L.buildings.find(b => b.kind === 'Faro');
      assert(map.shoreDist(faro.cx, faro.cz) < 8, 'el faro está en la orilla');
    }
  }],
  ['el pasto no asoma dentro de la plaza', () => {
    for (const map of maps) { const L = villageLayout(map); assert(L.grass.every(g => Math.hypot(g.x - L.plaza.x, g.z - L.plaza.z) >= L.plaza.r + .4)); }
  }],
  ['el trazado es siempre el mismo (no cambia entre partidas)', () => {
    const a = villageLayout(MAPS.lochMorag);
    assert.equal(villageLayout(MAPS.lochMorag), a, 'se calcula una vez');
    assert(a.houses.every(h => Number.isFinite(h.x) && Number.isFinite(h.yaw)));
  }]
];
