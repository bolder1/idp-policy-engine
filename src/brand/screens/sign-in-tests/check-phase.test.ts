import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Line } from '../../lines'

import { ALL_IN_PHASE, CHECK_PHASE_NAME, CHECK_PHASE_SAID, CHECK_PHASE_WORD, CHECK_PHASES_ALL, DEFAULT_CHECK_PHASE, parseCheckPhase } from './check-phase'
import switchSrc from './PhaseSwitch.tsx?raw'
import { PHASE_SWITCH, VERSION_ON_PAGE } from './check-phase'
import { DEPTH_DIRECTIONS_LENSES, lensesFor } from './check-view'
import pageSrc from '../SignInTests.tsx?raw'
import shelfSrc from './views/CaseShelf.tsx?raw'
import zonesSrc from './views/ZonesView.tsx?raw'
import devicesSrc from './views/DevicesView.tsx?raw'

describe('check-phase', () => {
  it('reads a stored phase and nothing else', () => {
    expect(parseCheckPhase('1')).toBe(1)
    expect(parseCheckPhase('2')).toBe(2)
    /* All in is hidden (owner, 6 Dec): a stored 3 lands on the default until ALL_IN_PHASE is on again. */
    expect(parseCheckPhase('3')).toBe(ALL_IN_PHASE ? 3 : DEFAULT_CHECK_PHASE)
  })

  it('reads anything it does not know as the default', () => {
    expect(parseCheckPhase(null)).toBe(DEFAULT_CHECK_PHASE)
    expect(parseCheckPhase(undefined)).toBe(DEFAULT_CHECK_PHASE)
    expect(parseCheckPhase('')).toBe(DEFAULT_CHECK_PHASE)
    expect(parseCheckPhase('v3')).toBe(DEFAULT_CHECK_PHASE)
    expect(parseCheckPhase('4')).toBe(DEFAULT_CHECK_PHASE)
    expect(parseCheckPhase('phase-1')).toBe(DEFAULT_CHECK_PHASE)
  })

  it('a viewer who never chose is on the page as it stands today', () => {
    expect(DEFAULT_CHECK_PHASE).toBe(2)
  })

  it('every phase has its segment word and its said name', () => {
    for (const p of CHECK_PHASES_ALL) {
      expect(CHECK_PHASE_WORD[p]).toMatch(/^Phase [123]$/)
      expect(CHECK_PHASE_SAID[p].length).toBeGreaterThan(0)
      /* Sentence case, plain admin words: no title case in the said names. */
      expect(CHECK_PHASE_SAID[p]).toBe(CHECK_PHASE_SAID[p].toLowerCase())
    }
  })

  /* Spec 5 Dec, 2.0: the switch says Basics · Explore · All in, each titled Phase 1 · 2 · 3. */
  it('names the phases Basics and Explore, and All in only while ALL_IN_PHASE is on', () => {
    expect(ALL_IN_PHASE).toBe(false)
    expect(CHECK_PHASES_ALL.map((p) => CHECK_PHASE_NAME[p])).toEqual(['Basics', 'Explore'])
    expect(CHECK_PHASE_NAME[3]).toBe('All in')
  })

  it('says every drawn word in sentence case, and never the playground', () => {
    for (const p of CHECK_PHASES_ALL) {
      for (const word of [CHECK_PHASE_NAME[p], CHECK_PHASE_WORD[p]]) {
        /* Sentence case: the first letter capital, every other word lower case. */
        expect(word.charAt(0)).toBe(word.charAt(0).toUpperCase())
        expect(word.slice(1)).toBe(word.slice(1).toLowerCase())
        expect(word.toLowerCase()).not.toContain('playground')
      }
    }
  })

  it('draws the names and titles only: the said names stay off the switch', () => {
    expect(switchSrc).toContain('{CHECK_PHASE_NAME[p]}')
    expect(switchSrc).toContain('title={CHECK_PHASE_WORD[p]}')
    expect(switchSrc).not.toContain('CHECK_PHASE_SAID')
    expect(switchSrc.toLowerCase()).not.toContain('playground')
    /* The pressed segment's fill slides between segments (spec 13: kit Tabs' way). */
    expect(switchSrc).toContain('layoutId="sit-phase-thumb"')
  })
})

/* The page is the one Simulator (spec 6 Dec 2026, 2.2): no Phase switch, no Version switch, and Focus · Brief · Tree. */
describe('the Simulator page bar', () => {
  it('keeps the 6 Dec flags off: no Phase switch, no Version switch, no Depth or Directions', () => {
    expect(PHASE_SWITCH).toBe(false)
    expect(VERSION_ON_PAGE).toBe(false)
    expect(DEPTH_DIRECTIONS_LENSES).toBe(false)
    expect(lensesFor(2)).toEqual(['focus', 'brief', 'tree'])
    /* The Version switch is drawn only off the phases or with VERSION_ON_PAGE; the lens switch only on Result. */
    expect(pageSrc).toContain("{(!CHECK_PHASES || (VERSION_ON_PAGE && target?.layout === 'focus2')) && <CheckVersionSwitch />}")
    /* On the slim simulator (7 Dec) the head holds Steps · Brief · Map instead, so the canvas draws no lens switch there. */
    expect(pageSrc).toContain("CHECK_PHASES && !SIMULATOR_SLIM && checkView === 'answer' && lensesFor(checkPhase).length > 1 ? <LensSwitch")
    expect(switchSrc).toContain('if (!CHECK_PHASES || !PHASE_SWITCH) return null')
  })
})

/* Views: names and captions (spec 6 Dec 2026, 2.3; rollout `simulatorViews`). Each line reloads check-view.ts. */
async function viewsOn(line: Line | null) {
  vi.resetModules()
  vi.doMock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: line }))
  return import('./check-view')
}

describe('the Simulator views by line', () => {
  afterEach(() => {
    vi.doUnmock('../../lines')
    vi.resetModules()
  })

  /* Every line since 9 Dec 2026 (owner: "they want all the changes"); only the sign-in screen keeps the old words. */
  it.each(['design', 'handoff', 'tester'] as const)('reads Examples · Result · Zones · Devices on %s, each with a caption and no count', async (line) => {
    const v = await viewsOn(line)
    expect(v.SIMULATOR_VIEWS).toBe(true)
    expect(v.viewsFor(2, true).map((k) => v.CHECK_VIEW_WORD[k])).toEqual(['Examples', 'Result', 'Zones', 'Devices'])
    expect(v.captionOf('cases', null)).toBe('Ready-made sign-ins')
    /* The slim simulator's words (rollout `simulatorSlim`, 7 Dec 2026): what the policies use, not one policy. */
    expect(v.captionOf('zones', null)).toBe('Zones your policies use')
    expect(v.captionOf('devices', null)).toBe('Device profiles your policies use')
    expect(v.captionOf('answer', null)).toBe('No sign-in run yet')
    expect(v.captionOf('answer', { person: 'Kavya Rao', app: 'HRMS' })).toBe('Kavya Rao · HRMS')
    expect(v.captionOf('answer', { person: null, app: 'HRMS' })).toBe('HRMS')
    for (const k of ['cases', 'answer', 'zones', 'devices'] as const) {
      const said = v.captionOf(k, null)!
      expect(said, k).not.toMatch(/\d/)
      expect(said.charAt(0)).toBe(said.charAt(0).toUpperCase())
      expect(said.slice(1)).toBe(said.slice(1).toLowerCase())
      expect(said.toLowerCase()).not.toMatch(/login|log in/)
      expect(v.CHECK_VIEW_WORD[k]).not.toMatch(/\d/)
    }
  })

  it.each([null] as const)('keeps Cases · Answer and no caption on %s (the sign-in screen)', async (line) => {
    const v = await viewsOn(line)
    expect(v.SIMULATOR_VIEWS).toBe(false)
    expect(v.CHECK_VIEW_WORD.cases).toBe('Cases')
    expect(v.CHECK_VIEW_WORD.answer).toBe('Answer')
    for (const k of ['cases', 'answer', 'zones', 'devices'] as const) expect(v.captionOf(k, null)).toBeNull()
  })

  it('drops the shelf’s badge for the caption on Design, keeping its heading for a screen reader', () => {
    expect(shelfSrc).toContain('{SIMULATOR_VIEWS ? (')
    expect(shelfSrc).toContain('<h2 id={head} className="u-sr-only">')
    expect(shelfSrc).toContain('{CHECK_VIEW_WORD.cases}')
    expect(shelfSrc).toContain('<Badge tone="neutral">Example sign-ins</Badge>')
    /* Zones and Devices already say their headings to a screen reader only, so nothing on them repeats the caption. */
    expect(zonesSrc).toContain('<h2 className="u-sr-only">{TITLE}</h2>')
    expect(devicesSrc).toContain('<h2 className="u-sr-only">{TITLE}</h2>')
  })
})
