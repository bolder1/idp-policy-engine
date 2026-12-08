import { denyKey, enforces, isDenied, zoneScopeOf, type Policy, type Rule, type Zone, type ZoneRange, type ZoneScope } from '../../data'
import { haversineKm, PLACES, rangeKm } from '../../places'
import { leaves, type CondState } from '../../predicate'
import type { FactKey, SignInFacts } from '../sign-in-facts'
import { allowedPart, blacklistHit, placeOfSignIn, zoneHalves, zoneMember, type ZoneHalves } from '../zone-match'

/* -----------------------------------------------------------------------------
   Zone check (spec 5 Dec, 5.1): for one sign-in, each zone's word, its halves, the place by name, and the rules that
   read it. Pure: the tenant comes in through the arguments, and nothing here starts a run.

     word      Denied when the sign-in is on one of the zone's deny entries (`blacklistHit`, a definite pass only: the
               evaluator refuses on nothing less). Otherwise membership on the half the app's policy asks about — the
               scope its first reading condition gives the zone, both halves when it reads none — as Inside, Outside or
               Can't tell (`zoneMember`).
     halves    `zoneHalves`: the allowed entries only, 'any' for a half the zone does not have.
     place     The entry that placed the sign-in, by name: "Pune range", "Bengaluru", "India". Outside, the nearest
               range or city the zone holds, when the sign-in has a point to measure from.
     readers   Every enabled rule of every sign-in policy that decides real sign-ins whose If names the zone: the app's
               own policy first, then the rest in list order, each policy's rules in board order.

   Values never leave this file: a deny entry is read for its kind (network or location), never its address, and no
   word carries an address, a CIDR or a coordinate (ZONE_SHOW_VALUES).
   -------------------------------------------------------------------------- */

export type ZoneWord = 'Inside' | 'Outside' | 'Denied' | "Can't tell"

export interface RuleReader {
  policyId: string
  policyName: string
  ruleId: string
  /** 1-based, as the board numbers rules. */
  ruleNo: number
  ruleName: string
}

export interface ZoneReport {
  zoneId: string
  zoneName: string
  word: ZoneWord
  /** The zone's halves for this sign-in; 'any' when the zone has no entries of that kind. */
  network: CondState | 'any'
  location: CondState | 'any'
  /** "Pune range", "Bengaluru", "India": the matched (or nearest) place by name. Never coordinates or addresses. */
  placeWord: string | null
  /** The kind of deny entry hit. Never its value. */
  denied: 'network' | 'location' | null
  missing: FactKey[]
  /** Enabled rules of active policies whose conditions name this zone; the ran app's policy first, in rule order. */
  readBy: RuleReader[]
  /** Read by the policy that covers `appId`. */
  readHere: boolean
  /** Zones with a range: the first range, its edge, and the sign-in's distance from its centre (null without a place). */
  range: { rangeIndex: number; name: string; edgeKm: number; km: number | null } | null
}

/** Zone values (addresses, CIDRs) never show on Check access. */
export const ZONE_SHOW_VALUES = false

const WORD: Record<CondState, ZoneWord> = { pass: 'Inside', fail: 'Outside', unknown: "Can't tell" }

// --- The policies that read a zone or a profile -------------------------------------------------------------------

/* A sign-in policy that decides real sign-ins. Post sign-in policies run after the sign-in a check is about, and a
   draft, inactive or monitoring policy decides nothing, so their rules read nothing here. */
const live = (p: Policy) => p.type === 'App Access' && enforces(p)

/** The policy a sign-in on `appId` meets: the app's own (one app, one policy), else a live Global Default. Null without
 *  an application, or when nothing live covers it. */
export function appPolicyOf(policies: readonly Policy[], appId: string | null | undefined): Policy | null {
  if (!appId) return null
  return policies.find((p) => live(p) && !p.isSystem && p.appIds.includes(appId)) ?? policies.find((p) => live(p) && p.isSystem === true) ?? null
}

/* The live policies in reading order: the app's own first, then the rest as the list holds them. */
function readingOrder(policies: readonly Policy[], appId: string | null | undefined): { here: Policy | null; order: Policy[] } {
  const here = appPolicyOf(policies, appId)
  const rest = policies.filter((p) => live(p) && p.id !== here?.id)
  return { here, order: here ? [here, ...rest] : rest }
}

/* An enabled rule whose If names the zone or profile, anywhere in its cards. */
const naming = (typeId: 'zone' | 'fingerprint', id: string) => (r: Rule) =>
  r.enabled && leaves(r.when).some((c) => c.typeId === typeId && c.values.includes(id))

/** The enabled rules whose If names this zone (`typeId` 'zone') or device profile ('fingerprint'): the app's policy
 *  first, then the other live sign-in policies in list order, rules in board order. `readHere`: the app's policy is one. */
export function readersOf(
  policies: readonly Policy[],
  typeId: 'zone' | 'fingerprint',
  id: string,
  appId?: string | null,
): { readBy: RuleReader[]; readHere: boolean } {
  const { here, order } = readingOrder(policies, appId)
  const reads = naming(typeId, id)
  const readBy: RuleReader[] = []
  for (const p of order) {
    p.rules.forEach((r, i) => {
      if (reads(r)) readBy.push({ policyId: p.id, policyName: p.name, ruleId: r.id, ruleNo: i + 1, ruleName: r.name })
    })
  }
  return { readBy, readHere: here !== null && readBy.some((r) => r.policyId === here.id) }
}

/** The zone ('zone') or profile ('fingerprint') ids the app's policy names, in the order its enabled rules first read
 *  them. A view lists these first and the rest after, in the tenant's own order. */
export function readOrder(policies: readonly Policy[], typeId: 'zone' | 'fingerprint', appId?: string | null): string[] {
  const out: string[] = []
  for (const r of appPolicyOf(policies, appId)?.rules ?? []) {
    if (!r.enabled) continue
    for (const c of leaves(r.when)) {
      if (c.typeId !== typeId) continue
      for (const v of c.values) if (!out.includes(v)) out.push(v)
    }
  }
  return out
}

/** `items` with the ids in `order` first, in that order; the rest after, as they came. */
export function readFirst<T>(items: readonly T[], order: readonly string[], idOf: (t: T) => string): T[] {
  const rank = (t: T) => {
    const i = order.indexOf(idOf(t))
    return i < 0 ? order.length : i
  }
  return items
    .map((t, i) => ({ t, i }))
    .sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i)
    .map((x) => x.t)
}

// --- Words ----------------------------------------------------------------------------------------------------------

/* The half the app's policy asks about: the scope its first enabled condition naming the zone gives it. */
function scopeHere(here: Policy | null, zoneId: string): 'both' | ZoneScope {
  for (const r of here?.rules ?? []) {
    if (!r.enabled) continue
    for (const c of leaves(r.when)) if (c.typeId === 'zone' && c.values.includes(zoneId)) return zoneScopeOf(c, zoneId)
  }
  return 'both'
}

const rangeWord = (r: ZoneRange) => `${r.label} range`

/* A catalogue city's centre by name or alias, read once (places.ts compares names the same way: case and accents
   never matter). The first city of a name wins, which is enough to say which of a zone's places is nearest. */
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
let cityCentres: Map<string, { lat: number; lon: number }> | null = null
function cityCentre(name: string): { lat: number; lon: number } | undefined {
  if (!cityCentres) {
    const m = new Map<string, { lat: number; lon: number }>()
    for (const p of PLACES) {
      if (p.kind !== 'city') continue
      for (const n of [p.name, ...(p.aliases ?? [])]) if (!m.has(fold(n))) m.set(fold(n), { lat: p.lat, lon: p.lon })
    }
    cityCentres = m
  }
  return cityCentres.get(fold(name))
}

/* The zone's nearest allowed place to a point outside it: a range by its edge, a city by its centre. Countries and
   states have no single point, so they are never the nearest. */
function nearestWord(zone: Zone, at: { lat: number; lon: number }): string | null {
  const l = allowedPart(zone).location
  const near: { word: string; km: number }[] = [
    ...l.ranges.map((r) => ({ word: rangeWord(r), km: Math.max(0, haversineKm(at, r) - rangeKm(r)) })),
    ...l.cities.flatMap((c) => {
      const centre = cityCentre(c)
      return centre ? [{ word: c, km: haversineKm(at, centre) }] : []
    }),
  ]
  near.sort((a, b) => a.km - b.km)
  return near[0]?.word ?? null
}

/* The place by name: the entry that put the sign-in inside the location half, or the nearest one outside it. Never a
   coordinate: an unnamed point has no word. */
function placeWordOf(zone: Zone, h: ZoneHalves): string | null {
  if (h.location === 'pass') return h.locationRange ? rangeWord(h.locationRange) : (h.locationEntry ?? null)
  if (h.location === 'fail' && h.place && h.place.lat !== null && h.place.lon !== null) return nearestWord(zone, { lat: h.place.lat, lon: h.place.lon })
  return null
}

// --- The check ------------------------------------------------------------------------------------------------------

/** Each zone for this sign-in, the zones the app's policy reads first. `appId` left out is the sign-in's own; null is
 *  none, so nothing is read "here". */
export function zoneCheck(zones: readonly Zone[], policies: readonly Policy[], facts: SignInFacts, appId?: string | null): ZoneReport[] {
  if (appId === undefined) appId = facts.appId ?? null
  const here = appPolicyOf(policies, appId)
  const place = placeOfSignIn(facts)
  const point = place && place.lat !== null && place.lon !== null ? { lat: place.lat, lon: place.lon } : null
  const reports = zones.map((zone): ZoneReport => {
    const h = zoneHalves(zone, facts)
    const first = zone.location.ranges[0]
    const base = {
      zoneId: zone.id,
      zoneName: zone.name,
      network: h.network,
      location: h.location,
      placeWord: placeWordOf(zone, h),
      ...readersOf(policies, 'zone', zone.id, appId),
      range: first ? { rangeIndex: 0, name: first.label, edgeKm: rangeKm(first), km: point ? haversineKm(point, first) : null } : null,
    }
    const hit = blacklistHit(zone, facts)
    if (hit.state === 'pass') {
      /* The entry is read for its kind and dropped: a network entry is keyed `net:`, a place by its kind. */
      const denied = hit.entry !== undefined && isDenied(zone, denyKey.net(hit.entry)) ? 'network' : 'location'
      return { ...base, word: 'Denied', denied, missing: [] }
    }
    const m = zoneMember(zone, facts, scopeHere(here, zone.id))
    return { ...base, word: WORD[m.status], denied: null, missing: m.missing }
  })
  return readFirst(reports, readOrder(policies, 'zone', appId), (r) => r.zoneId)
}
