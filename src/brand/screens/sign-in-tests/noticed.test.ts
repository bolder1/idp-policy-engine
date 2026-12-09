import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
/* These scenes are the September showcase's (Compliant devices, the office readers, its saved sign-ins): pinned to the
   seed before the data sweep (rollout `seedSweep`), which seed-sweep.test.ts covers on its own. */
vi.mock('../../rollout', async (o) => {
  const actual = await o<typeof import('../../rollout')>()
  return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
})

import { resolveSignIn } from '../tenant-resolver'
import { factsOf, formOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseFactsOf } from './check-cases'
import { designEnv, designTenant } from './check-fixture'
import { conflictsOf } from './conflicts'
import { noticedOf, noticedSamples } from './noticed'

/* -----------------------------------------------------------------------------
   Noticed (spec 5 Dec, 5.8, N1–N3) on the Design tenant: what the evaluator finds wrong across the example sign-ins
   and the saved sign-ins, deny-first, and nothing it does not find.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const policies = t.policies
const zones = t.zones
const samples = noticedSamples(t.savedSignIns)

describe('noticed', () => {
  it('N1: six lines across the Design cases and saved sign-ins, deny-first, then named-later, exception, rule conflicts', () => {
    const lines = noticedOf({ policies, samples, env }, 10)
    expect(lines.map((l) => [l.title, l.kind, l.policyName])).toEqual([
      ['Rule 2 also applies to Leo Fernandes · via Engineering', 'deny-first', 'AWS access'],
      ['Rule 5 also applies to Thomas Byrne · by name', 'named-later', 'AWS access'],
      ['Rule 1 leaves Leo Fernandes out · Contractors is an exception', 'exception', 'Slack access'],
      ['Rule 2 also applies to Tanmay Joshi · via Design', 'rule-conflict', 'Box access'],
      ['Rule 3 also applies to Maya Iyer · via Finance', 'rule-conflict', 'Developer tools — office and device checks'],
      ['Rule 4 also applies to Maya Iyer · via Finance', 'rule-conflict', 'AWS access'],
    ])
    /* UC-09 needs Devon on Slack with a phone, and no case or saved sign-in has that: nothing is invented. */
    expect(lines.some((l) => l.title.includes('leaves Devon Rao out'))).toBe(false)
  })

  it('N2: at most three, the most serious first; three is the default', () => {
    const three = noticedOf({ policies, samples, env }, 3)
    expect(three.map((l) => [l.kind, l.title, l.policyName])).toEqual([
      ['deny-first', 'Rule 2 also applies to Leo Fernandes · via Engineering', 'AWS access'],
      ['named-later', 'Rule 5 also applies to Thomas Byrne · by name', 'AWS access'],
      ['exception', 'Rule 1 leaves Leo Fernandes out · Contractors is an exception', 'Slack access'],
    ])
    /* The exception line carries the saved sign-in that surfaced it, so "Run this sign-in" plays that sign-in. */
    expect(three[2].facts).toBe(t.savedSignIns.find((s) => s.id === 'ssi-leo-slack')!.facts)
    expect(noticedOf({ policies, samples, env })).toEqual(three)
  })

  it('N3: no samples, no lines', () => {
    expect(noticedOf({ policies, samples: [], env }, 10)).toEqual([])
  })

  it('keys each line by policy, rule and kind, once', () => {
    const lines = noticedOf({ policies, samples, env }, 10)
    const aws = policies.find((p) => p.name === 'AWS access')!
    /* "Rule 2 also applies to Leo Fernandes": the finding is about AWS access's second rule. */
    expect(lines[0].key).toBe(`${aws.id}:${aws.rules[1].id}:deny-first`)
    expect(lines[0].policyId).toBe(aws.id)
    expect(new Set(lines.map((l) => l.key)).size).toBe(lines.length)
  })

  it('every line is a finding its own sign-in shows when that sign-in is run', () => {
    for (const l of noticedOf({ policies, samples, env }, 10)) {
      const facts = factsOf(formOf(l.facts, zones), zones).facts
      const { findings } = conflictsOf({ res: resolveSignIn(policies, facts, env), policies, facts, env })
      expect(findings.some((f) => f.tone === 'conflict' && f.kind === l.kind && f.title === l.title && f.target.policyId === l.policyId)).toBe(true)
    }
  })

  it('reads the example sign-ins first, then the saved sign-ins, each sign-in once', () => {
    const saved = (id: string) => t.savedSignIns.find((s) => s.id === id)!.facts
    expect(samples[0]).toBe(caseFactsOf(CHECK_CASES[0], t.savedSignIns))
    /* The case "In the office" reads Kavya's saved sign-in: it is the same sign-in, read once. */
    expect(samples.filter((f) => f === saved('ssi-kavya-office'))).toHaveLength(1)
    /* No case reads Leo on Slack, so it comes from the saved sign-ins. */
    expect(samples).toContain(saved('ssi-leo-slack'))
    expect(new Set(samples).size).toBe(samples.length)
    expect(samples).toHaveLength(32)
  })
})
