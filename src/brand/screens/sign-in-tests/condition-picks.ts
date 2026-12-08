/* -----------------------------------------------------------------------------
   Sign-in conditions on demand (rollout `conditionsOnDemand`, Design only).

   Owner, 8 Dec 2026, on Test sign-in: "This should be added only if the user
   want so, by default this can be empty", and "the user should select custom
   which is fine but also select created zones and device profile, and can add
   all the type of attributes possible".

   So the form's conditions start empty. Add condition offers the builder's own
   If menu (ConditionPopover `attributeOptions`), one row per condition picked,
   each with its own Remove. A Network zone takes a created zone, which states
   an address inside it, or a custom origin; a Device health or Trusted device
   takes one of the tenant's profiles of that kind, which states a sample
   device that meets it, or a custom device.

   A condition left out states nothing, and a rule that checks it reads
   "not stated" in the run: the engine's honest answer, never a guess.
   -------------------------------------------------------------------------- */
import { kindFrom } from '../../condition-trim'
import { denyKey, isDenied, type Rule, type Zone } from '../../data'
import { leaves } from '../../predicate'
import { WEEKDAYS, readSchedule } from '../../schedule'
import { profileMatches, type FingerprintProfile } from '../../fingerprint'
import { addressInside, nextWeekday } from '../board/try-sign-in'
import type { RowsRead } from '../testing/rows-read'
import { DEVICE_PRESETS, type DevicePresetId } from '../testing/device-presets'
import type { FormField, SignInForm } from '../testing/sign-in-form'

/* The If menu's rows, by the value the menu gives them (ConditionPopover `attributeOptions`), in the menu's order. A
   row the menu has and this list does not (a legacy one) sorts after these. */
const MENU_ORDER: readonly string[] = ['zone', 'fingerprint:health', 'fingerprint:trusted', 'schedule', 'user-attr:email', 'user-attr:username']

const rank = (v: string): number => {
  const i = MENU_ORDER.indexOf(v)
  if (i >= 0) return i
  if (v.startsWith('user-attr:')) return 100
  if (v.startsWith('custom-attr:')) return 200
  return 300
}

/** The menu rows a form shows, in the If menu's order. */
export const inMenuOrder = (rows: readonly string[]): string[] => [...new Set(rows)].sort((a, b) => rank(a) - rank(b))

/** An attribute row's type and key, or null for any other row: "user-attr:email" → user-attr, email. */
export function attrOfRow(v: string): { typeId: 'user-attr' | 'custom-attr'; key: string } | null {
  const [typeId, key] = v.split(':')
  return (typeId === 'user-attr' || typeId === 'custom-attr') && key ? { typeId, key } : null
}

/* The rows a form already states, for a form that never chose any (a saved sign-in, or one prefilled from elsewhere):
   so a sign-in loaded into the form shows what it states. */
function statedRows(form: SignInForm, rows: RowsRead): string[] {
  const out: string[] = []
  if (form.address.trim() || form.place.kind !== 'from-address') out.push('zone')
  if (form.device.kind !== 'none') {
    const kinds = rows.kinds && rows.kinds.size > 0 ? [...rows.kinds] : ['health']
    for (const k of kinds) out.push(`fingerprint:${k}`)
  }
  if (form.time || form.date) out.push('schedule')
  for (const [key, v] of Object.entries(form.attributes ?? {}))
    if (v.trim()) out.push(key === 'email' || key === 'username' ? `user-attr:${key}` : `custom-attr:${key}`)
  return out
}

/** The condition rows the form shows: those added, or, for a form that chose none, those it states. */
export function shownConditions(form: SignInForm, rows: RowsRead): string[] {
  return inMenuOrder(form.added ?? statedRows(form, rows))
}

export interface FormChange {
  patch: Partial<SignInForm>
  field: FormField
}

/** Adding a row: it starts stating nothing, except Sign-in time, which starts on today, now. */
export function addCondition(v: string, shown: readonly string[], now: { date: string; time: string }): FormChange {
  const added = inMenuOrder([...shown, v])
  if (v === 'schedule') return { patch: { added, date: now.date, time: now.time }, field: 'when' }
  if (v === 'zone') return { patch: { added }, field: 'address' }
  if (v.startsWith('fingerprint:')) return { patch: { added }, field: 'device' }
  return { patch: { added }, field: 'attribute' }
}

/** Removing a row takes away what it stated. The device stays while the other device row still shows. */
export function removeCondition(v: string, shown: readonly string[], form: SignInForm): FormChange {
  const added = shown.filter((x) => x !== v)
  if (v === 'zone') return { patch: { added, origin: null, address: '', addressSource: 'typed', place: { kind: 'from-address' } }, field: 'address' }
  if (v === 'schedule') return { patch: { added, date: '', time: '' }, field: 'when' }
  if (v.startsWith('fingerprint:')) {
    const otherDevice = added.some((x) => x.startsWith('fingerprint:'))
    return { patch: otherDevice ? { added } : { added, device: { kind: 'none' }, risk: '' }, field: 'device' }
  }
  const attr = attrOfRow(v)
  const attributes = Object.fromEntries(Object.entries(form.attributes ?? {}).filter(([k]) => k !== attr?.key))
  return { patch: { added, attributes }, field: 'attribute' }
}

// --- A created zone, as a sign-in from inside it ---------------------------------------------------

export interface ZonePick {
  patch: Pick<SignInForm, 'origin' | 'address' | 'addressSource' | 'place'>
  /** What the pick states, said on the option's second line: the address, or the place. */
  said: string
}

/* A sign-in from inside the zone: an address inside its first IP entry that is not blacklisted (`addressInside`, the
   evaluator's own test), else its first place that is not, stated by name. Null for a zone with neither. */
export function zonePick(z: Zone): ZonePick | null {
  for (const entry of z.ip) {
    if (isDenied(z, denyKey.net(entry))) continue
    const address = addressInside(entry)
    if (address) return { patch: { origin: null, address, addressSource: 'stated', place: { kind: 'from-address' } }, said: address }
  }
  const l = z.location
  const city = l.cities.find((c) => !isDenied(z, denyKey.place('city', c)))
  const state = l.states.find((s) => !isDenied(z, denyKey.place('state', s)))
  const country = l.countries.find((c) => !isDenied(z, denyKey.place('country', c)))
  if (!city && !state && !country) return null
  const facts = { country: country ?? null, state: state ?? null, city: city ?? null, lat: null, lon: null, source: 'stated' as const }
  return { patch: { origin: null, address: '', addressSource: 'typed', place: { kind: 'custom', facts } }, said: city ?? state ?? country ?? '' }
}

/** The zone the form's sign-in was picked from, if it still states exactly that pick. */
export function pickedZone(form: SignInForm, zones: readonly Zone[]): string | null {
  return (
    zones.find((z) => {
      const p = zonePick(z)
      if (!p) return false
      if (p.patch.address) return form.address === p.patch.address
      return form.place.kind === 'custom' && p.patch.place.kind === 'custom' && form.place.facts.city === p.patch.place.facts.city && !form.address
    })?.id ?? null
  )
}

// --- A created device profile, as a device that meets it -------------------------------------------

/* The first sample device (device-presets.ts) that meets the profile, the person known, as a trusted device needs one.
   Null when none of the samples does: the option is left out rather than offered and then not met. */
export function profileSample(p: FingerprintProfile): DevicePresetId | null {
  return DEVICE_PRESETS.find((d) => profileMatches(p, d.facts, { personKnown: true }).status === 'pass')?.id ?? null
}

// --- A rule's conditions, as a sign-in that meets them ---------------------------------------------

/* Owner, 8 Dec 2026: "the admin already spend time to set the condition inside rule, if they want they just bring that
   condition set here, can modify if need, and apply". A rule's conditions become the form's rows, each stating a value
   that meets it: an address inside the zone, a sample device that meets the profile, a day and time inside the hours,
   the attribute's own value. A condition asked the other way round ("not in zone", "is not") is brought in with
   nothing stated: the admin says what to test. Whatever the form stated before is cleared. */

export interface PresetContext {
  zones: readonly Zone[]
  profiles: readonly FingerprintProfile[]
  /** Today, as a date input writes it: the sign-in time lands on the next day the hours hold. */
  today: string
}

const NEGATED = /not|outside/

/* An attribute value that meets the operator, or null where none is said. */
function attrValue(op: string, values: readonly string[]): string | null {
  const v = values.find((x) => x.trim())?.trim()
  if (!v || NEGATED.test(op)) return null
  if (op === 'above' || op === 'below') {
    const n = Number(v)
    return Number.isFinite(n) ? String(op === 'above' ? n + 1 : n - 1) : null
  }
  return v
}

/* The first day and minute the hours hold, from today on: today if it is one of the days, else the next. */
function scheduleAt(values: readonly string[], today: string): { date: string; time: string } | null {
  const days = readSchedule(values)
  const first = days[0]
  if (!first) return null
  const time = first.hours?.from ?? '09:30'
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today)
  const todayName = m ? WEEKDAYS[(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay() + 6) % 7] : null
  const date = todayName === first.day ? today : nextWeekday(today, first.day)
  return date ? { date, time } : null
}

/** The rows a rule's conditions are, and the facts that meet them. Null for a rule with no condition this form states. */
export function rulePreset(rule: Pick<Rule, 'when'>, ctx: PresetContext): FormChange | null {
  const patch: Partial<SignInForm> = {
    origin: null,
    address: '',
    addressSource: 'typed',
    place: { kind: 'from-address' },
    device: { kind: 'none' },
    risk: '',
    date: '',
    time: '',
    attributes: {},
  }
  const rows: string[] = []
  const attributes: Record<string, string> = {}
  const modeOf = (id: string) => ctx.profiles.find((p) => p.id === id)?.mode
  for (const c of leaves(rule.when)) {
    if (c.typeId === 'zone') {
      rows.push('zone')
      if (NEGATED.test(c.operator)) continue
      const pick = c.values.map((id) => ctx.zones.find((z) => z.id === id)).map((z) => (z ? zonePick(z) : null)).find((p) => p)
      if (pick) Object.assign(patch, pick.patch)
    } else if (c.typeId === 'fingerprint') {
      const kind = kindFrom(c, modeOf) ?? 'health'
      rows.push(`fingerprint:${kind}`)
      if (NEGATED.test(c.operator) || patch.device?.kind === 'preset') continue
      const sample = c.values.map((id) => ctx.profiles.find((p) => p.id === id)).map((p) => (p ? profileSample(p) : null)).find((s) => s)
      if (sample) patch.device = { kind: 'preset', id: sample }
    } else if (c.typeId === 'schedule') {
      rows.push('schedule')
      if (NEGATED.test(c.operator)) continue
      const at = scheduleAt(c.values, ctx.today)
      if (at) Object.assign(patch, at, c.tz ? { timeZone: c.tz } : null)
    } else if ((c.typeId === 'user-attr' || c.typeId === 'custom-attr') && c.key) {
      rows.push(`${c.typeId}:${c.key}`)
      const v = attrValue(c.operator, c.values)
      if (v !== null) attributes[c.key] = v
    }
  }
  if (rows.length === 0) return null
  return { patch: { ...patch, attributes, added: inMenuOrder(rows) }, field: 'device' }
}
