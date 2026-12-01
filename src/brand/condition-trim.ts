/* The If menu, trimmed to what the product ships now (rollout `conditionTrim`; owner, 1 Dec 2026).

   "In the condition we only get … network zone, and then … two types of device profile … an option of time, email
   as a user attribute, username as a user attribute, one custom attribute. That's it. Remove all the rest."

   Seven rows: Network zone, Device health, Trusted device, Sign-in time, Email, Username and one custom attribute.

   Device profile is two rows over ONE stored type. The menu row is `fingerprint:health` or `fingerprint:trusted`,
   which the writers already split into `typeId` + `key` (data.ts `splitPick`), so the stored condition is still a
   `fingerprint` and the evaluators, the describe text and the migration plans read it as before. A rule saved
   before this has no key; its kind is read from the first profile it names.

   Nothing is deleted from the catalogue. A rule that already holds a withheld condition still reads and runs. */
import { shows } from './rollout'
import type { ProfileMode } from './fingerprint'

export const CONDITION_TRIM: boolean = shows('conditionTrim')

/** The two kinds of Device profile condition, stored on `Condition.key`. */
export type ProfileKind = 'health' | 'trusted'

export const PROFILE_KINDS: readonly ProfileKind[] = ['health', 'trusted']

export const PROFILE_KIND: Record<ProfileKind, { label: string; mode: ProfileMode; hint: string }> = {
  health: { label: 'Device health', mode: 'os', hint: 'The device’s OS version and health checks' },
  trusted: { label: 'Trusted device', mode: 'device', hint: 'A device the person has registered' },
}

const isKind = (k: string | undefined): k is ProfileKind => k === 'health' || k === 'trusted'

/** The kind a Device profile condition checks: the row it was added as, or, for a rule saved before the split, the
    kind of the first profile it names. Undefined off the Design line, for any other type, and for an empty older row. */
export function profileKindOf(
  c: { typeId: string; key?: string; values: readonly string[] },
  modeOf: (profileId: string) => ProfileMode | undefined,
): ProfileKind | undefined {
  return CONDITION_TRIM ? kindFrom(c, modeOf) : undefined
}

/** The same reading on every line: what the condition's profiles are, whatever the menu calls the row. */
export function kindFrom(
  c: { typeId: string; key?: string; values: readonly string[] },
  modeOf: (profileId: string) => ProfileMode | undefined,
): ProfileKind | undefined {
  if (c.typeId !== 'fingerprint') return undefined
  if (isKind(c.key)) return c.key
  const mode = c.values.map(modeOf).find((m) => m !== undefined)
  return mode === 'device' ? 'trusted' : mode === 'os' ? 'health' : undefined
}

/** A Device profile condition's name once its kind is known; undefined leaves the catalogue's name. */
export const profileKindLabel = (kind: ProfileKind | undefined): string | undefined => (kind ? PROFILE_KIND[kind].label : undefined)

/* Not offered in the If menu: your own endpoint and the two risk scores. The score is the backend's now, read as
   Low / Medium / High by the Trusted device profile's step-up. */
const WITHHELD = new Set(['webhook', 'device-risk', 'ml-risk'])

/** Whether the If menu offers this condition type. */
export const trimOffers = (typeId: string): boolean => !CONDITION_TRIM || !WITHHELD.has(typeId)

/* The attributes kept, by type. One custom attribute stands for the tenant's own list. */
const KEPT_KEYS: Record<string, readonly string[]> = {
  'user-attr': ['email', 'username'],
  'custom-attr': ['clearance'],
}

/** The attribute rows the If menu offers for a keyed type. */
export const trimKeys = (typeId: string, keys: readonly string[]): readonly string[] =>
  CONDITION_TRIM && KEPT_KEYS[typeId] ? keys.filter((k) => KEPT_KEYS[typeId].includes(k)) : keys
