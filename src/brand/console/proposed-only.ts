import { shows, type Change } from '../rollout'
import { USER_DASH_FIXED } from '../user-dash/version'
import { readConsoleVersion } from './version'

/* -----------------------------------------------------------------------------
   Explorations that live in Proposed only (owner, 1 Dec 2026: "the dark mode, the appearance setting … move all those
   into the proposed part and, in today's part, keep all the things clean and clear").

   Dark mode, Appearance and Preferences, the Organisation pages, the proposed User Dashboard and the Classic dashboard's
   live cards are ideas being tried, not the product. They show on their line only while the Console switch says
   Proposed; Today is the console as it is. Each flag is read once when the page loads, like every rollout flag, so the
   Console switch reloads the page when it flips (Shell.tsx), and these appear or go with it.
   -------------------------------------------------------------------------- */

/** The rollout entries that only Proposed draws. */
export const PROPOSED_EXPLORATIONS = ['darkSweep', 'appearance', 'organisation', 'userDashboard', 'liveCards'] as const satisfies readonly Change[]

/** On for this line, and the Console is on Proposed. Read at load. */
export function proposedOnly(change: (typeof PROPOSED_EXPLORATIONS)[number]): boolean {
  /* The User Dashboard on a line with no Console switch is always on (user-dash/version.ts USER_DASH_FIXED). */
  if (change === 'userDashboard' && USER_DASH_FIXED) return true
  return shows(change) && readConsoleVersion() === 'proposed'
}

/** Whether a Console flip changes what this line draws, so the page has to reload to show it. */
export const FLIP_RELOADS: boolean = PROPOSED_EXPLORATIONS.some((c) => shows(c))
