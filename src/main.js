import graphicsButton from './ui/graphicsButton.js';
import touchControls from './ui/touchControls.js';
import { leaveArchipelago } from './sim/worldStart.js';
import worldHud from './ui/worldHud.js';
import explorer from './world/explorer.js';
import explorationUI from './ui/exploration.js';
import { stepExplorer, leaveBoat } from './sim/exploration.js';
import questTracker from './ui/questTracker.js';
import traffic from './world/traffic.js';
import vesselDamage from './world/vesselDamage.js';
import gulls from './world/gulls.js';
import { stepTraffic } from './sim/traffic.js';
import portDun from './world/portDun.js';
import puertoMarea from './world/puertoMarea.js';
import lanterns from './world/lanterns.js';
import doors from './world/doors.js';
// Punto de entrada. Aquí solo se conectan los módulos: ninguna regla del juego vive en este archivo.
// Para apagar un módulo mientras se arregla, comenta su línea en la lista.
import * as intro from './sim/intro.js';
import introScene from './world/intro.js';
import introText from './ui/intro.js';
import { createState, load, save } from './core/state.js';
import { mapOf, getMap, FIRST_MAP } from './maps/index.js';
import { on, emit } from './core/events.js';
import { register, initAll, buildAll, clearWorld, updateAll } from './core/systems.js';
import { step } from './sim/navigation.js';
import * as acts from './sim/acts.js';
import scene from './world/scene.js';
import terrain from './world/terrain.js';
import cliffs from './world/cliffs.js';
import rocks from './world/rocks.js';
import pines from './world/pines.js';
import villages from './world/villages.js';
import daylight from './world/daylight.js';
import weather from './world/weather.js';
import water from './world/water.js';
import glenmore from './world/glenmore.js';
import achnacarn from './world/achnacarn.js';
import strathlinn from './world/strathlinn.js';
import landmarks from './world/landmarks.js';
import boat from './world/boat.js';
import courseMarker from './world/courseMarker.js';
import input from './world/input.js';
import uiRoot from './ui/root.js';
import cargoBar from './ui/cargoBar.js';
import coins from './ui/coins.js';
import weatherChip from './ui/weatherChip.js';
import sfx from './audio/sfx.js';
import voices from './audio/voices.js';
import music from './audio/music.js';
import soundButton from './ui/soundButton.js';
import pickups from './ui/pickups.js';
import villageLabel from './ui/villageLabel.js';
import notices from './ui/notices.js';
import dockPanel from './ui/dockPanel.js';
import actEnd from './ui/actEnd.js';
import exitPrompt from './ui/exitPrompt.js';
import mapTransition from './ui/mapTransition.js';
import devPanel from './ui/devPanel.js';
import moduleStatus from './ui/moduleStatus.js';

const navigation = { id: 'navigation', label: 'Navegación', update: (ctx, dt) => step(ctx.state, dt) };
const actsSys = { id: 'acts', label: 'Actos y salida del mapa', update: ctx => acts.update(ctx.state) };

[{ id: 'intro', label: 'Secuencia inicial', update: (ctx, dt) => intro.tick(ctx.state, dt) }, scene, daylight, weather, { id: 'walking', label: 'Exploración', update: (ctx, dt) => stepExplorer(ctx.state, dt) }, navigation, { id: 'lakeTraffic', label: 'Navegación local', update: (ctx, dt) => stepTraffic(ctx.state, dt) }, traffic, gulls, actsSys, terrain, cliffs, rocks, pines, villages, portDun, puertoMarea, glenmore, achnacarn, strathlinn, landmarks, lanterns, doors, water, boat, explorer, vesselDamage, introScene, courseMarker, input,
  uiRoot, worldHud, questTracker, cargoBar, coins, weatherChip, music, sfx, voices, introText, soundButton, graphicsButton, pickups, villageLabel, notices, dockPanel, explorationUI, touchControls, exitPrompt, actEnd, mapTransition, devPanel, moduleStatus].forEach(register);

const params = new URLSearchParams(location.search);
const test = ['intro','dev','villa','mapa','debug','franja','clima','aPie'].some(k => params.has(k));
const saved = !test && load();
const state = saved || createState();
if (saved) leaveArchipelago(state);
if (saved) {
  state.introSeen ??= true; // Partidas anteriores al prólogo.
  state.nearPort = state.nearVillage = null;
}

// ?franja=0|1|2 abre la partida en Mañana, Tarde o Noche: sirve para probar la luz sin esperar.
const franja = new URLSearchParams(location.search).get('franja');
if (franja !== null && [0, 1, 2].includes(+franja)) state.slot = +franja;
// ?mapa=kyle abre la partida en otro mapa (entrando por su primera llegada); ?villa=glenmore, frente a ese muelle.
const mapa = getMap(params.get('mapa'));
if (mapa) { const sp = Object.values(mapa.spawns)[0]; state.map = mapa.id; Object.assign(state.boat, { x: sp.x, z: sp.z, heading: sp.heading }); }
// ?clima=lluvia (o niebla, nublado, viento-en-contra) abre con ese clima.
if (params.get('clima')) state.weather = params.get('clima');
const villa = mapOf(state).ports.find(p => p.village.toLowerCase() === params.get('villa')?.toLowerCase());
if (villa) { state.boat.x = villa.dock[0]; state.boat.z = villa.dock[1]; }

const ctx = { state, canvas: document.getElementById('c'), time: 0 };
// ?debug deja el juego a mano en la consola del navegador (window.game) para probar cosas.
if (params.has('debug')) window.game = { ctx, emit };
if (!saved && (!test || params.has('intro'))) {
  state.map = FIRST_MAP; state.slot = 0; state.weather = 'despejado';
  intro.begin(state);
}
initAll(ctx);
buildAll(ctx);
if (state.explorer?.active) ctx.snapCamera = true;
if ((!state.intro || params.has('sinIntro')) && !state.introSeen) intro.finish(state);
// Vista de prueba a pie: usa el mismo desembarco que el botón, sin tocar la partida guardada.
if (params.has('aPie') && !state.intro) {
  const p = villa || mapOf(state).ports[0];
  Object.assign(state.boat, { x: p.berth[0], z: p.berth[1], heading: p.berthHeading });
  state.docked = p.village; leaveBoat(state);
}
if (saved && state.docked) emit('dock:entered', { villageId: state.docked, traveled: false, supplied: true });
if (!test) {
  const persist = () => { if (state.introSeen) save(state); };
  addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
}
// Al cruzar a otro mapa se desarma lo que se ve y se arma de nuevo con el mapa nuevo.
on('map:changed', () => { clearWorld(ctx); buildAll(ctx); ctx.snapCamera = true; if (ctx.renderer) ctx.renderer.compile(ctx.scene, ctx.camera); });

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000) * (ctx.timeScale || 1); last = now; ctx.time += dt;   // timeScale: acelerar el juego desde la vista de desarrollador
  updateAll(ctx, dt);
  if (ctx.renderer) scene.render(ctx);
  requestAnimationFrame(frame);
}
frame(performance.now()); // Dibuja también el primer cuadro antes de que el navegador programe la animación.
