// Aligera un .glb con texturas: cada imagen pasa a JPEG de 1024 px (o el lado que se pida). La geometría, los
// nodos, los materiales y los "extras" quedan igual. Una textura de 2048 px en PNG pesa ~5 MB; así, ~0,3 MB.
//
//   node scripts/glb-textura.mjs entrada.glb salida.glb [lado=1024] [calidad=82]
//
// Solo macOS: usa `sips` (lo trae el sistema).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

const [input, output, side = '1024', quality = '82'] = process.argv.slice(2);
if (!input || !output) { console.log('Uso: node scripts/glb-textura.mjs entrada.glb salida.glb [lado] [calidad]'); process.exit(1); }

const b = fs.readFileSync(input);
if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${input}: no es un .glb`);
const jl = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + jl).toString());
const bin = b.subarray(20 + jl + 8, 20 + jl + 8 + b.readUInt32LE(20 + jl));
const view = i => { const v = J.bufferViews[i]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };

// Imágenes nuevas, por bufferView.
const replaced = new Map(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glb-textura-'));
(J.images || []).forEach((img, i) => {
  if (img.bufferView == null) return;
  const src = path.join(dir, `${i}${img.mimeType === 'image/jpeg' ? '.jpg' : '.png'}`), out = path.join(dir, `${i}.jpg`);
  fs.writeFileSync(src, view(img.bufferView));
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', quality, '-Z', side, src, '--out', out], { stdio: 'ignore' });
  replaced.set(img.bufferView, fs.readFileSync(out));
  img.mimeType = 'image/jpeg';
});
fs.rmSync(dir, { recursive: true, force: true });

// Se rearma el binario con cada bufferView en orden (alineado a 4 bytes).
const chunks = [];
let length = 0;
J.bufferViews.forEach((v, i) => {
  const data = replaced.get(i) ?? view(i);
  v.byteOffset = length; v.byteLength = data.length;
  chunks.push(data); length += data.length;
  const pad = (4 - length % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); length += pad; }
});
J.buffers = [{ byteLength: length }];
let js = Buffer.from(JSON.stringify(J));
js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
const body = Buffer.concat(chunks), total = 12 + 8 + js.length + 8 + body.length;
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8);
const h1 = Buffer.alloc(8); h1.writeUInt32LE(js.length, 0); h1.writeUInt32LE(0x4e4f534a, 4);
const h2 = Buffer.alloc(8); h2.writeUInt32LE(body.length, 0); h2.writeUInt32LE(0x004e4942, 4);
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, Buffer.concat([head, h1, js, h2, body]));
console.log(`${path.basename(input)} → ${output}  ${(b.length / 1e6).toFixed(1)} MB → ${(total / 1e6).toFixed(2)} MB`);
