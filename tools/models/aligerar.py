# Aligera un .glb: saca las texturas PNG, las achica y las pasa a JPEG con `sips` (macOS) y arma un .glb nuevo.
# No toca la forma, el esqueleto ni las animaciones. Solo usa Python y herramientas que trae macOS.
# Uso: python3 aligerar.py entrada.glb salida.glb [tamaño_max=1024] [calidad_jpeg=82]
import json, os, struct, subprocess, sys, tempfile
src, dst = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
quality = sys.argv[4] if len(sys.argv) > 4 else '82'
data = open(src, 'rb').read()
jlen = struct.unpack('<I', data[12:16])[0]
g = json.loads(data[20:20 + jlen])
bin_start = 20 + jlen + 8
blob = data[bin_start:bin_start + struct.unpack('<I', data[20 + jlen:24 + jlen])[0]]
views = g['bufferViews']
image_views = {img['bufferView']: i for i, img in enumerate(g.get('images', []))}
tmp = tempfile.mkdtemp()
new_blob = bytearray()
for vi, view in enumerate(views):
    chunk = blob[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']]
    if vi in image_views:
        img = g['images'][image_views[vi]]
        # el mapa de metal/rugosidad se queda en PNG (canales exactos); el color y el normal pasan a JPEG
        keep_png = 'metallic' in (img.get('name') or '')
        p_in = os.path.join(tmp, f'{vi}.png'); open(p_in, 'wb').write(chunk)
        before = subprocess.run(['sips', '-g', 'pixelWidth', p_in], capture_output=True, text=True).stdout.split()[-1]
        p_out = os.path.join(tmp, f'{vi}.out.' + ('png' if keep_png else 'jpg'))
        args = ['sips', '-Z', str(size), p_in, '--out', p_out]
        if not keep_png: args[1:1] = ['-s', 'format', 'jpeg', '-s', 'formatOptions', quality]
        subprocess.run(args, check=True, capture_output=True)
        chunk = open(p_out, 'rb').read()
        if not keep_png: img['mimeType'] = 'image/jpeg'
        print(f"  {img.get('name')}: {before}px → {size}px, {view['byteLength']/1e6:.2f} MB → {len(chunk)/1e6:.2f} MB")
    while len(new_blob) % 4: new_blob.append(0)
    view['byteOffset'] = len(new_blob); view['byteLength'] = len(chunk)
    new_blob += chunk
while len(new_blob) % 4: new_blob.append(0)
g['buffers'][0]['byteLength'] = len(new_blob)
js = json.dumps(g, separators=(',', ':')).encode()
js += b' ' * ((4 - len(js) % 4) % 4)
out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(new_blob))
out += struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(new_blob), b'BIN\x00') + bytes(new_blob)
open(dst, 'wb').write(out)
print(f'{os.path.getsize(src)/1e6:.1f} MB → {len(out)/1e6:.1f} MB: {dst}')
