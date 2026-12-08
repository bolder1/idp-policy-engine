import type { Policy } from '../../data'
import { DECISION_WORDS, CANT_TELL } from '../../decision-words'
import { openForEditing } from '../../policy-draft'
import { shows } from '../../rollout'
import type { SignInFacts } from '../sign-in-facts'
import type { SimEnv } from '../simulate'
import { resolveSignIn } from '../tenant-resolver'
import { caseDecisionOf, type CaseDecision } from './check-cases'

/* -----------------------------------------------------------------------------
   LIVE · DRAFT ON THE SIMULATOR'S RESULT (spec 6 Dec 2026, 2.4, move 3).

   When the policy that answers a sign-in has a draft, the page's Result offers a quiet two-segment switch, Live ·
   Draft. Draft runs the same sign-in with the draft standing in for the policy (the resolver's `substitute`), and the
   head says the one line "Live: {decision}" with a Same or Differs pill.

   Two kinds of draft:
     pending  a live policy with saved, unpublished edits (`pendingDraft`): the policy is the live side, its draft
              as a builder opens it (`openForEditing`) the draft side.
     moved    a migrated policy under review (`movedFrom`, still a draft): the old console policy decides today and
              no legacy evaluator exists, so the live side reads "Old policy decides", with no decision made up and
              no pill.

   Pure, but for the side carried from the builder (§2.6): `carrySide` before leaving, `takeCarriedSide` once on
   arrival. It is a value for this tab's session, never stored.

   Design only (rollout `simulatorCompare`), read once.
   -------------------------------------------------------------------------- */

export const SIMULATOR_COMPARE: boolean = shows('simulatorCompare')

export type CompareSide = 'live' | 'draft'

export const COMPARE_SIDE_WORD: Record<CompareSide, string> = { live: 'Live', draft: 'Draft' }
export const OLD_POLICY_DECIDES = 'Old policy decides'
export const SAME_WORD = 'Same'
export const DIFFERS_WORD = 'Differs'

/** A policy whose draft can stand in for it on this sign-in. `saved` is the policy as stored, `draft` the version
    the Draft side runs: the shape the canvas takes inside a policy (TryJourney's `policy`). */
export interface CompareTarget {
  kind: 'pending' | 'moved'
  saved: Policy
  draft: Policy
}

/** A migrated policy still waiting for its review: a draft that came from the old console. */
export const isMovedDraft = (p: Policy): boolean => !!p.movedFrom?.length && p.status === 'draft' && !p.isSystem

/** The draft that can stand in on this sign-in, or null. The policy that answers it with a saved draft first; else a
    migrated draft under review on the sign-in's application (the old policy decides there, so the new engine's
    decider is not it). Post sign-in policies are not sign-in policies and are never a target. */
export function compareTargetOf(policies: readonly Policy[], facts: SignInFacts, env: SimEnv): CompareTarget | null {
  const res = resolveSignIn(policies, facts, env)
  const deciderId = res.decidedBy?.policyId ?? null
  const decider = deciderId ? policies.find((p) => p.id === deciderId) : undefined
  if (decider && decider.pendingDraft && decider.type !== 'Session') return { kind: 'pending', saved: decider, draft: openForEditing(decider) }
  const appId = facts.appId ?? null
  if (!appId) return null
  const moved = policies.find((p) => isMovedDraft(p) && p.type !== 'Session' && p.appIds.includes(appId))
  return moved ? { kind: 'moved', saved: moved, draft: openForEditing(moved) } : null
}

/** What Live and Draft decide for one sign-in. The live side is a decision, or `old` for a migrated draft. */
export interface CompareView {
  draft: CaseDecision | null
  live: { kind: 'decision'; decision: CaseDecision | null; same: boolean } | { kind: 'old' }
}

/** Live and Draft for one sign-in, from the real evaluator: the stored list, then the draft as the substitute (it
    counts as enforcing whatever its status, tenant-resolver.ts). */
export function simCompare(target: CompareTarget, policies: readonly Policy[], facts: SignInFacts, env: SimEnv): CompareView {
  const draft = caseDecisionOf(resolveSignIn(policies, facts, env, { substitute: target.draft }))
  if (target.kind === 'moved') return { draft, live: { kind: 'old' } }
  const live = caseDecisionOf(resolveSignIn(policies, facts, env))
  return { draft, live: { kind: 'decision', decision: live, same: live === draft } }
}

/** A decision as the compare line says it: the house words, "Can't tell" for a sign-in that reaches more than one. */
export function compareDecisionWord(d: CaseDecision | null): string {
  if (d === null || d === 'depends') return CANT_TELL
  return DECISION_WORDS[d]
}

/** The head's one line on the Draft side: "Live: Allow with 2FA", or "Live: Old policy decides" for a migrated draft
    (labelled, so it never reads as a second decider beside the result; judge, 6 Dec 2026). */
export function liveLineOf(view: CompareView): string {
  return `${COMPARE_SIDE_WORD.live}: ${view.live.kind === 'old' ? OLD_POLICY_DECIDES : compareDecisionWord(view.live.decision)}`
}

/** The pill beside the line: Same or Differs; none for a migrated draft, whose live side has no decision to compare. */
export function samePillOf(view: CompareView): typeof SAME_WORD | typeof DIFFERS_WORD | null {
  if (view.live.kind === 'old') return null
  return view.live.same ? SAME_WORD : DIFFERS_WORD
}

// --- The side carried from the builder (spec 2.6) ------------------------------------------------

let carried: CompareSide | null = null

/** Hold a side for the page to open on, before the builder's Open in Simulator leaves for it. */
export function carrySide(side: CompareSide): void {
  carried = side
}

/** The side carried, without taking it (a state initialiser may run twice). */
export function peekCarriedSide(): CompareSide | null {
  return carried
}

/** The side carried, once: the page reads it on arrival and it is gone, so the next visit opens on Live. */
export function takeCarriedSide(): CompareSide | null {
  const side = carried
  carried = null
  return side
}
