import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion, type Variants } from 'motion/react'

import './composed-art.css'
import { BoardArt } from './board-art'
import { WIDGETS, kindOf, type WidgetId } from './catalog'
import { allCells, type Cell, type Row } from './layout'
import type { ThemeId } from './themes'
import { WidgetBody } from './widgets'

/* -----------------------------------------------------------------------------
   A layout card's picture as real widgets on the layout's skeleton (rollout `layoutBoardArt`, Design only; owner,
   10 Dec 2026, on the mini board: "I want something real, with real dashboard widgets combined together, but with a
   skeleton … cartoonish things don't go well … a mix of realism and amazing").

   Behind: the layout's first screen as a faint skeleton, tilted back in perspective. In front: the two widgets that
   say what the layout is for, drawn as themselves (`WidgetBody` preview: the board's own numbers and colours, inert):
   the main one, and a stat card overlapping its corner. Pointed at or focused, the two lift apart and the skeleton's
   tiles land in reading order; at rest the picture is finished. Reduced motion: still.
   -------------------------------------------------------------------------- */

type Pair = { main: WidgetId; stat: WidgetId }

/** The two widgets each layout is for: its main one and the number beside it. */
const PAIRS: Record<string, Pair> = {
  overview: { main: 'sign-ins', stat: 'blocked-total' },
  executive: { main: 'identity-score', stat: 'mfa' },
  threats: { main: 'blocked', stat: 'success-rate' },
  'mfa-rollout': { main: 'methods', stat: 'mfa' },
  migration: { main: 'health', stat: 'active-policies' },
  coverage: { main: 'apps-without', stat: 'active-policies' },
  lifecycle: { main: 'registrations', stat: 'directory' },
  partners: { main: 'expiring', stat: 'user-types' },
  'help-desk': { main: 'check', stat: 'blocked-total' },
  service: { main: 'connections', stat: 'success-rate' },
  audit: { main: 'changes', stat: 'mfa' },
  'first-steps': { main: 'setup', stat: 'directory' },
}

/** The picture's room on the card. */
const ART_W = 318
const ART_H = 168

/** A widget is drawn at a working size, then scaled; the main one larger than the stat. */
function drawn(widget: WidgetId, main: boolean): { w: number; h: number; s: number } {
  const m = WIDGETS[widget]
  /* A stat at its own board height, so its comparison line is whole. */
  if (!main) return { w: 224, h: 168, s: 0.58 }
  const w = Math.min(440, Math.max(300, m.w * 79 + (m.w - 1) * 16))
  const h = Math.min(250, Math.max(170, m.h))
  return { w, h, s: Math.min(0.66, 236 / w, 150 / h) }
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]
const mainMove: Variants = {
  rest: { x: 0, y: 0, transition: { duration: 0.35, ease: EASE } },
  hot: { x: -4, y: -4, transition: { duration: 0.45, ease: EASE } },
}
const statMove: Variants = {
  rest: { x: 0, y: 0, transition: { duration: 0.35, ease: EASE } },
  hot: { x: 6, y: -8, transition: { duration: 0.45, delay: 0.05, ease: EASE } },
}

/** The cell the layout holds for a widget, so its view and pick come along; one of its own if the layout lacks it. */
function cellFor(cells: readonly Cell[], widget: WidgetId): Pick<Cell, 'widget' | 'view' | 'pick'> {
  return cells.find((c) => c.widget === widget) ?? { widget }
}

function Piece({ tile, main, seen }: { tile: Pick<Cell, 'widget' | 'view' | 'pick'>; main: boolean; seen: boolean }) {
  const d = drawn(tile.widget, main)
  const kind = kindOf(tile)
  return (
    <span className="cart__piece" style={{ width: d.w * d.s, height: d.h * d.s }}>
      <span className="cart__scale" style={{ width: d.w, height: d.h, ['--s' as string]: d.s } as CSSProperties} inert>
        <span className={`bdash-tile__card wlive__card cart__card is-${kind}`}>{seen && <WidgetBody tile={tile} range="7d" preview />}</span>
      </span>
    </span>
  )
}

export function ComposedArt({ id, rows, name, theme, hot }: { id: string; rows: readonly Row[]; name: string; theme?: ThemeId; hot: boolean }) {
  const box = useRef<HTMLSpanElement>(null)
  const [seen, setSeen] = useState(false)
  const still = useReducedMotion()

  /* Drawn once its card comes near the view; never undrawn. */
  useEffect(() => {
    const el = box.current
    if (!el || seen) return
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true)
      return
    }
    const io = new IntersectionObserver((hits) => hits.some((h) => h.isIntersecting) && setSeen(true), { rootMargin: '240px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])

  const cells = allCells(rows)
  if (cells.length === 0) return <BoardArt id={id} rows={rows} name={name} />

  const pair: Pair = PAIRS[id] ?? { main: cells[0].widget, stat: (cells.find((c) => WIDGETS[c.widget].kind === 'stat') ?? cells[1] ?? cells[0]).widget }
  const main = cellFor(cells, pair.main)
  const stat = cellFor(cells, pair.stat)
  const label = `${name}: ${WIDGETS[main.widget].name} and ${WIDGETS[stat.widget].name}, on the layout`

  return (
    <motion.span
      ref={box}
      className="cart bdash-vars"
      data-dash-theme={theme ?? 'mono'}
      role="img"
      aria-label={label}
      style={{ width: ART_W, height: ART_H }}
      initial={false}
      animate={hot && !still ? 'hot' : 'rest'}
    >
      <span className="cart__stage" aria-hidden>
        <BoardArt id={id} rows={rows} name={name} ghost />
      </span>
      <motion.span className="cart__main" variants={mainMove} aria-hidden>
        <Piece tile={main} main seen={seen} />
      </motion.span>
      <motion.span className="cart__stat" variants={statMove} aria-hidden>
        <Piece tile={stat} main={false} seen={seen} />
      </motion.span>
    </motion.span>
  )
}
