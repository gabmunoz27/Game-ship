import { getMap } from '../maps/index.js';
// Conserva economía, encargos y mejoras al pasar una partida anterior al nuevo mundo.
export function enterArchipelago(s) {
  if(s.map==='archipelago')return false;
  const m=getMap('archipelago'),spawn=m.spawns.inicio;
  s.map=m.id;s.docked=s.nearPort=s.nearVillage=s.nearExit=null;s.traffic=[];s.vesselContacts=[];
  s.explorer={active:false};Object.assign(s.boat,{...spawn,speed:0,turn:0,helm:null,course:null,approach:null});return true;
}
