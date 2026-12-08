/// <reference types="vite/client" />
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { BrandProvider } from '../../../store'
import { TestingSessionContext, initialSession, type TestingSession } from '../../testing/session-state'
import { HowItWorks } from '../HowItWorks'
import { TryJourney } from '../TryJourney'
import { emptyDraft, initialTryPage } from '../sign-in-card'
import pageSrc from '../../SignInTests.tsx?raw'
import journeySrc from '../TryJourney.tsx?raw'
import panelSrc from '../TryPanel.tsx?raw'
import phaseSwitchSrc from '../PhaseSwitch.tsx?raw'
import morphSrc from './PillMorph.tsx?raw'
import shelfSrc from './CaseShelf.tsx?raw'
import casesCss from './cases.css?raw'
import barCss from './check-bar.css?raw'
import pageCss from '../sign-in-tests.css?raw'

/* -----------------------------------------------------------------------------
   Round 2's walk of Check access v2, the host page, the morph and the case shelf (Design only). A server render runs
   no effect and takes no press, so what moves is pinned from its source; the browser pass checks the motion itself.
   -------------------------------------------------------------------------- */

const TODAY = '2026-12-05'
const noop = () => {}
const rules = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ')

/* The empty canvas, as the page hands it the panel it shows beside it. */
function emptyCanvas(panel: 'form' | 'saved' | null): string {
  const form = emptyDraft(TODAY, '09:30')
  const session: TestingSession = {
    ...initialSession(form),
    runId: 1,
    patch: noop,
    patchBoard: noop,
    loadBoard: noop,
    load: noop,
    prefill: noop,
    replay: noop,
    setView: noop,
    openBreakIn: noop,
    closeBreakIn: noop,
  }
  return renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionContext.Provider value={session}>
        <TryJourney page={initialTryPage(1, TODAY, '09:30')} onPage={noop} panel={panel} warm />
      </TestingSessionContext.Provider>
    </BrandProvider>,
  )
}

describe('Run from the form: the empty canvas holds still while the panel slides out', () => {
  it('held on the form, the empty canvas draws no orange and no Check access, as it did beside the open form', () => {
    const held = emptyCanvas('form')
    expect(held).toContain('class="hiw"')
    expect(held).not.toContain('bx-btn--brand')
    expect(held).not.toContain('hiw__act')
    /* Shut for good (no run waiting), Check access is the page's orange again: what the hold keeps away mid-slide. */
    expect(emptyCanvas(null)).toContain('bx-btn--brand')
    expect(renderToStaticMarkup(<HowItWorks onCheck={noop} open="form" doorWhileOpen={false} />)).not.toContain('<button')
  })

  it('the page holds the panel it showed while the run waits, only with the phases on, and lets go after LEAVE_MS', () => {
    expect(pageSrc).toContain("if (CHECK_PHASES) holdCanvas(panel === 'form' || panel === 'saved' ? panel : 'form')")
    expect(pageSrc).toMatch(/const holdCanvas = \(held: 'form' \| 'saved'\) => \{\s+window\.clearTimeout\(departTimer\.current\)\s+setDeparting\(held\)\s+departTimer\.current = window\.setTimeout\(\(\) => setDeparting\(null\), LEAVE_MS\)/)
    expect(pageSrc).toContain("panel={panel === 'form' || panel === 'saved' ? panel : departing}")
    expect(pageSrc.match(/setDeparting\(/g)).toHaveLength(2)
  })

  it('the views a run lands on are made ready once the page is up, so the swap draws no blank frame (Design only)', () => {
    expect(pageSrc).toContain('warm={CHECK_PHASES}')
    expect(journeySrc).toMatch(/if \(!warm\) return[\s\S]{0,120}warmLazy\(PHASE_VIEWS\.basics\)\s+warmLazy\(PHASE_VIEWS\.brief\)\s+warmLazy\(LAYOUTS\.focus2\)/)
    expect(journeySrc).toContain("if (typeof lazyView._init !== 'function') return")
  })
})

describe('The panel and its rows', () => {
  it('the pencil on the person node only focuses the Person row with the phases on, so no people list drops open over the form', () => {
    expect(pageSrc).toContain("onNode={() => openPanel(() => focusRow('person', true))}")
    expect(pageSrc).toContain("const open = force && !(CHECK_PHASES && token === 'person')")
  })

  it('Add place aims the From popover at Place, its control and never its info mark, once the popover is placed', () => {
    expect(pageSrc).toMatch(/if \(aim && el\) \{\s+el\.dataset\.aim = aim\s+el\.dispatchEvent\(new CustomEvent\(AIM_EVENT\)\)/)
    expect(panelSrc).toContain('if (CHECK_PHASES && aimAt(box, btn.current)) return')
    expect(panelSrc).toContain("row?.querySelector<HTMLElement>('.tfields__control')?.querySelector<HTMLElement>(FOCUSABLE)")
    expect(panelSrc).toContain("if (box.closest<HTMLElement>('.bx-apop')?.style.visibility === 'hidden') return false")
  })

  it('a fact popover stops short of the foot, so Run stays in view; only the Design popover carries the cap', () => {
    expect(panelSrc).toContain("className={CHECK_PHASES ? 'tsent-pop chk-pop' : 'tsent-pop'}")
    expect(panelSrc).toContain("pop.style.setProperty('--chk-pop-room'")
    expect(rules(pageCss)).toContain(".bx-apop.chk-pop[style*='--chk-pop-room'] { max-height: var(--chk-pop-room) !important; }")
  })

  it('the panel’s width eases with its track on a page that draws the Phase switch, never by a transform', () => {
    const css = rules(barCss)
    expect(css).toContain('.sit:has(.sit-phase) .sit-panel.bb__insp { transition: width var(--dur-normal) var(--ease-standard); }')
    expect(css).toContain('.sit:has(.sit-phase) :is(.bb.is-gripping, .bb.is-snap) .sit-panel.bb__insp { transition: none; }')
    expect(css).not.toMatch(/transform|translate/)
  })
})

describe('The bar, the morph and the shelf', () => {
  it('the Phase switch holds its place: the bar’s fields run on from the crumbs, so View and Version only add to its right', () => {
    expect(rules(barCss)).toContain('.sit .bbtop__acts:has(> .sit-phase) { justify-content: flex-start; margin-left: var(--space-7); }')
    /* Anything that still moves it, it slides as one, at once under reduced motion. */
    expect(phaseSwitchSrc).toContain('<motion.div className="bwidth sit-phase" layout="position" transition={reduced ? THUMB_CUT : BAR_SLIDE}>')
    expect(phaseSwitchSrc).toContain('layoutId="sit-phase-thumb"')
  })

  it('the ghost’s corners are Motion’s, from the card’s own to the head’s full round', () => {
    expect(morphSrc).toContain("const card = tokenPx(lane, '--radius-lg', 8)")
    expect(morphSrc).toContain('return { card, pill: height > 0 ? height / 2')
    expect(shelfSrc).toContain('style={corner === null ? undefined : { borderRadius: corner }}')
    expect(shelfSrc).toContain("getComputedStyle(box.current).getPropertyValue('--radius-lg')")
  })

  it('the shelf keeps one row rhythm: 256 px cards on one track, a one-line title', () => {
    const css = rules(casesCss)
    expect(css).toContain('--chk-case-min: 256px;')
    expect(css).toContain('grid-template-columns: repeat(auto-fill, minmax(var(--chk-case-min), 1fr));')
    expect(css).toMatch(/\.chk-case__load \{[^}]*overflow: hidden; text-overflow: ellipsis; white-space: nowrap; \}/)
  })

  it('the lens switch is one size wherever it stands, so it never resizes as the lens changes', () => {
    const css = rules(casesCss)
    expect(css).toMatch(/\.chk-lens \{[^}]*font-size: var\(--fs-xs\);/)
    expect(css).toMatch(/\.chk-lens__side \{[^}]*height: calc\(var\(--space-8\) - 2 \* var\(--space-1\) - 2 \* var\(--bw-thin\)\);/)
    /* No host sizes it again: Focus's bar and the dock lend it their palette only. */
    expect(css).not.toMatch(/\.rl-focus-root \.chk-lens \{[^}]*font-size/)
    expect(css).not.toMatch(/\.bb__dockbar \.chk-lens/)
  })
})
