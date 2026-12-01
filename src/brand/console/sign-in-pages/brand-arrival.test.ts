/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'

import editorSrc from '../../admin/branding-page.tsx?raw'
import providersSrc from '../../admin/providers-page.tsx?raw'
import dashboardSrc from '../../screens/OrganisationPages.tsx?raw'
import shellSrc from '../../Shell.tsx?raw'
import guardSrc from '../../leave-guard.tsx?raw'
import storeSrc from '../../store.tsx?raw'
import { channelOf } from '../../admin/providers-errors'
import { keepsWithoutAsking } from '../../leave-hold'
import type { BrandScreen, LeaveGuard } from '../../store'
import { flipChangesDraft } from '../flip-asks'
import { keepsBrand, keepsDashboard, keepsProviders } from './brand-arrival'

/* A Ctrl+K hit on the page already open moves it in place: no leave dialog, the draft kept. */

const hit = (p: Partial<Extract<BrandScreen, { name: 'admin' }>>): BrandScreen => ({ name: 'admin', page: 'branding', tab: 'registration', field: 'idpsByGroup', ...p })
const brandPage: BrandScreen = { name: 'admin', page: 'branding', brand: 'b' }

describe('the brand editor’s keeps predicate', () => {
  const own = { id: 'brand-2', isDefault: false }
  const def = { id: 'brand-1', isDefault: true }

  it('accepts its own brand by id, and "default" only when it is the default', () => {
    expect(keepsBrand(own, hit({ brand: 'brand-2' }))).toBe(true)
    expect(keepsBrand(def, hit({ brand: 'default' }))).toBe(true)
    expect(keepsBrand(def, hit({ brand: 'brand-1' }))).toBe(true)
    expect(keepsBrand(own, hit({ brand: 'default' }))).toBe(false)
  })

  it('rejects another brand, other pages and other screens', () => {
    expect(keepsBrand(own, hit({ brand: 'brand-1' }))).toBe(false)
    expect(keepsBrand(own, hit({ brand: undefined }))).toBe(false)
    expect(keepsBrand(own, hit({ brand: 'brand-2', page: 'custom-providers' }))).toBe(false)
    expect(keepsBrand(own, { name: 'org-dashboard', field: 'dashboardHeading' })).toBe(false)
  })
})

/* Final review, important 2: a hit on Custom providers' default sender, or on an End-user dashboard field, while that page
   is open asked to leave and dropped the draft. */
describe('the Custom providers and End-user dashboard keeps predicates', () => {
  it('Custom providers keeps a hit on one of its own fields only', () => {
    expect(keepsProviders({ name: 'admin', page: 'custom-providers', field: 'defaultSenderName' })).toBe(true)
    expect(keepsProviders({ name: 'admin', page: 'custom-providers', field: 'defaultSenderEmail' })).toBe(true)
    expect(keepsProviders({ name: 'admin', page: 'custom-providers' })).toBe(false)
    expect(keepsProviders({ name: 'admin', page: 'templates', field: 'defaultSenderName' })).toBe(false)
    expect(keepsProviders({ name: 'org-dashboard', field: 'dashboardHeading' })).toBe(false)
  })

  it('the End-user dashboard keeps a hit on one of its own fields only', () => {
    expect(keepsDashboard({ name: 'org-dashboard', field: 'dashboardLook' })).toBe(true)
    expect(keepsDashboard({ name: 'org-dashboard', field: 'dashboardHeading' })).toBe(true)
    expect(keepsDashboard({ name: 'org-dashboard' })).toBe(false)
    expect(keepsDashboard({ name: 'admin', page: 'custom-providers', field: 'dashboardHeading' })).toBe(false)
  })

  it('each page passes its predicate to its guard in Proposed only', () => {
    expect(providersSrc).toContain('useLeaveGuard({ dirty, save, keeps: proposed ? keepsProviders : undefined })')
    const call = dashboardSrc.slice(dashboardSrc.indexOf('useLeaveGuard({'))
    expect(call.slice(0, call.indexOf('\n  })'))).toContain('keeps: proposed ? keepsDashboard : undefined')
  })

  it('a hit on the default sender opens the Email tab first', () => {
    expect(channelOf('defaultSenderName')).toBe('email')
    expect(channelOf('defaultSenderEmail')).toBe('email')
    expect(channelOf('p.host')).toBeUndefined()
    expect(channelOf(undefined)).toBeUndefined()
    expect(providersSrc).toContain('const at = proposed ? channelOf(field) : undefined')
  })
})

describe('go with a kept target', () => {
  const guard = (keeps?: LeaveGuard['keeps']): LeaveGuard => ({ dirty: () => true, keeps })

  it('does not ask when the guard keeps the target', () => {
    const g = guard((to) => keepsBrand({ id: 'b', isDefault: true }, to))
    expect(keepsWithoutAsking(g, brandPage, hit({ brand: 'default' }))).toBe(true)
    expect(keepsWithoutAsking(g, brandPage, hit({ brand: 'other' }))).toBe(false)
  })

  it('asks as before for a guard with no keeps, or no guard (Today)', () => {
    expect(keepsWithoutAsking(guard(), brandPage, hit({ brand: 'default' }))).toBe(false)
    expect(keepsWithoutAsking(null, brandPage, hit({ brand: 'default' }))).toBe(false)
  })

  /* Final review, important 2.3: `go` remounts a screen for a revisit, which would drop a kept draft unasked. */
  it('never keeps a target that go would remount the screen for', () => {
    const all = guard(() => true)
    expect(keepsWithoutAsking(all, { name: 'org-dashboard', field: 'dashboardLook' }, { name: 'org-dashboard' })).toBe(false)
    expect(keepsWithoutAsking(all, { name: 'admin', page: 'custom-providers' }, { name: 'admin', page: 'custom-providers' })).toBe(false)
    expect(keepsWithoutAsking(all, { name: 'org-dashboard' }, { name: 'org-dashboard', field: 'dashboardLook' })).toBe(true)
  })

  it('is checked before the leave request, and the guard passes keeps through', () => {
    const i = storeSrc.indexOf('keepsWithoutAsking(leaveGuard.current, screenRef.current, s)')
    expect(i).toBeGreaterThan(0)
    expect(i).toBeLessThan(storeSrc.indexOf('else requestLeave(run)'))
    expect(guardSrc).toContain('keeps: (to) => latest.current.keeps?.(to) ?? false')
  })
})

/* Final review, important 1.3: the Console switch kept these pages mounted and dropped their Proposed edits out of the
   draft without asking. */
describe('the Console switch on a page whose draft it changes', () => {
  it('names the sign-in pages, Custom providers and the End-user dashboard', () => {
    expect(flipChangesDraft({ name: 'admin', page: 'branding' })).toBe(true)
    expect(flipChangesDraft({ name: 'admin', page: 'branding', brand: 'default', tab: 'registration' })).toBe(true)
    expect(flipChangesDraft({ name: 'admin', page: 'custom-providers' })).toBe(true)
    expect(flipChangesDraft({ name: 'org-dashboard' })).toBe(true)
    expect(flipChangesDraft({ name: 'admin', page: 'templates' })).toBe(false)
    expect(flipChangesDraft({ name: 'org-console' })).toBe(false)
    expect(flipChangesDraft({ name: 'zones' })).toBe(false)
  })

  it('asks before a real flip there, and keeps the Authentication methods rule as it was', () => {
    const shell = shellSrc.replace(/\/\*[\s\S]*?\*\//g, '')
    const methods = shell.indexOf("if (screen.name === 'methods') requestLeave(flip)")
    const pages = shell.indexOf('else if (v !== picked && flipChangesDraft(screen)) requestLeave(flip)')
    expect(methods).toBeGreaterThan(0)
    expect(pages).toBeGreaterThan(methods)
    expect(pages).toBeLessThan(shell.indexOf('else flip()'))
  })

  it('starts each page’s draft again from what is saved after a flip', () => {
    for (const [raw, reset] of [
      [editorSrc, 'setDraft(brand)\n    setExtras(stored)'],
      [providersSrc, 'setDraft(saved)'],
      [dashboardSrc, 'setDraft(org.dashboard)\n      setLook(savedLook)'],
    ] as const) {
      /* Line endings as stored: a Windows checkout has CRLF (core.autocrlf), so read the text with LF before matching. */
      const src = raw.replace(/\r\n/g, '\n')
      const at = src.indexOf('if (drawnFor !== proposed) {')
      expect(at).toBeGreaterThan(0)
      expect(src.slice(at, src.indexOf('\n  }\n', at))).toContain(reset)
    }
  })
})

describe('the editor', () => {
  it('is keyed by brand alone, so a hit on it keeps the draft', () => {
    expect(editorSrc).toContain('<BrandEditor key={brand.id} brand')
    expect(editorSrc).not.toContain('arrival.visit')
    expect(editorSrc).not.toMatch(/key=\{`\$\{brand\.id\}\|/)
  })

  it('moves to the route’s tab in place and holds the guard’s keeps only in Proposed', () => {
    expect(editorSrc).toContain('setTab(screen.tab)')
    expect(editorSrc).toContain('keeps: proposed ? (to) => keepsBrand(brand, to) : undefined')
  })

  /* Final review, important 1.2: the list's next brand opened on the last search hit's tab and field. */
  it('spends the last hit’s tab and field on the way back to the list and on a brand opened from it', () => {
    for (const fn of ['const openFromList = (id: string) => {', 'const back = () => {']) {
      const at = editorSrc.indexOf(fn)
      expect(at, fn).toBeGreaterThan(0)
      const body = editorSrc.slice(at, editorSrc.indexOf('\n  }\n', at))
      expect(body).toContain('setArrivalTab(undefined)')
      expect(body).toContain('spendFocus(screen)')
    }
    expect(editorSrc).toContain('onBack={back}')
    expect(editorSrc).toContain('<BrandList onOpen={openFromList} />')
  })
})
