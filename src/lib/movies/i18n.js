import { currentLang } from '../notes/i18n.js'

export const en = {
  title: 'Movies', gateDesc: 'The films and series shown on juanma.cc.', signIn: 'Sign in with Google',
  unauthorized: 'This account cannot edit the lists.', loading: 'Loading…', apps: 'Apps', spaceMenu: 'Space menu',
  search: 'Title in Spanish or English', clear: 'Clear', searching: 'Searching…', noResults: 'Nothing found with that title.',
  searchError: 'The search is not available. Check the connection and try again.',
  seen: 'Seen', rec: 'Recommended', watch: 'To watch', top: 'Top 10', add: 'Add', addTo: 'Add to {list}',
  adding: 'Your pick goes to {list}.', all: 'All', movie: 'Films', tv: 'Series', kind_movie: 'Film', kind_tv: 'Series',
  topMovie: 'Top 10 films', topTv: 'Top 10 series', topHint: 'Drag to change the order (on a touch screen, press and hold first).',
  empty: 'Nothing on this list yet.', emptyTop: 'Add up to 10 titles.', noSynopsis: 'No synopsis available.',
  trailer: 'Watch trailer', trailerEn: 'Watch trailer (in English)', trailerEs: 'Watch trailer (in Spanish)',
  remove: 'Remove', removeConfirm: 'Remove «{name}» from your lists?', close: 'Close', details: 'Details of {name}',
  saved: '{name} is now on {list}', topFull: 'The top already has 10 titles. Take one out first.', saveError: 'Could not save', loadError: 'Could not load. Try again.',
  tmdb: 'See on TMDB', credit: 'Data and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.',
}

export const es = {
  title: 'Cine', gateDesc: 'Las películas y series que se muestran en juanma.cc.', signIn: 'Iniciar sesión con Google',
  unauthorized: 'Esta cuenta no puede editar las listas.', loading: 'Cargando…', apps: 'Aplicaciones', spaceMenu: 'Menú de Space',
  search: 'Título en español o inglés', clear: 'Borrar', searching: 'Buscando…', noResults: 'No encontré nada con ese título.',
  searchError: 'La búsqueda no está disponible. Revisa la conexión e inténtalo de nuevo.',
  seen: 'Vistas', rec: 'Recomendadas', watch: 'Por ver', top: 'Top 10', add: 'Añadir', addTo: 'Añadir a {list}',
  adding: 'Lo que elijas va a {list}.', all: 'Todo', movie: 'Películas', tv: 'Series', kind_movie: 'Película', kind_tv: 'Serie',
  topMovie: 'Top 10 de películas', topTv: 'Top 10 de series', topHint: 'Arrastra para cambiar el orden (en pantalla táctil, mantén presionado primero).',
  empty: 'Todavía no hay títulos en esta lista.', emptyTop: 'Añade hasta 10 títulos.', noSynopsis: 'No hay sinopsis disponible.',
  trailer: 'Ver tráiler', trailerEn: 'Ver tráiler (en inglés)', trailerEs: 'Ver tráiler (en español)',
  remove: 'Quitar', removeConfirm: '¿Quitar «{name}» de tus listas?', close: 'Cerrar', details: 'Detalles de {name}',
  saved: '{name} quedó en {list}', topFull: 'El top ya tiene 10 títulos. Quita uno primero.', saveError: 'No se pudo guardar', loadError: 'No se pudo cargar. Inténtalo de nuevo.',
  tmdb: 'Ver en TMDB', credit: 'Datos e imágenes de TMDB. Este producto usa la API de TMDB, pero TMDB no lo avala ni lo certifica.',
}

const dicts = { en, es }
export const lang = () => (currentLang() === 'en' ? 'en' : 'es')

export function t(key, vars) {
  let val = dicts[lang()][key] ?? en[key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) val = val.replaceAll(`{${k}}`, String(v))
  return val
}
