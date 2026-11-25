import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createCharacter } from '../src/world/characterModel.js';

// Usa el esqueleto y las animaciones reales, sin cargar texturas ni necesitar WebGL.
const original=readFileSync(new URL('../public/models/ewan.glb',import.meta.url));
const length=original.readUInt32LE(12),json=JSON.parse(original.subarray(20,20+length).toString());
for(const mesh of json.meshes)for(const primitive of mesh.primitives)delete primitive.material;
json.materials=[];json.textures=[];json.images=[];
const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
const header=Buffer.from(original.subarray(0,20)),tail=original.subarray(20+length);
header.writeUInt32LE(20+padded.length+tail.length,8);header.writeUInt32LE(padded.length,12);
const bytes=Buffer.concat([header,padded,tail]);
const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const bone=(model,name)=>model.root.getObjectByName('mixamorig:'+name)||model.root.getObjectByName('mixamorig'+name);
const finite=model=>model.root.traverse(o=>{assert(o.position.toArray().every(Number.isFinite));assert(o.quaternion.toArray().every(Number.isFinite));});
export const animationChecks=[
  ['salto tiene flexión distinta al subir y bajar con el esqueleto real',()=>{
    const m=createCharacter(gltf);m.update(.1,0,{airborne:true,vy:5,scratch:false});const up=bone(m,'LeftUpLeg').quaternion.clone();
    m.update(.1,0,{airborne:true,vy:-5,scratch:false});assert(up.angleTo(bone(m,'LeftUpLeg').quaternion)>.1);finite(m);
  }],
  ['nado alterna brazos y piernas y permite volver a estar de pie',()=>{
    const m=createCharacter(gltf);m.update(.1,2,{swimming:true,scratch:false});const arm=bone(m,'RightArm').quaternion.clone();
    m.update(.6,2,{swimming:true,scratch:false});assert(arm.angleTo(bone(m,'RightArm').quaternion)>.1);
    for(let i=0;i<60;i++)m.update(1/60,0,{scratch:false});finite(m);
  }],
  ['ataques y esquive producen poses válidas sin acumular giros',()=>{
    const m=createCharacter(gltf);assert(m.rightHand);
    for(const action of ['fists','sword','pistol','dodge','reload'])for(let i=0;i<30;i++){m.update(1/60,0,{action,progress:i/30,scratch:false});finite(m);}
    m.update(.1,0,{scratch:false});finite(m);
  }]
];
