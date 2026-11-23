# Genera las voces de la cinemática con Kokoro (código abierto, licencia Apache 2.0: se pueden usar en un juego comercial).
# Lee los textos de src/data/intro.js y escribe public/voices/intro/narr-N.m4a y line-N.m4a.
# Uso (desde tools/voices; la primera vez descarga el modelo en models/, ver CREDITOS de public/voices):
#   UV_CACHE_DIR=.uvenv/cache .uvenv/bin/uv run --no-project --python 3.12 --with kokoro-onnx --with soundfile python generate.py [line-3 ...]
# Modelo: kokoro-v1.0.onnx y voices-v1.0.bin de github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0).
import json, os, re, subprocess, sys
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'voices', 'intro')
MODELS = os.path.join(os.path.dirname(__file__), 'models')
# Voz de Kokoro y velocidad de cada personaje. Voces en español: ef_dora (mujer), em_alex y em_santa (hombres).
CAST = {'Narrador': ('em_santa', .92), 'Ewan': ('em_alex', 1.0), 'Mairead': ('ef_dora', 1.0)}

src = open(os.path.join(ROOT, 'src', 'data', 'intro.js'), encoding='utf8').read()
lines = []
for m in re.finditer(r"\{\s*(?:speaker:\s*'([^']+)',\s*)?text:\s*'((?:[^'\\]|\\.)*)',\s*voice:\s*'voices/intro/([\w-]+)\.m4a'", src):
    lines.append((m[1] or 'Narrador', m[2].replace("\\'", "'"), m[3]))
only = set(sys.argv[1:])
kokoro = Kokoro(os.path.join(MODELS, 'kokoro-v1.0.onnx'), os.path.join(MODELS, 'voices-v1.0.bin'))
os.makedirs(OUT, exist_ok=True)
for speaker, text, name in lines:
    if only and name not in only: continue
    voice, speed = CAST[speaker]
    samples, rate = kokoro.create(text, voice=voice, speed=speed, lang='es')
    wav = os.path.join(OUT, name + '.wav')
    sf.write(wav, samples, rate, subtype='PCM_16')
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', wav, os.path.join(OUT, name + '.m4a')], check=True)
    os.remove(wav)
    print(f'{name}: {speaker} ({voice}) {len(samples) / rate:.1f} s', flush=True)
