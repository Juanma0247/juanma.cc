// «Áreas y habilidades» de /about. Se revisa como mínimo cada 3 meses con la
// guía ../auxfiles/sobre-mi/MANTENIMIENTO.md (fuente: PERFIL.md y el
// cuestionario). Al revisar, actualizar `UPDATED`: el build avisa si pasa de
// 92 días. Sin niveles ni barras: cada habilidad se respalda con ejemplos.

export interface LangText { en: string, es: string }

export interface Evidence {
  label: LangText
  href: string
}

export type Decor = 'proof' | 'fit' | 'layers' | 'system' | 'network' | 'people'

export interface Area {
  id: string
  decor: Decor
  title: LangText
  summary: LangText
  detail: LangText
  points: LangText[]
  evidence: Evidence[]
  tools?: string[]
}

export const UPDATED = '2026-12-26'

export const PROFILE: LangText = {
  en: 'I turn new problems into systems that work. I decide what to build and why, direct the AI agents that build it and check that the result is correct.',
  es: 'Convierto problemas nuevos en sistemas que funcionan. Decido qué construir y por qué, dirijo a los agentes de IA que lo construyen y compruebo que el resultado sea correcto.',
}

const t = (en: string, es: string): LangText => ({ en, es })

export const AREAS: Area[] = [
  {
    id: 'foundations',
    decor: 'proof',
    title: t('Computing and mathematical foundations', 'Fundamentos de computación y matemáticas'),
    summary: t(
      'Algorithms, complexity and mathematical models. They tell me whether a solution is correct or only seems to work.',
      'Algoritmos, complejidad y modelos matemáticos. Con ellos sé si una solución es correcta o solo parece funcionar.',
    ),
    detail: t(
      'I design algorithms for new problems and prove that they are correct. I can also tell when no fast solution is known for every case of a problem (NP-completeness) and which approximation to use instead. I describe phenomena with calculus, differential equations and dynamical systems, and simulate them with numerical methods.',
      'Diseño algoritmos para problemas nuevos y demuestro que son correctos. También reconozco cuándo no se conoce una solución rápida para todos los casos de un problema (NP-completitud) y qué aproximación usar en su lugar. Describo fenómenos con cálculo, ecuaciones diferenciales y sistemas dinámicos, y los simulo con métodos numéricos.',
    ),
    points: [
      t('Algorithms: designing them, proving them correct (invariants and induction) and calculating how their cost grows.', 'Algoritmos: diseñarlos, demostrar que son correctos (invariantes e inducción) y calcular cómo crece su costo.'),
      t('Computational complexity: knowing how hard a problem is and approximating when there is no efficient solution.', 'Complejidad computacional: saber qué tan difícil es un problema y aproximar cuando no hay una solución eficiente.'),
      t('Theory of computation: automata, regular expressions, Turing machines.', 'Teoría de la computación: autómatas, expresiones regulares y máquinas de Turing.'),
      t('Continuous models: differential equations, linear and nonlinear systems, and numerical methods.', 'Modelos continuos: ecuaciones diferenciales, sistemas lineales y no lineales, y métodos numéricos.'),
      t('Probability, Bayesian statistics, combinatorics and cryptography.', 'Probabilidad, estadística bayesiana, combinatoria y criptografía.'),
    ],
    evidence: [
      { label: t('Turing machine', 'Máquina de Turing'), href: '/projects/turing-machine' },
      { label: t('Regular expressions', 'Expresiones regulares'), href: '/projects/regular-expressions' },
      { label: t('Enumeration of Σ*', 'Enumeración de Σ*'), href: '/projects/sigma-star-enum' },
      { label: t('Cantor pairing', 'Emparejamiento de Cantor'), href: '/projects/cantor-pairing' },
      { label: t('Nonlinear systems', 'Sistemas no lineales'), href: '/projects/nonlinear-systems' },
      { label: t('Classical mechanics', 'Física mecánica'), href: '/projects/fisica-mecanica' },
      { label: t('Hill cipher', 'Cifrado de Hill'), href: '/projects/hill-cipher' },
    ],
    tools: ['Python', 'NumPy', 'pandas', 'LaTeX'],
  },
  {
    id: 'research',
    decor: 'fit',
    title: t('Research and scientific modelling', 'Investigación y modelado científico'),
    summary: t(
      'Clear questions, experiments that others can repeat and results told as they are.',
      'Preguntas claras, experimentos que otros pueden repetir y resultados contados como son.',
    ),
    detail: t(
      'I start from theory, state a hypothesis, try alternatives, measure and improve. That is how I have worked in modelling and simulation, digital image processing and machine learning, and also in field work and academic papers.',
      'Parto de la teoría, planteo una hipótesis, pruebo alternativas, mido y mejoro. Así he trabajado en modelado y simulación, procesamiento digital de imágenes y aprendizaje automático, y también en trabajo de campo y artículos académicos.',
    ),
    points: [
      t('Experiments: designing them, testing a hypothesis and drawing conclusions with statistics.', 'Experimentos: diseñarlos, poner a prueba una hipótesis y sacar conclusiones con estadística.'),
      t('Modelling and simulation: Monte Carlo (repeating a calculation with random values), numerical integration and stability.', 'Modelado y simulación: Monte Carlo (repetir un cálculo con valores al azar), integración numérica y estabilidad.'),
      t('Digital image processing and computer vision.', 'Procesamiento digital de imágenes y visión por computador.'),
      t('Papers, reports and academic material written in LaTeX.', 'Artículos, informes y material académico escritos en LaTeX.'),
    ],
    evidence: [
      { label: t('Crop disease diagnosis', 'Diagnóstico de cultivos'), href: '/projects/built/diagnostico-cultivos' },
      { label: t('Probability distributions', 'Funciones de distribución'), href: '/projects/distribution-functions' },
      { label: t('Bernoulli trials', 'Ensayos de Bernoulli'), href: '/projects/bernoulli' },
      { label: t('ORCID profile', 'Perfil ORCID'), href: 'https://orcid.org/0009-0005-0892-0631' },
    ],
    tools: ['Jupyter', 'Google Colab', 'PyTorch', 'LaTeX'],
  },
  {
    id: 'information',
    decor: 'layers',
    title: t('Visualization, design and learning', 'Visualización, diseño y aprendizaje'),
    summary: t(
      'I explain complex ideas with visualizations you can play with, and I design experiences that teach.',
      'Explico ideas complejas con visualizaciones que puedes manipular y diseño experiencias que enseñan.',
    ),
    detail: t(
      'I am interested in how people learn and in what makes an explanation work. I turn concepts from mathematics and computing into tools that you understand by using them. I design each interface from what the people who use it need. I also built the 2ˣ identity of this site, with geometry.',
      'Me interesa cómo aprende una persona y qué hace que una explicación funcione. Convierto conceptos de matemáticas y computación en herramientas que se entienden al usarlas. Diseño cada interfaz a partir de lo que necesita quien la usa. También construí la identidad 2ˣ de este sitio, con geometría.',
    ),
    points: [
      t('Interactive visualizations of mathematics, physics and the theory of computation.', 'Visualizaciones interactivas de matemáticas, física y teoría de la computación.'),
      t('Interfaces: from research with the people who use them to the design system.', 'Interfaces: desde la investigación con quienes las usan hasta el sistema de diseño.'),
      t('The 2ˣ brand, built with ruler and compass.', 'La marca 2ˣ, construida con regla y compás.'),
      t('Study material for the Saber 11 exam and university tutoring.', 'Material para preparar el examen Saber 11 y monitorías universitarias.'),
    ],
    evidence: [
      { label: t('Linear systems', 'Sistemas lineales'), href: '/projects/linear-systems' },
      { label: t('Sorting algorithms', 'Algoritmos de ordenamiento'), href: '/projects/sorting' },
      { label: t('Fanctal', 'Fanctal'), href: '/projects/fanctal' },
      { label: t('2ˣ brand', 'Marca 2ˣ'), href: '/brand' },
      { label: t('Icfes for the disciplined', 'Icfes para disciplinados'), href: '/projects/built/icfes' },
    ],
    tools: ['Illustrator', 'Photoshop', 'Adobe XD', 'SVG', 'Canvas'],
  },
  {
    id: 'systems',
    decor: 'system',
    title: t('From problem to system', 'Del problema al sistema'),
    summary: t(
      'I understand what you need, design the system and answer for it once it is in use.',
      'Entiendo lo que necesitas, diseño el sistema y respondo por él cuando ya está en uso.',
    ),
    detail: t(
      'I started building software for real clients before AI wrote code. There I learned what is hardest to delegate: understanding what is needed, estimating honestly, deciding the architecture and answering when something fails. Today I design complete systems, like this site, which connects in real time with my Android and Windows apps.',
      'Empecé a construir software para clientes reales antes de que la IA escribiera código. Ahí aprendí lo más difícil de delegar: entender qué se necesita, estimar con honestidad, decidir la arquitectura y responder cuando algo falla. Hoy diseño sistemas completos, como este sitio, que se conecta en tiempo real con mis apps de Android y Windows.',
    ),
    points: [
      t('Requirements, estimates and scope, agreed with each client.', 'Requisitos, tiempos y alcance, acordados con cada cliente.'),
      t('Architecture: components, data, real-time sync and what to do when something fails.', 'Arquitectura: componentes, datos, sincronización en tiempo real y qué hacer cuando algo falla.'),
      t('Relational and real-time databases (PostgreSQL, Supabase and Firebase).', 'Bases de datos relacionales y en tiempo real (PostgreSQL, Supabase y Firebase).'),
      t('Cloud, continuous deployment and backups, and handling incidents in systems already in use.', 'Nube, despliegue continuo y respaldos, y atención de incidentes en sistemas que ya están en uso.'),
      t('Security and privacy: sign-in, encryption and personal data protection (Colombian Law 1581).', 'Seguridad y privacidad: inicio de sesión, cifrado y protección de datos personales (Ley 1581).'),
    ],
    evidence: [
      { label: t('FCEN, UNAL', 'FCEN, UNAL'), href: '/projects/built/fcen' },
      { label: t('El Cóndor', 'El Cóndor'), href: '/projects/built/el-condor' },
      { label: t('UNISMP', 'UNISMP'), href: '/projects/built/unismp' },
      { label: t('Prevensur', 'Prevensur'), href: '/projects/built/prevensur' },
      { label: t('Ludix', 'Ludix'), href: '/projects/built/ludix' },
    ],
    tools: ['TypeScript', 'Node.js', 'PostgreSQL', 'Supabase', 'Firebase', 'Docker', 'Git'],
  },
  {
    id: 'ai',
    decor: 'network',
    title: t('AI and agents: build, direct, verify', 'IA y agentes: construir, dirigir y verificar'),
    summary: t(
      'I give AI agents context, rules and criteria, and check the result in the product.',
      'Les doy a los agentes de IA contexto, reglas y criterios, y compruebo el resultado en el producto.',
    ),
    detail: t(
      'Agents now write the code. My job is to decide what to build, give them the right context and check that the result is what was needed. For that I prepare environments with instructions, memory, permissions, custom commands and approval steps, so they can work on large systems in use without damaging them. I also train models, such as the one that recognizes crop diseases on the phone, made as a team.',
      'Los agentes ya escriben el código. Mi trabajo es decidir qué construir, darles el contexto correcto y comprobar que el resultado es lo que se necesitaba. Para eso preparo entornos con instrucciones, memoria, permisos, comandos propios y pasos de aprobación, de modo que puedan trabajar en sistemas grandes y en uso sin dañarlos. También entreno modelos, como el que reconoce enfermedades de cultivos en el teléfono, hecho en equipo.',
    ),
    points: [
      t('Large projects with coding agents: specification, context and review of the result.', 'Proyectos grandes con agentes de código: especificación, contexto y revisión del resultado.'),
      t('Agent environments: instructions, custom commands, permissions, memory and MCP servers, which connect them with other tools.', 'Entornos para agentes: instrucciones, comandos propios, permisos, memoria y servidores MCP, que los conectan con otras herramientas.'),
      t('Deep learning and computer vision with PyTorch, with models that run on the phone without internet.', 'Aprendizaje profundo y visión por computador con PyTorch, con modelos que funcionan en el teléfono sin internet.'),
      t('Prompts and context designed methodically, and agents that use tools.', 'Prompts y contexto diseñados con método, y agentes que usan herramientas.'),
    ],
    evidence: [
      { label: t('Crop disease diagnosis', 'Diagnóstico de cultivos'), href: '/projects/built/diagnostico-cultivos' },
      { label: t('FCEN, UNAL', 'FCEN, UNAL'), href: '/projects/built/fcen' },
      { label: t('This site', 'Este sitio'), href: '/' },
    ],
    tools: ['Claude Code', 'MCP', 'PyTorch', 'ExecuTorch', 'scikit-learn'],
  },
  {
    id: 'people',
    decor: 'people',
    title: t('Working with people', 'Trabajo con personas'),
    summary: t(
      'I explain technical things so you can decide well, I teach, and I deliver what I promise.',
      'Explico lo técnico para que puedas decidir bien, enseño y cumplo lo que prometo.',
    ),
    detail: t(
      'I explain technical problems in simple words so that others can decide. I have been a university tutor and teaching assistant, and I coordinate projects with teams. Marathons and mountains leave me discipline: I prioritize, meet deadlines and finish what I start.',
      'Explico problemas técnicos con palabras sencillas para que otros puedan decidir. He sido monitor y tutor universitario, y coordino proyectos con equipos. La maratón y la montaña me dejan disciplina: priorizo, cumplo fechas y termino lo que empiezo.',
    ),
    points: [
      t('Communication with clients and users, with patience and honesty.', 'Comunicación con clientes y usuarios, con paciencia y sinceridad.'),
      t('University tutoring and teaching assistance.', 'Monitorías y tutorías universitarias.'),
      t('Technical leadership of projects and teams.', 'Liderazgo técnico de proyectos y equipos.'),
      t('Organizing my own work: priorities, estimates and deadlines.', 'Organización de mi trabajo: prioridades, tiempos y fechas.'),
      t('Outside the code: marathons, hiking, and Minecraft farms and mechanisms.', 'Fuera del código: maratones, senderismo, y granjas y mecanismos de Minecraft.'),
    ],
    evidence: [
      { label: t('El Cóndor (lead)', 'El Cóndor (líder)'), href: '/projects/built/el-condor' },
      { label: t('Crop diagnosis (team of 4)', 'Diagnóstico de cultivos (equipo de 4)'), href: '/projects/built/diagnostico-cultivos' },
      { label: t('Minecraft coordinates', 'Coordenadas de Minecraft'), href: '/tools/minecraft-coords' },
    ],
  },
]

// What Juanma is developing now: lower experience but high interest in the
// questionnaire. Visible as «Aprendiendo ahora».
export const LEARNING: LangText[] = [
  t('Compilers and languages made for one specific task', 'Compiladores y lenguajes hechos para una tarea específica'),
  t('Formal methods: proving that a program is correct (Lean, TLA+)', 'Métodos formales: demostrar que un programa es correcto (Lean, TLA+)'),
  t('AI that answers from documents (RAG) and search by meaning', 'IA que responde a partir de documentos (RAG) y búsqueda por significado'),
  t('AI models that run on your own device', 'Modelos de IA que funcionan en tu propio equipo'),
  t('High-performance computing: GPU, parallelism, WebAssembly', 'Computación de alto rendimiento: GPU, paralelismo y WebAssembly'),
  t('How to evaluate and protect AI systems', 'Cómo evaluar y proteger sistemas con IA'),
  t('Web accessibility (WCAG)', 'Accesibilidad web (WCAG)'),
  t('How we learn and how to design for teaching', 'Cómo aprendemos y cómo diseñar para enseñar'),
]

export interface Milestone {
  years: string
  title: LangText
  place: LangText
  note?: LangText
}

export const PATH: Milestone[] = [
  {
    years: '2023 –',
    title: t('Computer Science', 'Ciencias de la Computación'),
    place: t('Universidad Nacional de Colombia, Manizales', 'Universidad Nacional de Colombia, Sede Manizales'),
  },
  {
    years: '2023',
    title: t('Software analyst and developer', 'Analista y desarrollador de software'),
    place: t('Prevensur pharmacy chain · 7 months', 'Cadena de droguerías Prevensur · 7 meses'),
    note: t('I fixed errors in code and data, added features and worked on the store infrastructure: networks, cameras and backup systems.', 'Corregí errores en el código y los datos, añadí funciones y trabajé en la infraestructura de las tiendas: redes, cámaras y sistemas de respaldo.'),
  },
  {
    years: '2021 – 2023',
    title: t('Technologist in Information Systems Analysis and Development', 'Tecnólogo en Análisis y Desarrollo de Sistemas de Información'),
    place: t('SENA (virtual)', 'SENA (virtual)'),
  },
  {
    years: '2020',
    title: t('Academic high school diploma', 'Bachiller académico'),
    place: t('Institución Educativa Las Mesas, El Tablón, Nariño', 'Institución Educativa Las Mesas, El Tablón, Nariño'),
  },
]

export const LANGUAGES: LangText[] = [
  t('Spanish · native', 'Español · nativo'),
  t('English · B2 (fluent technical reading)', 'Inglés · B2 (lectura técnica fluida)'),
]
