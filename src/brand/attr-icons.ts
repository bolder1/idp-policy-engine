import { useSyncExternalStore } from 'react'

import { shows } from './rollout'

/* -----------------------------------------------------------------------------
   Icons on the check lists: shown or hidden.

   Owner, 14 Dec 2026: "give me a toggle that helps me to hide and show the
   icons from the list … for both profiles, both trusted device and device
   health, and also the inner pages as well … and the items from the Filters."

   Narrowed the same day ("No need to hide this icons, only the list inside
   form and while creation"): only the check lists in a profile's form and in
   the create wizard, with the category filter and device-type rail over them.
   The profiles list, risk signals and the policy builder's peek keep their
   marks. One value, remembered per viewer like the page width.

   Design only (`attrIconSwitch`): on any other line the switch is not drawn and
   the icons always show, whatever an earlier visit stored.
   -------------------------------------------------------------------------- */

/** No icons, and no switch (owner, 15 Dec 2026: "go with no icons", on every line). */
export const ATTR_ICONS_OFF: boolean = shows('attrIconsOff')

export const ATTR_ICON_SWITCH: boolean = shows('attrIconSwitch') && !ATTR_ICONS_OFF

export const ATTR_ICONS_KEY = 'idp.attrIcons'

export type AttrIcons = 'show' | 'hide'

/** Only the exact stored value hides them; anything else shows them. */
export function parseAttrIcons(value: unknown): AttrIcons {
  return value === 'hide' ? 'hide' : 'show'
}

function readAttrIcons(): AttrIcons {
  try {
    return parseAttrIcons(window.localStorage.getItem(ATTR_ICONS_KEY))
  } catch {
    /* No window (tests), a private window, or storage blocked. */
    return 'show'
  }
}

/** What a viewer sees before any choice, and on a line with no switch. */
const FIXED: AttrIcons = ATTR_ICONS_OFF ? 'hide' : 'show'

let current: AttrIcons = ATTR_ICON_SWITCH ? readAttrIcons() : FIXED
const listeners = new Set<() => void>()

export function applyAttrIcons(next: AttrIcons): void {
  current = next
  try {
    window.localStorage.setItem(ATTR_ICONS_KEY, next)
  } catch {
    /* Applies for this visit; just not remembered. */
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** The setting, and its setter, for the switch. */
export function useAttrIcons(): [AttrIcons, (v: AttrIcons) => void] {
  const v = useSyncExternalStore(
    subscribe,
    () => current,
    () => (ATTR_ICON_SWITCH ? 'show' : FIXED),
  )
  return [v, applyAttrIcons]
}

/** True while the check lists draw their icons. */
export function useAttrIconsShown(): boolean {
  return useAttrIcons()[0] === 'show'
}
