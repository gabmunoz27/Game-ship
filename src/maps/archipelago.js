import { defineMap } from './shared.js';
// Mismo eje que el atlas: oeste a la izquierda y norte arriba. Unidades del mundo.
const regions = [
  ['bosque',17,27,62,48,'glenmore','forest'],['marea',32,37,50,35,'portDun','forest'],
  ['interior',14,53,62,44,'achnacarn','forest'],['bahia',16,68,58,35,'strathlinn','forest'],
  ['nevados',43,15,60,34,null,'snow'],['glacial',68,18,53,30,null,'ice'],['cristal',88,17,58,38,null,'crystal'],
  ['doradas',54,34,63,32,null,'autumn'],['brumoso',76,35,55,30,null,'mist'],['carmesi',88,50,54,31,null,'red'],
  ['estelar',62,52,47,30,null,'crystal'],['faros',39,58,48,31,null,'forest'],['lavanda',85,65,55,31,null,'lavender'],
  ['esmeralda',61,73,45,27,null,'tropical'],['rio',37,79,52,32,null,'autumn'],['ruinas',67,85,49,27,null,'ruins'],['dunas',88,85,60,35,null,'desert']
].map(([id,u,v,rx,rz,village,biome])=>({id,x:(u-50)*9,z:(v-50)*5.2,rx,rz,village,biome,locked:!village}));
const distance=(r,x,z)=>(1-Math.hypot((x-r.x)/r.rx,(z-r.z)/r.rz))*Math.min(r.rx,r.rz);
const shoreDist=(x,z)=>Math.max(...regions.map(r=>distance(r,x,z)));
const waterfront=[{kind:'walkway',u:-19,v:.2,width:38,depth:1.5}];
for(const [i,u] of [-19,-29,-37].entries()) {
  const v=-3.5+i*.5;waterfront.push({kind:'pier',u,v,width:1.45,depth:9});
  for(const side of [-1,1])waterfront.push({kind:'boat',u:u+side*1.9,v:v-1,width:1.65,depth:4.4+.45*i,side});
}
waterfront.push({kind:'pier',u:-24,v:-8.8,width:1.5,depth:18.5},{kind:'boat',rig:'queche',u:-20.7,v:-15.4,width:4.6,depth:12.5,side:1});
const ports=regions.filter(r=>r.village).map(r=>({village:r.village,shore:[r.x+r.rx,r.z],normal:[-1,0],custom:r.village!=='portDun',...(r.village==='portDun'?{waterfront}:{})}));
const home=ports.find(p=>p.village==='portDun');
const map=defineMap({id:'archipelago',name:'Archipiélago de las Mareas',size:{w:900,d:520},shoreDist,regions,ports,exits:[],spawns:{inicio:{x:home.shore[0]+22,z:home.shore[1]-7,heading:Math.PI}}});
// Las costas cerradas se ven, pero su perímetro no permite entrar ni con barco ni a nado.
map.lockedRegion=(x,z)=>regions.find(r=>r.locked&&Math.hypot((x-r.x)/(r.rx+12),(z-r.z)/(r.rz+12))<1);
map.accessible=(x,z)=>Math.abs(x)<map.SIZE.w/2-4 && Math.abs(z)<map.SIZE.d/2-4 && !map.lockedRegion(x,z);
const water=map.navigable;map.navigable=(x,z)=>map.accessible(x,z)&&water(x,z);
map.regionAt=(x,z)=>regions.reduce((best,r)=>distance(r,x,z)>distance(best,x,z)?r:best,regions[0]);
export default map;
