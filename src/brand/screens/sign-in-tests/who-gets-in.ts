import { fallbackRule, memberGroupIds, type AccessDecision, type Policy, type User } from '../../data'
import { isNoPolicy } from '../../no-global-default'
import type { SignInFacts } from '../sign-in-facts'
import type { SimEnv } from '../simulate'
import { resolveSignIn, type PolicyRef } from '../tenant-resolver'

/* -----------------------------------------------------------------------------
   Who gets in — the auditor's question, asked of the real evaluator.

   For an application, every person in the tenant is resolved the way a
   sign-in would be (`resolveSignIn`, no stated facts), and the answer is
   grouped by the RULE that catches them. That inversion — rules down the
   page, people under each — is what the policy list cannot say: which rule
   does the work, which rule no one can reach, and who falls past the policy
   to the Global Default.

   Nothing here estimates. A person whose sign-in the engine settles whatever
   the unstated facts is `sure`; one whose outcome depends on where and how
   they sign in appears on every rule they could land on, marked not sure
   (the trace's own `possible`, deduped by rule and decision). Exact about
   the model, silent about the world, like the impact sweep beside it.

   With `facts` (Check access's Everyone view, spec 5 Dec, 4.4) every person
   signs in with the ran sign-in's facts, the person swapped: the same place,
   device, time and score for all, so most answers are sure. Without them the
   report is what it always was.
   -------------------------------------------------------------------------- */

export interface WhoPerson {
  id: string
  name: string
  /** The person's group names, first group first (memberGroupIds order). */
  groups: string[]
  /** What this rule gives them; null with `sure` false = depends on where and how they sign in. */
  decision: AccessDecision | null
  /** True when the engine settles it whatever the unstated facts. */
  sure: boolean
}

export interface WhoRule {
  /** The rule's id; 'fallback' is the last row. */
  ruleId: string
  name: string
  /** The rule's number in the chain (a rule switched off keeps its number); null for the last row. */
  n: number | null
  /** A rule switched off is kept, so the page can say "Off" rather than "no one reaches it". */
  enabled: boolean
  people: WhoPerson[]
}

export interface WhoReport {
  appId: string
  /** The policy whose rules are listed; null when nothing but the Global Default governs this app. */
  policy: PolicyRef | null
  /** The policy's rules in chain order. */
  rules: WhoRule[]
  /** The last row ("Nothing else matched"). */
  lastRow: WhoRule | null
  /** People this policy does not govern here, each with what decides for them instead. */
  outside: { person: WhoPerson; by: PolicyRef }[]
  /** People no policy covers here, blocked by the stand-in (no-global-default.ts, Design's model). */
  uncovered: WhoPerson[]
  /** People nothing decides for (no policy and no Global Default). */
  nothingDecides: WhoPerson[]
  /** Rule ids no modelled person can reach, the last row aside and switched-off rules aside. */
  dead: string[]
  /** How many people were checked. */
  people: number
}

const personOf = (u: User, env: SimEnv, decision: AccessDecision | null, sure: boolean): WhoPerson => ({
  id: u.id,
  name: u.name,
  groups: memberGroupIds(u).map((g) => env.groupName(g)),
  decision,
  sure,
})

/** Every person in the tenant, resolved on this application and grouped by the rule that catches them; with `facts`,
 *  each signs in with those facts (the ran sign-in, the person swapped). */
export function whoGetsIn(
  policies: readonly Policy[],
  appId: string,
  users: readonly User[],
  env: SimEnv,
  facts?: Omit<SignInFacts, 'appId' | 'personId'>,
): WhoReport {
  /* One resolution per person, kept: the grouping below reads each twice. The application and the person are always
     this report's own, whatever the facts carry. */
  const resolved = users.map((u) => ({ u, r: resolveSignIn(policies, { ...facts, appId, personId: u.id }, env) }))

  /* THE policy of this app: the non-global decider seen most. One app holds at
     most one sign-in policy, so this is normally the only one seen; a stray
     second decider's people are listed as outside, under its own name. On an
     app no custom policy governs, the Global Default is the one deciding, so
     its own rules are the chain people are grouped under. */
  const counts = new Map<string, { ref: PolicyRef; n: number }>()
  for (const { r } of resolved) {
    const by = r.decidedBy
    if (by && !by.isGlobalDefault && !isNoPolicy(by.policyId)) {
      const have = counts.get(by.policyId)
      if (have) have.n += 1
      else counts.set(by.policyId, { ref: by, n: 1 })
    }
  }
  const top =
    [...counts.values()].sort((a, b) => b.n - a.n)[0]?.ref ??
    resolved.map(({ r }) => r.decidedBy).find((by): by is PolicyRef => !!by && by.isGlobalDefault) ??
    null
  const policy = top ? (policies.find((p) => p.id === top.policyId) ?? null) : null

  const rules: WhoRule[] = (policy?.rules ?? []).map((rl, i) => ({ ruleId: rl.id, name: rl.name, n: i + 1, enabled: rl.enabled, people: [] }))
  const lastRow: WhoRule | null = policy ? { ruleId: 'fallback', name: (policy.fallback ?? fallbackRule()).name, n: null, enabled: true, people: [] } : null

  const outside: WhoReport['outside'] = []
  const uncovered: WhoPerson[] = []
  const nothingDecides: WhoPerson[] = []

  for (const { u, r } of resolved) {
    if (!r.decidedBy || !r.trace) {
      nothingDecides.push(personOf(u, env, null, false))
      continue
    }
    if (isNoPolicy(r.decidedBy.policyId)) {
      /* No policy covers them here: the stand-in blocks the sign-in (Design has no Global Default). */
      uncovered.push(personOf(u, env, r.status === 'decided' ? r.decision : null, r.status === 'decided'))
      continue
    }
    if (!top || r.decidedBy.policyId !== top.policyId) {
      /* Settled elsewhere: one row, the decision when it is sure, under whoever decides. */
      outside.push({ person: personOf(u, env, r.status === 'decided' ? r.decision : null, r.status === 'decided'), by: r.decidedBy })
      continue
    }
    if (r.trace.settled) {
      const row = r.trace.hitIndex === null ? lastRow : rules[r.trace.hitIndex]
      row?.people.push(personOf(u, env, r.trace.decision, true))
      continue
    }
    /* Depends on where and how: the person stands on every rule they could land on. */
    for (const p of r.trace.possible) {
      const row = p.ruleIndex === null ? lastRow : rules[p.ruleIndex]
      row?.people.push(personOf(u, env, p.decision, false))
    }
  }

  const dead = rules.filter((rl) => rl.enabled && rl.people.length === 0).map((rl) => rl.ruleId)
  return { appId, policy: top, rules, lastRow, outside, uncovered, nothingDecides, dead, people: users.length }
}

/* --- Everyone, by what they get -------------------------------------------------------------

   The same report read the other way round, for Check access's Everyone view (spec 5 Dec, 4.4): not the rule that
   catches each person but what each person gets, stacked one group under another so Allow and Deny never sit side by
   side. Each person is in one group: the decision when the engine settles it, Can't tell when it depends on a fact
   not stated (wherever they could land), and Not covered when no policy covers them here. A person another policy
   decides for is grouped by what that policy gives them: the question is what they get on this application. */

/** A group of the Everyone view: a decision, Can't tell, or Not covered. */
export type WhoGroupKey = AccessDecision | 'cant-tell' | 'not-covered'

export interface WhoGroup {
  key: WhoGroupKey
  /** In the report's order: rule by rule, then whoever another policy decides for, then the uncovered. */
  people: WhoPerson[]
}

/** The order the groups stack in. */
export const WHO_GROUP_ORDER: readonly WhoGroupKey[] = ['1fa', '2fa', 'deny', 'cant-tell', 'not-covered']

/** Everyone in the report by what they get, each person once, in WHO_GROUP_ORDER. Empty groups are left out. */
export function whoGroupsOf(report: WhoReport): WhoGroup[] {
  const groupOf = new Map<string, WhoGroupKey>()
  const people = new Map<WhoGroupKey, WhoPerson[]>()
  const put = (p: WhoPerson, key: WhoGroupKey) => {
    const had = groupOf.get(p.id)
    if (had === key || had === 'cant-tell') return
    if (had !== undefined) {
      /* Seen with another answer already: two places to land is a person whose answer depends. */
      people.set(had, (people.get(had) ?? []).filter((x) => x.id !== p.id))
      key = 'cant-tell'
    }
    groupOf.set(p.id, key)
    /* Under Can't tell no one decision is theirs, as the resolver says of a sign-in that depends (decision null). */
    people.set(key, [...(people.get(key) ?? []), key === 'cant-tell' ? { ...p, decision: null, sure: false } : p])
  }
  const byAnswer = (p: WhoPerson) => put(p, p.sure && p.decision ? p.decision : 'cant-tell')
  for (const r of [...report.rules, ...(report.lastRow ? [report.lastRow] : [])]) r.people.forEach(byAnswer)
  for (const o of report.outside) byAnswer(o.person)
  for (const p of [...report.uncovered, ...report.nothingDecides]) put(p, 'not-covered')
  return WHO_GROUP_ORDER.map((key) => ({ key, people: people.get(key) ?? [] })).filter((g) => g.people.length > 0)
}
