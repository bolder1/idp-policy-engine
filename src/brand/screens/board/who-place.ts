import { useSyncExternalStore } from 'react'

import { shows } from '../../rollout'
import { useDraftModelsShown } from './draft-model'
import { useSwitchesShown } from './builder-version'

/* WHERE THE BUILDER'S EDITORS OPEN (owner, 28 Nov 2026: "get back to the popup … I want a dropdown for testing, and by
   default keep the popup only", then "in popup mode move all to popups"). One choice in the bar, beside Draft model,
   for every editor that was moved into the side panel the same day: a rule's Who (rollout.ts `whoInPanel`), a rule's
   email (`emailInPanel`) and Simple's Show active version (`liveInPanel`). Pop-up is the default; wherever the switch
   is not drawn, all three are pop-ups. */

export type WhoPlace = 'popup' | 'panel'

const WHO_PANEL: boolean = shows('whoInPanel')
const EMAIL_PANEL: boolean = shows('emailInPanel')
const LIVE_PANEL: boolean = shows('liveInPanel')

/** The Panel choice exists: at least one editor has a panel form on this line. */
export const WHO_PLACES: boolean = WHO_PANEL || EMAIL_PANEL || LIVE_PANEL

export const WHO_PLACE_OPTIONS: { value: WhoPlace; label: string }[] = [
  { value: 'popup', label: 'Pop-up' },
  { value: 'panel', label: 'Panel' },
]

const KEY = 'idp.builder.who-place'
const BASE: WhoPlace = 'popup'
const listeners = new Set<() => void>()

function read(): WhoPlace {
  try {
    return localStorage.getItem(KEY) === 'panel' ? 'panel' : BASE
  } catch {
    return BASE
  }
}

let current: WhoPlace = typeof window === 'undefined' ? BASE : read()

export function setWhoPlace(p: WhoPlace) {
  current = p
  try {
    localStorage.setItem(KEY, p)
  } catch {
    /* Private window or blocked storage: the switch still works for this load. */
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Whether the Who switch is drawn: the Design line, the builder unlocked and the bar switches not hidden. */
export function useWhoPlaceShown(): boolean {
  const unlocked = useDraftModelsShown()
  const switchesShown = useSwitchesShown()
  return WHO_PLACES && unlocked && switchesShown
}

/** The place in force: the pop-up wherever the switch is not drawn. Server render is the pop-up. */
export function useWhoPlace(): WhoPlace {
  const p = useSyncExternalStore(
    subscribe,
    () => current,
    () => BASE,
  )
  return useWhoPlaceShown() ? p : BASE
}

/** Each editor in the panel: Panel picked, and that editor's own rollout entry on for this line. */
export function useWhoInPanel(): boolean {
  return useWhoPlace() === 'panel' && WHO_PANEL
}
export function useEmailInPanel(): boolean {
  return useWhoPlace() === 'panel' && EMAIL_PANEL
}
export function useLiveInPanel(): boolean {
  return useWhoPlace() === 'panel' && LIVE_PANEL
}
