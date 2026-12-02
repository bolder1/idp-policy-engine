import { describe, expect, it } from 'vitest'

import { ROLLOUT } from '../../rollout'
import { GAPS_BY_PANEL, gapForPanel, gapsForCards, type RuleGap } from './rule-gaps'
import builderSrc from './BoardBuilder.tsx?raw'
import cardSrc from './RuleCard.tsx?raw'
import gapsCss from './rule-gaps.css?raw'

/* A refused save says why in one place, by whether the rule panel is open (rollout.ts `gapsByPanel`). The rule itself
   is run here with the flag passed in; that the builder follows it is pinned on its source. */
const gap = (at: string, field: RuleGap['field'], text: string): RuleGap => ({ at, field, text })
const who1 = gap('r1', 'who', 'Choose who this rule applies to.')
const then1 = gap('r1', 'outcome', 'Choose Allow or Deny.')
const then2 = gap('r2', 'outcome', 'Choose Allow or Deny.')
const shown = [who1, then1, then2]

describe('one place for the reason, by whether the panel is open', () => {
  it('is on the Design line only', () => {
    expect(ROLLOUT.gapsByPanel).toEqual(['design', 'handoff', 'tester'])
  })

  it('panel open: the cards say nothing', () => {
    expect(gapsForCards(shown, true, true)).toEqual([])
  })

  it('panel closed: every unfinished card says its own', () => {
    expect(gapsForCards(shown, false, true)).toBe(shown)
    expect(new Set(gapsForCards(shown, false, true).map((g) => g.at))).toEqual(new Set(['r1', 'r2']))
  })

  it('panel open: it speaks to the rule it already shows, if that one has something missing', () => {
    expect(gapForPanel(shown, 'r2', true)).toBe(then2)
    expect(gapForPanel(shown, 'r1', true)).toBe(who1)
    /* A finished rule is in the panel: it moves to the first one left. */
    expect(gapForPanel(shown, 'r9', true)).toBe(who1)
    expect(gapForPanel(shown, null, true)).toBe(who1)
    expect(gapForPanel([], 'r1', true)).toBeUndefined()
  })

  it('changes nothing where the entry is off: the cards and the panel both say it, from the first rule', () => {
    expect(GAPS_BY_PANEL).toBe(false)
    expect(gapsForCards(shown, true)).toBe(shown)
    expect(gapsForCards(shown, true, false)).toBe(shown)
    expect(gapForPanel(shown, 'r2', false)).toBe(who1)
  })

  it('is followed by the builder: the panel stays shut and the cards are not told while it is open', () => {
    const code = builderSrc.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(code).toContain('const inPanel = GAPS_BY_PANEL && panelShown')
    expect(code).toContain('const onCards = GAPS_BY_PANEL && !panelShown')
    expect(code).toContain('if (!inPanel) noteRefusedSave()')
    /* Closed: nothing is selected, so nothing opens. */
    const closed = code.slice(code.indexOf('if (onCards) {'), code.indexOf('select(first.at ===', code.indexOf('if (onCards) {')))
    expect(closed).toContain('return')
    expect(closed).not.toContain('select(')
    expect(code).toContain('<RuleGapsContext.Provider value={gapsForCards(shownGaps, panelShown)}>')
  })
})


describe('an empty part, loud where it is', () => {
  it('is on the Design line only', () => {
    expect(ROLLOUT.gapsLoud).toEqual(['design', 'handoff', 'tester'])
  })
  it('turns the panel section red while it holds a reason, and marks the reason', () => {
    const css = gapsCss.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).toContain('.bb.is-gaps-loud .bb__insp .bb__sec:has(.bb__gap) .bb__sec__body { border-left-color: var(--fb-negative-border); }')
    expect(css).toContain('.bb.is-gaps-loud .bb__insp .bb__gap { display: flex; align-items: flex-start; gap: var(--space-2); color: var(--fb-negative-fg); }')
  })
  it('says it on the card in full first, then as its heading alone, with no second pill', () => {
    const code = cardSrc.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(code).toContain('{gapNote && GAPS_LOUD && !(noteUp && expanded) && (')
    expect(code).toContain('{GAP_LINE_TEXT}')
    expect(code).toContain('<p className="bb__gapline"')
    expect(code).toContain('{gapNote && !GAPS_LOUD && (!expanded || !noteUp) && (')
    /* The whole note first, while it stands; then the heading alone. */
    expect(code).toContain('{gapNote && noteUp && (')
  })
})
