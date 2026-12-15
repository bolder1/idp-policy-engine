import { HIDE_CHECKS } from '../tester'
import { shows } from '../rollout'
import { WIDGET_IDS, type WidgetId } from './catalog'
import { BASE, BASE_WIDGETS, OPS_WIDGETS, PHASE1_WIDGETS } from './base'
import { allCells, removeCell, type Row } from './layout'

/* Widgets a line doesn't get. Dev handoff has no Check access anywhere (rollout.ts activityAndChecks, owner 23 Nov
   2026: "hide check access completely"), so its widget leaves the library, the Add here list and any board or layout
   that holds it. Tester keeps what it had: it changes only on the owner's check. */
/* The round 2 widgets (rollout.ts dashboardMoreWidgets) reach only the lines that have them: elsewhere they are withheld
   the same way, out of the library and off any board or layout. */
const MORE: WidgetId[] = ['identity-score', 'attacks', 'lockouts', 'map']
/* The phase 1 base (base.ts) offers its own widgets and nothing else. Elsewhere its four new widgets reach only the lines
   that have them (rollout.ts dashboardPhase1Widgets). */
const WITHHELD: ReadonlySet<WidgetId> = BASE
  ? new Set<WidgetId>(WIDGET_IDS.filter((w) => !BASE_WIDGETS.has(w) || (OPS_WIDGETS.includes(w) && !shows('dashboardOpsWidgets'))))
  : new Set<WidgetId>([
      ...(HIDE_CHECKS ? (['check'] as WidgetId[]) : []),
      ...(shows('dashboardMoreWidgets') ? [] : MORE),
      ...(shows('dashboardAttention') ? [] : (['attention'] as WidgetId[])),
      ...(shows('dashboardPhase1Widgets') ? [] : PHASE1_WIDGETS),
      ...(shows('dashboardOpsWidgets') ? [] : OPS_WIDGETS),
    ])

export const offered = (w: WidgetId): boolean => !WITHHELD.has(w)

/** The board without the withheld widgets. Each goes as a delete would, so its row closes up rather than leave a gap. */
export function withoutWithheld<R extends readonly Row[]>(rows: R): R {
  if (!WITHHELD.size) return rows
  const gone = allCells(rows).filter((c) => WITHHELD.has(c.widget))
  if (!gone.length) return rows
  return gone.reduce<Row[]>((left, c) => removeCell(left, c.id), [...rows]) as unknown as R
}
