import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Eye, LayoutGrid } from 'lucide-react'
import { kindOf } from './catalog'
import { geometry } from './geometry'
import { allCells, fromSpecs } from './layout'
import type { DashTemplate } from './model'
import type { ThemeId } from './themes'
import { WidgetBody } from './widgets'
import { withoutWithheld } from './withheld'

/* -----------------------------------------------------------------------------
   A layout before it is used (rollout.ts dashboardUseCases; owner, 2 Dec 2026:
   a preview before a layout replaces the board). The template store's own
   preview (create/TemplateDetail.tsx): the popup's header says the name with
   Back beside it, the canvas shows the thing with a Preview chip on it, and a
   sticky foot holds the one button.

   The canvas is the layout drawn on this tenant: every widget at its place and
   size on a board as wide as the board, with the board's numbers, scaled to
   the popup. The widgets arrive one after another, in reading order, the way
   the board fills when the layout is used.
   -------------------------------------------------------------------------- */

/** The board's width at a 1440px window: the preview is drawn at it, then scaled. */
const BOARD_W = 1126

export function LayoutPreview({ t, theme }: { t: DashTemplate; theme?: ThemeId }) {
  const still = useReducedMotion() === true
  const rows = useMemo(() => withoutWithheld(fromSpecs(t.rows)), [t])
  const cells = useMemo(() => allCells(rows), [rows])
  const geo = useMemo(() => geometry(rows, BOARD_W, false), [rows])
  /* The width the board has to fit: the fitting box's own, inside the canvas's padding. */
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = () => setWidth(el.clientWidth)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const scale = width ? Math.min(1, width / BOARD_W) : 0

  return (
    <div className="bdash-preview bdash-vars" data-dash-theme={theme ?? 'mono'}>
      <span className="bdetail__chip">
        <Eye size={14} strokeWidth={2} aria-hidden />
        Preview
      </span>
      <div ref={box} className="bdash-preview__fit" />
      {cells.length === 0 ? (
        <div className="bdash-preview__empty">
          <LayoutGrid size={22} strokeWidth={1.6} aria-hidden />
          <span>An empty dashboard</span>
        </div>
      ) : (
        scale > 0 && (
          <div className="bdash-preview__frame" style={{ height: geo.height * scale }} aria-hidden>
            <div className="bdash-preview__board" style={{ width: BOARD_W, height: geo.height, ['--s' as string]: scale } as CSSProperties} inert>
              {cells.map((c, i) => {
                const b = geo.cells[c.id]
                if (!b) return null
                return (
                  /* The wrapper places the widget; the motion element inside it only fades and rises, so Motion's own
                     transform never meets a CSS one (CLAUDE.md). */
                  <div key={c.id} className="bdash-preview__slot" style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
                    <motion.div
                      className={`bdash-tile__card bdash-preview__card is-${kindOf(c)}`}
                      initial={still ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.28, delay: still ? 0 : Math.min(i, 14) * 0.04, ease: [0.2, 0, 0, 1] }}
                    >
                      <WidgetBody tile={c} range="7d" preview />
                    </motion.div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      )}
    </div>
  )
}
