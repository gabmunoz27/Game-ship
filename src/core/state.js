// Estado único de la partida. Todo lo que hay que guardar vive aquí y es JSON puro:
// nada de objetos de Three.js ni elementos de la página. Valores iniciales: Parche v1.1, 2.A.
import { VILLAGES } from '../data/villages.js';
import { getMap, FIRST_MAP } from '../maps/index.js';

export function introState(stage = 'waiting', line = 0) {
  return { stage, line, elapsed: 0, revealed: false, voiceDuration: 0, voiceTime: 0, voiceEnded: false, loading: false };
}

export function createState(mapId = FIRST_MAP) {
  const start = getMap(mapId).spawns.inicio;
  const villages = {};
  for (const [id, v] of Object.entries(VILLAGES)) villages[id] = { trust: v.initialTrust, status: 'abastecida' };
  return {
    version: 2,
    map: mapId, act: 1,
    day: 1, slot: 0, season: 'primavera', weather: 'despejado',
    coins: 60,
    boat: { x: start.x, z: start.z, heading: start.heading, speed: 0, turn: 0, course: null, approach: null, helm: null, hull: 100, upgrades: [] },
    hold: { capacity: 10, items: { supplies: 2 }, wet: {} },   // wet: unidades mojadas por la lluvia
    keyItems: [],
    shipyard: {}, // materiales ya entregados para cada mejora: { reinforced_hull: { oak_wood: 4 } }
    introSeen: false, intro: null,
    explorer: { active: false, vx: 0, vz: 0 },
    combat: null, // Activado en el cuarto de pruebas; la campaña conserva su estado independiente.
    quests: {}, traffic: [], vesselDamage: {}, vesselContacts: [], collisionTime: 0,
    villages,
    lastPort: 'portDun', nearVillage: null, nearPort: null, nearExit: null, docked: null,
    rng: 20260317,   // semilla del clima
    flags: {}
  };
}

const KEY = 'loch-morag-partida';
export function save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s || s.version !== 2) return null;
    // Una pulsación mantenida nunca continúa al volver a abrir el juego.
    if (s.boat.approach || s.boat.helm) Object.assign(s.boat, { speed: 0, turn: 0, course: null });
    s.boat.approach = null; s.boat.helm = null; s.vesselContacts = [];
    s.explorer ??= { active: false };
    s.explorer.vx = s.explorer.vz = 0;
    s.explorer.input = { x: 0, z: 0, run: false };
    s.vesselDamage ??= {}; s.collisionTime ??= 0;
    return s;
  } catch { return null; }
}
