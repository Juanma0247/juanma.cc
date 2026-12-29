import * as space from './i18n.js'

// Texts of the public player: the ones it shares with the Space tool plus its
// own. The page embeds them, so the browser downloads nothing else.
const SHARED = ['search', 'clearSearch', 'songs', 'top', 'artists', 'queue', 'play', 'pause', 'playAll', 'shuffleAll', 'next', 'prev', 'shuffle', 'repeat', 'repeatOff', 'repeatAll', 'repeatOne',
  'sortTitle', 'sortTitleDesc', 'sortArtist', 'sortRecent', 'sortPlays', 'sortScore', 'playNext', 'addToQueue', 'addedNext', 'addedToQueue', 'goToArtist', 'remove', 'more', 'open', 'collapse', 'volume', 'mute', 'unmute',
  'nowPlaying', 'upNext', 'playingFrom', 'emptyQueue', 'clearQueue', 'allSongs', 'searchResults', 'searchArtists', 'searchSongs', 'noResults', 'artistCount', 'artistsCount', 'songCount', 'songsCount', 'back', 'loading', 'error',
  'sleep', 'sleepOff', 'sleepMinutes', 'sleepTrack', 'sleepAtEnd', 'sleepIn', 'originalVideo', 'originalRelease']

const pick = dict => Object.fromEntries(SHARED.map(k => {
  if (dict[k] == null) throw new Error(`music/public-i18n: missing "${k}"`)
  return [k, dict[k]]
}))

export const en = {
  ...pick(space.en),
  title: 'Music',
  lead: 'It is the background that shuts out the noise and helps me focus. Here is all of it, from the same player I use every day.',
  about: 'You hear the official 30-second preview of each song. To hear it in full, the ↗ button takes you to the original.',
  rating: 'The number under the length is my rating, from 0 to 1. I do not set it by hand: it comes from how much of each song I listen to before skipping it.',
  topDesc: 'The ten songs I skip the least.',
  noPreview: 'This song has no official preview. Open the original to hear it.',
  loadError: 'The songs could not be loaded. Check your connection.', retry: 'Try again',
}

export const es = {
  ...pick(space.es),
  title: 'Música',
  lead: 'Es el fondo que me aísla del ruido y me ayuda a concentrarme. Aquí está toda, en el mismo reproductor que uso a diario.',
  about: 'De cada canción suena el fragmento oficial de 30 segundos. Para oírla completa, el botón ↗ te lleva al original.',
  rating: 'El número bajo la duración es mi calificación, de 0 a 1. No la pongo a mano: sale de cuánto escucho cada canción antes de pasar a la siguiente.',
  topDesc: 'Las diez canciones que menos me salto.',
  noPreview: 'Esta canción no tiene fragmento oficial. Abre el original para oírla.',
  loadError: 'No se pudieron cargar las canciones. Revisa tu conexión.', retry: 'Intentar de nuevo',
}
