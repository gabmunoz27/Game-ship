import { getMap, FIRST_MAP } from '../maps/index.js';
// El Archipiélago de las Mareas se quitó del juego. Una partida guardada allí (o en cualquier mapa que ya no exista)
// pasa a Loch Morag, frente a Puerto Marea, conservando monedas, carga, encargos, confianza y mejoras.
export function leaveArchipelago(s) {
  if (getMap(s.map)) return false;
  const m = getMap(FIRST_MAP), spawn = m.spawns.inicio;
  s.map = m.id; s.docked = s.nearPort = s.nearVillage = s.nearExit = null; s.traffic = []; s.vesselContacts = [];
  s.explorer = { active: false }; Object.assign(s.boat, { ...spawn, speed: 0, turn: 0, helm: null, course: null, approach: null });
  return true;
}
