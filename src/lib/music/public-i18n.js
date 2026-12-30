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
  topDesc: 'The ten songs I skip the least.',
  noPreview: 'This song has no official preview. Open the original to hear it.',
  loadError: 'The songs could not be loaded. Check your connection.', retry: 'Try again',
}

export const es = {
  ...pick(space.es),
  title: 'Música',
  topDesc: 'Las diez canciones que menos me salto.',
  noPreview: 'Esta canción no tiene fragmento oficial. Abre el original para oírla.',
  loadError: 'No se pudieron cargar las canciones. Revisa tu conexión.', retry: 'Intentar de nuevo',
}
