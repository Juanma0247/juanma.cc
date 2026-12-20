export { FIREBASE_CONFIG, isAllowed } from '../notes/config.js'

export const PATHS = {
  tracks: 'music/tracks',
  playlists: 'music/playlists',
  stats: 'music/stats',
  trash: 'music/trash',
  storage: 'music',
}

export const LIMITS = {
  audioBytes: 60 * 1024 * 1024,
  coverPx: 800,
}

export const AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/flac', 'audio/wav', 'audio/webm']

// Smart shuffle. score() is the smoothed share of each appearance listened;
// weight = e^(spread × score), so a song always heard to the end is about
// e^spread times more likely to come up early than one always skipped.
export const RATING = {
  trialSecs: 30,
  prior: 0.5,
  priorWeight: 2,
  spread: 3,
}
