const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// Recorrido de la empuñadura y del filo; ambas manos siguen el mismo marco.
// Además del arma, cada momento dice qué hace el cuerpo (en radianes y metros, mirando a +Z; giro positivo = hacia su izquierda):
//   hip: giro de la cadera · chest: giro del pecho sobre la cadera · lean: inclinación hacia adelante
//   crouch: cuánto dobla las rodillas · step: pie izquierdo adelante y derecho atrás · lunge: el cuerpo avanza
const BODY = ['hip', 'chest', 'lean', 'crouch', 'step', 'lunge'];
const GUARD = { grip:[.015,.17,.34], blade:[.12,.85,.52], twist:-.08, hip:0, chest:0, lean:.06, crouch:.18, step:0, lunge:0 };
// Carga: enrosca cadera y pecho hacia la derecha, se echa un poco atrás y apoya el peso en el pie de atrás.
const HIGH = { grip:[-.2,.43,.19], blade:[-.3,.93,-.12], twist:-.28, hip:-.3, chest:-.4, lean:-.06, crouch:.26, step:-.05, lunge:-.05 };
// Corte: se desenrosca hacia la izquierda (primero la cadera, después el pecho), da un paso con el pie izquierdo y baja.
const FOLLOW = { grip:[.19,.10,.35], blade:[.4,-.35,.85], twist:.24, hip:.35, chest:.5, lean:.32, crouch:.45, step:.38, lunge:.22 };
function blend(a, b, t) {
  const out = { grip:mix(a.grip,b.grip,t), blade:mix(a.blade,b.blade,t), twist:a.twist+(b.twist-a.twist)*t };
  for (const k of BODY) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}
// Cada corte: A = dónde carga, B = dónde termina el golpe; windEnd y strikeEnd: en qué parte del corte llega a A y a B.
// El momento en que pega (windup en src/data/combat.js) cae entre los dos.
const MOVES = {
  diagonal: { A:HIGH, B:FOLLOW, windEnd:.28, strikeEnd:.48 },
  // Revés: carga abajo a la izquierda (cuerpo girado a la izquierda) y sube cortando hacia arriba a la derecha.
  reves: {
    A:{ grip:[.22,.06,.24], blade:[.78,-.2,-.3], twist:.22, hip:.3, chest:.42, lean:.06, crouch:.32, step:.06, lunge:0 },
    B:{ grip:[-.22,.38,.32], blade:[-.55,.62,.55], twist:-.26, hip:-.32, chest:-.48, lean:.2, crouch:.34, step:.26, lunge:.18 },
    windEnd:.22, strikeEnd:.44 },
  // Remate: espada sobre la cabeza, echado atrás; baja de golpe con un paso largo y casi en cuclillas.
  remate: {
    A:{ grip:[-.03,.62,.04], blade:[-.05,.5,-.86], twist:-.05, hip:-.12, chest:-.16, lean:-.14, crouch:.22, step:-.06, lunge:-.08 },
    B:{ grip:[0,-.02,.46], blade:[0,-.55,.84], twist:.05, hip:.1, chest:.12, lean:.48, crouch:.62, step:.46, lunge:.36 },
    windEnd:.3, strikeEnd:.46 },
  // En el aire: sin pasos ni rodillas (las piernas las pone el salto); corte de arriba hacia abajo.
  aire: {
    A:{ grip:[-.06,.55,.1], blade:[-.1,.6,-.78], twist:-.1, hip:-.15, chest:-.22, lean:-.16, crouch:0, step:0, lunge:0 },
    B:{ grip:[0,-.04,.42], blade:[0,-.75,.66], twist:.05, hip:.1, chest:.16, lean:.5, crouch:0, step:0, lunge:0 },
    windEnd:.18, strikeEnd:.4 }
};
export function swordFrame(progress = null, sliding = false, move = 'diagonal') {
  if(sliding){const t=sliding===true?1:sliding;return blend(GUARD,{...GUARD,grip:[-.12,.12,.27],blade:[-.65,.22,.73],twist:-.15,crouch:0,lean:0},t);}
  if(progress===null)return blend(GUARD,GUARD,0);
  const m=MOVES[move]||MOVES.diagonal;
  if(progress<m.windEnd)return blend(GUARD,m.A,ease(progress/m.windEnd));
  if(progress<m.strikeEnd){
    // La cadera arranca antes que el pecho: así el giro se nota como un latigazo y no como un bloque.
    const span=m.strikeEnd-m.windEnd,f=blend(m.A,m.B,ease((progress-m.windEnd)/span));
    f.hip=m.A.hip+(m.B.hip-m.A.hip)*ease((progress-m.windEnd)/(span*.7));
    return f;
  }
  return blend(m.B,GUARD,ease((progress-m.strikeEnd)/(1-m.strikeEnd)));
}
// Con la espada en la mano y sin atacar:
//   caminando la baja al costado, en una mano, con la punta hacia adelante y abajo;
//   corriendo se inclina hacia adelante y la lleva baja, con la hoja hacia atrás (la otra mano adelante);
//   bloqueando (Mairead) la cruza en horizontal delante de la cara, agachada.
const CARRY_WALK = { ...GUARD, grip:[-.24,-.04,.12], blade:[-.12,-.62,.78], twist:0, lean:.04, crouch:0 };
const CARRY_RUN = { ...GUARD, grip:[-.26,.04,-.04], blade:[-.12,-.32,-.94], twist:0, chest:.08, lean:.5, crouch:0 };
const BLOCK = { ...GUARD, grip:[-.05,.5,.36], blade:[-.95,.22,.2], twist:0, lean:.08, crouch:.3 };
export function carryFrame(walk = 0, run = 0, block = 0) {
  let f = blend(GUARD, CARRY_WALK, walk);
  if (run) f = blend(f, CARRY_RUN, run);
  if (block) f = blend(f, BLOCK, block);
  return f;
}
export function slideBlend(progress) {
  if(progress<.12){const t=ease(progress/.12);return {guard:1-t,enter:t,low:0};}
  if(progress<.28){const t=ease((progress-.12)/.16);return {guard:0,enter:1-t,low:t};}
  const exit=ease((progress-.65)/.35);
  return {guard:exit,enter:0,low:1-exit};
}
