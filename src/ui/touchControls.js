import { setHelm } from '../sim/navigation.js';
import { setWalking, exploring, jump } from '../sim/exploration.js';
import { on } from '../core/events.js';
let joystick,thumb,action,root,x=0,z=0,boost=false,pointer=null,engaged=false;
export default {
  id:'touchControls',label:'Controles táctiles',
  init(ctx) {
    if(!matchMedia('(pointer:coarse)').matches && !navigator.maxTouchPoints)return;
    root=document.createElement('section');root.className='touch-controls';root.setAttribute('aria-label','Controles táctiles');
    root.innerHTML='<div class="touch-stick" role="group" aria-label="Arrastra para moverte"><span></span></div><div class="touch-actions"><button class="touch-boost">Acelerar</button><button class="touch-jump">Saltar</button></div><span class="touch-look">Arrastra el paisaje para mirar</span>';
    ctx.ui.root.append(root);joystick=root.querySelector('.touch-stick');thumb=joystick.querySelector('span');action=root.querySelector('.touch-boost');
    const stop=()=>{x=z=0;boost=false;pointer=null;engaged=false;thumb.style.transform='translate(0,0)';setHelm(ctx.state);setWalking(ctx.state);};
    const move=e=>{const r=joystick.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/35,dz=(e.clientY-r.top-r.height/2)/35,k=Math.max(1,Math.hypot(dx,dz));x=dx/k;z=dz/k;thumb.style.transform=`translate(${x*35}px,${z*35}px)`;};
    joystick.onpointerdown=e=>{e.preventDefault();pointer=e.pointerId;engaged=true;joystick.setPointerCapture(pointer);move(e);};
    joystick.onpointermove=e=>{if(e.pointerId===pointer)move(e);};
    joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=()=>{x=z=0;pointer=null;thumb.style.transform='translate(0,0)';if(!boost)stop();};
    action.onpointerdown=e=>{e.preventDefault();action.setPointerCapture(e.pointerId);boost=true;engaged=true;};
    action.onpointerup=action.onpointercancel=action.onlostpointercapture=()=>{boost=false;if(pointer===null)stop();};
    root.querySelector('.touch-jump').onclick=()=>jump(ctx.state);
    for(const event of ['controls:release','map:changed','dock:entered','explorer:changed'])on(event,stop);
    addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  },
  update(ctx) {
    if(!root)return;
    root.hidden=!!ctx.state.intro||ctx.overlayOpen||ctx.devOpen||!!ctx.state.docked;
    const walking=exploring(ctx.state);action.textContent=walking?'Correr':'Acelerar';root.querySelector('.touch-jump').hidden=!walking;
    if(!engaged||root.hidden)return;
    if(walking){const y=ctx.cam.yaw||0,first=ctx.cam.firstPerson;setWalking(ctx.state,first?-Math.cos(y)*x-Math.sin(y)*z:x,first?Math.sin(y)*x-Math.cos(y)*z:z,boost);}
    else setHelm(ctx.state,-z,x,boost);
  }
};
