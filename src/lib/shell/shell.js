import { toolsFor, SOON_ICON } from './tools.js'
import { currentLang } from '../notes/i18n.js'
import { mountAccount } from './account.js'

const STR = {
  en: { tagline: 'Personal tools, synced with juanma.cc', soon: 'Coming soon', soonDesc: 'More connected tools' },
  es: { tagline: 'Herramientas personales, sincronizadas con juanma.cc', soon: 'Próximamente', soonDesc: 'Más herramientas conectadas' },
}
const LAST = 'jm-app-tool'

// Launcher shared by the native apps (Android, desktop): home screen with the
// tools of the platform, one section per tool, lazy mounting, back handling
// and the last open tool. Each host only supplies `mounts`, a map from tool id
// to `(el, shell) => instance`; the instance may expose back() and flush().
// `account` ({ watch, signIn, signOut, isAllowed }) puts the session on the
// home screen, the only place where it is opened or closed. `badges` maps a
// tool id to `cb => …`, which reports how many items wait in that tool.
// `launch` maps a tool id to a function for the tools that open apart, in their
// own window or screen, instead of in a section of the launcher.
export function createShell({ root, platform, mounts, launch = {}, account = null, badges = {}, initial = 'notes', icon = '/icon.svg', title = 'Juanma' }) {
  const lang = currentLang()
  const s = STR[lang] ?? STR.en
  const pick = v => v[lang] ?? v.en
  const tools = toolsFor(platform).filter(tool => mounts[tool.id] || launch[tool.id])
  const instances = new Map()
  const listeners = new Set()
  let current = null

  let home = root.querySelector('#home')
  if (!home) {
    home = document.createElement('section')
    home.className = 'home'
    home.id = 'home'
    home.hidden = true
    home.innerHTML = `
      <header class="home__head">
        <img class="home__logo" src="${icon}" alt="" />
        <div class="home__title"><h1>${title}</h1><p data-t="tagline"></p></div>
        <div class="home__account" id="account"></div>
      </header>
      <div class="home__grid" id="tools"></div>
      <div class="home__login" id="login"></div>`
    root.prepend(home)
  }
  // A host may ship its own home markup (app/index.html paints it before the
  // bundle loads): add the account slots it lacks.
  const head = home.querySelector('.home__head')
  head.querySelector('h1')?.parentElement.classList.add('home__title')
  if (!home.querySelector('#account')) head.insertAdjacentHTML('beforeend', '<div class="home__account" id="account"></div>')
  if (!home.querySelector('#login')) home.insertAdjacentHTML('beforeend', '<div class="home__login" id="login"></div>')
  if (account) {
    mountAccount({
      chip: home.querySelector('#account'),
      login: home.querySelector('#login'),
      logo: icon,
      ...account,
      onUser: user => home.classList.toggle('is-out', !user),
    })
  }
  home.querySelector('[data-t="tagline"]').textContent = s.tagline

  const tile = (id, name, desc, svg) => `
    <button class="tile" ${id ? `data-tool="${id}"` : 'disabled'}${launch[id] ? ' data-apart' : ''}>
      <span class="tile__icon"><svg viewBox="0 0 20 20" fill="currentColor">${svg}</svg></span>
      <span class="tile__name">${name}</span>
      <span class="tile__desc">${desc}</span>
    </button>`
  const grid = home.querySelector('#tools')
  grid.innerHTML = tools.map(tool => tile(tool.id, pick(tool.name), pick(tool.desc), tool.icon)).join('')
    + tile(null, s.soon, s.soonDesc, SOON_ICON)
  grid.addEventListener('click', e => {
    const el = e.target.closest('[data-tool]')
    if (el) shell.show(el.dataset.tool)
  })

  for (const [id, watch] of Object.entries(badges)) {
    const el = grid.querySelector(`[data-tool="${id}"]`)
    if (!el) continue
    // A badge is an extra: if it fails, the app must still open.
    try {
      watch(n => {
        el.querySelector('.tile__badge')?.remove()
        if (n) el.insertAdjacentHTML('beforeend', `<span class="tile__badge">${Number(n)}</span>`)
      })
    } catch (err) { console.error(err) }
  }

  const sections = new Map(tools.filter(tool => mounts[tool.id]).map(tool => {
    let el = root.querySelector(`#tool-${tool.id}`)
    if (!el) {
      el = document.createElement('section')
      el.className = 'tool'
      el.id = `tool-${tool.id}`
      el.hidden = true
      root.append(el)
    }
    return [tool.id, el]
  }))

  const shell = {
    platform,
    tools,
    get current() { return current },
    ensure(id) {
      if (!instances.has(id)) instances.set(id, mounts[id](sections.get(id), shell))
      return instances.get(id)
    },
    show(id) {
      if (launch[id]) { launch[id](); return }
      if (id !== null && !sections.has(id)) id = null
      current = id
      home.hidden = id !== null
      for (const [key, el] of sections) el.hidden = key !== id
      if (id) shell.ensure(id)
      try { localStorage.setItem(LAST, id ?? '') } catch {}
      listeners.forEach(fn => fn(id))
    },
    home: () => shell.show(null),
    // True when the event was handled (a tool went back or the home opened).
    back() {
      if (current === null) return false
      if (instances.get(current)?.back?.()) return true
      shell.show(null)
      return true
    },
    each(fn) { instances.forEach(fn) },
    flush() { instances.forEach(i => i?.flush?.()) },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    start() {
      const last = localStorage.getItem(LAST)
      shell.show(last === '' ? null : sections.has(last) ? last : sections.has(initial) ? initial : null)
    },
  }
  return shell
}
