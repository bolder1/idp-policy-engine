import { shows } from '../rollout'
import type { WidgetId } from './catalog'

/* -----------------------------------------------------------------------------
   The phase 1 base Dashboard (owner, 10 Dec 2026), for Dev handoff and Tester (rollout.ts dashboardBase).

   One board, Overview, and no way to make another: no tabs, no New dashboard, no ⋮ (Rename, Duplicate, Save as
   template, Wall mode, Share, Email report, Delete), no Layouts, no first-visit gallery, no themes, no Classic / New
   switch. Customize stays for adding, removing, moving and resizing widgets, with Undo, Reset and Done.

   His widget sheet, in his order: the defaults sit on the board at first, the rest wait in Add widgets. Nothing
   outside the two lists is offered (withheld.ts). The board is kept under a key of its own (model.ts), so the full
   Dashboard's boards in the same browser are never touched.

   Where each widget's numbers are stored is in the owner's widget sheet ("Stored" column), not here: the repo is public.
   -------------------------------------------------------------------------- */

export const BASE: boolean = shows('dashboardBase')

/** On the board at first. Round 2 (owner's review, 10 Dec: "not rich enough … 4 cards at the top and the rest at the
    bottom"): the four cards Design's Overview opens with, then his widgets, then the ones today's console leans on.
    Both sign-in widgets answer "User sign-in activity across apps" (his pick). Round 3 (same day): Apps by type and
    Pending approvals off the board, into Add widgets ("if the user wants they will add"). */
export const BASE_DEFAULTS: readonly WidgetId[] = [
  'sign-ins-total',
  'blocked-total',
  'mfa',
  'active-policies',
  'sign-ins',
  'top-apps',
  'user-status',
  'license',
  'shortcuts',
  'methods',
  'admin-activity',
  'service-health',
  'top-users',
  'suspicious',
  'recent-sign-ins',
]

/** In Add widgets, not placed: the rest of his sheet, and today's widgets that read the same tenant. */
export const BASE_CUSTOM: readonly WidgetId[] = [
  'app-types',
  'approvals',
  'idps',
  'trusted-devices',
  'mfa-delivery',
  'success-rate',
  'heatmap',
  'blocked',
  'locations',
  'registrations',
  'dormant',
  'lockouts',
  'expiring',
  'directory',
]

/** Every widget the base offers. */
export const BASE_WIDGETS: ReadonlySet<WidgetId> = new Set<WidgetId>([...BASE_DEFAULTS, ...BASE_CUSTOM])

/** The widgets the base brought, which Design's library offers too (rollout.ts dashboardPhase1Widgets). */
export const PHASE1_WIDGETS: readonly WidgetId[] = ['app-types', 'user-status', 'idps', 'trusted-devices']

/** The team's three (owner, 15 Dec 2026; rollout.ts dashboardOpsWidgets): on the base's board, and in Design's library
    on no Design board. */
export const OPS_WIDGETS: readonly WidgetId[] = ['service-health', 'top-users', 'suspicious']
