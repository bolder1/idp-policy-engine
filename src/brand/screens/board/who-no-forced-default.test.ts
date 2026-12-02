import { describe, expect, it } from 'vitest'

import { ROLLOUT } from '../../rollout'
import whoSrc from './WhoEditor.tsx?raw'

/* Choose groups on a rule whose Who is not chosen yet: nothing ticked, Default included, and Save waits for a pick
   (rollout.ts `whoNoForcedDefault`). The dialog holds its ticks in state behind a press, so it is pinned on the source. */
const code = whoSrc.replace(/\/\*[\s\S]*?\*\//g, '')

describe('Choose groups does not assume everyone', () => {
  it('is on the Design line only', () => {
    expect(ROLLOUT.whoNoForcedDefault).toEqual(['design', 'handoff', 'tester'])
  })
  it('opens with Default unticked on a rule whose Who is still open', () => {
    expect(code).toContain('startsEmpty={!!rule.whoOpen}')
    expect(code).toContain('const asksFirst = NO_FORCED_DEFAULT && startsEmpty')
    expect(code).toContain('const [defaultPicked, setDefaultPicked] = useState(!asksFirst)')
    expect(code).toContain('aria-checked={draft.length === 0 && defaultPicked}')
  })
  it('holds Save until a group or Default is picked, and never says Apply to everyone there', () => {
    expect(code).toContain('const unanswered = asksFirst && draft.length === 0 && !defaultPicked')
    expect(code).toContain("blocked={unanswered ? `Choose ${word.many.toLowerCase()}, or Default for everyone on this policy` : undefined}")
    expect(code).toContain("{everyone && !asksFirst ? 'Apply to everyone' : 'Save'}")
  })
})

describe('the new Dashboard and its Classic / New switch', () => {
  it('reach every line, Tester included', () => {
    expect(ROLLOUT.dashboardV2).toEqual(['design', 'handoff', 'tester'])
  })
})
