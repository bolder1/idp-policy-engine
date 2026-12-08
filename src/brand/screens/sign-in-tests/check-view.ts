import { useCallback, useSyncExternalStore } from 'react'

import { shows } from '../../rollout'
import { CHECK_CASES_ON } from './check-cases'
import type { CheckPhase } from './check-phase'
import { COPILOT_NAME } from './jarvis-mode/copilot-name'
import type { RunLayoutId } from './run-layout'

/* -----------------------------------------------------------------------------
   WHAT CHECK ACCESS SHOWS, PER PHASE (spec 5 Dec, 5.7; owner, 5 Dec 2026: "Can you redo both the phases … Phase 2
   and Phase 3 are the same").

   Two switches. The view (page bar) picks what the stage is about: example cases, the run's answer, its zones, its
   devices, everyone at once, the week ahead. The lens (the canvas's own foot bar, Answer only) picks how the answer
   is drawn. `targetOf` turns the pair into what the host draws: a canvas (`layout`), a phase view drawn by
   TryJourney after a run (`phaseView`), or a host view drawn in its place (`host`).

     Basics   no switches: the form, then Basics once a run lands
     Explore  Cases · Answer · Zones · Devices          lenses Focus · Brief · Tree · Depth · Directions
     All in   Answer · Everyone · This week             lens Aruna (one lens, so no lens switch)

   All in copies nothing from Explore (round 1, J1): Focus, Brief, Zones and Devices stay in Explore, and All in adds
   what only it has, Aruna's answer, everyone at once and the week ahead. A view or lens a browser kept from before
   falls back to Aruna's Answer.

   The lens is kept per phase under its own key, guarded as check-phase.ts guards the phase (storage can throw: a
   private window, blocked site data). The view is never kept: every visit lands on the phase's default.
   -------------------------------------------------------------------------- */

export type CheckView = 'cases' | 'answer' | 'zones' | 'devices' | 'everyone' | 'week'
export type CheckLens = 'focus' | 'brief' | 'tree' | 'depth' | 'directions' | 'aruna'
export type PhaseViewId = 'basics' | 'brief' | 'zones' | 'devices' | 'everyone'
export type HostView = 'cases' | 'aruna-door' | 'week'
export interface CheckTarget {
  layout?: RunLayoutId
  phaseView?: PhaseViewId
  host?: HostView
}

/** JSON `{ "2": CheckLens, "3": CheckLens }`. The view is never stored. All in offers Aruna alone, so a Focus or Brief kept
    under "3" from before reads as Aruna. */
export const CHECK_LENS_KEY = 'idp.check-lens'

/* The Simulator's views (spec 6 Dec 2026, 2.3; owner's ruling d, "explain this more"): Cases reads Examples and
   Answer reads Result, and each view gets a caption under the bar (views/ViewCaption.tsx). Design only (rollout
   `simulatorViews`), read once; with it off the words are as they were and no caption is drawn. */
export const SIMULATOR_VIEWS: boolean = shows('simulatorViews')

/** The slim simulator (rollout `simulatorSlim`, 7 Dec 2026): Steps · Map lenses, the views as canvas tools. Read once. */
export const SIMULATOR_SLIM: boolean = shows('simulatorSlim')

/** The result as one guided flow on one canvas (rollout `simulatorFlow`, 7 Dec 2026, views/ResultFlow.tsx): brief, then
    "How it was decided" in Steps · Map (· Zones · Devices). Only with the slim simulator. Read once. */
export const SIMULATOR_FLOW: boolean = SIMULATOR_SLIM && shows('simulatorFlow')

/** The view switch's segment words. */
export const CHECK_VIEW_WORD: Record<CheckView, string> = {
  cases: SIMULATOR_VIEWS ? 'Examples' : 'Cases',
  answer: SIMULATOR_VIEWS ? 'Result' : 'Answer',
  zones: 'Zones',
  devices: 'Devices',
  everyone: 'Everyone',
  week: 'This week',
}

/** Each view's caption: one noun phrase, no count (numbers once). Result's is the run's own, `captionOf`. */
export const CHECK_VIEW_CAPTION: Partial<Record<CheckView, string>> = {
  cases: 'Ready-made sign-ins',
  zones: SIMULATOR_SLIM ? 'Zones your policies use' : 'Zones this policy reads',
  devices: SIMULATOR_SLIM ? 'Device profiles your policies use' : 'Device profiles this policy reads',
}

/** Result before any run. */
export const NO_RUN_CAPTION = 'No sign-in run yet'

/** The caption a view draws: Result's is who signed in to what ("Kavya Rao · HRMS"), or `NO_RUN_CAPTION` before a run.
    Null where the view has none, or with the Simulator's views off. */
export function captionOf(view: CheckView, ran: { person?: string | null; app?: string | null } | null, on: boolean = SIMULATOR_VIEWS): string | null {
  if (!on) return null
  if (view !== 'answer') return CHECK_VIEW_CAPTION[view] ?? null
  const said = ran ? [ran.person, ran.app].filter(Boolean).join(' · ') : ''
  return said || NO_RUN_CAPTION
}

/** The lens switch's segment words. */
export const CHECK_LENS_WORD: Record<CheckLens, string> = {
  /* Steps: the checks in the order a sign-in meets them. Map: every policy and rule laid out with the path taken (7 Dec). */
  focus: SIMULATOR_SLIM ? 'Steps' : 'Focus',
  brief: 'Brief',
  tree: SIMULATOR_SLIM ? 'Map' : 'Tree',
  depth: 'Depth',
  directions: 'Directions',
  aruna: COPILOT_NAME,
}

/** The canvas each lens draws. Brief is a phase view, not a canvas. */
export const LENS_LAYOUT: Record<Exclude<CheckLens, 'brief'>, RunLayoutId> = {
  focus: 'focus2',
  tree: 'tree',
  depth: 'depth',
  directions: 'directions',
  aruna: 'jarvis',
}

/* One array per answer, so a caller can keep it in a dependency list. */
const NO_VIEWS: readonly CheckView[] = []
const EXPLORE_VIEWS: readonly CheckView[] = ['cases', 'answer', 'zones', 'devices']
const EXPLORE_VIEWS_NO_CASES: readonly CheckView[] = ['answer', 'zones', 'devices']
const ALL_IN_VIEWS: readonly CheckView[] = ['answer', 'everyone', 'week']
const ALL_IN_VIEWS_NO_CASES: readonly CheckView[] = ['answer', 'everyone']

const NO_LENSES: readonly CheckLens[] = []
/** Depth and Directions as Explore lenses (owner, 6 Dec 2026: "No need"). Kept, not dead: flip to bring them back. */
export const DEPTH_DIRECTIONS_LENSES = false
const EXPLORE_LENSES: readonly CheckLens[] = DEPTH_DIRECTIONS_LENSES ? ['focus', 'brief', 'tree', 'depth', 'directions'] : SIMULATOR_SLIM ? ['focus', 'tree'] : ['focus', 'brief', 'tree']
/* One lens: the page draws no lens switch for it (SignInTests, `lensesNode`). */
const ALL_IN_LENSES: readonly CheckLens[] = ['aruna']

/** The view switch's segments, in order. Basics has none. Cases and This week need the example sign-ins (rollout `checkCases`). */
export function viewsFor(phase: CheckPhase, casesOn: boolean = CHECK_CASES_ON): readonly CheckView[] {
  if (phase === 2) return casesOn ? EXPLORE_VIEWS : EXPLORE_VIEWS_NO_CASES
  if (phase === 3) return casesOn ? ALL_IN_VIEWS : ALL_IN_VIEWS_NO_CASES
  return NO_VIEWS
}

/** The lens switch's segments, in order. Basics has none. */
export function lensesFor(phase: CheckPhase): readonly CheckLens[] {
  if (phase === 2) return EXPLORE_LENSES
  if (phase === 3) return ALL_IN_LENSES
  return NO_LENSES
}

/** Where a phase lands. Explore lands on its cases until a run, then on the answer; without the cases, on the answer. */
export function defaultView(phase: CheckPhase, hasRun: boolean): CheckView {
  /* The slim simulator has one starting point, the form over an empty canvas (owner, 7 Dec 2026: "no need for multiple
     starting points"); its tools come once a run lands. */
  if (phase === 2 && !hasRun && CHECK_CASES_ON && !SIMULATOR_SLIM) return 'cases'
  return 'answer'
}

/** The lens a phase opens on. Basics has none to show; Focus is the one Explore opens on from it. */
export function defaultLens(phase: CheckPhase): CheckLens {
  return phase === 3 ? 'aruna' : 'focus'
}

/** What the host draws for this view and lens. A view or lens the phase does not offer falls back to the phase's default. */
export function targetOf(phase: CheckPhase, view: CheckView, lens: CheckLens, hasRun: boolean): CheckTarget {
  if (phase !== 2 && phase !== 3) return hasRun ? { phaseView: 'basics' } : {}
  const v = viewsFor(phase).includes(view) ? view : defaultView(phase, hasRun)
  const l = lensesFor(phase).includes(lens) ? lens : defaultLens(phase)
  switch (v) {
    case 'cases':
      return { host: 'cases' }
    case 'week':
      return { host: 'week' }
    case 'zones':
    case 'devices':
    case 'everyone':
      return { phaseView: v }
    case 'answer':
      if (phase === 3 && !hasRun) return { host: 'aruna-door' }
      return l === 'brief' ? { phaseView: 'brief' } : { layout: LENS_LAYOUT[l] }
  }
}

// --- The lens, kept per phase ------------------------------------------------------------

type LensPhase = 2 | 3

const listeners = new Set<() => void>()
/* Where a press is held when storage refuses it, so the switch still answers in a private window. */
const memory: Partial<Record<LensPhase, CheckLens>> = {}

const offers = (phase: CheckPhase, lens: unknown): lens is CheckLens => (lensesFor(phase) as readonly unknown[]).includes(lens)

/* The stored object, or {} when there is none, it is not JSON, or storage refuses. */
function stored(): Record<string, unknown> {
  try {
    if (typeof window === 'undefined') return {}
    const raw = window.localStorage.getItem(CHECK_LENS_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** The lens this browser keeps for the phase; the phase's default with nothing stored, junk stored, or storage refused. */
export function readCheckLens(phase: CheckPhase): CheckLens {
  if (phase !== 2 && phase !== 3) return defaultLens(phase)
  const held = memory[phase]
  if (held) return held
  const lens = stored()[String(phase)]
  return offers(phase, lens) ? lens : defaultLens(phase)
}

/** Keep a lens for the phase, and tell every view that reads it. A lens the phase does not offer is not kept. */
export function writeCheckLens(phase: CheckPhase, lens: CheckLens): void {
  if ((phase !== 2 && phase !== 3) || !offers(phase, lens)) return
  try {
    window.localStorage.setItem(CHECK_LENS_KEY, JSON.stringify({ ...stored(), [String(phase)]: lens }))
    delete memory[phase]
  } catch {
    memory[phase] = lens
  }
  for (const fn of [...listeners]) fn()
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === CHECK_LENS_KEY) fn()
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

/** The lens this viewer has on for the phase, and the setter the lens switch presses. */
export function useCheckLens(phase: CheckPhase): [CheckLens, (l: CheckLens) => void] {
  const snapshot = useCallback(() => readCheckLens(phase), [phase])
  const serverSnapshot = useCallback(() => defaultLens(phase), [phase])
  const lens = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const set = useCallback((l: CheckLens) => writeCheckLens(phase, l), [phase])
  return [lens, set]
}

// --- Preloading a lens --------------------------------------------------------------------

/* The canvases, by the same specifiers as TryJourney's LAYOUTS, so the chunk a hover fetches is the one the lens
   draws. Brief is a phase view, views/BriefView.tsx, found by a glob: while the file does not exist the glob is
   empty and the preload is skipped, rather than failing the build. */
const LENS_CHUNKS: Record<Exclude<CheckLens, 'brief'>, () => Promise<unknown>> = {
  focus: () => import('./layouts/Focus2Layout'),
  tree: () => import('./layouts/TreeLayout'),
  depth: () => import('./layouts/DepthLayout'),
  directions: () => import('./layouts/DirectionsLayout'),
  aruna: () => import('./layouts/JarvisLayout'),
}
const BRIEF_VIEW = import.meta.glob('./views/BriefView.tsx')

const preloaded = new Set<CheckLens>()

/** Fetch a lens's chunk ahead of its press: on hover, and when Explore mounts. Once per lens; a failed fetch may try again. */
export function preloadLens(lens: CheckLens): void {
  if (preloaded.has(lens)) return
  const load = lens === 'brief' ? Object.values(BRIEF_VIEW)[0] : LENS_CHUNKS[lens]
  if (!load) return
  preloaded.add(lens)
  load().catch(() => {
    preloaded.delete(lens)
  })
}
