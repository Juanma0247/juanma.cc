import { icon as noteIcon, GOOGLE } from '../notes/icons.js'

// Same 24px stroke grid as the notes set.
const P = {
  external: '<path d="M10 5.5H6.5A1.5 1.5 0 0 0 5 7v10.5A1.5 1.5 0 0 0 6.5 19H17a1.5 1.5 0 0 0 1.5-1.5V14M13.5 4.5h6v6M19.5 4.5 11 13"/>',
  minus: '<path d="M5.5 12h13"/>',
  scissors: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4 19.5 17M8.6 15.6 19.5 7"/>',
  cloud: '<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9Z"/>',
  headphones: '<path d="M4.5 16v-3.5a7.5 7.5 0 0 1 15 0V16"/><rect x="4.5" y="14" width="4" height="6" rx="1.5"/><rect x="15.5" y="14" width="4" height="6" rx="1.5"/>',
  star: '<path d="m12 4 2.4 5 5.3.7-3.9 3.7 1 5.3L12 16.2l-4.8 2.5 1-5.3-3.9-3.7 5.3-.7Z"/>',
  flask: '<path d="M9.5 3.5h5M10.5 3.5v5.5L5.5 18a1.6 1.6 0 0 0 1.4 2.5h10.2a1.6 1.6 0 0 0 1.4-2.5l-5-9V3.5M8 14.5h8"/>',
  play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor"/>',
  pause: '<rect x="6.5" y="5" width="3.6" height="14" rx="1" fill="currentColor"/><rect x="13.9" y="5" width="3.6" height="14" rx="1" fill="currentColor"/>',
  next: '<path d="M5.5 6.2v11.6a.8.8 0 0 0 1.25.66L15 12.66a.8.8 0 0 0 0-1.32L6.75 5.54a.8.8 0 0 0-1.25.66Z" fill="currentColor"/><path d="M18.5 5.5v13"/>',
  prev: '<path d="M18.5 6.2v11.6a.8.8 0 0 1-1.25.66L9 12.66a.8.8 0 0 1 0-1.32l8.25-5.8a.8.8 0 0 1 1.25.66Z" fill="currentColor"/><path d="M5.5 5.5v13"/>',
  shuffle: '<path d="M3.5 7h3c3.5 0 4.5 10 8 10h5M3.5 17h3c1.6 0 2.7-2 3.6-4.3M14.5 7h5M17 4.5 19.5 7 17 9.5M17 14.5l2.5 2.5-2.5 2.5"/>',
  repeat: '<path d="M4.5 11V9.5A2.5 2.5 0 0 1 7 7h12.5M17 4.5 19.5 7 17 9.5M19.5 13v1.5A2.5 2.5 0 0 1 17 17H4.5M7 19.5 4.5 17 7 14.5"/>',
  repeatOne: '<path d="M4.5 11V9.5A2.5 2.5 0 0 1 7 7h12.5M17 4.5 19.5 7 17 9.5M19.5 13v1.5A2.5 2.5 0 0 1 17 17H4.5M7 19.5 4.5 17 7 14.5"/><path d="M11.3 10.6 12.4 10v4.2" stroke-width="1.5"/>',
  music: '<path d="M9 17.5V6l10.5-2v11.5"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17" cy="15.5" r="2.5"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5c.8-3.3 3.6-5 7-5s6.2 1.7 7 5"/>',
  queue: '<path d="M4 6h16M4 11h16M4 16h9"/><path d="M16.5 14.5v5l4-2.5Z" fill="currentColor"/>',
  playNext: '<path d="M4 7h10M4 12h10M4 17h6"/><path d="M15.5 14.5v5l4-2.5Z" fill="currentColor"/><path d="M19 4v6M16 7h6"/>',
  upload: '<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9M4.5 15v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3"/>',
  download: '<path d="M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5M4.5 19.5h15"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkCircle: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.3 2.4 2.4 4.6-5"/>',
  circle: '<circle cx="12" cy="12" r="8.5"/>',
  grip: '<path d="M9 7h.01M15 7h.01M9 12h.01M15 12h.01M9 17h.01M15 17h.01" stroke-width="2.6"/>',
  chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
  moon: '<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"/>',
  volume: '<path d="M4.5 9.5v5h3.5l4.5 4V5.5L8 9.5Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  volumeLow: '<path d="M4.5 9.5v5h3.5l4.5 4V5.5L8 9.5Z"/><path d="M15.5 9a4 4 0 0 1 0 6"/>',
  volumeMute: '<path d="M4.5 9.5v5h3.5l4.5 4V5.5L8 9.5Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  device: '<rect x="7" y="3.5" width="10" height="17" rx="2"/><path d="M11 17.5h2"/>',
  wifiOff: '<path d="M4 4l16 16M8.5 16a5 5 0 0 1 6.5-.5M5 12.5a10 10 0 0 1 4-2.2M19 12.5a10 10 0 0 0-3.5-2.1M2 9a15 15 0 0 1 4.3-2.6M22 9a15 15 0 0 0-11.3-3.4M12 19.5h.01"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8h.01"/>',
  restore: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/>',
  buttons: '<rect x="6" y="2.5" width="10" height="19" rx="2"/><path d="M18.5 7v3M18.5 13v4" stroke-width="2.2"/>',
}

export function icon(name, cls = '') {
  if (!P[name]) return noteIcon(name, cls)
  return `<svg class="nt-ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`
}

export { GOOGLE }
