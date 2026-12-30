// «Hobbies y gustos» de /about. Fuente: las respuestas de Juanma en
// ../auxfiles/sobre-mi/HOBBIES-Y-GUSTOS.md. No inventar datos ni publicar
// horarios o puntos de encuentro de las caminatas.
import type { LangText } from './skills'

const t = (en: string, es: string): LangText => ({ en, es })

export const HOBBIES_BASE = '/about/hobbies'

export const INTRO = t(
  'Outside work I climb mountains, build machines in Minecraft, watch films and always have music on. This is a bit of all that.',
  'Fuera del trabajo subo montañas, construyo máquinas en Minecraft, veo películas y siempre tengo música puesta. Aquí hay un poco de todo eso.',
)

export type HobbyId = 'hiking' | 'minecraft' | 'movies' | 'music'

export const HOBBIES: { id: HobbyId, title: LangText, summary: LangText }[] = [
  {
    id: 'hiking',
    title: t('Hiking', 'Senderismo'),
    summary: t('Every Sunday, around Manizales and almost always uphill.', 'Todos los domingos, alrededor de Manizales y casi siempre subiendo.'),
  },
  {
    id: 'minecraft',
    title: t('Minecraft', 'Minecraft'),
    summary: t('Playing since 2014: farms that work on their own and a couple of palaces.', 'Juego desde 2014: granjas que trabajan solas y un par de palacios.'),
  },
  {
    id: 'movies',
    title: t('Films and series', 'Cine y series'),
    summary: t('What I have seen, what I recommend and what I still have to watch.', 'Lo que he visto, lo que recomiendo y lo que me falta por ver.'),
  },
  {
    id: 'music',
    title: t('Music', 'Música'),
    summary: t('Everything I listen to while I work, with my rating.', 'Todo lo que escucho mientras trabajo, con mi calificación.'),
  },
]

export const HIKING = {
  lead: t(
    'After a week of work in the city, the mountain gives me rest, freedom and calm. It is also a lot of fun.',
    'Después de una semana de trabajo en la ciudad, la montaña me da descanso, libertad y tranquilidad. Y me divierte mucho.',
  ),
  facts: [
    { value: t('Jun 2026', 'Jun 2026'), label: t('my first hike', 'mi primera caminata') },
    { value: t('Sundays', 'Domingos'), label: t('without missing one', 'sin faltar uno') },
    { value: t('≈ 19 km', '≈ 19 km'), label: t('on a usual route', 'en una ruta habitual') },
    { value: t('+1,000 m', '+1.000 m'), label: t('of climbing, almost always', 'de subida, casi siempre') },
  ],
  sections: [
    {
      title: t('How it started', 'Cómo empezó'),
      text: t(
        'On Sunday, June 7, 2026, I did the Cascada del Indio route, which starts at the Minitas pitch in Manizales. I went as a beginner. Thirty minutes in we were already walking up the river itself, and details like that got me hooked. I have gone out every Sunday since.',
        'El domingo 7 de junio de 2026 hice la ruta de la Cascada del Indio, que empieza en la cancha de Minitas, en Manizales. Iba como novato. A los treinta minutos ya subíamos por el río, y con ese tipo de detalles me enganché. Desde entonces salgo todos los domingos.',
      ),
    },
    {
      title: t('What a Sunday looks like', 'Cómo es un domingo'),
      text: t(
        'We almost always start in the city and walk around Manizales. A route takes about six hours, sometimes the whole day. The distance is not what gets you: it is the slope. With the relief around here, nearly every hike climbs more than a kilometer.',
        'Casi siempre salimos desde la ciudad y caminamos por los alrededores de Manizales. Una ruta toma unas seis horas, a veces todo el día. Lo que cansa no es la distancia, es la pendiente: con el relieve de aquí, casi todas suben más de un kilómetro.',
      ),
    },
    {
      title: t('Who I walk with', 'Con quiénes camino'),
      text: t(
        'I am an active member of Caminantes Manizales. I am also part of Caminantes de Élite, a new group within it that takes on longer routes at a faster pace.',
        'Soy miembro activo de Caminantes Manizales. También hago parte de Caminantes de Élite, un grupo nuevo que nació ahí mismo y que hace rutas más largas y a mayor velocidad.',
      ),
    },
    {
      title: t('Trail running', 'Trail running'),
      text: t(
        'In some seasons I also run on trails during the week. It is a less steady routine and depends on the time I have.',
        'En algunas temporadas también corro por senderos entre semana. Es una rutina menos estable y depende del tiempo que tenga.',
      ),
    },
    {
      title: t('A hike I will not forget', 'Una que no olvido'),
      text: t(
        'The first time I went up Alto del Oso. The view is incredible, but what stayed with me was the look on so many faces when they saw it.',
        'La primera vez que subí al Alto del Oso. La vista es increíble, pero lo que se me quedó grabado fue la cara de sorpresa de tantas personas al verla.',
      ),
    },
    {
      title: t('Why I do not measure it', 'Por qué no lo mido'),
      text: t(
        'I do not use Strava or a watch. I always go with people who know the route, and I would rather disconnect. Maybe one day I will measure my progress.',
        'No uso Strava ni reloj. Siempre voy con personas que conocen la ruta y prefiero desconectarme. Tal vez algún día mida mis avances.',
      ),
    },
  ],
  dream: {
    title: t('The route I dream of', 'La ruta que sueño'),
    text: t('The Ultra-Trail du Mont-Blanc: a full loop around the highest mountain in the Alps.', 'El Ultra-Trail du Mont-Blanc: la vuelta completa a la montaña más alta de los Alpes.'),
    href: 'https://montblanc.utmb.world',
  },
}

const video = (id: string) => `https://www.youtube.com/watch?v=${id}`

export const MINECRAFT = {
  lead: t(
    'I have played since 2014. What I like most is the technical side: understanding how the game works inside and using it to build machines that produce on their own. You do not become technical one day; it is a long process, and I am still learning.',
    'Juego desde 2014. Lo que más me gusta es la parte técnica: entender cómo funciona el juego por dentro y usarlo para construir máquinas que producen solas. Uno no se vuelve técnico de un día para otro; es un proceso largo y sigo aprendiendo.',
  ),
  farms: [
    { img: 'farm-gold', name: t('Gold', 'Oro'), rate: t('590 ingots per hour', '590 lingotes por hora'), note: t('With ilmango.', 'Con ilmango.'), href: video('LAWaWJ-7fFU') },
    { img: 'farm-gunpowder', name: t('Gunpowder', 'Pólvora'), rate: t('3,353 per hour', '3.353 por hora'), href: video('ZDlYbmWFVxc') },
    { img: 'farm-raids', name: t('Raids', 'Asaltos'), rate: t('4,050 emeralds, 338 totems and 320 gunpowder per hour', '4.050 esmeraldas, 338 tótems y 320 de pólvora por hora'), note: t('With yksys136.', 'Con yksys136.'), href: video('PWxAJ3ll0mA') },
    { img: 'farm-bartering', name: t('Piglin bartering', 'Trueque con piglins'), rate: t('A double chest of gold traded in about 11 minutes', 'Un cofre doble de oro cambiado en unos 11 minutos'), href: video('OQ1Wyj81AC0') },
    { img: 'farm-ghast', name: t('Ghasts', 'Ghasts'), rate: t('307 tears and 524 gunpowder per hour', '307 lágrimas y 524 de pólvora por hora'), href: video('-MZJcFJaSoo') },
    { img: 'farm-wool', name: t('Wool', 'Lana'), rate: t('About 18.5 per hour for each module', 'Unas 18,5 por hora en cada módulo'), href: video('Kj9rIvAzfjM') },
  ] as { img: string, name: LangText, rate: LangText, note?: LangText, href: string }[],
  proud: {
    title: t('The one I am proudest of', 'La que más me enorgullece'),
    text: t('An obsidian farm I built on Voidcraft.', 'Una granja de obsidiana que hice en Voidcraft.'),
  },
  style: {
    title: t('How I play', 'Cómo juego'),
    text: t(
      'I consider myself a peaceful player. I use Kill Aura as part of my way of playing, but never on players: in a survival server I have never killed anyone on purpose.',
      'Me considero un jugador pacífico. Uso Kill Aura como parte de mi modo de juego, pero nunca en jugadores: en un servidor de supervivencia jamás he matado a alguien a propósito.',
    ),
  },
  palaces: [
    { img: 'palace-pink', w: 1920, h: 1080, name: t('The pink palace', 'El palacio rosado') },
    { img: 'palace-pink-night', w: 1920, h: 1009, name: t('The same palace, at night', 'El mismo palacio, de noche') },
    { img: 'palace-blue', w: 1920, h: 1080, name: t('The light blue palace', 'El palacio celeste') },
  ],
  channel: 'https://www.youtube.com/@juanma·cc',
}

export const MUSIC_LEAD = t(
  'It is the background that shuts out the noise and helps me focus. Here is all of it, from the same player I use every day.',
  'Es el fondo que me aísla del ruido y me ayuda a concentrarme. Aquí está toda, en el mismo reproductor que uso a diario.',
)

export const MOVIES_LEAD = t(
  'The films and series I have seen, the ones I recommend and the ones on my list. Tap a poster to see what it is about and its trailer.',
  'Las películas y series que he visto, las que recomiendo y las que tengo pendientes. Toca un afiche para ver de qué trata y su tráiler.',
)
