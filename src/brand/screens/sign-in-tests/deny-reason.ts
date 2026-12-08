import { CHECK_TRUTH } from '../../check-truth'
import { shows } from '../../rollout'
import { LAST_ROW } from '../testing/evidence'
import { nearestMiss, type DenyReason, type PassedRule } from '../testing/deny-reason'
import type { PillCategory } from '../testing/trace-pills'
import type { EngineRule, EngineRun } from './engine-run'

/* -----------------------------------------------------------------------------
   Why a sign-in was refused, as one reason (docs/specs/DENIAL-REASONS.md).

   A closed list, read off the run the engine already made, never typed by an
   admin: the end user's message, the admin's Why and the help desk's view all
   say the same cause. PURE — it only reads the deciding rule's rows.

   A rule that denies has matched, so every row of it held; the cause is the
   condition that made it deny. The first row that is not about who the person
   is names it; a rule that asks only who says `group`. A refusal from
   "Nothing else matched" says `default-deny`: no rule let the person in. On
   Design (rollout.ts nearestMiss) it says what the person missed instead: the
   first failing row of the rule for them they came closest to.

   A zone's deny list that refused the sign-in before any rule (CHECK_TRUTH,
   the run's `blacklist`) says `zone`: the run lands on the last row then, but
   the place refused it, not the fallback (spec 14.2, item 1).

   A device risk score past the profile's Deny step (CHECK_TRUTH, the outcome's
   `stepUp`, round 1 of 5 Dec) says `risk`: the rule matched — its device met
   the profile — and did not deny; the score did. Reading the rule's device row
   would blame a device that passed.
   -------------------------------------------------------------------------- */

export { DENY_REASON_WORD, denyReasonOfRule, denyRef, type DenyReason } from '../testing/deny-reason'

const OF_CATEGORY: Partial<Record<PillCategory, DenyReason>> = {
  network: 'zone',
  place: 'zone',
  device: 'device',
  risk: 'risk',
  time: 'time',
  who: 'group',
}

/* rollout.ts nearestMiss: a refusal by Nothing else matched names what the person missed, as Sign-in activity does
   (activity.ts). Design only. */
const NEAREST = shows('nearestMiss')

/** A rule of the run as `nearestMiss` reads it: its who row says whether it is for them, its failed rows what it asked. */
const passedOf = (r: EngineRule): PassedRule => ({
  decision: r.decision,
  off: r.state === 'off',
  forThem: r.checks.every((c) => c.category !== 'who' || c.status === 'pass'),
  failed: r.checks.filter((c) => c.category !== 'who' && c.status === 'fail').map((c) => OF_CATEGORY[c.category] ?? null),
})

/** The reason the run refused the sign-in, or null when it did not (allowed, depends, nothing decided). */
export function denyReasonOf(run: Pick<EngineRun, 'outcome' | 'rules' | 'landing' | 'blacklist'>): DenyReason | null {
  const { outcome, rules, landing } = run
  if (outcome.status !== 'decided' || outcome.decision !== 'deny' || landing === null) return null
  const rule = rules[landing]
  if (!rule) return null
  if (CHECK_TRUTH && run.blacklist) return 'zone'
  /* A step-up made the Deny, not the rule's own Then: the score past the step is the cause. */
  if (CHECK_TRUTH && outcome.stepUp && rule.index !== null && rule.decision !== 'deny') return 'risk'
  if (rule.id === LAST_ROW) return NEAREST ? nearestMiss(rules.filter((r) => r.id !== LAST_ROW).map(passedOf)) : 'default-deny'
  const named = rule.checks.find((c) => c.category !== 'who' && OF_CATEGORY[c.category])
  if (named) return OF_CATEGORY[named.category] ?? 'rule'
  return rule.checks.some((c) => c.category === 'who') ? 'group' : 'rule'
}
