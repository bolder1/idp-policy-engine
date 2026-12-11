import { useCallback, useSyncExternalStore } from 'react'

import { shows } from '../../rollout'

/* -----------------------------------------------------------------------------
   TEST SIGN-IN IN PHASES (rollout.ts `testPhases`, Design only; owner, 8 Dec
   2026: "sign-in also has multiple phases, so the current one can be phase 2,
   and phase 1 is where we don't have this why this decided and why this result…
   give me a dropdown and give me the phase 1 now").

     1  the sign-in and the result, nothing after it (the default now)
     2  today's result: How it was decided and Why this result under it

   This browser's pick, kept under its own key and read through one store so the
   dropdown and the result move together. Storage can throw (a private window,
   blocked site data), so every read and write is guarded. With the entry off
   the phase is 2 and the dropdown is not drawn: every other line sees the
   result exactly as it was.
   -------------------------------------------------------------------------- */

export type TestPhase = 1 | 2

/** The dropdown and Phase 1 are offered (Design only). */
export const TEST_PHASES: boolean = shows('testPhases')
/** The Phase dropdown itself is Design only (rollout `testPhasePick`; owner, 11 Dec 2026: "the phase 1 dropdown… that is
    for design only"). Without it the line stays on Phase 1, whatever this browser stored. */
export const TEST_PHASE_PICK: boolean = TEST_PHASES && shows('testPhasePick')

export const TEST_PHASE_KEY = 'idp.test-sign-in-phase'
/** What a viewer who never chose sees: Phase 1 (owner: "give me the phase 1 now"). */
export const DEFAULT_TEST_PHASE: TestPhase = 1

const listeners = new Set<() => void>()

function read(): TestPhase {
  if (!TEST_PHASES) return 2
  if (!TEST_PHASE_PICK) return DEFAULT_TEST_PHASE
  try {
    const v = globalThis.localStorage?.getItem(TEST_PHASE_KEY)
    return v === '1' ? 1 : v === '2' ? 2 : DEFAULT_TEST_PHASE
  } catch {
    return DEFAULT_TEST_PHASE
  }
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** The phase this browser shows, and its setter. */
export function useTestPhase(): [TestPhase, (p: TestPhase) => void] {
  const phase = useSyncExternalStore(subscribe, read, () => (TEST_PHASES ? DEFAULT_TEST_PHASE : 2))
  const set = useCallback((p: TestPhase) => {
    try {
      globalThis.localStorage?.setItem(TEST_PHASE_KEY, String(p))
    } catch {
      /* Kept for this page only. */
    }
    listeners.forEach((fn) => fn())
  }, [])
  return [phase, set]
}
