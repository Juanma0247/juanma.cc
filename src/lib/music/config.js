export { FIREBASE_CONFIG, isAllowed } from '../notes/config.js'

export const PATHS = {
  tracks: 'music/tracks',
  stats: 'music/stats',
  trash: 'music/trash',
  storage: 'music',
  // What the visitors of the site can read (see publish.js).
  public: 'music/public',
}

export const LIMITS = {
  audioBytes: 60 * 1024 * 1024,
  coverPx: 800,
}

// Length of the ranking of best rated songs.
export const TOP = 10

export const AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/flac', 'audio/wav', 'audio/webm']

// Smart shuffle. score() is the smoothed share of each appearance listened;
// weight = e^(spread × score), so a song always heard to the end is about
// e^spread times more likely to come up early than one always skipped.
// These objects are live: Settings (in the music menu) overwrites them per
// device from localStorage, so read them at use time, never copy them.
export const RATING_DEFAULTS = { trialSecs: 30, trialFirst: true, prior: 0.5, priorWeight: 2, spread: 3 }
export const PLAYBACK_DEFAULTS = { countSecs: 30, seekStep: 5 }
export const RATING = { ...RATING_DEFAULTS }
export const PLAYBACK = { ...PLAYBACK_DEFAULTS }

const SETTINGS_KEY = 'jm-music-settings'

export function loadSettings() {
  let s = {}
  try { s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {} } catch {}
  Object.assign(RATING, RATING_DEFAULTS, s.rating || {})
  Object.assign(PLAYBACK, PLAYBACK_DEFAULTS, s.playback || {})
}

export function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ rating: RATING, playback: PLAYBACK })) } catch {}
}

export function resetSettings() {
  Object.assign(RATING, RATING_DEFAULTS)
  Object.assign(PLAYBACK, PLAYBACK_DEFAULTS)
  saveSettings()
}

if (typeof localStorage !== 'undefined') loadSettings()
