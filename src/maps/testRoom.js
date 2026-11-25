// Sala aislada de la campaña. Las cajas se comparten entre dibujo y colisión.
const blocks = [
  { x:-5,z:-2,w:2,d:2,h:.3,a:0 },
  { x:-2,z:-2,w:2,d:2,h:.6,a:0 },
  { x:1,z:-2,w:2,d:2,h:.9,a:0 },
  { x:5,z:-3,w:2,d:2,h:2.8,a:0 },
  { x:5,z:2,w:2,d:2,h:2.8,a:0 }
];
const size={w:24,d:20};
export default {
  id:'testRoom',name:'Cuarto de pruebas',indoor:true,size,SIZE:size,
  ports:[],exits:[],spawns:{inicio:{x:0,z:6,heading:-Math.PI/2}},
  height:()=>0,shoreDist:()=>1,navigable:()=>false,portOf:()=>undefined,
  accessible:(x,z)=>Math.abs(x)<11.2&&Math.abs(z)<9.2,
  pedestrianObstacles:blocks,
  explorationSurface(x,z) {
    let y=0;
    for(const b of blocks)if(Math.abs(x-b.x)<=b.w/2&&Math.abs(z-b.z)<=b.d/2)y=Math.max(y,b.h);
    return {y,deck:true,swimming:false};
  }
};
