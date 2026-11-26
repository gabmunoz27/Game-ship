import * as THREE from 'three';
import room from '../maps/testRoom.js';
export default {
  id:'testRoom',label:'Cuarto de pruebas',
  build(ctx) {
    const box=(x,y,z,w,h,d,color)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color}));
      mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;ctx.world.add(mesh);return mesh;
    };
    box(0,-.2,0,24,.4,20,'#787b78');
    // Techo a 6,4 m: subido a los bloques de 2,8 m (trepando), la cabeza no lo atraviesa.
    box(0,6.4,0,24,.3,20,'#89999a');
    box(0,3.1,-10,24,6.2,.5,'#3f6364');
    box(0,3.1,10,24,6.2,.5,'#3f6364');
    box(-12,3.1,0,.5,6.2,20,'#647779');
    box(12,3.1,0,.5,6.2,20,'#647779');
    const grid=new THREE.GridHelper(24,24,'#b7c7bc','#919e97');grid.position.y=.012;grid.scale.z=20/24;ctx.world.add(grid);
    room.pedestrianObstacles.forEach((b,i)=>box(b.x,b.h/2,b.z,b.w,b.h,b.d,i<3?'#d6b371':'#687f8d'));
    // Marcas de salida y carril libre para comparar caminar y correr.
    const start=new THREE.Mesh(new THREE.RingGeometry(.7,.85,40),new THREE.MeshBasicMaterial({color:'#80dbc9',side:THREE.DoubleSide}));
    start.rotation.x=-Math.PI/2;start.position.set(0,.025,6);ctx.world.add(start);
    for(let z=-7;z<8;z+=2)box(-8,.02,z,.12,.02,1,'#e4d499');
    const fill=new THREE.PointLight('#fff1d2',100,25,2);fill.position.set(-4,3.7,2);ctx.world.add(fill);
    ctx.scene.background=new THREE.Color('#a7bbbf');ctx.lights.hemi.intensity=2;
    ctx.cam.yaw=Math.PI;ctx.cam.pitch=0;ctx.cam.walkDistance=3.6;
  }
};
