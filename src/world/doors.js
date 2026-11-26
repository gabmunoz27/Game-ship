import * as THREE from 'three';
import { on, emit } from '../core/events.js';
import { INTERIORS, toWorld } from '../maps/interiors/index.js';
// Puertas de los edificios con interior (la Taberna): se abren solas cuando Ewan se acerca y se cierran al alejarse.
// Es solo lo que se ve: el paso por el hueco ya lo deja libre la colisión (maps/puertoMarea.js, villageObstacles).
// Cada hoja del modelo trae el origen en la bisagra y userData { puerta, abre (1 / -1), angulo }.
let doors = [];

export default {
  id: 'doors', label: 'Puertas',
  init() {
    // Los edificios llegan después de armar el mapa (world/puertoMarea.js avisa al cargar cada uno).
    on('building:loaded', ({ b, root }) => {
      const def = INTERIORS[b.kind];
      if (!def?.door) return;
      const [x, z] = toWorld(b, def.door.x, def.door.z), leaves = [];
      root.traverse(o => { if (o.userData?.puerta) leaves.push({ o, closed: o.rotation.y, open: (o.userData.abre || 1) * (o.userData.angulo || 1.6) }); });
      if (leaves.length) doors.push({ root, x, z, reach: def.door.open, leaves, opening: false });
    });
  },
  build() { doors = []; },
  update(ctx, dt) {
    const p = ctx.state.explorer;
    for (const d of doors) {
      if (!d.root.parent) continue;
      const near = !!p?.active && Math.hypot(p.x - d.x, p.z - d.z) < d.reach;
      if (near && !d.opening) emit('door:open', { x: d.x, z: d.z });
      d.opening = near;
      // Abre rápido y cierra lento: se siente pesada.
      for (const l of d.leaves) l.o.rotation.y = THREE.MathUtils.damp(l.o.rotation.y, l.closed + (near ? l.open : 0), near ? 6 : 3, dt);
    }
  }
};
