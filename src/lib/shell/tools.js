// Single catalogue of the tools of the juanma.cc environment. Every host
// (web, Android app, desktop app) reads it, so a tool's name, icon and
// availability are defined once. `platforms` lists where it runs; `web` is the
// page that hosts it on the site.
export const TOOLS = [
  {
    id: 'notes',
    platforms: ['web', 'android', 'desktop'],
    web: '/space',
    name: { en: 'Notes', es: 'Notas' },
    desc: { en: 'Markdown, LaTeX and images in real time', es: 'Markdown, LaTeX e imágenes en tiempo real' },
    icon: '<path d="M5.5 2A1.5 1.5 0 0 0 4 3.5v13A1.5 1.5 0 0 0 5.5 18h9a1.5 1.5 0 0 0 1.5-1.5V7.12a1.5 1.5 0 0 0-.44-1.06l-3.62-3.62A1.5 1.5 0 0 0 10.88 2H5.5Zm1.25 8h6.5a.75.75 0 0 1 0 1.5h-6.5a.75.75 0 0 1 0-1.5Zm0 3h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5Z"/>',
  },
  {
    id: 'music',
    platforms: ['web', 'android', 'desktop'],
    web: '/space/music',
    name: { en: 'Music', es: 'Música' },
    desc: { en: 'Your songs, online and offline', es: 'Tus canciones, con y sin conexión' },
    icon: '<path d="M16.5 2.4a.75.75 0 0 1 .9.73v10.12a2.75 2.75 0 1 1-1.5-2.45V6.07L8 7.64v7.61a2.75 2.75 0 1 1-1.5-2.45V4.75a.75.75 0 0 1 .6-.73l9.4-1.62Z"/>',
  },
  {
    id: 'movies',
    platforms: ['web', 'android', 'desktop'],
    web: '/space/movies',
    name: { en: 'Movies', es: 'Cine' },
    desc: { en: 'Films and series: seen, recommended and to watch', es: 'Películas y series: vistas, recomendadas y por ver' },
    icon: '<path d="M4 3.5A1.5 1.5 0 0 0 2.5 5v10A1.5 1.5 0 0 0 4 16.5h12a1.5 1.5 0 0 0 1.5-1.5V5A1.5 1.5 0 0 0 16 3.5H4Zm.25 1.75h1.5a.5.5 0 0 1 .5.5v1.1a.5.5 0 0 1-.5.5h-1.5v-2.1Zm0 3.7h1.5a.5.5 0 0 1 .5.5v1.1a.5.5 0 0 1-.5.5h-1.5v-2.1Zm0 3.7h1.5a.5.5 0 0 1 .5.5v1.1a.5.5 0 0 1-.5.5h-1.5v-2.1Zm11.5-7.4v2.1h-1.5a.5.5 0 0 1-.5-.5v-1.1a.5.5 0 0 1 .5-.5h1.5Zm0 3.7v2.1h-1.5a.5.5 0 0 1-.5-.5v-1.1a.5.5 0 0 1 .5-.5h1.5Zm0 3.7v2.1h-1.5a.5.5 0 0 1-.5-.5v-1.1a.5.5 0 0 1 .5-.5h1.5ZM8.75 7.6a.5.5 0 0 1 .76-.43l3.3 2.4a.5.5 0 0 1 0 .86l-3.3 2.4a.5.5 0 0 1-.76-.43V7.6Z" fill-rule="evenodd"/>',
  },
  {
    id: 'library',
    platforms: ['web', 'android', 'desktop'],
    web: '/space/library',
    name: { en: 'Library', es: 'Library' },
    desc: { en: 'The Python files published on juanma.cc', es: 'Los archivos Python publicados en juanma.cc' },
    icon: '<path d="M3.5 3.5A1 1 0 0 1 4.5 2.5h2.5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1v-13ZM9 3.5a1 1 0 0 1 1-1h2.5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1v-13ZM14.3 4.2a1 1 0 0 1 .7-1.22l1.7-.46a1 1 0 0 1 1.22.7l3.1 11.6a1 1 0 0 1-.7 1.22l-1.7.46a1 1 0 0 1-1.22-.7L14.3 4.2Z"/>',
  },
  {
    id: 'settings',
    platforms: ['web', 'android', 'desktop'],
    web: '/space/settings',
    name: { en: 'Web settings', es: 'Ajustes web' },
    desc: { en: 'Landing page, live variables and kiosk mode of juanma.cc', es: 'Página de inicio, variables en vivo y modo kiosco de juanma.cc' },
    icon: '<path d="M3 5.75h8M15 5.75h2M3 14.25h3M10 14.25h7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/><circle cx="13" cy="5.75" r="2" stroke="currentColor" stroke-width="1.6" fill="none"/><circle cx="8" cy="14.25" r="2" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  },
  {
    id: 'content',
    platforms: ['web', 'android', 'desktop'],
    web: '/space/content',
    name: { en: 'Content', es: 'Content' },
    desc: { en: 'Photos of the About me collage on juanma.cc', es: 'Fotos del collage de Sobre mí en juanma.cc' },
    icon: '<path d="M4.5 3A1.5 1.5 0 0 0 3 4.5v11A1.5 1.5 0 0 0 4.5 17h11a1.5 1.5 0 0 0 1.5-1.5v-11A1.5 1.5 0 0 0 15.5 3h-11Zm3 3.25a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM4.5 14.4l3.3-3.6a.75.75 0 0 1 1.08-.02l1.62 1.6 2.9-3.4a.75.75 0 0 1 1.14 0l1.96 2.33v3.19a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-.1Z"/>',
  },
  {
    id: 'chat',
    platforms: ['web', 'android', 'desktop'],
    web: '/space/chat',
    name: { en: 'Chat', es: 'Chat' },
    desc: { en: 'Private messages and comments of juanma.cc', es: 'Mensajes privados y comentarios de juanma.cc' },
    icon: '<path d="M4.5 3A1.5 1.5 0 0 0 3 4.5v8A1.5 1.5 0 0 0 4.5 14H6v2.6a.5.5 0 0 0 .81.39L10.5 14h5a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 15.5 3h-11Zm2.25 3.5h6.5a.75.75 0 0 1 0 1.5h-6.5a.75.75 0 0 1 0-1.5Zm0 3h4a.75.75 0 0 1 0 1.5h-4a.75.75 0 0 1 0-1.5Z"/>',
  },
  {
    id: 'routine',
    platforms: ['web', 'android', 'desktop'],
    web: '/space/routine',
    name: { en: 'Routine', es: 'Rutina' },
    desc: { en: 'Home workout with guided timer', es: 'Entrenamiento en casa con temporizador guiado' },
    icon: '<path d="M1.5 8.25h2v3.5h-2zM4.5 5.5h2.5v9H4.5zM13 5.5h2.5v9H13zM16.5 8.25h2v3.5h-2zM7 9.25h6v1.5H7z"/>',
  },
  {
    id: 'keys',
    platforms: ['web', 'android', 'desktop'],
    web: 'https://keys.juanma.cc',
    name: { en: 'Keys', es: 'Keys' },
    desc: { en: 'Passwords and keys, encrypted with your fingerprint', es: 'Contraseñas y claves, cifradas con tu huella' },
    icon: '<path d="M12.75 2.25a5 5 0 0 0-4.8 6.4l-5.3 5.3a.75.75 0 0 0-.22.53v2.52c0 .41.34.75.75.75h2.6a.75.75 0 0 0 .75-.75v-1.25h1.25a.75.75 0 0 0 .75-.75v-1.25h.9c.2 0 .39-.08.53-.22l.99-.98a5 5 0 1 0 1.8-10.3Zm1.5 2.75a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Z" fill-rule="evenodd"/>',
  },
]

export const SOON_ICON = '<path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z"/>'

export const toolsFor = platform => TOOLS.filter(tool => tool.platforms.includes(platform))
