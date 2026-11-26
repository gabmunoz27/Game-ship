// Valores del prototipo de combate, independientes del dibujo.
export const WEAPONS = {
  fists: { name:'Puños', damage:12, range:1.7, cone:.8, windup:.14, duration:.42, stamina:8 },
  sword: { name:'Espada', damage:25, range:2.8, cone:1, windup:.24, duration:.65, stamina:16 },
  pistol: { name:'Pistola', damage:30, range:20, cone:.075, windup:.1, duration:.65, stamina:0 }
};
// Combo de espada: si se vuelve a atacar durante un corte (o poco después), sigue el siguiente; al tercero vuelve a empezar.
// move: qué dibujo hace el cuerpo (src/world/combatMotion.js). windup: cuándo pega. duration: cuánto dura el corte.
export const SWORD_COMBO = [
  { move:'diagonal', damage:25, range:2.8, windup:.22, duration:.56, stamina:14 },   // de arriba a la derecha hacia abajo a la izquierda
  { move:'reves',    damage:25, range:2.8, windup:.18, duration:.52, stamina:14 },   // revés: sube de abajo a la izquierda hacia arriba a la derecha
  { move:'remate',   damage:40, range:3.2, windup:.32, duration:.82, stamina:20 }    // remate: de arriba hacia abajo, con paso largo
];
// Golpe en el aire (una vez por salto): corte de arriba hacia abajo. Con puños, un puñetazo normal.
export const SWORD_AIR = { move:'aire', damage:30, range:2.8, windup:.16, duration:.5, stamina:16 };
// buffer: desde qué parte del corte se guarda el próximo toque · chainAt: en qué parte arranca el siguiente si ya se pidió
// grace: segundos después de terminar en los que todavía se puede seguir el combo · airHeight: altura máxima para pegar desde el aire
export const COMBO = { buffer:.08, chainAt:.78, grace:.4, airHeight:2.4 };
export const COMBAT = { health:100, stamina:100, regen:20, dodgeCost:25, dodgeDuration:.52, dodgeInvulnerable:.24, dodgeSpeed:12, dodgeCooldown:.8, magazine:3, reload:1.5 };
// Mairead en duelo: se acerca, guarda la distancia, bloquea lo que le llega de frente y contraataca.
// poise: bloqueos que aguanta antes de quedar aturdida (el remate y el golpe en el aire cuentan doble).
export const DUELIST = { aggro:9, keep:1.9, speed:1.8, turn:5, attackRange:2.3, windup:.55, strike:.25, recover:.65,
  cooldown:[1.4,2.4], damage:18, hitCone:.9, blockCone:1.25, poise:3, stagger:1.2, blockShow:.35 };
export const TRAINING_TARGETS = [
  { id:'sparring',name:'Guardián de práctica',x:-3,z:3,hp:100,retaliates:true },
  { id:'mairead',name:'Mairead',kind:'duelist',x:-7,z:-6,hp:150,retaliates:true },
  { id:'dummy',name:'Blanco de espada',x:1,z:-6,hp:100,retaliates:false },
  { id:'range',name:'Blanco de tiro',x:8,z:-7,hp:100,retaliates:false }
];
