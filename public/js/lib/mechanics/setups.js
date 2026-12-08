// Engine of the pages built from a catalogue of physical setups (momentum,
// collisions, centre of mass, rotation). Each setup declares its quantities,
// the equations of its model, optional conditions of the statement (which lock
// a value and may add equations), presets, and how to animate and draw itself;
// this module turns the catalogue into a topic for TopicPage.

import { t, h, texNum } from './core.js'
import { gravityControl } from './panel.js'

export const G = { tex: 'g', dim: 'acceleration', name: 'gravity' }

const POS = [0, Infinity]
const NEG = [-Infinity, 0]
const RAD = Math.PI / 180

// Shared variable specs.
export const V = {
  mass: (tex, name = 'mass', optional = false) => ({ tex, dim: 'mass', name, range: POS, nonzero: true, reject: 'common.steps.rejectMass', optional }),
  vel: (tex, name, optional = false) => ({ tex, dim: 'velocity', name, optional }),
  speed: (tex, name, optional = false) => ({ tex, dim: 'velocity', name, range: POS, reject: 'common.steps.rejectSpeed', optional }),
  down: (tex, name, optional = false) => ({ tex, dim: 'velocity', name, range: NEG, optional }),
  length: (tex, name, optional = false) => ({ tex, dim: 'length', name, range: POS, reject: 'common.steps.rejectSpeed', optional }),
  coord: (tex, name, optional = false) => ({ tex, dim: 'length', name, optional }),
  time: (tex, name = 'time', optional = false) => ({ tex, dim: 'time', name, range: POS, nonzero: true, reject: 'common.steps.rejectTime', optional }),
  angle: (tex, name, lo = -90, hi = 90, optional = false) => ({ tex, dim: 'angle', name, unit: 'deg', range: [lo * RAD, hi * RAD], reject: 'common.steps.rejectAngle', optional }),
  force: (tex, name, optional = false) => ({ tex, dim: 'force', name, range: POS, reject: 'common.steps.rejectForce', optional }),
  of: (dim, tex, name, optional = false, range = null) => ({ tex, dim, name, optional, ...(range ? { range, reject: 'common.steps.rejectSpeed' } : {}) }),
}

export const num = x => (Number.isFinite(x) ? texNum(x) : '?')
export const has = (v, ...keys) => keys.every(k => Number.isFinite(v[k]))
export const pick = (v, k, fb) => (Number.isFinite(v[k]) ? v[k] : fb)

export function makeSetupTopic({ key, setups }) {
  const tk = (k, f) => t(`${key}.${k}`, f ?? '')
  const state = { setup: setups[0].id }
  const setup = () => setups.find(s => s.id === state.setup) ?? setups[0]
  const condOf = id => setup().conds?.find(c => c.id === id) ?? null
  const condIds = [...new Set(setups.flatMap(s => (s.conds ?? []).map(c => c.id)))]
  const presets = setups.flatMap(S => (S.presets ?? []).map(p => ({ ...p, options: { setup: S.id, ...(p.options ?? {}) } })))

  const topic = {
    key,
    controlsFirst: true,
    presets,
    options: { setup: setups[0].id },
    get usesG() { return Boolean(setup().usesG) },
    conditions: [
      { id: 'free' },
      ...condIds.map(id => ({ id, when: () => Boolean(condOf(id)), lock: () => condOf(id)?.lock ?? {} })),
    ],

    order() {
      return setup().order
    },

    system(page) {
      const S = setup()
      const cond = condOf(page?.condition)
      const vars = { ...S.vars, ...(S.usesG ? { g: G } : {}) }
      const eqs = [...(typeof S.eqs === 'function' ? S.eqs(page) : S.eqs), ...(cond?.eqs ?? [])]
      return { vars, eqs }
    },

    fixed(page) {
      return setup().usesG ? { g: page.g } : {}
    },

    syncOptions(page) {
      const prev = state.setup
      state.setup = page.options.setup ?? setups[0].id
      if (prev !== state.setup && page.panel) page.rebuildPanel()
      topic.syncControls(page)
    },

    extraControls(box, page) {
      if (!page.gCtl) page.gCtl = gravityControl(document.getElementById('mxGravity'), v => { page.g = v; page.update() })
      const sel = h('select', { class: 'mxPresetSel', 'aria-label': 'setup' })
      page.setupSel = sel
      const groups = [...new Set(setups.map(s => s.group))]
      const fillSel = () => {
        sel.innerHTML = ''
        for (const g of groups) {
          const og = h('optgroup', { label: tk(`groups.${g}`, g) })
          for (const S of setups.filter(s => s.group === g)) og.append(h('option', { value: S.id }, tk(`setups.${S.id}.title`, S.id)))
          sel.append(og)
        }
        sel.value = state.setup
      }
      fillSel()
      page.fillSetupSel = fillSel
      sel.addEventListener('change', () => {
        page.options = { ...page.options, setup: sel.value }
        state.setup = sel.value
        page.presetSel.value = ''
        page.statement.hidden = true
        page.rebuildPanel()
        topic.syncControls(page)
        page.setCondition(page.topic.conditions?.[0]?.id ?? null)
      })
      page.setupDesc = h('p', { class: 'mxHint' })
      box.append(h('h3', { class: 'mxH3', 'data-mx': 'setupTitle' }, t('common.dyn.setupTitle', 'Physical system')), sel, page.setupDesc)
      topic.syncControls(page)
    },

    syncControls(page) {
      if (!page.setupSel) return
      const S = setup()
      page.setupSel.value = state.setup
      page.setupDesc.innerHTML = tk(`setups.${S.id}.desc`, '')
      const condBlock = document.getElementById('mxConditionsBlock')
      if (condBlock) condBlock.hidden = !S.conds?.length
      const gBox = document.getElementById('mxGravity')
      if (gBox) gBox.hidden = !S.usesG
      page.renderConditions?.()
    },

    retranslate(page) {
      page.fillSetupSel?.()
      const title = document.querySelector('[data-mx="setupTitle"]')
      if (title) title.textContent = t('common.dyn.setupTitle', 'Physical system')
      topic.syncControls(page)
    },

    why(s) {
      const note = s.eq?.note
      return note ? tk(`notes.${note}`, '') || null : null
    },

    variant(vals, page) {
      return setup().variant?.(vals, page, tk) ?? null
    },

    motion(vals, page) {
      return setup().motion?.(vals, page) ?? null
    },

    plots(m, page) {
      return setup().plots?.(m, page, tk) ?? []
    },

    events(m, page) {
      return setup().events?.(m, page, tk) ?? []
    },

    legend() {
      return setup().legend?.(tk) ?? []
    },

    draw(ctx, w, hh, m, time, c, page) {
      setup().draw?.(ctx, w, hh, m, time, c, tk, page)
    },
  }
  return topic
}
