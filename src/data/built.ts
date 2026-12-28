export interface LangText {
  en: string
  es: string
}

export interface TechItem {
  name: string
  note: LangText
}

export interface Highlight {
  img: string
  title: LangText
  desc: LangText
}

export type BuiltSize = 'sm' | 'wide' | 'tall' | 'feature'

/** Installable app: download button, QR for desktop visitors and install steps. */
export interface AppDownload {
  href: string
  version: string
  size: string
  qr?: string
  note: LangText
  steps: LangText[]
}

export interface BuiltProject {
  slug: string
  name: string
  logo: string
  /** Monochrome (white) logo, tinted to the theme text color (black on light). */
  mono?: boolean
  hero?: string
  url?: string
  urlLabel?: LangText
  urlNote?: LangText
  download?: AppDownload
  size: BuiltSize
  tags: string[]
  role: LangText
  year: string
  what: LangText
  participation: LangText
  challenge: LangText
  stack: TechItem[]
  highlights: Highlight[]
}

export const built: BuiltProject[] = [
  {
    slug: 'diagnostico-cultivos',
    name: 'Diagnóstico de cultivos',
    logo: '/img/built/diagnostico-cultivos.svg',
    hero: '/img/built/shots/diagnostico-cultivos.png',
    url: 'https://github.com/Juanma0247/diagnostico-de-enfermedades-en-cultivos',
    urlLabel: { en: 'View repository', es: 'Ver repositorio' },
    download: {
      href: 'https://github.com/Juanma0247/diagnostico-de-enfermedades-en-cultivos/releases/latest/download/diagnostico-cultivos.apk',
      version: '0.2.0-beta',
      size: '31 MB',
      qr: '/img/built/diagnostico-cultivos-qr.svg',
      note: {
        en: 'Android 8.0 or later. Beta version with the final model (MobileNetV3-Large, INT8, 4.3 MB). On 8,148 test images it reached a macro F1 of 0.992, where 1 is a perfect score.',
        es: 'Android 8.0 o superior. Versión beta con el modelo final (MobileNetV3-Large, INT8, 4,3 MB). En 8.148 imágenes de prueba obtuvo un F1-macro de 0,992, donde 1 es el puntaje perfecto.',
      },
      steps: [
        { en: 'Download the APK on your phone (or scan the QR code from your computer).', es: 'Descarga el APK en tu celular (o escanea el código QR desde el computador).' },
        { en: 'Open it from the notification or from your Downloads folder.', es: 'Ábrelo desde la notificación o desde la carpeta Descargas.' },
        { en: 'If Android asks, allow "Install unknown apps" for your browser or file manager.', es: 'Si Android lo pide, permite "Instalar apps desconocidas" para tu navegador o gestor de archivos.' },
        { en: 'Install, open it and take a photo of a single leaf, or pick one from your gallery.', es: 'Instala, ábrela y toma la foto de una sola hoja, o elige una de tu galería.' },
      ],
    },
    size: 'wide',
    tags: ['Android', 'PyTorch', 'ExecuTorch', 'Computer Vision'],
    role: { en: 'Team of 4 · Android app and docs', es: 'Equipo de 4 · App Android y documentación' },
    year: '2026',
    what: {
      en: 'You take a photo of a leaf and the app tells you which crop it is and which disease it has, or whether it is healthy. It works on the phone, with no internet, and recognizes 38 cases across 14 crops. It also shows what causes the disease and what to do about it. Inside runs a small neural network (MobileNetV3) trained on the public PlantVillage images. It was the final project for Digital Image Processing at Universidad Nacional de Colombia, Manizales.',
      es: 'Tomas una foto de una hoja y la app te dice qué cultivo es y qué enfermedad tiene, o si está sana. Funciona en el celular, sin internet, y reconoce 38 casos en 14 cultivos. También muestra qué causa la enfermedad y qué hacer. Por dentro usa una red neuronal pequeña (MobileNetV3) entrenada con las imágenes públicas de PlantVillage. Fue el proyecto final de Procesamiento Digital de Imágenes en la Universidad Nacional de Colombia, sede Manizales.',
    },
    participation: {
      en: 'We were four people, each with a role: data, modeling, export and cloud, and mobile and documentation. I built the Android app, its design and its icons. I also organized the repository, wrote the documentation and prepared the notebook that presents the project from start to finish.',
      es: 'Fuimos cuatro personas, cada una con un rol: datos, modelado, exportación y nube, y móvil y documentación. Yo construí la app Android, su diseño y sus íconos. También organicé el repositorio, escribí la documentación y preparé el notebook que presenta el proyecto de principio a fin.',
    },
    challenge: {
      en: 'The hard part was getting a model trained in Python to answer the same on a server and on an offline phone. We fixed common rules: the same data splits, the same class order and the same image preparation. Exported with ExecuTorch, the model gave the same predictions as in PyTorch, in half the time and with 40% less memory. The app uses a compressed version (INT8), 3.8 times smaller and 2.7 times faster. Its macro F1, which summarizes accuracy across all classes, only went from 0.996 to 0.992. We also measured its limits: how much it relies on the lab background and how much it drops on real field photos.',
      es: 'Lo difícil fue lograr que un modelo entrenado en Python respondiera igual en un servidor y en un celular sin conexión. Fijamos reglas comunes: las mismas particiones de datos, el mismo orden de clases y la misma preparación de las imágenes. Exportado con ExecuTorch, el modelo dio las mismas predicciones que en PyTorch, en la mitad del tiempo y con 40 % menos memoria. La app usa una versión comprimida (INT8), 3,8 veces más pequeña y 2,7 veces más rápida. Su F1-macro, que resume el acierto en todas las clases, solo bajó de 0,996 a 0,992. También medimos sus límites: cuánto depende del fondo de laboratorio y cuánto baja con fotos reales de campo.',
    },
    stack: [
      { name: 'Kotlin + Jetpack Compose', note: { en: 'Native Android app with a custom agronomic design.', es: 'App Android nativa con diseño agronómico propio.' } },
      { name: 'ExecuTorch + XNNPACK', note: { en: 'Runs the model on the phone from a single .pte file.', es: 'Ejecuta el modelo en el celular desde un único archivo .pte.' } },
      { name: 'PyTorch + torchvision', note: { en: 'Training of MobileNetV3-Large in two phases, starting from an already trained network.', es: 'Entrenamiento de MobileNetV3-Large en dos fases, a partir de una red ya entrenada.' } },
      { name: 'Google Colab', note: { en: 'GPU training and a notebook that tests the model on random images.', es: 'Entrenamiento con GPU y un notebook que prueba el modelo con imágenes al azar.' } },
      { name: 'Hugging Face Datasets', note: { en: 'Public test set with 8,148 images.', es: 'Conjunto de prueba público con 8.148 imágenes.' } },
    ],
    highlights: [
      {
        img: '/img/built/shots/diagnostico-cultivos-resultado.png',
        title: { en: 'A diagnosis you can act on', es: 'Un diagnóstico con el que puedes actuar' },
        desc: {
          en: 'You see how confident the app is, whether the leaf is healthy, what causes the disease, what to do in the field and which other diseases are likely. When confidence is low, the app says so and asks for a better photo.',
          es: 'Ves qué tan segura está la app, si la hoja está sana, qué causa la enfermedad, qué hacer en el cultivo y qué otras enfermedades son probables. Cuando la confianza es baja, la app lo dice y pide una mejor foto.',
        },
      },
      {
        img: '/img/built/shots/diagnostico-cultivos-benchmark.png',
        title: { en: 'Measured, not assumed', es: 'Medido, no supuesto' },
        desc: {
          en: 'We compared PyTorch and ExecuTorch on the same machine over 200 runs: file size, memory and time. The full version (FP32) keeps every prediction identical. The compressed one (INT8) takes almost 4 times less space and keeps 99.5% of the predictions.',
          es: 'Comparamos PyTorch y ExecuTorch en la misma máquina con 200 ejecuciones: tamaño del archivo, memoria y tiempo. La versión completa (FP32) mantiene idénticas todas las predicciones. La comprimida (INT8) ocupa casi 4 veces menos y conserva el 99,5 % de ellas.',
        },
      },
      {
        img: '/img/built/shots/diagnostico-cultivos-aumento.png',
        title: { en: 'Built for the field, trained in the lab', es: 'Pensado para el campo, entrenado en el laboratorio' },
        desc: {
          en: 'PlantVillage photos were taken in a lab. We cropped, flipped, rotated, recolored and blurred them during training so the model would get used to photos taken by hand outdoors.',
          es: 'Las fotos de PlantVillage se tomaron en un laboratorio. Al entrenar las recortamos, volteamos, giramos, desenfocamos y les cambiamos el color para acostumbrar al modelo a fotos tomadas a mano en exteriores.',
        },
      },
    ],
  },
  {
    slug: 'icfes',
    name: 'Icfes para disciplinados',
    logo: '/img/built/icfes.svg',
    hero: '/img/built/shots/icfes-biblioteca.png',
    url: 'https://icfesparadisciplinados.github.io/pages/login.html',
    urlNote: {
      en: 'Demo account. Document: 0123456789. Password: ABCD',
      es: 'Cuenta de demostración. Documento: 0123456789. Contraseña: ABCD',
    },
    size: 'wide',
    tags: ['Vanilla JS', 'GSAP', 'Firebase'],
    role: { en: 'Sole author', es: 'Autor único' },
    year: '2025',
    what: {
      en: 'A private library to study for Saber 11, the Colombian exam also known as Icfes. You log in and find hundreds of practice documents by subject: maths, reading, science, social studies and English. You can search, preview and download them, and there is a section of external resources.',
      es: 'Una biblioteca privada para estudiar para el Saber 11, el examen del Icfes. Inicias sesión y encuentras cientos de documentos de práctica por materia: matemáticas, lectura, ciencias, sociales e inglés. Puedes buscarlos, verlos antes de descargarlos y consultar una sección de recursos externos.',
    },
    participation: {
      en: 'I designed and built all of it: the interface, the animations, the search and the Firebase database.',
      es: 'Lo diseñé y construí completo: la interfaz, las animaciones, el buscador y la base de datos en Firebase.',
    },
    challenge: {
      en: 'The hard part was organizing hundreds of PDFs so you can find the one you need in seconds. I sorted them by subject and source, and built a search that runs in the browser. I also made sure only registered students can get in. The site is static and uses a single service, Firestore, to store the data.',
      es: 'Lo difícil fue ordenar cientos de PDF para que encuentres el que necesitas en segundos. Los clasifiqué por materia y fuente, e hice un buscador que funciona en el navegador. También me aseguré de que solo entren estudiantes registrados. El sitio es estático y usa un solo servicio, Firestore, para guardar los datos.',
    },
    stack: [
      { name: 'Vanilla JS (ES Modules)', note: { en: 'JavaScript modules, no framework.', es: 'JavaScript en módulos, sin framework.' } },
      { name: 'GSAP + ScrollTrigger', note: { en: 'Animations that follow the scroll.', es: 'Animaciones que siguen el desplazamiento.' } },
      { name: 'Firebase Firestore', note: { en: 'Users and study material storage.', es: 'Almacenamiento de usuarios y material.' } },
      { name: 'GitHub Pages', note: { en: 'Static site hosting.', es: 'Alojamiento del sitio estático.' } },
    ],
    highlights: [
      {
        img: '/img/built/shots/icfes-material.png',
        title: { en: 'Real exam material', es: 'Material de examen real' },
        desc: {
          en: 'Practice questions and readings for every Saber 11 area, ready to preview and download.',
          es: 'Preguntas y lecturas de práctica de cada área del Saber 11, listas para ver y descargar.',
        },
      },
      {
        img: '/img/built/shots/icfes-herramientas.png',
        title: { en: 'Resources in one place', es: 'Recursos en un solo lugar' },
        desc: {
          en: 'Results by year, free mock exams and study channels, gathered so you do not have to look for them one by one.',
          es: 'Resultados por año, simulacros gratis y canales de estudio, reunidos para que no tengas que buscarlos uno por uno.',
        },
      },
    ],
  },
  {
    slug: 'unismp',
    name: 'UNISMP',
    logo: '/img/built/unismp.svg',
    hero: '/img/built/shots/unismp-inicio.png',
    url: 'https://unismp.web.app/',
    size: 'sm',
    tags: ['React', 'Supabase', 'TS'],
    role: { en: 'Team developer', es: 'Desarrollador en equipo' },
    year: '2026',
    what: {
      en: 'The web app of a Minecraft community that plays on the same survival server (SMP means survival multiplayer). It brings together player profiles and rankings, farms, clans, battles, businesses and the history of the server.',
      es: 'La app web de una comunidad de Minecraft que juega en un mismo servidor de supervivencia (SMP significa supervivencia multijugador). Reúne perfiles y clasificaciones de jugadores, granjas, clanes, batallas, negocios y la historia del servidor.',
    },
    participation: {
      en: 'It is a team project. I worked on the React interface and on the connection to the data in Supabase. I also built social features: profiles, rankings, reactions and comments.',
      es: 'Es un proyecto en equipo. Trabajé en la interfaz con React y en la conexión con los datos en Supabase. También construí funciones sociales: perfiles, clasificaciones, reacciones y comentarios.',
    },
    challenge: {
      en: 'Many small features read and write the same data: farms, history, clans, rankings. The challenge was keeping them fast and consistent. We modeled that data in Postgres, checked its types from the database to the screen and cached what had already been fetched, so as not to ask the server for it again.',
      es: 'Muchas funciones pequeñas leen y escriben los mismos datos: granjas, historia, clanes, clasificaciones. El reto fue mantenerlas rápidas y coherentes. Modelamos esos datos en Postgres, comprobamos sus tipos desde la base de datos hasta la pantalla y guardamos en caché lo ya consultado, para no pedirlo de nuevo al servidor.',
    },
    stack: [
      { name: 'React 19 + Vite', note: { en: 'The interface, as a single-page app.', es: 'La interfaz, como aplicación de una sola página.' } },
      { name: 'TypeScript + Zod', note: { en: 'Checked types and data validation while the app runs.', es: 'Tipos comprobados y validación de los datos mientras la app funciona.' } },
      { name: 'Supabase', note: { en: 'Postgres database, sign-in and server functions.', es: 'Base de datos Postgres, inicio de sesión y funciones en el servidor.' } },
      { name: 'TanStack Query', note: { en: 'Cache for server data.', es: 'Caché de los datos del servidor.' } },
      { name: 'Firebase + Tailwind 4', note: { en: 'Extra services and styling.', es: 'Servicios extra y estilos.' } },
    ],
    highlights: [
      {
        img: '/img/built/shots/unismp-jugadores.png',
        title: { en: 'Player rankings', es: 'Clasificación de jugadores' },
        desc: {
          en: 'Each player has a score in ten aspects, such as PvP, redstone, farms, strategy and reputation. You can sort the list by any of them.',
          es: 'Cada jugador tiene un puntaje en diez aspectos, como PvP, redstone, granjas, estrategia y reputación. Puedes ordenar la lista por cualquiera de ellos.',
        },
      },
      {
        img: '/img/built/shots/unismp-granjas.png',
        title: { en: 'Community farms', es: 'Granjas de la comunidad' },
        desc: {
          en: 'A catalogue of the farms players share. Each one shows its type, its size and how much it produces.',
          es: 'Un catálogo de las granjas que comparten los jugadores. Cada una indica su tipo, su tamaño y cuánto produce.',
        },
      },
      {
        img: '/img/built/shots/unismp-lore.png',
        title: { en: 'History and memorable moments', es: 'Historia y momentos memorables' },
        desc: {
          en: 'A timeline the community writes itself, with screenshots and stories of its builds, raids and disasters.',
          es: 'Una línea de tiempo que escribe la propia comunidad, con capturas y relatos de sus construcciones, incursiones y desastres.',
        },
      },
    ],
  },
  {
    slug: 'numero-pi',
    name: 'Número Pi',
    logo: '/img/built/pi.svg',
    hero: '/img/built/shots/numero-pi.png',
    url: 'https://numero-pi.web.app/',
    size: 'sm',
    tags: ['Vanilla JS', 'Firebase'],
    role: { en: 'Sole author', es: 'Autor único' },
    year: '2025',
    what: {
      en: 'A page that shows ten million digits of π. Scroll and explore them.',
      es: 'Una página que muestra diez millones de cifras de π. Desplázate y recórrelas.',
    },
    participation: {
      en: 'I made it on my own, from start to finish.',
      es: 'Lo hice solo, de principio a fin.',
    },
    challenge: {
      en: 'Calculating millions of digits on every visit would be slow. I did it once, ahead of time, and saved the result in text files. The page only has to read one and show it.',
      es: 'Calcular millones de cifras en cada visita sería lento. Lo hice una sola vez, por adelantado, y guardé el resultado en archivos de texto. La página solo tiene que leer uno y mostrarlo.',
    },
    stack: [
      { name: 'Vanilla JS', note: { en: 'Reads the file and shows it, nothing else.', es: 'Lee el archivo y lo muestra, nada más.' } },
      { name: 'Static digit files', note: { en: 'The digits, calculated in advance.', es: 'Las cifras, calculadas por adelantado.' } },
      { name: 'Firebase Hosting', note: { en: 'Serves the text files.', es: 'Entrega los archivos de texto.' } },
    ],
    highlights: [
      {
        img: '/img/built/shots/numero-pi.png',
        title: { en: 'A wall of π', es: 'Un muro de π' },
        desc: {
          en: 'The page is only π: it starts at 3.14159 and fills the screen with digits.',
          es: 'La página es solo π: empieza en 3,14159 y llena la pantalla de cifras.',
        },
      },
    ],
  },
  {
    slug: 'el-condor',
    name: 'El Cóndor',
    logo: '/img/built/condor.png',
    hero: '/img/built/shots/condor-panel.png',
    url: 'https://somoselcondor.com/',
    size: 'feature',
    tags: ['Node.js', 'Express', 'Supabase', 'Cloudinary'],
    role: { en: 'Lead developer', es: 'Desarrollador principal' },
    year: '2026',
    what: {
      en: 'A system to run a real-estate company that sells lots in Tolima, Colombia. Besides the public site, it has an internal area with sales, installments, expenses and permissions in one place. It also covers commissions, invoices, approvals, legal follow-up, reports and backups.',
      es: 'Un sistema para administrar una inmobiliaria que vende lotes en el Tolima. Además del sitio público, tiene un área interna con ventas, cuotas, gastos y permisos en un solo lugar. También cubre comisiones, facturas, aprobaciones, seguimiento jurídico, reportes y respaldos.',
    },
    participation: {
      en: 'I was the lead developer and a consultant. I chose the technologies, helped define the architecture and worked on every layer: the data model, the money calculations and the security.',
      es: 'Fui desarrollador principal y consultor. Elegí las tecnologías, ayudé a definir la arquitectura y trabajé en todas las capas: el modelo de datos, los cálculos de dinero y la seguridad.',
    },
    challenge: {
      en: 'The hard part was understanding how the company really sells: reservations, financing, late interest, commissions and deeds. With that I helped build a data model and more than 20 modules that agree with each other. Money is calculated inside the database, so all of them use the same figures. Each role sees only its part, sign-in has two-step verification, and changes are recorded. I also chose tools that a small team could maintain.',
      es: 'Lo difícil fue entender cómo vende de verdad la empresa: reservas, financiación, intereses de mora, comisiones y escrituras. Con eso ayudé a construir un modelo de datos y más de 20 módulos que coinciden entre sí. El dinero se calcula dentro de la base de datos, para que todos usen las mismas cifras. Cada rol ve solo su parte, el acceso tiene verificación en dos pasos y los cambios quedan registrados. También elegí herramientas que un equipo pequeño pudiera mantener.',
    },
    stack: [
      { name: 'Node.js + Express', note: { en: 'The server, split into controllers, routes and services.', es: 'El servidor, separado en controladores, rutas y servicios.' } },
      { name: 'Supabase (PostgreSQL)', note: { en: 'The database, with the calculations stored inside it.', es: 'La base de datos, con los cálculos guardados dentro de ella.' } },
      { name: 'JWT + 2FA', note: { en: 'Sign-in, roles and two-step verification.', es: 'Inicio de sesión, roles y verificación en dos pasos.' } },
      { name: 'Cloudinary + Multer', note: { en: 'Document and image uploads.', es: 'Subida de documentos e imágenes.' } },
      { name: 'Leaflet', note: { en: 'Interactive map of the lots.', es: 'Mapa interactivo de los lotes.' } },
      { name: 'Nodemailer + esbuild', note: { en: 'Automatic emails and code packaging.', es: 'Correos automáticos y empaquetado del código.' } },
    ],
    highlights: [
      {
        img: '/img/built/shots/condor-mapa.png',
        title: { en: 'Lots on a map', es: 'Lotes en un mapa' },
        desc: {
          en: 'Each lot has a color for its status: available, sold or delivered. You can filter them by price and area.',
          es: 'Cada lote tiene un color según su estado: disponible, vendido o entregado. Puedes filtrarlos por precio y área.',
        },
      },
      {
        img: '/img/built/shots/condor-reportes.png',
        title: { en: 'Consolidated reports', es: 'Reportes consolidados' },
        desc: {
          en: 'Monthly collections, sales by status, overdue payments and expected income for the next twelve months.',
          es: 'Recaudo mensual, ventas por estado, cuotas vencidas e ingresos esperados para los próximos doce meses.',
        },
      },
      {
        img: '/img/built/shots/condor-permisos.png',
        title: { en: 'Permissions by role', es: 'Permisos por rol' },
        desc: {
          en: 'For each role, such as owner, treasurer or surveyor, you choose which modules it sees and what it can do in them.',
          es: 'Para cada rol, como dueño, tesorero o topógrafo, eliges qué módulos ve y qué puede hacer en ellos.',
        },
      },
      {
        img: '/img/built/shots/condor-gastos.png',
        title: { en: 'Operational expenses', es: 'Gastos operativos' },
        desc: {
          en: 'Every expense is recorded by project and category, with its receipt and the running balance. It exports to Excel in one click.',
          es: 'Cada gasto queda registrado por proyecto y categoría, con su comprobante y el saldo acumulado. Se exporta a Excel con un clic.',
        },
      },
    ],
  },
  {
    slug: 'fcen',
    name: 'FCEN, UNAL',
    logo: '/img/built/fcen.svg',
    mono: true,
    hero: '/img/built/shots/fcen-eventos.png',
    url: 'https://fcen.unal.edu.co/',
    size: 'wide',
    tags: ['Next.js', 'TypeScript', 'Firebase', 'PDFKit'],
    role: { en: 'Full-stack developer', es: 'Desarrollador full-stack' },
    year: '2026',
    what: {
      en: 'The website of the Faculty of Exact and Natural Sciences at Universidad Nacional de Colombia, Manizales. I redesign and maintain its public sections: events, professors, programs and conference sites. I also built an internal panel to edit that content and generate official certificates.',
      es: 'El sitio de la Facultad de Ciencias Exactas y Naturales de la Universidad Nacional de Colombia, sede Manizales. Rediseño y mantengo sus secciones públicas: eventos, profesores, programas y sitios de congresos. También construí un panel interno para editar ese contenido y generar certificados oficiales.',
    },
    participation: {
      en: 'I restructured, automated and designed sections of the public site. I also built fcenedit, the panel where the faculty manages its content and documents.',
      es: 'Reestructuré, automaticé y diseñé secciones del sitio público. También construí fcenedit, el panel donde la facultad administra su contenido y sus documentos.',
    },
    challenge: {
      en: 'The challenge was letting anyone at the faculty update the site without touching code. Events and professors come from Google Sheets the faculty already used: someone edits a row and the page changes. Certificates are generated on the server as PDFs. All of it follows the brand, accessibility and approval rules of a public institution.',
      es: 'El reto fue que cualquier persona de la facultad pudiera actualizar el sitio sin tocar código. Los eventos y los profesores salen de hojas de cálculo de Google que la facultad ya usaba: alguien edita una fila y la página cambia. Los certificados se generan en el servidor como PDF. Todo cumple las normas de marca, accesibilidad y aprobación de una institución pública.',
    },
    stack: [
      { name: 'Next.js 16 + React 19', note: { en: 'The fcenedit panel.', es: 'El panel fcenedit.' } },
      { name: 'TypeScript + Tailwind 4', note: { en: 'Checked types and interface styles.', es: 'Tipos comprobados y estilos de la interfaz.' } },
      { name: 'Firebase + Cloudinary', note: { en: 'Sign-in and image storage.', es: 'Inicio de sesión y almacenamiento de imágenes.' } },
      { name: 'Google Sheets API', note: { en: 'Spreadsheets as a data source.', es: 'Hojas de cálculo como fuente de datos.' } },
      { name: 'PDFKit + svg-to-pdfkit', note: { en: 'Certificates generated on the server.', es: 'Certificados generados en el servidor.' } },
      { name: 'HTML / CSS / JS', note: { en: 'The public fcen.unal.edu.co sections.', es: 'Las secciones públicas de fcen.unal.edu.co.' } },
    ],
    highlights: [
      {
        img: '/img/built/shots/fcen-profesores.png',
        title: { en: 'Professors directory', es: 'Directorio de profesores' },
        desc: {
          en: 'All the professors in one page, with search and filters by department, dedication and category. It used to be a fixed page. Now the team updates it from a spreadsheet.',
          es: 'Todos los profesores en una página, con búsqueda y filtros por departamento, dedicación y categoría. Antes era una página fija. Ahora el equipo la actualiza desde una hoja de cálculo.',
        },
      },
      {
        img: '/img/built/shots/fcen-congreso.png',
        title: { en: 'Conference sites', es: 'Sitios de congresos' },
        desc: {
          en: 'Complete pages for each event, such as the International Materials Congress, with their own image, agenda and registration inside the faculty site.',
          es: 'Páginas completas para cada evento, como el Congreso Internacional de Materiales, con imagen, agenda e inscripción propias dentro del sitio de la facultad.',
        },
      },
    ],
  },
  {
    slug: 'prevensur',
    name: 'Droguerías Prevensur',
    logo: '/img/built/prevensur.svg',
    hero: '/img/built/shots/prevensur.png',
    url: 'https://drogueriasprevensur.com/',
    size: 'sm',
    tags: ['Full-stack', 'UI Design', 'E-commerce'],
    role: { en: 'Full-stack developer', es: 'Desarrollador full-stack' },
    year: '2023',
    what: {
      en: 'An online drugstore from Pasto, Colombia. It sells medicines, personal care and health products, with home delivery.',
      es: 'Una droguería en línea de Pasto, Colombia. Vende medicamentos, cuidado personal y productos de salud, con entrega a domicilio.',
    },
    participation: {
      en: 'In 2023 I worked as a full-stack developer on the store. I fixed code and data, added features and redesigned several sections. The site is still online.',
      es: 'En 2023 trabajé como desarrollador full-stack en la tienda. Corregí código y datos, agregué funciones y rediseñé varias secciones. El sitio sigue en línea.',
    },
    challenge: {
      en: 'In an online drugstore you need to find the product and trust the store in seconds. I reorganized the catalogue, the categories and the promotions to make that easier.',
      es: 'En una droguería en línea debes encontrar el producto y confiar en la tienda en segundos. Reorganicé el catálogo, las categorías y las promociones para facilitarlo.',
    },
    stack: [
      { name: 'Full-stack web', note: { en: 'The store and its internal area.', es: 'La tienda y su área interna.' } },
      { name: 'UI design & restructuring', note: { en: 'Page layout, sections and visual design.', es: 'Distribución de las páginas, secciones y diseño visual.' } },
      { name: 'E-commerce', note: { en: 'Catalog, cart and categories.', es: 'Catálogo, carrito y categorías.' } },
    ],
    highlights: [
      {
        img: '/img/built/shots/prevensur.png',
        title: { en: 'The home page', es: 'La página de inicio' },
        desc: {
          en: 'Search, categories and promotions in view from the start, along with the services of the drugstore: 24-hour branches, delivery and phone support.',
          es: 'Buscador, categorías y promociones a la vista desde el inicio, junto con los servicios de la droguería: puntos 24 horas, domicilios y atención telefónica.',
        },
      },
    ],
  },
  {
    slug: 'arcur',
    name: 'Catálogo boutique Arcur',
    logo: '/img/built/arcur.svg',
    hero: '/img/built/shots/arcur.png',
    url: 'https://boutiquearcurcolombia.web.app/',
    size: 'sm',
    tags: ['Vanilla JS', 'Firebase', 'CRUD engine'],
    role: { en: 'Sole author', es: 'Autor único' },
    year: '2024',
    what: {
      en: 'The product catalogue of Arcur, a Colombian clothing brand. It has two parts: the store customers see and an admin panel to manage products, prices and offers.',
      es: 'El catálogo de productos de Arcur, una marca de ropa colombiana. Tiene dos partes: la tienda que ven los clientes y un panel de administración para gestionar productos, precios y ofertas.',
    },
    participation: {
      en: 'I made it on my own, with no frameworks and no AI help.',
      es: 'Lo hice solo, sin frameworks y sin ayuda de IA.',
    },
    challenge: {
      en: 'I wanted a complete admin panel without using a framework. I wrote my own generator of forms and tables, connected directly to the database. That is how I understood what a framework solves.',
      es: 'Quería un panel de administración completo sin usar un framework. Escribí mi propio generador de formularios y tablas, conectado directamente a la base de datos. Así entendí qué resuelve un framework.',
    },
    stack: [
      { name: 'Vanilla JS (ES Modules)', note: { en: 'The store and the panel, no framework.', es: 'La tienda y el panel, sin framework.' } },
      { name: 'Firebase Firestore + Storage', note: { en: 'Products, offers and images.', es: 'Productos, ofertas e imágenes.' } },
      { name: 'Home-made CRUD engine', note: { en: 'Creates the forms and tables to add, edit and delete.', es: 'Crea los formularios y las tablas para agregar, editar y borrar.' } },
    ],
    highlights: [
      {
        img: '/img/built/shots/arcur.png',
        title: { en: 'Store and offers', es: 'Tienda y ofertas' },
        desc: {
          en: 'The catalogue customers see, with categories and discount labels.',
          es: 'El catálogo que ven los clientes, con categorías y etiquetas de descuento.',
        },
      },
    ],
  },
  {
    slug: 'ludix',
    name: 'Ludix',
    logo: '/img/built/ludix.svg',
    url: 'http://ludixunal.com/',
    size: 'sm',
    tags: ['Next.js', 'FastAPI', 'WebGL', 'AI'],
    role: { en: 'Consultant and support developer', es: 'Consultor y desarrollador de apoyo' },
    year: '2026',
    what: {
      en: 'A learning platform with courses, quizzes and Mentor AI, a chat that answers questions. The interface uses Next.js and the server uses FastAPI, in Python.',
      es: 'Una plataforma de aprendizaje con cursos, cuestionarios y Mentor AI, un chat que responde preguntas. La interfaz usa Next.js y el servidor usa FastAPI, en Python.',
    },
    participation: {
      en: 'I advised on the architecture, fixed errors and built specific pieces of the interface and the server.',
      es: 'Asesoré la arquitectura, corregí errores y construí piezas puntuales de la interfaz y del servidor.',
    },
    challenge: {
      en: 'I joined a project that others had written. The challenge was understanding their code, finding where it could fail and fixing it without affecting the rest.',
      es: 'Llegué a un proyecto que otras personas habían escrito. El reto fue entender su código, encontrar dónde podía fallar y corregirlo sin afectar el resto.',
    },
    stack: [
      { name: 'Next.js 16 + React 19', note: { en: 'The interface.', es: 'La interfaz.' } },
      { name: 'FastAPI + SQLAlchemy', note: { en: 'The server, in Python.', es: 'El servidor, en Python.' } },
      { name: 'PostgreSQL + Argon2 + JWT', note: { en: 'Data and secure sign-in.', es: 'Datos e inicio de sesión seguro.' } },
      { name: 'AI SDK (OpenAI)', note: { en: 'Mentor AI, which looks up the course material before answering.', es: 'Mentor AI, que consulta el material antes de responder.' } },
      { name: 'Three.js / OGL (WebGL)', note: { en: 'Animated backgrounds.', es: 'Fondos animados.' } },
      { name: 'MUI · Tailwind · KaTeX', note: { en: 'Interface, styles and math formulas.', es: 'Interfaz, estilos y fórmulas matemáticas.' } },
    ],
    highlights: [],
  },
]
