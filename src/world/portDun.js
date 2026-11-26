import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mapOf } from '../maps/index.js';
import { fishingBoat } from './harborBoats.js';
import { anchorMonument } from './portStreets.js';
import { villageLayout } from '../maps/puertoMarea.js';
import { person, placePeople, animatePeople, house, lampPost, lightUp, mat, box, cyl, townFrame } from './townKit.js';

let moored = [], workers = [], deckPoint, updateLights;
// Se agrupan las piezas inmóviles por material para dibujar el pueblo en pocas llamadas.
function batch(group) {
  group.updateMatrixWorld(true);
  const materials = new Map(), bulbs = [];
  group.traverse(o => {
    if (!o.isMesh) return;
    // Las bombillas de los faroles quedan sueltas: world/lanterns.js las busca para ponerles halo y luz.
    if (o.material.userData?.lantern) { const b = new THREE.Mesh(o.geometry, o.material); o.matrixWorld.decompose(b.position, b.quaternion, b.scale); bulbs.push(b); return; }
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    if (!materials.has(o.material)) materials.set(o.material, []);
    materials.get(o.material).push(geo);
  });
  group.clear();
  for (const [material, geometries] of materials) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  }
  for (const b of bulbs) group.add(b);
}
export default {
  id: 'portDun', label: 'Puerto pesquero de Port Dun',
  build(ctx) {
    moored = []; workers = []; updateLights = null;
    const map = mapOf(ctx.state), port = map.portOf('portDun');
    if (!port) return;
    const P = townFrame(map,port), town = new THREE.Group();
    const angle = -Math.atan2(port.t[1],port.t[0]);
    function place(mesh,u,v,y) {
      const [x,h,z] = P(u,v);
      mesh.position.set(x,y ?? h,z); mesh.rotation.y = angle; town.add(mesh);
      return mesh;
    }
    // Casas, calles, plaza, árboles y faroles del pueblo: world/puertoMarea.js (a partir de maps/puertoMarea.js).
    // Aquí queda el frente del puerto: el ancla en el centro de la plaza, las cajas, las redes y los muelles
    // (el almacén es un edificio modelado: AlmacenPortuario en maps/puertoMarea.js).
    const L = villageLayout(map);
    if (L) { const a = anchorMonument(); a.position.set(L.plaza.x, L.plaza.y, L.plaza.z); a.rotation.y = angle; town.add(a); }
    for(let j=0;j<7;j++) {
      const u=-14+j*.83;
      place(j%3 ? box(.68,.68,.64,'#a98155') : cyl(.34,.31,.8,8,'#7d563d'),u,1.25,1.05);
    }
    // Una red tendida entre dos postes junto al almacén.
    for(const u of [-15,-11]) place(cyl(.06,.09,2,6,'#614c37'),u,2,1.6);
    for(let j=0;j<=12;j++) place(box(.035,1,.035,'#675a48'),-15+j/3,2,1.85);
    for(let j=0;j<=4;j++) place(box(4,.035,.035,'#675a48'),-13,2,1.35+j*.25);
    // Faroles del paseo: en pilotes del lado del mar, fuera del paso.
    const dy = (port.deckHeight ?? .78) - .78;
    for(const u of [-32,-19,-9]) { place(cyl(.14,.16,2.4,7,'#4f3a2a'),u,-.95,-.3+dy); place(lampPost(),u,-.95,.73+dy+.18); }
    deckPoint = (u,v) => {
      return [port.shore[0]+port.t[0]*u+port.n[0]*v,.78+dy,port.shore[1]+port.t[1]*u+port.n[1]*v];
    };
    const piers = port.waterfront.filter(piece => piece.kind === 'pier');
    for (let i=0; i<5; i++) {
      const pier = piers[i % piers.length], lane = (i%2 ? -.24 : .24);
      const worker = person(['#506b66','#805648','#505c70'][i%3], 'hat');
      const load = i%2 ? cyl(.24,.23,.46,8,'#866443',.12,.81,.25) : box(.49,.4,.43,'#ab8259',0,.77,.28);
      worker.add(load); ctx.world.add(worker);
      workers.push({ m:worker, load, day:true, speed:1.1+i*.05, phase:i*1.4,
        route:[[-9+i*.3,.2+lane],[pier.u+lane,.2+lane],[pier.u+lane,pier.v-pier.depth*.35]] });
    }
    placePeople(workers, deckPoint);
    for (const piece of port.waterfront) {
      const {u,v,width,depth,kind} = piece;
      if (kind === 'boat') {
        const boat = fishingBoat(piece,moored.length);
        const [x,,z] = P(u,v); boat.position.set(x,.07,z); boat.rotation.y=angle; ctx.world.add(boat);
        const ropeEnd = new THREE.Vector3(...P(u-piece.side*(width/2+.44),v-depth*.33));
        ropeEnd.y=.78+dy;
        const ropeStart = new THREE.Vector3(...P(u-piece.side*width*.42,v-depth*.33)); ropeStart.y=.39;
        const cord = new THREE.Line(new THREE.BufferGeometry().setFromPoints([ropeStart,ropeEnd]),new THREE.LineBasicMaterial({color:'#b39872'}));
        ctx.world.add(cord);
        place(cyl(.09,.11,2.2,6,'#604935'),u-piece.side*(width/2+.44),v-depth*.33,-.28);
        boat.userData.damageId = `${ctx.state.map}:${port.village}:${port.waterfront.indexOf(piece)}`;
        moored.push(boat); continue;
      }
      place(box(width,.22,depth,'#89694c'),u,v,.59+dy);
      const along = kind === 'walkway', count = Math.ceil((along?width:depth)/.48);
      for(let j=0;j<count;j++) {
        const k=(j+.5)/count-.5;
        place(box(along?width/count-.025:width,.08,along?depth:depth/count-.025,j%4?'#ac875d':'#97744f'),
          u+(along?k*width:0),v+(along?0:k*depth),.73+dy);
      }
      for(const x of [-1,1]) for(const z of [-1,1]) place(cyl(.13,.15,3+dy,6,'#584334'),u+x*(width/2-.15),v+z*(depth/2-.15),-.56+dy/2);
    }
    batch(town); ctx.world.add(town);
  },
  update(ctx) {
    lightUp(ctx.night); updateLights?.(ctx.night);
    animatePeople(workers, deckPoint, ctx.time, ctx.night);
    moored.forEach((g,i) => {
      const phase=ctx.time*1.35+i*1.7;
      const damage=ctx.state.vesselDamage?.[g.userData.damageId];
      const since=(ctx.state.collisionTime || 0)-(damage?.hitTime ?? -100);
      const recoil=Math.sin(since*14)*Math.exp(-since*4)*.18;
      g.position.y=.08+.055*Math.sin(phase);
      g.rotation.x=.025*Math.sin(phase*.93); g.rotation.z=(damage?.hp===0?.18:0)+recoil+.045*Math.cos(phase);
    });
  }
};
