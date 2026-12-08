import { useMemo } from 'react'
import { enforces, type Policy, type User } from '../data'
import { shows } from '../rollout'
import { useBrand } from '../store'
import { SAMPLE_DAY } from '../screens/monitor-sample'
import { simEnvOf, useSimEnv } from '../screens/sim-env'
import { onOldPolicy, signInActivity, type ActivityRow } from '../screens/sign-in-tests/activity'
import { bucketLabel, tickLabel } from './format'
import type { Range } from './model'
import { previousSeries, signInSeries, totals, type SignInPoint, type Totals } from './seed'
import { fitSeries, targetsFor, weekOf, type EngineWeek } from './week'
import { useLive } from './live'
import { passes, useBoardFilter, type BoardFilter } from './filter'

/* Where the widgets get their data: the prototype's own stores where they model the thing (policies, apps, people,
   groups, the change log, the engine's modelled sign-ins), and the Dashboard's seed where they do not. */

/** The board reads the engine's week (week.ts; owner, 2 Dec 2026: "Board follows the engine"). */
export const ONE_STORY = shows('dashboardOneStory')
/** Live and the board's arrival (rollout.ts dashboardAlive). */
export const ALIVE = shows('dashboardAlive')
/** Press a bar or a row to narrow the board (rollout.ts dashboardFilter, filter.ts). It narrows the engine's week. */
export const FILTER = ONE_STORY && shows('dashboardFilter')

/** One clock for the whole visit, so every widget on a board reads the same moment. */
export const NOW = new Date()

type Brand = ReturnType<typeof useBrand>

/* The engine's week, run once per change to what it reads and shared by every widget on the board. The env is built
   here rather than taken from useSimEnv, whose object is new in each component; the store's own arrays are the key. */
let cached: { key: readonly unknown[]; rows: ActivityRow[]; week: EngineWeek } | null = null
function engineWeek(s: Brand): { rows: ActivityRow[]; week: EngineWeek } {
  const key = [s.zones, s.fingerprints, s.groups, s.users, s.apps, s.methods, s.policies, s.riskScale]
  if (cached && cached.key.every((k, i) => k === key[i])) return cached
  const env = simEnvOf({ zones: s.zones, fingerprints: s.fingerprints, groups: s.groups, users: s.users, apps: s.apps, methods: s.methods, policies: s.policies, riskScale: s.riskScale })
  const rows = [...signInActivity(s.policies, env, SAMPLE_DAY, s.apps)].sort(newestFirst)
  cached = { key, rows, week: weekOf(rows) }
  return cached
}

/* The week narrowed to the board's filter (dashboardFilter), worked out once per filter and shared like the week. */
let narrowed: { base: object; f: BoardFilter; rows: ActivityRow[]; week: EngineWeek } | null = null
function weekFor(s: Brand, f: BoardFilter | null): { rows: ActivityRow[]; week: EngineWeek } {
  const base = engineWeek(s)
  if (!FILTER || !f) return base
  if (narrowed && narrowed.base === base && narrowed.f === f) return narrowed
  const rows = base.rows.filter((r) => passes(r, f))
  narrowed = { base, f, rows, week: weekOf(rows) }
  return narrowed
}

/** The engine's week, weighted (week.ts): what Sign-in activity lists, said as totals. Narrowed by the board's filter. */
export function useWeek(): EngineWeek {
  const store = useBrand()
  const f = useBoardFilter()
  return weekFor(store, f).week
}

/** Sign-ins across the range, their totals, and the totals of the range before. */
export function useSignIns(range: Range): { points: SignInPoint[]; t: Totals; before: Totals } {
  const store = useBrand()
  const f = useBoardFilter()
  const week = ONE_STORY ? weekFor(store, f).week : null
  const live = useLive()
  const read = useWeekSeries(range, week)
  /* Live (dashboardAlive): what arrived since it came on joins the newest point and the totals. */
  return useMemo(() => {
    const a = live.added
    if (!ALIVE || !live.on || a.allowed + a.mfa + a.blocked + a.unclear === 0) return read
    const points = read.points.map((p, i) =>
      i === read.points.length - 1 ? { ...p, allowed: p.allowed + a.allowed, mfa: p.mfa + a.mfa, blocked: p.blocked + a.blocked, unclear: (p.unclear ?? 0) + a.unclear } : p,
    )
    return { points, t: totals(points), before: read.before }
  }, [read, live])
}

function useWeekSeries(range: Range, week: EngineWeek | null): { points: SignInPoint[]; t: Totals; before: Totals } {
  return useMemo(() => {
    const points = signInSeries(range, NOW)
    const prev = previousSeries(range, NOW)
    if (!week) return { points, t: totals(points), before: totals(prev) }
    /* The seed's shape, the engine's amounts; the range before moves the way the seed's own range before does. */
    const seedNow = totals(points)
    const seedPrev = totals(prev)
    const ratio = (k: 'allowed' | 'mfa' | 'blocked') => (seedNow[k] > 0 ? seedPrev[k] / seedNow[k] : 1)
    const fitted = fitSeries(points, targetsFor(week.totals, range))
    const before = fitSeries(prev, targetsFor(week.totals, range, { allowed: ratio('allowed'), mfa: ratio('mfa'), blocked: ratio('blocked') }))
    return { points: fitted, t: totals(fitted), before: totals(before) }
  }, [range, week])
}

/** What a time chart calls each point, and what its axis prints: every day on a week, every few hours on a day. */
export function timeAxis(points: readonly { at: Date }[], range: Range): { labels: string[]; ticks: string[] } {
  return {
    labels: points.map((p) => bucketLabel(p.at, range)),
    ticks: points.map((p) => {
      if (range === '7d' && points.length > 7) return p.at.getHours() === 0 ? tickLabel(p.at, range) : ''
      if (range === '24h') return p.at.getHours() % 3 === 0 ? tickLabel(p.at, range) : ''
      return tickLabel(p.at, range)
    }),
  }
}

/** The tenant's own sign-in policies: not the system default, not one still being named. */
export const signInPolicies = (policies: readonly Policy[]) => policies.filter((p) => p.type === 'App Access' && !p.isSystem && !p.provisional)

/** An app whose only new policy is a moved draft is decided by its old one, so it is no gap (rollout.ts appsWithoutCount). */
const OLD_APART = shows('appsWithoutCount') && shows('oldPoliciesDecide')

export function policyFacts<A extends { id: string }>(policies: readonly Policy[], apps: readonly A[], oldApart = OLD_APART) {
  const mine = signInPolicies(policies)
  const live = mine.filter(enforces)
  const covered = new Set(live.flatMap((p) => p.appIds))
  const pending = new Set(mine.filter((p) => !enforces(p)).flatMap((p) => p.appIds))
  /** Apps with a policy, none of it active yet. */
  const waiting = apps.filter((a) => !covered.has(a.id) && pending.has(a.id))
  /** Apps with no policy of their own at all. */
  const bare = apps.filter((a) => !covered.has(a.id) && !pending.has(a.id))
  /** Of those waiting, the apps their old policy still decides. Empty unless appsWithoutCount. */
  const onOld = oldApart ? waiting.filter((a) => onOldPolicy(a.id, policies)) : []
  return {
    mine,
    live,
    drafts: mine.filter((p) => p.status === 'draft'),
    inactive: mine.filter((p) => p.status === 'inactive'),
    watching: mine.filter((p) => p.status === 'monitor'),
    covered,
    waiting,
    bare,
    onOld,
    /** Apps no policy decides: none at all, or none active with no old policy behind it. */
    gaps: [...bare, ...waiting.filter((a) => !onOld.includes(a))],
  }
}

export function usePolicyFacts() {
  const store = useBrand()
  return useMemo(() => policyFacts(store.policies, store.apps), [store.policies, store.apps])
}

/** The engine's whole week, never narrowed by the board's filter: an order that should not move as the board narrows. */
export const wholeWeekOf = (store: Brand): EngineWeek => engineWeek(store).week

/** The engine's modelled sign-ins, whole (not narrowed by the board's filter), newest first: Sign-in activity's rows. */
export const wholeRowsOf = (store: Brand): readonly ActivityRow[] => engineWeek(store).rows

/** The engine's week as rows, read fresh on each beat of Live (live.ts). Not a hook. */
export const weekRowsOf = (store: Brand): ActivityRow[] => engineWeek(store).rows

/** The engine's modelled sign-ins: who, to what, and what decided it. Newest first. */
export function useActivity(): ActivityRow[] {
  const store = useBrand()
  const env = useSimEnv()
  const f = useBoardFilter()
  const shared = ONE_STORY ? weekFor(store, f).rows : null
  return useMemo(() => shared ?? activityOf(store.policies, env, store.apps), [shared, store.policies, env, store.apps])
}

const activityOf = (policies: readonly Policy[], env: ReturnType<typeof useSimEnv>, apps: Brand['apps']): ActivityRow[] =>
  [...signInActivity(policies, env, SAMPLE_DAY, apps)].sort(newestFirst)

/**
 * Recent sign-ins as the dashboard shows them (dashboardPolish): a varied handful from the newest-first week.
 *
 * `rows` is newest first. In the seed every application shares the same twelve time slots, so the newest slot
 * alone is 13 rows, mostly Sanjay Bhatt and Arun Patel, all Allowed. Return the rows in the order the table should
 * show them; the table shows only as many from the top as fit (4 to 8), so the first few matter most. Pure.
 */
export function recentMix(rows: readonly ActivityRow[]): ActivityRow[] {
  /* Each person's newest sign-in, newest people first: nobody repeats until everyone has had a row. */
  const seen = new Set<string>()
  const spread = rows.filter((r) => !seen.has(r.who) && !!seen.add(r.who))
  const head = spread.slice(0, MIX_HEAD)
  /* A refusal in the top rows when the week has one: it takes its own person's place, or the last place. */
  const blocked = rows.find((r) => r.result === 'blocked')
  if (blocked && !head.some((r) => r.result === 'blocked')) {
    const own = head.findIndex((r) => r.who === blocked.who)
    head.splice(own >= 0 ? own : head.length - 1, 1, blocked)
  }
  head.sort(newestFirst)
  /* Then the other people, from where the top rows end, so When keeps reading down in time; then everything else. */
  const last = head.at(-1)
  const people = new Set(head.map((r) => r.who))
  const next = last ? rows.filter((r) => newestFirst(last, r) <= 0 && !head.includes(r) && !people.has(r.who) && !!people.add(r.who)) : []
  const used = new Set([...head, ...next].map((r) => r.id))
  return [...head, ...next, ...rows.filter((r) => !used.has(r.id))]
}

/** How many rows `recentMix` arranges: the fewest a Recent sign-ins tile shows at its smallest. */
const MIX_HEAD = 4

const newestFirst = (a: ActivityRow, b: ActivityRow) => b.date.localeCompare(a.date) || b.when.localeCompare(a.when)

/** The person at a position in the directory, wrapping round: sample data names nobody itself. */
export const personAt = (users: readonly User[], n: number): User | undefined => (users.length ? users[n % users.length] : undefined)

/** The item at a position in a list, wrapping round. */
export const pickAt = <T>(list: readonly T[], n: number): T | undefined => (list.length ? list[n % list.length] : undefined)
