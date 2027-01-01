import 'katex/dist/katex.min.css'
import * as Y from 'yjs'
import { createEditor } from '../notes/editor.js'
import { createRenderer } from '../notes/render.js'

// The writing of Notes over text that only lives in memory: no sync, no local
// copy and no images from the internet.
export function showNote(el, text, { resolve, open }) {
  el.innerHTML = createRenderer({ resolveNote: resolve, images: false })(text)
  el.querySelectorAll('.nt-task').forEach(box => { box.disabled = true })
  el.onclick = e => {
    const link = e.target.closest('.nt-wikilink')
    if (!link) return
    e.preventDefault()
    if (link.dataset.noteId) open(link.dataset.noteId)
  }
}

export function editNote(parent, text, { placeholder, titles, onChange }) {
  const doc = new Y.Doc()
  const ytext = doc.getText('note')
  ytext.insert(0, text)
  const undoManager = new Y.UndoManager(ytext)
  const editor = createEditor({
    parent, ytext, undoManager, placeholderText: placeholder, secret: true,
    ctx: { images: false, resolveNote: name => titles().includes(name), openNote() {}, listNotes: () => titles().map(title => ({ title })), insertImages() {} },
  })
  ytext.observe(onChange)
  return {
    value: () => ytext.toString(),
    destroy() { editor.destroy(); undoManager.destroy(); doc.destroy() },
  }
}
