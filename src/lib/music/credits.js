// Credit of a song: where the original lives and who owns the rights.
//   url      the original video or official release (required)
//   holder   rights holder, as published: «℗ 2001 Virgin Records» (required)
//   license  link to an open licence, when the song has one
//   preview  official 30 s preview, the only audio visitors hear (unless the
//            song has an open licence)
//   art      small official cover
const hostOf = url => { try { const u = new URL(url); return u.protocol === 'https:' ? u.hostname.replace(/^www\./, '') : '' } catch { return '' } }

export const isLink = url => !!hostOf(String(url ?? '').trim())
export const isVideo = url => /(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/.test(hostOf(url))
export const hasCredit = c => !!c && isLink(c.url) && !!String(c.holder ?? '').trim()
export const creditLabel = c => (isVideo(c.url) ? 'originalVideo' : 'originalRelease')
