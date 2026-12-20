// mailto: links do nothing for most visitors (no desktop mail client), so every
// email link opens a ready-to-send Gmail compose window instead.

export const MAIL = 'juanma@juanma.cc'

export function mailHref(subject = '', body = '', to = MAIL) {
  const q = v => encodeURIComponent(v)
  return `https://mail.google.com/mail/u/0/?fs=1&tf=cm&to=${q(to)}&su=${q(subject)}&body=${q(body)}`
}

// Same link as an HTML string, for dictionaries that are injected as HTML.
export function mailLink(subject, body, to = MAIL, text = to) {
  return `<a href="${mailHref(subject, body, to).replace(/&/g, '&amp;')}" target="_blank" rel="noopener">${text}</a>`
}

// Turns a mailto: address or a bare email (as written in a note) into the Gmail
// link; anything else is returned unchanged.
export function fixMailLink(href) {
  const bare = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(href)
  if (!bare && !/^mailto:/i.test(href)) return href
  const [to, query = ''] = href.replace(/^mailto:/i, '').split('?')
  const p = new URLSearchParams(query)
  return mailHref(p.get('subject') || '', p.get('body') || '', decodeURIComponent(to))
}
