import { get, ref, serverTimestamp, update } from 'firebase/database'
import { PATHS } from './config.js'

// What visitors of juanma.cc/about/hobbies/music can read (music/public): no
// audio files, only the credit, the official preview and the rating.
//   t title, a artists, d seconds, m added, r rating, n plays, co colour,
//   u original, h rights holder, c small cover, p preview,
//   x full audio (only with an open licence)
// `top` has the ids of the best rated songs and `best` the first one.
export function publicList(library) {
  const tracks = {}
  for (const x of library.tracks) {
    const c = x.credit ?? {}
    const v = {
      t: x.title, a: x.artists, d: x.duration || 0, m: x.added || 0, n: library.plays(x.id),
      r: library.stats[x.id]?.s ? Math.round(library.score(x.id) * 100) / 100 : null,
      co: x.color, u: c.url, h: c.holder, c: c.art, p: c.preview, x: c.license ? x.url : null,
    }
    tracks[x.id] = Object.fromEntries(Object.entries(v).filter(([, val]) => val != null && val !== ''))
  }
  const top = library.top()
  const [first] = top
  // For the front of the hobbies page: the first one and the covers of a few.
  const best = first ? Object.fromEntries(['t', 'a', 'c', 'u'].map(k => [k, tracks[first.id][k]]).filter(([, v]) => v != null)) : null
  if (best) best.art = top.map(x => tracks[x.id].c).filter(Boolean).slice(0, 4)
  return { tracks, top: top.map(x => x.id), best }
}

const stable = v => JSON.stringify(v, (_k, x) => x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
  : x)

export function changesFor(before, now) {
  const out = {}
  for (const id of new Set([...Object.keys(before?.tracks ?? {}), ...Object.keys(now.tracks)])) {
    if (stable(before?.tracks?.[id]) !== stable(now.tracks[id])) out[`tracks/${id}`] = now.tracks[id] ?? null
  }
  for (const k of ['top', 'best']) if (stable(before?.[k]) !== stable(now[k])) out[k] = now[k]
  return out
}

// Keeps the public list in step with the library, a while after each change.
// Only writes what differs, so several devices can run it.
export function createPublisher(db, library, delay = 15000) {
  let timer = 0
  let last
  async function run() {
    try {
      last ??= (await get(ref(db, PATHS.public))).val() ?? {}
      const now = publicList(library)
      const changes = changesFor(last, now)
      if (!Object.keys(changes).length) return
      await update(ref(db, PATHS.public), { ...changes, updated: serverTimestamp() })
      last = now
    } catch (err) {
      console.warn('[music] public list', err)
    }
  }
  return {
    schedule() {
      if (!library.fresh || !library.statsFresh || timer) return
      timer = setTimeout(() => { timer = 0; run() }, delay)
    },
    stop() { clearTimeout(timer); timer = 0; last = undefined },
  }
}
