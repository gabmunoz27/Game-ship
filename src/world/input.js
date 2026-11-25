import { exploring, setWalking, jump, leaveBoat, board } from '../sim/exploration.js';
import * as THREE from 'three';
import { plotCourse, setHelm } from '../sim/navigation.js';
import { emit, on } from '../core/events.js';
// Traduce un clic en la pantalla a un punto del agua y pide el rumbo a la simulación.
const REASONS = { 'sin-agua': 'Ahí no hay agua navegable', 'sin-ruta': 'No hay paso por agua hasta ahí' };
export default {
  id: 'input', label: 'Rumbo, teclado y cámara cercana',
  init(ctx) {
    const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
    // Un clic traza el rumbo; si mantienes pulsado y arrastras, el barco sigue al dedo.
    let started = false;
    const aim = (e, quiet) => {
      const r = ctx.canvas.getBoundingClientRect();
      ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, ctx.viewCamera || ctx.camera);
      if (!ray.ray.intersectPlane(plane, hit)) return;
      const res = plotCourse(ctx.state, hit.x, hit.z, started);
      if (res.ok) started = true;
      if (!quiet && !res.ok && REASONS[res.reason]) emit('notice', { text: REASONS[res.reason] });
    };
    const keys = new Set();
    const controls = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyE']);
    const blocked = e => e.metaKey || e.ctrlKey || e.altKey || ctx.state.intro || (ctx.state.docked && e.code !== 'KeyE') || ctx.cam.free
      || ctx.devOpen || ctx.overlayOpen || ctx.transitioning || e.target?.closest?.('input,textarea,select,[contenteditable="true"],[role="dialog"]') || (e.code !== 'KeyE' && e.target?.closest?.('button'));
    const send = () => {
      const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
      const z=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
      if(exploring(ctx.state)) {
        const yaw=ctx.cam.yaw||0,first=ctx.cam.thirdPerson&&!ctx.cam.free;
        setWalking(ctx.state,first?-Math.cos(yaw)*x-Math.sin(yaw)*z:x,first?Math.sin(yaw)*x-Math.cos(yaw)*z:z,keys.has('ShiftLeft')||keys.has('ShiftRight'));return;
      }
      setHelm(ctx.state,-z,x,keys.has('Space'));
    };
    addEventListener('keydown',e=>{if(e.code==='KeyV'&&!e.repeat&&!blocked(e)){e.preventDefault();ctx.cam.thirdPerson=!ctx.cam.thirdPerson;send();}});
    const reset = () => { keys.clear(); setHelm(ctx.state); setWalking(ctx.state); held = false; pan = null; ctx.cam.panning = false; };
    addEventListener('keydown', e => {
      if (!controls.has(e.code) || blocked(e)) return;
      e.preventDefault();
      if(e.code === 'KeyE') { if(!e.repeat) { exploring(ctx.state)?board(ctx.state):leaveBoat(ctx.state); e.target?.blur?.(); } return; }
      if(e.code === 'Space' && exploring(ctx.state)) { if(!e.repeat) jump(ctx.state); return; }
      keys.add(e.code); send();
    });
    addEventListener('keyup', e => { if (keys.delete(e.code)) { e.preventDefault(); send(); } });
    addEventListener('blur', reset);
    document.addEventListener('focusin', e => { if (e.target.closest?.('input,textarea,select,button,[contenteditable="true"]')) reset(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
    for (const event of ['dock:entered','map:changed','dev:moved','intro:step','controls:release']) on(event, reset);
    let held = false, last = 0, pan = null;
    ctx.canvas.addEventListener('contextmenu', e=>e.preventDefault());
    ctx.canvas.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
    ctx.canvas.addEventListener('pointerdown', e => {
      if ((!e.isPrimary && e.pointerType !== 'touch') || ctx.state.intro || ctx.devOpen || ctx.overlayOpen) return;
      if (e.button === 1 || (e.button === 2 && ctx.cam.thirdPerson) || (e.pointerType === 'touch' && ctx.cam.thirdPerson)) {
        e.preventDefault(); held = false; pan = [e.clientX, e.clientY]; ctx.cam.panning = true;
        ctx.canvas.setPointerCapture(e.pointerId); return;
      }
      if (e.button !== 0 || ctx.cam.free || exploring(ctx.state)) return;
      keys.clear(); setHelm(ctx.state); started = false; held = true; aim(e, false);
      ctx.canvas.setPointerCapture(e.pointerId);
    });
    ctx.canvas.addEventListener('pointermove', e => {
      if (pan) {
        if(ctx.cam.thirdPerson&&!ctx.cam.free) {
          const dx=e.clientX-pan[0],dy=e.clientY-pan[1];
          if(exploring(ctx.state))ctx.cam.yaw-=dx*.004;else ctx.cam.yawOffset-=dx*.004;
          ctx.cam.pitch=Math.max(-.04,Math.min(.65,ctx.cam.pitch+dy*.004));pan=[e.clientX,e.clientY];if(e.pointerType!=='touch')send();return;
        }
        const r = ctx.canvas.getBoundingClientRect();
        const span = (ctx.camera.top - ctx.camera.bottom) / ctx.camera.zoom;
        ctx.cam.pan.x -= (e.clientX - pan[0]) * span / r.height;
        ctx.cam.pan.z -= (e.clientY - pan[1]) * span / r.height / .819;
        ctx.cam.pan.clampLength(0, ctx.cam.panLimit);
        pan = [e.clientX, e.clientY];
      } else if (held && e.isPrimary && e.timeStamp - last > 90) { last = e.timeStamp; aim(e, true); }
    });
    const release = () => { held = false; pan = null; ctx.cam.panning = false; };
    addEventListener('pointerup', release); addEventListener('pointercancel', release);
    ctx.canvas.addEventListener('lostpointercapture', release);
  }
};
