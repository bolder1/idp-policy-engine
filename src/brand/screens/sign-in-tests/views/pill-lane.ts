import type { CSSProperties } from 'react'

/* -----------------------------------------------------------------------------
   Where the ghost pill lands, and when it lets go (PillMorph.tsx; round 1, J1): the lane over the canvas's own sign-in
   head, in the stage's frame; whether the ghost is on the head yet; and how long a ghost the host has let go stays up.
   Plain arithmetic, kept apart from the component so it can be checked on its own (pill-morph-ui.test.tsx).
   -------------------------------------------------------------------------- */

/** A ghost is on the head once each of its edges is this close to the head's (the lane is rounded to the pixel). */
export const ON_PX = 2
/** The head is drawn once it is this opaque: it fades in as the canvas mounts, and the ghost waits for it. */
export const SHOWN = 0.9
/** How long a ghost waits for a head that has not come, once the host has let it go. */
export const WAIT_MS = 600
/** The longest a ghost stays up at all, from its run's start: a head that keeps moving still lets it go. */
export const HOLD_MS = 2000

/** A box as getBoundingClientRect gives one. */
export interface Box {
  top: number
  left: number
  width: number
  height: number
}

/** Where a ghost is: on the head this run drew (`landed`), flying to a head it has seen (`flying`), or with no head to
 *  land on (`none`: a lens that draws none, or one not drawn yet). */
export type Flight = 'landed' | 'flying' | 'none'

/** The lane over the head: the head's box in the stage's own frame, to the pixel. Null while the head has no size. */
export function laneOver(head: Box, stage: Box): CSSProperties | null {
  if (head.width <= 0 || head.height <= 0) return null
  return {
    top: Math.round(head.top - stage.top),
    left: Math.round(head.left - stage.left),
    width: Math.round(head.width),
    height: Math.round(head.height),
    right: 'auto',
  }
}

/** Two lanes in one place: a head that has not moved does not move the ghost. */
export function sameLane(a: CSSProperties | null, b: CSSProperties | null): boolean {
  if (!a || !b) return a === b
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height
}

/** The ghost lies on the head: every edge of its box within ON_PX of the head's. */
export function onHead(pill: Box, head: Box): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) <= ON_PX
  return near(pill.left, head.left) && near(pill.top, head.top) && near(pill.left + pill.width, head.left + head.width) && near(pill.top + pill.height, head.top + head.height)
}

/** How long a ghost the host has let go stays up, from `now` (all in ms on one clock): none once it has landed; until
 *  it lands while it is flying to a head; WAIT_MS when no head has come; never past HOLD_MS from its run's start. */
export function holdFor(now: number, upAt: number, flight: Flight): number {
  const cap = upAt + HOLD_MS - now
  const wait = flight === 'landed' ? 0 : flight === 'flying' ? cap : WAIT_MS
  return Math.max(0, Math.min(wait, cap))
}
