import { fbm, noise, smooth } from './shared.js';
import { INTERIORS, toModel, toWorld } from './interiors/index.js';
// Puerto Marea (la villa portDun): terreno y trazado del pueblo en matemática pura.
// Es la única fuente de verdad: el dibujo (world/puertoMarea.js), las colisiones (maps/exploration.js) y el
// caminar de Ewan (map.height) leen de aquí. Nada se coloca sin preguntar antes altura y pendiente.
//
// Coordenadas del puerto: u a lo largo de la costa, v tierra adentro (v = 0 en la orilla del muelle).

/** Altura de Ewan: la medida humana de puertas, ventanas y escalones. */
export const PLAYER_HEIGHT = 1.7;
export const DOOR_HEIGHT = PLAYER_HEIGHT * 1.25;
/** Muelle principal de Puerto Marea a escala humana: 6 m de ancho (3,5 veces el ancho de Ewan) y la cubierta a 1 m del agua. */
export const HARBOR_DOCK = { halfWidth: 3, deckHeight: 1 };

const ZONE = { cu: -5, cv: 20, r0: 44, r1: 62 };           // dónde manda el terreno del pueblo (y dónde se funde con el resto)
export const PLAZA = { u: -1, v: 8, r: 6 };
const LEVEL = 1.45;                                          // altura del puerto y de la plaza
// Caminos que suben la colina desde la plaza (puntos de control de Catmull-Rom, en u,v).
const PATHS = [
  [[-2, 13], [-7, 18], [-5, 25], [-11, 31], [-9, 39]],
  [[3, 12.5], [9, 17], [13, 24], [10, 31], [14, 37]],
  [[-6.5, 9], [-14, 11], [-21, 15], [-25, 21], [-31, 26]]
];
const PATH_WIDTH = 2.2;
// Lo que ya hay junto al muelle (cajas y redes): las casas no lo pisan.
const HARBOR = [{ u: -12, v: 1.8, r: 3.2 }];
// Paso libre entre el muelle principal y la plaza (u, v del rectángulo).
const LANDING = { u0: -4.5, u1: 4.5, v0: -1, v1: 8 };

// Edificios modelados (public/models/pueblo/<kind>.glb): planta medida del modelo (origen al centro, puerta hacia +Z),
// y alto.
export const BUILDINGS = {
  CasaPescador:     { minX: -3.7, maxX: 5.6, minZ: -3.1, maxZ: 3.8, h: 5.2 },
  CasaComerciante:  { minX: -3.7, maxX: 4.1, minZ: -3.3, maxZ: 3.4, h: 8.5 },
  Taberna:          { minX: -6.4, maxX: 6.3, minZ: -3.9, maxZ: 5.2, h: 9.8 },
  AlmacenPortuario: { minX: -7.1, maxX: 7.2, minZ: -4.1, maxZ: 5.5, h: 7.3 },
  Ahumadero:        { minX: -5.2, maxX: 5.5, minZ: -3.0, maxZ: 3.1, h: 7 },
  Astillero:        { minX: -5.2, maxX: 5.2, minZ: -5.6, maxZ: 5.6, h: 7.6 },
  Faro:             { minX: -2.2, maxX: 2.2, minZ: -2.2, maxZ: 2.7, h: 15.2 },
  Mercado:          { minX: -6.4, maxX: 6.4, minZ: -3.6, maxZ: 4.3, h: 6.3 }
};
// Dónde va cada uno: punto preferido (u, v), hasta qué distancia buscar y adónde mira la puerta
// ('plaza', 'sea' = al lago, 'path' = al camino más cercano). Se colocan antes que las casas, en este orden.
const SPECIALS = [
  { kind: 'Taberna', u: 12, v: 9, R: 6, face: 'plaza' },
  { kind: 'Mercado', u: 26, v: 8, R: 6, face: 'plaza', shore: 1.8 },
  { kind: 'AlmacenPortuario', u: 37, v: 8, R: 7, face: 'plaza', shore: 1.2 },
  { kind: 'Astillero', u: -27, v: 12, R: 8, face: 'sea', shore: -2.5 },
  { kind: 'Faro', u: -42, v: 12, R: 8, face: 'sea', shore: .8 },
  { kind: 'Ahumadero', u: -33, v: 22, R: 10, face: 'path' }
];

// Casas modulares: ancho (w) y fondo (d) del cuerpo, con la puerta en el centro del frente (+Z local).
export const ARCHETYPES = {
  cottage:  { w: 4.2, d: 3.6, floors: 1 },
  lshape:   { w: 4.6, d: 3.8, floors: 1, annex: { w: 2.4, d: 2.6 } },
  twostory: { w: 4.4, d: 4.0, floors: 2 }
};

const seeded = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const caches = new WeakMap();
const cached = (map, key, make) => {
  if (!caches.has(map)) caches.set(map, {});
  const c = caches.get(map); return c[key] ??= make();
};

function frameOf(map) {
  const port = map.portOf?.('portDun');
  if (!port) return null;
  const { shore, n, t } = port;
  return {
    port,
    world: (u, v) => [shore[0] + t[0] * u + n[0] * v, shore[1] + t[1] * u + n[1] * v],
    local: (x, z) => { const dx = x - shore[0], dz = z - shore[1]; return [dx * t[0] + dz * t[1], dx * n[0] + dz * n[1]]; }
  };
}

/**
 * Reemplaza map.height por el terreno del pueblo dentro de su zona (fuera de ella todo queda igual).
 * Llano junto al puerto y en la plaza; sube suave y termina en colinas marcadas al fondo (fBm con
 * redistribución exponencial: valles anchos y cumbres definidas). El agua y la orilla no se tocan:
 * la navegación sigue igual.
 */
export function shapePuertoMarea(map) {
  const F = frameOf(map);
  if (!F) return map;
  const base = map.height, shoreDist = map.shoreDist;
  const weight = (x, z) => {
    const [u, v] = F.local(x, z), dz = Math.hypot(u - ZONE.cu, v - ZONE.cv);
    return (1 - smooth(ZONE.r0, ZONE.r1, dz)) * smooth(1.5, 6, shoreDist(x, z));
  };
  function village(x, z) {
    const [u, v] = F.local(x, z);
    const rise = Math.max(0, v - 9) * .16;
    const e = fbm(x * .028 + 3.1, z * .028 - 7.7);
    const hills = Math.pow(e, 2.2) * 15 * smooth(12, 40, v);
    const roll = (fbm(x * .09, z * .09) - .5) * .6 * smooth(6, 16, v);
    const h = LEVEL + rise + hills + roll;
    return LEVEL + (h - LEVEL) * smooth(PLAZA.r, PLAZA.r + 5, Math.hypot(u - PLAZA.u, v - PLAZA.v));
  }
  // Explanadas: bajo cada edificio modelado el suelo queda a nivel, y se funde con la ladera en 3 m alrededor.
  // Las arma villageLayout (map.setPads); hasta entonces, la primera consulta de altura arma el trazado.
  let pads = null, laying = false;
  map.setPads = list => { pads = list; };
  function padded(x, z, h) {
    for (const p of pads) {
      const dx = x - p.cx, dz = z - p.cz, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      const out = Math.hypot(Math.max(0, Math.abs(c * dx - s * dz) - p.w / 2), Math.max(0, Math.abs(s * dx + c * dz) - p.d / 2));
      if (out < 3) h += (p.level - h) * (1 - smooth(0, 3, out));
    }
    return h;
  }
  function getTerrainHeight(x, z) {
    if (pads === null && !laying) { laying = true; try { villageLayout(map); } finally { laying = false; } pads ??= []; }
    const b = base(x, z);
    if (b <= 0) return b;
    const w = weight(x, z);
    const h = w <= 0 ? b : b + (village(x, z) - b) * w;
    return pads?.length ? padded(x, z, h) : h;
  }
  function getTerrainSlope(x, z) {
    const e = .5;
    return Math.hypot(getTerrainHeight(x + e, z) - getTerrainHeight(x - e, z), getTerrainHeight(x, z + e) - getTerrainHeight(x, z - e)) / (2 * e);
  }
  map.height = getTerrainHeight;
  map.getTerrainHeight = getTerrainHeight;
  map.getTerrainSlope = getTerrainSlope;
  map.inVillage = (x, z) => { const [u, v] = F.local(x, z); return Math.hypot(u - ZONE.cu, v - ZONE.cv) < ZONE.r1 + 2 && v > -2; };
  return map;
}

// Catmull-Rom uniforme (la misma curva que THREE.CatmullRomCurve3 con curveType 'catmullrom' y tensión .5).
function catmull(points, step = .8) {
  const out = [], P = [points[0], ...points, points.at(-1)];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(points.at(-1));
  return out;
}

/** El trazado completo del pueblo, en coordenadas del mundo (y del puerto). Se calcula una vez por mapa. */
export function villageLayout(map) {
  return cached(map, 'layout', () => {
    const F = frameOf(map);
    if (!F || !map.getTerrainHeight) return null;
    const H = map.getTerrainHeight, S = map.getTerrainSlope, rnd = seeded(2027);
    const W = (u, v) => F.world(u, v);
    const plazaXZ = W(PLAZA.u, PLAZA.v);
    const plaza = { x: plazaXZ[0], z: plazaXZ[1], r: PLAZA.r, y: H(...plazaXZ) };
    const paths = PATHS.map(ctrl => ({
      control: ctrl.map(([u, v]) => W(u, v)),
      samples: catmull(ctrl).map(([u, v]) => { const [x, z] = W(u, v); return { x, z, u, v }; })
    }));
    const samples = paths.flatMap(p => p.samples);
    const nearestPath = (x, z) => {
      let best = null, d = Infinity;
      for (const s of samples) { const k = Math.hypot(s.x - x, s.z - z); if (k < d) { d = k; best = s; } }
      return { point: best, distance: d };
    };
    const harbor = HARBOR.map(h => { const [x, z] = W(h.u, h.v); return { x, z, r: h.r }; });
    const zoneOK = (x, z) => { const [u, v] = F.local(x, z); return Math.hypot(u - ZONE.cu, v - ZONE.cv) < ZONE.r0 - 3 && (!map.accessible || map.accessible(x, z)); };

    const rejects = {}, reject = why => { rejects[why] = (rejects[why] || 0) + 1; return false; };
    // ---- Edificios modelados (taberna, mercado, almacén, faro…): primero, y las casas se acomodan alrededor ----
    const buildings = [];
    // Punto (x, z) en coordenadas locales de un edificio (centro de su planta en el origen).
    const toLocal = (b, x, z) => { const dx = x - b.cx, dz = z - b.cz, c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [c * dx - s * dz, s * dx + c * dz]; };
    /** ¿El punto cae dentro de algún edificio modelado (agrandado en `m` metros)? */
    const inBuilding = (x, z, m = 0) => buildings.some(b => { const [lx, lz] = toLocal(b, x, z); return Math.abs(lx) < b.w / 2 + m && Math.abs(lz) < b.d / 2 + m; });
    const corners = b => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => {
      const lx = sx * b.w / 2, lz = sz * b.d / 2, c = Math.cos(b.yaw), s = Math.sin(b.yaw);
      return [b.cx + c * lx + s * lz, b.cz - s * lx + c * lz];
    });
    // Dos rectángulos girados se tocan si ninguno de sus 4 ejes los separa (con un margen para el callejón).
    const overlap = (a, b, m) => [a, b].every(p => [p.yaw, p.yaw + Math.PI / 2].every(ang => {
      const ax = Math.sin(ang), az = Math.cos(ang), proj = q => corners(q).map(([x, z]) => x * ax + z * az);
      const A = proj(a), B = proj(b);
      return Math.max(...A) + m > Math.min(...B) && Math.max(...B) + m > Math.min(...A);
    }));
    const [nx, nz] = F.port.n;
    // Los edificios pueden ir algo más lejos que las casas: la franja llana de la orilla sigue hacia el este.
    const zoneB = (x, z) => { const [u, v] = F.local(x, z); return Math.hypot(u - ZONE.cu, v - ZONE.cv) < ZONE.r0 + 12 && (!map.accessible || map.accessible(x, z)); };
    function tryBuilding(spec, x, z) {
      const B = BUILDINGS[spec.kind];
      let yaw;
      if (spec.face === 'sea') yaw = Math.atan2(-nx, -nz);
      else if (spec.face === 'plaza') yaw = Math.atan2(plaza.x - x, plaza.z - z);
      else { const p = nearestPath(x, z).point; yaw = Math.atan2(p.x - x, p.z - z); }
      // (x, z) es el centro de la planta; el origen del modelo queda corrido según su caja.
      const ox = (B.minX + B.maxX) / 2, oz = (B.minZ + B.maxZ) / 2, c = Math.cos(yaw), s = Math.sin(yaw);
      const b = { kind: spec.kind, yaw, cx: x, cz: z, w: B.maxX - B.minX, d: B.maxZ - B.minZ, h: B.h,
        x: x - (c * ox + s * oz), z: z - (-s * ox + c * oz) };
      const pts = [...corners(b), [x, z]];
      if (!pts.every(([px, pz]) => zoneB(px, pz) && map.shoreDist(px, pz) > (spec.shore ?? 3))) return 'zona/orilla';
      const hs = pts.map(([px, pz]) => H(px, pz));
      // La explanada corta y rellena la ladera: hasta 4,5 m entre la esquina más alta y la más baja.
      if (Math.max(...hs) - Math.min(...hs) > 4.5) return 'desnivel';
      b.y = b.level = hs.reduce((a, v) => a + v, 0) / hs.length;
      if (Math.hypot(...toLocal(b, plaza.x, plaza.z).map((v, i) => Math.max(0, Math.abs(v) - (i ? b.d : b.w) / 2))) < plaza.r + 1) return 'plaza';
      if (samples.some(p => { const [lx, lz] = toLocal(b, p.x, p.z); return Math.abs(lx) < b.w / 2 + PATH_WIDTH / 2 + .4 && Math.abs(lz) < b.d / 2 + PATH_WIDTH / 2 + .4; })) return 'camino';
      if (harbor.some(h => { const [lx, lz] = toLocal(b, h.x, h.z); return Math.abs(lx) < b.w / 2 + h.r && Math.abs(lz) < b.d / 2 + h.r; })) return 'puerto';
      if (pts.some(([px, pz]) => { const [u, v] = F.local(px, pz); return u > LANDING.u0 && u < LANDING.u1 && v > LANDING.v0 && v < LANDING.v1; })) return 'paso del muelle';
      if (buildings.some(o => overlap(o, b, 1.6))) return 'otro edificio';
      buildings.push(b);
      return '';
    }
    for (const spec of SPECIALS) {
      // Candidatos en espiral: del punto preferido hacia afuera, el primero que cabe.
      const cands = [];
      for (let du = -spec.R; du <= spec.R; du += 1) for (let dv = -spec.R; dv <= spec.R; dv += 1) if (Math.hypot(du, dv) <= spec.R) cands.push([du, dv]);
      cands.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
      const why = {};
      if (!cands.some(([du, dv]) => { const r = tryBuilding(spec, ...W(spec.u + du, spec.v + dv)); if (r) why[r] = (why[r] || 0) + 1; return !r; }))
        reject(`sin lugar: ${spec.kind} (${Object.entries(why).map(e => e.join(' ')).join(', ')})`);
    }
    // ---- Casas: solo las modeladas (casa de pescador y de comerciante, alternadas) ----
    // Mismos lugares que tenían las casas del pueblo: alrededor de la plaza mirándola y a ambos lados de los caminos,
    // en dos filas escalonadas por la ladera. Cada una prueba primero un tipo y, si no cabe, el otro.
    const HOUSES = ['CasaPescador', 'CasaComerciante'];
    let turn = 0;
    const tryHouse = (x, z, face) => {
      for (const k of [turn, turn + 1]) if (tryBuilding({ kind: HOUSES[k % 2], face }, x, z) === '') { turn = k + 1; return true; }
      return false;
    };
    for (let k = 0; k < 24; k++) {
      const ang = k / 24 * Math.PI * 2, r = PLAZA.r + 6.5, u = PLAZA.u + Math.cos(ang) * r, v = PLAZA.v + Math.sin(ang) * r;
      if (v > PLAZA.v - 1) tryHouse(...W(u, v), 'plaza');
    }
    for (const off of [5.2, 9, 13.5, 18]) paths.forEach(p => {
      for (let i = 2; i < p.samples.length; i += 2) {
        const s = p.samples[i], next = p.samples[Math.min(i + 1, p.samples.length - 1)], prev = p.samples[i - 1];
        const tx = next.x - prev.x, tz = next.z - prev.z, L = Math.hypot(tx, tz) || 1, nx = -tz / L, nz = tx / L;
        for (const sg of [1, -1]) tryHouse(s.x + nx * off * sg, s.z + nz * off * sg, 'path');
      }
    });
    // Huecos que quedan cerca de algún camino (a menos de 16 m), en cuadrícula.
    for (let v = 10; v <= 44; v += 3) for (let u = -40; u <= 30; u += 3) {
      const [x, z] = W(u, v);
      if (nearestPath(x, z).distance < 16) tryHouse(x, z, 'path');
    }
    // Ya no quedan casas modulares (houseKit): todo el pueblo son modelos.
    const houses = [];

    // Desde aquí la altura del terreno ya trae las explanadas (árboles, rocas y caminos se apoyan en ellas).
    map.setPads?.(buildings);

    // ---- Faroles: borde de la plaza y a lo largo de los caminos ----
    const lamps = [];
    for (const ang of [.35, 1.6, 2.8]) { const u = PLAZA.u + Math.cos(ang) * (PLAZA.r - .5), v = PLAZA.v + Math.sin(ang) * (PLAZA.r - .5); const [x, z] = W(u, v); lamps.push({ x, z, y: H(x, z) }); }
    paths.forEach(p => { for (let i = 14; i < p.samples.length; i += 16) { const s = p.samples[i]; const x = s.x + 1.5, z = s.z + .4; if (!houses.some(h => Math.hypot(h.cx - x, h.cz - z) < h.r) && !inBuilding(x, z, .6)) lamps.push({ x, z, y: H(x, z) }); } });

    // ---- Bosque: manchas de árboles (máscara de ruido de baja frecuencia) y claros ----
    const trees = [];
    const [ou, ov] = [ZONE.cu, ZONE.cv];
    for (let gu = -ZONE.r1; gu <= ZONE.r1; gu += 3.1) for (let gv = 6; gv <= ZONE.cv + ZONE.r1; gv += 3.1) {
      const u = ou + gu + (rnd() - .5) * 2.4, v = gv + (rnd() - .5) * 2.4;
      if (Math.hypot(u - ou, v - ov) > ZONE.r1 - 2) continue;
      const [x, z] = W(u, v);
      if (map.accessible && !map.accessible(x, z)) continue;
      const mask = fbm(x * .03 + 40, z * .03 - 11);
      if (mask < .5 && rnd() > .04) continue;                              // claros (y algún árbol suelto)
      if (map.shoreDist(x, z) < 7 || S(x, z) > 1.2) continue;
      if (Math.hypot(x - plaza.x, z - plaza.z) < plaza.r + 6) continue;
      if (nearestPath(x, z).distance < 3.2) continue;
      if (houses.some(h => Math.hypot(h.cx - x, h.cz - z) < h.r + 2.2) || inBuilding(x, z, 2.2)) continue;
      if (lamps.some(l => Math.hypot(l.x - x, l.z - z) < 1.5)) continue;
      const pine = v > 25 ? rnd() < .75 : rnd() < .5;
      trees.push({ x, z, y: H(x, z), kind: pine ? 'pine' : 'round', scale: .8 + rnd() * .5, rot: rnd() * Math.PI * 2,
        hue: (rnd() - .5) * .06, light: (rnd() - .5) * .12 });
    }

    // ---- Rocas: racimos en la orilla (fuera del muelle) y donde el terreno se empina ----
    const rocks = [];
    const cluster = (x, z, n, big) => { for (let k = 0; k < n; k++) {
      const a = rnd() * 6.28, d = rnd() * (big ? 1.6 : 1), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      const s = (big ? .5 : .25) + rnd() * (big ? .8 : .45);
      if (inBuilding(px, pz, .6)) continue;
      rocks.push({ x: px, z: pz, y: Math.max(H(px, pz), -.4), s, sy: s * (.55 + rnd() * .5), rot: rnd() * 6.28, tone: rnd() }); } };
    for (let u = -ZONE.r1 + 6; u <= ZONE.r1 - 6; u += 4.5) {
      if (u > -41 && u < 4) continue;                                      // ahí están el paseo y los muelles
      for (let v = .5; v < 6; v += .5) { const [x, z] = W(u + (rnd() - .5) * 2, v); const d = map.shoreDist(x, z);
        if (d > 0 && d < 2.5 && (!map.accessible || map.accessible(x, z))) { cluster(x, z, 2 + Math.floor(rnd() * 3), rnd() < .5); break; } }
    }
    for (let k = 0; k < 220 && rocks.length < 120; k++) {
      const u = ou + (rnd() - .5) * 2 * ZONE.r0, v = 10 + rnd() * ZONE.r0, [x, z] = W(u, v);
      if (S(x, z) < .6 || nearestPath(x, z).distance < 2.5 || houses.some(h => Math.hypot(h.cx - x, h.cz - z) < h.r + 1)) continue;
      cluster(x, z, 1 + Math.floor(rnd() * 3), false);
    }

    // ---- Matas de pasto: bordes de los caminos y alrededor de los zócalos ----
    const grass = [];
    const free = (x, z) => !inBuilding(x, z, .2) && !houses.some(h => { const dx = x - h.cx, dz = z - h.cz, c = Math.cos(h.yaw), s = Math.sin(h.yaw);
      return Math.abs(c * dx - s * dz) < h.w / 2 + .15 && Math.abs(s * dx + c * dz) < h.d / 2 + .15; });
    paths.forEach(p => p.samples.forEach((s, i) => {
      const n = p.samples[Math.min(i + 1, p.samples.length - 1)], b = p.samples[Math.max(i - 1, 0)];
      const tx = n.x - b.x, tz = n.z - b.z, L = Math.hypot(tx, tz) || 1;
      for (const sg of [1, -1]) {
        if (rnd() < .35) continue;
        const off = PATH_WIDTH / 2 + .15 + rnd() * .5, x = s.x - tz / L * off * sg, z = s.z + tx / L * off * sg;
        if (free(x, z) && S(x, z) < 1) grass.push({ x, z, y: H(x, z), s: .6 + rnd() * .6, rot: rnd() * 6.28 });
      }
    }));
    for (const h of houses) {
      const per = 2 * (h.w + h.d);
      for (let k = 0; k < per; k += .9) {
        if (rnd() < .4) continue;
        let lx, lz; const q = k % per;
        if (q < h.w) { lx = -h.w / 2 + q; lz = .4; } else if (q < h.w + h.d) { lx = h.w / 2 + .35; lz = -(q - h.w); }
        else if (q < 2 * h.w + h.d) { lx = h.w / 2 - (q - h.w - h.d); lz = -h.d - .35; } else { lx = -h.w / 2 - .35; lz = -h.d + (q - 2 * h.w - h.d); }
        if (Math.abs(lx) < .9 && lz > 0) continue;                        // delante de la puerta, libre
        const c = Math.cos(h.yaw), s = Math.sin(h.yaw), x = h.x + c * lx + s * lz, z = h.z - s * lx + c * lz;
        grass.push({ x, z, y: H(x, z), s: .5 + rnd() * .5, rot: rnd() * 6.28 });
      }
    }
    // Nada de pasto dentro de la plaza empedrada (asomaría entre las losas).
    for (let i = grass.length - 1; i >= 0; i--) if (Math.hypot(grass[i].x - plaza.x, grass[i].z - plaza.z) < plaza.r + .4) grass.splice(i, 1);
    return { rejects, plaza, paths, pathWidth: PATH_WIDTH, buildings, houses, lamps, trees, rocks, grass, nearestPath };
  });
}

/**
 * ¿(x, z) está dentro de un edificio con interior? Devuelve { b, def, lx, lz, zone } (zone = índice del rectángulo
 * de def.inside: salón, vestíbulo…) o null.
 */
export function interiorAt(map, x, z) {
  const L = villageLayout(map);
  if (!L) return null;
  for (const b of L.buildings) {
    const def = INTERIORS[b.kind];
    if (!def) continue;
    const [lx, lz] = toModel(b, x, z);
    const zone = def.inside.findIndex(r => lx >= r.minX && lx <= r.maxX && lz >= r.minZ && lz <= r.maxZ);
    if (zone >= 0) return { b, def, lx, lz, zone };
  }
  return null;
}

/** Obstáculos para caminar: cuerpos (y anexos) de las casas, troncos y faroles. Mismo formato que maps/exploration.js. */
export function villageObstacles(map) {
  const L = villageLayout(map);
  if (!L) return [];
  const out = [];
  for (const b of L.buildings) {
    const def = INTERIORS[b.kind];
    // Con interior: muros, barra, mesas… en vez de un bloque; el hueco de la puerta queda libre.
    if (def) for (const k of def.solids) { const [x, z] = toWorld(b, k.x, k.z); out.push({ x, z, w: k.w, d: k.d, h: k.h, a: b.yaw + k.a }); }
    else out.push({ x: b.cx, z: b.cz, w: b.w, d: b.d, h: b.h, a: b.yaw });
  }
  for (const h of L.houses) {
    out.push({ x: h.cx, z: h.cz, w: h.w, d: h.d, h: 6, a: h.yaw });
    if (h.annexSide) {
      const A = ARCHETYPES.lshape.annex, lx = h.annexSide * (h.w / 2 + A.w / 2 - .05), lz = -h.d + A.d / 2 - .3;
      const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
      out.push({ x: h.x + c * lx + s * lz, z: h.z - s * lx + c * lz, w: A.w, d: A.d, h: 4, a: h.yaw });
    }
  }
  for (const t of L.trees) out.push({ x: t.x, z: t.z, w: .5 * t.scale, d: .5 * t.scale, h: 6, a: 0 });
  for (const l of L.lamps) out.push({ x: l.x, z: l.z, w: .25, d: .25, h: 3, a: 0 });
  out.push({ x: L.plaza.x, z: L.plaza.z, w: 2.5, d: 2.5, h: 4, a: 0 });   // pedestal escalonado del ancla
  return out;
}

export const villageNoise = noise;
