import { denyKey, enforces, isDenied, zoneScopeOf, type AccessDecision, type Condition, type Policy, type Zone, type ZoneRange } from '../../data'
import type { FingerprintProfile } from '../../fingerprint'
import { rangeKm, withinRange } from '../../places'
import { leaves } from '../../predicate'
import { riskBand } from '../../risk-level'
import { RISK_SCORE, TENANT_TZ, clock } from '../sign-in-facts'
import type { EngineRun } from '../sign-in-tests/engine-run'
import { patchKey, type Variation } from '../sign-in-tests/layouts/assistant/what-if'
import { minutesIn } from '../simulate'
import { ipInEntry, isAddress } from '../zone-validation'
import { deviceCheck } from './device-check'
import { DEVICE_PRESETS } from './device-presets'
import { policiesOn, rulesOn, type RowsRead } from './rows-read'
import { distancePlace, ORIGIN_PRESETS, originPatch, typedAddressPatch, type SignInForm } from './sign-in-form'

/* -----------------------------------------------------------------------------
   What-ifs from the tenant (spec 5 Dec, 5.4): the changes worth trying for one sign-in, drawn from the tenant's own
   zones, profiles and rungs, and only for the facts the application's live sign-in policies read.

     from      a deny entry's address, per zone read (said "a denied address", never the address), then every other origin
     place     each range's edge, a kilometre either side ("Just inside the range", "Just past the range")
     device    per profile read, the first preset that passes it and the first that fails it
     risk      one score per rung the sign-in is not on (12, 48, 86)
     when      a time window's edges, as the time ruler draws them

   Each is one patch on the form, run through the same `previewOf` as every other what-if, so a preview is what Run
   gives. The same patch twice is kept once, and a patch that changes nothing is left out.
   -------------------------------------------------------------------------- */

export interface TenantLib {
  zones: readonly Zone[]
  fingerprints: readonly FingerprintProfile[]
}

/** The changes worth trying for this sign-in, drawn from the tenant itself: only for facts the app's policy reads. */
export function tenantVariationsOf(form: SignInForm, read: RowsRead, policies: readonly Policy[], lib: TenantLib): Variation[] {
  if (!form.appId) return []
  /* The rules a run on this application can meet: the live sign-in policies covering it, as the resolver asks them. */
  const conditions = rulesOn(policiesOn(policies, form.appId).filter(enforces)).flatMap((r) => leaves(r.when))
  /* Each zone read, in first-read order, and whether any condition asks it about the place. */
  const byPlace = new Map<string, boolean>()
  const profileIds: string[] = []
  for (const c of conditions) {
    if (c.typeId === 'zone') for (const id of c.values) byPlace.set(id, (byPlace.get(id) ?? false) || zoneScopeOf(c, id) !== 'ip')
    if (c.typeId === 'fingerprint') for (const id of c.values) if (!profileIds.includes(id)) profileIds.push(id)
  }
  const zones = [...byPlace.keys()].flatMap((id) => lib.zones.filter((z) => z.id === id))
  const profiles = profileIds.flatMap((id) => lib.fingerprints.filter((p) => p.id === id))

  const all: Variation[] = [
    ...deniedAddresses(zones),
    ...(zones.length > 0 || read.rows.has('place') ? origins(form, read) : []),
    ...(read.rows.has('distance') ? rangeEdges(lib.zones, zones.filter((z) => byPlace.get(z.id))) : []),
    ...(read.rows.has('device') ? devices(form, profiles) : []),
    ...(read.rows.has('risk') ? scores(form) : []),
    ...(read.rows.has('time-track') ? timeEdges(form, conditions) : []),
  ]
  const seen = new Set<string>()
  return all.filter((v) => {
    const k = patchKey(v.patch)
    if (seen.has(k) || !changes(form, v.patch)) return false
    seen.add(k)
    return true
  })
}

// --- From -----------------------------------------------------------------------------------------------------------

/* An address on one of the zone's network deny entries: the entry itself, or the first address of its block or range.
   An ASN has no address to sign in from, so it is passed over. */
function deniedAddressOf(zone: Zone): string | null {
  for (const key of zone.deny ?? []) {
    if (!key.startsWith('net:')) continue
    const raw = key.slice('net:'.length)
    if (!zone.ip.includes(raw)) continue
    const entry = raw.trim()
    if (isAddress(entry)) return entry
    const first = entry.replace(/\s*[–—]\s*/g, '-').split(/[/-]/)[0]?.trim() ?? ''
    if (isAddress(first) && ipInEntry(first, entry) === true) return first
  }
  return null
}

function deniedAddresses(zones: readonly Zone[]): Variation[] {
  const found = zones.flatMap((z) => {
    const address = deniedAddressOf(z)
    return address ? [{ z, address }] : []
  })
  /* One zone says it plainly; several say whose deny list each address is on. */
  return found.map(({ z, address }): Variation => ({
    key: `tenant:denied:${z.id}`,
    label: found.length > 1 ? `From a denied address · ${z.name}` : 'From a denied address',
    value: 'a denied address',
    patch: typedAddressPatch(address),
    field: 'address',
  }))
}

/* Every other origin. As the built-in what-ifs do (what-if.ts `variationsOf`): where a rule reads the place and the
   sign-in states one of its own, the new network brings its place, and the words say both. */
function origins(form: SignInForm, read: RowsRead): Variation[] {
  const bringsPlace = read.rows.has('place') && form.place.kind !== 'from-address'
  return ORIGIN_PRESETS.filter((o) => o.id !== form.origin).map((o): Variation => {
    const word = o.id === 'tor' ? 'a Tor exit' : o.label
    const from = originPatch(o.id)
    return {
      key: `tenant:from:${o.id}`,
      label: bringsPlace ? `From ${word} and its place` : `From ${word}`,
      value: bringsPlace ? `${word} and its place` : word,
      patch: bringsPlace ? { ...from, place: { kind: 'from-address' } } : from,
      field: 'address',
    }
  })
}

// --- Place ----------------------------------------------------------------------------------------------------------

/* The last whole kilometre the range holds, asked of the ruler's own point with the evaluator's own test (as
   boundaries.ts measures the distance ruler's edge), so "just inside" is inside and "just past" is not. */
function lastInside(zones: readonly Zone[], zoneId: string, rangeIndex: number, range: ZoneRange): number {
  const inside = (k: number) => {
    const p = distancePlace(zones, zoneId, rangeIndex, k)
    return p !== undefined && p.lat !== null && p.lon !== null && withinRange({ lat: p.lat, lon: p.lon }, range)
  }
  let k = Math.floor(rangeKm(range)) + 1
  while (k > 0 && !inside(k)) k--
  return k
}

/* A kilometre either side of each allowed range's edge, for the zones read by place. The range is named only when
   there is more than one; the distance itself stays on the ruler's marker. */
function rangeEdges(all: readonly Zone[], zones: readonly Zone[]): Variation[] {
  const ranges = zones.flatMap((z) => z.location.ranges.map((r, i) => ({ z, r, i })).filter(({ r }) => !isDenied(z, denyKey.place('city', r.label))))
  return ranges.flatMap(({ z, r, i }) => {
    const edge = lastInside(all, z.id, i, r)
    const the = ranges.length > 1 ? `the ${r.label} range` : 'the range'
    const at = (km: number, side: 'inside' | 'past'): Variation => ({
      key: `tenant:range:${z.id}:${i}:${side}`,
      label: `Just ${side} ${the}`,
      value: `a place just ${side} ${the}`,
      patch: { place: { kind: 'distance', zoneId: z.id, rangeIndex: i, km } },
      field: 'place',
    })
    return [...(edge >= 1 ? [at(edge - 1, 'inside')] : []), at(edge + 1, 'past')]
  })
}

// --- Device ---------------------------------------------------------------------------------------------------------

/* Per profile read, the first preset (in the picker's order) that passes it and the first that fails it, the device
   on the form aside: graded by the evaluator's own check, so "passes" is what a run would say. */
function devices(form: SignInForm, profiles: readonly FingerprintProfile[]): Variation[] {
  const own = form.device.kind === 'preset' ? form.device.id : null
  const presets = DEVICE_PRESETS.filter((d) => d.id !== own)
  return profiles.flatMap((p) => {
    const graded = presets.map((d) => ({ d, word: deviceCheck([p], [], d.facts, { personKnown: !!form.personId })[0]?.word }))
    const picks = [graded.find((g) => g.word === 'Passes'), graded.find((g) => g.word === 'Fails')]
    return picks.flatMap((g): Variation[] =>
      g ? [{ key: `tenant:device:${g.d.id}`, label: `On ${g.d.label}`, value: g.d.label, patch: { device: { kind: 'preset', id: g.d.id } }, field: 'device' }] : [],
    )
  })
}

// --- Risk -----------------------------------------------------------------------------------------------------------

/* One score per rung: the scores the tenant gives a Low, Medium and High verdict out of the box. */
const SCORES: readonly number[] = [RISK_SCORE.Low, RISK_SCORE.Medium, RISK_SCORE.High]

/* Each rung the sign-in is not on; every rung when it states no score, or one that is not a score. */
function scores(form: SignInForm): Variation[] {
  const typed = form.risk.trim()
  const now = /^\d{1,3}$/.test(typed) && Number(typed) <= 100 ? riskBand(Number(typed)) : null
  return SCORES.filter((n) => riskBand(n) !== now).map((n): Variation => ({
    key: `tenant:risk:${n}`,
    label: `Score ${n}`,
    value: `score ${n}`,
    patch: { risk: String(n) },
    field: 'risk',
  }))
}

// --- When -----------------------------------------------------------------------------------------------------------

const DAY_END = 1439

const toMinutes = (hhmm: string): number | null => {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/* A time window's start and the minute after its end, on the sign-in's own clock: the edges the time ruler draws
   (boundaries.ts `boundariesOf`, which reads `time` conditions only). Midnight is no edge. */
function timeEdges(form: SignInForm, conditions: readonly Condition[]): Variation[] {
  const timeZone = form.timeZone || TENANT_TZ
  const edges = conditions.flatMap((c) => {
    if (c.typeId !== 'time') return []
    const from = toMinutes(c.values[0] ?? '00:00')
    const to = toMinutes(c.values[1] ?? '23:59')
    if (from === null || to === null) return []
    /* How far the window's clock is from the sign-in's, on the sign-in's date: read at midday, clear of any change of clocks. */
    const noon = minutesIn({ ...(form.date ? { date: form.date } : null), time: '12:00', timeZone }, c.tz ?? TENANT_TZ)
    if (noon === null) return []
    const shift = noon - 720
    return [from, to + 1].filter((m) => m <= DAY_END).map((m) => (((m - shift) % 1440) + 1440) % 1440)
  })
  return [...new Set(edges)]
    .filter((m) => m > 0)
    .sort((a, b) => a - b)
    .map((m): Variation => {
      const time = clock(m)
      return { key: `tenant:time:${time}`, label: `At ${time}`, value: time, patch: { time }, field: 'when' }
    })
}

// --- What changes ---------------------------------------------------------------------------------------------------

/* Whether a patch changes a fact the run reads. Which origin chip is on, and whether an address was typed, change no
   fact: the same address from a chip and typed is the same sign-in. */
function changes(form: SignInForm, patch: Partial<SignInForm>): boolean {
  const next: SignInForm = { ...form, ...patch }
  return (
    next.personId !== form.personId ||
    next.appId !== form.appId ||
    next.address.trim() !== form.address.trim() ||
    JSON.stringify(next.place) !== JSON.stringify(form.place) ||
    next.date !== form.date ||
    next.time !== form.time ||
    next.timeZone !== form.timeZone ||
    JSON.stringify(next.device) !== JSON.stringify(form.device) ||
    next.risk.trim() !== form.risk.trim() ||
    next.assumeOn !== form.assumeOn
  )
}

type RunShape = Pick<EngineRun, 'rules' | 'landing'>

/* A blacklist refused the sign-in before any rule (simulate.ts `blacklistOf`): the walk landed on the last row and read
   no rule on the way, where a last row reached the usual way read every rule above it. Under CHECK_TRUTH the row is
   also named for the zone (spec 5.5). */
function deniedBeforeAnyRule(run: RunShape): boolean {
  const land = run.landing !== null ? run.rules[run.landing] : undefined
  if (!land || land.index !== null) return false
  if (land.name.startsWith('Denied by ')) return true
  const rules = run.rules.filter((r) => r.index !== null)
  return rules.length > 0 && rules.every((r) => !r.visited && r.state !== 'off')
}

/* What a run's step-up answered (CHECK_TRUTH, engine-run.ts `outcome.stepUp`): set only where a Trusted device rule's
   risk ladder decided. */
type StepShape = { outcome?: { decision: AccessDecision | null; stepUp?: { step: string } } }

/* The same rule decides, on another step of its risk ladder: the step's line, never the score (a marker shows it). */
const RISK_MOVED: Record<AccessDecision, string> = {
  '1fa': 'Risk moved it to allow',
  '2fa': 'Risk moved it to a second factor',
  deny: 'Risk moved it to deny',
}
function stepMoved(base: StepShape, next: StepShape): string | null {
  const was = base.outcome?.stepUp?.step
  const now = next.outcome?.stepUp?.step
  if (was === undefined || now === undefined || was === now) return null
  const decision = next.outcome?.decision
  if (!decision) return null
  /* Still a second factor, another method: "Risk changed the second factor". */
  return decision === base.outcome?.decision && decision === '2fa' ? 'Risk changed the second factor' : RISK_MOVED[decision]
}

/** One line for a preview: "Rule 1 no longer matches", "Rule 2 matches", "Denied before any rule", "Risk moved it to a
 *  second factor", or null. */
export function whatIfReason(base: RunShape & StepShape, next: RunShape & StepShape): string | null {
  const baseDenied = deniedBeforeAnyRule(base)
  if (deniedBeforeAnyRule(next)) return baseDenied ? null : 'Denied before any rule'
  const was = !baseDenied && base.landing !== null ? base.rules[base.landing] : undefined
  const now = next.landing !== null ? next.rules[next.landing] : undefined
  /* A rule that decides now and did not before. */
  if (now && now.index !== null && (!was || was.id !== now.id)) return `Rule ${now.index + 1} matches`
  /* The rule that decided before, and does not now: undecided, or passed over. */
  if (was && was.index !== null && (!now || now.id !== was.id)) {
    const same = next.rules.find((r) => r.id === was.id)
    return same?.state === 'unknown' ? `Can't tell if rule ${was.index + 1} matches` : `Rule ${was.index + 1} no longer matches`
  }
  /* The same rule decides: only its risk ladder can have moved the answer. */
  return stepMoved(base, next)
}

/** The button that runs a variation: "Run with Home broadband", "Run at this distance", "Run at this score",
 *  "Run on this device", "Run on this version". Never repeats a number shown on a marker. */
export function runWordOf(v: Variation): string {
  const withValue = v.value ? `Run with ${v.value}` : 'Run'
  switch (v.field) {
    case 'risk':
      return 'Run at this score'
    case 'when':
      return 'Run at this time'
    case 'place':
      return v.patch.place?.kind === 'distance' ? 'Run at this distance' : withValue
    case 'device': {
      const d = v.patch.device
      if (d?.kind === 'preset') return 'Run on this device'
      return d?.kind === 'custom' ? 'Run on this version' : withValue
    }
    default:
      return withValue
  }
}
