import { describe, expect, it } from 'vitest'

import { isRevisit } from './revisit'
import type { BrandScreen } from './store'

/* `go` bumps `visit` on a revisit, and the screen remounts. A remount under the
   Policies list's own slider would throw away its search, filters and sort. */

describe('a revisit', () => {
  it('is the rail item for the open screen, pressed again', () => {
    expect(isRevisit({ name: 'policies' }, { name: 'policies' })).toBe(true)
    expect(isRevisit({ name: 'zones' }, { name: 'zones' })).toBe(true)
    expect(isRevisit({ name: 'display-tokens', tab: 'tokens' }, { name: 'display-tokens' })).toBe(true)
  })

  it('is never another screen, or a screen with a policy', () => {
    expect(isRevisit({ name: 'zones' }, { name: 'policies' })).toBe(false)
    expect(isRevisit({ name: 'board', policyId: 'p' }, { name: 'board', policyId: 'p', open: 'try' })).toBe(false)
  })

  it('is not a tab named on the same screen', () => {
    expect(isRevisit({ name: 'display-tokens' }, { name: 'display-tokens', tab: 'tokens' })).toBe(false)
  })
})

describe('a revisit of Sign-in activity', () => {
  /* Proposed's view tab opens the route, so the page keeps its search and its focus; Today's tab never navigates. */
  it('is not a change of view', () => {
    expect(isRevisit({ name: 'sign-in-activity' }, { name: 'sign-in-activity', view: 'changes' })).toBe(false)
    expect(isRevisit({ name: 'sign-in-activity', view: 'changes' }, { name: 'sign-in-activity' })).toBe(false)
    expect(isRevisit({ name: 'sign-in-activity' }, { name: 'sign-in-activity' })).toBe(true)
    expect(isRevisit({ name: 'sign-in-activity', view: 'sign-ins' }, { name: 'sign-in-activity' })).toBe(true)
  })
})

describe('a revisit of a sign-in page field in Proposed', () => {
  /* A search result opens a brand, a tab or a field of an admin page, or the dashboard at a field: the page keeps its draft. */
  it('a field on a sign-in page is not a revisit', () => {
    const open: BrandScreen = { name: 'admin', page: 'branding' }
    expect(isRevisit(open, { name: 'admin', page: 'branding', brand: 'default', tab: 'registration', field: 'idpsByGroup' })).toBe(false)
    expect(isRevisit(open, { name: 'admin', page: 'branding', tab: 'registration' })).toBe(false)
    expect(isRevisit(open, { name: 'admin', page: 'branding', brand: 'default' })).toBe(false)
    expect(isRevisit({ name: 'admin', page: 'custom-providers' }, { name: 'admin', page: 'custom-providers', field: 'defaultSenderName' })).toBe(false)
    expect(isRevisit({ name: 'org-dashboard' }, { name: 'org-dashboard', field: 'dashboardHeading' })).toBe(false)
    /* The rail row, pressed again, is still a revisit. */
    expect(isRevisit(open, { name: 'admin', page: 'branding' })).toBe(true)
    expect(isRevisit({ name: 'org-dashboard' }, { name: 'org-dashboard' })).toBe(true)
  })
})

describe('a revisit of Settings and Authentication methods in Proposed', () => {
  /* A search result moves the page to a section, tab or field; the page keeps its draft, so it must not remount. */
  it('is not a move that changes only the section or the field', () => {
    expect(isRevisit({ name: 'console-settings', section: 'general' }, { name: 'console-settings', section: 'billing', field: 'licenses' })).toBe(false)
    expect(isRevisit({ name: 'console-settings' }, { name: 'console-settings', field: 'x' })).toBe(false)
    expect(isRevisit({ name: 'console-settings' }, { name: 'console-settings' })).toBe(true)
    expect(isRevisit({ name: 'methods', tab: 'general' }, { name: 'methods', tab: 'general', field: 'mobileIssuer' })).toBe(false)
    expect(isRevisit({ name: 'methods' }, { name: 'methods', field: 'otp-length' })).toBe(false)
    expect(isRevisit({ name: 'methods' }, { name: 'methods' })).toBe(true)
  })
})
