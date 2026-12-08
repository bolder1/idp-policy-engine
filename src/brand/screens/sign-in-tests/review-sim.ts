import type { Policy, Zone } from '../../data'
import { shows } from '../../rollout'
import type { SavedSignIn } from '../../saved-sign-ins'
import type { SimEnv } from '../simulate'
import { resolveSignIn } from '../tenant-resolver'
import { factsOf, formOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseDecisionOf, caseFactsOf, type CaseDecision, type CheckCase } from './check-cases'

/* -----------------------------------------------------------------------------
   Example sign-ins before Approve and publish (owner, 6 Dec 2026: the Simulator "better everywhere, Under review
   included"; spec 2.5). rollout.ts `simulatorReview`, Design only.

   For each moved draft about to be published, every example case whose application the draft covers is run with
   that draft as the substitute: what the draft would answer once it is live. No Live side is drawn: the old console
   policy decides today and there is no legacy evaluator, so nothing is invented for it.

   Pure. `caseDecision` (check-cases.ts) takes no substitute, so the form is resolved here the same way a Run reads it
   (sign-in-form.ts `factsOf`), with the policy laid in. A case whose saved sign-in is missing (no form) is skipped.

   Moved drafts on other applications (judge, 6 Dec 2026). The examples sit on HRMS, Slack, GitHub, Outlook, Google
   Workspace, Box and AWS, which all have a live policy, so Move policies (one app, one policy) never lands a draft on
   them, and the fact always read "No examples". A moved draft that covers none of those apps runs the same example
   sign-ins as if on its own first application, the way a no-app draft runs "as if on" the chosen app (try-sign-in.ts
   `columnsFor`). The no-policy example is left out there: its point is an app nothing covers. Only moved drafts get
   this, so a live policy's rows stay its own apps' cases.
   -------------------------------------------------------------------------- */

/** Read once at load: the Example sign-ins fact and the row menu's name (rollout `simulatorReview`). */
export const SIMULATOR_REVIEW: boolean = shows('simulatorReview')

export interface ReviewCase {
  policyId: string
  caseId: string
  title: string
  /** The draft's answer, as a case states it; null when the facts leave it incomplete. */
  decision: CaseDecision | null
}

export interface ReviewDeps {
  policies: readonly Policy[]
  zones: readonly Zone[]
  env: SimEnv
  savedSignIns: readonly SavedSignIn[]
}

/** Each policy's example sign-ins, in list order then shelf order: the cases on its applications, run with it as the substitute. */
export function reviewCases(list: readonly Policy[], deps: ReviewDeps, cases: readonly CheckCase[] = CHECK_CASES): ReviewCase[] {
  const out: ReviewCase[] = []
  for (const policy of list) {
    const own = cases.filter((c) => {
      const appId = caseFactsOf(c, deps.savedSignIns)?.appId
      return !!appId && policy.appIds.includes(appId)
    })
    const asIfOn = own.length === 0 && !!policy.movedFrom?.length ? policy.appIds[0] : undefined
    const run = asIfOn ? cases.filter((c) => c.group !== 'no-policy') : own
    for (const c of run) {
      const facts = caseFactsOf(c, deps.savedSignIns)
      if (!facts) continue
      const form = formOf(asIfOn ? { ...facts, appId: asIfOn } : facts, deps.zones)
      const res = resolveSignIn(deps.policies, factsOf(form, deps.zones).facts, deps.env, { substitute: policy })
      out.push({
        policyId: policy.id,
        caseId: c.id,
        title: c.title,
        decision: caseDecisionOf(res),
      })
    }
  }
  return out
}

/** The fact's title, the one number: "3 example sign-ins", "1 example sign-in", or none for these applications. */
export function reviewCasesTitle(n: number): string {
  if (n === 0) return 'No examples for these applications'
  return n === 1 ? '1 example sign-in' : `${n} example sign-ins`
}
