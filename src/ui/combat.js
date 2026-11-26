import { WEAPONS, COMBAT } from '../data/combat.js';
import { attack, dodge, equip, reload } from '../sim/combat.js';
export default {
  id:'combatUI',label:'Combate de práctica',
  init(ctx) {
    const heading=()=>ctx.cam.thirdPerson?ctx.cam.yaw:ctx.state.explorer.heading;
    const panel=document.createElement('section');panel.className='combat-panel';
    panel.innerHTML='<div class="combat-vitals"></div><div class="combat-weapons"></div><div class="combat-actions"><button data-hit>Atacar · F</button><button data-dodge>Slide · Q</button><button data-reload>Recargar · R</button></div><p></p>';
    ctx.ui.root.append(panel);this.panel=panel;
    Object.entries(WEAPONS).forEach(([id,w],i)=>{const b=document.createElement('button');b.textContent=`${i+1} · ${w.name}`;b.dataset.weapon=id;b.onclick=()=>{equip(ctx.state,id);b.blur();};panel.querySelector('.combat-weapons').append(b);});
    for(const button of panel.querySelectorAll('button'))button.addEventListener('pointerdown',e=>e.preventDefault());
    for(const [selector,fn] of [['[data-hit]',()=>attack(ctx.state)],['[data-dodge]',()=>dodge(ctx.state,heading())],['[data-reload]',()=>reload(ctx.state)]])panel.querySelector(selector).onclick=e=>{fn();e.target.blur();};
  },
  update(ctx) {
    const c=ctx.state.combat;
    this.panel.querySelector('.combat-vitals').textContent=`Vida ${c.hp}/${COMBAT.health} · Resistencia ${Math.floor(c.stamina)} · ${c.weapon==='pistol'?`Munición ${c.ammo}/${COMBAT.magazine} · `:''}Impactos ${c.hits}`;
    for(const b of this.panel.querySelectorAll('[data-weapon]'))b.setAttribute('aria-pressed',String(b.dataset.weapon===c.weapon));
    this.panel.querySelector('[data-reload]').hidden=c.weapon!=='pistol';
    this.panel.querySelector('p').textContent=!c.hp?'Fuera de combate. Pulsa Volver al inicio para reintentar.':c.reloading?'Recargando…':c.dodge?'Deslizamiento':c.targets.some(t=>t.kind==='duelist'&&t.state==='stagger')?'¡Guardia rota! Mairead está aturdida: ataca ahora.':c.targets.some(t=>t.kind==='duelist'&&t.state==='windup')?'¡Mairead va a atacar! Esquiva con Q o sal del círculo.':c.targets.some(t=>t.windup>0)?'¡El guardián va a golpear! Esquiva o sal del círculo.':c.targets.some(t=>t.kind==='duelist'&&t.blockShow>0)?'Mairead bloquea de frente: rodéala, usa el remate (3.er corte) o golpea saltando.':'Clic o F: atacar hacia donde mira Ewan (F F F: combo) · Q: slide direccional (quieto: hacia atrás).';
  }
};
