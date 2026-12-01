import { describe, expect, it } from 'vitest'
import type { BrandScreen } from '../store'
import type { AdminPageId } from '../admin/pages'
import { buildIndex, search } from '../global-search'
import { proposedBadges, proposedRowFor, proposedSearchPages, proposedSections, rowById, type RowId } from './proposed-nav'

const all = () => true

const ROW_LABELS = [
  'Home',
  'Users',
  'Groups',
  'Devices',
  'Identity providers',
  'Provisioning',
  'Applications',
  'Policies',
  'Authentication methods',
  'Requests',
  'Zones',
  'Device profiles',
  'Risk signal profiles',
  'Hooks',
  'Sign-in pages',
  'Email and SMS',
  'End-user dashboard',
  'Announcements',
  'Workflows',
  'Automation rules',
  'Sign-in activity',
  'Audit log',
  'Reports',
  'Log streaming',
  'Settings',
]

const tabLabels = (id: RowId, migrationStarted = true) => rowById(proposedSections(migrationStarted, all), id)?.tabs?.map((t) => t.label)

describe('the Proposed rail model', () => {
  it('draws the approved tree after migration', () => {
    const sections = proposedSections(true, all)
    expect(sections.map((s) => s.title)).toEqual([undefined, 'Directory', 'Access', 'Libraries', 'Branding', 'Automation', 'Monitoring', undefined])
    expect(sections.flatMap((s) => s.rows.map((r) => r.label))).toEqual(ROW_LABELS)
    expect(sections.flatMap((s) => s.rows)).toHaveLength(25)
  })

  it('names the old group before migration', () => {
    const before = rowById(proposedSections(false, all), 'policies')
    expect(before?.label).toBe('Old policies')
    expect(before?.screen).toEqual({ name: 'old-login' })
    expect(before?.tabs?.map((t) => t.label)).toEqual(['App sign-in policy', 'Password policy', 'Adaptive access policy', 'Migration'])
    const after = rowById(proposedSections(true, all), 'policies')
    expect(after?.label).toBe('Policies')
    expect(after?.screen).toEqual({ name: 'policies' })
    expect(after?.tabs).toBeUndefined()
  })

  it('hub tabs match the spec', () => {
    expect(tabLabels('users')).toEqual(['User list', 'User roles', 'User profile fields', 'Shared identities', 'Progressive profiling'])
    expect(tabLabels('groups')).toEqual(['Groups', 'Group rules', 'Group fields', 'Membership fields'])
    expect(tabLabels('devices')).toEqual(['Trusted devices', 'MFA agents', 'MDM configuration'])
    expect(tabLabels('hooks')).toEqual(['External hooks', 'Inline hooks'])
    expect(tabLabels('email-sms')).toEqual(['Providers', 'Templates', 'Sign-in messages'])
    /* Settings is one page now: its old tabs are sections of it. */
    expect(rowById(proposedSections(true, all), 'settings')?.tabs).toBeUndefined()
    expect(tabLabels('home')).toEqual(['Overview', 'Getting started'])
  })

  it('every label is sentence case and clean', () => {
    const keep = new Set(['SMS', 'MFA', 'MDM'])
    for (const migrated of [true, false]) {
      const labels = proposedSections(migrated, all).flatMap((s) => s.rows.flatMap((r) => [r.label, ...(r.tabs ?? []).map((t) => t.label)]))
      for (const label of labels) {
        expect(label).not.toMatch(/\b(log ?in|login|AI|assistant)\b/i)
        for (const word of label.split(' ').slice(1)) expect(keep.has(word) || word === word.toLowerCase()).toBe(true)
      }
    }
  })

  it('withholds what the edition does not offer', () => {
    const noActivity = proposedSections(true, (s) => s.name !== 'sign-in-activity')
    const monitoring = noActivity.find((s) => s.title === 'Monitoring')
    expect(monitoring?.rows.map((r) => r.label)).toEqual(['Reports', 'Log streaming'])
    const noMdm = proposedSections(true, (s) => !(s.name === 'admin' && s.page === 'mdm'))
    expect(rowById(noMdm, 'devices')?.tabs).toHaveLength(2)
  })

  const lit = (screen: BrandScreen, migrationStarted = true) => proposedRowFor(screen, proposedSections(migrationStarted, all))

  /* Pages that are a row's or a hub tab's own screen. */
  it('lights one row per page', () => {
    const cases: [BrandScreen, RowId | null, number | null][] = [
      [{ name: 'home' }, 'home', 0],
      [{ name: 'admin', page: 'getting-started' }, 'home', 1],
      [{ name: 'users' }, 'users', 0],
      [{ name: 'user-roles' }, 'users', 1],
      [{ name: 'admin', page: 'auto-assign' }, 'groups', 1],
      [{ name: 'sign-in-activity' }, 'sign-in-activity', null],
      [{ name: 'sign-in-activity', view: 'changes', appId: 'x' }, 'audit-log', null],
      [{ name: 'admin', page: 'inline-hook' }, 'hooks', 1],
      [{ name: 'admin', page: 'templates' }, 'email-sms', 1],
      [{ name: 'console-settings' }, 'settings', null],
      [{ name: 'settings' }, null, null],
    ]
    for (const [screen, row, tab] of cases) expect({ screen, ...lit(screen) }).toEqual({ screen, row, tab })
    expect(lit({ name: 'move-policies' }, false)).toEqual({ row: 'policies', tab: 3 })
    expect(lit({ name: 'old-password' }, false)).toEqual({ row: 'policies', tab: null })
  })

  /* A hit on a field of a sign-in page, the email sender or the dashboard opens its page with params: the row stays lit. */
  it('a Registration hit lights Sign-in pages', () => {
    const cases: [BrandScreen, RowId][] = [
      [{ name: 'admin', page: 'branding', brand: 'default', tab: 'registration', field: 'idpsByGroup' }, 'sign-in-pages'],
      [{ name: 'admin', page: 'custom-providers', field: 'defaultSenderName' }, 'email-sms'],
      [{ name: 'org-dashboard', field: 'dashboardHeading' }, 'end-user-dashboard'],
    ]
    for (const [screen, row] of cases) expect({ screen, row: lit(screen).row }).toEqual({ screen, row })
  })

  /* Before migration the Old policies row has a Password policy tab that opens Authentication methods' Password tab. Only
     that tab lights it: every other Authentication methods screen lights its own row (final review, critical 2). */
  it('lights Authentication methods for its own screens before migration, and Old policies only for Password policy', () => {
    const before: [BrandScreen, RowId, number | null][] = [
      [{ name: 'methods' }, 'methods', null],
      [{ name: 'methods', tab: 'general' }, 'methods', null],
      [{ name: 'methods', tab: 'methods', field: 'otp-length' }, 'methods', null],
      [{ name: 'methods', tab: 'general', field: 'mobileIssuer' }, 'methods', null],
      /* The entry itself: the Old policies row, its Password policy tab, as the row's tabs come first (proposedRowFor). */
      [{ name: 'methods', tab: 'password' }, 'policies', 1],
      [{ name: 'methods', tab: 'password', field: 'minLength' }, 'policies', 1],
    ]
    for (const [screen, row, tab] of before) expect({ screen, ...lit(screen, false) }).toEqual({ screen, row, tab })
    /* After migration there is no Old policies row: the Password tab is Authentication methods'. */
    expect(lit({ name: 'methods', tab: 'password' })).toEqual({ row: 'methods', tab: null })
    expect(lit({ name: 'methods' })).toEqual({ row: 'methods', tab: null })
  })

  /* Pages opened from inside a row: these wait on the owner's table, PROPOSED_UNDER (spec 5.5). */
  it('lights pages opened from inside a row', () => {
    const cases: [BrandScreen, RowId, number | null][] = [
      [{ name: 'board', policyId: 'p1' } as BrandScreen, 'policies', null],
      [{ name: 'builder', policyId: 'p1' }, 'policies', null],
      [{ name: 'policy-details', policyId: 'p1' } as BrandScreen, 'policies', null],
      [{ name: 'templates' }, 'policies', null],
      [{ name: 'review-moved' }, 'policies', null],
      [{ name: 'sign-in-tests' }, 'policies', null],
      [{ name: 'move-policies' }, 'policies', null],
      [{ name: 'display-tokens' }, 'methods', null],
      [{ name: 'application', appId: 'a1' } as BrandScreen, 'applications', null],
      [{ name: 'application-new' }, 'applications', null],
      /* After migration the old console's pages are reached through the Policies page's Old policies tab. */
      [{ name: 'old-login' }, 'policies', null],
      [{ name: 'old-password' }, 'policies', null],
      [{ name: 'old-adaptive' }, 'policies', null],
    ]
    for (const [screen, row, tab] of cases) expect({ screen, ...lit(screen) }).toEqual({ screen, row, tab })
  })

  /* A tab is listed when it is a page of its own, or when it reads differently from its row (spec 5.7). */
  const extraTabsOf = (sections: ReturnType<typeof proposedSections>) =>
    sections.flatMap((s) =>
      s.rows.flatMap((r) =>
        (r.tabs ?? [])
          .filter((t) => JSON.stringify(t.screen) !== JSON.stringify(r.screen) || t.label !== r.label)
          .map((t) => ({ t, r })),
      ),
    )
  const OLD_PAGES = ['App sign-in policy', 'Password policy', 'Adaptive access policy', 'Migration']

  it('search lists rows and tabs once, after migration', () => {
    const sections = proposedSections(true, all)
    const pages = proposedSearchPages(sections, true)
    const rows = sections.flatMap((s) => s.rows.map((r) => ({ r, title: s.title })))
    for (const { r, title } of rows) expect(pages).toContainEqual(expect.objectContaining({ label: r.label, meta: title, screen: r.screen }))
    const extraTabs = extraTabsOf(sections)
    for (const { t, r } of extraTabs) expect(pages).toContainEqual({ label: t.label, meta: r.label, screen: t.screen })
    /* Plus the Admin console, a Settings section that was a tab. Licenses, Saved cards and Custom scopes, the other three,
       are found as settings (settings-catalogue.ts), not as pages too. */
    expect(pages).toHaveLength(rows.length + extraTabs.length + OLD_PAGES.length + 1)
    const keys = pages.map((p) => `${p.label}|${p.meta ?? ''}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('search names a tab that reads differently from its row', () => {
    const pages = proposedSearchPages(proposedSections(true, all), true)
    const has = (label: string, meta: string) => pages.some((p) => p.label === label && p.meta === meta)
    expect(has('Trusted devices', 'Devices')).toBe(true)
    expect(has('External hooks', 'Hooks')).toBe(true)
    expect(has('Providers', 'Email and SMS')).toBe(true)
    expect(has('User list', 'Users')).toBe(true)
    /* The same words as the row are not listed twice. */
    expect(has('Groups', 'Groups')).toBe(false)
    expect(has('Settings', 'Settings')).toBe(false)
    const before = proposedSearchPages(proposedSections(false, all), false)
    expect(before.some((p) => p.label === 'App sign-in policy' && p.meta === 'Old policies')).toBe(true)
  })

  it('search reaches the old console’s four pages after migration, once, and before it through the row’s tabs', () => {
    const OLD: Record<string, BrandScreen> = {
      'App sign-in policy': { name: 'old-login' },
      'Password policy': { name: 'methods', tab: 'password' },
      'Adaptive access policy': { name: 'old-adaptive' },
      Migration: { name: 'move-policies' },
    }
    const after = proposedSearchPages(proposedSections(true, all), true)
    for (const [label, screen] of Object.entries(OLD)) expect(after.filter((p) => p.label === label)).toEqual([{ label, meta: 'Policies', screen }])
    const before = proposedSearchPages(proposedSections(false, all), false)
    for (const [label, screen] of Object.entries(OLD)) expect(before.filter((p) => p.label === label)).toEqual([{ label, meta: 'Old policies', screen }])
    /* Through the edition filter: a page it withholds is not listed. */
    const withheld = proposedSearchPages(proposedSections(true, all), true, (s) => s.name !== 'old-adaptive')
    expect(withheld.some((p) => p.label === 'Adaptive access policy')).toBe(false)
    expect(withheld.some((p) => p.label === 'Migration')).toBe(true)
  })

  it('page keywords: logo finds Sign-in pages first', () => {
    const pages = proposedSearchPages(proposedSections(true, all), true)
    const index = buildIndex({
      pages,
      policies: [],
      apps: [],
      users: [],
      groups: [],
      zones: [],
      fingerprints: [],
      riskProfiles: [],
      hooks: [],
      settings: [{ label: 'Enable single logout', home: 'General', screen: { name: 'console-settings' } }],
    })
    const labels = (q: string) => search(index, q).flatMap((g) => g.hits).map((h) => h.label)
    expect(labels('logo')[0]).toBe('Sign-in pages')
    expect(labels('logo').indexOf('Sign-in pages')).toBeLessThan(labels('logo').indexOf('Enable single logout'))
  })

  it('page keywords: denied and why find Sign-in activity, country finds Zones', () => {
    const pages = proposedSearchPages(proposedSections(true, all), true)
    const index = buildIndex({ pages, policies: [], apps: [], users: [], groups: [], zones: [], fingerprints: [], riskProfiles: [], hooks: [] })
    const labels = (q: string) => search(index, q).flatMap((g) => g.hits).map((h) => h.label)
    expect(labels('denied')).toContain('Sign-in activity')
    expect(labels('why')).toContain('Sign-in activity')
    expect(labels('country')).toContain('Zones')
  })

  it('page keywords sit on those three rows only', () => {
    const pages = proposedSearchPages(proposedSections(true, all), true)
    expect(pages.filter((p) => p.keywords).map((p) => p.label).sort()).toEqual(['Sign-in activity', 'Sign-in pages', 'Zones'])
  })

  it('badges: Policies is new only while the row reads Policies', () => {
    const table: [boolean, boolean, boolean, Partial<Record<RowId, string>>][] = [
      [true, true, false, { policies: 'New' }],
      [true, false, false, {}],
      [false, true, false, {}],
      [false, false, false, {}],
      [true, true, true, { policies: 'New', methods: 'New' }],
      [true, false, true, { methods: 'New' }],
    ]
    for (const [migrating, started, methodsNew, want] of table) expect(proposedBadges(migrating, started, methodsNew)).toEqual(want)
  })
})

/* Spec 7: every routed screen on Design (nothing withheld), after migration, is pinned to the row it lights, or to none on
   purpose. The record is exhaustive over the BrandScreen union, so a new route cannot arrive unpinned. */
describe('the Proposed rail lights every routed screen', () => {
  const PINNED: Record<BrandScreen['name'], RowId | null> = {
    policies: 'policies',
    home: 'home',
    builder: 'policies',
    board: 'policies',
    'sign-in-tests': 'policies',
    'sign-in-activity': 'sign-in-activity',
    'email-templates': 'email-sms',
    /* One screen keyed by page: pinned page by page below. */
    admin: null,
    'policy-details': 'policies',
    'move-policies': 'policies',
    'review-moved': 'policies',
    'old-login': 'policies',
    'old-password': 'policies',
    'old-adaptive': 'policies',
    templates: 'policies',
    zones: 'zones',
    fingerprint: 'device-profiles',
    'risk-signals': 'risk',
    hooks: 'hooks',
    methods: 'methods',
    'display-tokens': 'methods',
    applications: 'applications',
    'application-new': 'applications',
    application: 'applications',
    users: 'users',
    'user-roles': 'users',
    groups: 'groups',
    /* Appearance opens from the account menu, not the rail. */
    settings: null,
    'org-console': 'settings',
    'console-settings': 'settings',
    'org-dashboard': 'end-user-dashboard',
    'org-announcements': 'announcements',
    /* The end user's own pages: no admin rail. */
    apps: null,
    account: null,
  }
  const PAGES: Record<AdminPageId, RowId> = {
    'getting-started': 'home',
    'profile-fields': 'users',
    'shared-identity': 'users',
    'progressive-profiling': 'users',
    'group-fields': 'groups',
    'membership-fields': 'groups',
    'auto-assign': 'groups',
    'trusted-devices': 'devices',
    'mfa-agents': 'devices',
    mdm: 'devices',
    'identity-providers': 'idps',
    provisioning: 'provisioning',
    approvals: 'requests',
    'inline-hook': 'hooks',
    branding: 'sign-in-pages',
    'custom-providers': 'email-sms',
    templates: 'email-sms',
    workflows: 'workflows',
    rules: 'automation-rules',
    reports: 'reports',
    siem: 'log-streaming',
    settings: 'settings',
    licenses: 'settings',
    'manage-cards': 'settings',
    'custom-scopes': 'settings',
  }
  const sections = proposedSections(true, all)

  it('pins every screen name', () => {
    for (const [name, row] of Object.entries(PINNED)) {
      expect({ name, row: proposedRowFor({ name } as BrandScreen, sections).row }).toEqual({ name, row })
    }
  })

  it('pins every admin page', () => {
    for (const [page, row] of Object.entries(PAGES)) {
      expect({ page, row: proposedRowFor({ name: 'admin', page } as BrandScreen, sections).row }).toEqual({ page, row })
    }
  })

  it('lights every row some screen opens', () => {
    const lit = new Set<RowId | null>([...Object.values(PINNED), ...Object.values(PAGES), 'audit-log'])
    for (const row of sections.flatMap((s) => s.rows)) expect(lit.has(row.id)).toBe(true)
  })
})
