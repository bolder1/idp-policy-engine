import { useSyncExternalStore } from 'react'
import type { ActivityRow } from '../screens/sign-in-tests/activity'
import { countryOf } from './week'

/* -----------------------------------------------------------------------------
   The board's filter (rollout.ts dashboardFilter; owner, 2 Dec 2026: "more
   useful functions"). Pressing an app in Top apps, a country in Where sign-ins
   come from, a reason in Why sign-ins were blocked or a person in Most blocked
   users narrows every widget that reads the engine's week to the sign-ins of
   that one thing; pressing it again, or the chip in the bar, shows them all.

   One filter at a time, kept for the visit while the Dashboard is open: the
   page clears it as it closes.
   -------------------------------------------------------------------------- */

export type FilterKind = 'app' | 'place' | 'reason' | 'person'

export interface BoardFilter {
  kind: FilterKind
  /** The app's id, the country, the reason or the person's name. */
  key: string
  /** What the chip says. */
  label: string
}

/** The chip's word for each kind of filter. */
export const FILTER_WORD: Record<FilterKind, string> = { app: 'App', place: 'Country', reason: 'Reason', person: 'Person' }

let current: BoardFilter | null = null
const listeners = new Set<() => void>()

export function useBoardFilter(): BoardFilter | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => current,
    () => current,
  )
}

/** Set the board's filter; the one already set, pressed again, clears it. */
export function setBoardFilter(f: BoardFilter | null) {
  const same = f && current && f.kind === current.kind && f.key === current.key
  current = same ? null : f
  listeners.forEach((l) => l())
}

/** Whether a filter is the one set now: the pressed bar or row shows it. */
export const isFiltered = (f: BoardFilter | null, kind: FilterKind, key: string) => !!f && f.kind === kind && f.key === key

/** Whether a modelled sign-in is one the filter keeps. */
export function passes(r: ActivityRow, f: BoardFilter | null): boolean {
  if (!f) return true
  if (f.kind === 'app') return r.appId === f.key
  if (f.kind === 'reason') return r.reason === f.key
  if (f.kind === 'person') return r.who === f.key
  return countryOf(r) === f.key
}
