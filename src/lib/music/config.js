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
