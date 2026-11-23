import { loadCharacter, createCharacter } from './characterModel.js';

// Ewan comparte las poses Mixamo con Mairead; barco y cinemática conservan copias independientes.
export const loadEwan = () => loadCharacter('models/ewan.glb');
export const createEwan = createCharacter;
