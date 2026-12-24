// Player use cases with a fake Audio element: node scripts/player-sim.mjs
const store = {}
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v } }
class FakeAudio extends EventTarget {
  constructor() { super(); this._src = ''; this.paused = true; this.ended = false; this.currentTime = 0; this.duration = NaN; this.readyState = 0; this.playbackRate = 1 }
  get src() { return this._src }
  set src(v) { this._src = v; this.paused = true; this.currentTime = 0; this.readyState = 0; this.duration = NaN; setTimeout(() => { this.readyState = 1; this.duration = 200; this.dispatchEvent(new Event('loadedmetadata')) }, 1) }
  removeAttribute() { this._src = '' }
  load() { this.currentTime = 0 }
  play() { if (!this._src) return Promise.reject(new Error('no src')); const was = this.paused; this.paused = false; if (was) this.dispatchEvent(new Event('play')); return Promise.resolve() }
  pause() { if (!this.paused) { this.paused = true; this.dispatchEvent(new Event('pause')) } }
}
globalThis.Audio = FakeAudio
const { Player } = await import(new URL('../src/lib/music/player.js', import.meta.url))
const tick = (ms = 10) => new Promise(r => setTimeout(r, ms))
function makeLib(ids) {
  const lib = {
    map: new Map(ids.map(id => [id, { id, title: id, url: `u/${id}` }])), trash: [], loaded: true,
    get: id => lib.map.get(id), sorted: () => [...lib.map.values()],
    countStart() {}, countPlay() {}, addListened() {}, onTrial: () => false,
    remove(id) { const t = lib.map.get(id); lib.map.delete(id); lib.trash.push(t) },
  }
  return lib
}
let fails = 0
const check = (name, cond, info = '') => { console.log(`${cond ? 'OK  ' : 'FAIL'} ${name} ${cond ? '' : info}`); if (!cond) fails++ }
const slowSrc = async t => { await tick(20); return t.url }

for (const resolveSrc of [t => t.url, slowSrc]) {
  console.log('--- resolveSrc', resolveSrc === slowSrc ? 'async slow' : 'sync')
  for (const k in store) delete store[k]
  // 1. delete current while playing at 90s → next starts at 0, playing
  let lib = makeLib(['a', 'b', 'c', 'd'])
  let p = new Player({ library: lib, resolveSrc, mediaSession: null })
  p.prime(); p.playList(['a', 'b', 'c', 'd'], 0); await tick(40)
  p.audio.currentTime = 90
  p.drop(['a'], { autoplay: true }); lib.remove('a'); p.prune(); await tick(40)
  check('delete current → next', p.current?.id === 'b', p.current?.id)
  check('next plays', p.playing)
  check('next at 0', p.audio.currentTime === 0, p.audio.currentTime)
  check('src is next', p.audio.src === 'u/b', p.audio.src)
  // 2. delete paused current → next starts playing
  p.audio.currentTime = 50; p.pause()
  p.drop(['b'], { autoplay: true }); lib.remove('b'); p.prune(); await tick(40)
  check('paused delete → plays next', p.current?.id === 'c' && p.playing && p.audio.currentTime === 0)
  // 3. delete last → wraps to start
  p.jump(1); await tick(40)
  check('jumped to d', p.current?.id === 'd')
  p.drop(['d'], { autoplay: true }); lib.remove('d'); await tick(40)
  check('delete last → wraps', p.current?.id === 'c' && p.playing, p.current?.id)
  // 4. delete only song in queue → library fallback
  lib = makeLib(['x', 'y', 'z']); p = new Player({ library: lib, resolveSrc, mediaSession: null }); p.prime()
  p.playTrack('x'); await tick(40)
  p.drop(['x'], { autoplay: true }); lib.remove('x'); p.prune(); await tick(60)
  check('only song deleted → library', ['y', 'z'].includes(p.current?.id) && p.playing, p.current?.id)
  // 5. deleted elsewhere while playing → continues with next
  lib = makeLib(['a', 'b', 'c']); p = new Player({ library: lib, resolveSrc, mediaSession: null }); p.prime()
  p.playList(['a', 'b', 'c'], 0); await tick(40); p.audio.currentTime = 70
  lib.remove('a'); p.prune(); await tick(40)
  check('remote delete playing → next plays', p.current?.id === 'b' && p.playing && p.audio.currentTime === 0)
  // 6. deleted elsewhere while paused → next paused
  p.pause(); lib.remove('b'); p.prune(); await tick(40)
  check('remote delete paused → next paused', p.current?.id === 'c' && !p.playing && p.audio.src === 'u/c')
  // 7. multi delete with current and the following
  lib = makeLib(['a', 'b', 'c', 'd', 'e']); p = new Player({ library: lib, resolveSrc, mediaSession: null }); p.prime()
  p.playList(['a', 'b', 'c', 'd', 'e'], 1); await tick(40)
  p.drop(['a', 'b', 'c'], { autoplay: true }); for (const id of ['a', 'b', 'c']) { lib.remove(id); p.prune() }
  await tick(40)
  check('multi delete → d', p.current?.id === 'd' && p.index === 0 && p.playing, `${p.current?.id} ${p.index}`)
  // 8. delete non-current before current keeps track and position
  p.playList(['d', 'e'], 1); await tick(40); p.audio.currentTime = 33
  lib.map.set('f', { id: 'f', title: 'f', url: 'u/f' })
  p.drop(['d']); await tick(40)
  check('delete earlier keeps current', p.current?.id === 'e' && p.index === 0 && p.audio.currentTime === 33)
  // 9. restore: saved position of a deleted song not applied to next one
  lib = makeLib(['a', 'b']); p = new Player({ library: lib, resolveSrc, mediaSession: null }); p.prime()
  p.playList(['a', 'b'], 0); await tick(40); p.audio.currentTime = 120; p.pause()
  lib.remove('a')
  const p2 = new Player({ library: lib, resolveSrc, mediaSession: null }); p2.prime(); await tick(40)
  check('restore after delete → next at 0', p2.current?.id === 'b' && p2.audio.currentTime === 0, `${p2.current?.id} ${p2.audio.currentTime}`)
  p2.play(); await tick(40)
  check('play after restore at 0', p2.playing && p2.audio.currentTime === 0, p2.audio.currentTime)
  // 10. restore normal → resumes saved position
  lib = makeLib(['a', 'b']); p = new Player({ library: lib, resolveSrc, mediaSession: null }); p.prime()
  p.playList(['a', 'b'], 0); await tick(40); p.audio.currentTime = 120; p.pause()
  const p3 = new Player({ library: lib, resolveSrc, mediaSession: null }); p3.prime(); await tick(40)
  check('restore resumes position', p3.current?.id === 'a' && p3.audio.currentTime === 120, p3.audio.currentTime)
  // 11. quick skips → last wins, at 0
  lib = makeLib(['a', 'b', 'c', 'd']); p = new Player({ library: lib, resolveSrc, mediaSession: null }); p.prime()
  p.playList(['a', 'b', 'c', 'd'], 0); await tick(40); p.audio.currentTime = 80
  p.next(); p.next(); p.next(); await tick(60)
  check('rapid next → d at 0', p.current?.id === 'd' && p.audio.src === 'u/d' && p.audio.currentTime === 0 && p.playing)
  // 12. pause during load → stays paused
  p.prev(); p.audio.currentTime = 0; p.prev(); p.pause(); await tick(60)
  check('pause during switch', !p.playing, `${p.current?.id}`)
  // 13. next at end, repeat off, manual → first paused; auto → stops
  p.jump(3); await tick(40); p.onEnded(); await tick(40)
  check('ended last → paused at 0', !p.playing && p.current?.id === 'd' && p.audio.currentTime === 0)
  // 14. repeat one
  p.repeat = 'one'; p.play(); await tick(20); p.audio.currentTime = 199; p.onEnded(); await tick(20)
  check('repeat one', p.current?.id === 'd' && p.playing && p.audio.currentTime === 0)
  p.repeat = 'all'; p.onEnded(); await tick(40)
  check('repeat all wraps', p.current?.id === 'a' && p.playing)
  // 15. delete all songs in queue → library empty → stop
  lib = makeLib(['a']); p = new Player({ library: lib, resolveSrc, mediaSession: null }); p.prime()
  p.playTrack('a'); await tick(40)
  p.drop(['a'], { autoplay: true }); lib.remove('a'); p.prune(); await tick(40)
  check('last song in library deleted → stopped', !p.current && !p.playing && !p.audio.src)
  // 16. stats: no listening of old song attributed during switch
  lib = makeLib(['a', 'b']); let got = []; lib.addListened = (id, s) => got.push([id, s])
  p = new Player({ library: lib, resolveSrc, mediaSession: null }); p.prime(); p.playList(['a', 'b'], 0); await tick(40)
  p.next(); p.audio.currentTime = 1; p.audio.dispatchEvent(new Event('timeupdate')); await tick(40); p.track(true)
  check('no stats leak to new track', !got.some(([id]) => id === 'b'), JSON.stringify(got))
}
console.log(fails ? `${fails} FAIL` : 'ALL OK')
process.exitCode = fails ? 1 : 0
