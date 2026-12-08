import { CHECK_TRUTH } from '../../check-truth'
import type { Policy } from '../../data'
import { healthAttr, type HealthOs } from '../../device-health-v2'
import { DEVICE_STEP_UP, levelWhenUnknown, stepUpOf, stepUpWords } from '../../device-step-up'
import {
  attrOf,
  decidingCheck,
  isRuleValue,
  isVersionText,
  profileMatches,
  V2_NOT_MODELLED,
  versionOp,
  type AttrRuleValue,
  type FingerprintProfile,
  type ProfileCheck,
} from '../../fingerprint'
import type { CondState } from '../../predicate'
import { riskBand, type RiskLevel } from '../../risk-level'
import type { FactKey, SignInDevice } from '../sign-in-facts'
import { readersOf, readFirst, readOrder, type RuleReader } from './zone-check'

/* -----------------------------------------------------------------------------
   Device-profile check (spec 5 Dec, 5.2): for one sign-in's device, each profile's word, its check rows, the deciding
   check, the OS floor and the step-up rungs. Pure: the grading is the evaluator's own (`profileMatches`), so a word
   here is the verdict a run reaches, never a second opinion.

     rows      one per check, in the profile's order; a check that does not apply to this device is left out, except a
               device health v2 check nothing in a sign-in can answer (V2_NOT_MODELLED), which says "Not checked"
     words     what the device did, in a few words ("Below the floor", "Not registered"); a number never sits in a
               row, it belongs to the tracks
     floor     the OS version the profile asks of this device's platform, for the version track
     stepUp    a Trusted device profile's three risk rungs, for the risk track (DEVICE_STEP_UP)
   -------------------------------------------------------------------------- */

export type DeviceWord = 'Passes' | 'Fails' | "Can't tell"

export interface DeviceCheckRow {
  id: string
  label: string
  status: CondState | 'not applicable'
  /** "Passes", "Below the floor", "Not installed", "Not registered", "Too many devices", "Rooted", "Emulator",
   *  "No screen lock", "Not an Android device", "Not an iPhone", "Not checked", "Can't tell · needs <fact>". */
  word: string
}

export interface StepUpRung {
  from: number
  to: number
  level: RiskLevel
  caption: string
}

export interface StepUpRungs {
  rungs: readonly [StepUpRung, StepUpRung, StepUpRung]
  score: number | null
  level: RiskLevel
}

export interface DeviceReport {
  profileId: string
  profileName: string
  mode: FingerprintProfile['mode']
  word: DeviceWord
  /** Rows of profileMatches' checks: 'not applicable' rows are dropped, except v2 ids in V2_NOT_MODELLED ("Not checked"). */
  rows: DeviceCheckRow[]
  /** decidingCheck(p, m).id, fingerprint.ts:2559 */
  deciding: string | null
  missing: FactKey[]
  readBy: RuleReader[]
  readHere: boolean
  /** The OS floor for the device's platform, when the profile sets one: for the OS track. */
  floor: { platform: 'android' | 'ios' | 'windows' | 'macos'; required: string; actual: string | null } | null
  stepUp: StepUpRungs | null
}

const WORD: Record<CondState, DeviceWord> = { pass: 'Passes', fail: 'Fails', unknown: "Can't tell" }

/* Registration and the device limit are per person (fingerprint.ts `trustedMatches`): with nobody named they wait on
   the person, whatever the device states, and the row says so rather than naming a device fact. */
const PER_PERSON: ReadonlySet<string> = new Set(['registration', 'limit'])

export function deviceCheck(
  profiles: readonly FingerprintProfile[],
  policies: readonly Policy[],
  device: SignInDevice | undefined,
  opts: { personKnown: boolean; risk?: number | null; appId?: string | null },
): DeviceReport[] {
  const wordOf = (c: ProfileCheck, p: FingerprintProfile) =>
    !opts.personKnown && c.status === 'unknown' && PER_PERSON.has(c.id) ? needs('the person') : checkWord(c, p)
  const reports = profiles.map((p): DeviceReport => {
    const m = profileMatches(p, device, { personKnown: opts.personKnown })
    return {
      profileId: p.id,
      profileName: p.name,
      mode: p.mode,
      word: WORD[m.status],
      rows: m.checks
        .filter((c) => c.status !== 'not applicable' || V2_NOT_MODELLED.has(c.id))
        .map((c) => ({ id: c.id, label: c.label, status: c.status, word: wordOf(c, p) })),
      deciding: decidingCheck(p, m)?.id ?? null,
      missing: m.missing,
      ...readersOf(policies, 'fingerprint', p.id, opts.appId),
      floor: floorOf(p, device),
      stepUp: stepUpRungs(p, opts.risk),
    }
  })
  return readFirst(reports, readOrder(policies, 'fingerprint', opts.appId), (r) => r.profileId)
}

// --- The OS floor ---------------------------------------------------------------------------------------------------

type FloorPlatform = NonNullable<DeviceReport['floor']>['platform']
const FLOOR_PLATFORMS: readonly string[] = ['android', 'ios', 'windows', 'macos'] satisfies readonly FloorPlatform[]
const isFloorPlatform = (x: string | undefined): x is FloorPlatform => x !== undefined && FLOOR_PLATFORMS.includes(x)

/* The version the profile asks of this device's platform, as the grader reads it: the profile's own value, else the
   catalogue's. A Stable profile's row draws a floor only with ≥ or >; the others pin or cap a version, which a floor
   track cannot show. A v2 profile's floor is always a floor, and is graded only under CHECK_TRUTH (spec 5.2), so only
   then is there one to draw. */
function floorOf(p: FingerprintProfile, device: SignInDevice | undefined): DeviceReport['floor'] {
  const platform = device?.platform
  if (!isFloorPlatform(platform)) return null
  const actual = device?.osVersion ?? null
  if (p.os) {
    const id = `${p.os}:min_os_version`
    if (!CHECK_TRUTH || p.os !== platform || !p.enabled.includes(id)) return null
    const own = p.config[id]
    const a = healthAttr(id)
    const required = isRuleValue(own) ? own.value : a?.config?.kind === 'version' ? a.config.value.value : ''
    return required ? { platform, required, actual } : null
  }
  if (p.mode !== 'os') return null
  const rule = versionRuleOf(p, `os-${platform}`)
  if (!rule?.value || !['gte', 'gt'].includes(versionOp(rule.op).id)) return null
  return { platform, required: rule.value, actual }
}

/* An enabled Stable version row's rule: the profile's own, else the catalogue's default (fingerprint.ts `versionRule`). */
function versionRuleOf(p: FingerprintProfile, id: string): AttrRuleValue | null {
  if (!p.enabled.includes(id)) return null
  const a = attrOf('os', id)
  if (a?.config?.kind !== 'version') return null
  const own = p.config[id]
  return isRuleValue(own) ? own : a.config.value
}

// --- Step-up ----------------------------------------------------------------------------------------------------

const RISK_TOP = 100
const OWN_THEN = "Rule's own Then"

/* Each level's first and last score, asked of `riskBand` rather than copied from it, so the rungs can never disagree
   with the band a score falls in. */
const BANDS: ReadonlyMap<RiskLevel, { from: number; to: number }> = (() => {
  const m = new Map<RiskLevel, { from: number; to: number }>()
  for (let n = 0; n <= RISK_TOP; n++) {
    const b = m.get(riskBand(n))
    if (b) b.to = n
    else m.set(riskBand(n), { from: n, to: n })
  }
  return m
})()

/** Rungs 0–39, 40–69, 70–100 (riskBand, risk-level.ts:29). Captions: "Rule's own Then", then stepUpWords(s, 'medium'),
 *  then stepUpWords(s, 'high') (device-step-up.ts:77). score null gives levelWhenUnknown() ('medium'). Null unless
 *  the profile is mode 'device' (a Trusted device profile, the kind stepUpProfile finds, device-step-up.ts:86) and
 *  DEVICE_STEP_UP is on: stepUpOf always returns a StepUp, so it cannot be the test. */
export function stepUpRungs(p: FingerprintProfile, score: number | null | undefined): StepUpRungs | null {
  if (!DEVICE_STEP_UP || p.mode !== 'device') return null
  const s = stepUpOf(p)
  const rung = (level: RiskLevel, caption: string): StepUpRung => {
    const b = BANDS.get(level) ?? { from: 0, to: 0 }
    return { from: b.from, to: b.to, level, caption }
  }
  const known = typeof score === 'number' && Number.isFinite(score)
  return {
    rungs: [rung('low', OWN_THEN), rung('medium', stepUpWords(s, 'medium')), rung('high', stepUpWords(s, 'high'))],
    score: known ? score : null,
    level: known ? riskBand(score) : levelWhenUnknown(),
  }
}

// --- A check, in words ----------------------------------------------------------------------------------------------

const NOT_STATED = 'not stated'
const NOT_REPORTED = 'not reported'
const BELOW_FLOOR = 'Below the floor'

/* A v2 check's own name, after its OS: `android:block_root` is `block_root`. A Stable id is its own. */
const tailOf = (id: string) => id.slice(id.indexOf(':') + 1)

/* A v2 profile's OS gate: the one row that is no check of the catalogue's (fingerprint.ts grades it first, for `p.os`). */
const isGate = (id: string) => id.includes(':') && healthAttr(id) === undefined

/* The v2 OS gate's fail, by OS: the device is not the one the profile covers. */
const NOT_THE_OS: Record<HealthOs, string> = {
  android: 'Not an Android device',
  ios: 'Not an iPhone',
  windows: 'Not a Windows device',
  macos: 'Not a Mac',
}

/* The rows the handset or the desktop reads (fingerprint.ts `readOn`): stated, they wait only on the platform. */
const READ_ON_PLATFORM: ReadonlySet<string> = new Set(['integrity', 'screen-lock', 'mo-authenticator', 'mo-agent'])

const FORM_FACTOR_WORD: Record<string, string> = { Mobile: 'Not a phone', Tablet: 'Not a tablet', Laptop: 'Not a laptop' }

/* The fact a check reads, as "needs …" says it. Null for a check nothing in a sign-in states (disk encryption, a
   firewall, Secure Boot: fingerprint.ts grades them undecided with no fact to give), which reads a bare "Can't tell". */
function factOf(id: string): string | null {
  const tail = tailOf(id)
  if (isGate(id)) return 'the platform'
  if (id.startsWith('os-') || tail === 'min_os_version') return 'the OS version'
  if (id.startsWith('browser-')) return 'the browser'
  if (id === 'device-type' || id === 'mobile') return 'the device type'
  if (id === 'integrity' || tail.startsWith('block_')) return 'integrity'
  if (id === 'screen-lock' || tail === 'require_screen_lock') return 'the screen lock'
  if (id === 'mo-authenticator') return 'the Authenticator version'
  if (id === 'mo-agent' || id === 'agent') return 'the Device Agent'
  if (id === 'registration') return 'registration'
  if (id === 'limit') return 'the device count'
  return null
}

/* "Can't tell · needs the OS version". */
const needs = (fact: string) => `Can't tell · needs ${fact}`

/* What an undecided check waits on: its own fact when the device did not give it; the platform for a handset or
   desktop row the device did answer; nothing for a stored value no fact can settle. */
function needOf(c: ProfileCheck): string | null {
  if (c.actual === NOT_STATED || c.actual === NOT_REPORTED || c.id === 'mobile') return factOf(c.id)
  if (READ_ON_PLATFORM.has(c.id)) return 'the platform'
  const version = c.id.startsWith('os-') || c.id.startsWith('browser-') || tailOf(c.id) === 'min_os_version'
  return version && !isVersionText(c.actual) ? factOf(c.id) : null
}

/* A Stable version row that failed: below a floor, or outside a pinned or capped version. */
function versionFail(p: FingerprintProfile, id: string): string {
  const own = p.config[id]
  const a = attrOf('os', id)
  const op = isRuleValue(own) ? own.op : a?.config?.kind === 'version' ? a.config.value.op : 'gte'
  return ['gte', 'gt'].includes(versionOp(op).id) ? BELOW_FLOOR : 'Not an allowed version'
}

/* A failed check of a v2 profile: the gate by the profile's OS, a check by its own name. */
function v2Fail(c: ProfileCheck, os: HealthOs): string {
  if (isGate(c.id)) return NOT_THE_OS[os]
  switch (tailOf(c.id)) {
    case 'min_os_version':
      return BELOW_FLOOR
    case 'block_root':
    case 'block_jailbreak':
      return 'Rooted'
    case 'block_emulator':
    case 'block_simulator':
      return 'Emulator'
    case 'require_screen_lock':
      return 'No screen lock'
  }
  return 'Fails'
}

/* A failed check of a Stable or Trusted device profile. */
function stableFail(c: ProfileCheck, p: FingerprintProfile): string {
  if (c.id.startsWith('os-') || c.id.startsWith('browser-')) return versionFail(p, c.id)
  switch (c.id) {
    case 'mo-authenticator':
    case 'mo-agent':
      return c.actual === 'not installed' ? 'Not installed' : versionFail(p, c.id)
    case 'integrity':
      if (c.actual === NOT_REPORTED) return 'Not reported'
      /* The first flag the device shows is one the rung refuses: each rung is the one above plus the next flag. */
      if (c.actual.includes('rooted')) return 'Rooted'
      if (c.actual.includes('tampered')) return 'Tampered'
      return c.actual.includes('emulated') ? 'Emulator' : 'Fails'
    case 'screen-lock':
      if (c.actual === NOT_REPORTED) return 'Not reported'
      return c.actual === 'no screen lock' ? 'No screen lock' : `Only ${c.actual}`
    case 'device-type': {
      const own = p.config['device-type']
      const a = attrOf('os', 'device-type')
      const want = typeof own === 'string' ? own : a?.config?.kind === 'choice' ? a.config.value : ''
      return FORM_FACTOR_WORD[want] ?? 'Fails'
    }
    case 'agent':
      return 'Not installed'
    case 'registration':
      return 'Not registered'
    case 'limit':
      return 'Too many devices'
    case 'mobile':
      return 'Phone or tablet'
  }
  return 'Fails'
}

/** One check in a few words: what the device did against it. Never a number: those live on the tracks. */
export function checkWord(c: ProfileCheck, p: FingerprintProfile): string {
  if (c.status === 'pass') return 'Passes'
  if (c.status === 'not applicable') return 'Not checked'
  if (c.status === 'unknown') {
    const need = needOf(c)
    return need ? needs(need) : "Can't tell"
  }
  return p.os && c.id.includes(':') ? v2Fail(c, p.os) : stableFail(c, p)
}
