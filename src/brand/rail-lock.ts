import { shows } from './rollout'
import type { BrandScreen } from './store'

/* Rail items with no page behind them are locked outside the Design line (owner, 19 Nov 2026: "lock all the other
   unnecessary tabs, those don't have any work, for devs and testers"). Locked: greyed, a lock in place of the chevron,
   no submenu, a Tip. Which lines get it is the rollout table's `railLock` entry. */
export const LOCK_EMPTY_TABS: boolean = shows('railLock')

/* Apps is locked too where the rollout table's `lockApps` entry says (Tester, 20 Nov), though it has a page. */
export const LOCK_APPS: boolean = shows('lockApps')

/* THE DESIGN LINE'S RAIL, LOCKED AS DEV HANDOFF'S IS (rollout.ts `designRailLock`; owner, 1 Dec 2026: "lock all the
   other screens and only keep the screens like All Policies … Zones, Device Profile, whatever we are currently working
   on in dev mode … for the side nav for design same like developer, will unlock when needed").

   Design has pages the other lines do not: the admin pages replica, Risk signal profile and External Hooks. (Sign-in
   Messages was one of them until every line got it on 1 Dec, rollout emailOnThen.) Their rows
   were open on Design and locked or absent elsewhere, so the Design rail was a longer console than the one being
   handed off. Here those rows lose their page for the rail's purposes, and are then locked like any row with no page.
   The pages themselves are untouched and still open from a link, a search or a stored last screen. */
export const DESIGN_RAIL_LOCK: boolean = shows('designRailLock')

/** Screens only the Design line has, by name. */
const DESIGN_ONLY: readonly BrandScreen['name'][] = ['admin', 'risk-signals', 'hooks']

/** Unlocked again when one is needed: a screen's name ('risk-signals'), or an admin page's id ('branding'). */
export const DESIGN_OPEN: readonly string[] = shows('devicesLive') ? ['trusted-devices', 'mfa-agents', 'mdm', 'reports'] : []

/* Locked on every line, whatever the line (rollout.ts `lockSignInMessages`; owner, 2 Dec 2026: "not needed as of now"). */
export const LOCK_SIGN_IN_MESSAGES: boolean = shows('lockSignInMessages')
const LOCKED_EVERYWHERE: readonly BrandScreen['name'][] = LOCK_SIGN_IN_MESSAGES ? ['email-templates'] : []

/** Whether the rail reads any row as page-less on this line. */
export const RAIL_SCREEN_ON: boolean = DESIGN_RAIL_LOCK || LOCKED_EVERYWHERE.length > 0

/** The page a rail row opens on this line: its own, or none where the Design rail, or a lock on every line, takes it. */
export function railScreen<S extends BrandScreen>(screen: S | undefined, on: boolean = DESIGN_RAIL_LOCK, open: readonly string[] = DESIGN_OPEN): S | undefined {
  if (screen && LOCKED_EVERYWHERE.includes(screen.name)) return undefined
  if (!on || !screen || !DESIGN_ONLY.includes(screen.name)) return screen
  const page = 'page' in screen ? String(screen.page) : undefined
  return open.includes(screen.name) || (page !== undefined && open.includes(page)) ? screen : undefined
}

/** Rows with no page are locked on this line: the other lines' rule, or Design's own. */
export const LOCK_ROWS: boolean = LOCK_EMPTY_TABS || DESIGN_RAIL_LOCK || LOCK_SIGN_IN_MESSAGES

/** Whether a rail item with this label, empty or not, is locked on the line open now. */
export function railLocked(label: string, empty: boolean): boolean {
  return (LOCK_ROWS && empty) || (LOCK_APPS && label === 'Apps')
}

export const LOCKED_TIP = 'Not in this build.'
