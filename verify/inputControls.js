import assert from 'node:assert/strict';
import * as THREE from 'three';
import { followPose } from '../src/world/followCamera.js';
import input from '../src/world/input.js';
import { createState } from '../src/core/state.js';
import { clear, emit } from '../src/core/events.js';

function fixture(test) {
  const oldAdd=globalThis.addEventListener, oldDoc=globalThis.document;
  const windowEvents={},canvasEvents={},documentEvents={};
  const add=store=>(name,fn)=>{(store[name]??=[]).push(fn);};
  globalThis.addEventListener=add(windowEvents);
  globalThis.document={hidden:false,addEventListener:add(documentEvents)};
  const ctx={state:createState('lochMorag'),cam:{pan:new THREE.Vector3(),panLimit:18,free:false},
    camera:new THREE.OrthographicCamera(-50,50,36,-36,1,600),
    canvas:{addEventListener:add(canvasEvents),getBoundingClientRect:()=>({left:0,top:0,width:1000,height:720}),setPointerCapture(){}}};
  const fire=(store,type,extra={})=>{
    const e={code:'',isPrimary:true,button:0,pointerId:1,clientX:500,clientY:360,timeStamp:100,
      target:{closest:()=>null},preventDefault(){this.prevented=true;},...extra};
    for(const fn of store[type]||[])fn(e);return e;
  };
  clear();
  try{input.init(ctx);test(ctx,(type,e)=>fire(windowEvents,type,e),(type,e)=>fire(canvasEvents,type,e),(type,e)=>fire(documentEvents,type,e));}
  finally{clear();if(oldAdd===undefined)delete globalThis.addEventListener;else globalThis.addEventListener=oldAdd;if(oldDoc===undefined)delete globalThis.document;else globalThis.document=oldDoc;}
}
export const inputChecks=[
 ['tercera persona encuadra el barco y baja al nivel del personaje',()=>{
   const cam={boatDistance:18,walkDistance:3.6,pitch:0}, actor={x:10,y:0,z:20};
   const boat=followPose(actor,false,cam,0,1.6),foot=followPose(actor,true,cam,0,1.6);
   assert(boat.position[1]>7);assert(boat.position[2]<5);
   assert(foot.position[1]>1.3&&foot.position[1]<1.6);assert(foot.position[2]>16);
   const portrait=followPose(actor,false,cam,0,.5);assert(portrait.position[2]<boat.position[2]);
   const swim=followPose({...actor,swimming:true},true,cam,0,1);assert(swim.position[1]>.7&&swim.position[1]<1);
 }],
 ['caminar en tercera persona sigue la dirección de la mirada',()=>fixture((ctx,w)=>{
   w('keydown',{code:'KeyE'});ctx.cam.thirdPerson=true;ctx.cam.yaw=-Math.PI/2;
   w('keydown',{code:'KeyW'});assert(ctx.state.explorer.input.x<-.99);assert(Math.abs(ctx.state.explorer.input.z)<.001);
   ctx.overlayOpen=true;w('blur');w('keydown',{code:'KeyW'});assert.equal(ctx.state.explorer.input.x,0);
 })],
 ['exploración separa los controles del timón y libera las teclas',()=>fixture((ctx,w)=>{
   w('keydown',{code:'KeyE'});assert(ctx.state.explorer.active);assert(ctx.state.explorer.swimming);
   w('keydown',{code:'KeyW'});w('keydown',{code:'ShiftLeft'});
   assert.equal(ctx.state.explorer.input.z,-1);assert(ctx.state.explorer.input.run);assert.equal(ctx.state.boat.helm,null);
   w('blur');assert.equal(ctx.state.explorer.input.z,0);
   w('keydown',{code:'KeyE'});assert(!ctx.state.explorer.active);
 })],
 ['el botón central arrastra con límite y nunca traza un rumbo',()=>fixture((ctx,w,c)=>{
  c('pointerdown',{button:1});c('pointermove',{clientX:5000,clientY:5000});
  assert(Math.abs(ctx.cam.pan.length()-18)<1e-6);assert.equal(ctx.state.boat.course,null);
  w('pointerup');assert.equal(ctx.cam.panning,false);
 })],
 ['teclas combinadas se liberan al soltar y al perder foco',()=>fixture((ctx,w)=>{
  w('keydown',{code:'KeyW'});w('keydown',{code:'Space'});assert(ctx.state.boat.helm.boost);
  w('keyup',{code:'Space'});assert.equal(ctx.state.boat.helm.boost,false);
  w('blur');assert.equal(ctx.state.boat.helm,null);
 })],
 ['formularios, paneles y espacio sobre botones no conducen el barco',()=>fixture((ctx,w)=>{
  const e=w('keydown',{code:'Space',target:{closest:()=>({})}});assert(!e.prevented);assert.equal(ctx.state.boat.helm,null);
  ctx.devOpen=true;w('keydown',{code:'KeyW'});assert.equal(ctx.state.boat.helm,null);
  ctx.devOpen=false;w('keydown',{code:'KeyW'});emit('controls:release');assert.equal(ctx.state.boat.helm,null);
 })]
];
