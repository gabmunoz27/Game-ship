import { swordFrame, slideBlend, carryFrame } from './combatMotion.js';
import { solveArm } from './twoBoneIK.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

// Personajes Meshy con esqueleto Mixamo, pies en 0 y mirando a +Z (Ewan y Mairead).
// Cada archivo se descarga una sola vez; cada uso recibe su propio esqueleto y sus animaciones.
// Si el archivo falta o no carga, quien lo usa se queda con la figura de bloques de ewan.js.
//
// Del archivo usa la animación 'Walking'. Las poses de estar parado, hablar con las manos y rascarse la cabeza
// se arman aquí apuntando los huesos (brazo hacia abajo, mano hacia la cabeza…), así que no dependen de cómo
// estén orientados los ejes del esqueleto. Se mezclan con pesos para que no haya saltos.

const RUN_SPEED = 6;      // metros por segundo que avanza la animación 'Running' a velocidad normal
const WALK_SPEED = 1.35;   // metros por segundo que avanza la animación 'Walking' a velocidad normal
const loading = new Map();

export function loadCharacter(file) {
  if (!loading.has(file)) loading.set(file, new GLTFLoader().loadAsync(import.meta.env.BASE_URL + file)
    .then(gltf => { prepare(gltf); return gltf; })
    .catch(err => { console.warn(`No se pudo cargar ${file}; sigue la figura de bloques.`, err); return null; }));
  return loading.get(file);
}

function prepare(gltf) {
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;                 // la malla con huesos se mueve fuera de su caja original
    if ('metalness' in o.material) o.material.metalness = 0;   // tela y piel mate, como el resto del juego
  });
  // Quita el avance de la cadera: el juego decide dónde está cada personaje.
  for (const clip of gltf.animations) for (const track of clip.tracks) {
    if (!/Hips\.position$/.test(track.name)) continue;
    const v = track.values;
    for (let i = 0; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; }
  }
}

const findClip = (gltf, ...names) => gltf.animations.find(a => names.some(n => a.name.toLowerCase().includes(n)));
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();

/** Gira un hueso para que el tramo hasta su hijo apunte en `dir` (en el espacio del modelo, que al armar las poses es el del mundo). */
function aim(bone, child, dir) {
  bone.updateWorldMatrix(true, true);
  const from = child.getWorldPosition(tmpB).sub(bone.getWorldPosition(tmpA)).normalize();
  qa.setFromUnitVectors(from, dir);                       // giro necesario, en el mundo
  bone.getWorldQuaternion(qb);
  bone.parent.getWorldQuaternion(qc).invert();
  bone.quaternion.copy(qc.multiply(qa.multiply(qb)));     // local = padre⁻¹ · giro · actual
  bone.updateWorldMatrix(false, true);
}

/** Personaje con esqueleto y mezclador propios, listo para colocarlo en el mundo. */
export function createCharacter(gltf) {
  // root es lo que se mueve por el mundo; body es el modelo, que se sube o baja para que el pie más bajo pise el suelo.
  const root = new THREE.Group(), body = cloneSkinned(gltf.scene);
  root.add(body);
  const bone = name => body.getObjectByName('mixamorig' + name) || body.getObjectByName('mixamorig:' + name);
  const B = {};
  for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'LeftArm', 'LeftForeArm', 'LeftHand',
    'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg', 'LeftFoot', 'RightFoot']) B[n] = bone(n);
  let skeleton = null;
  body.traverse(o => { if (o.isSkinnedMesh && !skeleton) skeleton = o.skeleton; });
  const ok = skeleton && ['Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'].every(n => B[n]);

  // ---- Poses desde el reposo en T. El personaje mira a +Z; su izquierda es +X. ----
  const posed = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg', 'LeftFoot', 'RightFoot'].filter(n => B[n]);
  const at = (o, dx, dy, dz) => o.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(dx, dy, dz));
  const toward = (from, point) => point.sub(from.getWorldPosition(new THREE.Vector3())).normalize();
  function pose(name, shape) {
    skeleton.pose(); body.updateWorldMatrix(true, true);
    // Base de todas: brazos relajados a los costados, codos apenas doblados. Las piernas quedan rectas, como en reposo.
    aim(B.LeftArm, B.LeftForeArm, V(.17, -1, .04));   aim(B.LeftForeArm, B.LeftHand, V(.07, -1, .2));
    aim(B.RightArm, B.RightForeArm, V(-.17, -1, .04)); aim(B.RightForeArm, B.RightHand, V(-.07, -1, .2));
    shape?.();
    const tracks = posed.map(n => { const q = B[n].quaternion.toArray(); return new THREE.QuaternionKeyframeTrack(B[n].name + '.quaternion', [0, 1], [...q, ...q]); });
    return new THREE.AnimationClip(name, 1, tracks);
  }
  const tiltHead = () => { if (B.HeadTop_End) aim(B.Head, B.HeadTop_End, V(-.14, 1, .06)); };   // ladea la cabeza hacia la mano
  const legs=(bend,spread=0)=>{
    for(const [side,sign] of [['Left',1],['Right',-1]]) {
      if(B[side+'UpLeg']&&B[side+'Leg']&&B[side+'Foot']) {
        aim(B[side+'UpLeg'],B[side+'Leg'],V(sign*spread,-1,bend));
        aim(B[side+'Leg'],B[side+'Foot'],V(sign*spread*.5,-1,-bend));
      }
    }
  };
  const guard=()=>{
    aim(B.LeftArm,B.LeftForeArm,V(.3,-.7,.6));aim(B.LeftForeArm,B.LeftHand,V(-.1,.8,.7));
    aim(B.RightArm,B.RightForeArm,V(-.3,-.7,.6));aim(B.RightForeArm,B.RightHand,V(.1,.8,.7));
  };
  const clips = !ok ? null : {
    saltoSube:pose('saltoSube',()=>{legs(.8,.12);aim(B.LeftArm,B.LeftForeArm,V(.5,.3,.5));aim(B.RightArm,B.RightForeArm,V(-.5,.3,.5));}),
    saltoBaja:pose('saltoBaja',()=>{legs(.25,.12);aim(B.LeftArm,B.LeftForeArm,V(.4,-1,.25));aim(B.RightArm,B.RightForeArm,V(-.4,-1,.25));}),
    guardia:pose('guardia',guard),
    puno:pose('puno',()=>{guard();aim(B.RightArm,B.RightForeArm,V(-.1,.05,1));aim(B.RightForeArm,B.RightHand,V(0,.02,1));}),
    espadaA:pose('espadaA',()=>{guard();aim(B.RightArm,B.RightForeArm,V(-.4,.8,.2));aim(B.RightForeArm,B.RightHand,V(.2,.8,-.2));}),
    espadaB:pose('espadaB',()=>{guard();aim(B.RightArm,B.RightForeArm,V(-.1,-.3,1));aim(B.RightForeArm,B.RightHand,V(.2,-.5,1));}),
    disparo:pose('disparo',()=>{aim(B.RightArm,B.RightForeArm,V(-.2,0,1));aim(B.RightForeArm,B.RightHand,V(.1,0,1));aim(B.LeftArm,B.LeftForeArm,V(.3,-.3,.8));aim(B.LeftForeArm,B.LeftHand,V(-.5,.3,1));}),
    slideEntrada:pose('slideEntrada',()=>{guard();legs(.75,.18);if(B.Spine)B.Spine.rotation.x+=.15;}),
    slideIzq:pose('slideIzq',()=>{
      guard();
      if(B.LeftUpLeg&&B.RightUpLeg){
        aim(B.LeftUpLeg,B.LeftLeg,V(.5,-.4,.85));aim(B.LeftLeg,B.LeftFoot,V(.4,-.3,.95));
        aim(B.RightUpLeg,B.RightLeg,V(-.3,-.3,-.8));aim(B.RightLeg,B.RightFoot,V(.2,-.5,.9));
      }
      if(B.Spine){B.Spine.rotation.x+=.3;B.Spine.rotation.z-=.15;}
    }),
    slideDer:pose('slideDer',()=>{
      guard();
      if(B.LeftUpLeg&&B.RightUpLeg){
        aim(B.RightUpLeg,B.RightLeg,V(-.5,-.4,.85));aim(B.RightLeg,B.RightFoot,V(-.4,-.3,.95));
        aim(B.LeftUpLeg,B.LeftLeg,V(.3,-.3,-.8));aim(B.LeftLeg,B.LeftFoot,V(-.2,-.5,.9));
      }
      if(B.Spine){B.Spine.rotation.x+=.3;B.Spine.rotation.z+=.15;}
    }),
    quieto: pose('quieto'),
    // Trepar (la pared está adelante, en +Z): colgado de las manos, impulsándose con una rodilla arriba y agachado ya sobre el borde.
    colgar: pose('colgar', () => {
      aim(B.LeftArm,B.LeftForeArm,V(.16,1,.22)); aim(B.LeftForeArm,B.LeftHand,V(.08,1,.28));
      aim(B.RightArm,B.RightForeArm,V(-.16,1,.22)); aim(B.RightForeArm,B.RightHand,V(-.08,1,.28));
      legs(.18,.06);
    }),
    treparSube: pose('treparSube', () => {
      aim(B.LeftArm,B.LeftForeArm,V(.42,-.35,.75)); aim(B.LeftForeArm,B.LeftHand,V(-.1,.15,1));
      aim(B.RightArm,B.RightForeArm,V(-.42,-.35,.75)); aim(B.RightForeArm,B.RightHand,V(.1,.15,1));
      if(B.RightUpLeg){aim(B.RightUpLeg,B.RightLeg,V(-.12,.05,1));aim(B.RightLeg,B.RightFoot,V(0,-1,.1));}
      if(B.LeftUpLeg){aim(B.LeftUpLeg,B.LeftLeg,V(.1,-1,-.12));aim(B.LeftLeg,B.LeftFoot,V(.05,-1,-.2));}
      if(B.HeadTop_End)aim(B.Head,B.HeadTop_End,V(0,1,.35));
    }),
    treparArriba: pose('treparArriba', () => {
      legs(.95,.14);
      aim(B.LeftArm,B.LeftForeArm,V(.28,-.9,.35)); aim(B.LeftForeArm,B.LeftHand,V(.12,-1,.2));
      aim(B.RightArm,B.RightForeArm,V(-.28,-.9,.35)); aim(B.RightForeArm,B.RightHand,V(-.12,-1,.2));
    }),
    nadarA: pose('nadarA', () => {
      legs(.5,.3);
      aim(B.LeftArm,B.LeftForeArm,V(.5,.6,.8)); aim(B.RightArm,B.RightForeArm,V(-.5,.6,.8));
      aim(B.LeftForeArm,B.LeftHand,V(.2,.5,1)); aim(B.RightForeArm,B.RightHand,V(-.2,.5,1));
    }),
    nadarB: pose('nadarB', () => {
      legs(0,.05);
      aim(B.LeftArm,B.LeftForeArm,V(1,-.2,.2)); aim(B.RightArm,B.RightForeArm,V(-1,-.2,.2));
      aim(B.LeftForeArm,B.LeftHand,V(.3,-1,.1)); aim(B.RightForeArm,B.RightHand,V(-.3,-1,.1));
    }),
    // Hablar: dos gestos que se alternan (una mano que explica; las dos manos abiertas hacia adelante).
    gestoA: pose('gestoA', () => {
      aim(B.RightArm, B.RightForeArm, V(-.22, -.95, .2)); aim(B.RightForeArm, B.RightHand, V(-.35, .45, .82));   // codo doblado, mano frente al pecho
    }),
    gestoB: pose('gestoB', () => {
      // las dos manos se abren hacia los costados, como diciendo "qué le vamos a hacer"
      aim(B.RightArm, B.RightForeArm, V(-.3, -.92, .18)); aim(B.RightForeArm, B.RightHand, V(-.58, .42, .55));
      aim(B.LeftArm, B.LeftForeArm, V(.3, -.92, .18));    aim(B.LeftForeArm, B.LeftHand, V(.58, .42, .55));
    }),
    // Rascarse la cabeza: codo afuera a la altura del hombro y la mano sobre el costado de la cabeza.
    // Dos puntos un poco distintos que se alternan rápido: la mano va y viene.
    rascarA: pose('rascarA', () => {
      tiltHead();
      aim(B.RightArm, B.RightForeArm, V(-.62, .5, .35));
      aim(B.RightForeArm, B.RightHand, toward(B.RightForeArm, at(B.Head, -.07, .13, .02)));
    }),
    rascarB: pose('rascarB', () => {
      tiltHead();
      aim(B.RightArm, B.RightForeArm, V(-.6, .54, .3));
      aim(B.RightForeArm, B.RightHand, toward(B.RightForeArm, at(B.Head, -.04, .16, -.02)));
    })
  };
  if (skeleton) { skeleton.pose(); body.updateWorldMatrix(true, true); }

  const mixer = new THREE.AnimationMixer(body);
  const walk = mixer.clipAction(findClip(gltf, 'walk')); walk.play(); walk.setEffectiveWeight(0);
  const runClip = findClip(gltf, 'running', 'run'), run = runClip ? mixer.clipAction(runClip) : null;
  if (run) { run.play(); run.setEffectiveWeight(0); }
  const act = {};
  if (clips) for (const [k, clip] of Object.entries(clips)) { act[k] = mixer.clipAction(clip); act[k].play(); act[k].setEffectiveWeight(0); }

  root.updateMatrixWorld(true);
  const ankle = B.LeftFoot ? root.worldToLocal(B.LeftFoot.getWorldPosition(new THREE.Vector3())).y : 0;
  const ground = () => {
    if (!B.LeftFoot || !B.RightFoot) return;
    root.updateMatrixWorld(true);
    const low = Math.min(root.worldToLocal(B.LeftFoot.getWorldPosition(tmpA)).y, root.worldToLocal(B.RightFoot.getWorldPosition(tmpB)).y);
    body.position.y -= low - ankle;
  };

  // Giros que se suman encima (respirar, asentir al hablar, mirar al girar el barco).
  // Ojo: el mezclador de Three.js no vuelve a escribir un hueso si la pose no cambió (por ejemplo, quieto),
  // así que lo sumado en un cuadro se resta antes del siguiente; si no, se acumula y Ewan se va inclinando.
  const added = { s1: 0, s2: 0, hx: 0, hy: 0 };
  const shift = sign => {
    if (B.Spine1) B.Spine1.rotation.x += sign * added.s1;
    if (B.Spine2) B.Spine2.rotation.x += sign * added.s2;
    if (B.Head) { B.Head.rotation.x += sign * added.hx; B.Head.rotation.y += sign * added.hy; }
  };

  let runW = 0, moving = 0, talk = 0, scratch = 0, gB = 0, clock = 0, talkClock = 0, swap = 0, swapTarget = 0;
  let nextScratch = 5 + Math.random() * 5, scratchLeft = 0;
  const approach = (x, target, rate, dt) => x + (target - x) * Math.min(1, dt * rate);

  const weaponGrip=new THREE.Group();root.add(weaponGrip);
  const ikSaved=new Map();
  const remember=bone=>{if(bone&&!ikSaved.has(bone))ikSaved.set(bone,bone.quaternion.clone());};
  // Gira un hueso alrededor de un eje del personaje (no del hueso): así no importa cómo esté orientado cada hueso.
  const rootQ=new THREE.Quaternion(),turnQ=new THREE.Quaternion(),boneQ=new THREE.Quaternion(),parentQ=new THREE.Quaternion();
  const UP=new THREE.Vector3(0,1,0),SIDE=new THREE.Vector3(1,0,0);
  function turn(b,axis,angle){
    if(!b||Math.abs(angle)<1e-4)return;
    remember(b);
    turnQ.setFromAxisAngle(axis.clone().applyQuaternion(rootQ),angle);
    b.getWorldQuaternion(boneQ);b.parent.getWorldQuaternion(parentQ).invert();
    b.quaternion.copy(parentQ.multiply(turnQ.multiply(boneQ)));
    b.updateWorldMatrix(false,true);
  }
  // Apunta un hueso en una dirección del personaje, mezclado con lo que ya tenía (w de 0 a 1).
  function aimBlend(b,child,dirRoot,w){
    if(!b||!child||w<1e-3)return;
    remember(b);
    const before=b.quaternion.clone();
    aim(b,child,dirRoot.clone().normalize().applyQuaternion(rootQ));
    b.quaternion.slerpQuaternions(before,b.quaternion.clone(),w);
    b.updateWorldMatrix(false,true);
  }
  // Todo el cuerpo acompaña a la espada: cadera y pecho se enroscan y se desenroscan, se inclina, dobla las rodillas
  // y da un paso. Parado con la espada queda en guardia con las rodillas flojas; caminando, solo el torso acompaña.
  // Qué hace la espada (y el cuerpo con ella) en este cuadro: atacar, esquivar o llevarla según se mueva.
  function frameFor(opts){
    if(opts.action==='sword')return swordFrame(opts.progress,false,opts.move);
    if(opts.action==='dodge')return swordFrame(null,slideBlend(opts.slideProgress||0).low);
    // Aturdido (guardia rota): baja la espada a un costado, se echa atrás y dobla las rodillas.
    if(opts.stunned){const f=carryFrame(1,0);Object.assign(f,{lean:-.24,crouch:.3,hip:.18,chest:.12});return f;}
    const ground=opts.airborne?0:moving;
    return carryFrame(ground*(1-runW),ground*runW,opts.blocking||0);
  }
  function swordBody(opts){
    body.position.z=0;
    if(!ok||opts.swimming||opts.action==='dodge')return;
    const attacking=opts.action==='sword',air=!!opts.airborne,f=frameFor(opts);
    if(air&&!attacking)return;                                  // saltando sin atacar: manda la pose del salto
    // En el aire las piernas las pone el salto; caminando o corriendo, la animación de paso: solo cadera y torso.
    const legsW=air?0:attacking||opts.stunned?1:1-moving,torsoW=1;
    root.updateWorldMatrix(true,true);root.getWorldQuaternion(rootQ);
    turn(B.Hips,UP,f.hip*torsoW);
    for(const [n,k] of [['Spine',.2],['Spine1',.4],['Spine2',.4]]){turn(B[n],UP,f.chest*k*torsoW);turn(B[n],SIDE,f.lean*k*torsoW);}
    // La cabeza compensa: sigue mirando al frente, hacia el blanco.
    turn(B.Neck,UP,-(f.hip+f.chest)*.35*torsoW);turn(B.Head,UP,-(f.hip+f.chest)*.35*torsoW);turn(B.Head,SIDE,-f.lean*.6*torsoW);
    // Piernas: rodillas dobladas (muslo adelante, canilla atrás); el pie izquierdo avanza y el derecho retrocede.
    for(const [side,sign,lead] of [['Left',1,1],['Right',-1,-.65]]){
      const k=f.crouch*.65,step=f.step*lead;
      aimBlend(B[side+'UpLeg'],B[side+'Leg'],new THREE.Vector3(sign*.13,-1,k+step),legsW);
      aimBlend(B[side+'Leg'],B[side+'Foot'],new THREE.Vector3(sign*.05,-1,-k+step*.7),legsW);
    }
    body.position.z=f.lunge*legsW;
    // Corriendo con la espada, el brazo libre va adelante y doblado, como en una carrera de esgrima.
    const runArm=attacking?0:moving*runW;
    aimBlend(B.LeftArm,B.LeftForeArm,new THREE.Vector3(.14,-.3,.95),runArm);
    aimBlend(B.LeftForeArm,B.LeftHand,new THREE.Vector3(-.28,.55,.78),runArm);
  }

  function gripSword(opts) {
    if(!B.Hips||!ok)return;
    root.updateWorldMatrix(true,true);
    const hips=root.worldToLocal(B.Hips.getWorldPosition(new THREE.Vector3()));
    const f=frameFor(opts);
    // Atacando, esquivando, bloqueando o en guardia: dos manos. Caminando o corriendo: solo la derecha.
    const twoHands=!opts.stunned&&(!!opts.action||(opts.blocking||0)>.3||opts.airborne||moving<.5);
    // El arco del arma gira con el torso, así el corte barre más ancho que si solo se movieran los brazos.
    const sweep=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),(f.hip+f.chest)*.6);
    const blade=new THREE.Vector3(...f.blade).normalize().applyQuaternion(sweep);
    weaponGrip.position.set(f.grip[0],hips.y+f.grip[1],f.grip[2]).applyQuaternion(sweep);
    weaponGrip.position.z+=body.position.z;
    weaponGrip.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),blade);
    root.updateWorldMatrix(true,true);
    for(const [side,offset,sign] of twoHands?[['Right',0,-1],['Left',-.18,1]]:[['Right',0,-1]]) {
      const upper=B[side+'Arm'],lower=B[side+'ForeArm'],hand=B[side+'Hand'];
      for(const b of [upper,lower,hand])remember(b);
      const target=weaponGrip.position.clone().addScaledVector(blade,offset);
      const pole=new THREE.Vector3(sign*.65,hips.y+.1,.05);
      solveArm(upper,lower,hand,root.localToWorld(target),root.localToWorld(pole));
      // La palma acompaña el eje de la empuñadura; los dedos cierran el agarre.
      const middle=bone(side+'HandMiddle1');
      if(middle){
        const direction=new THREE.Vector3(0,0,1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
        aim(hand,middle,direction);
      }
      for(const finger of ['Index','Middle','Ring','Pinky'])for(let joint=1;joint<=3;joint++) {
        const b=bone(side+'Hand'+finger+joint);if(b){remember(b);b.rotation.z+=(side==='Right'?1:-1)*(joint===1?.65:1);}
      }
    }
  }

  return {
    root, head: B.Head, rightHand: B.RightHand, leftHand: B.LeftHand, weaponGrip,
    /**
     * speed: metros por segundo (0 = quieto).
     * opts.talking: está hablando (mueve las manos y asiente). opts.scratch: false para que no se rasque la cabeza.
     * opts.look: { x, y } giro extra de la cabeza en radianes (el barco lo usa para asentir y mirar al girar).
     */
    update(dt, speed = 0, opts = {}) {
      for(const [bone,q] of ikSaved)bone.quaternion.copy(q);ikSaved.clear();
      shift(-1);
      clock += dt;
      moving = approach(moving, speed > .08 ? 1 : 0, 7, dt); if (moving < .002) moving = 0;
      const still = 1 - moving;

      // Hablar: los gestos entran y salen suaves; cada tanto cambia de un gesto al otro.
      talk = approach(talk, opts.talking && still > .5 ? 1 : 0, 4, dt);
      if (opts.talking) { talkClock += dt; if ((swap -= dt) <= 0) { swapTarget = Math.random() < .5 ? 0 : 1; swap = .7 + Math.random() * .9; } }
      gB = approach(gB, swapTarget, 3, dt);

      // Rascarse la cabeza: solo parado y callado; dura unos 2,4 s y vuelve a pasar cada 7 a 14 s.
      const canScratch = opts.scratch !== false && !opts.talking && still > .95;
      if (scratchLeft > 0) scratchLeft -= dt;
      else if (canScratch && (nextScratch -= dt) <= 0) { scratchLeft = 2.4; nextScratch = 7 + Math.random() * 7; }
      scratch = approach(scratch, scratchLeft > 0 && canScratch ? 1 : 0, 5, dt);

      // Caminar y correr se mezclan según la velocidad (correr con Shift va a 6 m/s).
      runW = approach(runW, run && speed > 4.3 ? 1 : 0, 6, dt);
      const legs = opts.swimming || opts.airborne || opts.action ? 0 : moving;
      walk.setEffectiveWeight(legs * (1 - runW));
      walk.timeScale = Math.max(0, speed / WALK_SPEED);
      if (run) { run.setEffectiveWeight(legs * runW); run.timeScale = Math.max(0, speed / RUN_SPEED); }
      if (clips) {
        const t = talk * (1 - scratch), s = scratch, scrub = .5 + .5 * Math.sin(clock * 15);
        act.gestoA.setEffectiveWeight(still * t * (1 - gB));
        act.gestoB.setEffectiveWeight(still * t * gB);
        act.rascarA.setEffectiveWeight(still * s * scrub);
        act.rascarB.setEffectiveWeight(still * s * (1 - scrub));
        act.quieto.setEffectiveWeight(still * (1 - t - s));
      }
      if (clips) {
        const swim = opts.swimming ? 1 : 0;
        if (swim) for (const key of ['quieto','gestoA','gestoB','rascarA','rascarB']) act[key].setEffectiveWeight(0);
        const stroke = .5 + .5 * Math.sin(clock * (speed > .1 ? 4.5 : 2));
        act.nadarA.setEffectiveWeight(swim * stroke); act.nadarB.setEffectiveWeight(swim * (1-stroke));
      }
      if(clips) {
        for(const key of ['saltoSube','saltoBaja','guardia','puno','espadaA','espadaB','disparo','slideEntrada','slideIzq','slideDer','colgar','treparSube','treparArriba'])act[key].setEffectiveWeight(0);
        const special=!opts.swimming&&(opts.airborne||opts.action||opts.climb);
        if(special) {
          for(const key of Object.keys(act))act[key].setEffectiveWeight(0);
          if(opts.climb){
            // Colgado; después pasa de colgar a impulsarse, de impulsarse a agacharse arriba y de ahí a pararse.
            const u=opts.climb.up,mixIn=(a,b,k)=>{act[a].setEffectiveWeight(1-k);act[b].setEffectiveWeight(k);};
            const e=k=>THREE.MathUtils.smoothstep(k,0,1);
            if(u<=0)act.colgar.setEffectiveWeight(1);
            else if(u<.45)mixIn('colgar','treparSube',e(u/.45));
            else if(u<.8)mixIn('treparSube','treparArriba',e((u-.45)/.35));
            else mixIn('treparArriba','quieto',e((u-.8)/.2));
          }
          else if(opts.airborne){
            // Cortando en el aire recoge las piernas (pose de subida) aunque ya esté cayendo.
            const up=opts.action==='sword'?1:THREE.MathUtils.smoothstep(opts.vy||0,-1,2);
            // Puñetazo en el aire: el golpe se mezcla con la pose del salto. (La espada la mueven swordBody y gripSword.)
            const punch=opts.action==='fists'?Math.sin(Math.min(1,opts.progress||0)*Math.PI):0;
            act.saltoSube.setEffectiveWeight(up*(1-punch));act.saltoBaja.setEffectiveWeight((1-up)*(1-punch));act.puno.setEffectiveWeight(punch);
          }
          else if(opts.action==='dodge') {
            const blend=slideBlend(opts.slideProgress||0);
            act.slideEntrada.setEffectiveWeight(blend.enter);act.guardia.setEffectiveWeight(blend.guard);
            act[opts.slideSide<0?'slideDer':'slideIzq'].setEffectiveWeight(blend.low);
          }
          else if(opts.action==='pistol'||opts.action==='reload')act.disparo.setEffectiveWeight(1);
          else {
            const strike=Math.sin(Math.min(1,opts.progress||0)*Math.PI);
            if(opts.action==='sword'){act.espadaA.setEffectiveWeight(1-strike);act.espadaB.setEffectiveWeight(strike);}
            else {act.guardia.setEffectiveWeight(1-strike);act.puno.setEffectiveWeight(strike);}
          }
        } else if(opts.armed&&!opts.swimming&&moving<.05){act.quieto.setEffectiveWeight(0);act.guardia.setEffectiveWeight(1);}
      }
      mixer.update(dt);

      // Respiración: el pecho sube y baja cada ~3,5 s. Al hablar, la cabeza acompaña con un leve asentir.
      const breath = Math.sin(clock * 1.8) * still;
      added.s1 = breath * .018; added.s2 = breath * .022;
      added.hx = (opts.look?.x || 0) + Math.sin(talkClock * 5.3) * .045 * talk * (1 - scratch) - breath * .01;
      added.hy = (opts.look?.y || 0) + Math.sin(talkClock * 2.1) * .06 * talk;
      shift(1);
      const handsFree=opts.swimming||opts.climb;                 // nadando o trepando, la espada no manda en las manos
      if(opts.weapon==='sword'&&!handsFree)swordBody(opts);else body.position.z=0;
      if(!opts.airborne&&!opts.swimming&&!opts.climb)ground();else if(opts.climb)body.position.y=0;
      if(opts.weapon==='sword'&&!handsFree)gripSword(opts);
    }
  };
}
