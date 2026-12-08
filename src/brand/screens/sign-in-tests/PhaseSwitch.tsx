import { motion, useReducedMotion } from 'motion/react'
import { useRef, type CSSProperties, type KeyboardEvent } from 'react'

import { CHECK_PHASE_NAME, CHECK_PHASE_WORD, CHECK_PHASES, CHECK_PHASES_ALL, PHASE_SWITCH, useCheckPhase, type CheckPhase } from './check-phase'
import { ACCESS_CHECK } from './names'
import { EASE_OUT } from './layouts/focus-shared'
import './views/check-bar.css'

/* -----------------------------------------------------------------------------
   THE PHASE SWITCH (check-phase.ts; spec 5 Dec 2026, 2.0 and 13): Basics ·
   Explore · All in, first in the page bar, before the View and Version
   switches. The bar's single-choice idiom, as CheckVersionSwitch writes it:
   the word, then `.bseg` as a radio group; ← ↑ → ↓ choose the neighbour and
   take the focus with it, wrapping; Home and End the ends. Each segment's
   title is its number (Phase 1, 2, 3), so the bar never explains itself.

   The chosen segment's fill is a thumb that slides to the next one on a
   spring, as kit Tabs slides `.bx-tabs__bg` (one shared `layoutId`). It wears
   `.bseg .is-on`'s tokens, the accent's soft fill under its strong ink, with
   no edge and never orange, and it carries the fill, so the chosen radio's
   own background is cleared. Its three rules ride on the elements, in
   tokens; the bar's words, read as field labels over Phase · View · Version,
   are views/check-bar.css's, loaded here (round 1, J1). Under reduced motion
   the thumb moves at once. Drawn only where the rollout shows the phases
   (Design).
   -------------------------------------------------------------------------- */

/** The thumb's slide between segments (design: stiffness 520, damping 42). */
const THUMB_SPRING = { type: 'spring', stiffness: 520, damping: 42 } as const
/** The switch's own slide along the bar when the fields after it change (the bar's other glides: 200 ms, ease out). */
const BAR_SLIDE = { duration: 0.2, ease: EASE_OUT } as const
/** Reduced motion: the thumb is where it is going. */
const THUMB_CUT = { duration: 0 } as const

/* The segment holds the thumb under its word and leaves the fill to it; the word sits over the thumb. */
const SEGMENT: CSSProperties = { position: 'relative', background: 'none' }
const THUMB: CSSProperties = { position: 'absolute', inset: 0, borderRadius: 'var(--radius-md)', background: 'var(--accent-soft)' }
const WORD: CSSProperties = { position: 'relative' }

export function PhaseSwitch() {
  const [phase, setPhase] = useCheckPhase()
  const reduced = useReducedMotion() === true
  const group = useRef<HTMLDivElement | null>(null)
  if (!CHECK_PHASES || !PHASE_SWITCH) return null
  const pick = (p: CheckPhase, focus: boolean) => {
    if (p !== phase) setPhase(p)
    if (focus) group.current?.querySelector<HTMLButtonElement>(`[data-phase="${p}"]`)?.focus()
  }
  const keys = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = CHECK_PHASES_ALL.length
    const to =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? (i + 1) % n
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? (i - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null
    if (to === null) return
    e.preventDefault()
    pick(CHECK_PHASES_ALL[to], true)
  }
  return (
    /* The switch slides to its new place in the bar as View and Version come and go after it (`layout="position"`),
       so the thumb's spring only ever runs between segments, never from the switch's old place (round 2). At once
       under reduced motion. */
    <motion.div className="bwidth sit-phase" layout="position" transition={reduced ? THUMB_CUT : BAR_SLIDE}>
      <span className="bwidth__label" aria-hidden>
        Phase
      </span>
      {/* Named for the surface (names.ts): "Check access phase". */}
      <div ref={group} className="bseg" role="radiogroup" aria-label={`${ACCESS_CHECK} phase`}>
        {CHECK_PHASES_ALL.map((p, i) => {
          const on = p === phase
          return (
            <button
              key={p}
              type="button"
              role="radio"
              data-phase={p}
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              className={on ? 'is-on' : ''}
              style={SEGMENT}
              title={CHECK_PHASE_WORD[p]}
              onClick={() => pick(p, false)}
              onKeyDown={keys(i)}
            >
              {on && <motion.span className="sit-phase__thumb" layoutId="sit-phase-thumb" aria-hidden style={THUMB} transition={reduced ? THUMB_CUT : THUMB_SPRING} />}
              <span className="sit-phase__word" style={WORD}>
                {CHECK_PHASE_NAME[p]}
              </span>
            </button>
          )
        })}
      </div>
    </motion.div>
  )
}
