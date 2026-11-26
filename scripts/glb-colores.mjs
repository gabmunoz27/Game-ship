// Convierte un .glb con textura de color en uno sin textura: cada cara toma el color promedio de su parte de la
// textura y lo guarda como color de vértice. Queda el mismo edificio con caras planas de color, como el resto del
// mundo, y el archivo pesa una fracción. Conserva nodos, nombres y "extras" (faroles LUZ_*, humo FX_*).
//
//   node scripts/glb-colores.mjs entrada.glb salida.glb
//   node scripts/glb-colores.mjs carpeta-de-entrada carpeta-de-salida     (todos los .glb de la carpeta)
//
// Solo macOS: usa `sips` para leer la imagen (lo trae el sistema).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

const SIZE = 1024;   // lado de la textura al muestrear (el promedio por cara no necesita más)

function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: no es un .glb`);
  const jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString());
  const bin = b.subarray(20 + jl + 8, 20 + jl + 8 + b.readUInt32LE(20 + jl));
  return { json, bin };
}

/** Lee un accesor como arreglo plano de números (float, o enteros normalizados si lo dice el accesor). */
function accessor(glb, i) {
  const a = glb.json.accessors[i], v = glb.json.bufferViews[a.bufferView];
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
  const stride = v.byteStride || n * T.BYTES_PER_ELEMENT, base = (v.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Float64Array(a.count * n), dv = new DataView(glb.bin.buffer, glb.bin.byteOffset);
  const get = { 5126: o => dv.getFloat32(o, true), 5125: o => dv.getUint32(o, true), 5123: o => dv.getUint16(o, true), 5121: o => dv.getUint8(o) }[a.componentType];
  const norm = a.normalized ? { 5123: 65535, 5121: 255 }[a.componentType] : 1;
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = get(base + k * stride + c * T.BYTES_PER_ELEMENT) / norm;
  return out;
}

/** Imagen incrustada → píxeles RGB (sRGB 0..255), vía BMP de `sips`. */
function readImage(glb, imageIndex) {
  const img = glb.json.images[imageIndex], v = glb.json.bufferViews[img.bufferView];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glb-colores-'));
  const src = path.join(dir, 'tex' + (img.mimeType === 'image/jpeg' ? '.jpg' : '.png')), bmp = path.join(dir, 'tex.bmp');
  fs.writeFileSync(src, glb.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
  execFileSync('sips', ['-s', 'format', 'bmp', '-z', String(SIZE), String(SIZE), src, '--out', bmp], { stdio: 'ignore' });
  const b = fs.readFileSync(bmp);
  fs.rmSync(dir, { recursive: true, force: true });
  const off = b.readUInt32LE(10), w = b.readInt32LE(18), h0 = b.readInt32LE(22), bpp = b.readUInt16LE(28);
  const h = Math.abs(h0), Bpp = bpp / 8, row = Math.ceil(w * Bpp / 4) * 4, px = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const sy = h0 > 0 ? h - 1 - y : y;                          // BMP guarda de abajo hacia arriba
    for (let x = 0; x < w; x++) {
      const o = off + sy * row + x * Bpp, d = (y * w + x) * 3;
      px[d] = b[o + 2]; px[d + 1] = b[o + 1]; px[d + 2] = b[o];
    }
  }
  return { w, h, px };
}

const toLinear = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const fract = x => x - Math.floor(x);
// Puntos de muestreo dentro del triángulo (coordenadas baricéntricas): centro y seis más hacia vértices y lados.
const SAMPLES = [[1/3, 1/3], [.6, .2], [.2, .6], [.2, .2], [.45, .45], [.1, .45], [.45, .1]];

function convert(input, output) {
  const glb = readGlb(input), J = glb.json;
  const chunks = [], views = [], accs = [];
  let byteLength = 0;
  const push = (typed, n, type, componentType, extra = {}) => {
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    views.push({ buffer: 0, byteOffset: byteLength, byteLength: buf.length, target: 34962 });
    chunks.push(buf); byteLength += buf.length;
    const pad = (4 - byteLength % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); byteLength += pad; }
    accs.push({ bufferView: views.length - 1, componentType, count: typed.length / n, type, ...extra });
    return accs.length - 1;
  };
  const images = {};
  const textureOf = m => m?.pbrMetallicRoughness?.baseColorTexture?.index;
  const meshes = J.meshes.map(mesh => ({
    name: mesh.name,
    primitives: mesh.primitives.map(p => {
      const pos = accessor(glb, p.attributes.POSITION);
      const idx = p.indices != null ? accessor(glb, p.indices) : Float64Array.from({ length: pos.length / 3 }, (_, i) => i);
      const tris = idx.length / 3, out = new Float32Array(tris * 9);
      let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < idx.length; i++) for (let c = 0; c < 3; c++) {
        const v = pos[idx[i] * 3 + c]; out[i * 3 + c] = v; mn[c] = Math.min(mn[c], v); mx[c] = Math.max(mx[c], v);
      }
      const attributes = { POSITION: push(out, 3, 'VEC3', 5126, { min: mn, max: mx }) };
      const tex = textureOf(J.materials[p.material]);
      if (tex != null && p.attributes.TEXCOORD_0 != null) {
        const src = J.textures[tex].source, img = images[src] ??= readImage(glb, src);
        const uv = accessor(glb, p.attributes.TEXCOORD_0), col = new Uint16Array(tris * 3 * 4);
        for (let t = 0; t < tris; t++) {
          const [a, b, c] = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
          let r = 0, g = 0, bl = 0;
          for (const [wa, wb] of SAMPLES) {
            const wc = 1 - wa - wb;
            const u = fract(uv[a * 2] * wa + uv[b * 2] * wb + uv[c * 2] * wc), v = fract(uv[a * 2 + 1] * wa + uv[b * 2 + 1] * wb + uv[c * 2 + 1] * wc);
            const x = Math.min(img.w - 1, Math.floor(u * img.w)), y = Math.min(img.h - 1, Math.floor(v * img.h)), o = (y * img.w + x) * 3;
            r += toLinear(img.px[o]); g += toLinear(img.px[o + 1]); bl += toLinear(img.px[o + 2]);
          }
          for (let k = 0; k < 3; k++) {
            const o = (t * 3 + k) * 4;
            col[o] = Math.round(r / SAMPLES.length * 65535); col[o + 1] = Math.round(g / SAMPLES.length * 65535);
            col[o + 2] = Math.round(bl / SAMPLES.length * 65535); col[o + 3] = 65535;
          }
        }
        attributes.COLOR_0 = push(col, 4, 'VEC4', 5123, { normalized: true });
      }
      return { attributes, material: p.material };
    })
  }));
  // Materiales: el texturado pasa a mate blanco (lo pintan los colores de vértice); los demás (luces) quedan igual.
  const materials = J.materials.map(m => textureOf(m) == null ? m : {
    name: m.name, doubleSided: m.doubleSided, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .9 }
  });
  const used = new Set(materials.flatMap(m => Object.keys(m.extensions || {})));
  const json = {
    asset: { version: '2.0', generator: 'glb-colores (Loch Morag)' },
    scene: J.scene ?? 0, scenes: J.scenes, nodes: J.nodes, meshes, materials,
    accessors: accs, bufferViews: views, buffers: [{ byteLength }],
    ...(used.size ? { extensionsUsed: [...used] } : {})
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
  const bin = Buffer.concat(chunks), total = 12 + 8 + js.length + 8 + bin.length;
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8);
  const h1 = Buffer.alloc(8); h1.writeUInt32LE(js.length, 0); h1.writeUInt32LE(0x4e4f534a, 4);
  const h2 = Buffer.alloc(8); h2.writeUInt32LE(bin.length, 0); h2.writeUInt32LE(0x004e4942, 4);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, Buffer.concat([head, h1, js, h2, bin]));
  console.log(`${path.basename(input)} → ${path.relative(process.cwd(), output)}  ${(fs.statSync(input).size / 1e6).toFixed(1)} MB → ${(total / 1e6).toFixed(2)} MB`);
}

const [src, dst] = process.argv.slice(2);
if (!src || !dst) { console.log('Uso: node scripts/glb-colores.mjs entrada(.glb|carpeta) salida(.glb|carpeta)'); process.exit(1); }
if (fs.statSync(src).isDirectory()) {
  for (const f of fs.readdirSync(src).filter(f => f.toLowerCase().endsWith('.glb'))) convert(path.join(src, f), path.join(dst, f));
} else convert(src, dst);
