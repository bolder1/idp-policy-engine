import type { BrandScreen } from '../../store'

/* Arriving from search (Ctrl+K) at a field of the page open now. The page holds the leave guard, and a hit inside it is a
   move inside the page: it keeps the draft and never asks (spec 5.1, item 5). Each predicate is that page's guard `keeps`
   in Proposed. */

/** True when `to` is the Sign-in pages route for this brand: its own id, or `'default'` for the default brand. */
export function keepsBrand(brand: { id: string; isDefault?: boolean }, to: BrandScreen): boolean {
  return to.name === 'admin' && to.page === 'branding' && (to.brand === brand.id || (to.brand === 'default' && !!brand.isDefault))
}

/** True when `to` is a field of Custom providers (the default sender). */
export function keepsProviders(to: BrandScreen): boolean {
  return to.name === 'admin' && to.page === 'custom-providers' && !!to.field
}

/** True when `to` is a field of the End-user dashboard (Look and feel, Heading). */
export function keepsDashboard(to: BrandScreen): boolean {
  return to.name === 'org-dashboard' && !!to.field
}
