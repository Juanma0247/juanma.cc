import projects from './projects.json'
import { built } from './built'
import { MECHANICS_TOPICS, MECHANICS_BASE } from './mechanics'

export interface Destination {
  label: string
  value: string
  group: string
}

// Main sections. Add a new entry here whenever a new top-level page is created.
const SECTIONS: Destination[] = [
  { label: 'Home',     value: '/',         group: 'Sections' },
  { label: 'Projects', value: '/projects', group: 'Sections' },
  { label: 'Tools',    value: '/tools',    group: 'Sections' },
  { label: 'Games',    value: '/games',    group: 'Sections' },
  { label: 'Scripts',  value: '/scripts',  group: 'Sections' },
  { label: 'Contact',  value: '/contact',  group: 'Sections' },
  { label: 'Private chat', value: '/chat',  group: 'Sections' },
  { label: 'About me', value: '/about',    group: 'Sections' },
  { label: 'Hobbies', value: '/about/hobbies', group: 'Sections' },
  { label: 'Hobbies · Hiking', value: '/about/hobbies/hiking', group: 'Sections' },
  { label: 'Hobbies · Minecraft', value: '/about/hobbies/minecraft', group: 'Sections' },
  { label: 'Hobbies · Films', value: '/about/hobbies/movies', group: 'Sections' },
  { label: 'Hobbies · Music', value: '/about/hobbies/music', group: 'Sections' },
  { label: 'Accessibility', value: '/accessibility', group: 'Sections' },
  { label: 'Brand',    value: '/brand',    group: 'Sections' },
]

// Interactive projects — derived from projects.json so new ones appear automatically.
const INTERACTIVE: Destination[] = (
  projects as Array<{ slug: string; navTitle: string; order: number }>
)
  .slice()
  .sort((a, b) => a.order - b.order)
  .map(p => ({ label: p.navTitle, value: `/projects/${p.slug}`, group: 'Projects' }))

// Games and tools. Add new ones here.
const GAMES: Destination[] = [
  { label: 'Tic-Tac-Toe', value: '/games/tic-tac-toe', group: 'Games' },
  { label: 'Minesweeper', value: '/games/minesweeper', group: 'Games' },
  { label: 'Sudoku',      value: '/games/sudoku', group: 'Games' },
]

const TOOLS: Destination[] = [
  { label: 'Minecraft Coordinates', value: '/tools/minecraft-coords', group: 'Tools' },
  { label: 'Transform Text',        value: '/tools/string-tool', group: 'Tools' },
  { label: 'WiFi UNAL',             value: '/tools/autowifiunal', group: 'Tools' },
]

// Topic pages of Física Mecánica — derived from mechanics.ts.
const MECHANICS: Destination[] = MECHANICS_TOPICS.map(tp => ({
  label: `Mechanics · ${tp.title}`,
  value: `${MECHANICS_BASE}/${tp.slug}`,
  group: 'Projects',
}))

// Development projects — derived from built.ts so new ones appear automatically.
const DEVELOPMENT: Destination[] = built.map(b => ({
  label: b.name,
  value: `/projects/built/${b.slug}`,
  group: 'Development',
}))

export const DESTINATIONS: Destination[] = [
  ...SECTIONS,
  ...INTERACTIVE,
  ...MECHANICS,
  ...GAMES,
  ...TOOLS,
  ...DEVELOPMENT,
]
