import { attack, dodge, equip, reload } from '../sim/combat.js';
export default {
  id:'combatInput',label:'Controles de combate',
  init(ctx) {
    const heading=()=>ctx.cam.thirdPerson?ctx.cam.yaw:ctx.state.explorer.heading;
    const blocked=e=>ctx.overlayOpen||ctx.devOpen||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('button,a,input,select,textarea,[contenteditable]');
    addEventListener('keydown',e=>{
      if(e.repeat||blocked(e))return;
      const weapons={Digit1:'fists',Digit2:'sword',Digit3:'pistol'};
      if(weapons[e.code]){e.preventDefault();equip(ctx.state,weapons[e.code]);}
      if(e.code==='KeyF'){e.preventDefault();attack(ctx.state);}   // golpea hacia donde mira Ewan, no la cámara
      if(e.code==='KeyQ'){e.preventDefault();dodge(ctx.state,heading());}
      if(e.code==='KeyR'){e.preventDefault();reload(ctx.state);}
    });
    ctx.canvas.addEventListener('pointerdown',e=>{
      if(e.button===0&&e.pointerType!=='touch'&&!blocked(e))attack(ctx.state);
    });
  }
};
