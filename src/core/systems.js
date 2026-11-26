// Registro de módulos. Cada módulo arranca y se actualiza aislado:
// si uno falla se apaga solo, queda marcado con ✗ y el resto del juego sigue corriendo.
import { emit } from './events.js';

const systems = [];

export function register(sys) { systems.push({ sys, ok: true, error: null }); }

function guard(entry, phase, fn) {
  if (!entry.ok) return;
  try { fn(); } catch (err) {
    entry.ok = false; entry.error = `${phase}: ${err.message}`;
    console.error(`[módulo ${entry.sys.id}] falló en ${phase}`, err);
    emit('system:failed', { id: entry.sys.id, label: entry.sys.label, error: entry.error });
  }
}
export function initAll(ctx) { for (const e of systems) guard(e, 'init', () => e.sys.init && e.sys.init(ctx)); }
/** Lo que depende del mapa (terreno, agua, árboles, pueblos) se arma en build(ctx) dentro de ctx.world.
 *  Al cambiar de mapa se vacía ctx.world y se vuelve a llamar build() de cada módulo. */
export function buildAll(ctx) { for (const e of systems) guard(e, 'build', () => e.sys.build && e.sys.build(ctx)); }
export function clearWorld(ctx) {
  const textures = new Set();
  ctx.world.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v && v.isTexture) textures.add(v); m.dispose(); }
  });
  textures.forEach(t => t.dispose());
  ctx.world.clear();
}
export function updateAll(ctx, dt) {
  for (const e of systems) guard(e, 'update', () => e.sys.update && e.sys.update(ctx, dt));
  // La cámara usa la posición que ya dibuja el personaje, nunca la del cuadro anterior.
  for (const e of systems) guard(e, 'lateUpdate', () => e.sys.lateUpdate && e.sys.lateUpdate(ctx, dt));
}
export function status() { return systems.map(e => ({ id: e.sys.id, label: e.sys.label, ok: e.ok, error: e.error })); }
