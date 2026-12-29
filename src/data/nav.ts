import { MECHANICS_BASE } from './mechanics'

// Pages that can be an ancestor in the navbar trail. A page sets its parent
// with `titleHref`; the navbar climbs `parent` up to a top-level section.
export interface Crumb {
  label: string
  key: string
  parent?: string
}

export const CRUMBS: Record<string, Crumb> = {
  '/projects': { label: 'Projects', key: 'nav.projects' },
  '/tools': { label: 'Tools', key: 'nav.tools' },
  '/contact': { label: 'Contact', key: 'nav.contact' },
  '/about': { label: 'About me', key: 'nav.about' },
  '/about/hobbies': { label: 'Hobbies', key: 'hobbies.title', parent: '/about' },
  '/games': { label: 'Games', key: 'nav.games' },
  [MECHANICS_BASE]: { label: 'Classical Mechanics', key: 'pageNames.fisica-mecanica', parent: '/projects' },
  '/tools/autowifiunal': { label: 'WiFi UNAL', key: 'pageNames.autowifiunal', parent: '/tools' },
}

export function trailFor(parent: string): Array<Crumb & { href: string }> {
  const out: Array<Crumb & { href: string }> = []
  let href: string | undefined = parent
  while (href) {
    const c: Crumb | undefined = CRUMBS[href]
    if (!c) throw new Error(`Navbar: no crumb for "${href}" (add it to src/data/nav.ts)`)
    out.unshift({ ...c, href })
    href = c.parent
  }
  return out
}
