// Interior de la Taberna. GENERADO DESDE BLENDER: no editar a mano, se regenera con el modelo.
// Coordenadas locales del modelo (public/models/pueblo/Taberna.glb) en ejes de Three.js:
// x a la derecha, z hacia la puerta (+Z), y arriba; metros; y = 0 en la base del modelo.
//  · solids: cajas que bloquean ({x, z, w, d, h, a}, mismo formato que maps/exploration.js; a = giro propio).
//    Incluye "tras la barra" (h 1.15): bloquea el espacio bajo la galería desde el salón, así la galería es
//    caminable sin que surface() "suba" a Ewan cuando pasa por debajo.
//  · floors: pisos caminables. Con `y` fijo, o `rampa` (escalera): la altura va de y0 en z = desde a y1 en z = hasta.
//  · inside: rectángulos que cuentan como "adentro" (salón y vestíbulo). camera: cajas donde puede ir la cámara
//    estando adentro (la del rectángulo donde está Ewan, o la más cercana).
//  · door: centro del umbral; la puerta se abre si Ewan está a menos de `open` m.
//  · spots: tabernero (NPC), entrada y frente al tablón de encargos. heading: 0 mira a +Z (sin/cos como explorer).
//  · bounds: caja del modelo; tiene que coincidir con BUILDINGS.Taberna de maps/puertoMarea.js.
export default {
  kind: 'Taberna',
  solids: [
    { x: 0.0, z: -3.15, w: 10.0, d: 0.4, h: 5.0, a: 0, n: 'MuroFondo' },
    { x: -3.5, z: 3.15, w: 3.0, d: 0.4, h: 5.0, a: 0, n: 'MuroFrenteIzq' },
    { x: 3.5, z: 3.15, w: 3.0, d: 0.4, h: 5.0, a: 0, n: 'MuroFrenteDer' },
    { x: -4.9, z: 0.0, w: 0.4, d: 5.9, h: 5.0, a: 0, n: 'MuroIzq' },
    { x: 4.9, z: 0.0, w: 0.4, d: 5.9, h: 5.0, a: 0, n: 'MuroDer' },
    { x: -2.2, z: 3.9, w: 0.4, d: 1.3, h: 4.3, a: 0, n: 'Saliente_Izq' },
    { x: 2.2, z: 3.9, w: 0.4, d: 1.3, h: 4.3, a: 0, n: 'Saliente_Der' },
    { x: -1.47, z: 4.45, w: 1.65, d: 0.4, h: 4.3, a: 0, n: 'Saliente_FrenteIzq' },
    { x: 1.47, z: 4.45, w: 1.65, d: 0.4, h: 4.3, a: 0, n: 'Saliente_FrenteDer' },
    { x: 5.6, z: 0.0, w: 1.1, d: 1.4, h: 9.6, a: 0, n: 'chimenea' },
    { x: 0.45, z: -1.46, w: 8.5, d: 0.16, h: 3.8, a: 0, n: 'baranda galeria' },
    { x: 0.0, z: -2.05, w: 9.4, d: 1.8, h: 1.15, a: 0, n: 'tras la barra' },
    { x: -3.75, z: -0.22, w: 0.14, d: 2.35, h: 3.8, a: 0, n: 'baranda escalera' },
    { x: -0.5, z: -1.01, w: 4.5, d: 0.71, h: 1.16, a: 0, n: 'barra' },
    { x: 4.35, z: 0.0, w: 0.7, d: 1.6, h: 1.5, a: 0, n: 'hogar' },
    { x: -2.3, z: 1.7, w: 1.4, d: 1.75, h: 0.82, a: 0, n: 'MesaA' },
    { x: 2.2, z: 1.85, w: 1.4, d: 1.75, h: 0.82, a: 0, n: 'MesaB' },
    { x: 2.4, z: -0.2, w: 1.2, d: 1.75, h: 0.82, a: 0, n: 'MesaC' }
  ],
  floors: [
    { x: 0.0, z: 0.0, w: 9.4, d: 5.9, n: 'salon', y: 0.15 },
    { x: 0.0, z: 3.6, w: 4.0, d: 1.3, n: 'vestibulo', y: 0.15 },
    { x: 0.0, z: 4.4, w: 1.3, d: 0.3, n: 'umbral', y: 0.15 },
    { x: 0.0, z: -2.17, w: 9.4, d: 1.55, n: 'galeria', y: 2.8 },
    {
      x: -4.25,
      z: -0.05,
      w: 0.9,
      d: 2.7,
      n: 'escalera',
      rampa: { eje: 'z', desde: 1.3, hasta: -1.4, y0: 0.15, y1: 2.8 }
    }
  ],
  inside: [
    { minX: -4.7, maxX: 4.7, minZ: -2.95, maxZ: 2.95, n: 'salon' },
    { minX: -2.0, maxX: 2.0, minZ: 2.95, maxZ: 4.25, n: 'vestibulo' }
  ],
  camera: [
    { minX: -4.4, maxX: 4.4, minZ: -2.65, maxZ: 2.65, minY: 0.5, maxY: 4.6, n: 'salon' },
    { minX: -1.7, maxX: 1.7, minZ: 2.65, maxZ: 4.0, minY: 0.5, maxY: 4.0, n: 'vestibulo' }
  ],
  door: { x: 0, z: 4.4, w: 1.3, open: 2.6 },
  spots: {
    tabernero: { x: -0.5, z: -2.05, heading: 0 },
    entrada: { x: 0, z: 3.6, heading: 3.1416 },
    tablon: { x: 3.3, z: 2.55, heading: 0 }
  },
  bounds: { minX: -6.38, maxX: 6.3, minZ: -3.87, maxZ: 5.15, h: 9.84 }
};
