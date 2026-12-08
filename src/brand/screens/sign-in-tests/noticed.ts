import type { Policy } from '../../data'
import type { SavedSignIn } from '../../saved-sign-ins'
import type { SignInFacts } from '../sign-in-facts'
import type { SimEnv } from '../simulate'
import { resolveSignIn } from '../tenant-resolver'
import { factsOf, formOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseFactsOf } from './check-cases'
import { conflictsOf, type FindingKind } from './conflicts'

/* -----------------------------------------------------------------------------
   Noticed (spec 5 Dec, 5.8): what the evaluator finds wrong across a handful of sign-ins, for Aruna's door. Each
   sample is run as a Run would read it (the form's own facts, `formOf` then `factsOf`), resolved against the tenant,
   and asked what else would apply to that person (`conflictsOf`). Only the conflict-toned findings are kept, the
   ones that give someone a different answer another way, ranked deny-first and deduped by policy, rule and kind:

     Rule 2 also applies to Leo Fernandes · via Engineering             AWS access
     Rule 5 also applies to Thomas Byrne · by name                      AWS access
     Rule 1 leaves Leo Fernandes out · Contractors is an exception      Slack access

   Nothing is invented: a line exists only when the evaluator finds it, and it carries the sign-in that surfaced it,
   so "Run this sign-in" shows the same finding on the run. Pure: the tenant comes in through the arguments.
   -------------------------------------------------------------------------- */

export interface NoticedLine {
  /** `${policyId}:${ruleId}:${kind}` (the rule part is empty for a finding about a whole policy). */
  key: string
  /** conflicts.ts */
  kind: FindingKind
  /** The finding's own title, which already carries " · detail": "Rule 1 leaves Leo Fernandes out · Contractors is an exception". */
  title: string
  policyId: string
  policyName: string
  /** The sign-in that surfaced it: "Run this sign-in" plays it. */
  facts: SignInFacts
}

/* The conflict-toned kinds, most serious first: a Deny that comes first, a person named in a later rule, an exception
   that leaves them out, then a later rule, a later policy and a same-group policy that would answer differently. The
   info-toned kinds (depends, a switched-off policy, not covered…) have no rank, so they are never a line. */
const RANK: Partial<Record<FindingKind, number>> = {
  'deny-first': 0,
  'named-later': 1,
  exception: 2,
  'rule-conflict': 3,
  'policy-conflict': 4,
  'same-group-policy': 5,
}

/** The findings worth a line, deny-first, at most `max` (3 by default). */
export function noticedOf(input: { policies: readonly Policy[]; samples: readonly SignInFacts[]; env: SimEnv }, max: number = 3): NoticedLine[] {
  const { policies, samples, env } = input
  const zones = env.library?.zones ?? []
  const found: { line: NoticedLine; rank: number; order: number }[] = []
  const seen = new Set<string>()
  for (const sample of samples) {
    /* The facts a Run of it reads: the form's own, so a line is one the run shows when it is played. */
    const facts = factsOf(formOf(sample, zones), zones).facts
    const res = resolveSignIn(policies, facts, env)
    const conflicts = conflictsOf({ res, policies, facts, env })
    for (const f of conflicts.findings) {
      const rank = RANK[f.kind]
      if (f.tone !== 'conflict' || rank === undefined) continue
      const key = `${f.target.policyId}:${f.target.ruleId ?? ''}:${f.kind}`
      if (seen.has(key)) continue
      seen.add(key)
      const policyName = policies.find((p) => p.id === f.target.policyId)?.name ?? conflicts.policyName ?? ''
      found.push({ line: { key, kind: f.kind, title: f.title, policyId: f.target.policyId, policyName, facts: sample }, rank, order: found.length })
    }
  }
  return found
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .slice(0, Math.max(0, max))
    .map((x) => x.line)
}

/** What Noticed reads: the example sign-ins (check-cases.ts), then the tenant's saved sign-ins, in their order. A saved
 *  sign-in a case already reads is the same sign-in, so it is read once. */
export function noticedSamples(saved: readonly SavedSignIn[]): SignInFacts[] {
  const read = new Set(CHECK_CASES.flatMap((c) => (c.savedId ? [c.savedId] : [])))
  const cases = CHECK_CASES.map((c) => caseFactsOf(c, saved)).filter((f): f is SignInFacts => f !== null)
  return [...cases, ...saved.filter((s) => !read.has(s.id)).map((s) => s.facts)]
}
