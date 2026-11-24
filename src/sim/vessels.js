import { mapOf } from '../maps/index.js';
import { TRAFFIC, IMPACT } from '../data/vessels.js';
import { emit } from '../core/events.js';

export function vessels(state) {
  const result = [];
  if (state.map === 'lochMorag') TRAFFIC.forEach((r, i) => {
    const b = state.traffic?.[i], phase = b?.phase ?? i * Math.PI;
    const heading = b?.heading ?? Math.atan2(-r.rx * Math.sin(phase), r.rz * Math.cos(phase));
    result.push({ ...r, id: `traffic:${r.id}`, x: b?.x ?? r.x + r.rx * Math.cos(phase), z: b?.z ?? r.z + r.rz * Math.sin(phase),
      t: [Math.cos(heading), -Math.sin(heading)], n: [Math.sin(heading), Math.cos(heading)], moving: true });
  });
  for (const port of mapOf(state).ports) (port.waterfront || []).forEach((p, i) => {
    if (p.kind !== 'boat') return;
    result.push({ ...p, id: `${state.map}:${port.village}:${i}`, name: p.rig === 'queche' ? 'Queche' : 'Bote del puerto',
      hp: p.depth > 8 ? IMPACT.largeHP : p.depth > 5 ? IMPACT.mediumHP : IMPACT.smallHP,
      x: port.shore[0] + port.t[0] * p.u + port.n[0] * p.v, z: port.shore[1] + port.t[1] * p.u + port.n[1] * p.v,
      t: port.t, n: port.n, moving: false });
  });
  return result;
}
export function condition(state, vessel) {
  return state.vesselDamage?.[vessel.id] || { hp: vessel.hp, maxHP: vessel.hp, hitTime: -100 };
}
// Distancia firmada a la caja del casco, ampliada con el margen de navegación existente.
export function hullGap(v, x, z) {
  const dx = x - v.x, dz = z - v.z;
  return Math.max(Math.abs(dx * v.t[0] + dz * v.t[1]) - v.width / 2 - IMPACT.playerRadius,
    Math.abs(dx * v.n[0] + dz * v.n[1]) - v.depth / 2 - IMPACT.playerRadius);
}
export function hitVessel(state, v) {
  state.vesselDamage ??= {};
  const c = state.vesselDamage[v.id] ??= { hp: v.hp, maxHP: v.hp, hitTime: -100 };
  if (c.hp === 0) return;
  c.hp--; c.hitTime = state.collisionTime || 0;
  emit('vessel:hit', { id: v.id, hp: c.hp, maxHP: c.maxHP });
  emit('notice', { text: `${v.name}: ${c.hp ? `${c.hp}/${c.maxHP} bloques de casco` : 'averiado'}` });
}
export function tickContacts(state, dt) {
  state.collisionTime = (state.collisionTime || 0) + dt;
  state.vesselContacts ??= [];
  const all = vessels(state);
  state.vesselContacts = state.vesselContacts.filter(id => {
    const v = all.find(v => v.id === id);
    return v && hullGap(v, state.boat.x, state.boat.z) < IMPACT.releaseGap;
  });
}
export function blocksVesselMotion(state, x, z) {
  if (state.intro || state.docked) return false;
  const b = state.boat;
  // Barrido: tampoco se atraviesan los cascos con un paso de tiempo grande.
  const steps = Math.max(1, Math.ceil(Math.hypot(x - b.x, z - b.z) / .4));
  for (const v of vessels(state)) {
    const before = hullGap(v, b.x, b.z);
    const dx=b.x-v.x, dz=b.z-v.z, mx=x-b.x, mz=z-b.z;
    if (before <= 0 && dx*mx+dz*mz >= 0 && Math.hypot(x-v.x,z-v.z)>Math.hypot(dx,dz)) continue;
    for (let i = 1; i <= steps; i++) {
      const gap = hullGap(v, b.x + (x - b.x) * i / steps, b.z + (z - b.z) * i / steps);
      if (gap > 0 || (before <= 0 && gap > before + .00001)) continue; // siempre permite salir del contacto
      state.vesselContacts ??= [];
      if (!state.vesselContacts.includes(v.id)) {
        state.vesselContacts.push(v.id);
        if (Math.abs(b.speed) >= IMPACT.minimumSpeed) hitVessel(state, v);
      }
      b.speed *= -.18; b.turn *= .4;
      return true;
    }
  }
  return false;
}
