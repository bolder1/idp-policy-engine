import type { RememberUnit, Rule } from './data'
import { shows } from './rollout'

/* -----------------------------------------------------------------------------
   Remember MFA: how long a device that passed the second factor is trusted.

   The rule held a whole number of days from 1 to 365. The old console took
   days, hours and minutes, and the testers' sheet (28 Nov 2026) found admins
   could no longer say "2 hours" or "30 minutes". The owner chose one number
   and a unit in one box, like the zone Range ("Number + unit").

   One reader for every screen that says the window: the rule panel, the card's
   peek, the card's step, Read as text, Check access's sign-in screens and the
   change list. A rule saved before the unit existed reads as days.
   -------------------------------------------------------------------------- */

export const REMEMBER_UNITS_ON: boolean = shows('rememberUnits')

/* Three fields, days, hours and minutes (rollout `rememberDhm`; owner, 2 Dec 2026). */
export const REMEMBER_DHM: boolean = shows('rememberDhm')

export const REMEMBER_UNITS: { value: RememberUnit; label: string }[] = [
  { value: 'minutes', label: 'minutes' },
  { value: 'hours', label: 'hours' },
  { value: 'days', label: 'days' },
]

/** The most each unit takes. */
export const REMEMBER_MAX: Record<RememberUnit, number> = {
  minutes: 1440,
  hours: 720,
  days: 365,
}

export const DEFAULT_REMEMBER_DAYS = 30

export interface RememberWindow {
  amount: number
  unit: RememberUnit
}

/** The rule's window, whichever way it was stored. */
export function rememberWindow(r: Pick<Rule, 'rememberDays' | 'rememberFor'>): RememberWindow {
  return r.rememberFor ?? { amount: r.rememberDays ?? DEFAULT_REMEMBER_DAYS, unit: 'days' }
}

export const validRemember = (amount: number, unit: RememberUnit) =>
  Number.isInteger(amount) && amount >= 1 && amount <= REMEMBER_MAX[unit]

/* --- Days, hours and minutes (`rememberDhm`) ---------------------------------------------------------------- */

export interface RememberSpan {
  days: number
  hours: number
  minutes: number
}

const MINUTES: Record<RememberUnit, number> = { minutes: 1, hours: 60, days: 1440 }

/** The most each field takes, and the longest window in all: a year. */
export const SPAN_MAX = { days: 365, hours: 23, minutes: 59 } as const

/** The window split into its three fields. */
export function rememberSpan(r: Pick<Rule, 'rememberDays' | 'rememberFor'>): RememberSpan {
  const w = rememberWindow(r)
  const total = w.amount * MINUTES[w.unit]
  return { days: Math.floor(total / 1440), hours: Math.floor((total % 1440) / 60), minutes: total % 60 }
}

/** Whether the three fields make a window: each in range, and at least a minute in all. */
export const validSpan = (s: RememberSpan) =>
  (['days', 'hours', 'minutes'] as const).every((k) => Number.isInteger(s[k]) && s[k] >= 0 && s[k] <= SPAN_MAX[k]) &&
  s.days * 1440 + s.hours * 60 + s.minutes >= 1

/** What the three fields write: the window in the largest unit that holds it whole, so a window in whole days still
    keeps `rememberDays` for the readers that know only days. */
export function spanPatch(s: RememberSpan): Pick<Rule, 'rememberDays' | 'rememberFor'> {
  const total = s.days * 1440 + s.hours * 60 + s.minutes
  if (total % 1440 === 0) return rememberPatch({ amount: total / 1440, unit: 'days' })
  if (total % 60 === 0) return rememberPatch({ amount: total / 60, unit: 'hours' })
  return rememberPatch({ amount: total, unit: 'minutes' })
}

/** "1 day 2 hours 30 minutes": the parts that are not zero. */
export function spanText(s: RememberSpan): string {
  const part = (n: number, one: string) => (n ? `${n} ${one}${n === 1 ? '' : 's'}` : '')
  return [part(s.days, 'day'), part(s.hours, 'hour'), part(s.minutes, 'minute')].filter(Boolean).join(' ')
}

/** "1 day", "30 days", "2 hours", "45 minutes". */
export function windowText({ amount, unit }: RememberWindow): string {
  /* A window the three fields wrote can be any length in minutes: said as its parts (`rememberDhm`). */
  if (REMEMBER_DHM && amount * MINUTES[unit] >= 60 && unit !== 'days') {
    const total = amount * MINUTES[unit]
    return spanText({ days: Math.floor(total / 1440), hours: Math.floor((total % 1440) / 60), minutes: total % 60 })
  }
  const one = unit.slice(0, -1)
  return `${amount} ${amount === 1 ? one : unit}`
}

export const rememberText = (r: Pick<Rule, 'rememberDays' | 'rememberFor'>) => windowText(rememberWindow(r))

/** The window as a screen says it. Lines without `rememberUnits` keep their words exactly: "{n} days". */
export const rememberLabel = (r: Pick<Rule, 'rememberDays' | 'rememberFor'>) =>
  REMEMBER_UNITS_ON ? rememberText(r) : `${r.rememberDays ?? DEFAULT_REMEMBER_DAYS} days`

/** What the editor writes. A window in days also keeps `rememberDays`, so a reader that knows only days still reads it. */
export function rememberPatch(w: RememberWindow): Pick<Rule, 'rememberDays' | 'rememberFor'> {
  return { rememberFor: w, rememberDays: w.unit === 'days' ? w.amount : undefined }
}

/** The error under the field: "Enter 1 to 720 hours." */
export const rememberRangeText = (unit: RememberUnit) => `Enter 1 to ${REMEMBER_MAX[unit]} ${unit}.`
