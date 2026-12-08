import { enforces, type AccessDecision, type App, type Group, type Policy, type Rule, type User } from '../data'
import { isPostSignIn } from '../post-sign-in'
import { whoPasses } from '../rule-who'
import { shows } from '../rollout'
import { ownerOf } from './app-policies'

/* -----------------------------------------------------------------------------
   What one Access cell is about (rollout `accessCells`, owner 7 Dec 2026: "here we want more info, like regarding the
   who, policy name, rules, zones added, all those things… also when I try to add a policy on an empty cell, we can add
   it with the app and groups added by default, and let the user know why this happened").

   The matrix draws one word per pair. Pressing the cell asks the follow-up: which policy, which of its rules can reach
   this group, for whom and under what conditions, and what happens otherwise. An empty cell is not always a place to
   start a policy: an application has at most one sign-in policy (one-app-one-policy, 14 Oct 2026), so a gap on an
   application that already has one is a missing RULE in that policy, or a policy that is not live. The story says
   which, and the cell offers the one move that fits.
   -------------------------------------------------------------------------- */

/** The cells' peek, the empty cell's prefilled New policy and the matrix's Applications filter. Design only. */
export const ACCESS_CELLS: boolean = shows('accessCells')

export type CellKind =
  /** A live policy has a rule that reaches this group on this application. */
  | 'covered'
  /** Only the always-on default reaches the pair. */
  | 'default'
  /** Nothing reaches it, and the application already has its one policy. */
  | 'owned-gap'
  /** Nothing reaches it, and the application has no policy: a new one can start here. */
  | 'open-gap'

/** Why an application's own policy leaves this group uncovered. */
export type GapWhy = 'draft' | 'inactive' | 'not-live' | 'audience' | 'no-rule'

export interface CellStory {
  app: App
  group: Group
  kind: CellKind
  /** The policy that decides (covered, default), or the application's own (owned-gap). */
  policy: Policy | null
  /** The application's own policy, whichever kind: says whether a new policy may start here. */
  owner: Policy | null
  /** The rules that can apply to this group, in the policy's order, with their place in it. */
  rules: { rule: Rule; n: number }[]
  /** The strictest outcome among them: what the cell draws. */
  decision: AccessDecision | null
  why: GapWhy | null
}

/** Can this rule apply to anyone in the group? Its Who decides: the group itself, everyone, or a member it names. */
export function reachesGroup(r: Rule, group: Group, directory: readonly User[]): boolean {
  if (whoPasses(r.who, { id: '', groupId: group.id })) return true
  return (r.who?.userIds ?? []).some((id) => {
    const u = directory.find((x) => x.id === id)
    return !!u && u.groupId === group.id && whoPasses(r.who, u)
  })
}

const STRICT: Record<AccessDecision, number> = { '1fa': 0, '2fa': 1, deny: 2 }

/** The enabled rules of a policy that reach the group, numbered by their place among the policy's rules. */
export function rulesFor(p: Policy, group: Group, directory: readonly User[]): { rule: Rule; n: number }[] {
  return p.rules.map((rule, i) => ({ rule, n: i + 1 })).filter(({ rule }) => rule.enabled && reachesGroup(rule, group, directory))
}

/**
 * The story behind one pair.
 * @param decider the policy the matrix resolved for the pair (Coverage `resolve`), or null for a gap.
 */
export function cellStory(
  app: App,
  group: Group,
  decider: Policy | null,
  policies: readonly Policy[],
  directory: readonly User[],
): CellStory {
  const owner = ownerOf(app.id, policies) ?? null
  if (decider) {
    const rules = rulesFor(decider, group, directory)
    const decision = rules.length
      ? rules.reduce((a, b) => (STRICT[b.rule.decision] > STRICT[a.rule.decision] ? b : a)).rule.decision
      : null
    return { app, group, kind: decider.isSystem ? 'default' : 'covered', policy: decider, owner, rules, decision, why: null }
  }
  if (!owner) return { app, group, kind: 'open-gap', policy: null, owner: null, rules: [], decision: null, why: null }
  return { app, group, kind: 'owned-gap', policy: owner, owner, rules: [], decision: null, why: gapWhy(owner, group) }
}

function gapWhy(p: Policy, group: Group): GapWhy {
  if (!enforces(p) || isPostSignIn(p)) return p.status === 'draft' ? 'draft' : p.status === 'inactive' ? 'inactive' : 'not-live'
  if (!p.audience.everyone && !p.audience.groupIds.includes(group.id)) return 'audience'
  return 'no-rule'
}

/** The gap's reason, in a few plain words: the line under the policy name. */
export function gapWords(why: GapWhy, group: string): string {
  if (why === 'draft') return 'A draft, so it decides nothing yet.'
  if (why === 'inactive') return 'Inactive, so it decides nothing.'
  if (why === 'not-live') return 'Not live, so it decides nothing.'
  if (why === 'audience') return `It doesn't cover ${group}.`
  return `No rule reaches ${group}.`
}

/** The name a policy started from an Access cell is offered: "HRMS for Finance", within the 50-character field. */
export function cellPolicyName(app: string, group: string, taken: readonly string[]): string {
  const base = `${app} for ${group}`.slice(0, 50).trim()
  const lower = new Set(taken.map((t) => t.trim().toLowerCase()))
  if (!lower.has(base.toLowerCase())) return base
  for (let n = 2; ; n += 1) {
    const next = `${base.slice(0, 47 - String(n).length)} ${n}`
    if (!lower.has(next.toLowerCase())) return next
  }
}
