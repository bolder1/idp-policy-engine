import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react'

import { CHECK_CASES } from '../check-cases'
import { EASE_OUT } from '../layouts/focus-shared'
import { CaseGlyphIcon } from './case-glyphs'
import { holdFor, laneOver, onHead, sameLane, SHOWN, type Flight } from './pill-lane'
import './cases.css'

/* -----------------------------------------------------------------------------
   The ghost pill (spec 5 Dec, 2.2 Motion): when a case runs from the Cases view, its card becomes the sign-in pill,
   lands on the canvas's own sign-in head, and fades into it.

   The card (CaseShelf) and the pill carry one layoutId, CASE_LAYOUT_PREFIX + the case's id, so Motion carries the
   card's box into the pill's on the 360 ms spring. What the host does (spec section 7, Integration step 6), in one
   LayoutGroup over the stage:
     - sets `caseId` in the same update that swaps the Cases view for the Answer view, so the card leaves as the pill
       arrives (the card must be drawn when the pill mounts: that is where the morph starts);
     - clears it 360 ms later.

   Where it lands (round 1, J1): the canvas draws its sign-in head (`.bb__start`, classic2-pill.tsx: Focus, Classic v2,
   Basics) a beat after it mounts, well below the stage's top, and a ghost that faded at the top left a blank before
   the head came. So while the ghost is up the lane follows that head, frame by frame, and lies over its box, and the
   pill takes the whole box (`.is-on-head`, cases.css): Motion carries it there, from the card or on from wherever it
   is mid-flight, so it lands the head's own size, in the head's own place. Until a head has been seen the lane waits
   a quarter of the way down the stage, about where Focus draws it, and the head's last place is kept, so a later run
   flies straight to it. The pill keeps its case after the host lets go, and fades only once it is on the head
   (measured each frame: its box on the head's, the head drawn), so it never fades short of it. A lens that draws no
   head (Tree, Depth, Directions) lets the ghost go where it is, WAIT_MS after the host does; none stays up past
   HOLD_MS. The lane's arithmetic and the timings are pill-lane.ts.

   The fade is on a plain wrapper (`.chk-pill-ghost`), never on the pill that carries the layoutId: Motion's shared
   layout writes that pill's opacity back to 1 as its glide settles, which showed it whole for a frame after the fade.

   Decorative and silent (`aria-hidden`): the run that follows says the sign-in. Reduced motion draws nothing at all —
   no morph, and no ghost to fade; the Answer view's own crossfade is the whole change.

   The pill takes the sign-in head's look (board.css `.bb__start`) in tokens. Its words ride in a `layout` child, so
   Motion corrects their scale while the box grows from the card's: the label never stretches.
   -------------------------------------------------------------------------- */

/** The layoutId a case card and its ghost pill share: `CASE_LAYOUT_PREFIX + id`. */
export const CASE_LAYOUT_PREFIX = 'chk-case-'
/** The canvas's own sign-in head, where the ghost lands (classic2-pill.tsx `.bb__start`). */
export const SIGN_IN_HEAD = '.bb__start'

/** The card's box into the pill's, and on to the head (design: a 360 ms spring). */
const MORPH = { type: 'spring', visualDuration: 0.36, bounce: 0.15 } as const
/** The ghost's fade once it is on the head (design: 160 ms). */
const FADE = { duration: 0.16, ease: EASE_OUT } as const

/** The words leave the ghost before it lands, so they never sit over the head's own (round 2): gone by about
 *  two thirds of the morph. */
const LABEL_FADE = { delay: 0.1, duration: 0.14, ease: EASE_OUT } as const

/** A token's length in px as the lane resolves it (`--radius-lg` …), or `fallback` before the lane is drawn. */
function tokenPx(el: HTMLElement | null, token: string, fallback: number): number {
  if (!el || typeof getComputedStyle === 'undefined') return fallback
  const px = Number.parseFloat(getComputedStyle(el).getPropertyValue(token))
  return Number.isFinite(px) ? px : fallback
}

/** The ghost's corners as numbers, so Motion corrects them while the box scales (a CSS radius stretches with it):
 *  the card's (`--radius-lg`) where the flight starts, and a full round on the head's height where it lands. */
function radiiOf(lane: HTMLElement | null, box: CSSProperties | null): { card: number; pill: number } {
  const card = tokenPx(lane, '--radius-lg', 8)
  const height = box && typeof box.height === 'number' ? box.height : 0
  return { card, pill: height > 0 ? height / 2 : tokenPx(lane, '--space-9', 36) / 2 }
}

/** How opaque an element is drawn, its own opacity times each of its parents' up to `stop` (the head fades in). */
function drawnOf(el: HTMLElement, stop: HTMLElement): number {
  let o = 1
  for (let e: HTMLElement | null = el; e && e !== stop; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
  return o
}

/** The ghost of the case that runs, over the stage; null under reduced motion. */
export function PillMorph(p: { caseId: string | null; label: string; reduced: boolean }): JSX.Element | null {
  const { caseId, label, reduced } = p
  const laneRef = useRef<HTMLDivElement | null>(null)
  /* The case flying and its words, kept after the host lets go (it clears `caseId` 360 ms in, its words with it). */
  const [held, setHeld] = useState<{ id: string; label: string } | null>(null)
  /* Where the canvas's head is, in the stage's frame; kept between runs, so the next one flies straight there. */
  const [lane, setLane] = useState<CSSProperties | null>(null)
  /* Where this run's ghost is (`at`: the flight's start): a flight before it says nothing about this one. */
  const [flight, setFlight] = useState<{ at: number; state: Flight }>({ at: -1, state: 'none' })
  const flying = useRef<string | null>(null)
  const upAt = useRef(0)
  const laneNow = useRef<CSSProperties | null>(null)
  const flightNow = useRef<{ at: number; state: Flight }>({ at: -1, state: 'none' })
  const id = caseId ?? held?.id ?? null
  const words = caseId ? label : (held?.label ?? '')

  /* Hold the case the host flies; a new flight starts the clock. */
  useLayoutEffect(() => {
    if (!caseId) return
    if (flying.current !== caseId) {
      flying.current = caseId
      upAt.current = performance.now()
    }
    setHeld({ id: caseId, label })
  }, [caseId, label])

  /* While a ghost is up, follow the head each frame: it comes a beat after the canvas mounts and settles as the canvas
     fits itself, so the ghost lands where the head ends up. Each frame also says whether the ghost is on it yet. */
  useLayoutEffect(() => {
    if (!id || reduced) return
    const own = laneRef.current
    const stage = own?.parentElement
    if (!own || !stage) return
    let raf = 0
    const look = () => {
      const head = stage.querySelector<HTMLElement>(SIGN_IN_HEAD)
      const headBox = head ? head.getBoundingClientRect() : null
      const next = headBox ? laneOver(headBox, stage.getBoundingClientRect()) : null
      if (next && !sameLane(laneNow.current, next)) {
        laneNow.current = next
        setLane(next)
      }
      const pill = own.querySelector<HTMLElement>('.chk-pill')
      const state: Flight = !head || !headBox || !next ? 'none' : pill && onHead(pill.getBoundingClientRect(), headBox) && drawnOf(head, stage) >= SHOWN ? 'landed' : 'flying'
      if (flightNow.current.at !== upAt.current || flightNow.current.state !== state) {
        flightNow.current = { at: upAt.current, state }
        setFlight(flightNow.current)
      }
      raf = window.requestAnimationFrame(look)
    }
    look()
    return () => window.cancelAnimationFrame(raf)
  }, [id, reduced])

  /* Let the ghost go once the host has and the ghost is on the head (holdFor); the lane stays where the head was. */
  useEffect(() => {
    if (caseId || !held) return
    const t = window.setTimeout(
      () => {
        flying.current = null
        setHeld(null)
      },
      holdFor(performance.now(), upAt.current, flight.at === upAt.current ? flight.state : 'none'),
    )
    return () => window.clearTimeout(t)
  }, [caseId, held, flight])

  if (reduced) return null
  const radii = radiiOf(laneRef.current, lane)
  const glyph = id ? CHECK_CASES.find((c) => c.id === id)?.glyph : undefined
  return (
    <div ref={laneRef} className={`chk-pill-lane${lane ? ' is-on-head' : ''}`} aria-hidden style={lane ?? undefined}>
      <AnimatePresence>
        {id && (
          <motion.div key={id} className="chk-pill-ghost" exit={{ opacity: 0, transition: FADE }}>
            <motion.div
              className="chk-pill"
              layoutId={CASE_LAYOUT_PREFIX + id}
              initial={{ borderRadius: radii.card }}
              animate={{ borderRadius: radii.pill }}
              transition={{ layout: MORPH, borderRadius: MORPH }}
            >
              <motion.span className="chk-pill__body" layout initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ opacity: LABEL_FADE }}>
                {glyph && <CaseGlyphIcon glyph={glyph} className="chk-pill__glyph" />}
                <span className="chk-pill__label">{words}</span>
              </motion.span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
