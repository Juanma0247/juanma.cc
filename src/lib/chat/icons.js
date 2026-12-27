// Same stroke set as lib/notes/icons.js, only what the comments and the chat use.
const P = {
  send: '<path d="M20 4 10.5 13.5M20 4l-6 16-3.5-6.5L4 10Z"/>',
  chat: '<path d="M5.5 5h13A1.5 1.5 0 0 1 20 6.5v9a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.5V17h-1A1.5 1.5 0 0 1 4 15.5v-9A1.5 1.5 0 0 1 5.5 5Z"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5Z"/>',
  mask: '<path d="M4 8.5c2.7-1 5.3-1 8 0 2.7-1 5.3-1 8 0 0 5-1.5 8-4 8-1.8 0-2.8-2-4-2s-2.2 2-4 2c-2.5 0-4-3-4-8Z"/><path d="M8 11.5h1.5M14.5 11.5H16"/>',
  user: '<circle cx="12" cy="8.5" r="3.75"/><path d="M4.5 20c.8-3.6 3.6-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  reply: '<path d="M9 7 4.5 11.5 9 16M4.5 11.5H14a5.5 5.5 0 0 1 5.5 5.5v1.5"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l.8 11.2a1.5 1.5 0 0 0 1.5 1.3h5.4a1.5 1.5 0 0 0 1.5-1.3L17 7"/>',
  block: '<circle cx="12" cy="12" r="8"/><path d="m6.5 6.5 11 11"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4.5 7.5 7.5 5.5 7.5-5.5"/>',
  back: '<path d="m14.5 6-6 6 6 6"/>',
  apps: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7ZM7 12h7a3.5 3.5 0 0 1 0 7H7Z"/>',
  italic: '<path d="M10 5h8M6 19h8M14 5l-4 14"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
  quote: '<path d="M5 5.5v13M9.5 8h10M9.5 12h10M9.5 16h6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>',
  code: '<path d="m9 7-5 5 5 5M15 7l5 5-5 5"/>',
}

export const icon = name => `<svg class="ch-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`

export { GOOGLE } from '../notes/icons.js'
