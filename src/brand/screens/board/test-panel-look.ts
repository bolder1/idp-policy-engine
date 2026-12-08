import { useState } from 'react'
import { shows } from '../../rollout'

/* -----------------------------------------------------------------------------
   TEST SIGN-IN'S RIGHT PANEL, IN LOOKS (rollout `testPanelLooks`, Design only;
   owner, 7 Dec 2026: "first we show the whole form, then the form should
   collapse… show the user his sign-in attributes there… I need multiple
   variations for the right side panel, add a dropdown").

   list   the sign-in folds into a labelled list; the result reads as steps.
   swap   the form, then the result in its place (the look before).
   -------------------------------------------------------------------------- */

export type PanelLook = 'list' | 'swap'
export type StackLook = Exclude<PanelLook, 'swap'>

export const PANEL_LOOKS: readonly { value: PanelLook; label: string }[] = [
  { value: 'list', label: 'Sign-in list' },
  { value: 'swap', label: 'Form, then result' },
]

/** The looks, and the Panel look dropdown, on this line. Off: the swap, no dropdown. */
export const PANEL_STACK: boolean = shows('testPanelLooks')

const KEY = 'idp.testPanelLook'
const isLook = (v: unknown): v is PanelLook => PANEL_LOOKS.some((o) => o.value === v)

/** The look picked, kept across visits (this browser only). */
export function usePanelLook(): [PanelLook, (next: PanelLook) => void] {
  const [, setLook] = useState<PanelLook>(() => {
    try {
      const v = window.localStorage.getItem(KEY)
      if (isLook(v)) return v
    } catch {
      /* storage refused: the default */
    }
    return 'list'
  })
  const set = (next: PanelLook) => {
    setLook(next)
    try {
      window.localStorage.setItem(KEY, next)
    } catch {
      /* storage refused: this visit only */
    }
  }
  /* The sign-in list is the final form (owner, 7 Dec 2026: "can remove this, this is the final form"): no picker, so a
     stored 'swap' no longer applies on Design. */
  return [PANEL_STACK ? 'list' : 'swap', set]
}
