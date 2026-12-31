import { currentLang } from '../notes/i18n.js'

const en = {
  title: 'Keys', apps: 'Space menu', loading: 'Opening…', working: 'One moment…',
  signInTitle: 'Keys', signInDesc: 'Your passwords and keys, encrypted on this device before they leave it.', signIn: 'Sign in with Google', signOut: 'Sign out of Keys', unauthorized: 'This account cannot open Keys.',
  noDevice: 'This device cannot open Keys', noDeviceDesc: 'It needs a fingerprint reader or Windows Hello with a recent browser.',
  waitTitle: 'No connection', waitDesc: 'This device has no copy of your keys yet. Connect to the internet to continue.',
  newTitle: 'Create your keychain', newDesc: 'You will get a phrase to memorize and a code to keep on paper. Together they open Keys on a new device. Day to day, your fingerprint is enough.', newWarn: 'Nobody can reset them. Without the phrase and the paper there is no way to recover your keys.',
  start: 'Start', next: 'Continue', back: 'Back', cancel: 'Cancel', done: 'Done',
  phraseTitle: 'Your phrase', phraseDesc: 'Memorize these five words, in this order. Capitals and accents do not matter.', another: 'Other words',
  phraseCheck: 'Write your phrase', phraseCheckDesc: 'From memory, to be sure you have it.', phraseMismatch: 'It does not match. Look at it once more.',
  paperTitle: 'Your code on paper', paperDesc: 'Print it or copy it by hand and keep it away from this device. Do not take a photo or save it in a file.', paperAlone: 'On its own it opens nothing: the phrase is needed too. If you want to write the phrase down as well, keep it on another paper, in another place.', print: 'Print',
  paperCheck: 'Check your paper', paperCheckDesc: 'Write these two groups from the paper.', group: 'Group {n}', groupMismatch: 'One group does not match the code.',
  fingerTitle: 'Your fingerprint', fingerDesc: 'Register this device so it opens with your fingerprint.', register: 'Register this device',
  enrollTitle: 'Add this device', enrollDesc: 'Write your phrase and the code on your paper. You only do this once per device.', phrase: 'Phrase', code: 'Code on paper',
  touchTitle: 'Place your fingerprint', lockedTitle: 'Keys is closed', unlock: 'Open with fingerprint',
  dueTitle: 'Write your phrase', dueDesc: 'It is asked from time to time and after restarting, so you do not forget it. Then comes the fingerprint.', open: 'Open', again: 'Register this device again',
  againDesc: 'This device will forget its registration. To use Keys here again you will need your phrase and the code on paper. Your keys are not deleted.', againYes: 'Register again',
  search: 'Search', clear: 'Clear', newEntry: 'New', lock: 'Close Keys', more: 'More', empty: 'Nothing saved yet.', noHits: 'No results.', pick: 'Choose an entry or create a new one.', noFolder: 'No folder',
  edit: 'Edit', remove: 'Delete', save: 'Save', pin: 'Pin', unpin: 'Unpin', saved: 'Saved', updated: 'Changed {date}',
  removeTitle: 'Delete “{title}”?', removeDesc: 'It is deleted on all your devices and cannot be undone.',
  discardTitle: 'Discard the changes?', discard: 'Discard', keep: 'Keep editing',
  untitled: 'Untitled', name: 'Name', folder: 'Folder', user: 'User', secret: 'Password', url: 'Link', text: 'Text', addField: 'Add', label: 'Name of the field', value: 'Value', note: 'Notes',
  show: 'Show', hide: 'Hide', copy: 'Copy', copied: 'Copied. It is cleared in 30 seconds.', copiedPlain: 'Copied', copyFailed: 'It could not be copied.', openLink: 'Open link',
  generate: 'Generate', generator: 'Password generator', length: 'Length', digits: 'Numbers', symbols: 'Symbols', use: 'Use',
  devices: 'Devices', devicesDesc: 'Those that can open Keys. Removing one renews the keys, so its copy stops working.', thisDevice: 'this device', paperKit: 'Code on paper', since: 'Since {date}', retire: 'Remove', retireTitle: 'Remove “{title}”?', retireDesc: 'It will no longer be able to open Keys.',
  changePhrase: 'Change phrase', changeTitle: 'Change phrase', changeDesc: 'You will get five new words. The previous phrase stops working.', alsoPaper: 'Also change the code on paper', alsoPaperDesc: 'If you lost the paper or someone saw it. The other devices will have to be registered again.', changed: 'Phrase changed',
  exportCopy: 'Save encrypted backup', exported: 'Backup saved. It opens with your current phrase and paper.', importCopy: 'Restore from a backup', importDesc: 'Write the phrase and the code you had when you saved it. Only what is missing here is added.', restore: 'Restore', restored: 'Entries restored: {n}',
  offline: 'No connection: read only.', serverBad: 'The version on the server does not pass the checks. This is the last good copy of this device, read only.', noServer: 'The server does not answer: {code}',
  rekeyed: 'Another device renewed the keys. Open again to continue.',
  unsaved: 'What you were writing was saved when closing.',
  err: {
    denied: 'The fingerprint was not confirmed.', 'no-prf': 'This browser cannot get a key from the fingerprint reader. Use the app or an updated Chrome or Edge.', device: 'The fingerprint reader did not respond. Try again.', 'device-changed': 'The fingerprints on this device changed, so its registration is no longer valid. Register it again.',
    wrong: 'The phrase or the code is not correct.', wrongPhrase: 'That is not the phrase. If you changed the code on paper on another device, register this one again.', code: 'The code has a mistake. Check it group by group.', 'phrase-word': 'One of the words is not on the list. Check how it is written.', 'phrase-empty': 'Write your phrase.', 'phrase-needed': 'Write your phrase to continue.',
    offline: 'You need a connection for this.', conflict: 'Another device saved at the same time. Try again.', retired: 'This device was removed from another one. Its copy has been deleted.', rekeyed: 'Another device renewed the keys. Open again to continue.', tampered: 'The data does not pass the checks and there is no good copy on this device.', rollback: 'The server delivered an old version.', format: 'That file is not a Keys backup.', exists: 'A keychain already exists.', other: 'It did not work ({code}). Try again.',
  },
}

const es = {
  title: 'Keys', apps: 'Menú de Space', loading: 'Abriendo…', working: 'Un momento…',
  signInTitle: 'Keys', signInDesc: 'Tus contraseñas y claves, cifradas en este dispositivo antes de salir de él.', signIn: 'Iniciar sesión con Google', signOut: 'Cerrar sesión en Keys', unauthorized: 'Esta cuenta no puede abrir Keys.',
  noDevice: 'Este dispositivo no puede abrir Keys', noDeviceDesc: 'Necesita lector de huellas o Windows Hello, con un navegador reciente.',
  waitTitle: 'Sin conexión', waitDesc: 'Este dispositivo todavía no tiene una copia de tus claves. Conéctate a internet para continuar.',
  newTitle: 'Crea tu llavero', newDesc: 'Tendrás una frase para memorizar y un código para guardar en papel. Juntos abren Keys en un dispositivo nuevo. Para el día a día basta tu huella.', newWarn: 'Nadie puede restablecerlos. Sin la frase y el papel no hay forma de recuperar tus claves.',
  start: 'Empezar', next: 'Continuar', back: 'Atrás', cancel: 'Cancelar', done: 'Listo',
  phraseTitle: 'Tu frase', phraseDesc: 'Memoriza estas cinco palabras, en este orden. Las mayúsculas y las tildes no importan.', another: 'Otras palabras',
  phraseCheck: 'Escribe tu frase', phraseCheckDesc: 'De memoria, para comprobar que la tienes.', phraseMismatch: 'No coincide. Mírala una vez más.',
  paperTitle: 'Tu código en papel', paperDesc: 'Imprímelo o cópialo a mano y guárdalo lejos de este dispositivo. No le tomes foto ni lo guardes en un archivo.', paperAlone: 'Solo no abre nada: también hace falta la frase. Si quieres escribir la frase, hazlo en otro papel y guárdalo en otro lugar.', print: 'Imprimir',
  paperCheck: 'Comprueba tu papel', paperCheckDesc: 'Escribe estos dos grupos tal como están en el papel.', group: 'Grupo {n}', groupMismatch: 'Uno de los grupos no coincide con el código.',
  fingerTitle: 'Tu huella', fingerDesc: 'Registra este dispositivo para que abra con tu huella.', register: 'Registrar este dispositivo',
  enrollTitle: 'Añade este dispositivo', enrollDesc: 'Escribe tu frase y el código de tu papel. Solo se hace una vez por dispositivo.', phrase: 'Frase', code: 'Código del papel',
  touchTitle: 'Pon tu huella', lockedTitle: 'Keys está cerrado', unlock: 'Abrir con la huella',
  dueTitle: 'Escribe tu frase', dueDesc: 'Se pide cada cierto tiempo y al reiniciar, para que no la olvides. Después va la huella.', open: 'Abrir', again: 'Registrar de nuevo este dispositivo',
  againDesc: 'Este dispositivo olvidará su registro. Para volver a usar Keys aquí necesitarás tu frase y el código del papel. Tus claves no se borran.', againYes: 'Registrar de nuevo',
  search: 'Buscar', clear: 'Borrar', newEntry: 'Nueva', lock: 'Cerrar Keys', more: 'Más', empty: 'Todavía no hay nada guardado.', noHits: 'Sin resultados.', pick: 'Elige una entrada o crea una nueva.', noFolder: 'Sin carpeta',
  edit: 'Editar', remove: 'Eliminar', save: 'Guardar', pin: 'Fijar', unpin: 'Desfijar', saved: 'Guardado', updated: 'Cambiada el {date}',
  removeTitle: '¿Eliminar «{title}»?', removeDesc: 'Se elimina en todos tus dispositivos y no se puede deshacer.',
  discardTitle: '¿Descartar los cambios?', discard: 'Descartar', keep: 'Seguir editando',
  untitled: 'Sin título', name: 'Nombre', folder: 'Carpeta', user: 'Usuario', secret: 'Contraseña', url: 'Enlace', text: 'Texto', addField: 'Añadir', label: 'Nombre del campo', value: 'Valor', note: 'Notas',
  show: 'Mostrar', hide: 'Ocultar', copy: 'Copiar', copied: 'Copiado. Se borra en 30 segundos.', copiedPlain: 'Copiado', copyFailed: 'No se pudo copiar.', openLink: 'Abrir enlace',
  generate: 'Generar', generator: 'Generador de contraseñas', length: 'Longitud', digits: 'Números', symbols: 'Símbolos', use: 'Usar',
  devices: 'Dispositivos', devicesDesc: 'Los que pueden abrir Keys. Al quitar uno se renuevan las claves y su copia deja de servir.', thisDevice: 'este dispositivo', paperKit: 'Código en papel', since: 'Desde el {date}', retire: 'Quitar', retireTitle: '¿Quitar «{title}»?', retireDesc: 'Ya no podrá abrir Keys.',
  changePhrase: 'Cambiar la frase', changeTitle: 'Cambiar la frase', changeDesc: 'Tendrás cinco palabras nuevas. La frase anterior deja de servir.', alsoPaper: 'Cambiar también el código del papel', alsoPaperDesc: 'Si perdiste el papel o alguien lo vio. Los demás dispositivos se tendrán que registrar de nuevo.', changed: 'Frase cambiada',
  exportCopy: 'Guardar copia cifrada', exported: 'Copia guardada. Se abre con tu frase y tu papel actuales.', importCopy: 'Restaurar desde una copia', importDesc: 'Escribe la frase y el código que tenías cuando la guardaste. Solo se añade lo que falte aquí.', restore: 'Restaurar', restored: 'Entradas restauradas: {n}',
  offline: 'Sin conexión: solo lectura.', serverBad: 'La versión del servidor no pasa las comprobaciones. Esta es la última copia buena de este dispositivo, solo de lectura.', noServer: 'El servidor no responde: {code}',
  rekeyed: 'Otro dispositivo renovó las claves. Vuelve a abrir para continuar.',
  unsaved: 'Lo que estabas escribiendo se guardó al cerrar.',
  err: {
    denied: 'No se confirmó la huella.', 'no-prf': 'Este navegador no puede obtener una clave del lector de huellas. Usa la app, o Chrome o Edge actualizados.', device: 'El lector de huellas no respondió. Inténtalo de nuevo.', 'device-changed': 'Las huellas de este dispositivo cambiaron y su registro ya no es válido. Regístralo de nuevo.',
    wrong: 'La frase o el código no son correctos.', wrongPhrase: 'Esa no es la frase. Si cambiaste el código del papel en otro dispositivo, registra este de nuevo.', code: 'El código tiene un error. Revísalo grupo por grupo.', 'phrase-word': 'Una de las palabras no está en la lista. Revisa cómo está escrita.', 'phrase-empty': 'Escribe tu frase.', 'phrase-needed': 'Escribe tu frase para continuar.',
    offline: 'Para esto necesitas conexión.', conflict: 'Otro dispositivo guardó al mismo tiempo. Inténtalo de nuevo.', retired: 'Este dispositivo se quitó desde otro. Su copia se borró.', rekeyed: 'Otro dispositivo renovó las claves. Vuelve a abrir para continuar.', tampered: 'Los datos no pasan las comprobaciones y este dispositivo no tiene una copia buena.', rollback: 'El servidor entregó una versión antigua.', format: 'Ese archivo no es una copia de Keys.', exists: 'Ya existe un llavero.', other: 'No funcionó ({code}). Inténtalo de nuevo.',
  },
}

const dicts = { en, es }
export { currentLang }

export function t(key, vars) {
  let val = key.split('.').reduce((o, k) => o?.[k], dicts[currentLang()] ?? en) ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) val = val.replaceAll(`{${k}}`, String(v))
  return val
}
export const tError = code => (t(`err.${code}`) === `err.${code}` ? t('err.other', { code }) : t(`err.${code}`))
