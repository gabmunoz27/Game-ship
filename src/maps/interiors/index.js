import taberna from './taberna.js';
// Interiores de los edificios modelados, por tipo de edificio (el `kind` de BUILDINGS en maps/puertoMarea.js).
// Cada archivo lo genera Blender (no se edita a mano) en coordenadas locales del modelo.
export const INTERIORS = { Taberna: taberna };

/**
 * Mundo → modelo. `b` es un edificio de villageLayout(map).buildings: su origen es (b.x, b.z), NO (b.cx, b.cz)
 * (ese es el centro de la planta). Las alturas del interior se suman a b.y.
 */
export function toModel(b, x, z) {
  const dx = x - b.x, dz = z - b.z, c = Math.cos(b.yaw), s = Math.sin(b.yaw);
  return [c * dx - s * dz, s * dx + c * dz];
}

/** Modelo → mundo: el mismo giro que `rotation.y = b.yaw` en world/puertoMarea.js. */
export function toWorld(b, lx, lz) {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
  return [b.x + c * lx + s * lz, b.z - s * lx + c * lz];
}
