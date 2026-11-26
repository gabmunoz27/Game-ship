# Interiores sin pantalla de carga — la Taberna de Puerto Marea

Instrucciones para Claude Code (VS Code). Guárdalas en `docs/INTERIORES-TABERNA.md` y pídele: *"Lee docs/INTERIORES-TABERNA.md y AGENTS.md y haz la Fase 1, paso por paso, corriendo `npm run verify` después de cada paso."*

---

## 0. Qué queremos

Que Ewan pueda **entrar caminando a la Taberna** de Puerto Marea sin telón ni carga, como en las versiones modernas de Ocarina of Time. La puerta se abre al acercarse, se ve el interior desde afuera y la cámara en tercera persona sigue a Ewan adentro sin atravesar muros ni techo. Puede subir la escalera a la galería del fondo.

Es un **prototipo con un solo edificio**. Si funciona, el mismo sistema sirve después para el Mercado, el Almacén y las casas.

## 1. Reglas (de `AGENTS.md`, no negociables)

- `src/maps/` y `src/sim/` son matemática pura: **no importan Three.js ni leen `.glb`**. La colisión, los pisos y los límites de cámara del interior viven en `src/maps/interiors/taberna.js`, no en el modelo.
- `src/world/` solo dibuja. Abrir la puerta es **visual**: el paso por el hueco lo decide la colisión (`maps/`), no la puerta.
- Un módulo, un archivo, una responsabilidad. Los módulos nuevos se registran en la lista de `src/main.js` y en la tabla de `PLAN.md`.
- `npm run verify` antes y después de cada paso; tiene que decir "Todo en orden."
- Un commit por paso, con mensaje en español.

## 2. Archivos que ya están hechos (desde Blender)

Los entrega Aithana. Están en su Mac, en `~/Pueblo_GLB/interiores/`:

| Archivo | Dónde va en el proyecto |
|---|---|
| `Taberna.glb` (11,6 MB, dos texturas de 2048 px) | `node scripts/glb-textura.mjs ~/Pueblo_GLB/interiores/Taberna.glb public/models/pueblo/Taberna.glb`. Reemplaza al actual. Si el script solo aligera una textura, extiéndelo para que procese todas las imágenes del archivo. |
| `taberna.js` | `src/maps/interiors/taberna.js`, tal cual. Es generado: no se edita a mano. |

### 2.1 El modelo `Taberna.glb`

- **Misma planta y mismo origen** que el actual: la caja medida es `minX -6.38, maxX 6.3, minZ -3.87, maxZ 5.15, h 9.84`. Coincide con `BUILDINGS.Taberna` de `src/maps/puertoMarea.js`, así que **no se toca** ni la planta ni la colocación (`SPECIALS`). La puerta mira a **+Z local**.
- Muros de 30 cm con el **hueco real** de la puerta doble (centro `x 0, z 4.4`, ancho 1,3 m, alto 2,4 m). El suelo interior está a `y 0.15` (un escalón sobre el umbral).
- Nodos del archivo:

| Nodo | Qué es | `userData` (extras) |
|---|---|---|
| `Taberna_Exterior` | Cascarón, techos, entramado, chimenea, letrero, barriles. Es la raíz; los demás cuelgan de él | — |
| `INTERIOR` | Pisos, barra, estantes, chimenea interior, mesas, escalera, galería, vigas y cielo de tablas | — |
| `PUERTA_Izq`, `PUERTA_Der` | Cada hoja, malla con **el origen en la bisagra**. Abren hacia adentro (−Z) | `{ puerta: true, abre: 1 (Izq) / -1 (Der), angulo: 1.75 }`. Ángulo abierto = `abre * angulo` sobre `rotation.y` |
| `Taberna_Luces` | Vidrios de ventanas (`EXP_VidrioCalido`), faroles y fuego (`EXP_LuzFaro`), emisivos | `{ emisivo: true, bloom: true }` |
| `LUZ_Farol_Izq`, `LUZ_Farol_Der` | Faroles de la puerta, como antes | `{ solo_noche: true, color, intensidad, alcance, parpadeo }` |
| `LUZ_Interior_1..3` | Faroles colgantes del salón | `{ interior: true, solo_noche: false, color: '#FFB060', intensidad: 2.5, alcance: 7 }` |
| `LUZ_Interior_Hogar` | Fuego de la chimenea | `{ interior: true, solo_noche: false, color: '#FF8A3D', intensidad: 3, alcance: 6, parpadeo: true }` |
| `NPC_Tabernero` | Detrás de la barra | `{ mira: 0 }` |
| `TABLON_Encargos` | Frente al tablón de encargos (muro del frente, por dentro) | `{ interactivo: 'encargos' }` |
| `ENTRADA_Taberna` | Justo adentro de la puerta | `{ entrada: true }` |
| `FX_Humo_Chimenea` | Como antes | `{ efecto: 'humo', densidad: 0.5 }` |

Ya no existe `LUZ_InteriorTaberna`; lo reemplazan los `LUZ_Interior_*`.

### 2.2 Los datos `taberna.js`

Coordenadas **locales del modelo** en ejes de Three.js (x a la derecha, z hacia la puerta, y arriba; y = 0 en la base del modelo). El archivo trae comentado su formato. Resumen:

- `solids`: cajas `{x, z, w, d, h, a, n}`, mismo formato que los obstáculos de `maps/exploration.js` (`a` = giro propio, `n` = nombre para depurar). Son muros, chimenea, barra, hogar, mesas y barandas.
  - **Clave:** `'tras la barra'` (h 1,15) bloquea desde el salón el espacio bajo la galería. Así la galería es caminable sin cambiar la lógica de alturas: nadie camina por debajo de ella.
- `floors`: pisos caminables `{x, z, w, d, y}`. La escalera es una rampa: `rampa: { eje: 'z', desde: 1.3, hasta: -1.4, y0: 0.15, y1: 2.8 }`, donde la altura va de `y0` (en `z = desde`) a `y1` (en `z = hasta`). La galería es un piso a `y 2.8`.
- `inside`: **lista** de rectángulos que cuentan como adentro (salón y vestíbulo).
- `camera`: **lista** de cajas donde puede ir la cámara estando adentro, una por rectángulo de `inside`.
- `door`: `{x: 0, z: 4.4, w: 1.3, open: 2.6}`, centro del umbral y distancia a la que se abre.
- `spots`: `tabernero`, `entrada` y `tablon`, con `heading` en la convención de `explorer` (0 mira a +Z; `x += sin(h)`, `z += cos(h)`).

## 3. Fase 1: entrar, recorrer, subir a la galería y salir

### Paso 1. Registro de interiores (`src/maps/`)

- Copia `taberna.js` a `src/maps/interiors/taberna.js`. Crea `src/maps/interiors/index.js` con `export const INTERIORS = { Taberna: taberna }` y dos helpers puros:
  - `toModel(b, x, z)`: con `dx = x - b.x`, `dz = z - b.z`, `c = cos(b.yaw)`, `s = sin(b.yaw)`, devuelve `[c*dx - s*dz, s*dx + c*dz]`.
  - `toWorld(b, lx, lz)`: devuelve `[b.x + c*lx + s*lz, b.z - s*lx + c*lz]`, la misma rotación que `m.rotation.y = b.yaw` en `world/puertoMarea.js`.
  - **Ojo:** el origen del modelo es `b.x / b.z`, **no** `b.cx / b.cz` (ese es el centro de la planta). Los arma `tryBuilding()` en `maps/puertoMarea.js`. Las alturas del interior se suman a `b.y`.
- En `maps/puertoMarea.js`, exporta `interiorAt(map, x, z)`. Devuelve `{ b, def, lx, lz, zone }` si `(x, z)` cae en algún rectángulo de `def.inside`, con `zone` = índice del rectángulo; si no, `null`. Usa `villageLayout(map).buildings`, que ya está en caché.

### Paso 2. Colisión: muros en lugar de bloque sólido

- En `villageObstacles(map)` de `src/maps/puertoMarea.js`, hoy cada edificio empuja **una caja sólida**. Si `INTERIORS[b.kind]` existe, empuja en su lugar cada caja de `def.solids` pasada a mundo: `[x, z] = toWorld(b, s.x, s.z)`, `a = b.yaw + s.a`, mismo `w, d, h`.
- Así el hueco de la puerta queda libre y Ewan entra caminando sin cambiar nada en `sim/exploration.js`.
- Trepar (`ledgeAhead`): las mesas (0,82 m) y la barra se podrán trepar. Está bien. Muros y barandas superan `CLIMB.reachMax`.

### Paso 3. Pisos interiores, escalera y galería

- En `surface()` de `src/maps/exploration.js`, si `interiorAt` da un edificio, recorre `def.floors` en coordenadas del modelo. Para cada piso que contenga el punto:
  - con `y`: altura `b.y + y`;
  - con `rampa`: `t = clamp((lz - desde) / (hasta - desde), 0, 1)` y altura `b.y + y0 + t * (y1 - y0)`.
- Toma **la más alta** de los pisos que contienen el punto, `max` con la altura actual, y `deck: true`. Funciona sin saber la altura de Ewan porque bajo la galería y al costado de la escalera ya hay sólidos.
- Revisa en `sim/exploration.js` (líneas ~99-100, el cálculo de `rise`) que el escalón permitido deje subir la rampa (24 cm por cada 25 cm) y el escalón de 15 cm del umbral.

### Paso 4. Cámara adentro (`src/world/scene.js`)

- Ya existe el caso `if (mapOf(s).indoor) { …clamp a SIZE… }`. Agrega el del interior de un edificio: si Ewan camina y `interiorAt(map, ewan.x, ewan.z)` no es `null`:
  1. Pasa `pose.position` a coordenadas del modelo con `toModel`.
  2. Limita x y z a `def.camera[zone]`, y la altura a `b.y + minY … b.y + maxY`.
  3. Vuelve a mundo con `toWorld`.
- **Suavizado:** al cruzar la puerta o pasar del vestíbulo al salón, la cámara no debe saltar. Guarda un `insideBlend` de 0 a 1 con `THREE.MathUtils.damp` (≈ 0,35 s) y mezcla entre la posición libre y la limitada. Al cambiar de zona, interpola también la caja.
- Adentro, acorta la distancia: `walkDistance` efectivo × 0,85, sin pisar el valor que el jugador eligió con la rueda.
- No hace falta ocultar techo ni muros: con la cámara dentro de la caja, quedan detrás.

### Paso 5. Puertas que se abren (`src/world/doors.js`, módulo nuevo)

- Forma `{ id: 'doors', label: 'Puertas', build(ctx), update(ctx, dt) }`. Para enterarse de los edificios cargados, agrega en `world/puertoMarea.js`, junto al `emit('lanterns:refresh')` de `loadBuilding`, un `emit('building:loaded', { b, root: m })`.
- En cada edificio cargado busca las mallas con `userData.puerta`. Guarda su `rotation.y` cerrada y el punto de la puerta en mundo: `toWorld(b, def.door.x, def.door.z)`.
- En `update`: si Ewan está a menos de `def.door.open` m, el objetivo es `userData.abre * userData.angulo`; si no, 0. Aplica `rotation.y = damp(actual, objetivo, k, dt)` con `k = 6` al abrir y `k = 3` al cerrar, para que se sienta pesada.
- Sonido opcional: si hay un sfx de madera en `data/sounds.js`, dispáralo al empezar a abrir. Si no, deja un `TODO` y anótalo en `public/sfx/LEEME.md`.

### Paso 6. Luces de adentro (`src/world/buildingModels.js`)

- Hoy `loadBuilding` solo crea bombilla para los `LUZ_*` con `solo_noche` (y el haz para `haz_giratorio`). Agrega el caso `interior: true`: bombilla con un material propio **siempre encendido** (un clon de `lamp` con emisivo fijo), para que `lanterns.js` la cuente y le asigne una de sus 4 luces reales cuando Ewan está cerca. Para `parpadeo: true` (el hogar), varía la intensidad de esa luz con un ruido suave.
- En `prepare()`, las mallas emisivas pasan a `windowLight`, que de día está apagado. Mientras Ewan esté dentro de un interior, el emisivo de ese edificio debe verse encendido. Lo más simple: en `updateBuildings`, si `interiorAt` da la Taberna, forzar su material a encendido. No cambies los materiales del `.glb`.
- Adentro el sol no entra. Si el salón se ve plano u oscuro, ajusta solo en `daylight.js` / `skyLight.js` con una regla clara ("dentro de un interior, hemi × 0,6"). La textura ya trae la oclusión pintada.

### Paso 7. Comprobaciones (`verify/`)

Agrégalas en `verify/interiors.js` y regístralo en `verify/suites.js`:

1. `toModel(toWorld(p)) ≈ p` para varios giros (ida y vuelta).
2. `bounds` de `taberna.js` coincide con `BUILDINGS.Taberna` (±0,1 m).
3. El centro del hueco de la puerta **no** está obstruido; el centro de cada muro **sí**.
4. Caminar en línea recta desde 3 m afuera del umbral hasta el centro del salón: ningún paso obstruido.
5. Subir: los puntos sobre la rampa dan alturas crecientes de 0,15 a 2,8, y la galería da `b.y + 2.8`.
6. El espacio bajo la galería (por ejemplo `lz = -2.05`) está obstruido desde el suelo y **no** desde la galería (pies a 2,8).
7. `interiorAt` es `null` afuera (incluido el costado del cuerpo saliente, `lx = 3.5, lz = 3.6`) y no es `null` en salón y vestíbulo.
8. Para poses de cámara simuladas, la posición limitada cae dentro de la caja de su zona y debajo de `maxY`.

### Paso 8. Documentación

- `PLAN.md`: fila nueva "Interiores (Taberna)" con su estado, y `world/doors.js` en la tabla.
- `AGENTS.md`, en "Dónde cambiar cada cosa": "Interior de un edificio (colisión, pisos, cámara, puerta)" → `src/maps/interiors/`, `maps/puertoMarea.js` (`interiorAt`), `world/doors.js`, `world/buildingModels.js`.

### Cómo probarlo

`npm run dev` y abre `?sinIntro&villa=portDun`. Desembarca con **E** y camina a la taberna (frente a la plaza). Comprueba:

- La puerta se abre al acercarte y se ve el interior desde afuera.
- Entras sin chocar con el marco.
- La cámara no atraviesa muros ni techo, y al salir vuelve suave a la cámara normal.
- Subes la escalera hasta la galería, no te caes por la baranda y no puedes meterte detrás de la barra.
- De noche (`&franja=2`) los faroles de adentro y el fuego iluminan.
- `npm run verify` dice "Todo en orden."

## 4. Después (no en esta fase)

- **Tabernero:** cargar a un NPC en `spots.tabernero` y abrir el diálogo de la taberna al acercarse.
- **Tablón de encargos:** que acercarse a `spots.tablon` abra la pestaña de encargos del muelle (`ui/dockPanel.js`).
- **Otros edificios:** Mercado y Almacén con el mismo contrato. Se modelan en Blender y se genera su `<edificio>.js`.

## 5. Qué NO hacer

- No leer el `.glb` desde `maps/` ni `sim/`.
- No ocultar el edificio entero ni cambiar de mapa al entrar: la gracia es que es continuo.
- No tocar `BUILDINGS.Taberna` ni la colocación (`SPECIALS`).
- No meter reglas en `world/doors.js` (nada de "la puerta bloquea el paso"): la colisión ya deja el hueco libre.
- No editar `src/maps/interiors/taberna.js` a mano. Si algo no calza, se corrige en Blender y se regenera.
