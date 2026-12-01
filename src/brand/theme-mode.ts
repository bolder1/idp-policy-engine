import { useSyncExternalStore } from 'react'

import { shows } from './rollout'
import { proposedOnly } from './console/proposed-only'

/* -----------------------------------------------------------------------------
   Light or dark, for the whole console and the end-user site alike.

   It lived in the admin shell's own state, so it reset whenever that shell
   remounted (a round trip through the User Dashboard) and on every reload, and
   the end-user side had no control at all. It is one value for the page now,
   remembered the way the Rebrand switch is (brand-mode.ts), and applied as soon
   as this module loads so the first paint is already in the right theme.
   -------------------------------------------------------------------------- */

export type Theme = 'light' | 'dark'

export const THEME_KEY = 'idp.theme'

/** Only the exact stored value turns dark on; anything else is light. */
export function parseTheme(value: unknown): Theme {
  return value === 'dark' ? 'dark' : 'light'
}

export function readTheme(): Theme {
  try {
    return parseTheme(window.localStorage.getItem(THEME_KEY))
  } catch {
    /* No window (tests), a private window, or storage blocked by policy. */
    return 'light'
  }
}

/* The showcase build was light only (owner, 14 Sep; its toggle hidden 21 Sep). The
   Mode button is back at the top (owner, 4 Oct 2026: "we have a mode button at the
   top … bring the old Mode button at the top"), and the Access checks canvas follows
   it, so the stored theme holds in the showcase too. */
/* A line without the theme switch (rollout.ts `topBarTools`) is light, whatever another line stored. Dark itself is the
   26 Nov sweep's (rollout.ts `darkSweep`, dark-theme.css): where that does not show, the page is light too. */
export const CAN_BE_DARK = shows('topBarTools') && proposedOnly('darkSweep')
let current: Theme = CAN_BE_DARK ? readTheme() : 'light'
const listeners = new Set<() => void>()

function paint(theme: Theme): void {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-theme', theme)
}

/** Sets light or dark for the page, remembers it, and tells every control showing it. Nothing else is asked. */
export function setBaseTheme(theme: Theme): void {
  current = theme
  paint(theme)
  try {
    window.localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* It still applies for this session; it just will not be remembered. */
  }
  listeners.forEach((l) => l())
}

/* Where a theme switch's press goes. On a line with the Appearance page (rollout.ts `appearance`), appearance.ts takes
   it, so a press picks a mode there (Light, or the dark last chosen: Dark or Onyx) and `data-theme` follows. */
let route: ((theme: Theme) => void) | null = null

/** Sends every theme switch's press to `to` instead of setting the theme directly (appearance.ts). */
export function routeThemeSwitch(to: (theme: Theme) => void): void {
  route = to
}

/** What a theme switch calls: the top bar's Moon / Sun and the end-user site's. */
export function applyTheme(theme: Theme): void {
  if (route) route(theme)
  else setBaseTheme(theme)
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** The theme, and the setter every theme control uses. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore(
    subscribe,
    () => current,
    () => 'light' as Theme,
  )
  return [theme, applyTheme]
}

paint(current)
