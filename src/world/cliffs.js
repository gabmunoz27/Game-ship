import { cliffLayout } from '../maps/shared.js';
import * as THREE from 'three';
import { mapOf } from '../maps/index.js';
import { flat, instanced } from './helpers.js';
// Acantilado de columnas de basalto a lo largo de toda orilla (lago, canal o isla). Se interrumpe en los puertos.
export default {
  id: 'cliffs', label: 'Acantilados',
  build(ctx) {
    const items = cliffLayout(mapOf(ctx.state));
    ctx.world.add(instanced(new THREE.CylinderGeometry(1, 1, 1, 6), flat(), items));
  }
};
