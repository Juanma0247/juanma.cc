import { currentLang } from '../notes/i18n.js'

export const en = {
  // identity
  anon: 'Anonymous', byName: 'My name', google: 'Google', anonName: 'Anonymous', yourName: 'Your name',
  identity: 'How you sign', googleAs: 'Signed in as {name}', signOut: 'Sign out', you: 'You',
  googleConflict: 'That Google account already has its own conversation here. If you continue, that one opens and the current one will no longer be visible to you. Continue?',
  googleError: 'Could not sign in with Google',
  // composer
  placeholder: 'What would you say about Juanma?', replyPlaceholder: 'Write a reply…', privatePlaceholder: 'Write to Juanma, only he will read it…',
  public: 'Public', private: 'Private', visibility: 'Who can read it',
  write: 'Write', preview: 'Preview', previewEmpty: 'Nothing to preview yet.', markdown: 'Supports Markdown',
  bold: 'Bold', italic: 'Italic', list: 'List', quote: 'Quote', link: 'Link', code: 'Code',
  publish: 'Post comment', publishReply: 'Reply', sendPrivate: 'Send in private', cancel: 'Cancel', sending: 'Sending…',
  hintReview: 'Juanma reads it before it is published.', hintGoogle: 'Your Google name and photo will be shown.', hintPrivate: 'Only Juanma will see it. He answers you in the private chat.',
  hintPrivateGoogle: 'Only Juanma will see it, along with your name and email. He answers you in the private chat.',
  privacy: 'You can delete what you write whenever you want, from this browser.',
  asOwner: 'You are writing as Juanma', ownerPlaceholder: 'Write a comment…',
  needName: 'Write your name or choose Anonymous.',
  // ideas
  ideas: 'Not sure where to start?',
  idea1: 'How we met', idea1Text: 'I met Juanma ',
  idea2: 'What he does well', idea2Text: 'Something Juanma does well is ',
  idea3: 'What he could improve', idea3Text: 'Something Juanma could improve is ',
  idea4: 'An anecdote', idea4Text: 'I remember when ',
  // list
  one: '1 comment', many: '{n} comments', empty: 'Nobody has commented yet. Yours can be the first.',
  loadError: 'The comments could not be loaded.', retry: 'Try again', more: 'See more comments',
  inReview: 'In review', reply: 'Reply', remove: 'Delete', removeConfirm: 'Delete this comment for good?',
  block: 'Block', blockConfirm: 'Block the author? They will not be able to comment or write to you.',
  deleted: 'This comment was deleted.', owner: 'Author', verified: 'Name verified by Google',
  sentPublic: 'Thank you! Your comment is published.', sentReview: 'Thank you! Your comment will appear here once Juanma reads it.',
  sentPrivate: 'Thank you! Juanma received your message.', openChat: 'Open the chat',
  sendError: 'It could not be sent. Wait a few seconds and try again.', actionError: 'It could not be done. Try again.',
  // visitor chat
  chatWith: 'Private chat', chatSub: 'Only Juanma and you can read this',
  chatIntro: 'Write to Juanma directly', chatIntroText: 'A question, a proposal, an opinion you would rather not make public. No account needed: his answer will appear right here.',
  keepAnon: 'This conversation is saved in this browser. To open it on another device, continue with Google.',
  message: 'Message', send: 'Send', deleteChat: 'Delete conversation', deleteChatConfirm: 'Delete the whole conversation, for you and for Juanma?',
  chatDeleted: 'Conversation deleted', connecting: 'Connecting…',
  // Space tool
  title: 'Chat', gateDesc: 'Private messages and comments from juanma.cc.', signIn: 'Sign in with Google', unauthorized: 'This account cannot read the messages of the site.',
  loading: 'Loading…', apps: 'Apps', spaceMenu: 'Space menu', chats: 'Chats', comments: 'Comments', back: 'Back',
  noChats: 'No conversations yet.', pickChat: 'Choose a conversation', youPrefix: 'You: ', replyMail: 'Reply by email', mailSubject: 'Your message on juanma.cc',
  unblock: 'Unblock', blocked: 'Blocked', toReview: 'To review', published: 'Published', approve: 'Publish', nothingPending: 'Nothing to review.',
  moderation: 'Review before publishing', modGuests: 'Without Google account', modAll: 'All', modNone: 'None', noComments: 'No comments published.', openSite: 'View on the site',
  notifyChat: 'New message from {name}', notifyComment: 'New comment to review', notifyPublished: 'New comment from {name}',
}

export const es = {
  anon: 'Anónimo', byName: 'Mi nombre', google: 'Google', anonName: 'Anónimo', yourName: 'Tu nombre',
  identity: 'Cómo firmas', googleAs: 'Entraste como {name}', signOut: 'Cerrar sesión', you: 'Tú',
  googleConflict: 'Esa cuenta de Google ya tiene su propia conversación aquí. Si continúas, se abre esa y dejarás de ver la actual. ¿Continuar?',
  googleError: 'No se pudo iniciar sesión con Google',
  placeholder: '¿Qué dirías de Juanma?', replyPlaceholder: 'Escribe una respuesta…', privatePlaceholder: 'Escríbele a Juanma, solo lo leerá él…',
  public: 'Público', private: 'Privado', visibility: 'Quién lo puede leer',
  write: 'Escribir', preview: 'Vista previa', previewEmpty: 'Todavía no hay nada que mostrar.', markdown: 'Admite Markdown',
  bold: 'Negrita', italic: 'Cursiva', list: 'Lista', quote: 'Cita', link: 'Enlace', code: 'Código',
  publish: 'Publicar comentario', publishReply: 'Responder', sendPrivate: 'Enviar en privado', cancel: 'Cancelar', sending: 'Enviando…',
  hintReview: 'Juanma lo lee antes de que se publique.', hintGoogle: 'Se mostrarán tu nombre y tu foto de Google.', hintPrivate: 'Solo lo verá Juanma. Te responde en el chat privado.',
  hintPrivateGoogle: 'Solo lo verá Juanma, junto con tu nombre y tu correo. Te responde en el chat privado.',
  privacy: 'Puedes borrar lo que escribas cuando quieras, desde este navegador.',
  asOwner: 'Escribes como Juanma', ownerPlaceholder: 'Escribe un comentario…',
  needName: 'Escribe tu nombre o elige Anónimo.',
  ideas: '¿No sabes por dónde empezar?',
  idea1: 'Cómo nos conocimos', idea1Text: 'Conocí a Juanma ',
  idea2: 'Qué hace bien', idea2Text: 'Algo que Juanma hace bien es ',
  idea3: 'Qué podría mejorar', idea3Text: 'Algo que Juanma podría mejorar es ',
  idea4: 'Una anécdota', idea4Text: 'Recuerdo cuando ',
  one: '1 comentario', many: '{n} comentarios', empty: 'Nadie ha comentado todavía. El tuyo puede ser el primero.',
  loadError: 'No se pudieron cargar los comentarios.', retry: 'Reintentar', more: 'Ver más comentarios',
  inReview: 'En revisión', reply: 'Responder', remove: 'Eliminar', removeConfirm: '¿Eliminar este comentario definitivamente?',
  block: 'Bloquear', blockConfirm: '¿Bloquear a quien lo escribió? No podrá comentar ni escribirte.',
  deleted: 'Este comentario fue eliminado.', owner: 'Autor', verified: 'Nombre verificado por Google',
  sentPublic: '¡Gracias! Tu comentario ya está publicado.', sentReview: '¡Gracias! Tu comentario aparecerá aquí cuando Juanma lo lea.',
  sentPrivate: '¡Gracias! Juanma recibió tu mensaje.', openChat: 'Abrir el chat',
  sendError: 'No se pudo enviar. Espera unos segundos e inténtalo de nuevo.', actionError: 'No se pudo completar. Inténtalo de nuevo.',
  chatWith: 'Chat privado', chatSub: 'Solo lo leen Juanma y tú',
  chatIntro: 'Escríbele directamente a Juanma', chatIntroText: 'Una pregunta, una propuesta, una opinión que prefieres no hacer pública. No necesitas cuenta: su respuesta aparecerá aquí mismo.',
  keepAnon: 'Esta conversación se guarda en este navegador. Para abrirla en otro dispositivo, continúa con Google.',
  message: 'Mensaje', send: 'Enviar', deleteChat: 'Eliminar conversación', deleteChatConfirm: '¿Eliminar toda la conversación, para ti y para Juanma?',
  chatDeleted: 'Conversación eliminada', connecting: 'Conectando…',
  title: 'Chat', gateDesc: 'Mensajes privados y comentarios de juanma.cc.', signIn: 'Iniciar sesión con Google', unauthorized: 'Esta cuenta no puede leer los mensajes del sitio.',
  loading: 'Cargando…', apps: 'Aplicaciones', spaceMenu: 'Menú de Space', chats: 'Chats', comments: 'Comentarios', back: 'Volver',
  noChats: 'Todavía no hay conversaciones.', pickChat: 'Elige una conversación', youPrefix: 'Tú: ', replyMail: 'Responder por correo', mailSubject: 'Tu mensaje en juanma.cc',
  unblock: 'Desbloquear', blocked: 'Bloqueado', toReview: 'Por revisar', published: 'Publicados', approve: 'Publicar', nothingPending: 'No hay nada por revisar.',
  moderation: 'Revisar antes de publicar', modGuests: 'Sin cuenta de Google', modAll: 'Todos', modNone: 'Ninguno', noComments: 'No hay comentarios publicados.', openSite: 'Ver en el sitio',
  notifyChat: 'Mensaje nuevo de {name}', notifyComment: 'Comentario nuevo por revisar', notifyPublished: 'Comentario nuevo de {name}',
}

const dicts = { en, es }

export function t(key, vars) {
  let val = (dicts[currentLang()] ?? en)[key] ?? en[key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) val = val.replaceAll(`{${k}}`, String(v))
  return val
}
