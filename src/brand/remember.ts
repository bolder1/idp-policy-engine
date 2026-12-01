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

/** "1 day", "30 days", "2 hours", "45 minutes". */
export function windowText({ amount, unit }: RememberWindow): string {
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
