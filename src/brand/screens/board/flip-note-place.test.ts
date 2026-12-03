import { describe, expect, it } from 'vitest'
import { NOTE_EDGE, NOTE_GAP, NOTE_MIN, NOTE_W, notePlace, type Box } from './flip-note-place'

/* Where Nothing else matched's note sits (default-flip-note.tsx `LinkedFlip`, rollout `flipNoteBeside`): left of the
   card when there is room, else under it. Boxes are page pixels, as getBoundingClientRect gives them. */
const box = (left: number, top: number, width: number, height: number): Box => ({ left, top, width, height, bottom: top + height })
const stage = box(0, 60, 1600, 900)
/** The card's title, 20px down the card and 18px tall. */
const titleOf = (card: Box) => box(card.left + 28, card.top + 20, 160, 18)
/** A card with exactly this much room on its left for the note. */
const roomFor = (room: number) => box(stage.left + NOTE_EDGE + NOTE_GAP + room, 400, 360, 120)

describe('the note beside Nothing else matched', () => {
  it('sits on the left at full width when there is room, top level with the card, its pointer at the title', () => {
    const card = box(900, 400, 360, 120)
    expect(notePlace(card, stage, titleOf(card))).toEqual({
      side: 'left',
      left: card.left - NOTE_GAP - NOTE_W,
      top: card.top,
      width: NOTE_W,
      /* The title's middle, measured from the note's top. */
      point: 20 + 18 / 2,
    })
  })
  it('narrows to the room there is, down to the least width, and keeps the canvas margin', () => {
    expect(notePlace(roomFor(240), stage, titleOf(roomFor(240)))).toMatchObject({ side: 'left', width: 240, left: stage.left + NOTE_EDGE })
    expect(notePlace(roomFor(NOTE_MIN), stage, titleOf(roomFor(NOTE_MIN)))).toMatchObject({ side: 'left', width: NOTE_MIN })
  })
  it('goes under the card when the room on the left is short, its pointer on the top edge', () => {
    const card = roomFor(NOTE_MIN - 1)
    expect(notePlace(card, stage, titleOf(card))).toEqual({ side: 'below', left: card.left, top: card.bottom + NOTE_GAP, width: NOTE_W, point: 28 })
  })
  it('under a narrow card, is no wider than the card', () => {
    const card = box(40, 400, 240, 120)
    expect(notePlace(card, stage, titleOf(card)).width).toBe(240)
  })
  it('stays inside the canvas when the card is panned past its top or its left edge', () => {
    const high = box(900, 20, 360, 120)
    const above = notePlace(high, stage, titleOf(high))
    expect(above.top).toBe(stage.top + NOTE_EDGE)
    /* The title is above the note's top now, so the pointer stops short of the corner. */
    expect(above.point).toBe(14)
    const left = box(-80, 400, 360, 120)
    expect(notePlace(left, stage, titleOf(left))).toMatchObject({ side: 'below', left: stage.left + NOTE_EDGE })
  })
})
