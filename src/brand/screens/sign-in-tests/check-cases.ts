import type { AccessDecision, Policy, Zone } from '../../data'
import { shows } from '../../rollout'
import type { SavedSignIn } from '../../saved-sign-ins'
import type { SignInFacts } from '../sign-in-facts'
import type { SimEnv } from '../simulate'
import { resolveSignIn, type TenantResolution } from '../tenant-resolver'
import { devicePreset } from '../testing/device-presets'
import { CUSTOM_DEVICE } from '../testing/sign-in-fields'
import { ORIGIN_PRESETS, factsOf, formOf, type SignInForm } from '../testing/sign-in-form'
import { blacklistHit, placeOfSignIn } from '../zone-match'

/* -----------------------------------------------------------------------------
   Example sign-ins on Check access (owner, 5 Dec 2026: "some recently added things to check the zones, check device
   profile, and some of the use cases"). rollout.ts `checkCases`, Design only.

   Twelve cases, each a sign-in the Design tenant already answers: nine read their facts from a saved sign-in, and
   three carry their own (a denied address, a Tor exit, a score of 48), because no saved sign-in states them. Every
   `expected` was verified on the Design tenant on 5 Dec with the line mocked to 'design' (spec section 11), and
   check-cases.test.ts runs them all again through the real evaluator. Nothing here runs or decides: a case is facts
   and words, and the evaluator answers it.
   -------------------------------------------------------------------------- */

export type CaseGroup = 'zones' | 'devices' | 'risk' | 'people' | 'no-policy'
export type CaseDecision = AccessDecision | 'depends'
export type CaseGlyph = 'office' | 'home' | 'blocked' | 'tor' | 'laptop' | 'phone' | 'gauge' | 'people' | 'named' | 'none'

export interface CheckCase {
  id: string
  group: CaseGroup
  title: string
  glyph: CaseGlyph
  /** The saved sign-in it reads its facts from… */
  savedId?: string
  /** …or its own facts (always with personId and appId). */
  facts?: SignInFacts
  /** Verified on the Design tenant, 5 Dec. */
  expected: CaseDecision
}

/** The case shelf, Aruna's Run chips and This week show (rollout `checkCases`). */
export const CHECK_CASES_ON: boolean = shows('checkCases')

const OFFICE_NETWORK = { address: '203.0.113.24', source: 'stated' as const }

/** The twelve cases, in shelf order (spec 2.2). */
export const CHECK_CASES: readonly CheckCase[] = [
  { id: 'kavya-office', group: 'zones', title: 'In the office', glyph: 'office', savedId: 'ssi-kavya-office', expected: '2fa' },
  { id: 'neha-home', group: 'zones', title: 'At home', glyph: 'home', savedId: 'ssi-neha-home', expected: 'deny' },
  {
    id: 'kavya-denied',
    group: 'zones',
    title: 'From a denied address',
    glyph: 'blocked',
    facts: { appId: 'hrms', personId: 'u-hr-1', network: { address: '203.0.113.66', source: 'stated' } },
    expected: 'deny',
  },
  {
    id: 'arun-tor',
    group: 'zones',
    title: 'From a Tor exit',
    glyph: 'tor',
    facts: { appId: 'slack', personId: 'arun', network: { address: '192.0.2.66', source: 'stated' }, device: devicePreset('win11-registered').facts },
    expected: 'depends',
  },
  { id: 'arun-registered', group: 'devices', title: 'Registered laptop', glyph: 'laptop', savedId: 'ssi-arun-office', expected: '1fa' },
  { id: 'devon-android', group: 'devices', title: 'Android 12 phone', glyph: 'phone', savedId: 'ssi-devon-android', expected: 'deny' },
  { id: 'aisha-agentless', group: 'devices', title: 'Laptop without the agent', glyph: 'laptop', savedId: 'ssi-aisha-laptop', expected: 'deny' },
  {
    id: 'rahul-48',
    group: 'risk',
    title: 'Score 48',
    glyph: 'gauge',
    /* Its own facts, not ssi-rahul-medium's, which state a score of 55 (spec 2.2). */
    facts: {
      appId: 'google-workspace',
      personId: 'u-sales-2',
      network: OFFICE_NETWORK,
      device: devicePreset('win11-registered').facts,
      risk: { score: 48, source: 'stated' },
    },
    expected: '2fa',
  },
  { id: 'emily-86', group: 'risk', title: 'Score 86', glyph: 'gauge', savedId: 'ssi-emily-high', expected: 'deny' },
  { id: 'tanmay-two', group: 'people', title: 'In two groups', glyph: 'people', savedId: 'ssi-tanmay-box', expected: '1fa' },
  { id: 'thomas-named', group: 'people', title: 'Named in a later rule', glyph: 'named', savedId: 'ssi-thomas-aws', expected: '2fa' },
  /* The saved row still expects the old Global Default's answer; on Design no policy covers Ravi on AWS, so Deny. */
  { id: 'ravi-uncovered', group: 'no-policy', title: 'IT admin on AWS', glyph: 'none', savedId: 'ssi-ravi-aws', expected: 'deny' },
]

/** The shelf's topics, in order: its filters (after All) and its group headings. */
export const CASE_GROUPS: readonly { id: CaseGroup; word: string }[] = [
  { id: 'zones', word: 'Zones' },
  { id: 'devices', word: 'Device profiles' },
  { id: 'risk', word: 'Device risk' },
  { id: 'people', word: 'People and groups' },
  { id: 'no-policy', word: 'No policy' },
]

/** Aruna's door: four cases as Run chips (spec 2.3). Pressing one runs it. */
export const ARUNA_CHIPS: readonly { caseId: string; label: string }[] = [
  { caseId: 'kavya-denied', label: 'Run Kavya Menon from a denied address' },
  { caseId: 'devon-android', label: 'Run Devon Rao on an Android 12 phone' },
  { caseId: 'emily-86', label: 'Run Emily Carter at score 86' },
  { caseId: 'arun-tor', label: 'Run Arun Patel from a Tor exit' },
]

/** The case's facts: its own, or its saved sign-in's. Null when the saved sign-in is not in the tenant. */
export function caseFactsOf(c: CheckCase, saved: readonly SavedSignIn[]): SignInFacts | null {
  if (c.facts) return c.facts
  return saved.find((s) => s.id === c.savedId)?.facts ?? null
}

/** The case as the form holds it (sign-in-form.ts `formOf`): what loading the case puts in the panel. */
export function caseForm(c: CheckCase, saved: readonly SavedSignIn[], zones: readonly Zone[]): SignInForm | null {
  const facts = caseFactsOf(c, saved)
  return facts ? formOf(facts, zones) : null
}

/* A ruler point's own city name, "30 km from Pune": only the range's name is said. */
const RULER_CITY = /^\d+(?:\.\d+)? km from (.+)$/

/** What the facts line says for an address a zone has set to Deny (Blacklist). */
export const DENY_LIST_WORD = 'Address on the deny list'

/* Where the sign-in comes from, in the form's words: the origin chip's label, the range a distance is measured
   from, or the place by name. Never an address, never a number.

   An address a zone has set to Deny (Blacklist) says so first (judge round 2, kavya-denied). 203.0.113.66 sits inside
   Corporate offices' own 203.0.113.0/24 and is placed in Pune, which the zone allows; only the address itself is on
   the deny list (showcase-seed.ts). Saying "Pune" alone read as a contradiction beside the Zones view, so the line
   says the true reason and leaves the place out. */
export function signInWhereWord(form: SignInForm, facts: SignInFacts, zones: readonly Zone[]): string | null {
  if (zones.some((z) => z.deny?.length && blacklistHit(z, facts).state === 'pass')) return DENY_LIST_WORD
  const origin = ORIGIN_PRESETS.find((o) => o.id === form.origin)
  if (origin) return origin.label
  const place = form.place
  if (place.kind === 'distance') {
    const range = zones.find((z) => z.id === place.zoneId)?.location.ranges[place.rangeIndex]
    if (range?.label) return range.label
  }
  const at = placeOfSignIn(facts)
  const name = at ? (at.city ?? at.state ?? at.country) : null
  if (!name) return null
  return RULER_CITY.exec(name)?.[1] ?? name
}

function deviceWord(form: SignInForm): string | null {
  const d = form.device
  if (d.kind === 'preset') return devicePreset(d.id).label
  if (d.kind === 'custom') return CUSTOM_DEVICE
  return null
}

/** "Office network · Windows 11 laptop · registered": where it comes from, then the device. Never an IP or a score. */
export function caseFactsLine(c: CheckCase, saved: readonly SavedSignIn[], zones: readonly Zone[]): string {
  const facts = caseFactsOf(c, saved)
  if (!facts) return ''
  const form = formOf(facts, zones)
  return [signInWhereWord(form, facts, zones), deviceWord(form)].filter((w): w is string => !!w).join(' · ')
}

/** The resolver's answer as a case states it: decided gives the decision, depends gives 'depends', incomplete gives null. */
export function caseDecisionOf(res: TenantResolution): CaseDecision | null {
  if (res.status === 'decided') return res.decision
  if (res.status === 'depends') return 'depends'
  return null
}

/** The evaluator's answer for a form: the same facts a Run reads (sign-in-form.ts `factsOf`), resolved against the tenant. */
export function caseDecision(form: SignInForm, deps: { policies: readonly Policy[]; zones: readonly Zone[]; env: SimEnv }): CaseDecision | null {
  return caseDecisionOf(resolveSignIn(deps.policies, factsOf(form, deps.zones).facts, deps.env))
}
