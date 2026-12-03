import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { WIDGETS, kindOf, type WidgetId } from './catalog'
import { geometry } from './geometry'
import { allCells, type Row } from './layout'
import type { ThemeId } from './themes'
import { WidgetBody } from './widgets'

/* -----------------------------------------------------------------------------
   A widget's picture in Add widgets, and a layout's in Layouts: the widget
   itself (rollout.ts dashboardPictures, dashboardUseCases; owner, 2 Dec 2026:
   "for the widget, I need better illustrations").

   One widget, whole, in the middle of a quiet canvas (owner, the same day, on
   the first round's layered pictures: "very busy … cannot even focus on
   anything … the background looks like something is hidden … make it
   simplified"). It is drawn at a compact size, so a list shows a few rows and
   a chart a few bars, then scaled to sit inside the canvas with room around
   it: nothing behind it, nothing cut off. Pointed at, it lifts a little.

   The widget is drawn as a picture (`preview`): inert, finished, never orange,
   with the board's own numbers and colours. It is drawn only once its card
   comes near the view, so a library of forty costs what the first shelf costs.
   -------------------------------------------------------------------------- */

/** A board column at the width the board is usually seen at (1440px window): 79px, and the 16px gap between. */
const COL = 79
const GAP = 16
/** The room left around the widget, so it never touches the canvas's edge. */
const INSET = 20

/** The compact size a widget is drawn at for its picture: its own width on the board, kept small enough to read whole. */
function compact(widget: WidgetId): { w: number; h: number } {
  const m = WIDGETS[widget]
  const w = m.w * COL + (m.w - 1) * GAP
  return { w: Math.min(420, Math.max(260, w)), h: Math.min(260, Math.max(150, m.h)) }
}

/** Where the widget sits in a canvas `width` × `height`, scaled to fit whole and centred. Pure, so a test can pin it. */
function placeIn(widget: WidgetId, width: number, height: number): { left: number; top: number; scale: number; w: number; h: number } {
  const { w, h } = compact(widget)
  const scale = Math.min(1, (width - INSET * 2) / w, (height - INSET * 2) / h)
  return { left: (width - w * scale) / 2, top: (height - h * scale) / 2, scale, w, h }
}

function LivePictureIn({ widget, theme }: { widget: WidgetId; theme?: ThemeId }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [seen, setSeen] = useState(false)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = () => setSize((s) => (s && s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* Drawn once its card is near the view; never undrawn, so scrolling back up costs nothing. */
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

  const kind = WIDGETS[widget].kind
  const at = size ? placeIn(widget, size.w, size.h) : null

  return (
    <div ref={box} className={`wlive bdash-vars is-${kind}`} data-dash-theme={theme ?? 'mono'} aria-hidden>
      {at && (
        <div className="wlive__tile" style={{ left: at.left, top: at.top, width: at.w, height: at.h, ['--s' as string]: at.scale } as CSSProperties} inert>
          <div className={`bdash-tile__card wlive__card is-${kind}`}>{seen && <WidgetBody tile={{ widget }} range="7d" preview />}</div>
        </div>
      )}
    </div>
  )
}

/** A widget's picture: the widget itself, whole, on a quiet canvas. */
export const LivePicture = memo(LivePictureIn)

/* ---- a layout's picture (rollout.ts dashboardUseCases) ----------------------------------------------------------------
   A layout is a dashboard, so its picture is one (owner, 2 Dec 2026, on a layout card showing one widget: "this feels
   like a widget, not a dashboard"): the layout's first screen, its real widgets in their places, drawn on a board as
   wide as the board and scaled down to sit whole on the canvas, like a screenshot. Whole rows only, so nothing is cut;
   no frame around it and nothing laid over it. */

/** The board's width at a 1440px window: a layout is drawn at it, then scaled. */
const BOARD_W = 1126
/** The most of a board a card shows: the first rows up to about a screen's height. */
const FIRST_SCREEN = 760

function LayoutPictureIn({ rows, theme }: { rows: readonly Row[]; theme?: ThemeId }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [seen, setSeen] = useState(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = () => setSize((s) => (s && s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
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

  /* The first rows that make a screen: at least one, and whole rows only. */
  const first = useMemo(() => {
    const out: Row[] = []
    let used = 0
    for (const r of rows) {
      if (out.length && used + r.height > FIRST_SCREEN) break
      out.push(r)
      used += r.height + GAP
    }
    return out
  }, [rows])
  const geo = useMemo(() => geometry(first, BOARD_W, false), [first])
  const cells = useMemo(() => allCells(first), [first])
  const scale = size && geo.height ? Math.min((size.w - INSET * 2) / BOARD_W, (size.h - INSET * 2) / geo.height) : 0

  return (
    <div ref={box} className="wlive wlive--board bdash-vars" data-dash-theme={theme ?? 'mono'} aria-hidden>
      {size && scale > 0 && (
        <div
          className="wlive__board"
          style={{ left: (size.w - BOARD_W * scale) / 2, top: (size.h - geo.height * scale) / 2, width: BOARD_W, height: geo.height, ['--s' as string]: scale } as CSSProperties}
          inert
        >
          {cells.map((c) => {
            const b = geo.cells[c.id]
            return (
              b && (
                <div key={c.id} className="wlive__slot" style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
                  <div className={`bdash-tile__card wlive__card is-${kindOf(c)}`}>{seen && <WidgetBody tile={c} range="7d" preview />}</div>
                </div>
              )
            )
          })}
        </div>
      )}
    </div>
  )
}

/** A layout's picture: its first screen, drawn with its own widgets. */
export const LayoutPicture = memo(LayoutPictureIn)
