# Proyecto — MYPAGE (juanma.cc)

Sitio personal / portafolio de Juan Manuel Díaz. Astro (`output: 'hybrid'`) con adaptador Node standalone.

## Despliegue

- **Firebase App Hosting** ya está conectado y escucha los `push` al repositorio: cada push a la rama principal se despliega automáticamente a `juanma.cc`. No hay que ejecutar comandos de deploy manuales.
- **Servidor propio**: el adaptador de Astro va en modo `middleware` y `npm start` ejecuta `server.mjs`, que sirve `dist/client` con los `.br`/`.gz` que genera `scripts/precompress.mjs` (parte de `npm run build`), `ETag` y caché del navegador; lo demás (redirects de `astro.config.mjs`, 404) pasa al manejador de Astro con compresión al vuelo.
- **Caché** (`cacheControl` en `server.mjs`): `/_astro/*` e `/i18n/*` inmutables un año (llevan hash o `?v=`); HTML 1 min fresco y luego se sirve desde caché mientras se revalida (7 días); `/js/` y `/scripts/` 10 min + 7 días; `/font/` 30 días; el resto de `public/` 7 días + 30. Un archivo de `public/` que cambie a menudo debería pasar a `src/` para tener hash.
- Probar en local como en producción: `npm run preview` (compila y arranca `server.mjs`).

## Páginas y destinos (landing / restringir a una página)

- La lista de páginas que alimenta los selectores **"Página de inicio predeterminada"** y **"Restringir a una página"** (modo kiosco) vive en `src/data/destinations.ts`.
- Los **proyectos interactivos** (`src/data/projects.json`) y los **proyectos de desarrollo** (`src/data/built.ts`) se derivan automáticamente; al añadir uno nuevo ahí, aparece solo en los selectores.
- Al crear una **nueva sección de nivel superior** (una página nueva en `src/pages/…`) o un nuevo **juego/herramienta**, hay que añadir su ruta a `destinations.ts` (arrays `SECTIONS`, `GAMES` o `TOOLS`) para que quede disponible como destino.

## Internacionalización (i18n) — soporte obligatorio de traducción

El sitio es **bilingüe (español e inglés)**. El idioma se resuelve con prioridad **web > usuario > español** (el español es el idioma por defecto; ya no se usa el idioma del sistema).

- **El HTML sale en español**: `src/middleware.ts` (`lib/i18n/prerender.ts`) reescribe al compilar cada página con los `data-i18n` y `es.ts`, así que en español no se descarga ningún diccionario.
- **Diccionarios fuera del HTML**: `/i18n/es.js` y `/i18n/en.js` (`src/pages/i18n/[lang].js.ts`), enlazados con `?v=<hash>` y cacheados para siempre. En inglés el de inglés se carga en `<head>` (bloqueante, para cambiar el texto antes de pintar). En español solo se carga (diferido) si la página traduce texto en JavaScript: prop `i18nRuntime` de `MainLayout` (por defecto `true`; las 4 páginas principales usan `false`). `window.__i18nEnsure(lang)` lo carga bajo demanda y `applyLang` lo usa al cambiar de idioma.

**Cada vez que se añada o modifique un texto visible para el usuario, hay que darle soporte de traducción en ambos idiomas.** No dejar cadenas "quemadas" en un solo idioma.

Cómo funciona:

- **Diccionarios:** `src/data/i18n/en.ts` (define la interfaz `I18n`) y `src/data/i18n/es.ts`. Toda clave nueva debe existir en **los dos** archivos. El contenido dinámico de los proyectos/juegos/herramientas vive bajo el espacio `pd` (project dynamic).
- **HTML estático (`.astro`):** marcar el elemento con `data-i18n="ruta.a.la.clave"` (o `data-i18n-placeholder`, `data-i18n-title`, `data-i18n-aria-label`). En el código fuente el texto por defecto sigue siendo el **inglés**; el middleware lo pasa a español al compilar y `applyLang` (`MainLayout.astro`) lo intercambia en el cliente. Si el valor contiene `<`, se inserta como HTML.
- **Contenido generado por JS** (`public/js/lib/*.js`): usar el puente global `window.i18nGet('clave', 'fallback en inglés')`. Definir un helper local `const t = (k, f) => window.i18nGet ? window.i18nGet('pd.<proyecto>.' + k, f) : f`. Para re-traducir al vuelo, escuchar `window.addEventListener('langchanged', …)` y volver a renderizar la parte afectada.
- **Tarjetas del mosaico y navbar:** los títulos usan `cardTitles.<slug>` y las etiquetas/tags usan `tags.<clave>` (la clave se genera con `tagKey()` de `src/data/i18n/keys.ts`). Al añadir un proyecto/juego/herramienta nuevo, agregar su título en `cardTitles` y sus tags en `tags` (en ambos idiomas).
- **LaTeX:** no traducir la notación matemática. Para prosa/etiquetas que contienen `\(…\)`, `applyLang` dispara un re-render global de KaTeX en `langchanged`, así que sí se pueden traducir (guardar el LaTeX completo en el diccionario, con `\\` escapado en el `.ts`).
- **Diccionarios por página (`i18nExtra`):** `en.ts`/`es.ts` son los diccionarios de todo el sitio, así que el contenido bilingüe muy extenso de un solo proyecto no va ahí. `MainLayout` acepta la prop `i18nExtra={{ ns, en, es }}`, lo incrusta en esa página (`<script type="application/json" id="i18n-extra">`) y lo resuelve bajo `pd.<ns>`; `data-i18n` e `i18nGet` funcionan igual. Lo usa Física Mecánica (`src/data/i18n/mechanics/*.ts`, cada archivo exporta `{ en, es }` con `es: typeof en`, y `MechanicsLayout` envía `common` + el tema actual).
- **Excepciones que se dejan sin traducir a propósito:** nombres propios y términos técnicos (React, Firebase, Turing Machine…), identificadores de código, y el prompt para IA de `TMPrompt.js` (se mantiene en inglés por convención).

## Layout de páginas de Proyectos/Tools/Games — margen lateral y `is:global`

`ProjectLayout.astro`, `ToolLayout.astro` y `GameLayout.astro` envuelven el `<slot />` de cada página en un `<div class="page-shell">` (regla definida una sola vez en `MainLayout.astro`: `max-width: 64rem; margin: 0 auto; padding: 0 1.5rem;`). Esto le da margen lateral automático a **toda** página de proyecto/tool/game — `.contenedor` en sí no tiene padding horizontal.

- **No** añadir `max-width`/`padding` lateral propios en una página nueva; ya lo resuelve el layout compartido.
- Si una página necesita ir a **ancho completo** (p. ej. un lienzo con `position: fixed`/`100vw` como Cross Matrix, o una herramienta muy densa como Turing Machine), usar el modificador `page-shell--wide` (`max-width: none`) en vez de pelear contra el wrapper. Turing Machine ya está exceptuada en `ProjectLayout.astro` (`slug === 'turing-machine'`); seguir el mismo patrón por slug para casos nuevos.
- Los imports de CSS por página (`@import '.../projects-X.css'`, `tools.css`, `games.css`) van en un `<style is:global>` — **nunca** en un `<style>` sin `is:global`. Cada proyecto/juego que crea elementos dinámicamente vía JS (`innerHTML`, `createElement`, `ExtText.createElement`, etc.) los inserta sin el atributo `data-astro-cid-*` que Astro exige para que un `<style>` con scope los alcance; una hoja no-global simplemente no le pega estilo a nada de eso (bug ya encontrado y corregido en sigma-star-enum, regular-expressions, sets, cross-matrix y voice). El CSS compartido (`projects.css`, `tools.css`, `games.css`) ya se importa una sola vez, como global, desde cada layout — las páginas individuales no necesitan volver a importarlo.
- Si un applet/canvas dentro de una página (GeoGebra, SVG, etc.) calcula su tamaño en JS, que lea el `clientWidth` del contenedor (que a su vez tiene su tamaño fijado por CSS, p. ej. `.ggbContainer { width: min(32rem, 100%); aspect-ratio: 1/1; }`) — **nunca** `window.innerWidth`/`innerHeight` en crudo, porque eso ignora el `page-shell` y hace que el widget se salga del contenedor.

## Barra superior (navbar)

- A la izquierda hay un solo control y, junto a él, el nombre de la página actual, sin subetiqueta: las páginas de primer nivel (Proyectos, Scripts, Contacto, Space, Ajustes) muestran el isotipo 2ˣ, que lleva a la portada; las subpáginas (las que pasan `titleHref` al layout) muestran la flecha para volver a ese padre. Así el logo nunca se repite y no hace falta nombrar la sección contenedora.
- El título es texto, no enlace, salvo en la portada, donde `titleHref="/space"` es el atajo a Space.
- El prop `section` de los layouts ya no se pinta en la barra.
- **Título de la pestaña** = el mismo nombre de la barra, traducido con el mismo `titleKey` (la portada muestra solo `juanma.cc`). Proyectos, juegos y herramientas toman su nombre de `pageNames.<slug>` (en `en.ts` y `es.ts`); al añadir uno nuevo, agrega su nombre en ambos idiomas. El prop `title` de los layouts ya no llega a la pestaña: solo alimenta `og:title`.

## Botones (mismo diseño que la app)

- Desde el 18 dic 2026 los botones del sitio copian los de la app (`.nt-btn` / `.nt-icon` de `src/lib/notes/notes.css`): píldora con borde fino (`--color-line`), fondo transparente, texto normal, resaltado suave al pasar el cursor (`--color-hover`) y sin la sombra desplazada de antes (`btn-press` y `--shadow-primary` ya no existen).
- Base en `styles/forms.css` (sección 8) para todo `<button>` y para enlaces con clase `.btn`: variantes `is-solid` (relleno teal, texto blanco), `is-danger`, `is-ghost`, `is-sm` e `is-icon` (cuadrado redondeado de 2,75 rem sin borde). Las reglas base van dentro de `:where()` (especificidad 0) para que cualquier clase de un componente gane sin `!important`. Tokens nuevos en `tokens.css`: `--color-line`, `--color-hover`, `--color-soft`, `--color-danger`.
- **Enlaces con forma de botón**: usar `class="btn"` (más variantes), no estilos propios.
- **Selección** (pestañas, controles segmentados `.seg-ctrl`, chips como `.p18PickBtn`, `.mxCond`, `.settings-theme__btn`, y el ítem activo de la navbar): tinte teal suave con texto teal, como las pestañas de la app. El relleno teal sólido queda para la acción principal.
- La página `/design-test` muestra la base.

## Tarjetas y campos (mismo diseño que la app)

- Desde el 19 dic 2026 tarjetas, paneles y campos también siguen la app: borde fino neutro (`--color-line`), fondos de panel neutros (`--color-panel` 3 %, `--color-card` 4,5 % del color del texto) en vez del tinte teal, esquinas más redondas (`--radius-sm` .4rem, `--radius-md` .65rem, `--radius-lg` 1rem, `--radius-card` 1.25rem para tarjetas grandes) y nada de sombras desplazadas ni bordes teal de 1,5 px (`--border-width` vale 1px).
- Al pasar el cursor por una tarjeta enlazable: fondo un poco más claro y borde `--color-line-strong`, sin desplazarla.
- Recuadros que destacan algo (teorema, veredicto, resultado): `1px solid var(--color-tint-line)`. Las barras laterales teal de citas y pasos se mantienen.
- Campos (`input`, `select`, `textarea`): fondo `--color-panel`, borde `--color-line`, foco con `outline: var(--focus-ring)`. Casillas y radios con borde neutro que se vuelve teal al marcarse. Deslizadores con riel fino y botón teal. Resultados de solo lectura (`output`) con tinte `--color-tint` y texto teal. Cabeceras de tabla con tinte en vez de relleno teal.
- Las tarjetas de Proyectos conservan el color y la forma del punto de cada categoría, pero ya no tienen texturas ni bordes de color.

## Física Mecánica (`/projects/fisica-mecanica`)

- Hub + una página por tema (`src/pages/projects/fisica-mecanica/*.astro`); la lista de temas vive en `src/data/mechanics.ts` (alimenta navegación, hub y `destinations.ts`).
- Cada tema usa `TopicPage.astro` (secciones estándar) y un módulo `public/js/lib/mechanics/topics/<key>.js`. El motor común está en `public/js/lib/mechanics/`: `algebra.js` (ecuaciones en mini-lenguaje `eq('id', 'v = v0 + a*t')`, elige la ecuación, despeja, cuadráticas con ramas, sistemas lineales), `steps.js` (solución paso a paso), `topicPage.js` (controlador), `dynamics.js` + `dynScenes.js` + `fbd.js` (Newton/fricción con D.C.L.).
- Los temas de cantidad de movimiento, colisiones, centro de masa y rotación (grupos `momentum` y `rotation` del hub) se construyen con `setups.js`: `makeSetupTopic({ key, setups })` convierte un catálogo de sistemas físicos (variables, ecuaciones, condiciones que fijan valores o agregan ecuaciones, presets, animación y dibujo) en un tema; el usuario elige el sistema en el selector «Sistema físico». `bodies.js` tiene los dibujos compartidos (discos, cajas rotadas, ruedas, marca del CM, barras). Las ecuaciones combinadas del curso (dividir y entre x, sustituir ω = v/R, la cuadrática del choque oblicuo) se marcan `fallback: true` para que `algebra.js` las use solo si las directas no bastan.
- Unidades de `core.js` añadidas para estos temas: cantidad de movimiento, energía, potencia, momento de inercia, torque y densidades. El solver usa umbrales absolutos (≈1e-14), así que evitar presets con magnitudes diminutas (masas atómicas en kg).
- Para añadir un problema basta agregar el preset en el módulo del tema y su `title/text/source` en el diccionario del tema (ambos idiomas). En los temas de `setups.js` el diccionario tiene además `setups.<id>.title/desc`, `groups`, `conditions` y `notes` (la explicación de cada ecuación).

## WiFi UNAL (`/tools/autowifiunal`)

- Página de la app Android WiFi UNAL (el código de la app vive en `D:\Sistema\Carpetas\Programacion\Movil\WIFI UNAL`). Reemplazó el 7 nov 2026 a la guía anterior de Termux + script Python (se borraron sus traducciones, componentes, `AutoWifiUnal.js` y las descargas de `public/scripts/autowifiunal/`).
- Páginas: `src/pages/tools/autowifiunal/index.astro` y las subpáginas legales `terms`, `privacy` y `legal` (las tres usan `components/autowifiunal/LegalDoc.astro`). **La app enlaza directamente a esas tres URL**: no cambiarlas sin actualizar `Ui.kt` de la app.
- Textos en `src/data/i18n/autowifiunal.ts` (`{ en, es }`, enviados con `i18nExtra` bajo `pd.autowifiunal`; `components/autowifiunal/T.astro` los pinta). Ícono en `public/img/autowifiunal/icon.svg` (generado desde la vista previa del ícono de la app). Estilos en `src/styles/sections/tools-autowifiunal.css` (prefijo `awu`).
- `ToolLayout.astro` acepta ahora `title`, `description`, `titleHref` e `i18nExtra` opcionales.
- Los documentos legales nombran como responsable a Juan Manuel Díaz Gómez (juanma@juanma.cc) y citan la Ley 1581 de 2012. Si la app cambia lo que hace con los datos o sus permisos, actualizar también estas páginas y su fecha.

## Space y Notas (`/space`, `src/lib/notes/`)

- `/space` (`src/pages/space/index.astro`) es la app de **Notas**; los ajustes que antes estaban en `/space` (Page Settings, variables web en vivo, modo kiosco) se movieron a **`/space/settings`** (`src/pages/space/settings.astro`), enlazados desde Notas ("Ajustes web").
- El módulo `src/lib/notes/` es **compartido con la app Android** (`../app`, que lo importa con el alias `@notes`). No usar nada exclusivo de Astro dentro de él: los cambios aquí afectan a ambas plataformas.
  - `config.js`: correos autorizados, config de Firebase (incluye `databaseURL`) y rutas de datos.
  - `sync.js` (`NoteSync`): cada nota es un documento **Yjs** (CRDT) con caché local en IndexedDB (`y-indexeddb`) y RTDB como transporte: `notes/ydoc/<id>/log/<pushId>` (actualizaciones incrementales en base64, agrupadas cada ~24 ms) + `notes/ydoc/<id>/snap` (compactación cuando el log pasa de 250 entradas, con una transacción que no pisa un snapshot más nuevo). Al conectar, `reconcile()` sube lo que el dispositivo tenga y el servidor no (ediciones offline de sesiones anteriores).
  - `store.js`: árbol de carpetas y notas en `notes/tree/<id>` (`kind`, `parent` = id de la carpeta o `root`, `title`, `excerpt`, `words`, `updated`, `pinned`) y espejo en texto plano en `notes/text/<id>` (búsqueda, enlaces «Mencionada en» y reutilización desde otras apps). Uso compartido entre dispositivos en `notes/usage/<id>` (`n` visitas, `last`, y `s`/`at` para la frecuencia con decaimiento: cada visita suma 1 y el total se reduce a la mitad cada 4 días) y uso de la barra en `notes/prefs/toolbar/<botón>` (vida media de 21 días). Todo se cachea en localStorage y los listeners esperan a que se confirme el inicio de sesión (`gate`).
  - `editor.js`: CodeMirror 6 con vista previa en vivo estilo Obsidian (oculta la sintaxis fuera de la línea activa; KaTeX para `$…$` y `$$…$$`; las tareas se ven como texto `- [ ]` en Código y como casillas clicables solo en Lectura; imágenes; enlaces `[[Nota]]` con autocompletado). Dos modos: **Código** (el editor con vista previa) y **Lectura** (`render.js`, markdown-it); se alternan con un toque de dos dedos o `Ctrl + .`.
  - `upload.js`: al pegar, soltar o elegir una imagen se inserta `![…](uploading://<tag>)` (marcador gris animado en todos los dispositivos), se redimensiona a 2400 px como máximo, se convierte a WebP, se sube a Storage `notes/<noteId>/…` y se reemplaza por la URL con `#w=…&h=…` para reservar el espacio exacto mientras carga.
  - `ui.js` (`mountNotes`): en celular, pantalla principal con tarjetas (Continuar, Frecuentes, Fijadas, Carpetas, Notas) y navegación por carpetas; en escritorio, árbol lateral con arrastrar y soltar y las mismas tarjetas cuando no hay nota abierta. Menú contextual (también con pulsación larga), búsqueda en el contenido, «Mencionada en», ayuda, cámara (`<input capture>`), visor de imágenes a pantalla completa (tocar una imagen en Código o Lectura; pellizcar, doble toque o rueda para zoom, arrastrar para moverse, deslizar hacia abajo o atrás para cerrar), barra ordenada por uso y estado de conexión en el **color del título** (cian del color primario en línea, blanco conectando, ámbar guardando, gris sin conexión, rojo error). Opción `onHome` para el botón de aplicaciones de la app.
  - **Arranque instantáneo:** con la sesión en caché (`jm-notes-user`) la interfaz se pinta sin esperar a Firebase Auth y reabre la última nota, su modo y su posición (`jm-notes-view`, `jm-notes-last`, `jm-notes-mode`, `jm-notes-scroll`). Al pasar a segundo plano se guarda una instantánea del HTML (`jm-notes-peek`) que la app pinta antes de cargar el código. Si la autenticación falla, se borran la sesión en caché y la instantánea.
  - `links.js` (renombrado con enlaces): al confirmar un título nuevo (salir del campo, Enter o «Renombrar»), `renameLinks` reescribe `[[Título viejo]]` → `[[Título nuevo]]` (sin distinguir mayúsculas) en todas las notas que lo enlazan, abriendo el Y.Doc de cada una con un `NoteSync` temporal para que el cambio se sincronice como una edición normal. No se hace en cada tecla, para no saltar por títulos intermedios. Avisa si el nuevo título ya lo usa otra nota.
  - `icons.js`: set único de íconos de trazo (24 px, 1,8 px, puntas redondeadas). Todo ícono nuevo de Notas va ahí con el mismo estilo.
  - Textos en `i18n.js` (`{ en, es }`, enviados con `i18nExtra` bajo `pd.notes`; la app los usa directamente).
  - `notes.css`: estilos con prefijo `nt-`, heredan los tokens de color del sitio.
- El auto-render global de KaTeX de `MainLayout` ignora la clase `no-katex` (la raíz de Notas la lleva) para no reescribir el DOM del editor.
- **Reglas**: `database.rules.json` (RTDB, nodo `notes` solo para los dos correos con email verificado) y `storage.rules` (`notes/**`, solo imágenes de menos de 15 MB, mismos correos). Se despliegan con `firebase deploy --only database,storage` (no van por App Hosting).
- **Prueba de sincronización**: `npm run test:notes` (emulador de RTDB; requiere el JDK 21 de `C:\Users\Juan Manuel\.jdks\jdk-21.0.13+9` en `JAVA_HOME` y `PATH`). Simula varios dispositivos: concurrencia, offline, app cerrada sin red, compactación y latencia.

## Música (`/space/music`, `src/lib/music/`)

- Reproductor personal, **compartido con la app** (alias `@music` → `../web/src/lib/music`). Igual que Notas: nada exclusivo de Astro dentro del módulo. Página: `src/pages/space/music.astro` (título `space.music`); Notas enlaza a Música desde su barra lateral (opción `musicHref` de `mountNotes`).
- **Datos**: RTDB `music/tracks/<id>` (`title`, `artist`, `artists[]`, `album`, `year`, `duration`, `size`, `mime`, `audioPath`, `url`, `coverPath`, `cover`, `color`, `added`), `music/playlists/<id>` (`name`, `tracks[]`, `updated`) y `music/stats/<id>` (`n` reproducciones de más de 30 s, `s` veces que empezó a sonar, `t` segundos realmente escuchados en total sin contar saltos, `last`; se escriben con `increment()` para no pisarse entre dispositivos) y `music/trash/<id>` (papelera: el registro completo más `trashed` y `playlists[]`, las listas donde estaba). Archivos en Storage `music/<id>/audio.<ext>` y `music/<id>/cover.webp` (portada cuadrada de 800 px). La URL de descarga con token se guarda en el registro, así que el audio se reproduce sin pedirla cada vez.
- **Formato del nombre** (`names.js`): solo letras A-Z sin tildes y espacios, números escritos en letras (en inglés por defecto: `911` → `Nine hundred eleven`, editable), primera letra en mayúscula y el resto en minúscula. `normalizeTitle` lo aplica al subir y al salir del campo; `cleanTagTitle` quita "Official video", "Letra" y el artista delante del título de las etiquetas de YouTube.
- **Subida** (`ui.js`, diálogo «Subir canciones»): uno o muchos archivos a la vez (elegir o arrastrar). El **nombre sale del nombre del archivo** (normalizado solo si no cumple el formato). `id3.js` lee los **intérpretes colaboradores** (TPE1) y, si no hay, los del álbum (TPE2), además de álbum, año y portada. Los intérpretes se separan con `;` en el formulario; de las etiquetas se toman todos los valores de ID3v2.4 y, si viene un único valor de ID3v2.3 (Windows los une con `/`), se parte por `/` salvo en nombres como AC/DC o Axwell /\ Ingrosso (`splitTagArtists`). Cada intérprete se unifica con la grafía que ya tenga la biblioteca (`artistKey`: sin tildes, mayúsculas ni signos, `&` = and, números en letras). Sin intérpretes no deja subir; si no hay portada se puede añadir una imagen. Avisa de nombres repetidos. Editar una canción usa el mismo formulario y permite enviarla a la papelera.
- **Papelera** (menú ⋯ › Papelera): «Eliminar» en cualquier parte ya no borra, mueve la canción a `music/trash` (sale de la biblioteca, de las listas y de la copia local, pero conserva sus archivos en Storage). Desde la papelera se restaura (vuelve a sus listas) o se elimina del todo (registro, estadísticas y archivos). `library.trashTrack`, `restoreTrack` y `purgeTrack`.
- **Reproductor** (`player.js`): cola con «Reproducir a continuación» / «Añadir a la cola», aleatorio que conserva el orden original para volver a él, repetir (no, todo, una), temporizador de apagado, reanuda la última canción y posición (`jm-music-player`), cuenta una reproducción a los 30 s o la mitad. **Aleatorio inteligente** (`smartShuffle`, parámetros en `RATING` de `config.js`): las canciones «a prueba» (menos de 30 s escuchados en total) van siempre primero, mezcladas entre sí, para que se escuchen y se conserven o se borren; el resto se ordena con muestreo ponderado (Efraimidis-Spirakis, clave `u^(1/w)` con `w = e^(3 × calificación)`), así las mejor calificadas tienden a salir antes pero cualquiera puede salir primero. Calificación (`library.score`): fracción media escuchada por aparición, `t/duración ÷ s`, suavizada hacia 0,5 con peso 2 (saltar pronto la baja, escuchar completa la sube). Orden «Mejor calificadas» en la biblioteca; en las filas de la lista se ve la calificación (0,00 a 1,00) bajo la duración, de gris tenue en 0 a azul en 1 (`.mu-score`). Controles del sistema con Media Session (en la app, el plugin nativo, que además mantiene el audio en segundo plano).
- **Información** (menú ⋯ › Información, debajo de Ayuda): número de canciones y duración total, artistas, listas, canciones en el dispositivo y descargas en curso, espacio ocupado y canciones en la papelera. Esos datos se quitaron de la lista de canciones para limpiarla (tampoco hay ya ícono de «en el dispositivo» por fila).
- **Botones del teléfono** (solo app, opción `hardKeys` de `mountMusic`): mientras suena música, subir volumen = siguiente, bajar volumen = anterior, mantener = volumen normal, los dos a la vez = papelera y siguiente. Se activa o desactiva en ⋯ › Botones del teléfono (`jm-music-keys`). La parte nativa está en `app/` (ver su `CLAUDE.md`).
- **Interfaz**: pestañas Canciones (orden A-Z, Z-A, por artista con encabezados, recientes y más escuchadas), Artistas, Listas y Cola (arrastrar para reordenar). Pulsación larga = selección múltiple (cola rápida, guardar como lista, eliminar). Reproductor completo con deslizar hacia abajo para cerrar y hacia los lados sobre la portada para cambiar de canción. En escritorio la barra inferior trae barra de progreso, volumen y atajos (Espacio, ← →, Ctrl + ← →, `/`).
- **Búsqueda** (`search.js`): tolera errores (distancia de edición), prefijos, partes de palabras, iniciales («tote» → Total eclipse of the heart) y números en cifras o letras; operadores `"frase"`, `-excluir`, `artist:`, `title:`, `album:` y `/regex/`. Enter reproduce los resultados.
- **Sin conexión** (solo app): el host pasa un adaptador `offline` (`app/src/music/offline.js`) que descarga cada canción y portada al almacenamiento privado y borra las que ya no están en línea; en la web se reproduce por streaming.
- Textos en `src/lib/music/i18n.js` (`pd.music`), estilos en `music.css` (prefijo `mu-`, reutiliza los tokens y botones de `notes.css`).
- **Reglas**: `music` en `database.rules.json` y `music/{id}/{file}` en `storage.rules` (audio o imagen, menos de 60 MB, mismos dos correos). Se despliegan con `firebase deploy --only database,storage`.
- Los metadatos de la biblioteca se preparan en `../auxfiles/music/` (ver su fila en el `CLAUDE.md` del workspace).

## Marca (`/brand`)

- Página del sistema de marca 2ˣ: historia, significado (con el juego de 2ˣ en BigInt), construcción animada e interactiva del isotipo, versiones, color (copia de valores y contraste WCAG calculado al compilar), tipografía (probador de Plus Jakarta Sans), aplicaciones, uso en contextos externos y descargas. **Solo se enlaza desde el botón "Marca" de la portada** (`quick-access` de `pages/index.astro`); a propósito no está en el menú ni en la navbar.
- Archivos: `src/pages/brand.astro`, textos en `src/data/i18n/brand.ts` (`pd.brand` vía `i18nExtra`, pintados con `components/brand/T.astro`), estilos en `src/styles/sections/brand.css` (prefijo `br-`), lógica en `src/scripts/brand/page.ts` y `construction.ts`.
- **Todo sale del generador de marca** (`../auxfiles/brand/tools/`): `python auxfiles/brand/tools/export_web.py` escribe `src/data/brand/construction.json` (piezas exactas, guías y puntos de cada paso, contorno en rectas y arcos) y publica en `public/brand/` los logos, piezas de redes, favicons y maquetas de aplicaciones (SVG + PNG) y el kit `juanma-cc-marca.zip`. No editar esos archivos a mano: cambiar la geometría en el generador y volver a exportar. `public/brand/historia/boceto.webp` es el boceto original (no lo toca el exportador).
- La construcción usa unidades u con y hacia abajo en el SVG (`y_svg = -y_u`); `--u` (unidades por píxel, recalculado en JS) mantiene constantes en pantalla trazos, rótulos y marcadores, también durante el zoom del paso de la muesca.
- **La marca ya está en todo el sitio** (17 dic 2026): favicon `public/img/favicon.svg` (cambia a teal lumínico con el modo oscuro del sistema), ícono de Apple `public/brand/favicon/apple-touch-icon.png` (va en `public/brand/` porque `.gitignore` excluye los raster de `public/img/`), vista previa de enlaces `og:image` = `public/brand/social/og-1200x630.png`, e isotipo de la navbar y del botón "Marca" con `components/Isotype.astro` (lee el trazo de `public/brand/logos/isotipo-light.svg` y pinta con `currentColor`, así sigue el tema). Los tres archivos de imagen también los escribe `export_web.py`. Las direcciones del favicon y del ícono de Apple en `MainLayout.astro` llevan `?v=2x`: si se cambia el favicon, sube esa versión para que los navegadores no sigan mostrando el viejo desde su caché.

## Proyectos realizados con app descargable (`src/data/built.ts`)

- `BuiltProject` acepta `urlLabel` (texto del botón del enlace, por defecto "Ir al sitio") y `download` (`AppDownload`: `href`, `version`, `size`, `qr` opcional, `note` y `steps`). Con `download`, la página `/projects/built/<slug>` muestra "Descargar para Android" en la cabecera y la sección "Instalar en Android" con QR y pasos.
- **Diagnóstico de cultivos** (`diagnostico-cultivos`): proyecto final de PDI (código en `D:\Sistema\Carpetas\Programacion\Movil\diagnostico-de-enfermedades-en-cultivos`). El APK se descarga de los Releases de GitHub (`releases/latest/download/diagnostico-cultivos.apk`), así que una versión nueva solo requiere un Release nuevo con el mismo nombre de archivo; actualizar `version` y `size` aquí. QR en `public/img/built/diagnostico-cultivos-qr.svg` (apunta a esa URL fija).

## Rendimiento de carga (ver `ANALISIS-OPTIMIZACION-CARGA.md`)

Meta: que `/`, `/projects`, `/scripts` y `/contact` se vean completas en el primer pintado, también en gama baja y redes lentas.

- **Sin pantalla de carga**: `MainLayout` ya no tiene `#page-loader` ni `PageLoader`. No volver a tapar la página hasta `load`; para contenido que tarda, usar las animaciones de carga.
- **Animaciones de carga** (en `styles/global.css`): `.skel` (brillo de esqueleto; añadir `.is-ready` al terminar), `img.fade-in` (aparece con `onload="this.classList.add('is-loaded')"`) y `.spinner`.
- **Trabajo secundario al final**: `window.afterLoad(fn)` ejecuta `fn` cuando la página terminó de cargar y el hilo está libre; `window.whenActive(fn)` espera a que una página prerenderizada se muestre de verdad. Firestore (ajustes en vivo), Firebase Auth, el registro del Service Worker, mapas de Google e imágenes fuera de pantalla van con `afterLoad`.
- **Sin fondo animado**: el fondo de olas (`Background.js` + `<svg id="ocean">`) se retiró el 15 dic 2026 para aligerar la pantalla; el fondo es el color del tema.
- **Carrusel de la portada**: los tiempos por foto (`displayMs` en `pages/index.astro`) se alargaron (2,6 a 5,2 s) porque, con fotos livianas, los cambios ya no se retrasan por la decodificación y los tiempos antiguos se sentían demasiado rápidos.
- **Firestore perezoso**: `lib/core/settings.js` importa el SDK con `import()` en el primer uso; las funciones de lectura de `localStorage` no descargan Firebase. No volver a importar `firebase/*` de forma estática en código que cargue `MainLayout`.
- **Íconos**: `<Icon name="x" />` (`components/Icon.astro`) genera el SVG de Feather al compilar. No usar `<i data-feather>` ni la librería en el cliente.
- **KaTeX** solo se carga con la prop `math` de `MainLayout` (la pasan `ProjectLayout`, `ToolLayout`, `GameLayout` y `MechanicsLayout`). El CSS de highlight.js solo lo carga Fanctal (por `slot="head"`).
- **Fuentes**: WOFF2 en `src/assets/fonts/` (con hash y `font-display: swap`). La tipografía del sitio es **Plus Jakarta Sans** (`plusJakartaSans.woff2`, variable 200 a 800, subconjunto latino, licencia OFL en `plusJakartaSans-OFL.txt`) y `MainLayout` la precarga. En `tokens.css` el mismo archivo se declara dos veces: `--font-ui` ('Plus Jakarta Sans', pesos 200 a 800) y `--font-bold` ('Plus Jakarta Sans Bold', fijado en 700 para que siga en negrita aunque el elemento tenga `font-weight: normal`). Product Sans se retiró del sitio y de la app el 17 dic 2026. Los `.ttf` de `public/font/` se conservan porque `juanma.py` los pide por URL.
- **Imágenes de Cloudinary**: `cld(path, transform)` y `cldSrcset(path, widths, transform)` en `lib/core/cld.ts`. Las vistas previas van recortadas y al tamaño mostrado; el original solo se pide al ampliar (visor de la portada).
- **SVG pequeños**: `inlineSvg('/img/x.svg')` (`lib/core/inlineSvg.ts`) los incrusta como data URI al compilar (contacto, `/scripts`).
- **`/scripts`**: los códigos viven en `src/data/scripts.ts` y se resaltan al compilar con `<Code>` de Astro (Shiki, tema `github-dark`); cada uno es un `<details>`. Para añadir uno, agregarlo ahí (y su título en `pd.scripts` si se traduce).
- **Service Worker** (`public/sw.js`, registrado con `afterLoad` solo en producción): las páginas visitadas se abren al instante desde el dispositivo y se actualizan en segundo plano (la versión nueva se ve en la visita siguiente); `/_astro` e `/i18n` desde caché; el resto de `public/` con *stale-while-revalidate*. Sin conexión funcionan las páginas ya visitadas. Ignora `/space` y otros dominios. `server.mjs` sirve `/sw.js` con `no-cache`. Para vaciar todas las cachés, subir `VERSION`; para retirarlo, reemplazar el archivo por uno que llame a `self.registration.unregister()`.
- **Redirecciones antes de cargar nada**: en `<head>` las redirecciones de kiosco y de página de inicio van antes del script de idioma y marcan `window.__redirecting`, para no descargar diccionarios de una página que se va a abandonar. Se resuelven en el cliente (no con cookies en el servidor) para no romper la caché de la CDN ni la del Service Worker.
- **Presupuesto**: `npm run build` imprime al final los KB (Brotli) de la primera visita de las 4 páginas principales (HTML + CSS + JS inicial + fuentes precargadas) contra un límite de 100 KB, y avisa si alguna se pasa.
- **Navegación instantánea**: reglas de especulación en `MainLayout` (prerender de las 4 páginas principales y prefetch del resto al pasar el cursor o tocar; excluye `/space`).

## SEO (búsqueda por nombre)

- Objetivo: aparecer al buscar "Juan Manuel Díaz Gómez" y variantes. La portada usa como `<title>` el nombre completo y publica JSON-LD `Person` + `WebSite` (con `alternateName` y `sameAs` a GitHub, LinkedIn, ORCID y Facebook) desde `src/layouts/MainLayout.astro`. Si cambian los perfiles, actualizar `sameAs` ahí y en `contact.astro`.
- Sitemap con `@astrojs/sitemap` (fijado en 3.2.1, compatible con Astro 4; versiones nuevas fallan en el build). Excluye `/space` y `/design-test`. `public/robots.txt` apunta a `sitemap-index.xml`.

## Política de commit y push

Hacer `git commit` y `git push` (a la rama principal) en estos momentos:

- Cada vez que se completa un **cambio importante**.
- Cada vez que se **finaliza un conjunto de cambios** sobre una misma temática, función o feature (aunque sean varios archivos).

Reglas:

- **No** hacer commit por cada micro-edición intermedia; agrupar los cambios relacionados en un solo commit coherente.
- El mensaje de commit debe **describir claramente el cambio** realizado (qué y por qué), en español.
- Como cada push dispara un despliegue automático a producción, antes de hacer push verificar que el proyecto **compila** (`npm run build`) y que el cambio quedó funcionando.
- Terminar los mensajes de commit con:
  ```
  Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
  ```
