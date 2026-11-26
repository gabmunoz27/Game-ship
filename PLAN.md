# PLAN — Loch Morag

Este archivo es el centro del proyecto: dice qué módulos existen, de qué se encarga cada uno, cuáles están hechos y en qué orden se construye lo que falta. El diseño del juego está en `docs/GDD.md` y `docs/PARCHE-v1.1.md` (donde se contradicen, manda el parche); aquí está cómo se programa.

## Cómo está organizado

```
src/
  main.js      Conecta los módulos. No contiene reglas del juego.
  core/        Piezas base: eventos, estado de la partida, registro de módulos.
  data/        Contenido del GDD como datos: mercancías, villas, mejoras. Sin lógica.
  maps/        La forma de cada mapa, en matemática pura. maps/index.js es el registro; shared.js arma cada mapa con defineMap().
  sim/         Las reglas del juego: tiempo, bodega, comercio, navegación, travesías.
  world/       Lo que se ve en 3D (Three.js): terreno, agua, barco, cámara.
  ui/          Lo que se ve en HTML: marcador, avisos, panel del muelle.
verify/        Comprobaciones automáticas de las reglas.
docs/          GDD.md y PARCHE-v1.1.md: tus documentos de diseño.
```

## Las cinco reglas

1. **Las reglas del juego no saben que existe la pantalla.** Nada en `sim/`, `data/`, `maps/` ni `core/` importa Three.js ni toca la página. Por eso se pueden comprobar solas, sin abrir el navegador.
2. **La pantalla no decide nada.** `world/` y `ui/` leen el estado y piden acciones a `sim/` (comprar, atracar, trazar rumbo). Nunca cambian monedas, carga o tiempo por su cuenta.
3. **Un módulo, un archivo, una responsabilidad.** Si el agua se ve mal, el problema está en `world/water.js` y en ningún otro lado.
4. **Los módulos no se llaman entre sí: se avisan.** Usan eventos (`dock:entered`, `trade:done`, `time:changed`). Agregar un módulo nuevo no obliga a editar los existentes.
5. **Todo lo que se guarda vive en un solo objeto.** `core/state.js` es JSON puro, así que guardar partida es escribir ese objeto.

## Qué pasa cuando algo falla

- Cada módulo arranca y se actualiza aislado. Si uno lanza un error, se apaga solo, aparece con ✗ en la lista de módulos (tecla **M** dentro del juego) y el resto sigue funcionando.
- Para apagar un módulo a mano mientras se arregla, se comenta su línea en la lista de `src/main.js`.
- `npm run verify` comprueba las reglas del juego en un par de segundos. Se corre antes y después de cada cambio: si algo que funcionaba se rompe, dice qué módulo y qué regla.

## Módulos

Estado: ✓ hecho y comprobado · ◐ provisional · ○ pendiente.

| Módulo | Archivo | Diseño | Estado |
|---|---|---|---|
| Eventos | `core/events.js` | — | ✓ |
| Estado de la partida | `core/state.js` | Parche 2.A | ✓ (guardado local al ocultar o salir, carga al abrir la partida normal) |
| Registro de módulos | `core/systems.js` | — | ✓ |
| Mercancías y fórmula de precios | `data/goods.js` | Parche 2.B | ✓ Acto I; las del Acto II son provisionales |
| Objetos de historia | `data/items.js` | Parche 1.B | ✓ |
| Villas | `data/villages.js` | Parche 1.B | ✓ Mapa 1; Mapa 2 provisional (precios y Confianza a equilibrar) |
| Mejoras | `data/upgrades.js` | Parche 1.A | ✓ Casco Reforzado; las otras tres, solo datos |
| Encargos | `data/quests.js` | Parche 3 | ✓ Arenque para Glenmore y La Carta sin Entregar |
| Registro de mapas | `maps/index.js`, `maps/shared.js` | GDD 4 | ✓ `mapOf(state)` da el mapa activo |
| Mapa Loch Morag | `maps/lochMorag.js` | GDD 4 | ✓ con el Paso de las Piedras |
| Mapa Estrecho de Kyle | `maps/kyle.js` | GDD 4 | ✓ canal con 4 islas, Achnacarn y Strathlinn, vuelta al lago; clima más duro |
| Piezas de pueblo | `world/townKit.js` | — | ✓ casas, puestos, faroles, vecinos y su animación, compartidos por las villas |
| Villa Achnacarn | `world/achnacarn.js` | — | ✓ fragua con fuego y humo, mina con vagoneta, herrero, minero |
| Villa Strathlinn | `world/strathlinn.js` | — | ✓ campos de cebada que se mecen con el viento, ovejas, telar, cordelero |
| Interiores (Taberna) | `maps/interiors/`, `maps/puertoMarea.js` (`interiorAt`), `maps/exploration.js` (pisos), `world/scene.js` (cámara) | docs/INTERIORES-TABERNA.md | ◐ Fase 1 en código y probada (colisión por muros, puerta libre, escalera y galería, cámara limitada); falta el `Taberna.glb` con interior exportado desde Blender para verla |
| Puertas | `world/doors.js` | docs/INTERIORES-TABERNA.md | ◐ abre y cierra las hojas `userData.puerta` al acercarse, con sonido; espera el modelo con puertas |
| Clima | `sim/weather.js`, `world/weather.js`, `ui/weatherChip.js` | GDD 2.D | ✓ cambia cada franja según el mapa; lluvia, niebla, viento; la cebada se moja y vale la mitad |
| Tiempo | `sim/time.js` | GDD 2.D | ✓ incluye la fase continua que usa la luz |
| Barra de bodega | `ui/cargoBar.js` | Parche 2.B | ✓ espacios por peso, suministros y carga mojada |
| Bodega con peso por bien | `sim/cargo.js` | Parche 2.B | ✓ |
| Comercio | `sim/trade.js` | Parche 2.B | ✓ |
| Confianza y niveles | `sim/trust.js` | Parche 2.D | ✓ |
| Navegación | `sim/navigation.js` | GDD 2.A | ✓ sigue rutas; acercamiento al muelle mientras se mantiene pulsado y atraque solo junto al amarre |
| Rutas | `sim/pathfind.js` | — | ✓ A* en grilla + suavizado: rodea islas, cabos y muelles con margen para el casco |
| Travesías | `sim/voyage.js` | Parche 2.C | ✓ el consumo doble por mal tiempo espera al módulo de clima |
| Encargos | `sim/quests.js` | Parche 3 | ✓ |
| Mejoras y astillero | `sim/upgrades.js` | Parche 1.A | ✓ entrega de materiales por partes |
| Actos y salidas del mapa | `sim/acts.js` | Parche 3 | ✓ todas las salidas de cada mapa; cierre del Acto I |
| Clima | `sim/weather.js` | GDD 2.D | ○ |
| Estados de villa (escasez, crisis) | `sim/villages.js` | GDD 2.C | ○ el parche no les da números |
| Estaciones | `sim/seasons.js` | GDD 5 | ○ |
| Cambio de mapa | `sim/travel.js`, `ui/mapTransition.js`, `ui/exitPrompt.js` | GDD 4 | ✓ gasta suministros y una franja (dos sin suministros); el mundo se rearma detrás de un telón |
| Escena, luz y cámara | `world/scene.js` | — | ✓ |
| Terreno, acantilados, rocas, pinos | `world/terrain.js` … | — | ✓ |
| Agua | `world/water.js` | — | ✓ |
| Cinemática de inicio | `data/intro.js`, `sim/intro.js`, `world/intro.js`, `world/ewan.js`, `ui/intro.js` | Prólogo | ✓ |
| Port Dun | `world/portDun.js`, `maps/lochMorag.js` | GDD 4 | ✓ casas de ladrillo y dos plantas, paseo, plaza del ancla, estibadores, cuatro embarcaderos auxiliares y siete botes |
| Villas y muelles | `world/villages.js` | — | ✓ muelles principales |
| Villa Glenmore | `world/glenmore.js` | GDD 4 | ◐ torre, casas, mercado y vecinos animados con geometría provisional |
| Paso de las Piedras | `world/landmarks.js` | GDD 4 | ◐ piedras provisionales |
| Barco | `world/boat.js` | GDD 3 | ✓ "La Arenquera": escora, vela, farol y carga reaccionan al movimiento; muestra el refuerzo del casco |
| Rumbo y estela | `world/courseMarker.js` | — | ✓ |
| Luz del día y la noche | `world/daylight.js` | GDD 2.D | ✓ sol, colores y ventanas encendidas; se desliza al cambiar de franja |
| Clima visual (niebla, lluvia) | `world/atmosphere.js` | GDD 2.D | ○ |
| Avisos de texto | `ui/notices.js` | — | ✓ |
| Contador de monedas | `ui/coins.js` | — | ✓ arriba a la derecha, con el icono de la moneda |
| Iconos | `ui/icons.js`, `assets/coin.png` | — | ✓ mercancías y objetos de historia en el estilo de la moneda |
| Avisos de objetos obtenidos | `ui/pickups.js` | — | ✓ nombre, cantidad e icono al comprar, recibir o vender |
| Encargos en el HUD | `ui/questTracker.js`, `sim/quests.js` | — | ✓ progreso de carga en vivo y plegado persistente |
| Tráfico de Loch Morag | `sim/traffic.js`, `world/traffic.js`, `world/harborBoats.js` | — | ✓ dos circuitos en agua profunda con prioridad para la jugadora |
| Gaviotas | `world/gulls.js` | — | ✓ dos bandadas, posaderos y actividad diurna |
| Rótulo de llegada | `ui/villageLabel.js` | — | ✓ línea que se dibuja y nombre y zoom suave dentro del radio de cada villa, con histéresis |
| Panel del muelle | `ui/dockPanel.js` | GDD 6 | ✓ botón de acercamiento mantenido, atraque y tres pestañas |
| Cierre de acto | `ui/actEnd.js` | Parche 3 | ✓ |
| Sonido | `audio/sfx.js`, `audio/synth.js`, `sim/sound.js`, `data/sounds.js` | — | ✓ barco, clima, villas en estéreo y eventos. Mezcla y escucha de prueba en el panel F2 |

## Orden de construcción

Primero un tramo corto del juego completo de principio a fin; después se ensancha.

1. ~~**Acto I jugable en Loch Morag.**~~ Hecho: los tres criterios de terminado del parche se cumplen y `npm run verify` lo juega entero en cada corrida.
2. **Guardar partida** y pulir el Acto I: más diálogo, el Mapa del Atajo con algún uso.
3. **El viaje pesa.** Clima (viento, niebla, lluvia) con su parte visual, desgaste y reparación del casco.
4. **Arte propio.** Barco, casas y personajes desde Blender (.glb) en lugar de los provisionales.
5. **Mapa 2.** Ya están las villas y el clima. Faltan encargos propios del Estrecho, el efecto de la Vela mayor y el límite de navegar de noche sin Linterna.
6. **Estaciones y Mapa 3.**

## Cómo se agrega un módulo

1. Si trae contenido nuevo, primero los datos en `data/`.
2. Las reglas en `sim/`, como funciones que reciben el estado.
3. Sus comprobaciones en `verify/suites.js`, y `npm run verify`.
4. Lo visual en `world/` o `ui/`, con la forma `{ id, label, init(ctx), update(ctx, dt) }`.
5. Una línea en la lista de `src/main.js` y una fila en la tabla de este archivo.

## Probar la luz sin esperar

Abre el juego con `?franja=0` (Mañana), `?franja=1` (Tarde) o `?franja=2` (Noche) al final de la dirección, por ejemplo `http://localhost:5173/?franja=2`.

Con `?villa=glenmore` (o `?villa=portDun`) la partida abre frente a ese muelle. Con `?mapa=kyle` abre en el Estrecho (`?mapa=kyle&villa=achnacarn` frente a ese muelle). Con `?clima=lluvia` (o `niebla`, `nublado`, `viento-en-contra`) abre con ese clima. Con `?debug` el juego queda en la consola como `window.game`. Se combinan: `?villa=glenmore&franja=2`.

## Decisiones de diseño por cerrar

El parche v1.1 resolvió precios, herramientas, hierro, consumo y Confianza. Queda esto:

- **Los materiales del casco no caben en la bodega.** 4 de roble (8 espacios) más 3 de resina son 11, y la bodega tiene 10. Hoy se resuelve dejando materiales en el astillero por partes. Alternativa: bajar el roble a 3.
- **Quién da los Clavos de Hierro Viejo.** El punto 1.A dice Mairead; el punto 3 dice Callum al recibir la carta. Está programado el punto 3.
- **El Mapa del Atajo.** El punto 2.D lo lista como misión de Glenmore con Confianza 20; el punto 3 lo da como premio de la carta. Está programado el punto 3, y el mapa todavía no hace nada.
- **Sobra dinero.** En la ruta de prueba el acto se cierra en 12 travesías con 329 monedas de sobra. Lo que frena es la Confianza de Port Dun, no las monedas.
- **Precios que el parche no fija.** Vender donde nadie lo necesita (80 % del base) y revender en el puerto productor (50 %).
- **Qué cuesta pasar la noche.** Hoy es gratis y solo avanza el día; su sentido real depende de clima, estados de villa y estaciones. Opción preferida: que el mundo avance mientras duermes.
- **Día, franja y casco mientras navegas.** La bodega tiene barra propia. El casco se consulta en el panel del muelle.
- **Estados de villa.** Abastecida, Escasez y Crisis siguen en el GDD pero sin números.

## Cómo se agrega un mapa

1. Crea `src/maps/<nombre>.js` con `defineMap({ id, name, size, shoreDist, ports, exits, spawns })`. Solo hace falta la forma (`shoreDist`: negativa en el agua, positiva en tierra); la altura, las playas, el agua navegable y los puntos de la orilla salen solos.
2. Súmalo a `MAPS` en `src/maps/index.js`.
3. Conecta una salida de otro mapa con `to: '<id>'` y `spawn: '<llegada>'`.
4. `npm run verify` comprueba que cada llegada y cada muelle estén en el agua, que cada salida lleve a una llegada que existe y que desde cada llegada se pueda ir por agua a todo.

Los módulos de `world/` que dependen del mapa se arman en `build(ctx)` dentro de `ctx.world`; al cruzar se vacía y se vuelve a armar. Un módulo nuevo de ese tipo solo tiene que usar `build` en vez de `init`.

## Decisiones del Acto II que tomé yo (cámbialas en los datos si no te convencen)

- **Nombres.** Achnacarn ("el campo del montón de piedras"): herreros y mina de cobre, con Fergus el herrero. Strathlinn ("el valle de la cascada"): cebada, ovejas y cuerda, con Ishbel la tejedora.
- **Qué produce y qué necesita cada una.** Achnacarn produce hierro, clavos de cobre y herramientas; necesita turba, arenque y roble. Strathlinn produce cebada, lana y cuerda; necesita sal y herramientas. Así el lago le vende al Estrecho y el Estrecho comercia consigo mismo.
- **Mejoras.** La Bodega cubierta se instala en Achnacarn (120 monedas, Confianza 40) y la Vela mayor en Strathlinn (90, Confianza 40). La Linterna de proa todavía no tiene astillero.
- **Clima.** Lago: 55 % despejado, 25 % nublado, 14 % lluvia, 6 % niebla. Estrecho: 35 / 25 / 22 / 10, más 8 % de viento en contra. Lluvia, niebla y viento duplican el gasto de suministros.
- **Carga mojada.** Con lluvia, la cebada que viaja sin Bodega cubierta se moja y vale la mitad. Lo mojado se vende primero.
- **Nadie compra todavía la cebada a buen precio:** la destilería es del Mapa 3.

## Vista de desarrollador

Para ver todo sin jugar hasta ahí. Se abre con **F2** (o º), tocando el contador de monedas o agregando `?dev` a la dirección.

- **Ir a:** salta a cualquier villa, salida o llegada de cualquier mapa.
- **Cámara:** vista general del mapa, cámara libre (arrastrar para recorrer, rueda o pellizco para acercar, el barco no se mueve), volver al barco y ocultar la interfaz para capturas.
- **Hora del día y clima:** cambian al instante.
- **Velocidad del juego:** ×1, ×3 u ×8.
- **Barco y bodega:** monedas, carga, mojar la carga, vaciar la bodega y poner o quitar cualquier mejora.
- **Confianza:** fija el nivel de cada villa del mapa (Forastero, Conocido, Aliado, Patrón).
- **Ver eventos:** el rótulo de llegada, el cierre del Acto I, el telón al cruzar de mapa, un aviso de objeto obtenido y el estado de los módulos.

Todo pasa por `sim/dev.js` (con sus pruebas); el cajón es `ui/devPanel.js`. Para quitarlo de una versión pública basta con sacar `devPanel` de la lista de `main.js`.

## Música

- **Piezas:** `src/data/music.js` lista 3 por mapa, con título y archivo. Los MP3 van en `public/music/` (ver el LEEME de esa carpeta).
- **Orden:** `sim/music.js` elige la siguiente sin repetir la última y prefiere las que llevan más tiempo sin sonar. Entre pieza y pieza hay entre 40 y 90 segundos de silencio.
- **Reproductor:** `audio/music.js` arranca con el primer toque o tecla (los navegadores no dejan antes), funde la música al cruzar de mapa y se pausa si la pestaña queda oculta. Los MP3 se decodifican con Web Audio para que suenen en iPhone.
- **Mientras falte un MP3,** `audio/sketch.js` toca un boceto de esa pieza hecho en código, con la escala, el tempo y la voz anotados en los datos.
- **Botón de sonido:** junto al clima, silencia música y efectos y recuerda la elección. La vista de desarrollador muestra qué suena y permite saltar a otra pieza.
- **Más adelante:** a cada pieza se le puede poner `weather: ['lluvia']` o `slots: [2]` (noche) para que solo suene con ese clima o a esa hora. Ya está probado.

## Inicio del Acto I

La partida nueva abre en Port Dun por la mañana. Ver o saltar la cinemática activa «Arenque para Glenmore» y carga dos arenques. Callum paga 25 monedas. Glenmore concede los 15 puntos habituales de un encargo y Port Dun suma 10 por el favor a Mairead. Esto habilita la carta al regresar con suministros.

La partida normal se guarda al ocultar o cerrar la página una vez terminado el prólogo. Las partidas anteriores continúan su historia. Las direcciones de prueba abren partidas independientes. `?intro` fuerza la escena, `?sinIntro` permite jugar directamente. El botón del panel F2 abre la escena en otra pestaña.

El prólogo usa nueve grabaciones opcionales y dos retratos transparentes. El guion vincula cada línea con su archivo y cada personaje con su placa. La simulación sigue el reloj de Web Audio durante la voz y espera un segundo al final de cada narración. Sin grabación usa los tiempos originales. Ewan comparte figura entre muelle y timón.

Ewan y Mairead usan sus modelos de `public/models/ewan.glb` y `public/models/Mairead.glb`. Comparten las poses Mixamo de reposo y conversación en `world/characterModel.js`; cada figura tiene su propio esqueleto. Mairead permanece en el muelle y gesticula durante sus líneas. Si un modelo no carga, se conserva su figura de bloques.

## Primera pasada de dirección de arte

El terreno comparte vértices y mezcla musgo, tierra y arena con normales suaves; los acantilados conservan sus planos. La paleta del bosque, roca y agua acompaña la nueva luz de mañana, tarde y noche. `world/finish.js` añade oclusión ambiental de contacto con 16 muestras y resolución limitada a 960 píxeles en el lado mayor, seguida de salida ACES; los buffers de color se limitan a cuatro millones de píxeles; conserva la cámara ortográfica y admite la perspectiva de la introducción. El pase de contacto excluye transparencias y no vuelve a renderizar los reflejos. Esta primera prueba no añade texturas, bloom ni desenfoque.

Los reflejos restauran el viewport del render target activo, sin sustituirlo por el del canvas. Esto evita que el agua se amplíe y tape el puerto cuando el compositor reduce la resolución en pantallas Retina. `verify/waterReflection.js` cubre destinos de distinta resolución, cámara perspectiva, render directo y restauración ante errores.

## Timón, choques y Port Dun

- WASD y flechas: W/arriba avanza, S/abajo retrocede, A/D e izquierda/derecha giran. Espacio acelera (14 frente a 9 unidades/s), con inercia. Pulsar teclas sustituye el rumbo por clic; al soltar frena. F2 o º abre el panel de desarrollador, para dejar D al timón. Los controles se liberan al ocultar la página, abrir paneles, iniciar el prólogo, atracar o cambiar de mapa.
- Arrastrar con botón central desplaza la cámara hasta 18 unidades del barco; al soltar regresa suavemente. La cámara libre del desarrollador conserva su funcionamiento.
- `data/vessels.js` define resistencia y tamaños; `sim/vessels.js` resuelve contactos con cascos orientados y barrido del movimiento. Los botes pequeños tienen 3 bloques, medianos 5 y el queche 8. Un impacto (velocidad mínima 0,7) quita un bloque; el contacto sostenido no vuelve a dañar hasta separarse. Hay frenado y rebote; no se atraviesan barcos. El tráfico cede el paso sin teletransportarse y queda detenido al agotar su casco. Los barcos amarrados conservan su amarre. No hay hundimiento ni daño al barco del jugador en esta primera versión.
- La vida se guarda en `vesselDamage`. `world/vesselDamage.js` dibuja bloques, fisuras, humo y llamas al quedar un tercio o menos de casco. El daño no se reinicia al cambiar de mapa.
- Regresan los verdes vivos, pizarra azulada y agua azul verdosa, manteniendo el suelo suave y la corrección de reflejos. Port Dun añade cercas de jardín, rejas, halos en ventanas y faroles, y cuatro luces cálidas de corto alcance por la noche.


## Exploración a pie y a nado

- E o el botón permite salir del barco; si está atracado, Ewan aparece sobre el muelle. En el lago, sale al agua. E permite subir de nuevo a menos de 5,8 unidades del barco.
- WASD/flechas mueven a Ewan en los ejes de la pantalla; Shift corre (6 frente a 3 unidades/s), Espacio salta con gravedad. El nado comienza automáticamente al pasar a agua profunda (2,5 unidades/s), sin oxígeno ni daño por ahogamiento.
- El barco se detiene mientras exploras; la cámara sigue al personaje y se acerca. El botón central sigue desplazando la cámara dentro del límite cercano. Los viajes entre mapas y el comercio continúan siendo acciones del barco.
- `sim/exploration.js` resuelve locomoción, salto, desembarco y regreso. `maps/exploration.js` describe muelles y obstáculos peatonales: casas principales de las cuatro villas, cercas de Port Dun, troncos y acantilados. Los pequeños adornos no son todos sólidos; los interiores aún no existen.
- `world/explorer.js` muestra una copia independiente de Ewan; `characterModel.js` añade poses de brazadas. `ui/exploration.js` muestra la acción contextual y los controles. La posición se guarda; las teclas pulsadas no se restauran al cargar.
- Pinos y acantilados comparten distribución matemática en `maps/shared.js` para que dibujo y colisión coincidan. La consulta de obstáculos usa celdas espaciales.
- `?aPie&villa=portDun` abre una partida de prueba ya desembarcada, sin alterar el guardado normal; admite las otras villas y `mapa=kyle`.
- Verificación: pruebas de locomoción, diagonal, salto, playa/agua, muelles de ambos mapas, colisiones, límites, regreso, guardado y liberación de controles. Revisadas visualmente las vistas de nado y muelle; la reproducción continua en Safari estuvo limitada por su pausa de pestañas en segundo plano.


## Archipiélago, HUD y acceso móvil (24/11/2026)

- El mapa inicial ahora es `archipelago`: 17 regiones ubicadas según la carta ilustrada. Villa del Bosque, Puerto Marea, Villa Interior y Bahía Comercial están abiertas; las otras 13 tienen terreno y siluetas de edificios visibles, pero un límite de simulación impide entrar en barco, caminando o nadando. Son representaciones iniciales, sin interiores ni comercio en las regiones bloqueadas.
- Los identificadores de las cuatro villas se conservan para mantener encargos y partidas. Las partidas anteriores migran al puerto inicial conservando progreso. Los mapas antiguos siguen disponibles mediante parámetros de prueba. El tráfico móvil de esos mapas y su progresión de salidas no se han adaptado todavía al archipiélago.
- Inventario con I o botón sobre el mapa: monedas, bodega y objetos. Brújula con rumbo, objetivo, hora de franja y día; misiones con adorno dorado. La carta abre únicamente cuatro fichas disponibles, sin viaje instantáneo.
- Primera persona por defecto: WASD/flechas, Espacio para acelerar; botón derecho/central para mirar; V recupera vista exterior. A pie: Shift corre, Espacio salta y E sube/baja del bote.
- Celular: joystick, acelerar/correr, salto y arrastre del paisaje; resolución y terreno reducidos para aligerar GPU. La partida se guarda por navegador, sin sincronización entre dispositivos.
- Copia estática independiente en `exports/Loch-Morag-2026-11-24`; publicación privada gestionada por Sites en `mobile-site`. Ambas carpetas quedan fuera del repositorio principal.
- Verificación: suites de atlas, bloqueo, migración y controles; verify y build. Safari permitió comprobar primer cuadro 3D, inventario y estados del atlas; su animación en segundo plano limita la prueba continua. Falta prueba en un teléfono físico.

Publicación privada completada el 25/11/2026: https://loch-morag-mareas.aithana.chatgpt.site. La copia local incluye Abrir-online.html con el enlace y Abrir-juego.command para servir sus archivos.

## Cámara de tercera persona (25/11/2026)

La vista principal sigue al barco desde atrás a 18 unidades y con elevación para mostrar casco, mástil y vela completos. En formato vertical aumenta la distancia para mantener el encuadre. Al desembarcar sigue a Ewan desde 3,6 unidades, con altura cercana a sus ojos; nadando baja con él. Rueda ajusta distancia, arrastre orbita y V alterna con la panorámica. Se restauran personaje, timonel y vela visibles. Este cambio sustituye la primera persona anterior.

## Banda sonora nueva (25/11/2026)

Se reemplazó el catálogo y la música sintetizada provisional por Tide of Morning, Last Ember of the City y Where the Moonlight Rests, copiadas de Descargas/musica para loch morag. Rotan en todos los mapas con las pausas existentes. La caché usa la ruta de archivo para evitar decodificar cada MP3 por mapa. Si un archivo falla, espera y prueba otra pieza; no vuelve a la música anterior.

## Interruptor de reflejos (25/11/2026)

Botón Reflejos: Sí/No debajo del sonido. Persiste en localStorage por navegador. Apagarlo omite por completo el render adicional de la escena reflejada y pone su mezcla a cero, conservando agua, espuma y movimiento. Las pruebas verifican que no renderiza al apagar y vuelve a hacerlo al activar.

## Cuarto de pruebas (25/11/2026)

Entrada independiente room.html, accesible desde el inventario, sin leer ni escribir la partida. Reutiliza exploración, modelo, cámara y controles táctiles del juego. Sala de 24 × 20 con paredes, carril libre, bloques de 0,3/0,6/0,9 m y dos pilares sólidos. Botón para reiniciar posición y regresar al mundo. No carga agua, archipiélago ni reflejos. El mapa de pruebas se resuelve por getMap pero queda fuera del catálogo de destinos de la campaña.

## Prototipo de combate y animación (25/11/2026)

- Combate habilitado únicamente en room.html: 1 puños, 2 espada, 3 pistola; clic/F ataca hacia la cámara, Q esquiva según el movimiento (hacia atrás si está quieto), R recarga. Hay botones táctiles.
- Vida y resistencia, cadencias, alcance/arco, daño único por ataque, pistola de tres disparos y recarga, bloqueo por obstáculos; esquive con movimiento limitado por colisiones y protección breve. Tres blancos con vida; el rojo avisa con un círculo antes de contraatacar. Fuera de combate se detiene el movimiento; Volver al inicio restaura blancos y jugador. Es una arena de práctica, sin enemigos móviles ni combate naval todavía.
- Reglas en sim/combat.js, valores en data/combat.js, representación y armas geométricas en world/combat.js y combatKit.js, controles en combatInput.js y ui/combat.js. Sonidos cortos sintetizados en audio/combat.js.
- Salto: poses de subida/caída, piernas flexionadas, brazos de equilibrio y amortiguación visual al aterrizar. Nado: brazos y piernas alternan, inclinación progresiva según movimiento y flotación suave. Aplicado al personaje del mundo y la sala, usando el esqueleto existente sin nuevos modelos.
- Pruebas de daño, dirección, alcance, munición, recarga, obstáculos, esquive, contraataque, reinicio y estado JSON. Validación del esqueleto real de Ewan sin texturas: poses finitas de salto/nado/ataques. Safari permite revisar escena e interfaz, pero su pausa en segundo plano limita la revisión continua de animaciones.

## Agarre de espada y slide (25/11/2026)

La espada usa un anclaje compartido con ambas manos mediante IK de dos huesos: guardia, preparación alta, corte diagonal y recuperación. El arma copia ese anclaje y deja de girar independientemente de los brazos. El slide mezcla entrada, postura baja asimétrica y salida, cambia el apoyo lateral según dirección y frena progresivamente durante 0,52 s, conservando solo 0,24 s de protección. Añade trazos breves sobre el suelo. Sigue limitado al combate de la sala, tecla Q.

Pruebas sobre el esqueleto real: ambas manos permanecen a menos de 2,5 cm del anclaje durante las fases; poses finitas, asimetría de piernas y retorno a guardia. Revisión visual de poses estáticas; la pausa de Safari en segundo plano sigue limitando la evaluación continua de la animación.

## Descenso de pendientes (26/11/2026)

Se conserva el contacto con suelo continuo al caminar o correr cuesta abajo, con ajuste limitado por distancia recorrida y altura. Los saltos ascendentes y los bordes altos siguen usando gravedad; bajar una pendiente ya no alterna continuamente entre caminar y caer ni bloquea saltar. La pose de caída real baja los brazos para evitar la silueta en T. Regresión de apoyo y salto a 144/60/30/10 FPS, caída de borde alto y piernas animadas con el esqueleto real.

## Cámara sincronizada y sombras cercanas (26/11/2026)

La cámara se actualiza en lateUpdate después de simulación y representación, eliminando el retraso de un cuadro frente al personaje. En perspectiva se desactiva el SSAO de resolución reducida para evitar halos; permanece la sombra solar. La panorámica conserva sombras de contacto. Prueba de seguimiento con tiempos de cuadro variables.

## Vuelta a Loch Morag (26/11/2026)

- Se quitó el Archipiélago de las Mareas (`src/maps/archipelago.js`, `src/world/regions.js`): era demasiado grande. El juego vuelve a empezar en Loch Morag.
- Todo lo nuevo de Puerto Marea vive ahora en Loch Morag: terreno con colinas, plaza con el ancla, caminos, casas modulares, bosque, faroles, muelle de 6 m con malecón y escalones, cartel de llegada y nombre bajo el minimapa.
- Puerto Marea usa solo los modelos de la autora (public/models/pueblo/, con textura JPEG de 1024 px, 0,5–1,1 MB cada uno): Taberna, Mercado y Almacén al este de la plaza mirando hacia ella; Astillero y Faro en la punta oeste; Ahumadero en la ladera; 13 casas (pescador y comerciante, alternadas) alrededor de la plaza y a lo largo de los caminos. Cada edificio va sobre una explanada del terreno. Ya no hay casas modulares. Pendiente: humo de chimeneas (nodos `FX_Humo_*`), comprobar luces de noche en un equipo real y la cámara a pie pegada a edificios grandes.
- Puerto Marea se corrió un poco por la orilla sur (ángulo −0,8 en vez de −0,55): con el muelle ancho, en el lugar anterior el barco quedaba sin salida.
- Las partidas guardadas en el archipiélago pasan a Loch Morag, frente a Puerto Marea, con monedas, carga, encargos y mejoras.

## Marcha proporcional y faroles despejados (26/11/2026)

Marcha a PLAYER_HEIGHT × 1,7 (2,89 m/s), carrera × 3,2 (5,44 m/s). Inercia exponencial de lambda 10 e integración analítica de distancia, idéntica a 60/120 Hz; giro visual suavizado por el arco más corto. Animaciones con timeScale proporcional a la velocidad medida. FOV de seguimiento pasa gradualmente de 68° a 72° al alcanzar carrera. Los bucles del mundo y sala conservan delta limitado a 0,05 s.

Puerto Marea mide todas las casas completas mediante Box3 preciso antes de colocar accesorios, ampliado 1,2 m; descarta postes y accesorios cuyo volumen lo intersecte. El conjunto de luces también excluye bombillas dentro de esos volúmenes. Pruebas con las casas reales (incluidos anexos) y locomoción a distintas frecuencias.
