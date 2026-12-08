import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, CircleHelp, Eye, LayoutGrid } from 'lucide-react'
import { appRoot } from '../dialog-chrome'
import { Button, IconButton } from '../kit'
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

/* -----------------------------------------------------------------------------
   The preview on the whole window (rollout.ts layoutPreviewFull; owner, 3 Dec
   2026: "a full preview with scroll"). The layout at the size it will have on
   this board, not scaled: the board's own width when there is one, the
   window's when there is not. It scrolls under a bar that keeps Back, the
   name and the one button in reach. The gallery stays open under it (Market
   `covered`), so Back and Escape land on the card it came from.
   -------------------------------------------------------------------------- */

/** The board's width on the page: the preview is drawn at it. 0 when no board is on the page. */
const boardWidth = (): number => (typeof document === 'undefined' ? 0 : (document.querySelector<HTMLElement>('.bdash-board')?.clientWidth ?? 0))

export function FullPreview({
  t,
  hue,
  theme,
  go,
  by,
  onBack,
  onUse,
}: {
  t: DashTemplate | null
  /** The layout's colour in the gallery (Gallery.tsx hueOf), for the marks beside what it answers. */
  hue: string
  theme?: ThemeId
  /** The button's words: Use this layout, or Create dashboard. */
  go: string
  /** A line beside the button: what using it does, if it says anything. */
  by: string
  onBack: () => void
  onUse: (t: DashTemplate) => void
}) {
  const still = useReducedMotion() === true
  const root = useRef<HTMLDivElement>(null)
  const back = useRef(onBack)
  back.current = onBack
  const open = t?.id ?? null

  /* Focus comes in as it opens and goes back to the card's Preview as it closes; Escape goes back. */
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    const frame = requestAnimationFrame(() => root.current?.focus({ preventScroll: true }))
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      back.current()
    }
    window.addEventListener('keydown', key, true)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', key, true)
      /* The gallery under it is inert until this commit lands, so focus goes back on the next frame. */
      requestAnimationFrame(() => before?.focus?.({ preventScroll: true }))
    }
  }, [open])

  const tree = (
    <AnimatePresence>
      {t && (
        <motion.div
          key={t.id}
          ref={root}
          tabIndex={-1}
          className={`bdash-full is-cat-${hue}`}
          role="dialog"
          aria-modal="true"
          aria-label={`${t.name}, preview`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: still ? 0 : 0.18 }}
        >
          <header className="bdash-full__bar">
            <IconButton icon={ArrowLeft} label="Back to layouts" onClick={onBack} />
            <div className="bdash-full__words">
              <div className="bdash-full__title">
                <h2 className="bdash-full__name">{t.name}</h2>
                {/* The store's Preview chip, amber: a state, not a label (create.css .bdetail__chip). */}
                <span className="bdash-full__chip">
                  <Eye size={14} strokeWidth={2} aria-hidden />
                  Preview
                </span>
              </div>
              <p className="bdash-full__blurb">{t.blurb}</p>
            </div>
            <div className="bdash-full__go">
              {by && <span className="bdash-full__by">{by}</span>}
              <Button variant="brand" onClick={() => onUse(t)}>
                {go}
              </Button>
            </div>
          </header>
          <FullBody t={t} theme={theme} still={still} />
        </motion.div>
      )}
    </AnimatePresence>
  )
  return typeof document === 'undefined' ? tree : createPortal(tree, appRoot())
}

/** What the layout answers, then its board at the board's own width. */
function FullBody({ t, theme, still }: { t: DashTemplate; theme?: ThemeId; still: boolean }) {
  const rows = useMemo(() => withoutWithheld(fromSpecs(t.rows)), [t])
  const cells = useMemo(() => allCells(rows), [rows])
  /* The board's width is read once, as the preview opens: the page under it does not change while it is open. */
  const [real] = useState(boardWidth)
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = () => setRoom(el.clientWidth)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const width = room > 0 ? Math.min(room, real || room) : 0
  /* Narrow, the board puts each widget under the one before (Board.tsx); so does its preview. */
  const stacked = width > 0 && width < 720
  const geo = useMemo(() => geometry(rows, width, stacked), [rows, width, stacked])

  return (
    <div className="bdash-full__scroll">
      <div ref={box} className="bdash-full__room">
        <div className="bdash-full__page" style={width ? { width } : undefined}>
          {t.answers && t.answers.length > 0 && (
            <ul className="bdash-answers bdash-full__answers" aria-label="What it answers">
              {t.answers.map((a) => (
                <li key={a}>
                  <CircleHelp size={15} strokeWidth={1.9} aria-hidden />
                  {a}
                </li>
              ))}
            </ul>
          )}
          {cells.length === 0 ? (
            <div className="bdash-preview__empty">
              <LayoutGrid size={22} strokeWidth={1.6} aria-hidden />
              <span>An empty dashboard</span>
            </div>
          ) : (
            width > 0 && (
              <div className="bdash-full__board bdash-vars" data-dash-theme={theme ?? 'mono'} style={{ height: geo.height }} inert>
                {cells.map((c, i) => {
                  const b = geo.cells[c.id]
                  if (!b) return null
                  return (
                    /* The tile places the widget; the card inside it only fades and rises (Motion owns its transform). */
                    <div key={c.id} className={`bdash-tile bdash-full__slot is-${kindOf(c)}`} style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
                      <motion.div
                        className="bdash-tile__card"
                        initial={still ? false : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: still ? 0 : 0.08 + Math.min(i, 14) * 0.05, ease: [0.2, 0, 0, 1] }}
                      >
                        <WidgetBody tile={c} range="7d" preview />
                      </motion.div>
                    </div>
                  )
                })}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}
