import { isRevisit } from '../../revisit'
import type { BrandScreen } from '../../store'

/* Arriving at a setting from search (Ctrl+K): every page that can be opened at a field uses these helpers, so the
   gate and the focus are written once. */

/** The part of a row a person acts on, never the help tip beside its label. */
const CONTROL = 'input, select, textarea, button:not(.bx-tipdot), [role="slider"], [tabindex]:not(.bx-tipdot)'

/** The element of a setting's row that should take focus: the control area when the row has one, else the first control
    that is not the tip. */
export function controlOf(row: HTMLElement): HTMLElement | null {
  const ctl = row.querySelector<HTMLElement>('.bsf__ctl')
  return (ctl && (ctl.matches(CONTROL) ? ctl : ctl.querySelector<HTMLElement>(CONTROL))) ?? row.querySelector<HTMLElement>(CONTROL)
}

/** Bring the row marked `data-setting={key}` into view and put focus on its control. False when no such row is drawn. */
export function focusSetting(root: ParentNode | null | undefined, key: string): boolean {
  const row = root?.querySelector<HTMLElement>(`[data-setting="${CSS.escape(key)}"]`)
  if (!row) return false
  row.scrollIntoView({ block: 'center' })
  controlOf(row)?.focus({ preventScroll: true })
  return true
}

/** True when `now` is a navigation the page has not handled: each `go()` makes a new screen object, so a repeat of the
    same hit counts, and a re-render with the same object does not. */
export const isNewVisit = (seen: object | undefined, now: object): boolean => seen !== now

/* The navigations whose field has had focus. Kept outside the pages because a tab or section is drawn again (a new
   mount) while the route still names the field, and that must leave focus where the person put it. */
const focused = new WeakSet<object>()

/** Focus a navigation's field once, from an effect: `return firstFocus(screen, () => focusSetting(...))`. `focus` runs
    only while the navigation (a screen object) is unspent, and only a `focus` that found its row spends it. Returns the
    effect's teardown when it focused.

    The teardown gives the turn back only when it runs in the same commit as the focus. That is React's StrictMode
    (main.tsx) rehearsing every effect in development: run, tear down, run again. A dialog torn down in the rehearsal
    takes focus back (dialog-chrome.ts), so the second run has to focus again. A later teardown is a real unmount, and
    the navigation stays spent. */
export function firstFocus(visit: object, focus: () => boolean): (() => void) | undefined {
  if (focused.has(visit) || !focus()) return undefined
  focused.add(visit)
  let settled = false
  queueMicrotask(() => {
    settled = true
  })
  return () => {
    if (!settled) focused.delete(visit)
  }
}

/** Spend a navigation's focus without focusing: the page has left the place it named (the brand editor's way back to
    its list), so a later mount under the same route leaves focus alone. */
export function spendFocus(visit: object): void {
  focused.add(visit)
}

/** A move from the Proposed Settings page to a section or field of it (a search result): the page stays mounted and keeps
    its draft, so nothing is lost and the leave guard is not asked (spec 5.1). Opening the page afresh (the rail row, the
    gear) reopens it, which is a leave. */
export function staysOnSettingsPage(from: BrandScreen, to: BrandScreen): boolean {
  return from.name === 'console-settings' && to.name === 'console-settings' && !isRevisit(from, to)
}
