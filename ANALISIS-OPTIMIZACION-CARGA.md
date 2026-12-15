# Análisis de optimización de carga: `/`, `/projects`, `/scripts`, `/contact`

Fecha de medición: 14 dic 2026, contra producción (`https://juanma.cc`), con `curl` y revisión del código fuente.
Objetivo: que las cuatro páginas principales se vean completas de forma (casi) instantánea, también en teléfonos de gama baja y en redes lentas o con mucha latencia.

---

## 1. Resumen ejecutivo

El sitio es estático en su mayoría (páginas prerenderizadas por Astro), así que tiene una base muy buena para ser instantáneo. Lo que lo frena no es el servidor, sino **lo que se envía y cómo se revela**:

1. **Un loader a pantalla completa tapa la página hasta el evento `load`** (que espera todas las imágenes y fuentes). En la portada eso significa esperar 2,6 MB de fotos antes de mostrar un texto que ya estaba listo. Es el problema número uno de *percepción*.
2. **Nada de lo que sirve juanma.cc va comprimido** (ni HTML, ni CSS, ni JS). El HTML pesa ~210 KB por página; comprimido serían ~73 KB con gzip (menos con Brotli).
3. **Cada página incluye 187 KB de diccionarios de traducción en línea** (en.ts + es.ts completos, de todo el sitio), que no se pueden cachear porque van dentro del HTML.
4. **Cada página descarga Firestore (359 KB de JS sin comprimir)** solo para escuchar los "ajustes web en vivo", y abre una conexión en tiempo real en cada visita.
5. **La portada descarga 11 fotos a resolución completa (2,6 MB)** para un recuadro de 16 rem (256 px), aunque solo se ve una a la vez.
6. **Hay 5 orígenes externos** (jsdelivr, unpkg, cdnjs, Cloudinary, Google Fonts) y librerías que estas páginas no usan (KaTeX, Feather completo, el CSS de highlight.js). En redes con mucha latencia, cada origen nuevo cuesta 3 o más viajes de ida y vuelta.

Con las acciones de la fase 1 (sección 5), el peso de la portada en la primera visita debería pasar de **~3,3 MB a unos 150 a 250 KB** y el contenido debería verse en el primer pintado, sin esperar a las imágenes.

---

## 2. Mediciones actuales

### 2.1 Documento HTML (sin comprimir: el servidor no aplica compresión)

| Página | HTML | Del cual: traducciones en línea | TTFB medido |
|---|---|---|---|
| `/` | 210 KB | 187 KB | 0,42 s |
| `/projects` | 237 KB | 187 KB | 0,33 s |
| `/scripts` | 200 KB | 187 KB | 0,31 s |
| `/contact` | 208 KB | 187 KB | 0,30 s |

- Encabezado de respuesta: `Content-Length: 210064`, sin `Content-Encoding`, aunque el cliente pida `gzip, br`.
- `Cache-Control: public, max-age=0` y `Cdn-Cache-Status: revalidated`: cada visita repetida hace un viaje al servidor para revalidar.

### 2.2 Recursos por página

| Recurso | Peso transferido | Dónde se usa | Caché | Comentario |
|---|---|---|---|---|
| `/_astro/minesweeper.*.css` (CSS global compartido) | 31 KB sin comprimir | todas | inmutable | Contiene sobre todo estilos de ajustes (`.settings`, `.kiosk`, `.cp`, `.seg`…) que estas páginas no usan. Bloquea el render. |
| `/_astro/index.*.css` (portada) | 8,8 KB sin comprimir | `/` | inmutable | Bien. |
| `/_astro/hoisted.DuXLptwK.js` | **359 KB sin comprimir** | todas | inmutable | Firebase App + Firestore (`settings.js` → `listenWeb`). |
| `katex.min.js` + `auto-render` + `katex.min.css` | ~66 KB (br) | todas | inmutable | Ninguna de las 4 páginas tiene fórmulas. CSS bloquea el render. |
| `unpkg.com/feather-icons` | 76 KB + 1 redirección | todas | la redirección: 60 s | Biblioteca completa de íconos para pintar ~8 íconos. Los íconos aparecen tarde (saltan al cargar). |
| `highlight.js github-dark.css` (cdnjs) | 0,6 KB | todas | inmutable | Solo lo usa `/scripts`. Bloquea el render y abre otro origen. |
| Fuentes `productSans*.ttf` | 41 + 56 + 93 KB (TTF) | todas | `max-age=0` | Formato TTF (pesado), sin `font-display`, sin precarga, revalidadas en cada visita. |
| Fotos del retrato (Cloudinary) | **2,6 MB** (11 fotos, 34 a 378 KB c/u) | `/` | Cloudinary | Sin ancho máximo (`w_`), todas con carga inmediata. |
| `/js/lib/Scripts.js` + `highlight.min.js` (cdnjs) | 9,5 KB + 36 KB | `/scripts` | `max-age=0` / inmutable | El contenido se genera por JS: los códigos aparecen después de descargar y ejecutar dos módulos de dos orígenes. |
| 9 SVG de redes sociales (`/img/*.svg`) | pequeños | `/contact` | `max-age=0` | 9 peticiones que se revalidan en cada visita. |
| `preconnect` a `fonts.googleapis.com` / `fonts.gstatic.com` | — | todas | — | Solo sirve si el usuario eligió una fuente de Google en ajustes; en el resto de visitas es una conexión desperdiciada. |

### 2.3 Peso estimado de la primera visita a la portada

| Tipo | Hoy | Tras la fase 1 |
|---|---|---|
| HTML | 210 KB | ~10 a 15 KB (br, sin diccionarios en línea) |
| CSS | ~43 KB | ~8 a 12 KB (br) |
| JS | ~500 KB | ~5 a 20 KB en la carga inicial |
| Fuentes | ~100 a 190 KB | ~30 a 40 KB (WOFF2 con subconjunto latino) |
| Imágenes | 2,6 MB | ~40 a 60 KB para la primera foto; el resto después |
| Orígenes distintos | 6 | 2 (juanma.cc y Cloudinary) |

---

## 3. Problemas comunes a las cuatro páginas (vienen de `MainLayout.astro`)

### P1. El loader oculta un contenido que ya está listo (crítico)

`#page-loader` cubre la pantalla y solo se oculta en `window.load` (mínimo 350 ms, máximo 6 s). `load` espera **todas** las imágenes, fuentes y scripts diferidos. En la portada, con 2,6 MB de fotos en una red 3G, el usuario ve el loader hasta el tope de 6 s, aunque el HTML con todo el texto llegó en menos de 1 s.

**Estrategias:**
- Quitar el loader de las páginas estáticas (las cuatro principales). Los ajustes de tema, fuente e idioma ya se aplican antes del primer pintado con scripts en línea, así que el loader ya no tiene función de "esconder el parpadeo".
- Si se quiere conservar en proyectos pesados, que lo pida cada página (`PageLoader.show()`) y no que venga activo por defecto.
- Como mínimo, ocultarlo en `DOMContentLoaded` y no en `load`.

### P2. El servidor no comprime nada (crítico)

El adaptador `@astrojs/node` en modo `standalone` sirve los archivos sin compresión, y la CDN de App Hosting tampoco la aplica.

**Estrategias (de menor a mayor cambio):**
- Pasar el adaptador a `mode: 'middleware'` y servir con un `server.mjs` propio (Express o Fastify) con `compression` y archivos estáticos precomprimidos (`.br`/`.gz` generados en el build, por ejemplo con `vite-plugin-compression` o un script postbuild).
- Alternativa: servir el contenido estático desde Firebase Hosting (comprime con Brotli automáticamente) y dejar Node solo para las rutas SSR.
- Ganancia: entre 65 % y 80 % menos bytes en HTML, CSS y JS.

### P3. 187 KB de traducciones en línea en cada página (crítico)

`define:vars={{ i18nEn: en, i18nEs: es }}` inserta los dos diccionarios **completos** (de todo el sitio, incluidos textos de proyectos) en cada HTML. Al ir en línea no se cachean: cada página nueva los vuelve a descargar.

**Estrategias:**
- **Renderizar en el servidor en ambos idiomas** el texto estático: el idioma ya se decide antes del pintado, así que se pueden pintar los dos textos y mostrar solo uno con CSS (`html[lang=es] [data-lang=en]{display:none}`; ya se hace así en `MosaicCard`). Para páginas con poco texto, como estas cuatro, el costo es mínimo y elimina además el cambio de texto visible al aplicar el idioma.
- O bien: en línea solo las claves que usa **esa página** (extraer en build las `data-i18n` presentes) y mover el resto a un JSON por idioma con hash en el nombre (cacheable e inmutable), cargado solo cuando haga falta `i18nGet`.
- O bien: separar `en.ts`/`es.ts` en núcleo (nav, tags, a11y, kiosk) y espacios por sección, enviando solo el núcleo + la sección actual (ya existe el mecanismo `i18nExtra`).

### P4. Firestore se descarga y conecta en cada visita (alto)

`MainLayout` importa estáticamente `settings.js`, que importa `firebase/app` y `firebase/firestore` → 359 KB de JS y una conexión en tiempo real (`onSnapshot`) para todos los visitantes, aunque casi nunca haya un ajuste web activo.

**Estrategias:**
- Separar `settings.js` en una parte sin Firebase (lectura de `localStorage`, `reapply`, `applyKiosk`) y otra con Firebase (`listenWeb`, `getUserSettings`), importada con `import()` dinámico en `requestIdleCallback` tras el `load`, igual que ya se hace con `Auth.js`.
- Mejor aún: reemplazar el listener en tiempo real por una lectura ligera (la API REST de Firestore con `fetch`, ~1 KB) con caché en `localStorage`, y reservar el SDK para `/space/settings`.
- `Database.js` importa Firebase 10.7.1 desde `gstatic.com` y el resto usa el paquete 12.x: revisar si sigue en uso para no tener dos versiones.

### P5. Librerías externas que estas páginas no usan (alto)

- **KaTeX** (JS + CSS + auto-render) en todas las páginas: moverlo a `ProjectLayout`/`MechanicsLayout` o cargarlo solo si la página contiene `\(` o `$$` (detección en build con una prop `math`).
- **Feather Icons** (76 KB + redirección de unpkg con caché de 60 s): reemplazar por SVG en línea generados en build (un componente `Icon.astro` que lea el SVG del paquete `feather-icons` en el servidor). Cero JS y los íconos aparecen en el primer pintado, sin saltos.
- **CSS de highlight.js**: solo en `/scripts`.
- **`preconnect` a Google Fonts**: quitarlo del HTML; el script que añade la fuente elegida puede añadir el `preconnect` en el mismo momento.
- Autoalojar lo que se quede (KaTeX desde `node_modules`, ya está instalado como dependencia), para no abrir conexiones a jsdelivr, unpkg y cdnjs.

### P6. Fuentes en TTF sin estrategia de carga (medio)

- Convertir a **WOFF2 con subconjunto latino** (`pyftsubset` o `glyphhanger`): ProductSans pasa de ~41 a ~15 KB, la negrita de ~56 a ~18 KB.
- `font-display: swap` en todas las `@font-face` (hoy no tienen ninguna: en algunos navegadores el texto queda invisible hasta 3 s).
- `<link rel="preload" as="font" type="font/woff2" crossorigin>` solo para las 1 o 2 fuentes del primer pintado.
- Nombre con hash o carpeta versionada para poder cachearlas como inmutables.
- Opcional: `size-adjust`/`ascent-override` en una fuente de respaldo para que no haya salto de diseño al llegar la fuente.

### P7. Caché de recursos públicos (medio)

`/font/*`, `/img/*`, `/js/*` se sirven con `max-age=0`: cada visita repetida revalida cada archivo (un viaje por archivo, costoso con mucha latencia).
- Mover lo que se pueda a `src/` para que Astro le ponga hash (y caché inmutable de un año), o
- Definir encabezados de caché larga para esas rutas en el servidor propio (P2) con `stale-while-revalidate`.
- HTML: `Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=86400` para que la CDN responda sin ir al origen.

### P8. CSS global inflado (medio)

El CSS compartido (31 KB) incluye estilos de la página de ajustes y de controles de formulario que estas páginas no usan, y bloquea el primer pintado.
- Mover los estilos de ajustes (`.settings`, `.kiosk`, `.cp`, `.seg`, etc.) a las páginas que los usan.
- `build.inlineStylesheets: 'auto'` (o `'always'` para las páginas principales) en `astro.config.mjs`: el CSS pequeño va dentro del HTML y se elimina una petición que bloquea el render.

### P9. Fondo animado continuo (medio, CPU en gama baja) · **retirado el 15 dic 2026**

El fondo de olas se eliminó por completo (además de aligerar la CPU, al aplicarle un fundido se perdió su opacidad del 10 % y tapaba el contraste del texto).

`Background.js` recalcula 10 trazados SVG de ancho completo en **cada cuadro** con `requestAnimationFrame`, sin pausa. En teléfonos de gama baja compite con la carga, gasta batería y hace la interfaz menos fluida.
- Arrancarlo después del `load` (o en `requestIdleCallback`), no durante la carga.
- Pausarlo con `document.hidden` y respetar `prefers-reduced-motion` (y quizá `navigator.hardwareConcurrency <= 4` o `deviceMemory`).
- Bajar la frecuencia (30 fps basta) o moverlo a `<canvas>` (un solo pintado por cuadro en vez de 10 cambios de atributo que fuerzan re-pintar SVG).
- Pintar un primer cuadro estático desde el HTML (o un fondo CSS equivalente) para que el fondo exista desde el primer pintado.

### P10. Redirección de la página de inicio (bajo, de producto)

En `/`, si existe `site-last-page` o una landing por defecto, el script hace `location.replace` **después** de descargar todo el HTML de la portada (210 KB). Es una navegación completa extra.
- Mantener la función pero hacerla barata: con el HTML más liviano (P2, P3) el costo baja mucho. Otra opción es resolverla en el servidor con una cookie (redirección 302 antes de enviar nada).

### P11. Navegación entre páginas principales (oportunidad grande)

Para que pasar de `/` a `/projects`, `/scripts` o `/contact` se sienta instantáneo:
- **`prefetch` de Astro** (`prefetch: { prefetchAll: true, defaultStrategy: 'viewport' }` o `'hover'`), o mejor:
- **Speculation Rules API** (`<script type="speculationrules">` con `prerender` y `eagerness: "moderate"`) para las 4 rutas principales: Chrome/Edge (la mayoría de Android) prerenderizan la página al pasar el dedo o el cursor, y la navegación es inmediata.
- Opcional, fase posterior: un **Service Worker** que cachee el "cascarón" (CSS, fuentes, íconos, las 4 páginas) con *stale-while-revalidate*, para que las visitas repetidas carguen sin red, incluso offline.

---

## 4. Problemas por página

### `/` (portada)

| # | Problema | Acción |
|---|---|---|
| H1 | 11 fotos a resolución completa (2,6 MB), todas con carga inmediata | Pedir a Cloudinary el tamaño real: `f_auto,q_auto,c_fill,ar_3:4,g_auto,w_512` (2× de 256 px) y `srcset` con 256/384/512. Estimado: 25 a 50 KB por foto. |
| H2 | Todas las fotos compiten con el contenido | Solo la primera con `fetchpriority="high"` y `width`/`height`; las demás con `loading="lazy"` + `decoding="async"`, o mejor: crear sus `<img>` desde JS cuando el carrusel vaya a mostrarlas (precargar solo la siguiente). |
| H3 | El visor (lightbox) usa las mismas URL | En el visor, pedir una versión grande (`w_1600`) solo al abrirlo. |
| H4 | Primera foto no precargada | `<link rel="preload" as="image" imagesrcset=… imagesizes=…>` de la primera foto en el `<head>`; es el candidato a LCP en móvil. |
| H5 | `<link rel="preconnect" href="https://res.cloudinary.com">` no existe | Añadirlo (solo en la portada), para adelantar el TLS de Cloudinary. |
| H6 | JSON-LD y SEO | Sin problema, es pequeño (1 KB). |

### `/projects`

| # | Problema | Acción |
|---|---|---|
| P1 | El HTML es el más pesado (237 KB): diccionarios + 32 íconos SVG en línea (19 KB) | Los SVG en línea son correctos (evitan peticiones); con compresión bajan a ~4 KB. Revisar si algún SVG del mosaico trae metadatos de Illustrator que se puedan limpiar con SVGO. |
| P2 | Logos de proyectos realizados desde Cloudinary con `loading="lazy"` | Bien. Añadir `width`/`height` y un ancho (`w_`) para no descargar el original. |
| P3 | CSS de la página en archivo aparte (6 KB) | Con `inlineStylesheets`, va en línea. |
| P4 | Tarjetas = destinos probables | Speculation Rules sobre los enlaces del mosaico con `eagerness: "moderate"` (prerender al pasar el cursor / al tocar). |

### `/scripts`

| # | Problema | Acción |
|---|---|---|
| S1 | La lista de códigos se genera en el cliente (`Scripts.js` + highlight.js desde cdnjs) | Generar el HTML en el build: Astro trae Shiki (`<Code />`), que resalta en el servidor con **cero JS**. Los códigos aparecen en el primer pintado. |
| S2 | Dos módulos de dos orígenes, en cadena | Desaparece con S1. Si se mantiene JS, solo el del botón copiar/plegar (unos cientos de bytes). |
| S3 | Íconos de lenguajes (`/img/languages/*.svg`) creados por JS | En línea o con hash desde el build. |
| S4 | CSS de highlight.js cargado en todas las páginas | Solo aquí, o nada si se usa Shiki (estilos en línea). |

### `/contact`

| # | Problema | Acción |
|---|---|---|
| C1 | 9 SVG de redes como `<img>` (9 peticiones revalidadas en cada visita) | Ponerlos en línea en el HTML (son pequeños) o importarlos desde `src/` para que tengan hash y caché inmutable. |
| C2 | `contact-card.svg` | Revisar su peso; si es grande, optimizar con SVGO. |
| C3 | CSS en línea de 2 KB | Bien. |

---

## 5. Plan propuesto por fases

### Fase 1: ganancias grandes con poco riesgo (lo que más se nota) · **aplicada el 14 dic 2026**

Además de los puntos 1 a 6 se aplicaron los ajustes por página: H1 a H5, P2 y P4 de `/projects`, S1 a S4 de `/scripts` (con Shiki, adelantado de la fase 2) y C1 de `/contact`. Pendiente: optimizar `public/img/built/fcen.svg` (60 KB) con SVGO.
1. Quitar el loader en las páginas principales (P1).
2. Fotos de la portada redimensionadas, solo la primera con prioridad, el resto diferidas (H1 a H5).
3. Firestore con importación dinámica después del `load` (P4).
4. KaTeX y CSS de highlight.js solo donde se usan; Feather reemplazado por SVG en build; quitar `preconnect` de Google Fonts (P5).
5. Fuentes a WOFF2 con `font-display: swap` y precarga de la principal (P6).
6. `prefetch`/Speculation Rules entre las 4 páginas principales (P11).

### Fase 2: infraestructura · **aplicada el 14 dic 2026**

Compresión Brotli/gzip precalculada y caché del navegador con `server.mjs`; español por defecto con el HTML ya traducido al compilar y diccionarios fuera del HTML (se descargan solo para inglés o para páginas que traducen en JavaScript); estilos de ajustes fuera del CSS global. Resultado en la portada: de 210 KB a 7 KB transferidos de HTML. `forms.css` se dejó global (lo usan botones de varias páginas y comprimido pesa pocos KB), y el CSS no se insertó en línea para que el navegador lo reutilice entre páginas.
7. Compresión Brotli/gzip y encabezados de caché correctos: servidor propio en modo `middleware` o estático en Firebase Hosting (P2, P7).
8. Diccionarios de traducción: solo lo necesario por página, o texto bilingüe renderizado en el servidor (P3).
9. CSS global depurado e insertado en línea (P8).
10. `/scripts` renderizado en el build con Shiki (S1).

### Fase 3: pulido · **aplicada el 14 dic 2026**

- 11 ya se había hecho en la fase 1.
- 12: `public/sw.js`. Guarda solo las páginas visitadas (con sus archivos), para que una página guardada nunca apunte a archivos de una versión que ya no existe. Probado sin conexión: una página visitada se abre completa y una no visitada muestra un aviso bilingüe.
- 13: se decidió **no** mover la redirección al servidor con cookies, porque obligaría a desactivar la caché de la portada en la CDN y en el Service Worker. En su lugar, la redirección se ejecuta primero en `<head>` y evita descargar diccionarios; con el HTML de 7 KB y la portada en caché el salto es casi inmediato.
- 14: presupuesto automático en el build. Resultado: `/` 51 KB, `/projects` 50 KB, `/scripts` 51 KB, `/contact` 49 KB (antes, ~1 MB sin contar las fotos). Lighthouse no se pudo ejecutar en la sesión (bloqueado por el control automático de permisos).
- Se evaluó dividir las fuentes por rangos Unicode, pero ProductSans ya es casi solo latina (216 glifos): ahorraría un 5 %, no se hizo.
11. Fondo animado diferido, pausado y respetuoso de `prefers-reduced-motion` (P9).
12. Service Worker para visitas repetidas instantáneas y modo sin conexión (P11).
13. Redirección de landing resuelta en el servidor con cookie (P10).
14. Presupuesto de rendimiento: medir con Lighthouse (móvil, 4G lenta) antes y después de cada fase, y fijar metas: **LCP < 1,5 s, TBT < 100 ms, CLS < 0,05, menos de 100 KB transferidos antes del primer pintado**.

---

## 6. Puntos a tener en cuenta

- **Modo kiosco y ajustes web en vivo:** al diferir Firestore (P4), un cambio remoto llega unos cientos de ms más tarde. Los ajustes vigentes siguen aplicándose antes del pintado desde `localStorage`, así que el usuario no nota diferencia.
- **i18n:** cualquier cambio en P3 debe seguir funcionando con `data-i18n`, `i18nGet` y `langchanged`, que usan los proyectos interactivos. Es el cambio más delicado; conviene hacerlo con una prueba en las páginas de proyectos.
- **App Hosting:** el cambio de adaptador o de servidor (P2) debe probarse en un build local (`npm run build && npm start`) antes del push, porque el push publica en producción.
- **Lighthouse:** en esta sesión no se pudo ejecutar Lighthouse; las cifras de este documento salen de descargas directas con `curl` y de la lectura del código.
