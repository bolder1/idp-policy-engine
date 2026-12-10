import { Plus } from 'lucide-react'

import './board-art.css'
import { WIDGETS, kindOf, type WidgetId } from './catalog'
import type { Row } from './layout'
import { Thumb } from './thumbs'

/* -----------------------------------------------------------------------------
   A layout card's picture as a mini board (rollout `layoutBoardArt`, Design only; owner, 10 Dec 2026, picked
   direction B: "the layout's real shape, one widget picked out"). The layout's first screen in proportion, each
   widget a plain tile with the kind of content it holds, and the one widget that says what the layout is for drawn in
   the shelf's colour (`--tpl`) with its name at 12px. Pointed at or focused, the tiles land in reading order and the
   picked one lands last (board-art.css); with reduced motion nothing moves.
   -------------------------------------------------------------------------- */

/** The widget each layout is for. A layout not listed, or a tenant's own, picks its first widget. */
const FOCUS: Record<string, WidgetId> = {
  overview: 'sign-ins',
  executive: 'identity-score',
  threats: 'blocked',
  'mfa-rollout': 'methods',
  migration: 'migration',
  coverage: 'apps-without',
  lifecycle: 'registrations',
  partners: 'expiring',
  'help-desk': 'check',
  service: 'connections',
  audit: 'changes',
  'first-steps': 'setup',
}

/** The board's width in the console, and the picture's: tiles keep the board's proportions. */
const BOARD_W = 1126
const PIC_W = 300
const PIC_H = 156
const SCALE = PIC_W / BOARD_W
const GAP = 4
/** A tile shorter than this has no room for its name: the picked one is never drawn smaller. */
const MIN_H = 18
/** A row starts only if this much of it shows: room for the picked widget's name. */
const PEEK = 28

/** `ghost`: the skeleton under the composed picture (composed-art.tsx): no widget picked out, no name. */
export function BoardArt({ id, rows, name, ghost = false }: { id: string; rows: readonly Row[]; name: string; ghost?: boolean }) {
  /* The first screen: rows while they start inside the picture. The last may run off its bottom edge, as the board
     runs past the window, so every card's board is the same height. */
  const want = FOCUS[id]
  const placed = rows.map((row) => ({ row, h: Math.max(MIN_H, Math.round(row.height * SCALE)), top: 0 }))
  placed.reduce((top, p) => ((p.top = top), top + p.h + GAP), 0)
  /* A picked widget below the cut: the board scrolls up just far enough to show it whole, as the window would. */
  const at = placed.find((p) => p.row.columns.some((c) => c.cells.some((x) => x.widget === want)))
  const pan = at ? Math.max(0, Math.min(at.top, at.top + at.h - PIC_H)) : 0
  const shown = placed.filter((p, i) => i === 0 || p.top <= pan + PIC_H - PEEK)
  const cells = shown.flatMap(({ row }) => row.columns.flatMap((c) => c.cells))
  const focus = ghost ? undefined : (cells.find((c) => c.widget === want)?.widget ?? cells[0]?.widget)
  const label = cells.length === 0 ? `${name}: an empty board` : `${name}: ${focus ? WIDGETS[focus].name : ''} and the layout around it`

  if (cells.length === 0) {
    return (
      <span className="bart is-blank" role="img" aria-label={label}>
        {[0, 1, 2].map((i) => (
          <span key={i} className="bart__slot" style={{ ['--i' as string]: i }}>
            {i === 0 && <Plus className="bart__plus" size={18} strokeWidth={2} aria-hidden />}
          </span>
        ))}
      </span>
    )
  }

  let n = 0
  return (
    <span className={`bart${ghost ? ' is-ghost' : ''}`} role={ghost ? undefined : 'img'} aria-label={ghost ? undefined : label}>
      <span className="bart__pan" style={{ marginTop: ghost ? 0 : -pan }}>
      {shown.map(({ row, h }) => (
        <span key={row.id} className="bart__row" style={{ height: h }}>
          {row.columns.map((col, j) => {
            /* The name hangs toward the board's middle, so a tile on the right lets it run left over its neighbours. */
            const start = row.columns.slice(0, j).reduce((s, c) => s + c.span, 0)
            const side = start + col.span / 2 > 6 ? ' is-end' : ''
            return (
            <span key={col.id} className="bart__col" style={{ flexGrow: col.span }}>
              {col.cells.map((cell) => {
                const on = cell.widget === focus
                return (
                  <span key={cell.id} className={`bart__tile${on ? ' is-focus' + side : ''}`} style={{ flexGrow: cell.weight ?? 1, ['--i' as string]: n++ }}>
                    {on && <span className="bart__name">{WIDGETS[cell.widget].name}</span>}
                    <span className="bart__thumb">
                      <Thumb kind={kindOf(cell)} />
                    </span>
                  </span>
                )
              })}
            </span>
            )
          })}
        </span>
      ))}
      </span>
    </span>
  )
}
