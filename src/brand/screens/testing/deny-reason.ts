import { FALLBACK_NAME, type AccessDecision, type Rule } from '../../data'
import { leaves } from '../../predicate'
import { hasWho } from '../../rule-who'

/* -----------------------------------------------------------------------------
   Why a sign-in was refused, as one reason (docs/specs/DENIAL-REASONS.md).

   A closed list, never typed by an admin. Admin and help desk only (owner, 5 Oct
   2026): the outcome card and Why say it, never the end user's deny page. The
   run's reading, from the rows the engine checked, is sign-in-tests/deny-reason.ts.
   -------------------------------------------------------------------------- */

export type DenyReason = 'zone' | 'device' | 'risk' | 'time' | 'group' | 'default-deny' | 'rule'

/** Plain admin words, one line each, said once here. */
export const DENY_REASON_WORD: Record<DenyReason, string> = {
  zone: 'Network or place is not allowed',
  device: 'Device does not meet the requirement',
  risk: 'Sign-in risk is too high',
  time: 'Sign-in is outside the allowed hours',
  group: 'This group is not allowed',
  'default-deny': 'No rule let this person in',
  rule: 'A rule blocks this sign-in',
}

/** The short name a help desk can match on a screenshot: "Ref: zone". */
export const denyRef = (reason: DenyReason): string => `Ref: ${reason}`

/** What a refused user can usually do about each cause: the editor offers it as the rule's Next step, one press, never added by itself. */
export const DENY_ACTION_SUGGESTION: Record<DenyReason, string> = {
  zone: 'Connect from the office network and try again.',
  device: 'Update your device and sign in again.',
  risk: 'Try again later, or from a device you use often.',
  time: 'Try again during working hours.',
  group: 'Ask your manager to request access for you.',
  'default-deny': 'Ask your manager to request access for you.',
  rule: 'Contact the help desk if you need access.',
}

const OF_CONDITION: Record<string, DenyReason> = {
  zone: 'zone',
  fingerprint: 'device',
  'device-risk': 'risk',
  time: 'time',
  day: 'time',
  schedule: 'time',
}

/** The reason a rule refuses, from what it asks: its first condition that is not about who, else who, else the rule itself. The last row says no rule let them in. Read from the rule alone, so a list of past sign-ins (sign-in-tests/activity.ts) can say it without a run. */
export function denyReasonOfRule(rule: Partial<Pick<Rule, 'name' | 'when' | 'who'>>): DenyReason {
  if (rule.name === FALLBACK_NAME) return 'default-deny'
  const named = rule.when ? leaves(rule.when).find((c) => OF_CONDITION[c.typeId]) : undefined
  if (named) return OF_CONDITION[named.typeId]
  return hasWho(rule.who) ? 'group' : 'rule'
}

/** The reason a condition of this type names when it fails, or null when it names none of them. */
export const reasonOfCondition = (typeId: string): DenyReason | null => OF_CONDITION[typeId] ?? null

/** A rule a refused sign-in walked past on its way to Nothing else matched, as `nearestMiss` reads it. */
export interface PassedRule {
  /** Its THEN. A rule that denies is never the one the person missed. */
  decision: AccessDecision
  /** Switched off: passed without a question. */
  off: boolean
  /** No who, or a who that holds this person. */
  forThem: boolean
  /** Its failing conditions in its own order (the closest card's), each as the reason it names: null when none. */
  failed: readonly (DenyReason | null)[]
}

/**
 * Why a sign-in that fell to Nothing else matched was refused, said as what it missed (rollout.ts nearestMiss).
 * Of the rules that would have let this person in and are for them, the one they came closest to (fewest failing
 * conditions, the earlier on a tie, as the walk met them) names its first failing condition. When every such rule is
 * for other people, `group`. No rule that lets anyone in, or a miss no reason names, keeps `default-deny`. PURE.
 */
export function nearestMiss(rules: readonly PassedRule[]): DenyReason {
  const open = rules.filter((r) => !r.off && r.decision !== 'deny')
  const mine = open.filter((r) => r.forThem && r.failed.length > 0)
  if (mine.length === 0) return open.length > 0 && open.every((r) => !r.forThem) ? 'group' : 'default-deny'
  const nearest = mine.reduce((best, r) => (r.failed.length < best.failed.length ? r : best))
  return nearest.failed.find((f) => f !== null) ?? 'default-deny'
}
