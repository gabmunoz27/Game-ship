import { emit, on } from '../core/events.js';
import { ATLAS } from '../data/atlas.js';
import { VILLAGES } from '../data/villages.js';
import { ITEMS } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { mapOf } from '../maps/index.js';
const atlasUrl = import.meta.env.BASE_URL + 'images/world-atlas.png';
const bag = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 11V8a6 6 0 0 1 12 0v3M7 10h18l3 19H4zM12 16h8v7h-8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const lock = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="15" r="1.5" fill="currentColor"/></svg>';
let heading, marks, questMark, atlasPosition;
export default {
  id:'worldHud',label:'Inventario, brújula y atlas',
  init(ctx) {
    const dock=document.createElement('nav');dock.className='world-tools';dock.setAttribute('aria-label','Exploración e inventario');
    dock.innerHTML=`<button class="inventory-toggle" aria-label="Abrir inventario (I)" title="Inventario · I">${bag}<span>Inventario</span></button><button class="atlas-toggle" aria-label="Abrir mapa del mundo" title="Mapa del mundo"><img src="${atlasUrl}" alt=""><span class="atlas-north">N</span><span class="atlas-caption">Mundo</span></button>`;
    ctx.ui.root.append(dock);
    const inventory=document.createElement('dialog');inventory.className='hud-dialog inventory-dialog';inventory.setAttribute('aria-labelledby','inventory-title');
    inventory.innerHTML='<header><div><small>PERTENENCIAS</small><h2 id="inventory-title">Inventario</h2></div><button data-close aria-label="Cerrar inventario">×</button></header><div class="inventory-content"><div class="inventory-wallet"></div><div class="inventory-cargo"></div><section class="story-items"><h3>Objetos de viaje</h3><ul></ul></section><a class="room-link" href="room.html">Entrar al cuarto de pruebas</a></div>';
    document.getElementById('app').append(inventory);ctx.ui.inventory=inventory;
    const atlas=document.createElement('dialog');atlas.className='hud-dialog atlas-dialog';atlas.setAttribute('aria-labelledby','atlas-title');
    atlas.innerHTML=`<header><div><small>CARTA DE NAVEGACIÓN</small><h2 id="atlas-title">El mundo por descubrir</h2></div><button data-close aria-label="Cerrar mapa">×</button></header><div class="atlas-scroll"><div class="atlas-art"><img class="atlas-muted" src="${atlasUrl}" alt="Mapa ilustrado de islas, puertos y regiones"><img class="atlas-revealed" src="${atlasUrl}" alt="" aria-hidden="true"><div class="atlas-locations"></div></div></div><footer aria-live="polite">Cuatro localidades disponibles · Selecciona una para conocerla. Las regiones con candado están bloqueadas.</footer>`;
    document.getElementById('app').append(atlas);
    let opener=null;
    const close=dialog=>{dialog.close();};
    const open=(dialog,button)=>{
      if(ctx.state.intro||ctx.devOpen)return;
      for(const other of [inventory,atlas])if(other.open)other.close();
      opener=button;ctx.overlayOpen=true;emit('controls:release');dialog.showModal();dialog.querySelector('[data-close]').focus();button.setAttribute('aria-expanded','true');
    };
    const inventoryButton=dock.querySelector('.inventory-toggle'),atlasButton=dock.querySelector('.atlas-toggle');
    for(const [dialog,button] of [[inventory,inventoryButton],[atlas,atlasButton]]) {
      button.setAttribute('aria-expanded','false');button.onclick=()=>open(dialog,button);
      dialog.querySelector('[data-close]').onclick=()=>close(dialog);
      dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close(dialog);}});
      dialog.addEventListener('close',()=>{button.setAttribute('aria-expanded','false');ctx.overlayOpen=inventory.open||atlas.open;if(!ctx.overlayOpen)opener?.focus();});
    }
    addEventListener('keydown',e=>{
      if(e.code!=='KeyI'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
      e.preventDefault();inventory.open?close(inventory):open(inventory,inventoryButton);
    });
    for(const event of ['intro:step','map:changed'])on(event,()=>{inventory.close();atlas.close();});
    atlasPosition=document.createElement('span');atlasPosition.className='atlas-position';atlasPosition.title='Tu posición';atlasPosition.textContent='●';atlas.querySelector('.atlas-art').append(atlasPosition);
    const list=atlas.querySelector('.atlas-locations'),foot=atlas.querySelector('footer');
    for(const place of ATLAS) {
      const b=document.createElement('button');b.className='atlas-place '+(place.open?'available':'locked');b.style.left=place.x+'%';b.style.top=place.y+'%';
      b.innerHTML=`${place.open?'<span aria-hidden="true">◆</span>':lock}<span>${place.name}</span>`;b.setAttribute('aria-label',`${place.name} · ${place.open?'disponible':'bloqueada'}`);
      b.disabled=!place.open;
      b.onclick=()=>{list.querySelectorAll('.selected').forEach(el=>el.classList.remove('selected'));b.classList.add('selected');const v=VILLAGES[place.village];foot.textContent=`${place.name} · ${v.name} — ${v.npc.role}: ${v.npc.name}. Se llega navegando; este atlas no realiza viajes instantáneos.`;};list.append(b);
    }
    const paintItems=()=>{const ul=inventory.querySelector('.story-items ul');ul.replaceChildren();for(const id of ctx.state.keyItems){const li=document.createElement('li');li.textContent=ITEMS[id]?.name||id;ul.append(li);}if(!ul.childElementCount){const li=document.createElement('li');li.textContent='Aún no llevas objetos especiales.';ul.append(li);}};
    paintItems();for(const e of ['item:gained','quest:completed','quest:accepted'])on(e,paintItems);
    const compass=document.createElement('section');compass.className='hud-compass';compass.setAttribute('aria-label','Brújula');
    compass.innerHTML='<div class="compass-strip"><div class="compass-marks"></div><i class="compass-center" aria-hidden="true"></i><span class="compass-objective" hidden>◆<small></small></span></div><div class="compass-time"></div>';
    ctx.ui.root.append(compass);ctx.ui.clock=compass.querySelector('.compass-time');heading=compass;
    marks=['N','NE','E','SE','S','SO','O','NO'].map((label,i)=>{const el=document.createElement('span');el.textContent=label;compass.querySelector('.compass-marks').append(el);return {el,degrees:i*45};});
    questMark=compass.querySelector('.compass-objective');
  },
  update(ctx) {
    const s=ctx.state,p=s.explorer?.active?s.explorer:s.boat;
    atlasPosition.hidden=true;   // el atlas ilustrado ya no tiene un mapa jugable propio
    atlasPosition.style.left=(p.x/9+50)+'%';atlasPosition.style.top=(p.z/5.2+50)+'%';
    const bearing=ctx.cam.thirdPerson && Number.isFinite(ctx.viewYaw) ? Math.atan2(Math.sin(ctx.viewYaw),-Math.cos(ctx.viewYaw))*180/Math.PI : (s.explorer?.active?Math.atan2(Math.sin(p.heading),-Math.cos(p.heading)):Math.atan2(Math.cos(p.heading),-Math.sin(p.heading)))*180/Math.PI;
    const delta=a=>((a-bearing+540)%360+360)%360-180;
    for(const mark of marks){const d=delta(mark.degrees);mark.el.style.left=(50+d/180*100)+'%';mark.el.hidden=Math.abs(d)>90;}
    const q=Object.entries(QUESTS).find(([id])=>s.quests[id]==='active')?.[1],target=q&&mapOf(s).portOf(q.target);
    questMark.hidden=!target;
    if(target){const dx=target.land[0]-p.x,dz=target.land[1]-p.z,d=delta(Math.atan2(dx,-dz)*180/Math.PI);questMark.style.left=(50+Math.max(-85,Math.min(85,d))/180*100)+'%';questMark.querySelector('small').textContent=Math.round(Math.hypot(dx,dz))+' m';questMark.title=q.name;}
    heading.hidden=!!s.intro;
  }
};
