// Minimal ID3v2.2/2.3/2.4 reader: title, artists, album, year and the front cover.
const syncsafe = (b, o) => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3]
const u32 = (b, o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]
const u24 = (b, o) => (b[o] << 16) + (b[o + 1] << 8) + b[o + 2]

function unsync(b) {
  const out = []
  for (let i = 0; i < b.length; i++) {
    out.push(b[i])
    if (b[i] === 0xff && b[i + 1] === 0x00) i++
  }
  return Uint8Array.from(out)
}

function decode(bytes, enc) {
  if (!bytes.length) return ''
  let label = 'latin1'
  if (enc === 1) label = 'utf-16'
  else if (enc === 2) label = 'utf-16be'
  else if (enc === 3) label = 'utf-8'
  try { return new TextDecoder(label).decode(bytes) } catch { return '' }
}

function textValues(data) {
  return decode(data.subarray(1), data[0]).split('\u0000').map(s => s.trim()).filter(Boolean)
}

function textFrame(data) { return textValues(data).join(', ') }

function termLength(enc) { return enc === 1 || enc === 2 ? 2 : 1 }

function findTerm(data, from, enc) {
  const step = termLength(enc)
  for (let i = from; i + step <= data.length; i += step) {
    if (data[i] === 0 && (step === 1 || data[i + 1] === 0)) return i
  }
  return data.length
}

function pictureFrame(data, v22) {
  const enc = data[0]
  let p = 1
  let mime
  if (v22) {
    const fmt = String.fromCharCode(data[1], data[2], data[3]).toLowerCase()
    mime = fmt === 'png' ? 'image/png' : 'image/jpeg'
    p = 4
  } else {
    const end = data.indexOf(0, 1)
    mime = decode(data.subarray(1, end), 0).toLowerCase() || 'image/jpeg'
    if (!mime.includes('/')) mime = 'image/' + (mime === 'png' ? 'png' : 'jpeg')
    p = end + 1
  }
  const type = data[p]
  p++
  const descEnd = findTerm(data, p, enc)
  p = descEnd + termLength(enc)
  return { type, mime, data: data.slice(p) }
}

export function readTags(buffer) {
  const b = new Uint8Array(buffer)
  const tags = { title: '', artist: '', artists: [], albumArtists: [], album: '', year: '', picture: null }
  if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return tags
  const major = b[3]
  const flags = b[5]
  const size = syncsafe(b, 6)
  let body = b.subarray(10, Math.min(b.length, 10 + size))
  if (flags & 0x80 && major < 4) body = unsync(body)
  let p = 0
  if (flags & 0x40) p = major === 4 ? syncsafe(body, 0) : u32(body, 0) + 4
  const v22 = major === 2
  const idLen = v22 ? 3 : 4
  const headLen = v22 ? 6 : 10
  const pictures = []
  while (p + headLen <= body.length) {
    const id = String.fromCharCode(...body.subarray(p, p + idLen))
    if (!/^[A-Z0-9]+$/.test(id)) break
    const fsize = v22 ? u24(body, p + 3) : major === 4 ? syncsafe(body, p + 4) : u32(body, p + 4)
    const fflags = v22 ? 0 : body[p + 9]
    let data = body.subarray(p + headLen, p + headLen + fsize)
    p += headLen + fsize
    if (fsize <= 0) continue
    if (major === 4 && fflags & 0x02) data = unsync(data)
    if (major === 4 && fflags & 0x01) data = data.subarray(4)
    switch (id) {
      case 'TIT2': case 'TT2': tags.title = textFrame(data); break
      case 'TPE1': case 'TP1': tags.artists = textValues(data); break
      case 'TPE2': case 'TP2': tags.albumArtists = textValues(data); break
      case 'TALB': case 'TAL': tags.album = textFrame(data); break
      case 'TDRC': case 'TYER': case 'TYE': tags.year = textFrame(data).slice(0, 4); break
      case 'APIC': case 'PIC': pictures.push(pictureFrame(data, v22)); break
    }
  }
  // Contributing artists first; the album artist only when there are none.
  if (!tags.artists.length) tags.artists = tags.albumArtists
  tags.artist = tags.artists.join('; ')
  const pic = pictures.find(x => x.type === 3) || pictures[0]
  if (pic && pic.data.length > 200) tags.picture = { mime: pic.mime, data: pic.data }
  return tags
}

export async function readFileTags(file) {
  const head = await file.slice(0, 10).arrayBuffer()
  const h = new Uint8Array(head)
  if (h[0] !== 0x49 || h[1] !== 0x44 || h[2] !== 0x33) return readTags(new ArrayBuffer(0))
  const size = syncsafe(h, 6) + 10
  return readTags(await file.slice(0, size).arrayBuffer())
}

export function audioDuration(file) {
  return new Promise(resolve => {
    const a = new Audio()
    const url = URL.createObjectURL(file)
    const done = v => { URL.revokeObjectURL(url); resolve(v) }
    a.preload = 'metadata'
    a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? Math.round(a.duration) : 0)
    a.onerror = () => done(0)
    a.src = url
  })
}
