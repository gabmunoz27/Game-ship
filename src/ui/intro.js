import { narration, speakers } from '../data/intro.js';
import { on, emit } from '../core/events.js';
import { advance, finish, start, currentLine, progress } from '../sim/intro.js';

let overlay, speaker, words, portrait;
function showSpeaker(name) {
  if (speaker.textContent === name) return;
  const { portrait: path, color, side } = speakers[name];
  speaker.textContent = name;
  overlay.dataset.side = side;
  overlay.style.setProperty('--speaker', color);
  delete overlay.dataset.portrait;
  portrait.replaceChildren();
  const image = new Image();
  image.alt = '';
  image.onload = () => {
    if (speaker.textContent !== name) return;
    portrait.replaceChildren(image);
    overlay.dataset.portrait = 'ready';
  };
  image.src = import.meta.env.BASE_URL + path;
}

export default {
  id: 'introText', label: 'Diálogo de inicio',
  init(ctx) {
    overlay = document.createElement('section');
    overlay.className = 'intro-film'; overlay.hidden = true;
    overlay.innerHTML = '<button class="intro-skip">Saltar</button><button class="intro-start">Toca para comenzar</button><div class="intro-caption"><div class="intro-portrait"></div><strong></strong><p></p><small>Toca o pulsa Espacio para continuar <b aria-hidden="true">▼</b></small></div>';
    document.body.append(overlay);
    speaker = overlay.querySelector('strong'); words = overlay.querySelector('p');
    portrait = overlay.querySelector('.intro-portrait');
    const next = () => {
      if (ctx.state.intro?.stage === 'waiting') {
        emit('audio:unlock'); start(ctx.state);
      } else advance(ctx.state);
    };
    overlay.onclick = e => e.target.closest('.intro-skip') ? finish(ctx.state) : next();
    window.addEventListener('keydown', e => {
      if (!ctx.state.intro) return;
      e.stopImmediatePropagation();
      if (['Escape','Enter',' '].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat) e.key === 'Escape' || document.activeElement.matches('.intro-skip') ? finish(ctx.state) : next();
      }
    }, true);
    on('audio:ready', ({ automatic }) => { if (automatic) start(ctx.state); });
  },
  update(ctx) {
    const i = ctx.state.intro;
    if (overlay.hidden !== !i) {
      overlay.hidden = !i;
      ctx.ui.root.inert = !!i;
    }
    if (!i) return;
    overlay.dataset.stage = i.stage;
    const line = currentLine(i);
    if (!line) return;
    if (line.speaker) showSpeaker(line.speaker);
    const fraction = progress(i);
    overlay.toggleAttribute('data-complete', fraction >= 1);
    if (i.stage === 'black') {
      if (words.dataset.line !== String(i.line)) {
        const earlier = narration.slice(0, i.line).map(entry => entry.text).join('\n\n');
        words.replaceChildren(document.createTextNode(earlier ? earlier + '\n\n' : ''), document.createElement('span'));
        words.dataset.line = i.line;
      }
      const span = words.lastElementChild;
      const fade = !i.voiceDuration && !i.loading;
      const visible = fade ? line.text : line.text.slice(0, Math.floor(line.text.length * fraction));
      if (span.textContent !== visible) span.textContent = visible;
      span.style.opacity = fade ? fraction : 1;
    } else {
      const visible = line.text.slice(0, Math.floor(line.text.length * fraction));
      if (words.textContent !== visible) words.textContent = visible;
    }
  }
};
