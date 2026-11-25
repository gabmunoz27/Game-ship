import { emit, on } from '../core/events.js';

export default {
  id: 'graphicsButton', label: 'Reflejos del agua',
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
  }
};
