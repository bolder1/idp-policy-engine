import type { Features } from './edition'
import type { BrandScreen } from './store'
import { CHECKS_WITHHELD, TESTER, TESTER_WITHHELD } from './tester'
import { shows } from './rollout'
import { ADMIN_PAGES, adminPageOn } from './admin/pages'
import { EMAIL_ON_THEN } from './policy-email'
import { proposedOnly } from './console/proposed-only'

/* Risk signal profile and External Hooks: Design only (rollout.ts `riskAndHooks`). */
const RISK_AND_HOOKS: boolean = shows('riskAndHooks')
const RISK_AND_HOOKS_SCREENS: ReadonlyArray<BrandScreen['name']> = ['risk-signals', 'hooks']
/* Settings → Appearance: Design only (rollout.ts `appearance`). */
const APPEARANCE_PAGE: boolean = proposedOnly('appearance')
/* Customization → Admin console, End-user dashboard, Announcements: Design only (rollout.ts `organisation`). */
const ORGANISATION_PAGES: boolean = proposedOnly('organisation')
const ORGANISATION_SCREENS: ReadonlyArray<BrandScreen['name']> = ['org-console', 'org-dashboard', 'org-announcements']

/* -----------------------------------------------------------------------------
   Pages an edition can withhold, and the flag that holds each back.

   Lite keeps the tenant-wide Sign-in tests page off (edition.ts,
   `policyTesting`). The places that read this can never disagree: All
   Policies' bar leaves its Sign-in tests button out (Policies.tsx), the rail
   leaves out any item whose page is withheld (Shell.tsx), and a route that
   still names the page — a stale link, a board's "Open Sign-in tests" from
   before an edition switch — lands on the policies instead (BrandApp.tsx).
   Keyed by screen, so the rail's tree stays the console's own.
   -------------------------------------------------------------------------- */

export const SCREEN_FEATURE: Partial<Record<BrandScreen['name'], keyof Features>> = {
  'sign-in-tests': 'policyTesting',
}

/** Whether this edition offers the screen. A screen no flag holds back always is. */
/* The Settings page on every line (rollout `settingsEveryLine`). */
const SETTINGS_EVERY_LINE: boolean = shows('settingsEveryLine')

export function screenOffered(screen: Pick<BrandScreen, 'name'> | undefined, features: Features): boolean {
  if (TESTER && screen && TESTER_WITHHELD.includes(screen.name)) return false
  if (CHECKS_WITHHELD && screen && (screen.name === 'sign-in-activity' || screen.name === 'sign-in-tests')) return false
  if (!RISK_AND_HOOKS && screen && RISK_AND_HOOKS_SCREENS.includes(screen.name)) return false
  /* The copied admin pages are Design only (admin/pages.ts), but for Settings, open on every line where
     `settingsEveryLine` says so (the top bar's gear, Shell.tsx `SETTINGS_SCREEN`). */
  const settingsOnly = SETTINGS_EVERY_LINE && screen?.name === 'admin' && (screen as { page?: string }).page === 'settings'
  /* The device pages open wherever the Devices revamp is (admin/pages.ts `DEVICE_PAGES`). */
  const devicePage = screen?.name === 'admin' && adminPageOn((screen as { page?: string }).page)
  if (!ADMIN_PAGES && !settingsOnly && !devicePage && (screen?.name === 'admin' || screen?.name === 'console-settings')) return false
  if (!APPEARANCE_PAGE && screen?.name === 'settings') return false
  if (!ORGANISATION_PAGES && screen && ORGANISATION_SCREENS.includes(screen.name)) return false
  /* Email templates under Policies are Design only (rollout `emailOnThen`). */
  if (!EMAIL_ON_THEN && screen?.name === 'email-templates') return false
  const flag = screen ? SCREEN_FEATURE[screen.name] : undefined
  return !flag || features[flag]
}
