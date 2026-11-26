import { PLAYER_HEIGHT } from '../maps/puertoMarea.js';
export { PLAYER_HEIGHT };
export const WALK_SPEED = PLAYER_HEIGHT * 1.7;
export const RUN_SPEED = PLAYER_HEIGHT * 3.2;
export const GROUND_ACCELERATION = 10;
// Equivale a MathUtils.damp; sin Three.js para las reglas de simulación.
// Integra también la distancia exacta, evitando diferencias entre 60 y 120 Hz.
export function dampMotion(velocity, target, dt) {
  const decay = Math.exp(-GROUND_ACCELERATION * dt);
  return { velocity: target + (velocity - target) * decay,
    distance: target * dt + (velocity - target) * (1 - decay) / GROUND_ACCELERATION };
}
