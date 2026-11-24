// Las elipses están separadas y tienen agua profunda en todo su recorrido.
import { TRAFFIC } from '../data/vessels.js';
import { condition } from './vessels.js';
export const routes = TRAFFIC;
export function trafficPoint(route, phase) {
  return { x: route.x + route.rx * Math.cos(phase), z: route.z + route.rz * Math.sin(phase) };
}
export function stepTraffic(state, dt) {
  if (state.map !== 'lochMorag' || state.intro) return;
  state.traffic ??= []; // Partidas guardadas antes de incorporar el tráfico.
  for (const [i, route] of routes.entries()) {
    const vessel = state.traffic[i] ??= { phase: i * Math.PI };
    const distance = phase => {
      const p = trafficPoint(route, phase);
      return Math.hypot(p.x - state.boat.x, p.z - state.boat.z);
    };
    const gap = distance(vessel.phase);
    let phase = vessel.phase + route.rate * dt * Math.min(1, Math.max(0, (gap - 7) / 6));
    // Ceden el paso, pero no se teletransportan: la colisión la resuelve navegación.
    if (condition(state, { ...route, id: `traffic:${route.id}` }).hp === 0) phase = vessel.phase;
    const point = trafficPoint(route, phase);
    vessel.speed = dt > 0 ? Math.hypot(point.x - (vessel.x ?? point.x), point.z - (vessel.z ?? point.z)) / dt : 0;
    vessel.phase = phase % (2 * Math.PI);
    Object.assign(vessel, point, { heading: Math.atan2(-route.rx * Math.sin(phase), route.rz * Math.cos(phase)) });
  }
}
