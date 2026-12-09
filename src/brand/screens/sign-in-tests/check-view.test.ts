import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/* The Design line: Cases and This week are offered (rollout `checkCases`). The off block at the end reloads the
   module on another line. */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import { CHECK_CASES_ON } from './check-cases'
import type { CheckPhase } from './check-phase'
import {
  CHECK_LENS_KEY,
  CHECK_LENS_WORD,
  CHECK_VIEW_WORD,
  LENS_LAYOUT,
  SIMULATOR_SLIM,
  SIMULATOR_VIEWS,
  defaultLens,
  defaultView,
  lensesFor,
  readCheckLens,
  targetOf,
  useCheckLens,
  viewsFor,
  writeCheckLens,
  type CheckLens,
  type CheckTarget,
  type CheckView,
} from './check-view'

const PHASES: readonly CheckPhase[] = [1, 2, 3]
const VIEWS: readonly CheckView[] = ['cases', 'answer', 'zones', 'devices', 'everyone', 'week']
const LENSES: readonly CheckLens[] = ['focus', 'brief', 'tree', 'depth', 'directions', 'aruna']
/* The slim simulator (rollout `simulatorSlim`, 7 Dec 2026) offers Steps · Map only: a Brief asked for is drawn as Steps, and
   Explore starts on the answer, not the cases. */
const BRIEF_TARGET: CheckTarget = SIMULATOR_SLIM ? { layout: 'focus2' } : { phaseView: 'brief' }
const EXPLORE_START: CheckTarget = SIMULATOR_SLIM ? { layout: 'focus2' } : { host: 'cases' }

describe('check-view: the switches per phase (spec 5.7)', () => {
  it('runs on the Design line, where the example sign-ins are offered', () => {
    expect(CHECK_CASES_ON).toBe(true)
  })

  it('offers each phase its views, in order', () => {
    expect(viewsFor(1)).toEqual([])
    expect(viewsFor(2)).toEqual(['cases', 'answer', 'zones', 'devices'])
    expect(viewsFor(3)).toEqual(['answer', 'everyone', 'week'])
  })

  it('gives All in nothing Explore already has after a run (round 1, J1)', () => {
    /* Explore keeps Focus, Brief, Zones and Devices; All in keeps Aruna's answer, everyone at once and the week. */
    for (const v of viewsFor(3)) if (v !== 'answer') expect(viewsFor(2), v).not.toContain(v)
    for (const l of lensesFor(3)) expect(lensesFor(2), l).not.toContain(l)
    const drawn = (phase: CheckPhase) =>
      new Set(viewsFor(phase).flatMap((v) => lensesFor(phase).map((l) => JSON.stringify(targetOf(phase, v, l, true)))))
    const explore = drawn(2)
    for (const t of drawn(3)) expect(explore.has(t), t).toBe(false)
  })

  it('drops Cases and This week without the example sign-ins', () => {
    expect(viewsFor(2, false)).not.toContain('cases')
    expect(viewsFor(2, false)).toEqual(['answer', 'zones', 'devices'])
    expect(viewsFor(3, false)).toEqual(['answer', 'everyone'])
    expect(viewsFor(1, false)).toEqual([])
  })

  it('offers each phase its lenses, in order', () => {
    expect(lensesFor(1)).toEqual([])
    expect(lensesFor(2)).toEqual(SIMULATOR_SLIM ? ['focus', 'tree'] : ['focus', 'brief', 'tree'])
    /* One lens: the page draws no lens switch for All in. */
    expect(lensesFor(3)).toEqual(['aruna'])
  })

  it('lands Explore on its cases until a run, and every other phase on the answer', () => {
    expect(defaultView(2, false)).toBe(SIMULATOR_SLIM ? 'answer' : 'cases')
    expect(defaultView(2, true)).toBe('answer')
    expect(defaultView(1, false)).toBe('answer')
    expect(defaultView(1, true)).toBe('answer')
    expect(defaultView(3, false)).toBe('answer')
    expect(defaultView(3, true)).toBe('answer')
  })

  it('opens Explore on Focus and All in on Aruna', () => {
    expect(defaultLens(2)).toBe('focus')
    expect(defaultLens(3)).toBe('aruna')
  })

  it('says each view and lens in a word, and draws each lens but Brief as a canvas', () => {
    expect(CHECK_VIEW_WORD).toEqual({ cases: SIMULATOR_VIEWS ? 'Examples' : 'Cases', answer: SIMULATOR_VIEWS ? 'Result' : 'Answer', zones: 'Zones', devices: 'Devices', everyone: 'Everyone', week: 'This week' })
    expect(CHECK_LENS_WORD).toEqual({ focus: SIMULATOR_SLIM ? 'Steps' : 'Focus', brief: 'Brief', tree: SIMULATOR_SLIM ? 'Map' : 'Tree', depth: 'Depth', directions: 'Directions', aruna: 'Aruna' })
    expect(LENS_LAYOUT).toEqual({ focus: 'focus2', tree: 'tree', depth: 'depth', directions: 'directions', aruna: 'jarvis' })
  })
})

describe('check-view: targetOf (spec 5.7 table)', () => {
  const rows: [CheckPhase, CheckView, CheckLens, boolean, CheckTarget][] = [
    // Basics: nothing before a run (TryJourney draws HowItWorks), Basics after; the lens is never read.
    [1, 'answer', 'focus', false, {}],
    [1, 'answer', 'aruna', false, {}],
    [1, 'answer', 'focus', true, { phaseView: 'basics' }],
    [1, 'answer', 'directions', true, { phaseView: 'basics' }],
    // Explore
    [2, 'cases', 'focus', false, { host: 'cases' }],
    [2, 'cases', 'depth', true, { host: 'cases' }],
    [2, 'answer', 'focus', true, { layout: 'focus2' }],
    [2, 'answer', 'tree', true, { layout: 'tree' }],
    /* Depth and Directions are hidden (DEPTH_DIRECTIONS_LENSES off, 6 Dec): asked for, Explore answers on Focus. */
    [2, 'answer', 'depth', true, { layout: 'focus2' }],
    [2, 'answer', 'directions', true, { layout: 'focus2' }],
    [2, 'answer', 'focus', false, { layout: 'focus2' }],
    [2, 'answer', 'tree', false, { layout: 'tree' }],
    [2, 'answer', 'brief', true, BRIEF_TARGET],
    [2, 'answer', 'brief', false, BRIEF_TARGET],
    [2, 'zones', 'focus', true, { phaseView: 'zones' }],
    [2, 'zones', 'brief', false, { phaseView: 'zones' }],
    [2, 'devices', 'tree', true, { phaseView: 'devices' }],
    [2, 'devices', 'focus', false, { phaseView: 'devices' }],
    // Aruna is not an Explore lens: Focus stands in.
    [2, 'answer', 'aruna', true, { layout: 'focus2' }],
    // All in: Aruna's answer, everyone at once and the week
    [3, 'answer', 'aruna', false, { host: 'aruna-door' }],
    [3, 'answer', 'aruna', true, { layout: 'jarvis' }],
    [3, 'everyone', 'aruna', true, { phaseView: 'everyone' }],
    [3, 'week', 'aruna', false, { host: 'week' }],
    // A lens kept from before (Focus, Brief) or another phase's (Tree): Aruna stands in.
    [3, 'answer', 'focus', false, { host: 'aruna-door' }],
    [3, 'answer', 'brief', false, { host: 'aruna-door' }],
    [3, 'answer', 'focus', true, { layout: 'jarvis' }],
    [3, 'answer', 'brief', true, { layout: 'jarvis' }],
    [3, 'answer', 'tree', true, { layout: 'jarvis' }],
    [3, 'everyone', 'brief', false, { phaseView: 'everyone' }],
    [3, 'week', 'focus', true, { host: 'week' }],
    // Zones and Devices stay in Explore: All in answers them with Aruna's answer.
    [3, 'zones', 'aruna', true, { layout: 'jarvis' }],
    [3, 'devices', 'focus', true, { layout: 'jarvis' }],
    [3, 'devices', 'focus', false, { host: 'aruna-door' }],
    // A view the phase does not offer is the phase's default view.
    [2, 'everyone', 'focus', false, EXPLORE_START],
    [2, 'everyone', 'tree', true, { layout: 'tree' }],
    [2, 'week', 'brief', true, BRIEF_TARGET],
    [3, 'cases', 'aruna', false, { host: 'aruna-door' }],
    [3, 'cases', 'brief', true, { layout: 'jarvis' }],
    [1, 'zones', 'focus', true, { phaseView: 'basics' }],
    [1, 'cases', 'focus', false, {}],
  ]

  it.each(rows)('phase %s · %s · %s · run %s', (phase, view, lens, hasRun, target) => {
    expect(targetOf(phase, view, lens, hasRun)).toEqual(target)
  })

  it('answers a view the phase does not offer as its default view, for every lens and run', () => {
    for (const phase of PHASES) {
      for (const view of VIEWS.filter((v) => !viewsFor(phase).includes(v))) {
        for (const lens of LENSES) {
          for (const hasRun of [false, true]) {
            expect(targetOf(phase, view, lens, hasRun)).toEqual(targetOf(phase, defaultView(phase, hasRun), lens, hasRun))
          }
        }
      }
    }
  })

  it('names exactly one thing to draw, or nothing before a Basics run', () => {
    for (const phase of PHASES) {
      for (const view of VIEWS) {
        for (const lens of LENSES) {
          for (const hasRun of [false, true]) {
            const keys = Object.keys(targetOf(phase, view, lens, hasRun))
            expect(keys.length).toBe(phase === 1 && !hasRun ? 0 : 1)
          }
        }
      }
    }
  })
})

/* A browser's storage, as far as the lens reads it. */
function storageOf(seed: Record<string, string> = {}, refuse = false) {
  const map = new Map(Object.entries(seed))
  return {
    map,
    getItem: (k: string) => {
      if (refuse) throw new Error('refused')
      return map.get(k) ?? null
    },
    setItem: (k: string, v: string) => {
      if (refuse) throw new Error('refused')
      map.set(k, String(v))
    },
    removeItem: (k: string) => {
      map.delete(k)
    },
  }
}

function useStorage(storage: ReturnType<typeof storageOf>) {
  vi.stubGlobal('window', { localStorage: storage, addEventListener() {}, removeEventListener() {} })
}

describe('check-view: the lens, kept per phase', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads each phase default with nothing stored, and with no window at all', () => {
    expect(readCheckLens(2)).toBe('focus')
    expect(readCheckLens(3)).toBe('aruna')
    useStorage(storageOf())
    expect(readCheckLens(2)).toBe('focus')
    expect(readCheckLens(3)).toBe('aruna')
  })

  it('round-trips the lens as JSON, one entry per phase', () => {
    const storage = storageOf()
    useStorage(storage)
    writeCheckLens(2, 'tree')
    expect(readCheckLens(2)).toBe('tree')
    expect(readCheckLens(3)).toBe('aruna')
    expect(JSON.parse(storage.map.get(CHECK_LENS_KEY) ?? '')).toEqual({ '2': 'tree' })
    writeCheckLens(3, 'aruna')
    expect(JSON.parse(storage.map.get(CHECK_LENS_KEY) ?? '')).toEqual({ '2': 'tree', '3': 'aruna' })
    expect(readCheckLens(2)).toBe('tree')
    expect(readCheckLens(3)).toBe('aruna')
    writeCheckLens(2, 'brief')
    /* Brief is not a lens on the slim simulator: nothing is written for it. */
    expect(JSON.parse(storage.map.get(CHECK_LENS_KEY) ?? '')).toEqual({ '2': SIMULATOR_SLIM ? 'tree' : 'brief', '3': 'aruna' })
  })

  it('reads what another tab stored', () => {
    useStorage(storageOf({ [CHECK_LENS_KEY]: JSON.stringify({ '2': 'tree', '3': 'aruna' }) }))
    expect(readCheckLens(2)).toBe('tree')
    expect(readCheckLens(3)).toBe('aruna')
  })

  it('reads a Focus or Brief kept for All in from before as Aruna, and keeps neither again', () => {
    for (const kept of ['focus', 'brief'] as const) {
      const storage = storageOf({ [CHECK_LENS_KEY]: JSON.stringify({ '2': 'tree', '3': kept }) })
      useStorage(storage)
      expect(readCheckLens(3), kept).toBe('aruna')
      expect(readCheckLens(2)).toBe('tree')
      writeCheckLens(3, kept)
      expect(JSON.parse(storage.map.get(CHECK_LENS_KEY) ?? ''), kept).toEqual({ '2': 'tree', '3': kept })
      expect(readCheckLens(3), kept).toBe('aruna')
    }
  })

  it('keeps no lens the phase does not offer, and none for Basics', () => {
    const storage = storageOf()
    useStorage(storage)
    writeCheckLens(3, 'tree')
    writeCheckLens(3, 'focus')
    writeCheckLens(3, 'brief')
    writeCheckLens(2, 'aruna')
    writeCheckLens(1, 'focus')
    expect(storage.map.has(CHECK_LENS_KEY)).toBe(false)
    expect(readCheckLens(2)).toBe('focus')
    expect(readCheckLens(3)).toBe('aruna')
  })

  it.each([
    ['not JSON', 'focus;tree'],
    ['an array', '["tree","brief"]'],
    ['null', 'null'],
    ['a number', '42'],
    ['a lens the phase does not offer', JSON.stringify({ '2': 'aruna', '3': 'tree' })],
    ['a lens All in offered before', JSON.stringify({ '2': 'aruna', '3': 'brief' })],
    ['a value that is no lens', JSON.stringify({ '2': 42, '3': { lens: 'aruna' } })],
  ])('falls back to the default on junk in storage: %s', (_what, raw) => {
    useStorage(storageOf({ [CHECK_LENS_KEY]: raw }))
    expect(readCheckLens(2)).toBe('focus')
    expect(readCheckLens(3)).toBe('aruna')
  })

  it('writes over junk rather than keeping it', () => {
    const storage = storageOf({ [CHECK_LENS_KEY]: '["junk"]' })
    useStorage(storage)
    writeCheckLens(2, 'tree')
    expect(JSON.parse(storage.map.get(CHECK_LENS_KEY) ?? '')).toEqual({ '2': 'tree' })
  })

  it('still answers the switch when storage refuses, until storage takes a write again', () => {
    useStorage(storageOf({}, true))
    expect(readCheckLens(2)).toBe('focus')
    writeCheckLens(2, 'tree')
    expect(readCheckLens(2)).toBe('tree')
    expect(readCheckLens(3)).toBe('aruna')
    // Storage works again: the next write is kept there, and the held press is let go.
    const storage = storageOf()
    useStorage(storage)
    writeCheckLens(2, 'focus')
    expect(JSON.parse(storage.map.get(CHECK_LENS_KEY) ?? '')).toEqual({ '2': 'focus' })
    expect(readCheckLens(2)).toBe('focus')
  })

  it('renders the phase default where there is no browser (useCheckLens)', () => {
    function Probe({ phase }: { phase: CheckPhase }) {
      const [lens] = useCheckLens(phase)
      return createElement('i', null, lens)
    }
    expect(renderToStaticMarkup(createElement(Probe, { phase: 3 }))).toBe('<i>aruna</i>')
    expect(renderToStaticMarkup(createElement(Probe, { phase: 2 }))).toBe('<i>focus</i>')
  })
})

/* No line (the sign-in screen): the example sign-ins are off, so Explore has no Cases view and lands on the answer.
   Every signed-in line has them since 9 Dec 2026 (owner). Last, because it reloads the module under another mock. */
describe('check-view: without the example sign-ins (no line)', () => {
  afterAll(() => {
    vi.doUnmock('../../lines')
    vi.resetModules()
  })

  beforeEach(() => {
    vi.resetModules()
    vi.doMock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: null }))
  })

  it('drops Cases and This week, lands Explore on the answer, and never sends to a view it does not offer', async () => {
    const off = await import('./check-view')
    const cases = await import('./check-cases')
    expect(cases.CHECK_CASES_ON).toBe(false)
    expect(off.viewsFor(2)).toEqual(['answer', 'zones', 'devices'])
    expect(off.viewsFor(3)).toEqual(['answer', 'everyone'])
    expect(off.defaultView(2, false)).toBe('answer')
    expect(off.targetOf(2, 'cases', 'focus', false)).toEqual({ layout: 'focus2' })
    expect(off.targetOf(3, 'week', 'aruna', true)).toEqual({ layout: 'jarvis' })
    expect(off.targetOf(3, 'week', 'aruna', false)).toEqual({ host: 'aruna-door' })
  })
})
