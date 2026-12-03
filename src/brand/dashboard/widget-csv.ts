import { useBrand } from '../store'
import { activityCsv, changesCsv, csvField } from '../screens/sign-in-tests/activity'
import { DENY_REASON_WORD } from '../screens/testing/deny-reason'
import type { Range, WidgetId } from './model'
import { SERIES_WORD } from './seed'
import { timeAxis, useActivity, useSignIns, useWeek } from './sources'
import { forRange, splitFor } from './week'

/* -----------------------------------------------------------------------------
   Download CSV, from a widget's ⋯ (rollout.ts dashboardTileMenu): the rows a
   widget shows, as a file. Read from the same week the widget reads, the
   board's filter included, so the file says what the widget says. A widget
   with no rows to give (a number, a picture, a form) offers no download.
   -------------------------------------------------------------------------- */

const csvOf = (head: readonly string[], rows: readonly (readonly (string | number)[])[]): string =>
  [head, ...rows].map((r) => r.map((v) => csvField(String(v))).join(',')).join('\r\n')

/** The widgets that have rows to give. */
const GIVES = new Set<WidgetId>(['recent-sign-ins', 'top-apps', 'locations', 'blocked', 'risky-users', 'sign-ins', 'changes'])
export const givesCsv = (w: WidgetId): boolean => GIVES.has(w)

/** A function that builds the widget's CSV, or null when it has none. Read on press, from this render's data. */
export function useWidgetCsv(widget: WidgetId, range: Range): (() => string) | null {
  const store = useBrand()
  const week = useWeek()
  const rows = useActivity()
  const { points, t } = useSignIns(range)
  if (!GIVES.has(widget)) return null
  switch (widget) {
    case 'recent-sign-ins':
      return () => activityCsv(rows)
    case 'changes':
      return () => changesCsv(store.changeLog)
    case 'top-apps':
      return () => csvOf(['App', 'Sign-ins'], splitFor(week.apps, t.all).map((a) => [a.label, a.count]))
    case 'locations':
      return () =>
        csvOf(
          ['Country', 'Sign-ins', 'Blocked'],
          splitFor(week.places, t.all).map((p) => [p.label, p.count, forRange(p.blocked, range)]),
        )
    case 'blocked':
      return () => csvOf(['Reason', 'Blocked sign-ins'], splitFor(week.reasons, t.blocked).map((r) => [DENY_REASON_WORD[r.reason], r.count]))
    case 'risky-users':
      return () => csvOf(['Person', 'Blocked sign-ins', 'Main reason'], week.people.map((p) => [p.label, Math.max(1, forRange(p.blocked, range)), DENY_REASON_WORD[p.reason]]))
    case 'sign-ins': {
      const axis = timeAxis(points, range)
      return () => csvOf(['When', SERIES_WORD.allowed, SERIES_WORD.mfa, SERIES_WORD.blocked], points.map((p, i) => [axis.labels[i], p.allowed, p.mfa, p.blocked]))
    }
    default:
      return null
  }
}

/** Save text as a CSV file: a link to a blob, pressed and let go. */
export function saveCsv(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
