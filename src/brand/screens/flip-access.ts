import { conditionType, fallbackRule, memberGroupIds, type AccessDecision, type Group, type Policy, type User, type Zone } from '../data'
import { DECISION_WORDS, strictestFirst } from '../decision-words'
import { isNoPolicy } from '../no-global-default'
import { TENANT_TZ, type FactKey, type SignInFacts } from './sign-in-facts'
import type { PolicyTrace, SimEnv } from './simulate'
import { resolveSignIn, type PolicyRef } from './tenant-resolver'
import type { DevicePresetId } from './testing/device-presets'
import { factsOf, originPatch, todayIn, type OriginPresetId, type SignInForm } from './testing/sign-in-form'

/* -----------------------------------------------------------------------------
   Flip access (owner, 7 Dec 2026, "Yes, build it"; plan
   docs/superpowers/plans/2026-12-07-flip-access.md): the All policies page's
   standing access overview. For one application, who gets in and how, by
   group first and by person on demand.

   Pure. One resolution per person through the same evaluator a sign-in uses
   (`resolveSignIn`, the call `whoGetsIn` wraps), kept whole so a person whose
   answer depends keeps the reason: the trace's unknown conditions, read as
   network, device or time. `whoGetsIn` + `whoGroupsOf` are this file's test
   oracle: every person's outcome here is the one they get there.

   No stand-in person is made for a group. A group's answer is the answer most
   of its modelled members share; the rest are marked as differing. A person in
   two groups counts in both.
   -------------------------------------------------------------------------- */

/** What a person or a group gets on the application. */
export type AccessOutcome = '2fa' | '1fa' | 'deny' | 'depends' | 'not-covered'

/** The order the outcome rows stack in. */
export const ACCESS_ORDER: readonly AccessOutcome[] = ['2fa', '1fa', 'deny', 'depends', 'not-covered']

/** What a Depends answer turns on: one of the three sign-in conditions, or a condition's own name, lower case. */
export type DependsOn = 'network' | 'device' | 'time' | (string & {})

const FACET_ORDER: readonly string[] = ['network', 'device', 'time']

/** The deciding rule: its id ('fallback' for the last row), name and number (null for the last row). */
export interface AccessRule {
  id: string
  name: string
  n: number | null
}

export interface PersonAccess {
  id: string
  name: string
  groupIds: string[]
  outcome: AccessOutcome
  /** The deciding policy; null when no policy covers the person here. */
  policy: PolicyRef | null
  /** The deciding rule when the answer is definite; null for Depends and Not covered. */
  rule: AccessRule | null
  /** The decisions the person could get, strictest first: one when definite. */
  possible: AccessDecision[]
  /** What a Depends answer turns on; [] when definite. */
  dependsOn: DependsOn[]
}

export interface GroupAccess {
  groupId: string
  name: string
  /** The group's modelled members, in directory order. */
  members: PersonAccess[]
  /** Members whose answer is not the group's. */
  differs: PersonAccess[]
}

export interface AccessRow {
  /** The signature every person and group on this row shares. */
  key: string
  outcome: AccessOutcome
  policy: PolicyRef | null
  rule: AccessRule | null
  possible: AccessDecision[]
  dependsOn: DependsOn[]
  /** Groups whose answer is this row's. */
  groups: GroupAccess[]
  /** People whose own answer is this row's. */
  people: PersonAccess[]
}

export interface AppAccess {
  rows: AccessRow[]
  /** Groups with no modelled member: nothing to say about them. */
  empty: Group[]
}

// --- Conditions -------------------------------------------------------------------

export type TimePresetId = 'weekday-day' | 'weekday-night' | 'weekend'

/** Sign-in times as one pick: the next such day from today, in the tenant's time zone. */
export const TIME_PRESETS = [
  { id: 'weekday-day', label: 'Weekday, 10:00', days: [1, 2, 3, 4, 5], time: '10:00' },
  { id: 'weekday-night', label: 'Weekday, 23:00', days: [1, 2, 3, 4, 5], time: '23:00' },
  { id: 'weekend', label: 'Saturday, 11:00', days: [6], time: '11:00' },
] as const satisfies readonly { id: TimePresetId; label: string; days: readonly number[]; time: string }[]

export interface AccessConditions {
  origin: OriginPresetId | null
  device: DevicePresetId | null
  time: TimePresetId | null
}

export const NO_CONDITIONS: AccessConditions = { origin: null, device: null, time: null }

/** Whether any condition is set. */
export function conditionsSet(c: AccessConditions): boolean {
  return c.origin !== null || c.device !== null || c.time !== null
}

/** The first date on or after `today` (YYYY-MM-DD) that falls on one of `days` (0 = Sunday). */
export function nextDay(today: string, days: readonly number[]): string {
  const d = new Date(`${today}T00:00:00Z`)
  for (let i = 0; i < 7; i += 1) {
    if (days.includes(d.getUTCDay())) break
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return d.toISOString().slice(0, 10)
}

/** The facts everyone signs in with, built through the sign-in form's own reading; undefined when nothing is set. */
export function factsOfConditions(
  c: AccessConditions,
  zones: readonly Zone[],
  today: string = todayIn(TENANT_TZ),
): Omit<SignInFacts, 'appId' | 'personId'> | undefined {
  if (!conditionsSet(c)) return undefined
  let form: SignInForm = {
    personId: null,
    appId: null,
    origin: null,
    address: '',
    addressSource: 'stated',
    place: { kind: 'from-address' },
    date: '',
    time: '',
    timeZone: TENANT_TZ,
    device: { kind: 'none' },
    risk: '',
    assumeOn: null,
  }
  if (c.origin) form = { ...form, ...originPatch(c.origin) }
  if (c.device) form = { ...form, device: { kind: 'preset', id: c.device } }
  if (c.time) {
    const t = TIME_PRESETS.find((x) => x.id === c.time)!
    form = { ...form, date: nextDay(today, t.days), time: t.time }
  }
  /* No person and no application on the form, so the facts carry neither: each sign-in states its own. */
  return factsOf(form, zones).facts
}

// --- People -----------------------------------------------------------------------

const TYPE_FACET: Record<string, DependsOn> = {
  zone: 'network',
  fingerprint: 'device',
  'device-risk': 'device',
  schedule: 'time',
  time: 'time',
  day: 'time',
}

function keyFacet(k: FactKey): DependsOn | null {
  if (k === 'address' || k === 'asn' || k.startsWith('location')) return 'network'
  if (k.startsWith('device.') || k === 'risk') return 'device'
  if (k === 'date' || k === 'time') return 'time'
  return null
}

/** What an undecided trace turns on, each once: network, device and time first, any other condition by its name. */
export function dependsOnOf(trace: Pick<PolicyTrace, 'unknowns'>): DependsOn[] {
  const seen = new Set<DependsOn>()
  for (const u of trace.unknowns) {
    const typed = TYPE_FACET[u.typeId]
    if (typed) {
      seen.add(typed)
      continue
    }
    const keyed = u.missing.map(keyFacet).filter((f): f is DependsOn => f !== null)
    if (keyed.length > 0) keyed.forEach((f) => seen.add(f))
    else seen.add(conditionType(u.typeId).label.toLowerCase())
  }
  const rank = (f: string) => (FACET_ORDER.includes(f) ? FACET_ORDER.indexOf(f) : FACET_ORDER.length)
  return [...seen].sort((a, b) => rank(a) - rank(b))
}

/** Every person, resolved on this application; with `facts`, each signs in with them. */
export function personAccess(
  policies: readonly Policy[],
  appId: string,
  users: readonly User[],
  env: SimEnv,
  facts?: Omit<SignInFacts, 'appId' | 'personId'>,
): PersonAccess[] {
  return users.map((u) => {
    const r = resolveSignIn(policies, { ...facts, appId, personId: u.id }, env)
    const base = { id: u.id, name: u.name, groupIds: memberGroupIds(u) }
    if (!r.decidedBy || !r.trace || isNoPolicy(r.decidedBy.policyId)) {
      return { ...base, outcome: 'not-covered', policy: null, rule: null, possible: [], dependsOn: [] }
    }
    if (r.status === 'decided' && r.decision) {
      const p = policies.find((x) => x.id === r.decidedBy!.policyId)
      const i = r.trace.hitIndex
      const hit = i === null ? null : p?.rules[i]
      const rule: AccessRule = hit
        ? { id: hit.id, name: hit.name, n: (i ?? 0) + 1 }
        : { id: 'fallback', name: (p?.fallback ?? fallbackRule()).name, n: null }
      return { ...base, outcome: r.decision, policy: r.decidedBy, rule, possible: [r.decision], dependsOn: [] }
    }
    return {
      ...base,
      outcome: 'depends',
      policy: r.decidedBy,
      rule: null,
      possible: strictestFirst(r.possible.map((o) => o.decision)),
      dependsOn: dependsOnOf(r.trace),
    }
  })
}

/** What two people must share to stand on one row. */
export function signature(p: Pick<PersonAccess, 'outcome' | 'policy' | 'rule' | 'possible' | 'dependsOn'>): string {
  if (p.outcome === 'not-covered') return 'not-covered'
  const policy = p.policy?.policyId ?? ''
  if (p.outcome === 'depends') return `depends|${policy}|${p.dependsOn.join('+')}|${p.possible.join('+')}`
  return `${p.outcome}|${policy}|${p.rule?.id ?? ''}`
}

const rowRank = (r: Pick<AccessRow, 'outcome' | 'rule' | 'policy'>) => [ACCESS_ORDER.indexOf(r.outcome), r.rule?.n ?? Number.MAX_SAFE_INTEGER] as const

function byRow(a: AccessRow, b: AccessRow): number {
  const [ao, an] = rowRank(a)
  const [bo, bn] = rowRank(b)
  return ao - bo || an - bn || (a.policy?.policyName ?? '').localeCompare(b.policy?.policyName ?? '') || a.key.localeCompare(b.key)
}

/** The application's access, one row per answer: the people who get it, and the groups most of whose members do. */
export function accessByApp(
  policies: readonly Policy[],
  appId: string,
  users: readonly User[],
  groups: readonly Group[],
  env: SimEnv,
  facts?: Omit<SignInFacts, 'appId' | 'personId'>,
): AppAccess {
  const people = personAccess(policies, appId, users, env, facts)
  const rowsByKey = new Map<string, AccessRow>()
  for (const p of people) {
    const key = signature(p)
    let row = rowsByKey.get(key)
    if (!row) {
      row = { key, outcome: p.outcome, policy: p.policy, rule: p.rule, possible: p.possible, dependsOn: p.dependsOn, groups: [], people: [] }
      rowsByKey.set(key, row)
    }
    row.people.push(p)
  }
  const rows = [...rowsByKey.values()].sort(byRow)
  const order = new Map(rows.map((r, i) => [r.key, i]))

  const empty: Group[] = []
  for (const g of groups) {
    const members = people.filter((p) => p.groupIds.includes(g.id))
    if (members.length === 0) {
      empty.push(g)
      continue
    }
    const tally = new Map<string, number>()
    for (const m of members) tally.set(signature(m), (tally.get(signature(m)) ?? 0) + 1)
    /* Most members; on a tie, the row that stacks first. */
    const answer = [...tally.entries()].sort((a, b) => b[1] - a[1] || (order.get(a[0]) ?? 0) - (order.get(b[0]) ?? 0))[0][0]
    rowsByKey.get(answer)!.groups.push({ groupId: g.id, name: g.name, members, differs: members.filter((m) => signature(m) !== answer) })
  }
  return { rows, empty }
}

// --- Words ------------------------------------------------------------------------

const FACET_WORDS: Record<string, string> = {
  network: conditionType('zone').label.toLowerCase(),
  device: 'device',
  time: conditionType('schedule').label.toLowerCase(),
}

/** "network zone", "network zone and device", "network zone, device and sign-in time". */
function andList(words: readonly string[]): string {
  if (words.length <= 1) return words.join('')
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

/** "Depends on network zone and device · Allow with 2FA or Deny". */
export function dependsWords(row: Pick<AccessRow, 'dependsOn' | 'possible'>): string {
  const on = row.dependsOn.map((f) => FACET_WORDS[f] ?? f)
  const head = on.length > 0 ? `Depends on ${andList(on)}` : 'Depends'
  const could = row.possible.map((d) => DECISION_WORDS[d]).join(' or ')
  return could ? `${head} · ${could}` : head
}

/** "Rule 1 · Corporate device"; the last row by its own name. */
export function ruleWords(rule: AccessRule): string {
  return rule.n === null ? rule.name : `Rule ${rule.n} · ${rule.name}`
}

/** A person's own answer, in a word or two, for a person who differs from their group. */
export function outcomeWords(p: Pick<PersonAccess, 'outcome' | 'possible' | 'dependsOn'>): string {
  if (p.outcome === 'not-covered') return 'Not covered'
  if (p.outcome === 'depends') return dependsWords(p)
  return DECISION_WORDS[p.outcome]
}
