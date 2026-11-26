import combatAudio from './audio/combat.js';
import { stepCombat } from './sim/combat.js';
import combatWorld from './world/combat.js';
import combatInput from './world/combatInput.js';
import combatUI from './ui/combat.js';
import { register, initAll, buildAll, updateAll } from './core/systems.js';
import { createRoomState } from './sim/testRoom.js';
import { stepExplorer } from './sim/exploration.js';
import scene from './world/scene.js';
import room from './world/testRoom.js';
import explorer from './world/explorer.js';
import input from './world/input.js';
import root from './ui/root.js';
import controls from './ui/touchControls.js';
import roomUI from './ui/testRoom.js';
// Entrada independiente: reutiliza locomoción y cámara sin cargar el archipiélago ni guardar la partida.
[scene,{id:'combat',label:'Reglas de combate',update:(ctx,dt)=>stepCombat(ctx.state,dt)},{id:'walking',label:'Locomoción',update:(ctx,dt)=>stepExplorer(ctx.state,dt)},room,explorer,combatWorld,input,combatInput,root,controls,roomUI,combatUI,combatAudio].forEach(register);
const ctx={state:createRoomState(),canvas:document.getElementById('c'),time:0};
// ?debug deja el cuarto a mano en la consola del navegador (window.game), como en el juego principal.
if(new URLSearchParams(location.search).has('debug'))window.game={ctx};
initAll(ctx);buildAll(ctx);
let last=performance.now();
function frame(now) {
  const dt=Math.min(.05,(now-last)/1000);last=now;ctx.time+=dt;
  updateAll(ctx,dt);scene.render(ctx);requestAnimationFrame(frame);
}
frame(last);
