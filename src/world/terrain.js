import * as THREE from 'three';
import { mapOf } from '../maps/index.js';
import { noise, hash } from '../maps/shared.js';

// Suelo continuo: vértices compartidos, normales suaves y manchas amplias de musgo y tierra.
export default {
  id: 'terrain', label: 'Terreno',
  build(ctx) {
    const map = mapOf(ctx.state), { SIZE, height, shoreDist } = map;
    const cell = ctx.mobile ? 5 : 2.5, nx = SIZE.w / cell, nz = SIZE.d / cell;
    const pt = (i, j) => {
      const edge = i === 0 || j === 0 || i === nx || j === nz;
      const x = -SIZE.w / 2 + i * cell + (edge ? 0 : (hash(i, j) - .5) * 1.5);
      const z = -SIZE.d / 2 + j * cell + (edge ? 0 : (hash(j + 91, i) - .5) * 1.5);
      return [x, height(x, z), z];
    };
    const pos = [], col = [], indices = [], C = new THREE.Color();
    const moss = new THREE.Color('#62813e'), grass = new THREE.Color('#9bb451');
    const earth = new THREE.Color('#a49369'), sand = new THREE.Color('#c9b88a');
    const slate = new THREE.Color('#556480'), deep = new THREE.Color('#265267');
    const smooth = THREE.MathUtils.smoothstep;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const [x, y, z] = pt(i, j), patch = noise(x * .035, z * .035);
      // Pendiente de la misma superficie usada por el mapa, sin ruido por cara.
      const slope = Math.hypot(height(x + 1, z) - height(x - 1, z), height(x, z + 1) - height(x, z - 1)) / 2;
      C.copy(moss).lerp(grass, smooth(patch, .25, .75));
      C.lerp(earth, smooth(noise(x * .065 + 31, z * .065 - 17), .48, .78) * .45);
      C.lerp(slate, smooth(slope, .55, 1.3) * smooth(y, 1, 3));
      const coast = (1 - smooth(shoreDist(x, z), 5, 13)) * (1 - smooth(y, .6, 2));
      C.lerp(sand, coast);
      if (y > 1 && map.regionAt) {
        const biome = map.regionAt(x,z).biome;
        const tint = { snow:'#dbe3e3',ice:'#99c5ce',crystal:'#a293b6',autumn:'#b69a4c',red:'#9c7556',lavender:'#9990b3',desert:'#d7b77c',ruins:'#aea28a' }[biome];
        if(tint) C.lerp(new THREE.Color(tint), .72);
      }
      if (y < 0) C.lerp(deep, smooth(-y, 0, 5));
      pos.push(x, y, z); col.push(C.r, C.g, C.b);
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = i * (nz + 1) + j, b = a + 1, c = a + nz + 1, d = c + 1;
      if (hash(i * 7, j * 13) > .5) indices.push(a, b, c, c, b, d);
      else indices.push(a, b, d, a, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(indices); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.name = 'Terreno suave'; m.receiveShadow = m.castShadow = true;
    ctx.world.add(m);
  }
};
