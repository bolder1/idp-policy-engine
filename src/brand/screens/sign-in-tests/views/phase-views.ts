import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

import type { CheckTarget, PhaseViewId } from '../check-view'
import type { PhaseViewProps } from './types'

/* -----------------------------------------------------------------------------
   The phase views TryJourney draws after a run (spec 5 Dec, section 4 and Integration step 5): Basics, Brief, Zones,
   Devices and Everyone, each loaded only once a phase shows it, as TryJourney's LAYOUTS load the canvases. Every view
   gets the props the canvas would have had (the run, the form, the why, the lenses …) and the host's `extras`
   (views/types.ts); check-view.ts `targetOf` says which one is drawn.
   -------------------------------------------------------------------------- */

export const PHASE_VIEWS: Record<PhaseViewId, LazyExoticComponent<ComponentType<PhaseViewProps>>> = {
  basics: lazy(() => import('./BasicsView')),
  brief: lazy(() => import('./BriefView')),
  zones: lazy(() => import('./ZonesView')),
  devices: lazy(() => import('./DevicesView')),
  everyone: lazy(() => import('./EveryoneView')),
}

/** Whether what the stage draws fills the page's why panel (`why.slot`, its one right panel): Focus's canvas and the
    Brief view do. Every other view, host view and canvas keeps its why on the stage or has none, so the page shuts a
    why left open beside it (spec 14.1.8). */
export const drawsWhy = (t: CheckTarget): boolean => t.layout === 'focus2' || t.phaseView === 'brief'
