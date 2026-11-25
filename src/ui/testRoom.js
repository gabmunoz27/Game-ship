import { resetRoom } from '../sim/testRoom.js';
export default {
  id:'roomUI',label:'Controles del cuarto de pruebas',
  init(ctx) {
    const panel=document.createElement('section');panel.className='room-panel';
    panel.innerHTML='<h1>Cuarto de pruebas</h1><p>Combate de práctica: 1 puños · 2 espada · 3 pistola. El muñeco rojo contraataca cuando te acercas. Bloques: saltos.</p><p class="room-keys">WASD · Shift: correr · Espacio: saltar<br>Arrastra con botón derecho: cámara</p><output></output><div><button>Volver al inicio</button><a href="./">Volver al mundo</a></div><small>Esta sala no modifica tu partida.</small>';
    ctx.ui.root.append(panel);this.output=panel.querySelector('output');
    panel.querySelector('button').onclick=e=>{resetRoom(ctx.state);ctx.cam.yaw=Math.PI;ctx.cam.pitch=0;e.target.blur();};
  },
  update(ctx) {
    const p=ctx.state.explorer;
    this.output.textContent=`${!p.grounded?'En el aire':p.speed>.1?(p.input.run?'Corriendo':'Caminando'):'En reposo'} · ${p.speed.toFixed(1)} m/s · altura ${p.y.toFixed(1)} m`;
  }
};
