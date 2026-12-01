import type { BrandScreen } from './store'

/* -----------------------------------------------------------------------------
   Is this navigation the rail item for the screen already open, pressed again?

   A revisit reopens the screen at its list: `go` bumps `visit`, and the screen
   remounts under its new key. Only for screens with no policy: a builder asked
   to open a sheet on its own policy must keep its draft.

   Nor for a sub-state named on the same screen: a tab (the page's own tab
   bar). Those are the page's own controls, and remounting under them
   would throw away the search, the filters, the sort and the focus.
   -------------------------------------------------------------------------- */
export function isRevisit(from: BrandScreen, to: BrandScreen): boolean {
  if (from.name !== to.name || 'policyId' in to) return false
  /* Sign-in activity's other view is a tab too: Proposed opens the route from it, and a remount would drop the search. */
  if (from.name === 'sign-in-activity' && to.name === 'sign-in-activity' && (from.view ?? 'sign-ins') !== (to.view ?? 'sign-ins')) return false
  /* Proposed's search opens a section or a field on Settings, and a field on Authentication methods: the page moves to it
     and keeps its draft. Today never routes to console-settings and never sets `field`. */
  if ((to.name === 'console-settings' || to.name === 'methods') && ('section' in to || 'field' in to)) return false
  /* Proposed's search opens a sign-in page's brand, tab or field, the email providers at the sender, or the dashboard at a
     field: the page moves to it and keeps its draft. Today never sets `brand`, `tab` or `field` on these routes. */
  if (to.name === 'admin' && ('brand' in to || 'tab' in to || 'field' in to)) return false
  if (to.name === 'org-dashboard' && 'field' in to) return false
  return !('tab' in to)
}
