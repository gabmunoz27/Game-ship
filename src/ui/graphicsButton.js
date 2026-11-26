import { emit, on } from '../core/events.js';

export default {
  id: 'graphicsButton', label: 'Reflejos del agua y efectos',
  init(ctx) {
    const button = document.createElement('button');
    button.className = 'reflections-btn';
    const paint = () => {
      const enabled = ctx.graphics.reflections;
      button.textContent = `Reflejos: ${enabled ? 'Sí' : 'No'}`;
      button.setAttribute('aria-pressed', String(enabled));
      button.setAttribute('aria-label', enabled ? 'Desactivar reflejos del agua' : 'Activar reflejos del agua');
      button.title = 'Desactiva los reflejos para reducir el trabajo de la tarjeta gráfica';
    };
    button.onclick = () => emit('graphics:reflections', { enabled: !ctx.graphics.reflections });
    on('graphics:reflections', paint);
    paint();
    ctx.ui.root.append(button);
    // Efectos de imagen: oclusión ambiental (sombras de contacto) y resplandor de luces.
    const fx = document.createElement('button');
    fx.className = 'reflections-btn effects-btn';
    const paintFx = () => {
      const on = !!ctx.graphics.effects;
      fx.textContent = `Efectos: ${on ? 'Sí' : 'No'}`;
      fx.setAttribute('aria-pressed', String(on));
      fx.setAttribute('aria-label', on ? 'Desactivar sombras de contacto y resplandor' : 'Activar sombras de contacto y resplandor');
      fx.title = 'Sombras de contacto y resplandor de las luces. Desactívalos en equipos modestos';
    };
    fx.onclick = () => emit('graphics:effects', { enabled: !ctx.graphics.effects });
    on('graphics:effects', paintFx);
    paintFx();
    ctx.ui.root.append(fx);
  }
};
