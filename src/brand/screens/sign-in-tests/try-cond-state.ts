/* -----------------------------------------------------------------------------
   Test sign-in's Additional conditions as rows (rollout `tryCondRows`, Design
   only): the sign-in the rows state.

   Owner, 9 Dec 2026: "just like the If part, things can hold multiple values at
   once… device health and zones both". A test is ONE sign-in, so a row's values
   all hold for it at once: one address inside every zone picked, one sample
   device that meets every profile picked (a device can meet several; zones can
   overlap). Where no single sign-in can, the row says so and the test states the
   first value, so Run still has something to run.

   Each row is a Condition (data.ts), held in the panel only:
     zone            values = zone ids
     fingerprint     values = profile ids, key = the kind ("health", "trusted")
     schedule        values = [date, time], as the date and time inputs write them
     user-attr /
     custom-attr     values = [the typed value], key = the attribute
   -------------------------------------------------------------------------- */
import { denyKey, isDenied, type Condition, type Zone } from '../../data'
import { profileMatches, type FingerprintProfile } from '../../fingerprint'
import { addressInside } from '../board/try-sign-in'
import { DEVICE_PRESETS } from '../testing/device-presets'
import type { SignInForm } from '../testing/sign-in-form'
import { ipInEntry } from '../zone-validation'
import { inMenuOrder, profileSample, zonePick } from './condition-picks'

/** What the form states with no row: nothing at all. */
export const STATES_NOTHING: Partial<SignInForm> = {
  origin: null,
  address: '',
  addressSource: 'typed',
  place: { kind: 'from-address' },
  device: { kind: 'none' },
  risk: '',
  date: '',
  time: '',
  attributes: {},
  added: [],
}

/** A row's menu value, as the If menu and `SignInForm.added` name it ("zone", "fingerprint:health", "user-attr:email"). */
export function rowOf(c: Pick<Condition, 'typeId' | 'key'>): string {
  if (c.typeId === 'fingerprint') return `fingerprint:${c.key ?? 'health'}`
  return c.key && (c.typeId === 'user-attr' || c.typeId === 'custom-attr') ? `${c.typeId}:${c.key}` : c.typeId
}

export const NO_ZONE_TOGETHER = 'No one address is in all of these zones'
export const NO_DEVICE_TOGETHER = 'No sample device meets all of these profiles'

/* An address inside the zone's IP entries and not on its blacklist. */
const holds = (z: Zone, address: string) => z.ip.some((entry) => !isDenied(z, denyKey.net(entry)) && ipInEntry(address, entry) === true)

/* A place named by the zone, said the way `zonePick` states it, and whether another zone's locations take it in. */
const placeIn = (z: Zone, f: { city?: string | null; state?: string | null; country?: string | null }) =>
  (!!f.city && z.location.cities.includes(f.city) && !isDenied(z, denyKey.place('city', f.city))) ||
  (!!f.state && z.location.states.includes(f.state) && !isDenied(z, denyKey.place('state', f.state))) ||
  (!!f.country && z.location.countries.includes(f.country) && !isDenied(z, denyKey.place('country', f.country)))

/** A sign-in inside every zone given: an address for the ones with IP entries, a place for the ones with locations
    only. `together` is false when no one sign-in is in all of them; the patch is then the first zone's. */
export function zonesTogether(zs: readonly Zone[]): { patch: Partial<SignInForm>; together: boolean } | null {
  const first = zs.map(zonePick).find((p) => p)
  if (!first) return null
  if (zs.length === 1) return { patch: first.patch, together: true }
  const byIp = zs.filter((z) => z.ip.length > 0)
  const byPlace = zs.filter((z) => z.ip.length === 0)
  const candidates = byIp.flatMap((z) => z.ip.filter((e) => !isDenied(z, denyKey.net(e))).map(addressInside)).filter((a): a is string => !!a)
  const address = byIp.length === 0 ? '' : candidates.find((a) => byIp.every((z) => holds(z, a)))
  const placePick = byPlace.map(zonePick).find((p) => p && p.patch.place.kind === 'custom')
  const facts = placePick && placePick.patch.place.kind === 'custom' ? placePick.patch.place.facts : null
  const placeOk = byPlace.length === 0 || (!!facts && byPlace.every((z) => placeIn(z, facts)))
  if (address === undefined || !placeOk) return { patch: first.patch, together: false }
  return {
    patch: {
      origin: null,
      address,
      addressSource: address ? 'stated' : 'typed',
      place: facts ? { kind: 'custom', facts } : { kind: 'from-address' },
    },
    together: true,
  }
}

/** A sample device that meets every profile given. `together` is false when none does; the device is then the first
    profile's sample. */
export function devicesTogether(ps: readonly FingerprintProfile[]): { device: SignInForm['device']; together: boolean } | null {
  if (ps.length === 0) return null
  const all = DEVICE_PRESETS.find((d) => ps.every((p) => profileMatches(p, d.facts, { personKnown: true }).status === 'pass'))
  if (all) return { device: { kind: 'preset', id: all.id }, together: true }
  const sample = ps.map(profileSample).find((s) => s)
  return sample ? { device: { kind: 'preset', id: sample }, together: false } : null
}

export interface Stated {
  patch: Partial<SignInForm>
  /** What a row cannot state, by the row's condition id. */
  issues: Record<string, string>
}

/** The sign-in the rows state. A row with no value is in `added` (so the summary and the run know it was asked) and
    states nothing. */
/** A row stated by hand instead of from the library (owner, 9 Dec 2026: "a custom option… where they can put IPs or
    location manually… in device can select devices"): Network's address and place, or Device's described device. */
export type Custom = Partial<Pick<SignInForm, 'origin' | 'address' | 'addressSource' | 'place' | 'device'>>

export function statedBy(
  conds: readonly Condition[],
  ctx: { zones: readonly Zone[]; profiles: readonly FingerprintProfile[] },
  customs: Readonly<Record<string, Custom>> = {},
): Stated {
  const patch: Partial<SignInForm> = { ...STATES_NOTHING, attributes: {} }
  const issues: Record<string, string> = {}
  const attributes: Record<string, string> = {}

  const zoneRows = conds.filter((c) => c.typeId === 'zone')
  const typedZone = zoneRows.map((c) => customs[c.id]).find((x) => x)
  const zs = zoneRows.flatMap((c) => c.values).map((id) => ctx.zones.find((z) => z.id === id)).filter((z): z is Zone => !!z)
  const zonesAt = typedZone ? null : zonesTogether(zs)
  if (typedZone) Object.assign(patch, typedZone)
  if (zonesAt) {
    Object.assign(patch, zonesAt.patch)
    if (!zonesAt.together && zoneRows[0]) issues[zoneRows[0].id] = NO_ZONE_TOGETHER
  }

  /* Device health and Trusted device are one device: every profile of both rows is met by the same sample. */
  const deviceRows = conds.filter((c) => c.typeId === 'fingerprint')
  const typedDevice = deviceRows.map((c) => customs[c.id]).find((x) => x?.device)
  const ps = deviceRows.flatMap((c) => c.values).map((id) => ctx.profiles.find((p) => p.id === id)).filter((p): p is FingerprintProfile => !!p)
  const deviceAt = typedDevice ? null : devicesTogether(ps)
  if (typedDevice?.device) patch.device = typedDevice.device
  if (deviceAt) {
    patch.device = deviceAt.device
    if (!deviceAt.together) {
      const at = deviceRows.find((c) => c.values.length > 0)
      if (at) issues[at.id] = NO_DEVICE_TOGETHER
    }
  }

  const when = conds.find((c) => c.typeId === 'schedule')
  if (when) {
    patch.date = when.values[0] ?? ''
    patch.time = when.values[1] ?? ''
  }

  for (const c of conds) {
    if ((c.typeId === 'user-attr' || c.typeId === 'custom-attr') && c.key && c.values[0]?.trim()) attributes[c.key] = c.values[0].trim()
  }

  return { patch: { ...patch, attributes, added: inMenuOrder(conds.map(rowOf)) }, issues }
}
