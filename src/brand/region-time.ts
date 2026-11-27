import { DEFAULT_APPEARANCE, appearanceNow, type Appearance, type Clock, type DateFormat, type WeekStart, type ZonePref } from './appearance'
import { TENANT_TZ } from './screens/sign-in-facts'
import { relativeTime } from './screens/sign-in-tests/runs'

/* -----------------------------------------------------------------------------
   How the console writes a time, under Preferences → Region and time and Tables → Time in tables (appearance.ts).

   They change only how times are SHOWN. A policy's own clock (a Sign-in time condition's zone) is configuration that
   decides who gets in, and a personal preference never writes it.

   With every choice at its default each screen keeps its own words exactly ("Mon 09:14", "2 h ago"), so the console
   reads as it did until somebody picks something. The time-heavy screens read this first: Sign-in activity, the policy
   change log, the Dashboard and the Sign-in time picker's day order.
   -------------------------------------------------------------------------- */

type Prefs = Pick<Appearance, 'timeZone' | 'clock' | 'dateFormat' | 'weekStart' | 'times'>

const pick = (a: Appearance): Prefs => ({ timeZone: a.timeZone, clock: a.clock, dateFormat: a.dateFormat, weekStart: a.weekStart, times: a.times })

/** Whether these choices leave every time as the screen writes it. */
export const atDefaults = (p: Prefs): boolean =>
  p.timeZone === DEFAULT_APPEARANCE.timeZone &&
  p.clock === DEFAULT_APPEARANCE.clock &&
  p.dateFormat === DEFAULT_APPEARANCE.dateFormat &&
  p.times === DEFAULT_APPEARANCE.times

/** The IANA zone a preference means: the tenant's (`TENANT_TZ`), this computer's, or the one picked. */
export function zoneOf(pref: ZonePref): string {
  if (pref === 'tenant') return TENANT_TZ
  if (pref === 'browser') {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || TENANT_TZ
    } catch {
      return TENANT_TZ
    }
  }
  return pref
}

/** The parts of an instant on a zone's wall clock. */
function partsIn(at: Date, zone: string): Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'weekday', string> {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(at)
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? ''
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute'), weekday: get('weekday') }
}

/** The instant a wall-clock date and time name in a zone ("2026-11-24", "09:14", "Asia/Kolkata"). Null when unreadable. */
export function zonedInstant(date: string, time: string, zone: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const t = /^(\d{1,2}):(\d{2})/.exec(time)
  if (!d || !t) return null
  const wall = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2])
  /* The zone's offset at that moment, read back from the wall clock it gives; twice, for a day the offset changes. */
  let at = wall
  for (let i = 0; i < 2; i++) {
    const p = partsIn(new Date(at), zone)
    const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute)
    at -= shown - wall
  }
  return new Date(at)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "14:05", or "2:05 pm" on the 12-hour clock. */
export function formatClock(at: Date, zone: string, clock: Clock): string {
  const p = partsIn(at, zone)
  if (clock === '24') return `${p.hour}:${p.minute}`
  const h = +p.hour
  return `${h % 12 || 12}:${p.minute} ${h < 12 ? 'am' : 'pm'}`
}

/** "26 Nov 2026", "26/11/2026", "11/26/2026" or "2026-11-26". */
export function formatDate(at: Date, zone: string, format: DateFormat): string {
  const p = partsIn(at, zone)
  if (format === 'dmy') return `${p.day}/${p.month}/${p.year}`
  if (format === 'mdy') return `${p.month}/${p.day}/${p.year}`
  if (format === 'iso') return `${p.year}-${p.month}-${p.day}`
  return `${+p.day} ${MONTHS[+p.month - 1]} ${p.year}`
}

/** "Mon" on the zone's calendar. */
export const formatWeekday = (at: Date, zone: string): string => partsIn(at, zone).weekday

/**
 * A sign-in's time (Sign-in activity): `written` as the screen writes it ("Mon 09:14") while the choices are the
 * defaults; otherwise the day (or, under Exact, the date) and the clock, in the chosen zone. `wall` is the date, time
 * and zone the sign-in was recorded on.
 */
export function signInTime(
  written: string,
  wall: { date?: string; time?: string; timeZone?: string } | undefined,
  prefs: Prefs = pick(appearanceNow()),
): string {
  if (atDefaults(prefs) || !wall?.date || !wall.time) return written
  const at = zonedInstant(wall.date, wall.time, wall.timeZone ?? TENANT_TZ)
  if (!at) return written
  const zone = zoneOf(prefs.timeZone)
  const clock = formatClock(at, zone, prefs.clock)
  /* "Tue 9:14 am" in the screen's own shape, or under Exact "24 Nov 2026, 9:14 am" as the change log writes it. */
  return prefs.times === 'exact' ? `${formatDate(at, zone, prefs.dateFormat)}, ${clock}` : `${formatWeekday(at, zone)} ${clock}`
}

/** A change's time (the policy change log): "2 h ago" as today, or under Exact the date and the clock in the chosen zone. */
export function changeTime(atIso: string, now: Date, prefs: Prefs = pick(appearanceNow())): string {
  if (prefs.times !== 'exact') return relativeTime(atIso, now)
  const at = new Date(atIso)
  if (Number.isNaN(at.getTime())) return relativeTime(atIso, now)
  const zone = zoneOf(prefs.timeZone)
  return `${formatDate(at, zone, prefs.dateFormat)}, ${formatClock(at, zone, prefs.clock)}`
}

/** The clock now, in the chosen zone (the Dashboard's Updated time). */
export const clockNow = (now: Date = new Date(), prefs: Prefs = pick(appearanceNow())): string =>
  formatClock(now, zoneOf(prefs.timeZone), prefs.clock)

/** An hour of the day as an axis label: "06" on the 24-hour clock, "6 am" on the 12-hour one. */
export function hourLabel(hour: number, clock: Clock = appearanceNow().clock): string {
  if (clock === '24') return String(hour).padStart(2, '0')
  const h = ((hour % 24) + 24) % 24
  return `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`
}

/** Days given Monday first, put in the week's order: Sunday first when the week starts on Sunday. */
export function inWeekOrder<T>(mondayFirst: readonly T[], start: WeekStart = appearanceNow().weekStart): T[] {
  return start === 'sun' && mondayFirst.length === 7 ? [mondayFirst[6], ...mondayFirst.slice(0, 6)] : [...mondayFirst]
}
