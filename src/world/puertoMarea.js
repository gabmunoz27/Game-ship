import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mapOf } from '../maps/index.js';
import { villageLayout, interiorAt, PLAYER_HEIGHT } from '../maps/puertoMarea.js';
import { PIER } from '../maps/shared.js';
import { noise } from '../maps/shared.js';
import { makeHouse, prop, matte } from './houseKit.js';
import { houseBounds, propFits } from './propPlacement.js';
import { lampPost } from './townKit.js';
import { loadBuilding, updateBuildings } from './buildingModels.js';
import { emit } from '../core/events.js';
// Dibuja Puerto Marea a partir de su trazado (maps/puertoMarea.js): plaza, caminos, casas, accesorios, pasto,
// rocas, bosque, faroles y cuerdas de los muelles. Todo se apoya en el mismo terreno que pisa Ewan.

let lights = [], lampHalo = null, foam = null;
const models = new Map();   // edificio del trazado → su modelo cargado
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), E = new THREE.Euler(), C = new THREE.Color();

// Las piezas inmóviles se agrupan por material: pocas llamadas de dibujo aunque haya muchas casas.
function batch(group) {
  group.updateMatrixWorld(true);
  const byMat = new Map(), bulbs = [];
  group.traverse(o => {
    if (!o.isMesh) return;
    // Las bombillas de los faroles quedan sueltas: world/lanterns.js las busca para ponerles halo y luz.
    if (o.material.userData?.lantern) { const b = new THREE.Mesh(o.geometry, o.material); o.matrixWorld.decompose(b.position, b.quaternion, b.scale); bulbs.push(b); return; }
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
  });
  const out = new THREE.Group(); out.name = group.name;
  for (const [material, geos] of byMat) {
    const m = new THREE.Mesh(mergeGeometries(geos), material); m.castShadow = m.receiveShadow = true; out.add(m);
  }
  for (const b of bulbs) out.add(b);
  return out;
}

// Una cinta que sigue la curva del camino, apoyada vértice a vértice sobre el terreno.
function pathRibbon(path, width, H) {
  const curve = new THREE.CatmullRomCurve3(path.control.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', .5);
  const n = Math.ceil(curve.getLength() / .7), pts = curve.getSpacedPoints(n), pos = [], col = [], idx = [];
  const dirt = new THREE.Color('#9c8664'), stone = new THREE.Color('#8e8a80'), dark = new THREE.Color('#7d6c52');
  const across = [-1, -.35, .35, 1];
  pts.forEach((p, i) => {
    const q = pts[Math.min(i + 1, n)], r = pts[Math.max(i - 1, 0)], tx = q.x - r.x, tz = q.z - r.z, L = Math.hypot(tx, tz) || 1;
    for (const a of across) {
      const wob = (noise(p.x * .7, p.z * .7) - .5) * .25, x = p.x - tz / L * (a * width / 2 + wob * Math.abs(a)), z = p.z + tx / L * (a * width / 2 + wob * Math.abs(a));
      pos.push(x, H(x, z) + .16, z);              // un poco por encima: el terreno es de triángulos de 2,5 m y entre vértices sube
      C.copy(dirt).lerp(stone, noise(x * 1.3, z * 1.3) > .55 ? .8 : .1).lerp(dark, Math.abs(a) > .9 ? .35 : 0);
      col.push(C.r, C.g, C.b);
    }
  });
  for (let i = 0; i < n; i++) for (let j = 0; j < across.length - 1; j++) {
    const a = i * across.length + j, b = a + 1, c = a + across.length, d = c + 1;
    idx.push(a, b, c, b, d, c);              // caras hacia arriba
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // polygonOffset: el camino gana frente al terreno aunque queden casi a la misma altura.
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, flatShading: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.receiveShadow = true; m.renderOrder = 1; m.name = 'Camino'; return m;
}

// Plaza de losas irregulares alrededor del ancla.
function plazaStones(plaza, H) {
  const pos = [], col = [], tones = ['#a39d91', '#938e84', '#b2ab9d', '#8a867d'].map(c => new THREE.Color(c));
  const rings = Math.ceil(plaza.r / .85), jit = (x, z) => (noise(x * 3.1, z * 3.1) - .5) * .25;
  for (let r = 0; r < rings; r++) {
    const r0 = r * .85, r1 = Math.min(plaza.r, r0 + .85), seg = Math.max(6, Math.round(r1 * 7));
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2, gap = .035;
      const quad = [[r0 + gap, a0 + gap / Math.max(r0, .5)], [r1 - gap, a0 + gap / r1], [r1 - gap, a1 - gap / r1], [r0 + gap, a1 - gap / Math.max(r0, .5)]]
        .map(([rr, aa]) => { const x = plaza.x + Math.cos(aa) * rr, z = plaza.z + Math.sin(aa) * rr; return [x + jit(x, z), H(x, z) + .14, z + jit(z, x)]; });
      const c = tones[(r * 7 + k * 3) % tones.length];
      for (const [i, j, l] of [[0, 1, 2], [0, 2, 3]]) for (const v of [quad[i], quad[j], quad[l]]) { pos.push(...v); col.push(c.r, c.g, c.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, flatShading: true, side: THREE.DoubleSide }));
  m.receiveShadow = true; m.name = 'Plaza'; return m;
}

// Muchas copias de una misma pieza: una sola llamada de dibujo, con color propio por copia.
function instanced(geometry, color, items, place) {
  // El color de cada copia se multiplica por el del material: el material va blanco y el color lo pone cada copia.
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .9, metalness: 0, flatShading: true });
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  items.forEach((it, i) => { const c = place(it, i); mesh.setMatrixAt(i, M.compose(c.p, c.q, c.s)); mesh.setColorAt(i, c.c || C.set(color)); });
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = mesh.receiveShadow = true; return mesh;
}

function forest(trees) {
  const pines = trees.filter(t => t.kind === 'pine'), rounds = trees.filter(t => t.kind === 'round'), out = new THREE.Group();
  const tint = (base, t) => C.set(base).offsetHSL(t.hue, 0, t.light).clone();
  const at = (t, y, sx, sy = sx) => ({ p: new THREE.Vector3(t.x, t.y + y * t.scale, t.z), q: Q.setFromEuler(E.set(0, t.rot, 0)).clone(), s: new THREE.Vector3(sx * t.scale, sy * t.scale, sx * t.scale) });
  // Pinos: tronco y tres conos que se achican hacia arriba.
  out.add(instanced(new THREE.CylinderGeometry(.14, .2, 1.4, 6), '#6b4b33', pines, t => at(t, .7, 1)));
  [[1.05, 1.15, 1], [1.85, .9, .78], [2.6, .7, .56]].forEach(([y, sy, s]) =>
    out.add(instanced(new THREE.ConeGeometry(1.25, 1.7, 7), '#3e6b45', pines, t => ({ ...at(t, y + .5, s, sy), c: tint('#3e6b45', t) }))));
  // Árboles de copa redonda: tronco a la vista y dos masas de hojas.
  out.add(instanced(new THREE.CylinderGeometry(.16, .26, 2.1, 6), '#735236', rounds, t => at(t, 1.05, 1)));
  out.add(instanced(new THREE.IcosahedronGeometry(1.35, 0), '#5f8f43', rounds, t => ({ ...at(t, 2.75, 1, .85), c: tint('#5f8f43', t) })));
  out.add(instanced(new THREE.IcosahedronGeometry(.95, 0), '#6c9a4a', rounds, t => {
    const c = at(t, 3.25, 1, .9); c.p.x += Math.cos(t.rot) * .6 * t.scale; c.p.z += Math.sin(t.rot) * .6 * t.scale; return { ...c, c: tint('#6c9a4a', t) };
  }));
  return out;
}

function grassTufts(grass) {
  const blades = [0, 1, 2, 3, 4].map(k => {
    const g = new THREE.ConeGeometry(.05, .42, 3); g.translate(0, .21, 0);
    g.rotateZ((k - 2) * .22); g.rotateY(k * 1.3); g.translate((k - 2) * .05, 0, (k % 2 - .5) * .06); return g;
  });
  const geo = mergeGeometries(blades);
  return instanced(geo, '#7d9b46', grass, (t, i) => ({ p: new THREE.Vector3(t.x, t.y - .02, t.z), q: Q.setFromEuler(E.set(0, t.rot, 0)).clone(),
    s: new THREE.Vector3(t.s, t.s * (.8 + (i % 5) * .1), t.s), c: C.set('#7d9b46').offsetHSL((i % 7 - 3) * .008, 0, (i % 5 - 2) * .03).clone() }));
}

function rockClusters(rocks) {
  return instanced(new THREE.DodecahedronGeometry(1, 0), '#8a8984', rocks, r => ({ p: new THREE.Vector3(r.x, r.y + r.sy * .35, r.z),
    q: Q.setFromEuler(E.set(r.tone * 2, r.rot, r.tone)).clone(), s: new THREE.Vector3(r.s, r.sy, r.s * (.8 + r.tone * .4)),
    c: C.set(['#8a8984', '#7a7d7c', '#9a958b', '#6e7272'][Math.floor(r.tone * 4)]).clone() }));
}

// Cuerdas que cuelgan entre los postes de los embarcaderos (con postes intermedios cada ~2,8 m).
function dockRopes(port) {
  const g = new THREE.Group(), W = (u, v) => [port.shore[0] + port.t[0] * u + port.n[0] * v, port.shore[1] + port.t[1] * u + port.n[1] * v];
  const tubes = [], posts = [];
  for (const p of (port.waterfront || []).filter(q => q.kind === 'pier')) {
    for (const side of [-1, 1]) {
      const u = p.u + side * (p.width / 2 - .15), v0 = p.v - p.depth / 2 + .15, v1 = p.v + p.depth / 2 - .15;
      const n = Math.max(1, Math.round((v1 - v0) / 2.8)), stations = [];
      for (let k = 0; k <= n; k++) { const [x, z] = W(u, v0 + (v1 - v0) * k / n); stations.push(new THREE.Vector3(x, 1.02, z)); if (k > 0 && k < n) posts.push([x, z]); }
      for (let k = 0; k < n; k++) {
        const a = stations[k], b = stations[k + 1], mid = a.clone().lerp(b, .5); mid.y -= .32;
        tubes.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 10, .028, 4));
      }
    }
  }
  if (tubes.length) { const m = new THREE.Mesh(mergeGeometries(tubes), matte('#b39872')); m.castShadow = true; g.add(m); }
  // Espuma alrededor de cada pilote (el agua sabe de la orilla, no de los postes).
  const rings = [];
  for (const p of (port.waterfront || []).filter(q => q.kind === 'pier')) for (const side of [-1, 1]) {
    const u = p.u + side * (p.width / 2 - .15), v0 = p.v - p.depth / 2 + .15, v1 = p.v + p.depth / 2 - .15, n = Math.max(1, Math.round((v1 - v0) / 2.8));
    for (let k = 0; k <= n; k++) { const [x, z] = W(u, v0 + (v1 - v0) * k / n); rings.push(new THREE.RingGeometry(.18, .36, 9).rotateX(-Math.PI / 2).translate(x, .05, z)); }
  }
  if (rings.length) {
    foam = new THREE.Mesh(mergeGeometries(rings), new THREE.MeshBasicMaterial({ color: '#eef3ee', transparent: true, opacity: .6, depthWrite: false }));
    foam.name = 'Espuma de pilotes'; g.add(foam);
  }
  for (const [x, z] of posts) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.11, .13, 1.7, 6), matte('#584334')); m.position.set(x, .2, z); g.add(m); }
  return g;
}

// Muelle principal a escala humana (solo donde el puerto lo pide con halfWidth): tablones sueltos, vigas, pilotes que
// bajan hasta el fondo, bitas de amarre, faroles en pilotes exteriores (fuera del paso), una plataforma baja para subir
// al barco y un malecón de piedra con escalones que une la plaza con el muelle.
function harborDock(port, H, statics, bounds) {
  const hw = port.halfWidth, top = port.deckHeight, W = (u, v) => [port.shore[0] + port.t[0] * u + port.n[0] * v, port.shore[1] + port.t[1] * u + port.n[1] * v];
  const yaw = -Math.atan2(port.t[1], port.t[0]), g = new THREE.Group();
  const put = (mesh, u, v, y) => { const [x, z] = W(u, v); mesh.position.set(x, y, z); mesh.rotation.y = yaw; g.add(mesh); return mesh; };
  const box = (w, h, d, color) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matte(color));
  const post = (r, h, color) => new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 7), matte(color));
  const v0 = PIER.inland, v1 = -PIER.seaward;
  // Tablones: uno tras otro a lo ancho, con una rendija entre cada uno y tonos alternados.
  for (let v = v1 + .15, k = 0; v < v0; v += .32, k++) put(box(hw * 2, .09, .29, ['#a9845a', '#9b774f', '#b38d62'][k % 3]), (k % 2 - .5) * .05, v, top - .045);
  // Vigas largas bajo los tablones y travesaños sobre cada fila de pilotes.
  for (const u of [-hw + .4, 0, hw - .4]) put(box(.26, .26, v0 - v1, '#5e4530'), u, (v0 + v1) / 2, top - .22);
  for (let v = v1 + .4; v <= v0 - .2; v += 2.2) {
    put(box(hw * 2 + .3, .24, .3, '#5e4530'), 0, v, top - .42);
    for (const u of [-hw + .2, 0, hw - .2]) { const [x, z] = W(u, v), bed = Math.min(H(x, z), -.3) - .4, h = top - .5 - bed; put(post(.19, h, '#4f3a2a'), u, v, bed + h / 2); }
  }
  // Bitas de amarre a escala (a la altura de la rodilla de Ewan) en el borde, y faroles en pilotes exteriores.
  for (let v = v1 + 1.2; v < v0 - .5; v += 4.4) for (const s of [-1, 1]) {
    put(post(.17, PLAYER_HEIGHT * .26, '#3b3330'), s * (hw - .3), v, top + PLAYER_HEIGHT * .13);
    put(post(.23, .08, '#3b3330'), s * (hw - .3), v, top + PLAYER_HEIGHT * .26);
  }
  for (const v of [v1 + 1, (v0 + v1) / 2, v0 - .8]) for (const s of [-1, 1]) {
    const u = s * (hw + .45), [x, z] = W(u, v), bed = Math.min(H(x, z), -.3) - .4, h = top + .25 - bed;
    put(post(.2, h, '#4f3a2a'), u, v, bed + h / 2);
    const lamp = lampPost(); put(lamp, u, v, top + .25);
    if(!propFits(lamp,bounds))g.remove(lamp);
  }
  // Plataforma baja junto al barco (del lado del amarre), con dos escalones desde la cubierta.
  const side = 1, stage = .45;
  put(box(1.5, .14, 2.4, '#9b774f'), side * (hw + 1.1), -9, stage);
  for (const [du, y] of [[.25, top - .18], [.6, top - .36]]) put(box(.36, .12, 2.2, '#a9845a'), side * (hw + du), -9, y);
  for (const dv of [-1.05, 1.05]) for (const du of [.5, 1.7]) { const [x, z] = W(side * (hw + du), -9 + dv), bed = Math.min(H(x, z), -.3) - .4, h = stage - bed; put(post(.13, h, '#4f3a2a'), side * (hw + du), -9 + dv, bed + h / 2); }
  // Malecón: muro bajo de piedra a lo largo de la orilla y un rellano de piedra bajo la entrada del muelle.
  const stone = ['#8f8b82', '#9d988d', '#857f76'];
  for (let u = -40, k = 0; u < hw + 3.5; u += 1.6, k++) {
    const [x, z] = W(u, -.55), bed = Math.min(H(x, z), 0) - 1.2, h = top - .05 - bed;
    put(box(1.55, h, .7, stone[k % 3]), u, -.55, bed + h / 2);
    put(box(1.6, .14, .8, '#a9a398'), u, -.55, top - .02);                    // albardilla
  }
  for (let k = 0; k < 3; k++) {                                                 // rellano bajo el arranque del muelle
    const [x, z] = W(0, v0 - .5), bed = H(x, z) - .8, h = top - .1 - bed;
    if (k === 0) put(box(hw * 2 + 1.2, h, 2.6, stone[1]), 0, v0 - .8, bed + h / 2);
  }
  // Escalones de piedra de la cubierta (1 m) a la plaza: cada uno sube un tercio de la diferencia.
  const [px, pz] = W(0, v0 + 1.6), plaza = H(px, pz), rise = (plaza - top) / 3;
  if (rise > .03) for (let k = 0; k < 3; k++) {
    const y = top + rise * (k + 1), v = v0 + .25 + k * .42, [x, z] = W(0, v), bed = H(x, z) - .4, h = y - bed;
    put(box(hw * 2 + .6 - k * .3, h, .44, stone[k % 3]), 0, v, bed + h / 2);
    put(box(hw * 2 + .62 - k * .3, .06, .46, '#aaa499'), 0, v, y - .02);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  statics.add(g);
}

/**
 * Edificios modelados (taberna, mercado, faro…). Mientras carga su .glb queda una caja del tamaño de su planta;
 * si el modelo no carga, la caja se queda. Al llegar un modelo se avisa a lanterns.js para que tome sus faroles.
 */
function buildings(list, world) {
  const g = new THREE.Group(); g.name = 'Edificios del pueblo';
  const wall = matte('#9a948a');
  for (const b of list) {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(b.w, 3, b.d), wall);
    stand.position.set(b.cx, b.y + 1.5, b.cz); stand.rotation.y = b.yaw; stand.castShadow = stand.receiveShadow = true;
    g.add(stand);
    loadBuilding(b.kind).then(m => {
      if (!g.parent || !world.parent) return;                       // el mapa ya se desarmó
      m.position.set(b.x, b.y, b.z); m.rotation.y = b.yaw; m.userData.building = b; models.set(b, m);
      g.remove(stand); stand.geometry.dispose(); g.add(m);
      emit('lanterns:refresh');
      emit('building:loaded', { b, root: m });
    }).catch(err => console.warn(`No se pudo cargar el edificio ${b.kind}; queda la caja.`, err));
  }
  return g;
}

export default {
  id: 'puertoMarea', label: 'Pueblo de Puerto Marea',
  build(ctx) {
    lights = []; lampHalo = null; foam = null; models.clear();
    const map = mapOf(ctx.state), L = villageLayout(map);
    ctx.houseBounds=[];
    if (!L) return;
    const H = map.getTerrainHeight, port = map.portOf('portDun'), statics = new THREE.Group();
    statics.name = 'Puerto Marea';
    const houses=[];
    for (const h of L.houses) {
      const house = makeHouse(h); house.position.set(h.x, h.y, h.z); house.rotation.y = h.yaw; statics.add(house);houses.push(house);
    }
    // Medir antes de colocar accesorios; incluye anexos, porches y tejados.
    const bounds=houseBounds(houses);ctx.houseBounds=bounds;
    for (const h of L.houses) {
      // Barriles y cajas junto a la entrada, cada uno sobre su punto del terreno.
      for (const p of h.props) {
        const c = Math.cos(h.yaw), s = Math.sin(h.yaw), x = h.x + c * p.lx + s * p.lz, z = h.z - s * p.lx + c * p.lz;
        const m = prop(p.kind); m.position.set(x, H(x, z), z); m.rotation.y = p.rot; if(propFits(m,bounds))statics.add(m);
      }
    }
    for (const l of L.lamps) { const m = lampPost(); m.position.set(l.x, l.y, l.z); if(propFits(m,bounds))statics.add(m); }
    if (port.halfWidth) harborDock(port, H, statics, bounds);
    ctx.world.add(batch(statics));
    for (const p of L.paths) ctx.world.add(pathRibbon(p, L.pathWidth, H));
    ctx.world.add(plazaStones(L.plaza, H), forest(L.trees), grassTufts(L.grass), rockClusters(L.rocks), dockRopes(port));
    ctx.world.add(buildings(L.buildings, ctx.world));
    // Halos y luces de los faroles: world/lanterns.js (las 4 luces reales siguen a Ewan).
  },
  update(ctx) {
    // Si Ewan está dentro de un edificio, sus ventanas y faroles de adentro se ven encendidos.
    const p = ctx.state.explorer, inside = p?.active ? interiorAt(mapOf(ctx.state), p.x, p.z) : null;
    updateBuildings(ctx.night || 0, ctx.time || 0, inside ? models.get(inside.b) : null);
    const k = ctx.night || 0; for (const l of lights) l.intensity = k * 11;
    if (foam) { foam.material.opacity = .45 + .2 * Math.sin(ctx.time * 1.6); foam.scale.setScalar(1); }
  }
};
