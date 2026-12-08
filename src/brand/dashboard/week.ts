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
  /** The risk signals the sign-ins raised, most first; one sign-in can raise several (rollout.ts dashboardSignals). */
  signals: Ranked<SignalId>[]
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
  if (!found) return OTHER_PLACES
  return found.location?.country ?? ANONYMOUS
}

/** Where an address the lookup does not know is counted. */
export const OTHER_PLACES = 'Other places'

/* ---- risk signals (rollout.ts dashboardSignals) ----------------------------------------
   What a modelled sign-in's own facts say about it, in the console's words: the store's "Unfamiliar country" rule
   asks "Country is not India" (data.ts), and "Anonymous network" is the condition's label. Impossible travel is not
   here: it takes two sign-ins, and each row is one. */

/** The tenant's own country: its clock is India's (sign-in-facts.ts TENANT_TZ). */
export const HOME_COUNTRY = 'India'

export type SignalId = 'unfamiliar-country' | 'new-device' | 'anonymous' | 'unusual-hours'

export const SIGNAL_WORD: Record<SignalId, string> = {
  'unfamiliar-country': 'Unfamiliar country',
  'new-device': 'New device',
  anonymous: ANONYMOUS,
  'unusual-hours': 'Unusual hours',
}

/** The signal a country raises: an anonymiser, or a country that is not the tenant's. A place the lookup does not know raises none. */
const placeSignal = (country: string): SignalId | null =>
  country === ANONYMOUS ? 'anonymous' : country !== HOME_COUNTRY && country !== OTHER_PLACES ? 'unfamiliar-country' : null

/** The night on the tenant's clock, 22:00 to 06:00. Not "outside office hours": an evening at home is ordinary. */
const atNight = (time: string | undefined): boolean => {
  if (!time) return false
  const hour = Number(time.slice(0, 2))
  return hour < 6 || hour >= 22
}

/** The risk signals one sign-in raised. The sample states its times on the tenant's clock. */
export function signalsOf(r: Pick<ActivityRow, 'facts'>, country: string = countryOf(r)): SignalId[] {
  const out: SignalId[] = []
  const place = placeSignal(country)
  if (place) out.push(place)
  if (r.facts.device?.registeredToPerson === false) out.push('new-device')
  if (atNight(r.facts.when?.time)) out.push('unusual-hours')
  return out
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
  const signals = new Map<SignalId, Ranked<SignalId>>()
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
    for (const s of signalsOf(r, country)) bump(signals, s, SIGNAL_WORD[s], w, refused)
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
    signals: [...signals.values()].sort(most),
    rows: rows.length,
  }
}

/**
 * The week's risk signals said for a range whose sign-ins total `total`, most first, those that round to none left
 * out. A signal a country raises adds up the countries' own split (`splitFor`, as Where sign-ins come from and the map
 * say them), so the two never differ by one; the others scale as the totals do.
 */
export function signalsFor(week: Pick<EngineWeek, 'signals' | 'places' | 'totals'>, total: number): Ranked<SignalId>[] {
  const places = splitFor(week.places, total)
  const scale = week.totals.all > 0 ? total / week.totals.all : 0
  const fromPlaces = (s: SignalId) => places.filter((p) => placeSignal(p.key) === s).reduce((sum, p) => sum + p.count, 0)
  return week.signals
    .map((s) => ({ ...s, count: s.key === 'anonymous' || s.key === 'unfamiliar-country' ? fromPlaces(s.key) : Math.round(s.count * scale) }))
    .filter((s) => s.count > 0)
    .sort(most)
}

/** A person's last sign-in to an app in the week, or null when they made none (rollout.ts checkLastSignIn). */
export function lastSignInOf(rows: readonly ActivityRow[], personId: string, appId: string): ActivityRow | null {
  let last: ActivityRow | null = null
  for (const r of rows) {
    if (r.appId !== appId || r.facts.personId !== personId) continue
    if (!last || (r.date.localeCompare(last.date) || r.when.localeCompare(last.when)) > 0) last = r
  }
  return last
}

/** Where the week's refusals happened: each app's refused sign-ins as its count, most first, apps with none left out. */
export function refusedByApp(week: Pick<EngineWeek, 'apps'>): Ranked[] {
  return week.apps
    .filter((a) => a.blocked > 0)
    .map((a) => ({ ...a, count: a.blocked }))
    .sort(most)
}

/** Apps in the order of their refused sign-ins, most first; an app with none keeps its place after them (stable). */
export function mostRefusedFirst<A extends { id: string }>(apps: readonly A[], week: Pick<EngineWeek, 'apps'>): A[] {
  const ranked = refusedByApp(week)
  const at = new Map(ranked.map((a, i) => [a.key, i]))
  return [...apps].sort((a, b) => (at.get(a.id) ?? ranked.length) - (at.get(b.id) ?? ranked.length))
}

/**
 * When every refusal of the week has the one reason, that reason and where the refusals happened, split so the apps
 * add up to `blocked` (the range's refusals). Null when there are several reasons, or nothing was refused: then the
 * reasons themselves are the breakdown (rollout.ts blockedWhere).
 */
export function loneReasonByApp(week: Pick<EngineWeek, 'reasons' | 'apps'>, blocked: number): { reason: DenyReason; apps: Ranked[] } | null {
  if (week.reasons.length !== 1 || blocked <= 0) return null
  return { reason: week.reasons[0].reason, apps: splitFor(refusedByApp(week), blocked) }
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
