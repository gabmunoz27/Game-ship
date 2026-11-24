// Navegación: el jugador marca un destino y el barco lo sigue, rodeando la tierra si hace falta.
import { mapOf } from '../maps/index.js';
import { VILLAGES } from '../data/villages.js';
import { findPath, clearLine } from './pathfind.js';
import { blocksVesselMotion, tickContacts } from './vessels.js';
import { emit } from '../core/events.js';

const MAX_SPEED = 9, TURN_RATE = 1.9, TURN_EASE = 5, WAYPOINT = 4.5;
const APPROACH_SPEED = 4, BERTH_RADIUS = .35, BERTH_ANGLE = .12;
const norm = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

/** Entrada del timón; la interfaz nunca mueve directamente el barco. */
export function setHelm(state, throttle = 0, steer = 0, boost = false) {
  if (state.intro || state.docked || state.explorer?.active) { state.boat.helm = null; return; }
  const active = throttle || steer || boost;
  if (active && !state.boat.helm) cancelCourse(state);
  state.boat.helm = active ? { throttle: Math.max(-1, Math.min(1, throttle)), steer: Math.max(-1, Math.min(1, steer)), boost: !!boost } : null;
}

/** Estar en el radio de una villa permite acercarse; atracar exige alcanzar su amarre. */
export function canDock(state, villageId) {
  if (state.explorer?.active) return false;
  const map = mapOf(state), p = map.portOf(villageId), b = state.boat;
  return !!p && !state.intro && !state.docked && map.navigable(b.x, b.z)
    && Math.hypot(b.x - p.berth[0], b.z - p.berth[1]) <= BERTH_RADIUS
    && Math.abs(norm(b.heading - p.berthHeading)) <= BERTH_ANGLE && Math.abs(b.speed) <= .2;
}

export function dockingStatus(state) {
  if (state.explorer?.active) return { villageId: null, progress: 0 };
  const empty = { villageId: null, canDock: false, approaching: false, progress: 0 };
  if (state.intro || state.docked || state.explorer?.active) return empty;
  const b = state.boat;
  const p = mapOf(state).ports.find(p => Math.hypot(b.x - p.dock[0], b.z - p.dock[1])
    <= VILLAGES[p.village].arrivalRadius + (state.nearVillage === p.village ? 4 : 0));
  if (!p) return empty;
  const ready = canDock(state, p.village);
  return { villageId: p.village, canDock: ready, approaching: b.approach?.villageId === p.village,
    progress: ready ? 1 : Math.min(.98, Math.max(0, 1 - Math.hypot(b.x - p.berth[0], b.z - p.berth[1]) / VILLAGES[p.village].arrivalRadius)) };
}

export function stopApproach(state) {
  const b = state.boat;
  if (!b.approach) return;
  b.approach = null; b.speed = b.turn = 0;
}

export function startApproach(state, villageId) {
  if (state.intro || state.explorer?.active) return { ok: false, reason: 'intro' };
  if (state.docked) return { ok: false, reason: 'atracado' };
  const map = mapOf(state), p = map.portOf(villageId), b = state.boat;
  if (!p || dockingStatus(state).villageId !== villageId) return { ok: false, reason: 'lejos' };
  if (b.approach?.villageId === villageId) return { ok: true };
  if (canDock(state, villageId)) return { ok: true };
  // Primero rodea obstáculos hasta el punto de espera; el tramo final va hacia las tablas.
  const finalLeg = Math.hypot(b.x - p.berth[0], b.z - p.berth[1]) <= Math.hypot(p.dock[0] - p.berth[0], p.dock[1] - p.berth[1]) + .01
    && clearLine(map, b.x, b.z, ...p.berth);
  const path = finalLeg ? [] : findPath(map, [b.x, b.z], p.dock);
  if (!path || !clearLine(map, ...p.dock, ...p.berth)) return { ok: false, reason: 'sin-ruta' };
  cancelCourse(state); b.helm = null;
  b.speed = b.turn = 0;
  b.approach = { villageId, map: state.map, path: [...path, [...p.berth]] };
  return { ok: true };
}

function stepApproach(state, dt) {
  const b = state.boat, a = b.approach, map = mapOf(state), p = map.portOf(a.villageId);
  if (state.intro || state.docked || a.map !== state.map || !p) { stopApproach(state); return; }
  const target = a.path[0];
  const dx = target ? target[0] - b.x : 0, dz = target ? target[1] - b.z : 0;
  const distance = Math.hypot(dx, dz);
  const heading = target && distance > .001 ? Math.atan2(dz, dx) : p.berthHeading;
  const error = norm(heading - b.heading), turn = Math.max(-TURN_RATE * dt, Math.min(TURN_RATE * dt, error));
  b.heading = norm(b.heading + turn); b.turn = dt > 0 ? turn / (TURN_RATE * dt) : 0;
  b.speed = 0;
  if (target && Math.abs(norm(heading - b.heading)) < .25) {
    const advance = Math.min(distance, Math.min(APPROACH_SPEED, .3 + distance * 2) * dt);
    const k = distance > 0 ? advance / distance : 0;
    const x = b.x + dx * k, z = b.z + dz * k;
    if (!clearLine(map, b.x, b.z, x, z)) { stopApproach(state); return; }
    if (blocksVesselMotion(state, x, z)) { stopApproach(state); return; }
    b.x = x; b.z = z; b.speed = dt > 0 ? advance / dt : 0;
    if (advance >= distance) a.path.shift();
  }
  if (!a.path.length) {
    b.speed = 0;
    if (Math.abs(norm(b.heading - p.berthHeading)) <= BERTH_ANGLE) {
      b.heading = p.berthHeading; stopApproach(state);
    }
  }
}

/** Traza el rumbo. course = { x, z, path: [[x,z], ...] }; path termina en el destino. */
export function plotCourse(state, x, z, updating = false) {
  if (state.intro || state.explorer?.active) return { ok: false, reason: 'intro' };
  const b = state.boat, map = mapOf(state);
  if (state.docked) return { ok: false, reason: 'atracado' };
  if (!map.navigable(x, z)) return { ok: false, reason: 'sin-agua' };
  const path = findPath(map, [b.x, b.z], [x, z]);
  if (!path) return { ok: false, reason: 'sin-ruta' };
  stopApproach(state); b.helm = null;
  const end = path[path.length - 1];
  b.course = { x: end[0], z: end[1], path }; emit(updating ? 'course:updated' : 'course:set', b.course);
  return { ok: true, path };
}
export function cancelCourse(state) { stopApproach(state); state.boat.course = null; emit('course:cleared'); }

function stepCourse(state, dt) {
  const b = state.boat, map = mapOf(state); let wantTurn = 0;
  if (b.helm) {
    wantTurn = b.helm.steer;
    const throttle = b.helm.throttle || (b.helm.boost ? 1 : 0);
    const want = throttle * (throttle < 0 ? 3 : b.helm.boost ? 14 : MAX_SPEED);
    b.speed += (want - b.speed) * Math.min(1, dt * 1.7);
  } else if (b.course) {
    const path = b.course.path || [[b.course.x, b.course.z]];
    // Los puntos intermedios se dan por pasados un poco antes, así el barco enlaza curvas en vez de frenar.
    while (path.length > 1 && Math.hypot(path[0][0] - b.x, path[0][1] - b.z) < WAYPOINT && clearLine(map, b.x, b.z, ...path[1])) path.shift();
    const [tx, tz] = path[0], dx = tx - b.x, dz = tz - b.z, dist = Math.hypot(dx, dz);
    const left = dist + path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
    if (path.length === 1 && dist < 1.2) cancelCourse(state);
    else {
      wantTurn = Math.max(-1, Math.min(1, norm(Math.atan2(dz, dx) - b.heading) * 2.2));
      const want = Math.min(MAX_SPEED, 2 + left * 1.1) * (1 - Math.abs(b.turn || 0) * .42);
      b.speed += (want - b.speed) * Math.min(1, dt * 1.3);   // acelera y frena con inercia
    }
  }
  // El timón no salta: el giro se acerca poco a poco al que hace falta, y por eso el barco dibuja curvas.
  b.turn = (b.turn || 0) + (wantTurn - (b.turn || 0)) * Math.min(1, dt * TURN_EASE);
  if (Math.abs(b.turn) < .001) b.turn = 0;
  b.heading = norm(b.heading + b.turn * TURN_RATE * dt);
  if (!b.course && !b.helm) b.speed *= Math.max(0, 1 - dt * 1.1);       // sin rumbo, se desliza hasta parar
  const nx = b.x + Math.cos(b.heading) * b.speed * dt, nz = b.z + Math.sin(b.heading) * b.speed * dt;
  if (blocksVesselMotion(state, nx, nz)) return;
  const pier = map.blockingPier(b.x, b.z, nx, nz);
  if (pier) {
    // Conserva el avance paralelo al borde que todavía tenga agua libre.
    for (const axis of [pier.n, pier.t]) {
      const along = (nx - b.x) * axis[0] + (nz - b.z) * axis[1];
      const x = b.x + axis[0] * along, z = b.z + axis[1] * along;
      if (Math.abs(along) > 1e-8 && map.pierClear(b.x, b.z, x, z) && map.navigable(x, z)) {
        b.x = x; b.z = z; break;
      }
    }
    b.speed *= Math.exp(-2 * dt);
  } else if (map.navigable(nx, nz)) { b.x = nx; b.z = nz; }
  else b.speed *= .3;
}

export function step(state, dt) {
  const b = state.boat, map = mapOf(state);
  if (!state.intro && !state.docked && !state.explorer?.active) {
    const steps = Math.max(1, Math.ceil(dt / .05));
    for (let i = 0; i < steps; i++) {
      tickContacts(state, dt / steps);
      if (b.approach) stepApproach(state, dt / steps);
      else stepCourse(state, dt / steps);
    }
  }
  const near = map.ports.find(p => canDock(state, p.village));
  const id = near ? near.village : null;
  if (id !== state.nearPort) { state.nearPort = id; emit('dock:near', { villageId: id }); }
  const village = map.ports.find(p => {
    const radius = VILLAGES[p.village].arrivalRadius + (state.nearVillage === p.village ? 4 : 0);
    return Math.hypot(b.x - p.dock[0], b.z - p.dock[1]) <= radius;
  })?.village ?? null;
  if (village !== state.nearVillage) { state.nearVillage = village; emit('port:near', { villageId: village }); }
}
