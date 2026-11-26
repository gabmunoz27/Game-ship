import { cliffLayout, hash } from '../maps/shared.js';
import * as THREE from 'three';
import { mapOf } from '../maps/index.js';
import { flat, instanced } from './helpers.js';
// Acantilado a lo largo de toda orilla (lago, canal o isla); se interrumpe en los puertos.
// En vez de columnas rectas, peñascos facetados: anchos abajo, más angostos y desparejos arriba, con la cima
// inclinada hacia un lado. Hay tres formas y se alternan, así dos peñascos vecinos nunca se ven iguales.

/** Un peñasco de alto 1 y radio 1 en la base (se escala por instancia). */
function crag(seed) {
  const sides = 7, rings = 4, g = new THREE.CylinderGeometry(.5, 1, 1, sides, rings);
  const p = g.attributes.position, lean = (hash(seed, 3) - .5) * .55, leanZ = (hash(seed, 7) - .5) * .4;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = y + .5;           // up: 0 en la base, 1 arriba
    const a = Math.round((Math.atan2(z, x) / (Math.PI * 2) + 1) * sides) % sides, r = Math.round(up * rings);
    // Cada vértice (mismo ángulo y anillo) recibe el mismo empujón: las caras siguen cerradas, sin grietas.
    const push = 1 + (hash(seed * 31 + a, r) - .5) * .5, bump = (hash(seed * 17 + r, a) - .5) * .22;
    p.setXYZ(i, x * push + lean * up * up, y + (r === rings ? bump : 0), z * push + leanZ * up * up);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();                                                       // facetado: cada cara con su normal
}

export default {
  id: 'cliffs', label: 'Acantilados',
  build(ctx) {
    const items = cliffLayout(mapOf(ctx.state));
    const groups = [[], [], []];
    items.forEach((it, i) => groups[i % 3].push({ ...it, sx: it.sx * 1.15, sz: it.sz * 1.15 }));
    groups.forEach((list, k) => {
      if (!list.length) return;
      const geo = crag(k + 1); geo.computeVertexNormals();
      ctx.world.add(instanced(geo, flat(), list));
    });
  }
};
