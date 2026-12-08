import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
/* The folds below are Phase 2's (test-phase.ts): Phase 1 shows the answer alone. */
vi.mock('./test-phase', async (o) => ({ ...(await o<typeof import('./test-phase')>()), useTestPhase: () => [2, () => {}] }))

import { showcaseTenant } from '../../fixtures'
import { BrandProvider } from '../../store'
import { emptyDraft, forRun, withDefaults } from '../sign-in-tests/sign-in-card'
import { boardIdOf } from '../sign-in-tests/layouts/board-run-model'
import { envOf } from '../tenant-resolver'
import { rowsRead } from '../testing/rows-read'
import { TestingSessionProvider } from '../testing/session'
import { originPatch, type FormField } from '../testing/sign-in-form'
import { CheckBoardResultBody } from './CheckBoardResult'
import { plainOf, resultModel, ruleReadOf, segsOf, storyCardOf, storyLines, thenOfScreens } from './check-board-result-model'
import { basicCheckRun, walkable } from './check-basic'

/* Test sign-in's result story (owner, 8 Dec 2026): told in chunks with marks, folded behind "How it was decided", and
   every rule opened on the canvas says its own read. The tags that carry the marks never reach a reader. */

const t = showcaseTenant()
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const noop = () => {}

function run(policyId: string, personId: string, appId: string, patch: Record<string, unknown> | null = null, fields: FormField[] = []) {
  const p = t.policies.find((x) => x.id === policyId)!
  const rows = rowsRead(t.policies, p, appId, lib)
  const form = forRun(withDefaults({ ...emptyDraft('2026-12-06', '09:30'), personId, appId, ...patch }, rows, fields, '2026-12-06', '09:30'), rows)
  const ran = basicCheckRun(p, p, form, {
    policies: t.policies,
    zones: t.zones,
    env,
    users: t.directory.people,
    groups: t.groups,
    methods: t.methods,
    defaultMethodId: undefined,
    ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows },
  })
  return { ...ran, isWalked: walkable(ran.plan, ran.walked.id) }
}

const RUNS = [
  run('sc-slack-everyone', t.directory.people[0].id, 'slack'),
  run('sc-aws-engineering', 'devon', 'aws', originPatch('home'), ['address']),
  ...t.directory.people.slice(0, 8).map((p) => run('sc-aws-engineering', p.id, 'aws')),
]

const TAG = /[⟦⟧]/

describe('the result story', () => {
  it('reads plainly: no tag reaches the story, the gist or a rule read', () => {
    for (const r of RUNS) {
      const m = resultModel(r.result, r.plan, r.isWalked)
      for (const line of [...m.story, m.gist]) expect(line).not.toMatch(TAG)
      for (const rule of r.plan.rules) {
        const read = ruleReadOf(r.plan, boardIdOf(rule), m.first, r.result.decision, m.thenWords, { thenOf: thenOfScreens(m.screens) })
        expect(read?.said ?? '').not.toMatch(TAG)
        expect((read?.segs ?? []).map((s) => s.text).join('')).toBe(read?.said ?? '')
      }
    }
  })

  it('its chunks are the story, sentence by sentence, with its named things marked', () => {
    for (const r of RUNS.filter((x) => x.isWalked)) {
      const m = resultModel(r.result, r.plan, r.isWalked)
      expect(m.chunks.map((c) => c.map((s) => s.text).join(''))).toEqual(m.story)
      if (m.story.length > 0) expect(m.chunks.flat().some((s) => s.kind === 'person' || s.kind === 'rule')).toBe(true)
    }
  })

  it('never sends the admin to "the sign-in" to pick a value', () => {
    for (const r of RUNS) expect(resultModel(r.result, r.plan, r.isWalked).story.join(' ')).not.toMatch(/in the sign-in/)
  })

  it('tags round-trip: plain text and runs agree', () => {
    const s = 'If ⟦rule|rule 2⟧ matches, ⟦person|Maya⟧ ⟦allow|signs in⟧.'
    expect(plainOf(s)).toBe('If rule 2 matches, Maya signs in.')
    expect(segsOf(s).map((x) => x.kind ?? '-')).toEqual(['-', 'rule', '-', 'person', '-', 'allow', '-'])
  })

  it('is folded by default behind "How it was decided"', () => {
    const r = RUNS.find((x) => x.isWalked)!
    const html = renderToStaticMarkup(
      <BrandProvider>
        <TestingSessionProvider>
          <CheckBoardResultBody result={r.result} plan={r.plan} walked={r.isWalked} reduced pinned={null} onPin={noop} look="list" />
        </TestingSessionProvider>
      </BrandProvider>,
    )
    expect(html).toContain('How it was decided')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('bcrp__chunk"')
  })
})

describe('the story, one sentence to a line, rules to their cards', () => {
  it('cuts after every sentence, never inside a tag, and loses no words', () => {
    const lines = storyLines([segsOf('⟦rule|Rules 1 to 3⟧ didn’t match. ⟦rule|Rule 1⟧, for one: ⟦person|Priya⟧ isn’t in ⟦group|Contractors⟧.')])
    expect(lines.map((l) => l.map((s) => s.text).join(''))).toEqual(['Rules 1 to 3 didn’t match.', 'Rule 1, for one: Priya isn’t in Contractors.'])
    expect(lines[1][0]).toEqual({ text: 'Rule 1', kind: 'rule' })
    for (const r of RUNS) {
      const m = resultModel(r.result, r.plan, walkable(r.plan, r.walked.id))
      const said = (s: string) => s.replace(/\s+/g, '')
      expect(said(storyLines(m.chunks).map((l) => l.map((x) => x.text).join('')).join(''))).toBe(said(m.story.join('')))
    }
  })

  it('finds a rule’s card by its number, and the last row by itself', () => {
    const r = RUNS[0]
    const cardOf = storyCardOf(r.plan)
    const rule1 = r.plan.rules.find((x) => x.index === 0)!
    const last = r.plan.rules.find((x) => x.index === null)!
    expect(cardOf({ text: 'Rule 1', kind: 'rule' })).toBe(boardIdOf(rule1))
    expect(cardOf({ text: 'the last row', kind: 'rule' })).toBe(boardIdOf(last))
    expect(cardOf({ text: 'Rule 99', kind: 'rule' })).toBeNull()
    expect(cardOf({ text: 'Priya', kind: 'person' })).toBeNull()
  })
})
