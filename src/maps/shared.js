// Piezas comunes a todos los mapas. Matemática pura: ni Three.js ni la página.
export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .1;
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Dirección hacia tierra (normal de la orilla) en un punto, a partir de la distancia a la orilla. */
export function inland(shoreDist, x, z) {
  const e = .5, gx = shoreDist(x + e, z) - shoreDist(x - e, z), gz = shoreDist(x, z + e) - shoreDist(x, z - e), g = Math.hypot(gx, gz) || 1;
  return [gx / g, gz / g];
}

export const PIER = { inland: 2, seaward: 11, halfWidth: .9, pileRadius: .16 };
const HULL_RADIUS = 4;

// Intersección continua del recorrido del centro del casco con el muelle en sus ejes locales.
function crossesPier(port, ax, az, bx, bz) {
  let enter = 0, leave = 1;
  const dx = ax - port.shore[0], dz = az - port.shore[1];
  const margin = HULL_RADIUS + PIER.pileRadius;
  for (const [axis, min, max] of [[port.n, -(port.seaward ?? PIER.seaward) - margin, (port.inland ?? PIER.inland) + margin],
    [port.t, -(port.halfWidth ?? PIER.halfWidth) - margin, (port.halfWidth ?? PIER.halfWidth) + margin]]) {
    const start = dx * axis[0] + dz * axis[1];
    const delta = (bx - ax) * axis[0] + (bz - az) * axis[1];
    if (Math.abs(delta) < 1e-9) {
      if (start < min || start > max) return false;
    } else {
      const t1 = (min - start) / delta, t2 = (max - start) / delta;
      enter = Math.max(enter, Math.min(t1, t2));
      leave = Math.min(leave, Math.max(t1, t2));
      if (enter > leave) return false;
    }
  }
  return true;
}

/**
 * Arma un mapa completo a partir de su forma. Cada mapa solo describe:
 *   id, name, size {w,d}, shoreDist(x,z) (negativa en el agua, positiva en tierra),
 *   ports  [{ village, shore:[x,z], custom? }]        → land (pueblo), dock (espera), berth y berthHeading (amarre)
 *   exits  [{ id, name, shore:[x,z], normal?, radius, requires?, to, spawn, stones? }] → se calcula x,z (punto de salida)
 *   spawns { nombre: { x, z, heading } }               → dónde aparece el barco según por dónde entra
 * y todo lo demás (altura, agua navegable, playas, puertos llanos) sale de aquí, igual para todos.
 */
export function defineMap(def) {
  const { shoreDist } = def;
  const frame = (shore, normal) => { const n = normal || inland(shoreDist, shore[0], shore[1]); return { shore, n, t: [-n[1], n[0]] }; };
  const ports = (def.ports || []).map(p => { const f = frame(p.shore, p.normal);
    const c = p.depth || 6;   // depth: qué tan tierra adentro queda el corazón del pueblo (para la cámara y el rótulo)
    // Cada puerto puede tener su muelle más ancho (halfWidth) y su cubierta más alta (deckHeight); si no, el de siempre.
    const hw = p.halfWidth ?? PIER.halfWidth;
    const tipDepth = PIER.seaward + PIER.pileRadius + HULL_RADIUS + .4;
    const tipWidth = hw + PIER.pileRadius + HULL_RADIUS + .4;
    const tipCorners = [-1, 1].map(side => p.shore.map((v, i) => v - f.n[i] * tipDepth + side * f.t[i] * tipWidth));
    // Amarre junto al lateral, con la proa hacia las tablas y margen para los pilotes.
    const berth = p.shore.map((v, i) => v - f.n[i] * 9 + f.t[i] * (hw + PIER.pileRadius + HULL_RADIUS + .3));
    const dockSide = Math.max(7, hw + PIER.pileRadius + HULL_RADIUS + 1.6);   // punto de aproximación, fuera del margen del muelle
    return { ...p, ...f, tipCorners, berth, berthHeading: Math.atan2(-f.t[1], -f.t[0]), center: [p.shore[0] + f.n[0] * c, p.shore[1] + f.n[1] * c], land: [p.shore[0] + f.n[0] * 6, p.shore[1] + f.n[1] * 6], dock: [p.shore[0] - f.n[0] * 9 + f.t[0] * dockSide, p.shore[1] - f.n[1] * 9 + f.t[1] * dockSide] }; });
  const exits = (def.exits || []).map(e => { const f = frame(e.shore, e.normal);
    return { radius: 8, ...e, ...f, x: e.shore[0] - f.n[0] * 8, z: e.shore[1] - f.n[1] * 8 }; });
  const portFactor = (x, z) => ports.length ? Math.min(...ports.map(p => smooth(16, 34, Math.hypot(x - p.land[0], z - p.land[1])))) : 1;
  const beachWidth = (x, z) => 3 + 2.5 * noise(x * .05 + 7, z * .05 + 3);
  function height(x, z) {
    const d = shoreDist(x, z);
    if (d < 0) {
      const bumps = (noise(x * .3, z * .3) - .5) * .6 * Math.min(1, -d / 6);
      return Math.min(-.03, Math.max(-6.5, d * .32) + bumps);
    }
    const beach = .25 + d * .07;
    const plateau = 7 + 5 * fbm(x * .035, z * .035) + Math.min(d, 60) * .03;
    const low = 1 + d * .06 + fbm(x * .08, z * .08) * .8;
    const land = low + (plateau - low) * portFactor(x, z);
    const bw = beachWidth(x, z);
    return beach + (land - beach) * smooth(bw, bw + 2.2, d);
  }
  const obstacles = ports.flatMap(port => [port, ...(port.waterfront || []).map(piece => {
    const shore = port.shore.map((x, i) => x + port.t[i] * piece.u + port.n[i] * piece.v);
    const halfWidth = piece.width / 2, seaward = piece.depth / 2;
    const clearance = HULL_RADIUS + PIER.pileRadius + .4;
    const tipCorners = [-1, 1].map(sign => shore.map((x, i) =>
      x - port.n[i] * (seaward + clearance) + sign * port.t[i] * (halfWidth + clearance)));
    return { shore, n: port.n, t: port.t, halfWidth, seaward, inland: seaward, tipCorners };
  })]);
  const blockingPier = (ax, az, bx, bz) => obstacles.find(p => crossesPier(p, ax, az, bx, bz));
  const pierClear = (ax, az, bx, bz) => !blockingPier(ax, az, bx, bz);
  const navigable = (x, z) => Math.abs(x) < def.size.w / 2 && Math.abs(z) < def.size.d / 2 && height(x, z) < -.9 && pierClear(x, z, x, z);
  /** Puntos de la orilla cada ~2.5 unidades, con su dirección hacia tierra. Sirven para acantilados y rocas. */
  let shoreCache = null;
  function shoreSamples() {
    if (shoreCache) return shoreCache;
    const c = 2.5, out = [], W = def.size.w / 2, D = def.size.d / 2;
    for (let x = -W + c; x < W - c; x += c) for (let z = -D + c; z < D - c; z += c) {
      const a = shoreDist(x, z), b = shoreDist(x + c, z), d = shoreDist(x, z + c);
      const cross = (p, q, dx, dz) => { if ((p < 0) === (q < 0)) return; const k = p / (p - q), px = x + dx * k, pz = z + dz * k; out.push({ x: px, z: pz, n: inland(shoreDist, px, pz) }); };
      cross(a, b, c, 0); cross(a, d, 0, c);
    }
    return (shoreCache = out);
  }
  return {
    ...def, ports, exits, height, blockingPier, pierClear, navigable, portFactor, beachWidth, shoreSamples,
    portOf: id => ports.find(p => p.village === id),
    exitOf: id => exits.find(e => e.id === id),
    SIZE: def.size, NAME: def.name
  };
}

// Distribución compartida por el dibujo y las colisiones del personaje.
const seeded=seed=>()=>{seed=seed*16807%2147483647;return (seed-1)/2147483646;};
const pineCache=new WeakMap(),cliffCache=new WeakMap();
export function pineLayout(map) {
  if(pineCache.has(map))return pineCache.get(map);
  const {SIZE,height,shoreDist,portFactor,beachWidth}=map,rnd=seeded(37),items=[];
  const tones=['#315f3d','#426e41','#2e5741','#577e40','#36593d','#718b41'];
  for(let n=0;n<14000&&items.length<1700;n++) {
    const x=(rnd()-.5)*(SIZE.w-6),z=(rnd()-.5)*(SIZE.d-6),d=shoreDist(x,z);
    if(d<beachWidth(x,z)+6||portFactor(x,z)<.7||noise(x*.045+20,z*.045)<.27||map.inVillage?.(x,z))continue;   // el pueblo trae su propio bosque
    const s=.95+rnd()*.8;
    items.push({x,z,y:height(x,z)-.2,sx:s,sy:s*(.9+rnd()*.35),sz:s,rot:rnd()*6,color:tones[Math.floor(rnd()*tones.length)]});
  }
  pineCache.set(map,items);return items;
}
export function cliffLayout(map) {
  if(cliffCache.has(map))return cliffCache.get(map);
  const {height,portFactor,beachWidth,shoreSamples}=map,rnd=seeded(11),items=[],tones=['#46546c','#52617a','#39485f','#63728b'];
  for(const p of shoreSamples()) {
    const t=[-p.n[1],p.n[0]],bw=beachWidth(p.x,p.z);
    const at=(along,d)=>[p.x+t[0]*along+p.n[0]*d,p.z+t[1]*along+p.n[1]*d];
    [[.8,.5,.45],[2.6,.78,.25],[4.3,.98,.1]].forEach(([off,base,vary],row)=>{
      const along=(rnd()-.5)*1.2+row*.8,[x,z]=at(along,bw+off+rnd()*.8);
      if(portFactor(x,z)<.8||height(x,z)<0||map.inVillage?.(x,z))return;
      const [tx,tz]=at(along,bw+7),top=Math.max(1.5,height(tx,tz)*(base+rnd()*vary)),bottom=-1.5,r=1.5+rnd()*.8;
      items.push({x,z,y:(top+bottom)/2,sx:r,sy:top-bottom,sz:r,rot:rnd()*3,color:tones[Math.floor(rnd()*tones.length)]});
    });
  }
  cliffCache.set(map,items);return items;
}
