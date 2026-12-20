// Lossless MP3 surgery: strips every tag (ID3v2, ID3v1, APEv2, Lyrics3) and
// any Xing/Info/VBRI/LAME frame, keeps only whole audio frames inside the
// ranges to keep, then writes a fresh Xing frame (exact frame count, size and
// seek table, so the duration stays right) and a minimal ID3v2.4 tag with
// just the title, the artists and the cover. No re-encoding: quality is
// untouched and cuts fall on frame boundaries (about 26 ms).

const BITRATES = {
  1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
}
const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }

const syncsafe = (b, o) => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3]
const u32le = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0
const ascii = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n))

function header(b, o) {
  if (o + 4 > b.length || b[o] !== 0xff || (b[o + 1] & 0xe0) !== 0xe0) return null
  const ver = (b[o + 1] >> 3) & 3
  const layer = (b[o + 1] >> 1) & 3
  const bri = b[o + 2] >> 4
  const sri = (b[o + 2] >> 2) & 3
  if (ver === 1 || layer !== 1 || bri === 0 || bri === 15 || sri === 3) return null
  const v1 = ver === 3
  const bitrate = BITRATES[v1 ? 1 : 2][bri] * 1000
  const sampleRate = RATES[ver][sri]
  const pad = (b[o + 2] >> 1) & 1
  const mono = (b[o + 3] >> 6) === 3
  const len = Math.floor(((v1 ? 144 : 72) * bitrate) / sampleRate) + pad
  return { ver, v1, bri, bitrate, sampleRate, mono, len, samples: v1 ? 1152 : 576, side: v1 ? (mono ? 17 : 32) : (mono ? 9 : 17) }
}

function tagBounds(b) {
  let start = 0
  while (start + 10 <= b.length && ascii(b, start, 3) === 'ID3') {
    start += 10 + syncsafe(b, start + 6) + (b[start + 5] & 0x10 ? 10 : 0)
  }
  let end = b.length
  for (let changed = true; changed;) {
    changed = false
    if (end - 128 >= start && ascii(b, end - 128, 3) === 'TAG') { end -= 128; changed = true }
    if (end - 227 >= start && ascii(b, end - 227, 4) === 'TAG+') { end -= 227; changed = true }
    if (end - 32 >= start && ascii(b, end - 32, 8) === 'APETAGEX') {
      const size = u32le(b, end - 20)
      const hasHeader = b[end - 9] & 0x80
      end -= size + (hasHeader ? 32 : 0)
      changed = true
    }
    if (end - 15 >= start && ascii(b, end - 9, 9) === 'LYRICS200') {
      const size = parseInt(ascii(b, end - 15, 6), 10)
      if (Number.isFinite(size)) { end -= size + 15; changed = true }
    }
  }
  return { start, end: Math.max(start, end) }
}

function isInfoFrame(b, o, h) {
  const x = o + 4 + h.side
  const id = ascii(b, x, 4)
  return id === 'Xing' || id === 'Info' || ascii(b, o + 36, 4) === 'VBRI'
}

// Returns null when the data is not an MPEG layer III stream.
export function parseMp3(buffer) {
  const b = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const { start, end } = tagBounds(b)
  const frames = []
  let o = start
  let t = 0
  while (o + 4 <= end) {
    const h = header(b, o)
    const next = h && o + h.len
    if (!h || next > end || (next + 4 <= end && !header(b, next) && frames.length < 3)) { o++; continue }
    if (!frames.length && isInfoFrame(b, o, h)) { o = next; continue }
    frames.push({ o, len: h.len, t, h })
    t += h.samples / h.sampleRate
    o = next
  }
  if (frames.length < 10) return null
  return { bytes: b, frames, duration: t, sampleRate: frames[0].h.sampleRate }
}

function xingFrame(first, audioFrames, audioBytes, vbr) {
  const need = 4 + first.h.side + 120
  const table = BITRATES[first.h.v1 ? 1 : 2]
  let bri = 1
  let len = 0
  for (; bri < 15; bri++) {
    len = Math.floor(((first.h.v1 ? 144 : 72) * table[bri] * 1000) / first.h.sampleRate)
    if (len >= need) break
  }
  const f = new Uint8Array(len)
  const src = first.src
  f[0] = 0xff
  f[1] = src[first.o + 1] | 0x01
  f[2] = (bri << 4) | (src[first.o + 2] & 0x0c)
  f[3] = src[first.o + 3]
  const x = 4 + first.h.side
  f.set([...(vbr ? 'Xing' : 'Info')].map(c => c.charCodeAt(0)), x)
  const dv = new DataView(f.buffer)
  dv.setUint32(x + 4, 0x07)
  dv.setUint32(x + 8, audioFrames.length)
  const total = len + audioBytes
  dv.setUint32(x + 12, total)
  for (let i = 0; i < 100; i++) {
    const fr = audioFrames[Math.min(audioFrames.length - 1, Math.floor((i / 100) * audioFrames.length))]
    f[x + 16 + i] = Math.min(255, Math.floor(((len + fr.pos) / total) * 256))
  }
  return f
}

function textFrame(id, values) {
  const body = new TextEncoder().encode(values.join('\u0000'))
  return frame(id, concat([Uint8Array.of(3), body]))
}

function frame(id, data) {
  const h = new Uint8Array(10)
  h.set([...id].map(c => c.charCodeAt(0)))
  const n = data.length
  h[4] = (n >> 21) & 0x7f; h[5] = (n >> 14) & 0x7f; h[6] = (n >> 7) & 0x7f; h[7] = n & 0x7f
  return concat([h, data])
}

function concat(parts) {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}

export function id3Tag({ title = '', artists = [], cover = null }) {
  const frames = []
  if (title) frames.push(textFrame('TIT2', [title]))
  if (artists.length) frames.push(textFrame('TPE1', artists))
  if (cover?.data?.length) {
    const mime = new TextEncoder().encode(`${cover.mime || 'image/jpeg'}\u0000`)
    frames.push(frame('APIC', concat([Uint8Array.of(0), mime, Uint8Array.of(3, 0), cover.data])))
  }
  const body = concat(frames)
  const h = new Uint8Array(10)
  h.set([0x49, 0x44, 0x33, 4, 0, 0])
  const n = body.length
  h[6] = (n >> 21) & 0x7f; h[7] = (n >> 14) & 0x7f; h[8] = (n >> 7) & 0x7f; h[9] = n & 0x7f
  return concat([h, body])
}

// keep: [[startSec, endSec], ...] sorted; a frame stays when its midpoint is inside.
export function buildMp3(info, { keep = null, tag = {} } = {}) {
  const { bytes, frames } = info
  const ranges = keep || [[0, info.duration]]
  const chosen = []
  let pos = 0
  let r = 0
  for (const fr of frames) {
    const mid = fr.t + fr.h.samples / fr.h.sampleRate / 2
    while (r < ranges.length && mid > ranges[r][1]) r++
    if (r >= ranges.length) break
    if (mid < ranges[r][0]) continue
    chosen.push({ ...fr, pos })
    pos += fr.len
  }
  if (!chosen.length) throw new Error('empty')
  const vbr = chosen.some(f => f.h.bri !== chosen[0].h.bri)
  const xing = xingFrame({ ...chosen[0], src: bytes }, chosen, pos, vbr)
  const id3 = id3Tag(tag)
  const out = new Uint8Array(id3.length + xing.length + pos)
  out.set(id3, 0)
  out.set(xing, id3.length)
  let o = id3.length + xing.length
  for (const fr of chosen) { out.set(bytes.subarray(fr.o, fr.o + fr.len), o); o += fr.len }
  const duration = chosen.reduce((s, f) => s + f.h.samples / f.h.sampleRate, 0)
  return { bytes: out, duration }
}

// Complement of the cuts inside [0, duration], merged and sorted.
export function keepRanges(cuts, duration) {
  const sorted = cuts.map(([a, b]) => [Math.max(0, Math.min(a, b)), Math.min(duration, Math.max(a, b))]).filter(([a, b]) => b - a > 0.01).sort((x, y) => x[0] - y[0])
  const merged = []
  for (const c of sorted) {
    const last = merged[merged.length - 1]
    if (last && c[0] <= last[1]) last[1] = Math.max(last[1], c[1])
    else merged.push([...c])
  }
  const keep = []
  let at = 0
  for (const [a, b] of merged) { if (a > at) keep.push([at, a]); at = b }
  if (at < duration) keep.push([at, duration])
  return { cuts: merged, keep }
}

export const isMp3 = file => /\.mp3$/i.test(file?.name || '') || /audio\/(mpeg|mp3)/.test(file?.type || '')
