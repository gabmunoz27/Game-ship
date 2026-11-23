# Voces

Generadas con [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (modelo de voz de código abierto, licencia Apache 2.0: se puede usar en un juego comercial) mediante `tools/voices/generate.py`, que lee los textos de `src/data/intro.js`.

| Personaje | Voz de Kokoro |
|---|---|
| Narrador | `em_santa` (más lenta) |
| Ewan | `em_alex` |
| Mairead | `ef_dora` |

Para cambiar una línea: edita el texto en `src/data/intro.js` y vuelve a generar (ver el comentario al principio de `tools/voices/generate.py`). Para cambiar la voz de un personaje, edita `CAST` en ese mismo archivo. Si más adelante se graban voces reales o se usa otro servicio, basta con reemplazar los `.m4a` con el mismo nombre.
