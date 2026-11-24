import { exploring, leaveBoat, board, canBoard } from '../sim/exploration.js';
let button,help;
export default {
  id:'explorationUI',label:'Desembarcar y explorar',
  init(ctx) {
    const group=document.createElement('div');group.className='exploration-controls scroll';
    button=document.createElement('button');help=document.createElement('small');
    button.addEventListener('click',()=>{exploring(ctx.state)?board(ctx.state):leaveBoat(ctx.state);button.blur();});
    group.append(button,help);ctx.ui.bottom.append(group);this.group=group;
  },
  update(ctx) {
    const s=ctx.state,active=exploring(s);this.group.hidden=!!s.intro;
    button.textContent=active?'Subir al barco (E)':s.docked?'Desembarcar (E)':'Saltar al agua (E)';
    button.disabled=active&&!canBoard(s);
    help.textContent=active?`${s.explorer.swimming?'Nadando':'Explorando'} · WASD / flechas · Shift: correr · Espacio: saltar${canBoard(s)?'':' · Acércate a tu barco para subir'}`:'E: salir del barco · Al atracar puedes bajar al muelle';
  }
};
