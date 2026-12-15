import { shows } from '../rollout'

/* -----------------------------------------------------------------------------
   The live console's admin pages, copied on Design (owner, 26 Nov 2026: "in design role only try to replicate all the
   pages that we have in our current product first for admin").

   Each page keeps the live console's fields, words (in sentence case) and order, drawn with this console's controls
   (product parity, 21 Sep). They work on seed data: add, edit and delete change the page until a reload. Built in
   rounds, thin pages first; a page is in `BUILT` once it has a screen, and only then does its rail row open it.

   The research is docs/research/admin-pages-26-nov/ (local only).
   -------------------------------------------------------------------------- */

export const ADMIN_PAGES: boolean = shows('adminPages')

export type AdminPageId =
  /* Round 1: thin pages */
  | 'getting-started'
  | 'profile-fields'
  | 'shared-identity'
  | 'group-fields'
  | 'membership-fields'
  | 'auto-assign'
  | 'custom-scopes'
  | 'inline-hook'
  | 'approvals'
  | 'mfa-agents'
  | 'manage-cards'
  /* Round 2 */
  | 'progressive-profiling'
  | 'siem'
  | 'reports'
  | 'licenses'
  /* Round 3 */
  | 'identity-providers'
  | 'branding'
  | 'custom-providers'
  | 'templates'
  | 'rules'
  | 'workflows'
  | 'provisioning'
  | 'trusted-devices'
  | 'mdm'
  | 'settings'

/** The pages with a screen. A rail row names its page only when it is here, so an unbuilt one stays "Coming soon". */
export const BUILT: readonly AdminPageId[] = [
  'getting-started',
  'profile-fields',
  'shared-identity',
  'group-fields',
  'membership-fields',
  'auto-assign',
  'custom-scopes',
  'inline-hook',
  'approvals',
  'mfa-agents',
  'manage-cards',
  /* Round 2 */
  'progressive-profiling',
  'siem',
  'reports',
  'licenses',
  /* Round 3 */
  'identity-providers',
  'provisioning',
  'branding',
  'custom-providers',
  'templates',
  'rules',
  'workflows',
  'trusted-devices',
  'mdm',
  'settings',
]

/** The device pages open on every line the Devices revamp is on, though the other admin pages stay Design only
 *  (rollout `devicesLive`; owner, 15 Dec 2026, picked the revamp for Dev handoff and Tester): All Devices, MFA Agents,
 *  MDM Configuration and Reports, the pages rail-lock.ts `DESIGN_OPEN` unlocks on Design. */
export const DEVICE_PAGES: readonly AdminPageId[] = shows('devicesLive') ? ['trusted-devices', 'mfa-agents', 'mdm', 'reports'] : []

/** Whether this admin page opens on the line open now. */
export function adminPageOn(page: string | undefined): boolean {
  return ADMIN_PAGES || (page !== undefined && (DEVICE_PAGES as readonly string[]).includes(page))
}

/** The screen a rail row opens for this page, or none while the page is not built or not on this line. */
export function adminScreen(page: AdminPageId): { name: 'admin'; page: AdminPageId } | undefined {
  return adminPageOn(page) && BUILT.includes(page) ? { name: 'admin', page } : undefined
}
