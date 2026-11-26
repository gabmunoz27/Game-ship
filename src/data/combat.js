// Valores del prototipo de combate, independientes del dibujo.
export const WEAPONS = {
  fists: { name:'Puños', damage:12, range:1.7, cone:.8, windup:.14, duration:.42, stamina:8 },
  sword: { name:'Espada', damage:25, range:2.8, cone:1, windup:.24, duration:.65, stamina:16 },
  pistol: { name:'Pistola', damage:30, range:20, cone:.075, windup:.1, duration:.65, stamina:0 }
};
export const COMBAT = { health:100, stamina:100, regen:20, dodgeCost:25, dodgeDuration:.52, dodgeInvulnerable:.24, dodgeSpeed:12, dodgeCooldown:.8, magazine:3, reload:1.5 };
export const TRAINING_TARGETS = [
  { id:'sparring',name:'Guardián de práctica',x:-3,z:3,hp:100,retaliates:true },
  { id:'dummy',name:'Blanco de espada',x:1,z:-6,hp:100,retaliates:false },
  { id:'range',name:'Blanco de tiro',x:8,z:-7,hp:100,retaliates:false }
];
