import MarkdownIt from 'markdown-it'
import { fixMailLink } from '../core/mail.js'

// Markdown written by strangers: no HTML, no images (they would load files
// from any server) and only web or email links, marked as user content.
const md = new MarkdownIt({ html: false, linkify: true, breaks: true }).disable('image')
md.validateLink = url => /^(https?:\/\/|mailto:)/i.test(url.trim())
md.renderer.rules.heading_open = () => '<p class="md-h">'
md.renderer.rules.heading_close = () => '</p>'
md.renderer.rules.link_open = (tokens, i, options, env, self) => {
  tokens[i].attrSet('href', fixMailLink(tokens[i].attrGet('href') ?? ''))
  tokens[i].attrSet('target', '_blank')
  tokens[i].attrSet('rel', 'noopener noreferrer nofollow ugc')
  return self.renderToken(tokens, i, options)
}
md.renderer.rules.table_open = () => '<div class="md-table"><table>'
md.renderer.rules.table_close = () => '</table></div>'

export const markdown = src => md.render(String(src ?? ''))
