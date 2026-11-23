import { on, emit } from '../core/events.js';
import { narration, dialogue } from '../data/intro.js';
import { currentLine, waitForVoice, voiceClock } from '../sim/intro.js';
import { levels } from './levels.js';

const lines = [...narration, ...dialogue], cache = new Map();
let ac, bus, playing, generation = 0;
const fading = new Set();

function load(file) {
  if (!cache.has(file)) cache.set(file, (async () => {
    const response = await fetch(import.meta.env.BASE_URL + file);
    if (response.ok && !response.headers.get('content-type')?.includes('text/html'))
      return ac.decodeAudioData(await response.arrayBuffer());
  })().catch(() => null));
  return cache.get(file);
}

function stop(instant) {
  generation++;
  if (instant) for (const source of fading) source.stop();
  if (!playing) return;
  const { source, envelope } = playing;
  playing = null;
  const end = ac.currentTime + (instant ? 0 : .075);
  envelope.gain.setValueAtTime(1, ac.currentTime);
  envelope.gain.linearRampToValueAtTime(0, end);
  fading.add(source);
  source.stop(end);
  emit('voice:active', false);
}

async function speak(ctx, line) {
  stop(false);
  if (!line || !ac) return;
  const id = generation, intro = ctx.state.intro;
  waitForVoice(intro);
  const index = lines.indexOf(line);
  const bufferPromise = Promise.all([
    load(line.voice), ac.state === 'running' ? null : ac.resume()
  ]).then(([audio]) => audio).catch(() => null);
  for (const next of lines.slice(index + 1, index + 3)) load(next.voice);
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(resolve, 2500); });
  const buffer = await Promise.race([bufferPromise, timeout]);
  clearTimeout(timer);
  if (id !== generation || currentLine(ctx.state.intro) !== line) return;
  if (!buffer || ac.state !== 'running') { voiceClock(intro, 0, 0); return; }
  const source = ac.createBufferSource(), envelope = ac.createGain();
  source.buffer = buffer;
  source.connect(envelope).connect(bus);
  const start = ac.currentTime;
  playing = { source, envelope, start, intro };
  source.onended = () => {
    fading.delete(source);
    source.disconnect(); envelope.disconnect();
    if (id !== generation) return;
    playing = null;
    voiceClock(intro, buffer.duration, buffer.duration, true);
    emit('voice:active', false);
  };
  voiceClock(intro, 0, buffer.duration);
  source.start(start);
  emit('voice:active', true);
}

export default {
  id: 'voices', label: 'Voces del prólogo',
  init(ctx) {
    const volume = () => {
      if (bus) bus.gain.setTargetAtTime(ctx.music.isMuted() ? 0 : levels.voces, ac.currentTime, .025);
    };
    on('audio:ready', event => {
      ac = event.ac; bus = ac.createGain();
      bus.gain.value = ctx.music.isMuted() ? 0 : levels.voces;
      bus.connect(ac.destination);
      if (ctx.state.intro) load(narration[0].voice);
    });
    on('music:muted', volume);
    on('audio:volume', volume);
    on('intro:line', line => speak(ctx, line));
    on('intro:stop', () => stop(true));
  },
  update() {
    if (playing) voiceClock(playing.intro, ac.currentTime - playing.start, playing.source.buffer.duration);
  }
};
