import { on } from '../core/events.js';
import { VILLAGES } from '../data/villages.js';
import { ATLAS } from '../data/atlas.js';
import { mapOf } from '../maps/index.js';
// Nombre del lugar, sin nada flotando en la escena 3D:
//  · un cartel arriba al centro que aparece al entrar en una villa y se desvanece a los 3 s;
//  · una etiqueta fija y compacta debajo del minimapa con la zona actual (villa, región del atlas o nombre del mapa).
const SHOW = 3000;
let banner, place, hideTimer = 0, lastZone = '';

/** Nombre de la zona donde está Ewan (a pie) o el barco. */
function zoneName(state) {
  if (state.nearVillage) return VILLAGES[state.nearVillage]?.name || '';
  const map = mapOf(state), p = state.explorer?.active ? state.explorer : state.boat;
  const region = map.regionAt?.(p.x, p.z);
  if (region) {
    // Las regiones del archipiélago comparten las coordenadas del atlas ilustrado.
    const u = Math.round(region.x / 9 + 50), v = Math.round(region.z / 5.2 + 50);
    const a = ATLAS.find(e => Math.abs(e.x - u) < 1 && Math.abs(e.y - v) < 1);
    if (a) return a.name;
  }
  return map.name || '';
}

export default {
  id: 'villageLabel', label: 'Nombre del lugar',
  init(ctx) {
    banner = document.createElement('div'); banner.className = 'region-banner'; banner.setAttribute('role', 'status');
    banner.innerHTML = '<span class="rb-kind">Villa</span><span class="rb-name"></span><i class="rb-rule" aria-hidden="true"></i>';
    ctx.ui.root.append(banner);
    on('port:near', ({ villageId }) => {
      clearTimeout(hideTimer);
      if (!villageId || !VILLAGES[villageId]) return banner.classList.remove('on');
      banner.querySelector('.rb-name').textContent = VILLAGES[villageId].name;
      banner.classList.remove('on'); void banner.offsetWidth; banner.classList.add('on');   // reinicia la animación
      hideTimer = setTimeout(() => banner.classList.remove('on'), SHOW);
    });
  },
  update(ctx) {
    // La etiqueta va dentro del bloque del minimapa (lo arma worldHud); se crea cuando ese bloque ya existe.
    if (!place) {
      const tools = ctx.ui.root.querySelector('.world-tools');
      if (!tools) return;
      place = document.createElement('div'); place.className = 'zone-label'; place.setAttribute('aria-live', 'polite');
      tools.append(place);
    }
    const name = ctx.state.intro ? '' : zoneName(ctx.state);
    if (name !== lastZone) { lastZone = name; place.textContent = name; place.hidden = !name; }
  }
};
