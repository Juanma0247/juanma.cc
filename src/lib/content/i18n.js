import { currentLang } from '../notes/i18n.js'

export const en = {
  title: 'Content',
  gateTitle: 'Content',
  gateDesc: 'Photos and media shown on juanma.cc.',
  signIn: 'Sign in with Google',
  unauthorized: 'This account cannot manage the content of the site.',
  loading: 'Loading…',
  apps: 'Apps',
  spaceMenu: 'Space menu',
  upload: 'Upload photos',
  aboutTitle: 'About me collage',
  aboutDesc: 'Tap a photo to show it on juanma.cc/about or hide it. Drag it to change its place (on a touch screen, press and hold first): the collage and the gallery follow this order.',
  all: 'All',
  shown: 'Visible',
  hidden: 'Hidden',
  showAll: 'Show all',
  hideAll: 'Hide all',
  hideAllConfirm: 'Hide every photo? The collage on the site will be empty.',
  counter: '{shown} of {total} visible',
  isShown: 'Visible on the site',
  isHidden: 'Hidden',
  remove: 'Delete',
  removeConfirm: 'Delete this photo for good?',
  removeCldConfirm: 'Remove this photo from the collection?',
  open: 'View full size',
  dropHere: 'Drop the photos to upload them',
  uploading: 'Uploading {n}…',
  uploaded: 'Photo added',
  uploadError: 'Could not upload {name}',
  saveError: 'Could not save',
  empty: 'No photos in this view.',
}

export const es = {
  title: 'Content',
  gateTitle: 'Content',
  gateDesc: 'Fotos y contenido que se muestran en juanma.cc.',
  signIn: 'Iniciar sesión con Google',
  unauthorized: 'Esta cuenta no puede administrar el contenido del sitio.',
  loading: 'Cargando…',
  apps: 'Aplicaciones',
  spaceMenu: 'Menú de Space',
  upload: 'Subir fotos',
  aboutTitle: 'Collage de Sobre mí',
  aboutDesc: 'Toca una foto para mostrarla en juanma.cc/about u ocultarla. Arrástrala para cambiarla de lugar (en pantalla táctil, mantenla presionada primero): el collage y la galería siguen este orden.',
  all: 'Todas',
  shown: 'Visibles',
  hidden: 'Ocultas',
  showAll: 'Mostrar todas',
  hideAll: 'Ocultar todas',
  hideAllConfirm: '¿Ocultar todas las fotos? El collage del sitio quedará vacío.',
  counter: '{shown} de {total} visibles',
  isShown: 'Visible en el sitio',
  isHidden: 'Oculta',
  remove: 'Eliminar',
  removeConfirm: '¿Eliminar esta foto definitivamente?',
  removeCldConfirm: '¿Quitar esta foto de la colección?',
  open: 'Ver en tamaño completo',
  dropHere: 'Suelta las fotos para subirlas',
  uploading: 'Subiendo {n}…',
  uploaded: 'Foto añadida',
  uploadError: 'No se pudo subir {name}',
  saveError: 'No se pudo guardar',
  empty: 'No hay fotos en esta vista.',
}

const dicts = { en, es }

export function t(key, vars) {
  let val = null
  if (typeof window !== 'undefined' && window.i18nGet) val = window.i18nGet('pd.content.' + key, null)
  if (val == null || val === 'pd.content.' + key) val = (dicts[currentLang()] ?? en)[key] ?? en[key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) val = val.replaceAll(`{${k}}`, String(v))
  return val
}
