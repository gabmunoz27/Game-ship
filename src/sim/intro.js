import { introState } from '../core/state.js';
import { narration, dialogue } from '../data/intro.js';
import { mapOf } from '../maps/index.js';
import { emit } from '../core/events.js';
import { grantHerring } from './quests.js';

export const walkTime = 4, boardTime = 2, returnTime = 3;
export function begin(s) {
  if (s.introSeen || s.intro) return;
  const port = mapOf(s).portOf('portDun');
  Object.assign(s.boat, { x: port.dock[0], z: port.dock[1], heading: Math.atan2(port.t[1], port.t[0]), speed: 0, turn: 0, course: null, approach: null, helm: null });
  s.intro = introState();
}
export function finish(s) {
  if (s.introSeen) return;
  s.intro = null;
  s.introSeen = true;
  emit('intro:stop');
  grantHerring(s);
}
export function currentLine(i) {
  if (i?.stage === 'black') return narration[i.line];
  if (i?.stage === 'talk') return dialogue[i.line];
}
export function start(s) {
  if (s.intro?.stage === 'waiting') enter(s.intro, 'black');
}
export function progress(i) {
  if (i.revealed) return 1;
  if (i.voiceDuration) return Math.min(1, i.voiceTime / i.voiceDuration);
  return Math.min(1, i.elapsed / (i.stage === 'black' ? 2 : currentLine(i).text.length / 33));
}
export function waitForVoice(i) { i.loading = true; }
export function voiceClock(i, time, duration, ended = false) {
  i.voiceTime = time;
  i.voiceDuration = duration;
  i.voiceEnded = ended;
  i.loading = false;
  i.elapsed = 0;
}
function enter(i, stage, line = 0) {
  Object.assign(i, introState(stage, line));
  emit('intro:line', currentLine(i));
}
export function advance(s) {
  const i = s.intro;
  if (!i || !['black', 'talk'].includes(i.stage)) return;
  if (progress(i) < 1) { i.revealed = true; return; }
  const black = i.stage === 'black';
  if (i.line + 1 === (black ? narration : dialogue).length) enter(i, black ? 'walk' : 'board');
  else enter(i, i.stage, i.line + 1);
}
export function tick(s, dt) {
  const i = s.intro;
  if (!i || i.stage === 'waiting' || i.loading || (i.voiceDuration && !i.voiceEnded)) return;
  const before = i.elapsed;
  i.elapsed += dt;
  if (i.stage === 'black' && i.elapsed >= (i.voiceDuration ? 1 : 5)) advance(s);
  if (i.stage === 'walk') {
    if (Math.floor(before * 2) < Math.floor(i.elapsed * 2)) emit('intro:step');
    if (i.elapsed >= walkTime) enter(i, 'talk');
  } else if (i.stage === 'board' && i.elapsed >= boardTime) {
    enter(i, 'return'); emit('intro:aboard');
  } else if (i.stage === 'return' && i.elapsed >= returnTime) finish(s);
}
