import { icon as noteIcon, GOOGLE } from '../notes/icons.js'

// Same 24px stroke grid as the notes set.
const P = {
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  terminal: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="m7.5 9.5 3 2.5-3 2.5M12.5 15h4"/>',
  external: '<path d="M13.5 4.5h6v6M19.5 4.5 11 13M17 13.5v4a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4"/>',
  download: '<path d="M12 4.5v10.5M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9M12 8v4.2l2.8 1.8"/>',
  save: '<path d="M5.5 4.5h10l3 3v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2Z"/><path d="M8.5 4.5v4h6v-4M8 19.5v-5.5h8v5.5"/>',
  python: '<path d="M11.8 3.5c-4 0-3.8 1.7-3.8 1.7v2.3h3.9v.7H6.5S3.5 7.9 3.5 12s2.6 4 2.6 4H8v-2.3s-.1-2.6 2.5-2.6h3.9s2.5 0 2.5-2.4V5.6s.4-2.1-5.1-2.1Z"/><path d="M12.2 20.5c4 0 3.8-1.7 3.8-1.7v-2.3h-3.9v-.7h5.4s3-.3 3-4.3-2.6-4-2.6-4H16v2.3s.1 2.6-2.5 2.6H9.6s-2.5 0-2.5 2.4v3.6s-.4 2.1 5.1 2.1Z"/>',
}

export function icon(name, cls = '') {
  if (!P[name]) return noteIcon(name, cls)
  return `<svg class="nt-ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`
}

export { GOOGLE }
