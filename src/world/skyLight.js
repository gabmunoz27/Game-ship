import * as THREE from 'three';
// Luz rebotada del cielo y del suelo para los materiales mate (MeshStandardMaterial): se hornea un mapa de entorno
// con PMREM a partir de un cielo de tres colores (cenit, horizonte, suelo) y va a scene.environment con poca fuerza.
// Es barato (una esfera) y se vuelve a hornear cuando cambian los colores del cielo (mañana, tarde, noche).
const INTENSITY = .35;
let pmrem = null, skyScene = null, skyMat = null, current = null, key = '';

function build(renderer) {
  pmrem = new THREE.PMREMGenerator(renderer);
  skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; varying vec3 vDir;
      void main(){ float y = vDir.y;
        vec3 c = y > 0. ? mix(horizon, top, pow(y, .6)) : mix(horizon, ground, pow(-y, .35));
        gl_FragColor = vec4(c, 1.); }`
  });
  skyScene = new THREE.Scene();
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), skyMat));
}

/** Hornea (o vuelve a hornear) el entorno con estos colores. Si no cambiaron, no hace nada. */
export function bakeSkyLight(renderer, scene, sky, horizon, ground) {
  const k = [sky, horizon, ground].map(c => c.getHexString()).join();
  if (k === key) return;
  if (!pmrem) build(renderer);
  key = k;
  skyMat.uniforms.top.value.copy(sky); skyMat.uniforms.horizon.value.copy(horizon); skyMat.uniforms.ground.value.copy(ground);
  const next = pmrem.fromScene(skyScene, 0, .1, 100);
  scene.environment = next.texture; scene.environmentIntensity = INTENSITY;
  current?.dispose(); current = next;
}
