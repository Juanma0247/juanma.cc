// Turns TMDB answers into what the lists store. No network and no DOM here, so
// it can be checked in Node.
const dateOf = r => String(r.release_date || r.first_air_date || '').slice(0, 10)
const yearOf = r => dateOf(r).slice(0, 4)
export const keyOf = (kind, id) => (kind === 'tv' ? 't' : 'm') + id

// The same search in both languages. Each result keeps its best place, and the
// better known one goes first on a tie, so the title works in either language.
export function mergeResults(es = [], en = []) {
  const byKey = new Map()
  const add = (list, lang) => list.forEach((r, i) => {
    if (r.media_type !== 'movie' && r.media_type !== 'tv') return
    const key = keyOf(r.media_type, r.id)
    const item = byKey.get(key) ?? { id: key, k: r.media_type, y: yearOf(r), p: r.poster_path || '', rank: i, votes: r.vote_count || 0 }
    item[lang] = r.title || r.name || ''
    item.rank = Math.min(item.rank, i)
    item.p ||= r.poster_path || ''
    byKey.set(key, item)
  })
  add(es, 'es')
  add(en, 'en')
  return [...byKey.values()]
    .filter(r => r.p || r.votes)
    .sort((a, b) => a.rank - b.rank || b.votes - a.votes)
    .slice(0, 16)
    .map(({ rank, votes, ...r }) => ({ ...r, es: r.es || r.en, en: r.en || r.es }))
}

const RANK = { Trailer: 0, Teaser: 1 }
function trailer(videos, lang) {
  return videos
    .filter(v => v.site === 'YouTube' && v.iso_639_1 === lang && v.type in RANK)
    .sort((a, b) => RANK[a.type] - RANK[b.type] || Number(b.official) - Number(a.official))[0]?.key ?? ''
}

// Latin American Spanish first, then Spain's, then any other.
function translation(list, lang, regions) {
  const own = list.filter(x => x.iso_639_1 === lang)
  const order = [...regions.map(r => own.find(x => x.iso_3166_1 === r)), ...own].filter(Boolean)
  const first = pick => order.map(x => pick(x.data)).find(Boolean) ?? ''
  return { title: first(d => d.title || d.name), text: first(d => d.overview) }
}

export function toRecord(kind, d) {
  const list = d.translations?.translations ?? []
  const es = translation(list, 'es', ['MX', 'CO', 'AR', 'ES'])
  const en = translation(list, 'en', ['US', 'GB'])
  const original = d.original_title || d.original_name || ''
  const base = d.title || d.name || original
  const videos = d.videos?.results ?? []
  return {
    id: keyOf(kind, d.id),
    item: {
      k: kind,
      es: base,
      en: en.title || (d.original_language === 'en' ? original : base),
      y: yearOf(d),
      d: dateOf(d),
      p: d.poster_path || '',
    },
    detail: {
      es: (d.overview || es.text || en.text).slice(0, 1500),
      en: (en.text || d.overview || es.text).slice(0, 1500),
      ves: trailer(videos, 'es'),
      ven: trailer(videos, 'en'),
      at: Date.now(),
    },
  }
}
