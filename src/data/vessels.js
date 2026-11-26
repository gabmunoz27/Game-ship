// Tamaños y resistencia de los barcos ajenos. Un impacto quita siempre un bloque.
export const TRAFFIC = [
  { id: 'velero', name: 'Velero pequeño', width: 1.6, depth: 3.8, hp: 3, x: -30, z: -2, rx: 18, rz: 7, rate: .19 },
  { id: 'pesquero', name: 'Pesquero', width: 2.1, depth: 4.8, hp: 5, x: -2, z: 4, rx: 6, rz: 4, rate: .22 }   // al norte del centro: lejos de los embarcaderos de Puerto Marea
];
export const IMPACT = { playerRadius: 4.16, releaseGap: .8, minimumSpeed: .7, smallHP: 3, mediumHP: 5, largeHP: 8 };
