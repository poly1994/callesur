# Calle Sur – Bahía Palma (3D)

Juego original de acción arcade en **3D con la cámara detrás de Rico Palma**, para el teléfono o la compu, desde el navegador.
Ciudad tropical tipo Miami con playa, carros, peatones, 5 misiones, policía con estrellas (1–5, arrestado/hospital), dinero, minimapa y 9 trucos.
Español por defecto, botón para inglés. Funciona sin internet (service worker + manifest). Para mayores: acción arcade, sin sangre.
Juego original: no usa nombres, logos, música, personajes ni archivos de ningún otro juego.

## Controles
- **Teléfono:** joystick a la izquierda (arriba = adelante, relativo a la cámara); botones 🚗 Entrar/Salir, 🛑 Freno, ⤴ Salto (con BRINCOTE). Arrastrar el dedo en la pantalla = mirar alrededor.
- **Compu:** WASD / flechas, Shift = correr, F/Enter = entrar/salir del carro, Espacio = freno, arrastrar el mouse = mirar, Esc = pausa. Los trucos se escriben mientras juegas.

## Ajustes (⏸)
- **Calidad: alta / baja.** Alta = sombras 2048, bloom, más tráfico y distancia. Baja = sin bloom, sombras 1024, menos carros/gente, menos distancia. Por defecto: baja en teléfono, alta en compu. Se guarda.
- **Hora: atardecer / día.** NOCHECITA cambia a noche (ventanas y faroles prendidos, faros, sirenas, bloom).

## Trucos
DINERITO (+$50,000) · SANITO (salud y chaleco) · TRANQUILO (quita estrellas) · ATRAPAME (5 estrellas) ·
RELAMPAGO (súper carro) · CAMARALENTA (cámara lenta) · BRINCOTE (súper salto) · TANQUE (carro indestructible) · NOCHECITA (noche/día)

## Archivos
- index.html, styles.css, i18n.js (ES/EN), game.js (simulación, misiones, policía, HUD, guardado), render3d.js (todo el 3D), sw.js, manifest.json, iconos
- vendor/three/ — three.js 0.187.0 local (sin CDN): build + addons usados (GLTFLoader, KTX2Loader + transcoder basis, meshopt, UltraHDRLoader, SkeletonUtils, BufferGeometryUtils, EffectComposer/bloom)
- assets3d/models (GLB), assets3d/skies (cielos UltraHDR), assets3d/img (texturas webp propias), assets3d/LICENSES.json
- art/rico-title.webp, art/rico-hud.webp — arte de Rico para la portada y el HUD
- art3d/build3d.py — genera fachadas, mapas de ventanas de noche, camisa floral de Rico, uniforme de policía, palmeras
- tests/run.mjs — pruebas 3D en Chrome sin pantalla + 6 fotos y stats.json en shots/ (`node tests/run.mjs`); tests/run2d.mjs = pruebas de la versión 2D
- tools/gen_sw.py — regenera la lista de archivos del service worker; tools/ no se publica
- Respaldo 2D completo: /workspace/city-game-2d-backup/

## Licencias
- **three.js** — MIT License © three.js authors (https://github.com/mrdoob/three.js). Copia en vendor/three/LICENSE.
- **Modelos 3D y cielos** de tevy.dev — todos **CC0 1.0 (dominio público)**:
- Casual Walker (model) — CC0 1.0 — https://tevy.dev/models/casual-walker
- Dog Walker (model) — CC0 1.0 — https://tevy.dev/models/dog-walker
- Hiker (model) — CC0 1.0 — https://tevy.dev/models/hiker
- Cyclist (model) — CC0 1.0 — https://tevy.dev/models/cyclist
- Race Marshal (model) — CC0 1.0 — https://tevy.dev/models/race-marshal
- Five-Door Hatchback (model) — CC0 1.0 — https://tevy.dev/models/hatchback
- Family Estate Car (model) — CC0 1.0 — https://tevy.dev/models/estate-car
- Mid-Size SUV (model) — CC0 1.0 — https://tevy.dev/models/suv
- Muscle Car (model) — CC0 1.0 — https://tevy.dev/models/muscle-car
- Crew-Cab Pickup (model) — CC0 1.0 — https://tevy.dev/models/pickup-truck
- Classic 1970s Coupe (model) — CC0 1.0 — https://tevy.dev/models/classic-coupe
- City Taxi (model) — CC0 1.0 — https://tevy.dev/models/city-taxi
- Yellow Taxi Cab (model) — CC0 1.0 — https://tevy.dev/models/yellow-taxi
- Police Patrol Car (model) — CC0 1.0 — https://tevy.dev/models/police-car
- High-Roof Delivery Van (model) — CC0 1.0 — https://tevy.dev/models/delivery-van
- Mid-Engine Supercar (model) — CC0 1.0 — https://tevy.dev/models/supercar
- Rally Car (model) — CC0 1.0 — https://tevy.dev/models/rally-car
- Family Sedan (model) — CC0 1.0 — https://tevy.dev/models/family-sedan
- Multi-Storey Car Park (model) — CC0 1.0 — https://tevy.dev/models/parking-garage
- Hospital Building (model) — CC0 1.0 — https://tevy.dev/models/hospital-building
- Police Station (model) — CC0 1.0 — https://tevy.dev/models/police-station
- Glass Tower Crown (model) — CC0 1.0 — https://tevy.dev/models/glass-tower-crown
- Glass Tower Office Floor (model) — CC0 1.0 — https://tevy.dev/models/glass-tower-office-floor
- Glass Tower Lobby Floor (model) — CC0 1.0 — https://tevy.dev/models/glass-tower-lobby-floor
- City Street Lamp (model) — CC0 1.0 — https://tevy.dev/models/city-street-lamp
- Traffic Light (model) — CC0 1.0 — https://tevy.dev/models/traffic-light
- Park Bench (model) — CC0 1.0 — https://tevy.dev/models/park-bench
- Beach Umbrella (model) — CC0 1.0 — https://tevy.dev/models/beach-umbrella
- Sun Lounger (model) — CC0 1.0 — https://tevy.dev/models/sun-lounger
- Lifeguard Tower (model) — CC0 1.0 — https://tevy.dev/models/lifeguard-tower
- Bird of Paradise Plant (model) — CC0 1.0 — https://tevy.dev/models/bird-of-paradise-plant
- Golden Hour (sky) — CC0 1.0 — https://tevy.dev/skies/golden-hour
- Scattered Cumulus (sky) — CC0 1.0 — https://tevy.dev/skies/scattered-cumulus
- Moonlit Night (sky) — CC0 1.0 — https://tevy.dev/skies/moonlit-night
- **Texturas propias** (fachadas, ventanas de noche, camisa floral de Rico, uniforme, hojas/tronco de palma, asfalto, banqueta, pasto, arena, mar, grava) y el arte de Rico: generadas para este proyecto, originales, sin marcas ni logos.
- Los carros no tienen logos ni marcas.

## Publicar (solo con el OK de Oscar)
Subir el contenido de /workspace/city-game-web/ tal cual a cualquier hosting estático (p. ej. GitHub Pages). No está publicado.
