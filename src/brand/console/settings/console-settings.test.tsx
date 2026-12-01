/// <reference types="vite/client" />
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import pageSrc from './ConsoleSettingsPage.tsx?raw'
import shellSrc from '../../Shell.tsx?raw'
import appSrc from '../../BrandApp.tsx?raw'
import storeSrc from '../../store.tsx?raw'
import editionSrc from '../../edition-screens.ts?raw'
import guardSrc from '../../leave-guard.tsx?raw'
import sliderSrc from '../../admin/FormSlider.tsx?raw'
import cardsSrc from '../../admin/account-pages.tsx?raw'
import scopesSrc from '../../admin/automation-pages.tsx?raw'
import draftSrc from '../../screens/console-draft.ts?raw'
import { ADMIN_CONSOLE, CONSOLE_SETTINGS_PLACEMENT, blockKey, topLevelKey } from './placement'
import { CONSOLE_SETTINGS_SECTIONS } from './sections'
import { SETTINGS_CATALOGUE } from './settings-catalogue'
import { CONSOLE_FIELDS, DEFAULT_LABELS } from '../../screens/console-draft'
import { holdLeaveGuard } from '../../leave-hold'
import type { LeaveGuard } from '../../store'
import { buildIndex, search, type SearchSources } from '../../global-search'
import { proposedRowFor, proposedSearchPages, proposedSections, rowById } from '../proposed-nav'

/* The Proposed Settings page: only the settings that are the whole organisation's (spec 2026-11-28-console-round2-one-home,
   5.1). Rendered as static markup with the Design line mocked, one section at a time. */

const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

type Mod = typeof import('./ConsoleSettingsPage')
let mod: Mod
let Provider: typeof import('../../store').BrandProvider

beforeAll(async () => {
  vi.resetModules()
  vi.doMock('../../lines', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../lines')>()
    return { ...actual, LINE: 'design' }
  })
  mod = await import('./ConsoleSettingsPage')
  Provider = (await import('../../store')).BrandProvider
}, 30_000)

afterAll(() => {
  vi.doUnmock('../../lines')
  vi.resetModules()
})

const draw = (section: string): string => {
  const Page = mod.ConsoleSettingsPage
  const node: ReactNode = (
    <Provider>
      <Page section={section as Parameters<typeof Page>[0]['section']} />
    </Provider>
  )
  return renderToStaticMarkup(node)
}

const SECTION_IDS = ['general', 'sessions', 'lifecycle', 'notifications', 'developer', 'billing'] as const

describe('the Proposed Settings page', { timeout: 30_000 }, () => {
  it('lists the six sections in order', () => {
    expect(CONSOLE_SETTINGS_SECTIONS.map((s) => s.id)).toEqual([...SECTION_IDS])
    expect(CONSOLE_SETTINGS_SECTIONS.map((s) => s.label)).toEqual(['General', 'Sign-in and sessions', 'User lifecycle', 'Notifications', 'Developer', 'Billing'])
    const out = draw('general')
    expect(out).toContain('<h1')
    for (const s of CONSOLE_SETTINGS_SECTIONS) expect(text(out)).toContain(s.label)
  })

  it('General holds languages and the admin console; the dashboard look lives on the End-user dashboard', () => {
    const out = draw('general')
    const t = text(out)
    for (const s of ['Enable localization', 'Select default language', 'Console identity', 'Defaults for admins']) expect(t).toContain(s)
    expect(t).not.toContain('Look and feel of the end-user dashboard')
    expect(out).not.toContain('data-setting="dashboardLook"')
  })

  it('no Moving tags remain', () => {
    for (const id of SECTION_IDS) expect(draw(id), id).not.toContain('Moving to')
    expect(strip(pageSrc)).not.toContain('Moving to')
  })

  it('Sign-in and sessions leaves out what moved to Authentication methods', () => {
    const out = draw('sessions')
    const t = text(out)
    expect(t).toContain('Prevent concurrent sign-ins')
    expect(t).toContain('Enable session time out')
    expect(t).not.toContain('Show IdPs based on user groups')
    expect(t).toContain('Prevent credentials auto-save')
    expect(t).not.toContain('Enforce')
    expect(t.toLowerCase()).not.toContain('passkey')
    expect(t).not.toContain('Force users to change password on first sign-in')
    expect(out).not.toContain('data-setting="idpsByGroup"')
  })

  it('User lifecycle holds reverification and deletion; onboarding moved to the sign-in pages', () => {
    const out = draw('lifecycle')
    const t = text(out)
    for (const s of ['User reverification', 'Force user re-verification', 'User deletion']) expect(t).toContain(s)
    expect(t).not.toContain('User onboarding')
    expect(t).not.toContain('Enable user auto registration')
    expect(out).not.toContain('data-setting="autoRegistration"')
  })

  it('Notifications draws the event table', () => {
    const out = draw('notifications')
    expect(out).toContain('badm-ops__events')
    expect(text(out)).toContain('Audience')
  })

  it('Developer holds the API keys and the custom scopes list', () => {
    const t = text(draw('developer'))
    for (const s of ['Customer key', 'Version number', 'Custom scopes', 'Scope name']) expect(t).toContain(s)
  })

  it('Billing holds licenses and saved cards', () => {
    const t = text(draw('billing'))
    for (const s of ['Premium license', 'Make payment', 'Saved cards', 'Name on card']) expect(t).toContain(s)
  })

  it('draws no moved setting on any section', () => {
    for (const id of SECTION_IDS) {
      const t = text(draw(id))
      for (const gone of [
        'OTP length',
        'Mobile app issuer name',
        'Device profile expiry',
        'Enable password recovery via email',
        'Send password reset link to registered email',
        'Send OTP to registered email',
        'Send password reset link to alternate email',
        'Send OTP to alternate email',
        'Enable two factor (MFA) at sign-in',
      ])
        expect(t).not.toContain(gone)
    }
  })

  /* The save bar holds the one orange button; an embedded list's add button and Make payment are secondary here. */
  it('draws no orange button in any section while nothing has changed', () => {
    for (const id of SECTION_IDS) expect({ id, brand: draw(id).match(/bx-btn--brand/g)?.length ?? 0 }).toEqual({ id, brand: 0 })
    expect(text(draw('developer'))).toContain('Add scope')
    expect(text(draw('billing'))).toContain('Make payment')
  })

  it('marks every Admin console field for search, Environment and each default', () => {
    const out = draw('general')
    for (const key of ['consoleEnvironment', 'consoleDefaultsReach', 'consoleDefault-timeZone', 'consoleDefault-pageSize']) expect(out, key).toContain(`data-setting="${key}"`)
    expect(out).toContain(`data-setting="${ADMIN_CONSOLE}"`)
  })

  it('places every field it draws', () => {
    const p = CONSOLE_SETTINGS_PLACEMENT
    expect(Object.keys(p)).toEqual([...SECTION_IDS])
    const all = Object.values(p).flat()
    expect(all.length).toBeGreaterThan(20)
    expect(new Set(all.map((f) => f.key)).size).toBe(all.length)
    for (const f of all) expect(f.label.length).toBeGreaterThan(0)
    const keys = (id: (typeof SECTION_IDS)[number]) => p[id].map((f) => f.key)
    expect(keys('general')).not.toContain('dashboardLook')
    expect(keys('sessions')).toEqual(expect.arrayContaining(['preventConcurrent', 'sessionTimeout', 'noAutoSave']))
    expect(keys('sessions')).not.toContain('idpsByGroup')
    for (const gone of ['changeOnFirst', 'enforce2fa', 'passkey', 'otpLength', 'issuerName', 'deviceExpiry']) expect(all.map((f) => f.key)).not.toContain(gone)
    expect(keys('lifecycle')).toEqual(expect.arrayContaining(['reverify', 'allowDeletion']))
    expect(keys('lifecycle')).not.toContain('autoRegistration')
    /* Every placed key is a drawn data-setting, or lands on its block when its row is not drawn now (Label, Colour). */
    for (const id of SECTION_IDS) {
      const out = draw(id)
      for (const f of p[id]) {
        const top = topLevelKey(f.key)
        const block = blockKey(top)
        const lands = out.includes(`data-setting="${top}"`) || (!!block && out.includes(`data-setting="${block}"`))
        expect(`${id}.${f.key}: ${lands}`).toBe(`${id}.${f.key}: true`)
      }
    }
  })
})

describe('the Admin console in search', () => {
  const SOURCES: SearchSources = { pages: [], policies: [], apps: [], users: [], groups: [], zones: [], fingerprints: [], riskProfiles: [], hooks: [], settings: SETTINGS_CATALOGUE }
  const found = (q: string) => search(buildIndex(SOURCES), q).flatMap((g) => g.hits.map((h) => h.label))

  it('places each of the form’s fields, under the form’s own labels, on General', () => {
    const general = CONSOLE_SETTINGS_PLACEMENT.general.map((f) => f.label)
    for (const label of ['Environment', 'Label', 'Colour', 'Defaults reach', ...Object.values(DEFAULT_LABELS)]) expect(general).toContain(label)
    expect(general).not.toContain('Admin console')
    for (const f of CONSOLE_FIELDS) {
      const hits = SETTINGS_CATALOGUE.filter((e) => e.label === f.label)
      expect(hits, f.key).toHaveLength(1)
      expect(hits[0].screen).toEqual({ name: 'console-settings', section: 'general', field: f.key })
    }
  })

  it('finds "environment", "time zone" and "rows per page"', () => {
    expect(found('environment')).toEqual(expect.arrayContaining(['Environment', 'Label', 'Colour']))
    expect(found('time zone')).toContain('Time zone')
    expect(found('rows per page')).toContain('Rows per page')
  })

  it('lands a field that is not drawn on the Admin console block', () => {
    for (const f of CONSOLE_FIELDS) expect(blockKey(f.key)).toBe(ADMIN_CONSOLE)
    expect(blockKey('sessionTimeout')).toBeUndefined()
  })
})

describe('the Settings row in Proposed', () => {
  const all = () => true
  const sections = proposedSections(true, all)

  it('is one page with no hub tabs', () => {
    const row = rowById(sections, 'settings')
    expect(row?.screen).toEqual({ name: 'console-settings' })
    expect(row?.tabs).toBeUndefined()
  })

  it('lights for the pages that now live inside it', () => {
    for (const screen of [
      { name: 'console-settings' as const },
      { name: 'admin' as const, page: 'licenses' as const },
      { name: 'admin' as const, page: 'manage-cards' as const },
      { name: 'admin' as const, page: 'custom-scopes' as const },
      { name: 'admin' as const, page: 'settings' as const },
      { name: 'org-console' as const },
    ]) {
      expect({ screen, row: proposedRowFor(screen, sections).row }).toEqual({ screen, row: 'settings' })
    }
    /* Other admin pages do not light it. */
    expect(proposedRowFor({ name: 'admin', page: 'reports' }, sections).row).toBe('reports')
  })

  /* One result per place: Licenses, Saved cards and Custom scopes are settings; the Admin console, found field by
     field as settings, is listed once as a page. */
  it('search reaches the four pages that had tabs, by their section, once each', () => {
    const pages = proposedSearchPages(sections, true)
    expect(pages.filter((p) => p.label === 'Admin console')).toEqual([{ label: 'Admin console', meta: 'Settings', screen: { name: 'console-settings', section: 'general' } }])
    expect(SETTINGS_CATALOGUE.some((e) => e.label === 'Admin console')).toBe(false)
    const want: [string, string, string][] = [
      ['Licenses', 'billing', 'licenses'],
      ['Saved cards', 'billing', 'savedCards'],
      ['Custom scopes', 'developer', 'customScopes'],
    ]
    for (const [label, section, field] of want) {
      expect(pages.some((p) => p.label === label), label).toBe(false)
      expect(SETTINGS_CATALOGUE.filter((e) => e.label === label).map((e) => e.screen)).toEqual([{ name: 'console-settings', section, field }])
    }
    /* No place is both a page and a setting, before migration or after. */
    for (const migrated of [true, false]) {
      const labels = new Set(SETTINGS_CATALOGUE.map((e) => e.label))
      expect(proposedSearchPages(proposedSections(migrated, all), migrated).filter((p) => labels.has(p.label))).toEqual([])
    }
  })
})

describe('the Settings page’s wiring', () => {
  const page = strip(pageSrc)

  it('has one leave guard and one save bar', () => {
    expect(page.match(/useLeaveGuard\(/g)).toHaveLength(1)
    expect(page.match(/<SaveBar/g)).toHaveLength(1)
    expect(page).toContain('useConsoleDraft()')
    expect(page).toContain('tenantSettings.use()')
  })

  /* Critical 1 of the final review: after Developer or Billing, the page lost its guard to an embedded slider. */
  it('keeps the page guard in place around the embedded sliders', () => {
    /* The body sits in the host; the page's guard is keyed, outside it, and mounts again when a slider hands back. */
    expect(page).toContain('<LeaveGuardHost handBack={handBack}>{body}</LeaveGuardHost>')
    expect(page).toContain('<PageGuard key={turn} dirty={dirty} save={save} saveLabel="Save" />')
    expect(page.indexOf('<PageGuard')).toBeGreaterThan(page.indexOf('</LeaveGuardHost>'))
    expect(page).toContain('const handBack = useCallback(() => setTurn((t) => t + 1), [])')
    /* The three embedded bodies say so; Today's pages pass nothing and keep their behaviour. */
    for (const s of ['<CustomScopesPage embedded', '<LicensesBody embedded', '<ManageCardsPage embedded']) expect(page).toContain(s)
    /* An embedded slider guards only while open, and its release hands back. */
    expect(strip(sliderSrc)).toContain('active: !embedded || open')
    expect(strip(scopesSrc)).toContain('embedded={embedded}')
    expect(strip(cardsSrc)).toContain('embedded={embedded}')
    const guard = strip(guardSrc)
    expect(guard).toContain('const handBack = useContext(GuardHost)')
    expect(guard).toContain('return holdLeaveGuard(registered, active, registerLeaveGuard, releaseLeaveGuard, handBack)')
  })

  it('holds the store’s one guard: a closed slider leaves the page’s, an open one takes it, a shut one hands it back', () => {
    /* The store's one slot, as store.tsx's registerLeaveGuard and releaseLeaveGuard keep it. */
    const held: { g: LeaveGuard | null } = { g: null }
    const register = (g: LeaveGuard) => {
      held.g = g
    }
    const release = (g: LeaveGuard) => {
      if (held.g === g) held.g = null
    }
    const pageGuard = (): LeaveGuard => ({ dirty: () => true })
    let pageHeld = pageGuard()
    const remountPage = () => {
      pageHeld = pageGuard()
      holdLeaveGuard(pageHeld, true, register, release, null)
    }
    const slider: LeaveGuard = { dirty: () => false }

    /* The page mounts; the Developer section mounts its slider, shut: nothing changes. */
    holdLeaveGuard(pageHeld, true, register, release, null)
    expect(holdLeaveGuard(slider, false, register, release, remountPage)).toBeUndefined()
    expect(held.g).toBe(pageHeld)
    /* The slider opens: it guards. It shuts: the page's guard is back (mounted again). */
    const shut = holdLeaveGuard(slider, true, register, release, remountPage)
    expect(held.g).toBe(slider)
    shut?.()
    expect(held.g).toBe(pageHeld)
    expect(held.g?.dirty()).toBe(true)
    /* Without a host (Today's pages), a release only releases. */
    const today = holdLeaveGuard(slider, true, register, release, null)
    today?.()
    expect(held.g).toBeNull()
  })

  /* Spec 5.1 item 5: moving between sections of the one page never asks. */
  it('lets a search result move the page between its sections without the leave guard', () => {
    const store = strip(storeSrc)
    expect(store).toContain("const CONSOLE_PROPOSED: boolean = shows('consoleProposed')")
    expect(store).toContain('if (CONSOLE_PROPOSED && staysOnSettingsPage(screenRef.current, s)) run()')
    expect(store).toContain('else requestLeave(run)')
  })

  it('toasts once for a save of any sections, the Admin console with them', () => {
    expect(page.match(/showToast\('Settings saved\.'\)/g)).toHaveLength(1)
    expect(page).toContain('consoleDraft.save({ quiet: true })')
    expect(page).not.toContain('Admin console saved')
    /* The Admin console's own page still says its own. */
    expect(strip(draftSrc)).toContain("if (!opts?.quiet) showToast('Admin console saved')")
  })

  it('focuses a searched field once per navigation', () => {
    expect(page).toContain('firstFocus(screen, () => focusSetting(root.current, key)')
    expect(page).toContain('}, [field, screen])')
  })

  it('is a route with a case and a warm import', () => {
    expect(strip(storeSrc)).toContain("{ name: 'console-settings'; section?: ConsoleSettingsSection; field?: string }")
    const app = strip(appSrc)
    expect(app).toContain("case 'console-settings':")
    expect(app).toContain("import('./console/settings/ConsoleSettingsPage')")
    expect(app.match(/console\/settings\/ConsoleSettingsPage/g)!.length).toBeGreaterThanOrEqual(2)
    expect(strip(editionSrc)).toContain("screen?.name === 'console-settings'")
  })

  it('opens from the gear in Proposed, and Today’s gear is unchanged', () => {
    const shell = strip(shellSrc)
    expect(shell).toContain("const settingsScreen: BrandScreen | undefined = proposed ? { name: 'console-settings' } : SETTINGS_SCREEN")
    expect(shell).toContain('go(settingsScreen)')
    expect(shell).toContain("screen.name === 'admin' && screen.page === 'settings'")
  })
})

import { settingsReviewRows } from './review'
import { tenantSettings } from '../../admin/seed3-ops'

describe('the Settings page’s review', () => {
  it('lists changed tenant settings as before and after, beside the console rows', () => {
    const saved = tenantSettings.get()
    const draft = structuredClone(saved)
    draft.values.preventConcurrent = !saved.values.preventConcurrent
    draft.values.defaultLanguage = saved.values.defaultLanguage === 'de' ? 'fr' : 'de'
    const event = Object.keys(saved.notify)[0]
    draft.notify[event] = { ...saved.notify[event], on: !saved.notify[event].on }
    const rows = settingsReviewRows(saved, draft)
    const by = (label: string) => rows.find((r) => r.label === label)
    expect(by('Prevent concurrent sign-ins')).toMatchObject({ group: 'Sign-in and sessions', before: saved.values.preventConcurrent ? 'On' : 'Off' })
    expect(by('Select default language')).toMatchObject({ group: 'General', after: expect.stringMatching(/German|French/) })
    expect(by(event)).toMatchObject({ group: 'Notifications' })
    expect(rows).toHaveLength(3)
    expect(settingsReviewRows(saved, saved)).toEqual([])
  })

  it('merges both kinds in the page', () => {
    expect(strip(pageSrc)).toContain('review={[...consoleDraft.review, ...settingsReviewRows(saved, draft)]}')
  })
})
