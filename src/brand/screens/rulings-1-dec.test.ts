import { describe, expect, it } from 'vitest'

import { ROLLOUT } from '../rollout'
import barSrc from './board/BoardBar.tsx?raw'
import builderSrc from './board/BoardBuilder.tsx?raw'
import zonesSrc from './ZonesFinal.tsx?raw'
import viewSrc from './app-policy-view.tsx?raw'
import appsCss from './applications.css?raw'
import createCss from '../create/create.css?raw'
import sheetSrc from '../create/TemplateSheet.tsx?raw'
import storeSrc from '../create/TemplateStore.tsx?raw'
import { MARKET_CLASS } from '../template-phase'
import { STEP_UP_FIELD } from '../device-step-up'
import partsSrc from './device-profile-parts.tsx?raw'
import guardSrc from './guard-page.tsx?raw'
import flipCss from './board/default-flip.css?raw'
import { GAP_NOTE_MS } from './board/rule-gaps'
import profileCss from './device-fingerprint-v2.css?raw'

/* The small rulings of 1 Dec 2026, each behind its own entry. No line is open under test and each needs a press
   or a stored draft to reach, so the wiring is pinned on the source; each was read in
   the browser as it was built. */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '')

describe('the rulings of 1 Dec, each wired behind its own entry', () => {
  it('reaches every line where the owner moved it on 2 Dec, and stays on Design where he did not', () => {
    const moved = ['discardInEdit', 'cardsEvenWidth', 'stepUpTip', 'guardGeneric', 'statusPillGap', 'draftNoteGeneral', 'oneOverlay', 'replaceAsSlider', 'addAndActivate', 'profileKindIcons', 'contactSupport'] as const
    for (const change of moved) expect(ROLLOUT[change]).toEqual(['design', 'handoff', 'tester'])
    /* The Design rail's own lock, the review mix he did not pick, and the bar's held look he was not asked about. */
    expect(ROLLOUT.designRailLock).toEqual(['design'])
    /* The app page's Shared policy note: Design only on 8 Dec, every line again on 9 Dec (owner). */
    expect(ROLLOUT.sharedNoteOnApp).toEqual(['design', 'handoff', 'tester'])
    for (const change of ['reviewMixSeed', 'stoppedKeepsLook'] as const) expect(ROLLOUT[change]).toEqual(['design', 'handoff', 'tester'])
  })

  it('keeps Discard in the bar while editing, on every builder version and under View and edit', () => {
    expect(strip(barSrc)).toContain("const discard = useShows('discard') || DISCARD_IN_EDIT")
    expect(strip(builderSrc)).toContain('noDiscard={viewEdit && !post && !DISCARD_IN_EDIT}')
    /* Still a neutral trigger: the red is inside its confirm. */
    expect(strip(barSrc)).toMatch(/<Button variant="secondary" size="sm" disabled=\{!canDiscard\}[^>]*onClick=\{onDiscard\}>\s*Discard/)
  })

  it('keeps a zone entry’s Access as the dropdown: the Allow | Deny pair was rejected and taken out', () => {
    /* Owner, 1 Dec 2026: "I don't want to showcase allow and deny on the same page. The dropdown can be fine." */
    expect('zoneAccessToggle' in ROLLOUT).toBe(false)
    expect(strip(zonesSrc)).not.toMatch(/AccessToggle|aria-pressed=\{on\}/)
    expect(strip(zonesSrc)).toContain('options={ACCESS_OPTIONS}')
  })

  it('says the draft note in one sentence, with Review in builder as its button', () => {
    const code = strip(viewSrc)
    expect(code).toContain('This policy has saved changes that are not active yet.')
    expect(code).toMatch(/if \(DRAFT_NOTE_GENERAL\)\s+action = \(\s+<Button variant="secondary" size="sm" icon=\{ArrowUpRight\} onClick=\{onReview\}>\s+Review in builder/)
    expect(code).toContain('<Note title={title} more={more} moreLabel={moreLabel} action={action}>')
  })

  it('stands the head’s two status pills a gap apart', () => {
    expect(strip(viewSrc)).toContain("STATUS_PILL_GAP ? 'apol__status is-spaced' : 'apol__status'")
    expect(strip(appsCss)).toContain('.apol__status.is-spaced { align-items: center; gap: var(--space-2); }')
  })
  it('keeps a template card at a third of the row in both popups, never stretched to fill it', () => {
    const css = strip(createCss)
    expect(css).toContain('.bmarket.is-even .bgal__grid { grid-template-columns: repeat(auto-fill, minmax(max(296px, calc((100% - 36px) / 3)), 1fr)); }')
    expect(strip(sheetSrc)).toContain('className={MARKET_CLASS}')
    expect(strip(storeSrc)).toContain('className={MARKET_CLASS}')
    /* With no line open the popups keep their class, and the rule of 2 Nov. */
    expect(MARKET_CLASS).toBe('bmarket')
  })
  it('shows Step-up MFA method its info mark, with a tip that says what step-up is and when it is asked', () => {
    expect(STEP_UP_FIELD.tip).toMatch(/extra MFA check/)
    expect(STEP_UP_FIELD.tip).toMatch(/registers a new device/)
    expect(STEP_UP_FIELD.tip).toMatch(/risk is medium/)
    expect(STEP_UP_FIELD.tip).toMatch(/high risk device is denied/)
    expect(STEP_UP_FIELD.tip).not.toMatch(/log ?in|AI|assistant/i)
    expect(strip(partsSrc)).toContain('showTip={STEP_UP_ONE_FIELD && STEP_UP_TIP_SHOWN}')
    /* The one mark these pages let through; the rest stay hidden. */
    expect(strip(profileCss)).toContain('.bfp2 .bfp2__enrollabel.has-tip .bx-tip:has(> .bx-tipdot)')
  })
  it('says failed checks generally, naming no person, device or outcome', () => {
    const code = strip(guardSrc)
    expect(code).toContain("const GUARD_GENERIC_LINE = 'With this change, some saved sign-ins no longer get the result you expected.'")
    expect(code).toContain('GUARD_GENERIC ? GUARD_GENERIC_LINE :')
  })

  it('draws Keep Deny as a quiet button, not a blue one, and shows the card note for four seconds', () => {
    expect(strip(flipCss)).not.toMatch(/.bdfd[^{]*bx-btn:last-child[^{]*{[^}]*--accent/)
    expect(GAP_NOTE_MS).toBe(4000)
  })
})
