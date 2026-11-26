const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// Recorrido de la empuñadura y del filo; ambas manos siguen el mismo marco.
export function swordFrame(progress = null, sliding = false) {
  const guard={grip:[.015,.17,.34],blade:[.12,.85,.52],twist:-.08};
  if(sliding){const t=sliding===true?1:sliding;return {grip:mix(guard.grip,[-.12,.12,.27],t),blade:mix(guard.blade,[-.65,.22,.73],t),twist:guard.twist+(-.15-guard.twist)*t};}
  if(progress===null)return guard;
  const high={grip:[-.2,.43,.19],blade:[-.3,.93,-.12],twist:-.28};
  const follow={grip:[.19,.10,.35],blade:[.4,-.35,.85],twist:.24};
  const [a,b,t]=progress<.28?[guard,high,ease(progress/.28)]:progress<.48?[high,follow,ease((progress-.28)/.2)]:[follow,guard,ease((progress-.48)/.52)];
  return {grip:mix(a.grip,b.grip,t),blade:mix(a.blade,b.blade,t),twist:a.twist+(b.twist-a.twist)*t};
}
export function slideBlend(progress) {
  if(progress<.12){const t=ease(progress/.12);return {guard:1-t,enter:t,low:0};}
  if(progress<.28){const t=ease((progress-.12)/.16);return {guard:0,enter:1-t,low:t};}
  const exit=ease((progress-.65)/.35);
  return {guard:exit,enter:0,low:1-exit};
}
