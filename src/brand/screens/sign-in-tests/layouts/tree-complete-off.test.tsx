import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'handoff' }))

import { allRuns, caseProps, render, t } from './tree-complete-fixture'
import { lastRowTitle } from './tree-words'

/* The Tree off the Design line (rollout.ts `treeComplete` is ['design']): drawn as it was — the root repeats the
   sign-in with its application, no complete class, no state lines, no stand-in node. */

describe('the Tree, off the Design line', () => {
  it('keeps the old tree', () => {
    const runs = allRuns().filter((p) => !p.plan.empty)
    for (const p of runs.slice(0, 20)) {
      const out = render(p)
      const app = t.apps.find((a) => a.id === p.form.appId)!
      expect(out).not.toContain('is-complete')
      expect(out).not.toContain('rl-tree__say')
      expect(out).not.toContain('p:no-policy')
      expect(out).not.toContain('is-slim')
      const root = out.slice(out.indexOf('rl-tree__col is-root'), out.indexOf('data-col="pol"'))
      expect(root).toContain(app.name)
      expect(root).toContain('<strong>')
    }
  }, 60_000)

  it('keeps the old why words of the last row', () => {
    expect(lastRowTitle(true)).toBe('If no rule above matches')
    expect(lastRowTitle(false)).toBe('No rule above matched')
  })

  it('keeps every rule card, the old stand-in-free route and no folds or risk row', () => {
    const out = render(caseProps('emily-86'))
    expect(out).not.toContain('rl-tree__fold')
    expect(out).not.toContain('is-risk')
    expect(out).not.toContain('is-snug')
  })
})
