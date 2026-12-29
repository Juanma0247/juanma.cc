// Looks a song up in the public catalogues of Apple Music and Deezer: the
// official release, who owns it and the official preview.
interface Found { title: string; artist: string; album: string; url: string; holder: string; preview: string; art: string; duration: number }

const VARIANT = /\b(live|unplugged|remix|sped up|slowed|acoustic|instrumental|karaoke|cover|reverb|nightcore|8d|tribute|made famous|originally performed)\b/i
const key = (s = '') => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, '')
const bare = (s = '') => key(s.replace(/\(.*?\)|\[.*?\]/g, '').replace(/\s-\s.*$/, ''))

async function json(url: string) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

function rank(list: Found[], title: string, artist: string, duration: number) {
  const cost = (c: Found) => {
    const a = key(c.artist)
    const b = key(artist)
    const t = bare(c.title)
    const want = bare(title)
    return (a.includes(b) || b.includes(a) ? 0 : 40)
      + (t === want ? 0 : t.startsWith(want) || want.startsWith(t) ? 6 : 40)
      + (VARIANT.test(c.title) && !VARIANT.test(title) ? 30 : 0)
      + (duration ? Math.min(30, Math.abs(c.duration - duration)) : 0)
  }
  return list.map(c => ({ c, cost: cost(c) })).filter(x => x.cost < 60).sort((x, y) => x.cost - y.cost).map(x => x.c)
}

async function apple(q: string, title: string, artist: string, duration: number) {
  const data = await json(`https://itunes.apple.com/search?media=music&entity=song&limit=25&country=us&term=${q}`)
  const list = rank((data?.results ?? []).map((r: any) => ({
    title: r.trackName, artist: r.artistName, album: String(r.collectionId ?? ''), url: String(r.trackViewUrl ?? '').replace(/[?&]uo=\d+/, ''),
    holder: '', preview: r.previewUrl ?? '', art: r.artworkUrl100 ?? '', duration: (r.trackTimeMillis ?? 0) / 1000,
  })), title, artist, duration).slice(0, 4)
  const ids = [...new Set(list.map(x => x.album).filter(Boolean))]
  const albums = ids.length ? await json(`https://itunes.apple.com/lookup?country=us&id=${ids.join()}`) : null
  const byId = new Map((albums?.results ?? []).map((r: any) => [String(r.collectionId), r]))
  return list.map(x => {
    const album: any = byId.get(x.album)
    return { ...x, album: album?.collectionName ?? '', holder: album?.copyright ?? '' }
  })
}

async function deezer(q: string, title: string, artist: string, duration: number) {
  const data = await json(`https://api.deezer.com/search?limit=15&q=${q}`)
  const [best] = rank((data?.data ?? []).map((r: any) => ({
    title: r.title, artist: r.artist?.name ?? '', album: r.album?.title ?? '', url: r.link, holder: String(r.album?.id ?? ''),
    preview: '', art: r.md5_image ? `https://cdn-images.dzcdn.net/images/cover/${r.md5_image}/120x120-000000-80-0-0.jpg` : '', duration: r.duration,
  })), title, artist, duration)
  if (!best) return []
  const album = await json(`https://api.deezer.com/album/${best.holder}`)
  const year = String(album?.release_date ?? '').slice(0, 4)
  return [{ ...best, holder: album?.label ? `℗ ${year} ${album.label}`.replace('  ', ' ') : '' }]
}

// Apple first: its preview addresses do not expire (the ones of Deezer do).
export async function findCredits(title: string, artist: string, duration: number) {
  const q = encodeURIComponent(`${title} ${artist}`)
  const [a, d] = await Promise.all([apple(q, title, artist, duration), deezer(q, title, artist, duration)])
  return [...a, ...d].map(x => ({ ...x, duration: Math.round(x.duration) }))
}
