import type { ActivityRow } from '../screens/sign-in-tests/activity'
import { lookUpAddress } from '../screens/geo-fixture'
import type { DenyReason } from '../screens/testing/deny-reason'
import type { Range } from './model'
import { spanHours, split, type SignInPoint, type Totals } from './seed'

/* -----------------------------------------------------------------------------
   The engine's week, as the Dashboard reads it (rollout.ts dashboardOneStory;
   owner, 2 Dec 2026: "Board follows the engine").

   Sign-in activity lists a modelled week: each application's sample sign-ins,
   run against the tenant's policies as they stand, each standing for between
   40 and 160 of the week's (`weight`). The board says the same week. Every
   total, reason, app, place and person here is the weighted sum of those rows,
   so a number on the board is the number one click away.

   What the engine does not model (when in the day people sign in, which second
   method they use, deliveries) keeps the Dashboard's seed for its SHAPE, and
   is scaled so it adds up to the engine's totals. PURE.
   -------------------------------------------------------------------------- */

export interface Ranked<K extends string = string> {
  key: K
  label: string
  /** Weighted sign-ins. */
  count: number
  /** Of them, refused. */
  blocked: number
}

export interface EngineWeek {
  /** Weighted sign-ins by how they ended: allowed on one factor, asked for MFA, blocked, and can't tell. */
  totals: Totals & { unclear: number }
  /** Why the refused ones were refused, most first. */
  reasons: { reason: DenyReason; count: number }[]
  /** Sign-ins by app, most first. */
  apps: Ranked[]
  /** Sign-ins by country, most first; an anonymiser is its own row. */
  places: Ranked[]
  /** People by refused sign-ins, most first, with the reason that refused them most. */
  people: (Ranked & { reason: DenyReason })[]
  /** The modelled rows behind it all. */
  rows: number
}

export const ANONYMOUS = 'Anonymous network'

/** The country a sample sign-in came from, as the address lookup names it. */
export function countryOf(r: Pick<ActivityRow, 'facts'>): string {
  const stated = r.facts.location
  if (stated) return stated.country ?? ANONYMOUS
  const address = r.facts.network?.address
  const found = address ? lookUpAddress(address) : undefined
  if (!found) return 'Other places'
  return found.location?.country ?? ANONYMOUS
}

function bump<K extends string>(m: Map<K, Ranked<K>>, key: K, label: string, weight: number, blocked: boolean) {
  const r = m.get(key) ?? { key, label, count: 0, blocked: 0 }
  r.count += weight
  if (blocked) r.blocked += weight
  m.set(key, r)
}

const most = <T extends { count: number }>(a: T, b: T) => b.count - a.count

/** The week the rows stand for. */
export function weekOf(rows: readonly ActivityRow[]): EngineWeek {
  let allowed = 0
  let mfa = 0
  let blocked = 0
  let unclear = 0
  const reasons = new Map<DenyReason, number>()
  const apps = new Map<string, Ranked>()
  const places = new Map<string, Ranked>()
  const people = new Map<string, Ranked & { why: Map<DenyReason, number> }>()
  for (const r of rows) {
    const w = r.weight
    const refused = r.result === 'blocked'
    if (refused) blocked += w
    else if (r.result === 'unclear') unclear += w
    else if (r.decision === '2fa') mfa += w
    else allowed += w
    if (refused && r.reason) reasons.set(r.reason, (reasons.get(r.reason) ?? 0) + w)
    bump(apps, r.appId, r.app, w, refused)
    const country = countryOf(r)
    bump(places, country, country, w, refused)
    if (refused) {
      const p = people.get(r.who) ?? { key: r.who, label: r.who, count: 0, blocked: 0, why: new Map<DenyReason, number>() }
      p.count += w
      p.blocked += w
      if (r.reason) p.why.set(r.reason, (p.why.get(r.reason) ?? 0) + w)
      people.set(r.who, p)
    }
  }
  return {
    totals: { allowed, mfa, blocked, unclear, all: allowed + mfa + blocked + unclear },
    reasons: [...reasons.entries()].map(([reason, count]) => ({ reason, count })).sort(most),
    apps: [...apps.values()].sort(most),
    places: [...places.values()].sort(most),
    people: [...people.values()]
      .sort(most)
      .map(({ why, ...p }) => ({ ...p, reason: [...why.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'default-deny' })),
    rows: rows.length,
  }
}

/** The share of a week a range covers: 1 for seven days, a seventh for a day. */
export const rangeShare = (range: Range): number => spanHours(range) / 168

/** A weekly figure said for a range: the same number on seven days, scaled on the others. */
export const forRange = (n: number, range: Range): number => Math.round(n * rangeShare(range))

/** A weekly breakdown said for a range, split so its parts add up to the range's own total. */
export function splitFor<T extends { count: number }>(items: readonly T[], total: number): (T & { count: number })[] {
  const counts = split(total, items.map((i) => i.count))
  return items.map((i, n) => ({ ...i, count: counts[n] }))
}

const KEYS = ['allowed', 'mfa', 'blocked'] as const

/**
 * The seed's points, with each outcome rescaled so the range adds up to `target`: the shape is the seed's (busy
 * mornings, quiet weekends), the amounts are the engine's. Largest remainder, so the sums are exact.
 */
export function fitSeries(points: readonly SignInPoint[], target: Totals & { unclear: number }): SignInPoint[] {
  const out = points.map((p) => ({ ...p, allowed: 0, mfa: 0, blocked: 0, unclear: 0 }))
  for (const k of KEYS) {
    const shape = points.map((p) => p[k])
    const fallback = points.map((p) => p.allowed + p.mfa + p.blocked)
    const parts = split(target[k], shape.some((v) => v > 0) ? shape : fallback)
    parts.forEach((v, i) => (out[i][k] = v))
  }
  const unclear = split(
    target.unclear,
    points.map((p) => p.allowed + p.mfa + p.blocked),
  )
  unclear.forEach((v, i) => (out[i].unclear = v))
  return out
}

/** A week's totals scaled to a range, then moved by how the seed's own range compares with the one before it. */
export function targetsFor(week: EngineWeek['totals'], range: Range, ratio: Partial<Record<(typeof KEYS)[number], number>> = {}): Totals & { unclear: number } {
  const t = {
    allowed: Math.round(forRange(week.allowed, range) * (ratio.allowed ?? 1)),
    mfa: Math.round(forRange(week.mfa, range) * (ratio.mfa ?? 1)),
    blocked: Math.round(forRange(week.blocked, range) * (ratio.blocked ?? 1)),
    unclear: Math.round(forRange(week.unclear, range) * (ratio.allowed ?? 1)),
  }
  return { ...t, all: t.allowed + t.mfa + t.blocked + t.unclear }
}
