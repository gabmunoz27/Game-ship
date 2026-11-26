import { pineLayout, cliffLayout } from './shared.js';
// Superficies y obstáculos peatonales en matemática pura.
import { PIER } from './shared.js';
import { villageObstacles, interiorAt } from './puertoMarea.js';

export function surface(map, x, z) {
  if(map.explorationSurface)return map.explorationSurface(x,z);
  let y = map.height(x, z), deck = false;
  for (const p of map.ports) {
    const dx=x-p.shore[0], dz=z-p.shore[1];
    const u=dx*p.t[0]+dz*p.t[1], v=dx*p.n[0]+dz*p.n[1];
    const pieces=[{u:0,v:(PIER.inland-PIER.seaward)/2,width:(p.halfWidth??PIER.halfWidth)*2,depth:PIER.inland+PIER.seaward},...(p.waterfront||[]).filter(q=>q.kind!=='boat')];
    if(pieces.some(q=>Math.abs(u-q.u)<=q.width/2 && Math.abs(v-q.v)<=q.depth/2)) { y=Math.max(y,p.deckHeight??.78); deck=true; }
  }
  // Dentro de un edificio: pisos, escalera (rampa) y galería. Vale el más alto que contiene el punto; bajo la
  // galería y al costado de la escalera hay sólidos, así que no hace falta saber a qué altura va Ewan.
  const inside = interiorAt(map, x, z);
  if (inside) {
    const { b, def, lx, lz } = inside;
    for (const f of def.floors) {
      if (Math.abs(lx - f.x) > f.w / 2 || Math.abs(lz - f.z) > f.d / 2) continue;
      let fy = f.y;
      if (f.rampa) { const r = f.rampa, along = r.eje === 'x' ? lx : lz, t = Math.min(1, Math.max(0, (along - r.desde) / (r.hasta - r.desde))); fy = r.y0 + t * (r.y1 - r.y0); }
      if (fy != null) { y = Math.max(y, b.y + fy); deck = true; }
    }
  }
  return { y, deck, swimming: !deck && y < -.75 };
}
export function pedestrianObstacles(map) {
  if(map.pedestrianObstacles)return map.pedestrianObstacles;
  const out=[];
  const add=(p,u,v,w,d,h=5,turn=0)=>{
    const a=-Math.atan2(p.t[1],p.t[0])+turn;
    out.push({x:p.shore[0]+p.t[0]*u+p.n[0]*v,z:p.shore[1]+p.t[1]*u+p.n[1]*v,w,d,h,a});
  };
  for(const p of map.ports) {
    if(p.village==='portDun') {
      // Edificios (y sus interiores), árboles, faroles y el ancla salen del mismo trazado que se dibuja (maps/puertoMarea.js).
      out.push(...villageObstacles(map));
    }
    const facing=(u,v,tu,tv)=>Math.atan2(p.t[0]*(tu-u)+p.n[0]*(tv-v),p.t[1]*(tu-u)+p.n[1]*(tv-v))+Math.atan2(p.t[1],p.t[0]);
    if(p.village==='achnacarn') {
      for(const [u,v,w,d] of [[-15,14,4,3],[-6.5,18.5,4.6,3.2],[1.5,15.5,3.8,2.8],[16.5,13.5,4,3]]) add(p,u,v,w,d,6,facing(u,v,0,10));
      add(p,-7.5,10,5,4,7,facing(-7.5,10,-7.5,2)); add(p,10,21,5,4,7);
    }
    if(p.village==='strathlinn') {
      for(const [u,v,w,d] of [[3.5,4.5,4,3],[-3.5,4.8,3.6,2.8],[-12,4.8,4.4,3.2],[19,11,3.6,2.8]]) add(p,u,v,w,d,6,facing(u,v,0,9));
    }
    if(p.village==='glenmore') {
      for(const [u,v,w,d] of [[-9.5,15.5,3.6,2.8],[-8,22,4.2,3],[.5,23.5,5.4,3.4],[7,21.5,3.8,2.8],[10.5,16.5,4,3],[13,23.5,3.4,2.6]])
        add(p,u-7,v+.5,w,d,6,facing(u,v,0,13.5));
      add(p,-20,8,5,5,12);
    }
  }
  for (const tree of pineLayout(map)) out.push({x:tree.x,z:tree.z,w:.52*tree.sx,d:.52*tree.sz,h:6*tree.sy,a:0});
  for (const rock of cliffLayout(map)) out.push({x:rock.x,z:rock.z,w:rock.sx*1.7,d:rock.sz*1.7,h:rock.y+rock.sy/2-map.height(rock.x,rock.z),a:rock.rot});
  return out;
}
const obstacleGrids=new WeakMap();
export function obstructed(map, obstacles, x,z, feet) {
  if(map.accessible && !map.accessible(x,z))return true;
  if(Math.abs(x)>map.SIZE.w/2-2 || Math.abs(z)>map.SIZE.d/2-2) return true;
  if(!obstacleGrids.has(obstacles)) {
    const grid=new Map();
    for(const o of obstacles) {
      const r=Math.hypot(o.w,o.d)/2+.3;
      for(let i=Math.floor((o.x-r)/8);i<=Math.floor((o.x+r)/8);i++) for(let j=Math.floor((o.z-r)/8);j<=Math.floor((o.z+r)/8);j++) {
        const key=`${i}:${j}`;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(o);
      }
    }
    obstacleGrids.set(obstacles,grid);
  }
  const nearby=obstacleGrids.get(obstacles).get(`${Math.floor(x/8)}:${Math.floor(z/8)}`)||[];
  return nearby.some(o=>{
    const dx=x-o.x,dz=z-o.z,c=Math.cos(o.a),s=Math.sin(o.a);
    return Math.abs(c*dx-s*dz)<o.w/2+.28 && Math.abs(s*dx+c*dz)<o.d/2+.28 && feet<map.height(o.x,o.z)+o.h;
  });
}

/**
 * Borde al que Ewan puede agarrarse: el obstáculo que tiene delante (a `reach` metros en la dirección `heading`).
 * Devuelve la altura de arriba, el punto del borde (donde cuelga, pegado a la pared), el punto de arriba donde
 * termina parado y hacia dónde mira la pared; o null si no hay pared delante.
 */
export function ledgeAhead(map, obstacles, x, z, heading, reach = .55) {
  const px = x + Math.sin(heading) * reach, pz = z + Math.cos(heading) * reach;
  let best = null;
  for (const o of obstacles) {
    const dx = px - o.x, dz = pz - o.z, c = Math.cos(o.a), s = Math.sin(o.a);
    const lx = c * dx - s * dz, lz = s * dx + c * dz;
    if (Math.abs(lx) > o.w / 2 + .28 || Math.abs(lz) > o.d / 2 + .28) continue;
    const top = map.height(o.x, o.z) + o.h;
    // Cara de la pared más cercana a Ewan (en el espacio del obstáculo).
    const ex = c * (x - o.x) - s * (z - o.z), ez = s * (x - o.x) + c * (z - o.z);
    const onX = Math.abs(ex) / (o.w / 2) > Math.abs(ez) / (o.d / 2);
    const nx = onX ? Math.sign(ex) : 0, nz = onX ? 0 : Math.sign(ez);
    const face = onX ? [nx * (o.w / 2 + .3), Math.max(-o.d / 2 + .3, Math.min(o.d / 2 - .3, ez))]
                     : [Math.max(-o.w / 2 + .3, Math.min(o.w / 2 - .3, ex)), nz * (o.d / 2 + .3)];
    const inner = onX ? [nx * (o.w / 2 - .45), face[1]] : [face[0], nz * (o.d / 2 - .45)];
    const world = ([u, v]) => [o.x + c * u + s * v, o.z - s * u + c * v];
    const [hx, hz] = world(face), [ix, iz] = world(inner);
    const out = { top, hangX: hx, hangZ: hz, topX: ix, topZ: iz, faceHeading: Math.atan2(ix - hx, iz - hz) };
    if (!best || top < best.top) best = out;
  }
  return best;
}
