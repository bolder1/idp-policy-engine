/* -----------------------------------------------------------------------------
   Where the default's note sits by its card (default-flip-note.tsx `LinkedFlip`, rollout.ts `flipNoteBeside`).

   On the left of the Nothing else matched card when there is room, its top level with the card's and the pointer at the
   card's title. With the rule panel open the card is pushed to the canvas's edge, so then under it, the pointer on the
   top edge: nothing ever sits under Nothing else matched, since it is the last card. Pure, so the rule is tested
   (flip-note-place.test.ts); the note measures the page each frame and asks this where to go.
   -------------------------------------------------------------------------- */

/** The parts of a DOMRect this reads; a DOMRect is one. */
export interface Box {
  left: number
  top: number
  bottom: number
  width: number
  height: number
}

export interface NotePlace {
  side: 'left' | 'below'
  left: number
  top: number
  width: number
  /** The pointer's offset along the note's edge: from its top on the left side, from its left when under the card. */
  point: number
}

/** The note's width, the gap its pointer spans, the least room on the left before it goes under the card, and the
 *  margin it keeps from the canvas's edge. */
export const NOTE_W = 288
export const NOTE_GAP = 14
export const NOTE_MIN = 220
export const NOTE_EDGE = 16
/** The pointer is never closer than this to the note's corner. */
const POINT_MIN = 14
/** Under the card, the pointer sits under the card's title, which starts this far in. */
const POINT_BELOW = 28

export function notePlace(card: Box, stage: Box, title: Box): NotePlace {
  const room = card.left - NOTE_GAP - (stage.left + NOTE_EDGE)
  if (room >= NOTE_MIN) {
    const width = Math.min(NOTE_W, room)
    const top = Math.max(stage.top + NOTE_EDGE, card.top)
    return { side: 'left', left: card.left - NOTE_GAP - width, top, width, point: Math.max(POINT_MIN, title.top + title.height / 2 - top) }
  }
  return { side: 'below', left: Math.max(stage.left + NOTE_EDGE, card.left), top: card.bottom + NOTE_GAP, width: Math.min(NOTE_W, card.width), point: POINT_BELOW }
}
