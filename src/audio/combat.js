import { on } from '../core/events.js';
import { levels } from './levels.js';
// Sonidos breves del prototipo, sin descargar archivos adicionales.
export default {
  id:'combatAudio',label:'Sonidos de combate',
  init() {
    let ac;
    const unlock=()=>{
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      ac??=new AC();ac.resume().catch(()=>{});
    };
    addEventListener('pointerdown',unlock,{capture:true});addEventListener('keydown',unlock,{capture:true});
    const play=(kind)=>{
      if(!ac||ac.state!=='running')return;
      try{if(localStorage.getItem('lm-music-muted')==='1')return;}catch{}
      const duration=kind==='shot'?.18:.1,buffer=ac.createBuffer(1,ac.sampleRate*duration,ac.sampleRate),samples=buffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.pow(1-i/samples.length,2);
      const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();source.buffer=buffer;
      filter.type='lowpass';filter.frequency.value=kind==='shot'?2200:kind==='hit'?650:3500;
      gain.gain.value=(kind==='shot'?.25:.12)*levels.efectos;
      source.connect(filter).connect(gain).connect(ac.destination);source.start();source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    };
    on('combat:shot',()=>play('shot'));on('combat:hit',()=>play('hit'));on('combat:hurt',()=>play('hit'));
    on('combat:attack',({weapon})=>{if(weapon!=='pistol')play('swing');});
  }
};
