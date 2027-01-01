import { icon as noteIcon, GOOGLE } from '../notes/icons.js'

const P = {
  key: '<circle cx="8" cy="15.5" r="4"/><path d="m11 12.5 8-8M15.5 8l2.5 2.5M18 5.5l2 2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3M12 14.5v2"/>',
  finger: '<path d="M6 9.5a6.5 6.5 0 0 1 12.4-1.2M5.5 13c0 2 0 3-.8 4.500M9 19.500c.9-1.900 1-3.500 1-6.500a2 2 0 0 1 4 0c0 3-.1 5-1 7.500M17 20c.700-2.200 1-4.500 1-8M7.800 11.500a4.200 4.200 0 0 1 7.400-1.300"/>',
  vault: '<rect x="4" y="4.5" width="16" height="14" rx="2.5"/><circle cx="12" cy="11.5" r="3.2"/><path d="M12 8.300V7M12 16v-1.300M15.200 11.500h1.300M7.500 11.500h1.300M7 18.500V20M17 18.500V20"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4.500 7.500 7.500 6 7.500-6"/>',
  paper: '<path d="M6.500 3.500h11v17h-11zM9.500 8h5M9.500 11.500h5M9.500 15h3"/>',
  user: '<circle cx="12" cy="8.500" r="3.500"/><path d="M5 19.500c.8-3.600 3.500-5.500 7-5.500s6.200 1.900 7 5.500"/>',
  dice: '<rect x="4.500" y="4.500" width="15" height="15" rx="3"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" stroke-width="2.600"/>',
  devices: '<rect x="3.500" y="5" width="12" height="9" rx="1.500"/><path d="M7 18h6M9.500 14v4"/><rect x="16" y="9.500" width="5" height="9.500" rx="1.200"/>',
  download: '<path d="M12 4.500v10.500M7.500 10.500 12 15l4.500-4.500M5 19.500h14"/>',
  external: '<path d="M13.500 4.500h6v6M19.500 4.500 11 13M17 13.500v4a2 2 0 0 1-2 2H6.500a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4"/>',
  print: '<path d="M7.500 9V4.500h9V9M7.500 16.500H5.500a1.500 1.500 0 0 1-1.500-1.500v-4.500A1.500 1.500 0 0 1 5.500 9h13a1.500 1.500 0 0 1 1.500 1.500V15a1.500 1.500 0 0 1-1.500 1.500h-2"/><path d="M7.500 14h9v5.500h-9z"/>',
}

export function icon(name, cls = '') {
  if (!P[name]) return noteIcon(name, cls)
  return `<svg class="nt-ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`
}

export { GOOGLE }
