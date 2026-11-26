import { on } from '../core/events.js';
import * as THREE from 'three';
import { mapOf } from '../maps/index.js';
import { createWaterReflection } from './waterReflection.js';
// Agua pintada: profundidad, espuma, sombras y reflejos suaves que se ondulan con el viento.
const uniforms = { uDepth: { value: null }, uTime: { value: 0 }, uWind: { value: 1 }, uSky: { value: new THREE.Color('#8bb8d9') } };
export default {
  id: 'water', label: 'Agua',
  init(ctx) {
    let enabled = true;
    try { enabled = localStorage.getItem('lm-water-reflections') !== 'off'; } catch {}
    ctx.graphics = { ...ctx.graphics, reflections: enabled };
    on('graphics:reflections', ({ enabled }) => {
      ctx.graphics.reflections = !!enabled;
      try { localStorage.setItem('lm-water-reflections', enabled ? 'on' : 'off'); } catch {}
    });
  },
  build(ctx) {
    const { SIZE, height } = mapOf(ctx.state);
    const W = 512, H = 400, data = new Uint8Array(W * H * 4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = -SIZE.w / 2 + (i + .5) / W * SIZE.w, z = -SIZE.d / 2 + (j + .5) / H * SIZE.d;
      data[(j * W + i) * 4] = Math.max(0, Math.min(255, -height(x, z) / 8 * 255)); data[(j * W + i) * 4 + 3] = 255;
    }
    const depth = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    depth.magFilter = depth.minFilter = THREE.LinearFilter; depth.needsUpdate = true; uniforms.uDepth.value = depth;
    // Malla subdividida y facetada: las olas mueven los vértices en la tarjeta gráfica (sin costo en el procesador).
    const mat = new THREE.MeshLambertMaterial({ transparent: true, flatShading: true });
    const cell = ctx.mobile ? 5 : 2.5;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE.w, SIZE.d, Math.round(SIZE.w / cell), Math.round(SIZE.d / cell)).rotateX(-Math.PI / 2), mat);
    mesh.name = 'Agua con reflejos';
    const reflection = createWaterReflection(mesh, () => ctx.graphics.reflections);
    mat.addEventListener('dispose', () => depth.dispose());
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uniforms, reflection);
      sh.vertexShader = 'uniform mat4 uReflectionMatrix; uniform sampler2D uDepth; uniform float uTime; uniform float uWind; uniform float uReflectionEnabled; varying vec4 vReflection; varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 wp=(modelMatrix*vec4(transformed,1.)).xyz;
        float wdep=texture2D(uDepth,vec2((wp.x+${(SIZE.w / 2).toFixed(1)})/${SIZE.w.toFixed(1)},(wp.z+${(SIZE.d / 2).toFixed(1)})/${SIZE.d.toFixed(1)})).r*8.;
        // Olas suaves: más altas mar adentro, casi quietas en la orilla. Con reflejos se achican (un tercio),
        // para que el reflejo no se rompa en los facetados.
        float wave=sin(wp.x*.35+uTime*1.1)+sin(wp.z*.28-uTime*.9)+.5*sin((wp.x+wp.z)*.5+uTime*1.7);
        transformed.y+=wave*.045*uWind*smoothstep(.2,1.6,wdep)*mix(1.,.35,uReflectionEnabled);
        vW=(modelMatrix*vec4(transformed,1.)).xyz;
        // El reflejo se proyecta desde el plano quieto del agua (y no desde la ola): así no se desgarra.
        vReflection=uReflectionMatrix*vec4(wp.x,0.,wp.z,1.);`);
      sh.fragmentShader = `uniform sampler2D uDepth;uniform sampler2D uReflection;
        uniform float uReflectionEnabled;uniform float uTime;uniform float uWind;uniform vec3 uSky;varying vec3 vW;varying vec4 vReflection;
        float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
        ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 uvw=vec2((vW.x+${(SIZE.w / 2).toFixed(1)})/${SIZE.w.toFixed(1)},(vW.z+${(SIZE.d / 2).toFixed(1)})/${SIZE.d.toFixed(1)});
        float dep=texture2D(uDepth,uvw).r*8.;
        float n=vn(vW.xz*.35+uTime*.12);
        vec3 col=mix(vec3(.30,.67,.64),vec3(.07,.36,.51),smoothstep(0.,2.4,dep));
        col=mix(col,vec3(.03,.18,.33),smoothstep(2.,6.,dep));
        float rip=smoothstep(.74,.78,vn(vec2(vW.x*.3+uTime*.07,vW.z*1.7)+n));
        col+=rip*.03*smoothstep(.8,2.,dep);
        // Espuma blanca donde el agua tiene menos de 0,45 de profundidad (orilla), con un borde que respira.
        float edge=.39+.03*sin(uTime*1.2+n*6.);
        float foam=1.-smoothstep(edge,.45,dep);
        float ring=1.-smoothstep(0.,.09,abs(dep-(1.05+.3*sin(uTime*.7+n*5.))));
        foam=max(foam,ring*step(.5,n)*.75);
        // Fresnel: mirando el agua de costado se ve más cielo; mirando hacia abajo, más fondo.
        float fres=pow(1.-clamp(dot(normalize(cameraPosition-vW),vec3(0.,1.,0.)),0.,1.),3.);
        col=mix(col,uSky,fres*.5*smoothstep(.3,1.2,dep));
        col=mix(col,vec3(.92,.95,.93),foam);
        diffuseColor.rgb=col;
        diffuseColor.a=max(mix(.42,.95,smoothstep(0.,3.2,dep)),foam);`)
        .replace('#include <opaque_fragment>', `
        vec2 reflectionUV=vReflection.xy/vReflection.w;
        vec2 ripple=vec2(sin(vW.z*1.5+uTime*1.1+n*3.),cos(vW.x*.9+uTime*.8));
        reflectionUV+=ripple*vec2(.0018,.0009)*uWind;
        vec4 reflected=texture2D(uReflection,clamp(reflectionUV,vec2(.001),vec2(.999)));
        float inBounds=step(0.,reflectionUV.x)*step(reflectionUV.x,1.)*step(0.,reflectionUV.y)*step(reflectionUV.y,1.);
        float reflectionAmount=uReflectionEnabled*.36*smoothstep(.2,1.5,dep)*(1.-foam)*inBounds;
        outgoingLight=mix(outgoingLight,reflected.rgb/max(reflected.a,.0001),reflectionAmount*reflected.a);
        #include <opaque_fragment>`);
    };
    mesh.receiveShadow = true; ctx.world.add(mesh);
  },
  update(ctx) { uniforms.uTime.value = ctx.time; uniforms.uWind.value = ctx.wind || 1; if (ctx.scene.background?.isColor) uniforms.uSky.value.copy(ctx.scene.background); }
};
