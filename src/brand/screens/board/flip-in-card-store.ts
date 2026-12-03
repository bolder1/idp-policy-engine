import { useSyncExternalStore } from 'react'

import { shows } from '../../rollout'
import type { DefaultFlip } from './default-flip'

/* The default's turn, handed from the builder to its card (flip-in-card.tsx). */

/* Off where the note comes back beside the card (rollout `flipNoteBeside`, default-flip-note.tsx `LinkedFlip`). */
export const FLIP_IN_CARD: boolean = shows('flipInCard') && !shows('flipNoteBeside')

type CardFlipState = { flip: DefaultFlip; stamp: number; onAllow: () => void; onClose: () => void } | null

let current: CardFlipState = null
const listeners = new Set<() => void>()

export function setCardFlip(next: CardFlipState) {
  current = next
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const useCardFlip = (): CardFlipState => useSyncExternalStore(subscribe, () => current, () => null)

