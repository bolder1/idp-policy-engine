import type { CheckPhase } from '../check-phase'
import type { RunLayoutProps } from '../layouts/types'

/* -----------------------------------------------------------------------------
   The phase views' props (spec 5 Dec, section 4): Basics, Brief, Zones, Devices and Everyone are drawn by TryJourney
   after a run, with every prop a canvas gets plus `extras`, what only the phase host knows. A view reads the ran
   sign-in (`form`, `plan`), never the form's draft, and only `onRunWith` runs.
   -------------------------------------------------------------------------- */

export interface PhaseExtras {
  phase: CheckPhase
  /** The form panel is open: its Run is the view's orange button. */
  panelOpen: boolean
  /** Close the form panel before a view docks its own right-hand panel (Brief's How it was decided). */
  onClosePanel: () => void
  /** Basics: to Explore, Answer, Focus; the same sign-in replays. */
  onExplore: () => void
  /** Everyone: put a person in the form and focus Run. Nothing runs. */
  onCheckPerson: (personId: string) => void
  /** Everyone: record a review. Undefined hides the button. */
  onMarkReviewed?: (policyId: string) => void
  /** Everyone: when the policy was last marked reviewed (store policyReviews), or null. */
  reviewedAt: (policyId: string) => string | null
}

export type PhaseViewProps = RunLayoutProps & { extras: PhaseExtras }
