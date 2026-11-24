import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mapOf } from '../maps/index.js';
import { pineLayout } from '../maps/shared.js';
import { flat, instanced } from './helpers.js';
// Bosque de pinos low-poly. Un solo modelo repetido con tamaño y tono distintos.
export default {
  id: 'pines', label: 'Pinos',
  build(ctx) {
    const C = new THREE.Color();
    const paint = (g, hex) => { C.set(hex); const n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) arr.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; };
    const cone = (r, h, y) => paint(new THREE.ConeGeometry(r, h, 7).translate(0, y, 0), '#ffffff');
    const geo = mergeGeometries([paint(new THREE.CylinderGeometry(.18, .26, 1.3, 5).translate(0, .65, 0), '#8a6a4a'), cone(1.55, 2.6, 2.3), cone(1.2, 2.3, 3.6), cone(.82, 2.1, 4.9)]);
    const items = pineLayout(mapOf(ctx.state));
    ctx.world.add(instanced(geo, flat({ vertexColors: true }), items));
  }
};
