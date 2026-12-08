import { useCallback, useSyncExternalStore } from 'react'

import { shows } from '../../rollout'

/* -----------------------------------------------------------------------------
   WHICH PHASE OF CHECK ACCESS (rollout.ts `checkPhases`; owner, 4 Dec 2026:
   "redo the whole of this part in three ways", then 5 Dec: "Phase 2 and
   Phase 3 are the same" — redrawn so each phase is a page of its own; spec
   2026-12-05-check-access-phases-v2-design.md).

     1  Basics   the form, then the run told as four cards and one sentence
                 (views/BasicsView.tsx). No other switch.
     2  Explore  the example sign-ins, the run's answer through five lenses,
                 its zones and its devices (views/CaseShelf.tsx, the lens
                 canvases, views/BriefView.tsx, ZonesView.tsx, DevicesView.tsx).
     3  All in   Aruna's door and her lens on a dark stage, everyone on the
                 application, and the week ahead with the drafts
                 (views/ArunaDoor.tsx, EveryoneView.tsx, WeekView.tsx).

   Each phase's views and lenses, and what the host draws for them, are
   check-view.ts's. The switch's segments say CHECK_PHASE_NAME and each title
   CHECK_PHASE_WORD; CHECK_PHASE_SAID is kept and never drawn.

   The shape is check-version.ts's: what a viewer sees is this browser's
   choice, kept under its own key and read through one store, so the switch
   and the page move together. Storage can throw (a private window, blocked
   site data), so every read and write is guarded. With the rollout entry off
   (every line but Design) the phase is 2 and the switch is not drawn, so
   those lines see the page exactly as it was.
   -------------------------------------------------------------------------- */

export type CheckPhase = 1 | 2 | 3

/** All in is offered (owner, 6 Dec 2026: "remove all in, we don't continue with this, hide that"). Kept, not dead: flip to bring it back. */
export const ALL_IN_PHASE = false

/** The Phase switch and Basics on the page (owner, 6 Dec 2026: "here basic no need, can go all into one simulator one").
    Off: the page is one experience (Explore), the switch is not drawn and a stored phase reads as 2. Kept, not dead. */
export const PHASE_SWITCH = false

/** The Classic · v3 switch on the page while the phases are on (owner, 6 Dec 2026: "this also no need"). Off: v3 only. */
export const VERSION_ON_PAGE = false

/** The phases, in the switch's order. */
export const CHECK_PHASES_ALL: readonly CheckPhase[] = ALL_IN_PHASE ? [1, 2, 3] : [1, 2]

/** Each phase by its number: the switch's segment titles. */
export const CHECK_PHASE_WORD: Record<CheckPhase, string> = { 1: 'Phase 1', 2: 'Phase 2', 3: 'Phase 3' }
/** Kept from the first build, and never drawn. */
export const CHECK_PHASE_SAID: Record<CheckPhase, string> = { 1: 'the basics', 2: 'the playground', 3: 'all in' }
/** The switch's segment words (spec 2.0): Basics · Explore · All in. */
export const CHECK_PHASE_NAME: Record<CheckPhase, string> = { 1: 'Basics', 2: 'Explore', 3: 'All in' }

export const CHECK_PHASE_KEY = 'idp.check-phase'

/** What a viewer who never chose sees: the page as it stands today. */
export const DEFAULT_CHECK_PHASE: CheckPhase = 2

/** The phase experience is offered at all (Design only; rollout.ts `checkPhases`). */
export const CHECK_PHASES: boolean = shows('checkPhases')

/** A stored value read as a phase: anything it does not know is the default. */
export function parseCheckPhase(raw: string | null | undefined): CheckPhase {
  if (raw === '1') return 1
  if (raw === '3') return ALL_IN_PHASE ? 3 : DEFAULT_CHECK_PHASE
  if (raw === '2') return 2
  return DEFAULT_CHECK_PHASE
}

/** The phase this browser keeps; the default with the rollout off, with nothing stored, or with storage refused. */
export function readCheckPhase(): CheckPhase {
  if (!CHECK_PHASES || !PHASE_SWITCH) return DEFAULT_CHECK_PHASE
  try {
    if (typeof window === 'undefined') return DEFAULT_CHECK_PHASE
    return parseCheckPhase(window.localStorage.getItem(CHECK_PHASE_KEY))
  } catch {
    return DEFAULT_CHECK_PHASE
  }
}

const listeners = new Set<() => void>()
/* Where a press is held when storage refuses it, so the switch still answers in a private window. */
let memory: CheckPhase | null = null

/** Keep a phase, and tell every view that reads it (another tab hears it through `storage`). */
export function writeCheckPhase(p: CheckPhase): void {
  try {
    window.localStorage.setItem(CHECK_PHASE_KEY, String(p))
    memory = null
  } catch {
    memory = p
  }
  for (const fn of [...listeners]) fn()
}

function snapshot(): CheckPhase {
  return memory ?? readCheckPhase()
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === CHECK_PHASE_KEY) fn()
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

const serverSnapshot = (): CheckPhase => DEFAULT_CHECK_PHASE

/** The phase this viewer is on, and the setter the switch presses. */
export function useCheckPhase(): [CheckPhase, (p: CheckPhase) => void] {
  const phase = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const set = useCallback((p: CheckPhase) => writeCheckPhase(p), [])
  return [phase, set]
}
