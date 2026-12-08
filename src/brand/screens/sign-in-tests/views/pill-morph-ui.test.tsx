import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { holdFor, laneOver, onHead, sameLane } from './pill-lane'
import { CASE_LAYOUT_PREFIX, PillMorph, SIGN_IN_HEAD } from './PillMorph'
import src from './PillMorph.tsx?raw'
import sheet from './cases.css?raw'

/* -----------------------------------------------------------------------------
   The ghost pill's landing (round 1, J1): the lane lies over the canvas's own sign-in head, to the pixel, the pill
   takes its whole box, and the ghost keeps its case until it is on the head, then fades on a wrapper that carries no
   layoutId. The flight itself is Motion's and is checked in the browser; this file checks the arithmetic and the
   markup. (switches-ui.test.tsx pins the props and the static markup the host reads.)
   -------------------------------------------------------------------------- */

const STAGE = { top: 100, left: 40, width: 1200, height: 700 }
const HEAD = { top: 298.4, left: 485.6, width: 470.2, height: 33.6 }

describe('where the ghost lands', () => {
  it('lies over the head: its box in the stage’s frame, to the whole pixel', () => {
    expect(laneOver(HEAD, STAGE)).toEqual({ top: 198, left: 446, width: 470, height: 34, right: 'auto' })
  })

  it('has no lane while the head has no size yet', () => {
    expect(laneOver({ top: 300, left: 400, width: 0, height: 34 }, STAGE)).toBeNull()
    expect(laneOver({ top: 300, left: 400, width: 470, height: 0 }, STAGE)).toBeNull()
  })

  it('a head that has not moved does not move the ghost', () => {
    const a = laneOver({ top: 300, left: 400, width: 470, height: 34 }, STAGE)
    expect(sameLane(a, laneOver({ top: 300.2, left: 400.3, width: 470, height: 34 }, STAGE))).toBe(true)
    expect(sameLane(a, laneOver({ top: 310, left: 400, width: 470, height: 34 }, STAGE))).toBe(false)
    expect(sameLane(null, null)).toBe(true)
    expect(sameLane(a, null)).toBe(false)
  })

  it('is on the head when every edge of its box is within 2 px of the head’s, never when it is short of it or smaller', () => {
    expect(onHead({ top: 298, left: 486, width: 470, height: 34 }, HEAD)).toBe(true)
    /* Centred on the head but the pill's own size: not landed (the old miss, a small pill over a wide head). */
    expect(onHead({ top: 298, left: 635, width: 172, height: 33 }, HEAD)).toBe(false)
    /* Still gliding: 13 px below. */
    expect(onHead({ top: 311, left: 486, width: 470, height: 34 }, HEAD)).toBe(false)
  })
})

describe('when the ghost lets go', () => {
  it('at once, once it is on the head', () => {
    expect(holdFor(400, 0, 'landed')).toBe(0)
  })

  it('while it is flying to a head, until it lands: at most 2 s from its run’s start', () => {
    expect(holdFor(400, 0, 'flying')).toBe(1600)
    expect(holdFor(2500, 0, 'flying')).toBe(0)
  })

  it('waits 600 ms for a head that has not come, never past 2 s from its run’s start', () => {
    expect(holdFor(1000, 640, 'none')).toBe(600)
    expect(holdFor(1800, 0, 'none')).toBe(200)
    expect(holdFor(2500, 0, 'none')).toBe(0)
  })
})

describe('the ghost’s markup', () => {
  const html = (caseId: string | null, reduced = false) => renderToStaticMarkup(<PillMorph caseId={caseId} label="Kavya Menon · HRMS" reduced={reduced} />)

  it('draws the pill inside a plain wrapper, the lane first, with the case’s glyph and words', () => {
    const out = html('kavya-office')
    expect(out).toMatch(/^<div class="chk-pill-lane" aria-hidden="true"><div class="chk-pill-ghost"><div class="chk-pill"[^>]*><span class="chk-pill__body"[^>]*>/)
    expect(out).toContain('lucide-building')
    expect(out).toContain('<span class="chk-pill__label">Kavya Menon · HRMS</span>')
  })

  it('draws an empty lane with no case, and nothing at all under reduced motion', () => {
    expect(html(null)).toBe('<div class="chk-pill-lane" aria-hidden="true"></div>')
    expect(html('kavya-office', true)).toBe('')
  })

  it('fades the wrapper, never the pill that carries the layoutId (Motion writes that pill’s opacity back as it settles)', () => {
    expect(src).toMatch(/<motion\.div key=\{id\} className="chk-pill-ghost" exit=\{\{ opacity: 0, transition: FADE \}\}>/)
    expect(src).toMatch(/<motion\.div\s+className="chk-pill"\s+layoutId=\{CASE_LAYOUT_PREFIX \+ id\}/)
    /* Round 2: the corners are Motion's, so they are corrected while the box scales (a CSS radius stretched with it);
       the words fade before the ghost lands, so they never sit over the head's own. */
    expect(src).toContain('initial={{ borderRadius: radii.card }}')
    expect(src).toContain('animate={{ borderRadius: radii.pill }}')
    expect(src).toContain('transition={{ layout: MORPH, borderRadius: MORPH }}')
    expect(src).toMatch(/className="chk-pill__body" layout initial=\{\{ opacity: 1 \}\} animate=\{\{ opacity: 0 \}\} transition=\{\{ opacity: LABEL_FADE \}\}/)
    expect(src.match(/\bexit=/g)).toHaveLength(1)
    expect(CASE_LAYOUT_PREFIX).toBe('chk-case-')
  })

  it('lands on the canvas’s own sign-in head, and over it the pill takes the head’s whole box', () => {
    expect(SIGN_IN_HEAD).toBe('.bb__start')
    expect(src).toContain("className={`chk-pill-lane${lane ? ' is-on-head' : ''}`}")
    const rules = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(rules).toMatch(/\.chk-pill-lane\.is-on-head\s*\{[^}]*align-items:\s*stretch/)
    expect(rules).toMatch(/\.chk-pill-lane\.is-on-head \.chk-pill-ghost\s*\{[^}]*flex:\s*1 1 auto/)
    expect(rules).toMatch(/\.chk-pill-lane\.is-on-head \.chk-pill\s*\{[^}]*flex:\s*1 1 auto/)
  })
})
