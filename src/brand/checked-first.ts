/* What is checked before a rule, read from how the zone or device profile is set up now (rollout `checkedFirst`).

   Owner, 1 Dec 2026: "whenever we use network zones and device profile … we need to have an info option … these things
   should first be evaluated based on how we configure the particular profiles. For example, there will be an IP
   address that can be blocklisted in any network zones … the user should know that if this IP address ever hits, no
   matter what, it will go into deny because it is in a deny zone."

   A rule's condition points at a zone or a profile, and each of those carries behaviour of its own that runs before
   the rule's Then does: a zone's blacklist refuses a sign-in before any rule (simulate.ts `blacklistOf`), and a
   Trusted device profile's step-up changes the result by the device's risk level (device-step-up.ts). Neither is
   visible from the rule, so the condition says it.

   One reading, as data, so the panel's note and the card's peek say the same thing. */
import type { Zone } from './data'
import { registrationMfaText, remediationOf, type FingerprintProfile } from './fingerprint'
import { DEVICE_STEP_UP, STEP_UP_FIELD, STEP_UP_ONE_FIELD, stepUpOf, stepUpWords, type StepUpAction } from './device-step-up'
import { kindFrom } from './condition-trim'
import { shows } from './rollout'

export const CHECKED_FIRST: boolean = shows('checkedFirst')
/* The peek shows a Trusted device profile's one step-up answer, not its levels (rollout `stepUpPeekNote`). */
const STEP_UP_PEEK_NOTE: boolean = shows('stepUpPeekNote')
/* A zone only has a blacklist where the Access pick is shown (rollout `zoneBlacklist`). */
const ZONE_BLACKLIST: boolean = shows('zoneBlacklist')

export interface FirstCheck {
  /** The note's heading, a short noun: "Zone blacklist", "Device step-up". */
  title: string
  /** The one line under the condition. It has to explain itself (owner, 1 Dec 2026: "make it self-explanatory …
      totally sensible, like how this thing is actually working in terms of corporate device … what step up actually
      is and what the user is actually picking … before this rule, this step-up policy is applied and why"), and in
      general words, not one profile's name (same day: "make it generic, not a corporate device. It's actually for
      any trusted device"): it says what the mechanism is, that it acts before the rule, and what each case gets. */
  brief: string
  /** What runs before the rule, in a sentence that names what it applies to. */
  lead: string
  /** The entries or levels it applies to, and what each gets. `level` colours a risk level's own pill. */
  rows: { name: string; then: string; tone: 'deny' | 'mfa' | 'register' | 'pass' | 'plain'; level?: 'info' | 'positive' | 'notice' | 'negative' }[]
  /** The one setting behind it, shown by the peek in place of the lead and the rows: since the Trusted device profile
      asks one thing (device-step-up.ts `STEP_UP_ONE_FIELD`), its levels are fixed and only the method is the admin's. */
  setting?: { label: string; value: string; line: string }
  /** Said in place of rows when the picked zones or profiles have nothing set. */
  none?: string
  /** Nothing of its own is set, so the rule alone decides. The rule panel shows no note then (owner, 1 Dec 2026: "a
      good note that the user should read"): a note that reports nothing teaches people to skip the one that does. */
  quiet?: boolean
}

/** "net:203.0.113.66" → "203.0.113.66"; "city:Pune" → "Pune". */
const entryName = (key: string) => key.slice(key.indexOf(':') + 1)

/** "a", "a and b", "a, b and c". */
const listed = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)

/** A zone condition: the blacklisted entries of the zones it names. */
export function zoneFirst(picked: readonly Zone[]): FirstCheck | null {
  if (!ZONE_BLACKLIST) return null
  const title = 'Zone blacklist'
  const general = 'A sign-in from an entry set to Deny (Blacklist) in a zone is denied before any rule runs, whatever this rule says.'
  const rows = picked.flatMap((z) =>
    (z.deny ?? []).map((key) => ({ name: entryName(key), then: picked.length > 1 ? `Denied · ${z.name}` : 'Denied', tone: 'deny' as const })),
  )
  const short = 'The zone’s blacklist is checked before this rule: a sign-in from a blacklisted IP or location is denied.'
  if (picked.length === 0) return { title, brief: short, lead: general, rows: [], quiet: true }
  if (rows.length === 0)
    return { title, brief: short, lead: general, rows: [], none: picked.length > 1 ? 'No entry in these zones is on the blacklist now.' : 'No entry in this zone is on the blacklist now.', quiet: true }
  /* One entry is named in the sentence; several are named by their zones, and listed under it. */
  const holders = picked.filter((z) => z.deny?.length).map((z) => z.name)
  const lead =
    rows.length === 1
      ? `${rows[0].name} is set to Deny (Blacklist) in ${holders[0]}. A sign-in from it is denied before any rule runs, whatever this rule says.`
      : `${listed(holders)} ${holders.length === 1 ? 'has' : 'have'} entries set to Deny (Blacklist). A sign-in from any of them is denied before any rule runs, whatever this rule says.`
  return { title, brief: short, lead, rows }
}

/** A Trusted device condition: the profile's own step-up, by level. */
export function trustedFirst(profile: FingerprintProfile | undefined): FirstCheck | null {
  if (!DEVICE_STEP_UP) return null
  const title = 'Device step-up'
  const STEP_UP_LINE = 'Trusted device step-up runs before this rule.'
  if (!profile)
    return {
      title,
      brief: STEP_UP_LINE,
      lead: 'A Trusted device profile’s own step-up runs before this rule’s Then: a new device is registered, and the device’s risk level decides whether to ask for MFA or deny.',
      rows: [],
      quiet: true,
    }
  const s = stepUpOf(profile)
  const registration = registrationMfaText(profile)
  const tone = (words: string) => (words === 'Deny' ? ('deny' as const) : ('mfa' as const))
  const gets = (a: StepUpAction) => (a === 'deny' ? 'is denied' : 'is asked for MFA')
  const levels = s.medium === s.high ? `a medium or high risk device ${gets(s.medium)}` : `a medium risk device ${gets(s.medium)} and a high risk device ${gets(s.high)}`
  /* What each case gets, in the profile's own answers. A new device and a medium risk one are one case when they are
     asked for the same thing, which is what the profile's one "Step-up MFA method" field sets. */
  const asked = (words: string) => (words === 'Deny' ? 'denied' : words.includes(' · ') ? `asked for ${words.split(' · ')[1]}` : 'asked for MFA')
  const fresh = registration.startsWith("User's") ? 'asked for MFA' : `asked for ${registration}`
  const medium = asked(stepUpWords(s, 'medium'))
  const high = asked(stepUpWords(s, 'high'))
  const cases = fresh === medium ? `a new or medium risk device is ${medium}, and a high risk device is ${high}` : `a new device is ${fresh}, a medium risk device is ${medium} and a high risk device is ${high}`
  return {
    title,
    brief: `Trusted device step-up runs before this rule: ${cases}.`,
    lead: `${profile.name} has its own step-up, and it runs before this rule’s Then: ${levels}.`,
    rows: [
      { name: 'New device', then: `Register with ${registration.startsWith("User's") ? `u${registration.slice(1)}` : registration}`, tone: 'register', level: 'info' },
      { name: 'Low risk', then: 'This rule’s Then', tone: 'pass', level: 'positive' },
      { name: 'Medium risk', then: stepUpWords(s, 'medium'), tone: tone(stepUpWords(s, 'medium')), level: 'notice' },
      { name: 'High risk', then: stepUpWords(s, 'high'), tone: tone(stepUpWords(s, 'high')), level: 'negative' },
    ],
    ...(STEP_UP_PEEK_NOTE && STEP_UP_ONE_FIELD
      ? { setting: { label: STEP_UP_FIELD.label, value: registration, line: 'Asked when a device is new or its risk is medium. A high risk device is denied.' } }
      : {}),
  }
}

/** A fix period as a row says it: "14 days to fix", "Fix by 2026-12-15", "No time to fix". */
function fixWords(p: FingerprintProfile): string {
  const r = remediationOf(p)
  if (r.show && r.grace === 'days' && r.days) return `${r.days} ${r.days.trim() === '1' ? 'day' : 'days'} to fix`
  if (r.show && r.grace === 'date' && r.dueDate) return `Fix by ${r.dueDate}`
  return 'No time to fix'
}

/** A Device health condition: what a failed check gets, per profile. */
export function healthFirst(picked: readonly FingerprintProfile[]): FirstCheck {
  const title = 'Time to fix'
  const rows = picked.map((p) => ({ name: p.name, then: fixWords(p), tone: 'plain' as const }))
  if (rows.every((r) => r.then === 'No time to fix'))
    return { title, brief: 'A failed check does not match.', lead: 'A device has to pass every check in a profile. One that fails does not match, unless the profile gives time to fix it.', rows, quiet: true }
  const brief = 'Device health gives a failed check its time to fix: until then the device still matches this rule.'
  return { title, brief, lead: 'A device that fails a check gets its profile’s time to fix, and still matches this condition until then.', rows }
}

/** What is checked before the rule for this condition, or null when its type has nothing of its own. */
export function checkedFirst(
  c: { typeId: string; key?: string; values: readonly string[] },
  lib: { zones: readonly Zone[]; fingerprints: readonly FingerprintProfile[] },
): FirstCheck | null {
  if (!CHECKED_FIRST) return null
  const ids = c.values.filter(Boolean)
  if (c.typeId === 'zone') return zoneFirst(ids.map((id) => lib.zones.find((z) => z.id === id)).filter((z): z is Zone => !!z))
  if (c.typeId !== 'fingerprint') return null
  const picked = ids.map((id) => lib.fingerprints.find((p) => p.id === id)).filter((p): p is FingerprintProfile => !!p)
  const kind = kindFrom(c, (id) => lib.fingerprints.find((p) => p.id === id)?.mode)
  if (kind === 'trusted') return trustedFirst(picked.find((p) => p.mode === 'device'))
  if (kind === 'health') return healthFirst(picked.filter((p) => p.mode === 'os'))
  return null
}
