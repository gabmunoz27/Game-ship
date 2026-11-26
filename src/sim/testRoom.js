import { createCombat } from './combat.js';
import { createState } from '../core/state.js';
import { emit } from '../core/events.js';
export function resetRoom(state) {
  state.combat=createCombat();
  state.explorer={active:true,x:0,z:6,y:0,heading:Math.PI,vy:0,vx:0,vz:0,grounded:true,swimming:false,speed:0,input:{x:0,z:0,run:false}};
  emit('controls:release');
  emit('explorer:changed',{active:true});
}
export function createRoomState() {
  const state=createState('testRoom');state.introSeen=true;
  resetRoom(state);
  return state;
}
