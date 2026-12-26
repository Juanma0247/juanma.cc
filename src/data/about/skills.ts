// «Áreas y habilidades» de /about. Se revisa como mínimo cada 3 meses con la
// guía ../auxfiles/sobre-mi/MANTENIMIENTO.md (fuente: PERFIL.md y el
// cuestionario). Al revisar, actualizar `UPDATED`: el build avisa si pasa de
// 92 días. Sin niveles ni barras: cada habilidad se respalda con ejemplos.

export interface LangText { en: string, es: string }

export interface Evidence {
  label: LangText
  href: string
}

export interface Course {
  name: LangText
  grade: string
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
  courses?: Course[]
  tools?: string[]
}

export const UPDATED = '2026-12-26'

export const PROFILE: LangText = {
  en: 'A computer scientist who turns new problems into systems that work: I define what to build and why, direct AI agents to build it, and use mathematics and theory to check that the result is correct.',
  es: 'Científico de la computación que convierte problemas nuevos en sistemas que funcionan: defino qué construir y por qué, dirijo agentes de IA para construirlo y uso las matemáticas y la teoría para comprobar que el resultado es correcto.',
}

const t = (en: string, es: string): LangText => ({ en, es })
const course = (en: string, es: string, grade: string): Course => ({ name: t(en, es), grade })

export const AREAS: Area[] = [
  {
    id: 'foundations',
    decor: 'proof',
    title: t('Computing and mathematical foundations', 'Fundamentos de computación y matemáticas'),
    summary: t(
      'Provable algorithms, complexity and mathematical models: the base for knowing when a solution is correct and not just apparently working.',
      'Algoritmos demostrables, complejidad y modelos matemáticos: la base para saber cuándo una solución es correcta y no solo parece funcionar.',
    ),
    detail: t(
      'I design algorithms for new problems and prove them correct with invariants and induction. I can tell when a problem has no efficient solution (reductions, NP-completeness) and which approximation to use instead. I model phenomena with calculus, differential equations and dynamical systems, and simulate them with numerical methods.',
      'Diseño algoritmos para problemas nuevos y demuestro que son correctos con invariantes e inducción. Sé reconocer cuándo un problema no admite una solución eficiente (reducciones, NP-completitud) y qué aproximación usar en su lugar. Modelo fenómenos con cálculo, ecuaciones diferenciales y sistemas dinámicos, y los simulo con métodos numéricos.',
    ),
    points: [
      t('Algorithm design and correctness: invariants, induction, complexity analysis.', 'Diseño de algoritmos y su corrección: invariantes, inducción y análisis de complejidad.'),
      t('Computational complexity: reductions and approximations when no efficient solution exists.', 'Complejidad computacional: reducciones y aproximaciones cuando no hay solución eficiente.'),
      t('Theory of computation: automata, regular expressions, Turing machines.', 'Teoría de la computación: autómatas, expresiones regulares y máquinas de Turing.'),
      t('Continuous modelling: differential equations, linear and nonlinear systems, numerical methods.', 'Modelado continuo: ecuaciones diferenciales, sistemas lineales y no lineales, métodos numéricos.'),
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
    courses: [
      course('Numerical analysis', 'Análisis numérico', '5.0'),
      course('Physics: mechanics', 'Física: mecánica', '5.0'),
      course('Algorithm analysis and design', 'Análisis y diseño de algoritmos', '4.8'),
      course('Theory of computation', 'Teoría de la computación', '4.8'),
      course('Cryptography and security', 'Criptografía y seguridad', '4.5'),
    ],
    tools: ['Python', 'NumPy', 'pandas', 'LaTeX'],
  },
  {
    id: 'research',
    decor: 'fit',
    title: t('Research and scientific modelling', 'Investigación y modelado científico'),
    summary: t(
      'Well-posed questions, reproducible experiments and honestly reported results.',
      'Preguntas bien planteadas, experimentos reproducibles y resultados reportados con honestidad.',
    ),
    detail: t(
      'I work with the scientific method: start from theory, state hypotheses, try alternatives, measure and improve. I have applied it in modelling and simulation, digital image processing and machine learning, as well as in field work and academic papers.',
      'Trabajo con el método científico: parto de la teoría, planteo hipótesis, pruebo alternativas, mido y mejoro. Lo he aplicado en modelado y simulación, procesamiento digital de imágenes y aprendizaje automático, y también en trabajo de campo y artículos académicos.',
    ),
    points: [
      t('Experiment design, hypothesis testing and statistical inference.', 'Diseño de experimentos, pruebas de hipótesis e inferencia estadística.'),
      t('Modelling and simulation of systems: Monte Carlo, numerical integration, stability.', 'Modelado y simulación de sistemas: Monte Carlo, integración numérica y estabilidad.'),
      t('Digital image processing and computer vision.', 'Procesamiento digital de imágenes y visión por computador.'),
      t('Rigorous scientific writing in LaTeX: papers, reports and academic material.', 'Escritura científica rigurosa en LaTeX: artículos, informes y material académico.'),
    ],
    evidence: [
      { label: t('Crop disease diagnosis', 'Diagnóstico de cultivos'), href: '/projects/built/diagnostico-cultivos' },
      { label: t('Probability distributions', 'Funciones de distribución'), href: '/projects/distribution-functions' },
      { label: t('Bernoulli trials', 'Ensayos de Bernoulli'), href: '/projects/bernoulli' },
      { label: t('ORCID profile', 'Perfil ORCID'), href: 'https://orcid.org/0009-0005-0892-0631' },
    ],
    courses: [
      course('Modelling and simulation', 'Modelado y simulación', '4.6'),
      course('Digital image processing', 'Procesamiento digital de imágenes', '4.6'),
    ],
    tools: ['Jupyter', 'Google Colab', 'PyTorch', 'LaTeX'],
  },
  {
    id: 'information',
    decor: 'layers',
    title: t('Visualization, design and learning', 'Visualización, diseño y aprendizaje'),
    summary: t(
      'Explaining complex ideas with interactive visualizations and designing experiences that teach.',
      'Explicar ideas complejas con visualizaciones interactivas y diseñar experiencias que enseñan.',
    ),
    detail: t(
      'I am fascinated by how people learn and by what makes an explanation work. I turn concepts from mathematics and computing into interactive tools that are understood by playing with them, and I design interfaces starting from what the user actually needs. The 2ˣ identity of this site is my own geometric construction.',
      'Me apasiona cómo aprende una persona y qué hace que una explicación funcione. Convierto conceptos de matemáticas y computación en herramientas interactivas que se entienden manipulándolas, y diseño interfaces partiendo de lo que el usuario necesita de verdad. La identidad 2ˣ de este sitio es una construcción geométrica propia.',
    ),
    points: [
      t('Interactive visualizations to teach mathematics, physics and the theory of computation.', 'Visualizaciones interactivas para enseñar matemáticas, física y teoría de la computación.'),
      t('Interaction and interface design, from user research to the design system.', 'Diseño de interacción e interfaces, desde la investigación con usuarios hasta el sistema de diseño.'),
      t('Visual identity built with ruler and compass (the 2ˣ brand).', 'Identidad gráfica construida con regla y compás (la marca 2ˣ).'),
      t('Educational technology: study material for the Saber 11 exam and university tutoring.', 'Tecnología educativa: material para preparar el examen Saber 11 y monitorías universitarias.'),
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
      'Understanding what a client really needs, designing the architecture and answering for the system in production.',
      'Entender lo que un cliente necesita de verdad, diseñar la arquitectura y responder por el sistema en producción.',
    ),
    detail: t(
      'I was building software for real clients years before AI wrote code, and that left me with what is hardest to delegate: gathering requirements, estimating honestly, deciding the architecture and answering when something fails. Today I design complete ecosystems, like this site, connected in real time with my own Android and Windows apps.',
      'Ya construía software para clientes reales años antes de que la IA escribiera código, y eso me dejó lo más difícil de delegar: levantar requisitos, estimar con honestidad, decidir la arquitectura y responder cuando algo falla. Hoy diseño ecosistemas completos, como este sitio, conectado en tiempo real con mis propias apps de Android y Windows.',
    ),
    points: [
      t('Requirements gathering, estimation and scope negotiation with clients.', 'Levantamiento de requisitos, estimación y negociación de alcance con clientes.'),
      t('Architecture: components, data, real-time sync and failure handling.', 'Arquitectura: componentes, datos, sincronización en tiempo real y manejo de fallos.'),
      t('Relational and real-time databases (PostgreSQL, Supabase, Firebase).', 'Bases de datos relacionales y en tiempo real (PostgreSQL, Supabase, Firebase).'),
      t('Continuous deployment, cloud and backups; ownership of production systems and incidents.', 'Despliegue continuo, nube y respaldos; responsabilidad por sistemas en producción e incidentes.'),
      t('Data security and privacy: authentication, applied cryptography, data protection law.', 'Seguridad y privacidad de datos: autenticación, criptografía aplicada y Ley 1581 de protección de datos.'),
    ],
    evidence: [
      { label: t('FCEN, UNAL', 'FCEN, UNAL'), href: '/projects/built/fcen' },
      { label: t('El Cóndor', 'El Cóndor'), href: '/projects/built/el-condor' },
      { label: t('UNISMP', 'UNISMP'), href: '/projects/built/unismp' },
      { label: t('Prevensur', 'Prevensur'), href: '/projects/built/prevensur' },
      { label: t('Ludix', 'Ludix'), href: '/projects/built/ludix' },
    ],
    courses: [
      course('Software engineering', 'Ingeniería de software', '4.9'),
      course('Programming I', 'Programación I', '4.9'),
      course('Data structures', 'Estructuras de datos', '4.5'),
    ],
    tools: ['TypeScript', 'Node.js', 'PostgreSQL', 'Supabase', 'Firebase', 'Docker', 'Git'],
  },
  {
    id: 'ai',
    decor: 'network',
    title: t('AI and agents: build, direct, verify', 'IA y agentes: construir, dirigir y verificar'),
    summary: t(
      'I work with AI agents as a team: I give them context, rules and criteria, and verify the result in the product.',
      'Trabajo con agentes de IA como con un equipo: les doy contexto, reglas y criterios, y verifico el resultado en el producto.',
    ),
    detail: t(
      'Code is now written by agents; my job is to decide what to build, give them the right context and check that the result is what was needed. I design working environments with project instructions, memory, permissions, custom commands and approval flows, so agents can work on large production systems without breaking them. I also train and ship my own models, such as image classification running on the phone.',
      'El código ya lo escriben los agentes; mi trabajo es decidir qué construir, darles el contexto correcto y comprobar que el resultado es lo que se necesitaba. Diseño entornos de trabajo con instrucciones de proyecto, memoria, permisos, comandos propios y flujos de aprobación, para que los agentes trabajen en sistemas grandes y en producción sin romperlos. También entreno y despliego modelos propios, como la clasificación de imágenes que corre en el teléfono.',
    ),
    points: [
      t('Directing coding agents on large projects: specification, context and review by outcome.', 'Dirección de agentes de código en proyectos grandes: especificación, contexto y revisión por el resultado.'),
      t('Agent environments: project instructions, custom commands, permissions, memory and MCP servers.', 'Entornos de agentes: instrucciones de proyecto, comandos propios, permisos, memoria y servidores MCP.'),
      t('Deep learning and computer vision with PyTorch; on-device inference.', 'Aprendizaje profundo y visión por computador con PyTorch; inferencia en el dispositivo.'),
      t('Systematic prompt and context design; agents with tools.', 'Diseño sistemático de prompts y contexto; agentes con herramientas.'),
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
      'Explaining technical things so others decide well, teaching, and delivering what I promise.',
      'Explicar lo técnico para que otros decidan bien, enseñar y cumplir lo que prometo.',
    ),
    detail: t(
      'I explain technical problems to non-technical people so they can make good decisions, I have been a university tutor and teaching assistant, and I coordinate projects with teams. The discipline that marathons and mountains gave me shows at work: I prioritize, meet deadlines and never leave things half done.',
      'Explico problemas técnicos a personas no técnicas para que tomen buenas decisiones, he sido monitor y tutor universitario, y coordino proyectos con equipos. La disciplina que me dejan la maratón y la montaña se nota en el trabajo: priorizo, cumplo fechas y no dejo nada a medias.',
    ),
    points: [
      t('Communication with clients and users; patient, honest support.', 'Comunicación con clientes y usuarios; soporte paciente y sincero.'),
      t('University tutoring and teaching assistance.', 'Monitorías y tutorías universitarias.'),
      t('Technical leadership of projects and teams.', 'Liderazgo técnico de proyectos y equipos.'),
      t('Managing my own work: priorities, estimates and deadlines.', 'Gestión del propio trabajo: prioridades, estimaciones y fechas.'),
      t('Outside the code: marathon runner, hiker and Minecraft technician (farms and mechanisms).', 'Fuera del código: maratonista, senderista y técnico de Minecraft (granjas y mecanismos).'),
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
  t('Compilers and domain-specific languages', 'Compiladores y lenguajes de dominio específico'),
  t('Formal methods (Lean, TLA+)', 'Métodos formales (Lean, TLA+)'),
  t('Retrieval-augmented generation and semantic search', 'Generación aumentada con recuperación (RAG) y búsqueda semántica'),
  t('Local and on-device models', 'Modelos locales y en el dispositivo'),
  t('High-performance computing: GPU, parallelism, WebAssembly', 'Computación de alto rendimiento: GPU, paralelismo y WebAssembly'),
  t('Evaluation and security of AI systems', 'Evaluación y seguridad de sistemas con IA'),
  t('Web accessibility (WCAG)', 'Accesibilidad web (WCAG)'),
  t('Learning science and design for education', 'Ciencia del aprendizaje y diseño para la educación'),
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
    note: t('GPA 4.1 / 5.0 · tuition waiver for academic merit (2024)', 'Promedio 4,1 / 5,0 · exención de pago de matrícula por rendimiento (2024)'),
  },
  {
    years: '2023',
    title: t('Software analyst and developer', 'Analista y desarrollador de software'),
    place: t('Prevensur pharmacy chain · 7 months', 'Cadena de droguerías Prevensur · 7 meses'),
    note: t('Code and data debugging, new features, and store infrastructure: networks, cameras, backup systems.', 'Depuración de código y datos, nuevas funciones e infraestructura de tiendas: redes, cámaras y sistemas de respaldo.'),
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
