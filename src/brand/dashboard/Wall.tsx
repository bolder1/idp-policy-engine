import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, Minimize2 } from 'lucide-react'
import { Button, IconButton, Toggle } from '../kit'
import { appRoot } from '../dialog-chrome'
import { clockNow } from '../region-time'
import { useBrand } from '../store'
import { kindOf } from './catalog'
import { geometry } from './geometry'
import { allCells, type Row } from './layout'
import { setLive, useLive } from './live'
import type { Board, Range } from './model'
import { DASHBOARD_THEMES } from './phase'
import { weekRowsOf } from './sources'
import { WidgetBody } from './widgets'
import { withoutWithheld } from './withheld'

/* -----------------------------------------------------------------------------
   Wall mode (rollout.ts dashboardWall; owner, 3 Dec 2026: "Yes, Round 3"): a
   dashboard on the whole window, for a screen on a wall or a room watching a
   demo. Opened from the dashboard's ⋮.

   · The board, read only but live: every widget draws and moves as it does on
     the board, and Live is on while the wall is (it goes off again on the way
     out if the wall turned it on).
   · A strip across the top (the dashboard's name, when it last read its
     numbers, the way between dashboards, Rotate and Exit) that hides once the
     mouse rests, and comes back when it moves.
   · A board taller than the window scrolls slowly down, rests, and starts
     again from the top; with Rotate on, the next dashboard follows instead.
     Reduced motion: no scroll, and the next dashboard comes without a fade.
   · Escape, or leaving the browser's full screen, closes it.

   Turning between dashboards here never changes which one the page shows.
   -------------------------------------------------------------------------- */

/** How long the top and the foot of a board rest before it moves on. */
const REST_MS = 4000
/** How fast a tall board scrolls, in pixels a second: slow enough to read as it goes. */
const SCROLL_PX_S = 26
/** How long a board that fits the window stays before Rotate turns to the next. */
const STAY_MS = 30_000
/** How long the strip stays after the mouse last moved. */
const STRIP_MS = 2600

export function Wall({ open, boards, start, range, onClose }: { open: boolean; boards: readonly Board[]; start: string; range: Range; onClose: () => void }) {
  const store = useBrand()
  const live = useLive()
  const still = useReducedMotion() === true
  const [at, setAt] = useState(0)
  const [rotate, setRotate] = useState(false)
  const [awake, setAwake] = useState(true)
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const storeNow = useRef(store)
  storeNow.current = store
  const close = useRef(onClose)
  close.current = onClose

  /* Opening: the dashboard it was opened from, Live on, the browser's full screen where it is allowed. */
  useEffect(() => {
    if (!open) return
    setAt(Math.max(0, boards.findIndex((b) => b.id === start)))
    const turnedOn = !live.on
    if (turnedOn) setLive(true, () => weekRowsOf(storeNow.current))
    const el = root.current
    el?.requestFullscreen?.().catch(() => {})
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
    }
    const left = () => {
      if (!document.fullscreenElement) close.current()
    }
    window.addEventListener('keydown', key)
    document.addEventListener('fullscreenchange', left)
    return () => {
      window.removeEventListener('keydown', key)
      document.removeEventListener('fullscreenchange', left)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
      if (turnedOn) setLive(false, () => [])
    }
    // Opening reads the boards and Live as they are at that moment; later changes do not reopen it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  /* The strip: shown while the mouse moves, hidden once it rests. */
  useEffect(() => {
    if (!open || !awake) return
    const t = window.setTimeout(() => setAwake(false), STRIP_MS)
    return () => window.clearTimeout(t)
  }, [open, awake])

  const board = boards[at] ?? boards[0]
  const next = useCallback((step: number) => setAt((i) => (boards.length ? (i + step + boards.length) % boards.length : 0)), [boards.length])

  /* The slow scroll of a tall board, and Rotate's turn to the next one. Read off the page each frame, so a board that
     grows (a widget that loads) is followed. A wheel or a drag of the scrollbar pauses it for a while. */
  useEffect(() => {
    const el = stage.current
    if (!open || !el) return
    el.scrollTop = 0
    /* Where the scroll is, kept to the fraction: a frame moves under half a pixel, and the browser rounds scrollTop to
       whole pixels, so adding to scrollTop itself lost most frames. */
    let pos = 0
    let frame = 0
    let phase: 'rest-top' | 'down' | 'rest-foot' = 'rest-top'
    let since = performance.now()
    let paused = 0
    let last = since
    const tick = (now: number) => {
      const dt = now - last
      last = now
      const room = el.scrollHeight - el.clientHeight
      if (now < paused) {
        since = now
        pos = el.scrollTop
      } else if (room <= 2) {
        if (rotate && boards.length > 1 && now - since > STAY_MS) {
          next(1)
          return
        }
      } else if (phase === 'rest-top') {
        if (!still && now - since > REST_MS) phase = 'down'
        else if (still && rotate && boards.length > 1 && now - since > STAY_MS) {
          next(1)
          return
        }
      } else if (phase === 'down') {
        pos = Math.min(room, pos + (SCROLL_PX_S * dt) / 1000)
        el.scrollTop = pos
        if (pos >= room - 1) {
          phase = 'rest-foot'
          since = now
        }
      } else if (now - since > REST_MS) {
        if (rotate && boards.length > 1) {
          next(1)
          return
        }
        el.scrollTop = 0
        pos = 0
        phase = 'rest-top'
        since = now
      }
      frame = requestAnimationFrame(tick)
    }
    const hold = () => (paused = performance.now() + 8000)
    el.addEventListener('wheel', hold, { passive: true })
    el.addEventListener('pointerdown', hold)
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('wheel', hold)
      el.removeEventListener('pointerdown', hold)
    }
  }, [open, at, rotate, still, boards.length, next])

  const tree = (
    <AnimatePresence>
      {open && board && (
        <motion.div
          ref={root}
          className={`wall${awake ? ' is-awake' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={`${board.name}, wall mode`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: still ? 0 : 0.2 }}
          onPointerMove={() => setAwake(true)}
        >
          <header className="wall__strip" onPointerEnter={() => setAwake(true)}>
            <div className="wall__name">
              <h2>{board.name}</h2>
              {live.on && live.at && <span className="wall__live">{`Live · updated ${clockNow(live.at)}`}</span>}
            </div>
            <div className="wall__tools">
              {boards.length > 1 && (
                <>
                  <IconButton icon={ChevronLeft} label="Previous dashboard" tone="ghost" onClick={() => next(-1)} />
                  <IconButton icon={ChevronRight} label="Next dashboard" tone="ghost" onClick={() => next(1)} />
                  <span className="wall__rotate">
                    <Toggle size="sm" checked={rotate} label="Rotate" onChange={setRotate} />
                    <span aria-hidden>Rotate</span>
                  </span>
                </>
              )}
              <Button variant="neutral" icon={Minimize2} onClick={onClose}>
                Exit
              </Button>
            </div>
          </header>
          <div className="wall__stage" ref={stage}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={board.id}
                className="wall__board"
                initial={still ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={still ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                <WallBoard rows={board.rows} range={range} theme={DASHBOARD_THEMES ? board.theme : 'mono'} />
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
  return typeof document === 'undefined' ? tree : createPortal(tree, appRoot())
}

/** A board drawn read only, live: every widget in its place from the board's own geometry, as wide as the window. */
function WallBoard({ rows, range, theme }: { rows: readonly Row[]; range: Range; theme: string }) {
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
  const shown = useMemo(() => withoutWithheld(rows as Row[]), [rows])
  const geo = useMemo(() => geometry(shown, width, false), [shown, width])
  const cells = useMemo(() => allCells(shown), [shown])
  return (
    <div ref={box} className="wall__grid bdash-vars" data-dash-theme={theme} style={{ height: geo.height } as CSSProperties}>
      {width > 0 &&
        cells.map((c) => {
          const b = geo.cells[c.id]
          return (
            b && (
              <div key={c.id} className={`wall__slot bdash-tile is-${kindOf(c)}`} style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
                <div className="bdash-tile__card">
                  <WidgetBody tile={c} range={range} />
                </div>
              </div>
            )
          )
        })}
    </div>
  )
}
