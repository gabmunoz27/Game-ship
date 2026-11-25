import testRoom from './testRoom.js';
import archipelago from './archipelago.js';
// Registro de mapas. Para agregar uno: crea su archivo en maps/ con defineMap() y súmalo aquí.
// Lo que se juega (sim/) y lo que se ve (world/) siempre preguntan por el mapa activo con mapOf(state).
import lochMorag from './lochMorag.js';
import kyle from './kyle.js';

export const MAPS = { lochMorag, kyle, archipelago };
export const FIRST_MAP = 'archipelago';
export const getMap = id => id === testRoom.id ? testRoom : MAPS[id];
export const mapOf = state => getMap(state.map) || MAPS[FIRST_MAP];
