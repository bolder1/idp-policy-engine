import type { Report } from './model'

/* A report's schedule in words (rollout.ts dashboardReport): the email dialog's preview, its toast and the menu. */

export const WEEKDAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** "1st", "22nd", "28th". */
export function ordinal(n: number): string {
  const s = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'
  return `${n}${s}`
}

/** "Every Monday at 09:00": a schedule in a few words. */
export function whenSaid(r: Pick<Report, 'every' | 'day' | 'time'>): string {
  if (r.every === 'day') return `Every day at ${r.time}`
  if (r.every === 'week') return `Every ${WEEKDAY[(r.day - 1 + 7) % 7]} at ${r.time}`
  return `On the ${ordinal(r.day)} of each month at ${r.time}`
}

/** The menu's short word for how often: "Weekly". */
export const EVERY_WORD: Record<Report['every'], string> = { day: 'Daily', week: 'Weekly', month: 'Monthly' }
