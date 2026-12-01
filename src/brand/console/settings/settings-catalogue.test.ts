import { describe, expect, it } from 'vitest'

import { buildIndex, samePlace, screenFor, search, type SearchSources } from '../../global-search'
import { SECTIONS, type Field } from '../../admin/settings-data'
import { CONSOLE_SETTINGS_PLACEMENT } from './placement'
import { PASSWORD_FIELDS, PROPOSED_GENERAL_FIELDS } from './auth-fields'
import { KEYWORDS, SETTINGS_CATALOGUE } from './settings-catalogue'
import { DASHBOARD_FIELDS, DEFAULT_SENDER_FIELDS, REGISTRATION_FIELDS } from '../sign-in-pages/fields'

const SOURCES: SearchSources = { pages: [], policies: [], apps: [], users: [], groups: [], zones: [], fingerprints: [], riskProfiles: [], hooks: [] }

describe('the settings catalogue', () => {
  it('has no two entries with one label', () => {
    const labels = SETTINGS_CATALOGUE.map((e) => e.label)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('has exactly one entry for every placed Settings field and every Authentication methods field', () => {
    const at = (name: string, key: string, extra: object = {}) =>
      SETTINGS_CATALOGUE.filter((e) => e.screen.name === name && (e.screen as { field?: string }).field === key && Object.entries(extra).every(([k, v]) => (e.screen as Record<string, unknown>)[k] === v))
    for (const [section, fields] of Object.entries(CONSOLE_SETTINGS_PLACEMENT))
      for (const f of fields) {
        const hit = at('console-settings', f.key, { section })
        expect(hit, `${section}/${f.key}`).toHaveLength(1)
        expect(hit[0].label).toBe(f.label)
      }
    for (const f of PROPOSED_GENERAL_FIELDS) expect(at('methods', f.key, { tab: 'general' }), f.key).toHaveLength(1)
    for (const f of PASSWORD_FIELDS) expect(at('methods', f.key, { tab: 'password' }), f.key).toHaveLength(1)
  })

  it('covers the method-family settings on the Methods tab', () => {
    for (const id of ['otp-length', 'otp-validity', 'kba-verify', 'kba-limit', 'kba-change']) {
      const e = SETTINGS_CATALOGUE.filter((x) => x.screen.name === 'methods' && (x.screen as { field?: string }).field === id)
      expect(e, id).toHaveLength(1)
      expect((e[0].screen as { tab?: string }).tab).toBe('methods')
    }
  })

  /* Final review, minor 10: a keyword for a setting Proposed does not place finds nothing. */
  it('has keywords only for settings it places', () => {
    const keys = new Set(SETTINGS_CATALOGUE.map((e) => (e.screen as { field?: string }).field))
    for (const key of Object.keys(KEYWORDS)) expect(keys.has(key), key).toBe(true)
  })

  it('opens only the Proposed pages, never Today’s settings or the old password page', () => {
    for (const e of SETTINGS_CATALOGUE) {
      expect(['console-settings', 'methods', 'admin', 'org-dashboard']).toContain(e.screen.name)
      expect(e.screen).not.toMatchObject({ name: 'admin', page: 'settings' })
      expect(e.screen).not.toMatchObject({ page: 'old-password' })
      expect(e.home).toMatch(/^(Settings · |Authentication methods · |Sign-in pages · |Email and SMS · |End-user dashboard$)/)
    }
  })

  it('finds Show IdPs based on user groups on the sign-in page', () => {
    const hit = SETTINGS_CATALOGUE.filter((e) => (e.screen as { field?: string }).field === 'idpsByGroup')
    expect(hit).toHaveLength(1)
    expect(hit[0].home).toBe('Sign-in pages · Registration')
    expect(hit[0].screen).toEqual({ name: 'admin', page: 'branding', brand: 'default', tab: 'registration', field: 'idpsByGroup' })
  })

  it('gives the sender and dashboard fields their pages', () => {
    for (const f of DEFAULT_SENDER_FIELDS) {
      const e = SETTINGS_CATALOGUE.filter((x) => (x.screen as { field?: string }).field === f.key)
      expect(e).toHaveLength(1)
      expect(e[0].home).toBe('Email and SMS · Providers')
      expect(e[0].screen).toEqual({ name: 'admin', page: 'custom-providers', field: f.key })
    }
    for (const f of DASHBOARD_FIELDS) {
      const e = SETTINGS_CATALOGUE.filter((x) => (x.screen as { field?: string }).field === f.key)
      expect(e).toHaveLength(1)
      expect(e[0].home).toBe('End-user dashboard')
      expect(e[0].screen).toEqual({ name: 'org-dashboard', field: f.key })
    }
    for (const f of REGISTRATION_FIELDS) expect(SETTINGS_CATALOGUE.filter((x) => (x.screen as { field?: string }).field === f.key), f.key).toHaveLength(1)
  })

  it('Settings no longer lists onboarding, idpsByGroup or dashboardLook', () => {
    const placed = Object.values(CONSOLE_SETTINGS_PLACEMENT).flat().map((f) => f.key)
    for (const gone of ['autoRegistration', 'welcomeEmail', 'activationEmail', 'usernameAlias', 'idpsByGroup', 'dashboardLook']) expect(placed, gone).not.toContain(gone)
    const settingsHits = SETTINGS_CATALOGUE.filter((e) => e.screen.name === 'console-settings').map((e) => (e.screen as { field?: string }).field)
    for (const gone of ['autoRegistration', 'idpsByGroup', 'dashboardLook']) expect(settingsHits, gone).not.toContain(gone)
  })

  it('finds the new fields by their keywords', () => {
    const idx = buildIndex({ ...SOURCES, settings: SETTINGS_CATALOGUE })
    const labels = (q: string) => search(idx, q).flatMap((g) => g.hits.map((h) => h.label))
    expect(labels('signup')).toContain('Allow users to register')
    expect(labels('no-reply')).toContain('Default sender email')
  })
})

/* Final review, minor 14: the label test lets a setting have two homes under two labels. This maps every one of Today's
   Settings keys to its Proposed homes, built from the lists the pages draw from, and wants exactly one. */
describe('one home per setting', () => {
  /** Today's keys that moved under a new key: Settings → Security's two-step and sign-in rows. */
  const MOVED: Record<string, string> = {
    changeOnFirst: 'changeOnFirstSignIn',
    enforce2fa: 'enforceSetupOnFirstSignIn',
    passkey: 'passkeySignIn',
    adminMfa: 'forAdmins',
    issuerName: 'mobileIssuer',
    deviceExpiry: 'deviceExpiryDays',
    otpLength: 'otp-length',
    otpValidity: 'otp-validity',
    questionLimit: 'kba-limit',
    questionsToVerify: 'kba-verify',
    changeQuestions: 'kba-change',
    /* Round 2b: the brand's sender and dashboard heading, which Today draws on Branding, now have tenant-wide twins. */
    senderName: 'defaultSenderName',
    senderEmail: 'defaultSenderEmail',
    appsHeader: 'dashboardHeading',
  }
  const keysOf = (f: Field): string[] => ('key' in f ? [f.key, ...(f.kind === 'check' ? (f.children ?? []).flatMap(keysOf) : [])] : [])
  /* Today's Branding editor has a sender and a dashboard heading of its own; they are Settings-like keys too. */
  const TODAY = [...SECTIONS.flatMap((s) => s.fields.flatMap(keysOf)), 'senderName', 'senderEmail', 'appsHeader']

  const HOMES: { key: string; home: string }[] = [
    ...Object.entries(CONSOLE_SETTINGS_PLACEMENT).flatMap(([section, fields]) => fields.map((f) => ({ key: f.key, home: `Settings · ${section}` }))),
    ...PROPOSED_GENERAL_FIELDS.map((f) => ({ key: f.key, home: 'Authentication methods · General settings' })),
    ...PASSWORD_FIELDS.map((f) => ({ key: f.key, home: 'Authentication methods · Password' })),
    ...SETTINGS_CATALOGUE.filter((e) => e.screen.name === 'methods' && (e.screen as { tab?: string }).tab === 'methods').map((e) => ({
      key: (e.screen as { field?: string }).field ?? '',
      home: 'Authentication methods · Methods',
    })),
    /* The onboarding keys, Show IdPs based on user groups, the dashboard look and the new fields keep their own keys. */
    ...SETTINGS_CATALOGUE.filter((e) => e.screen.name === 'admin' || e.screen.name === 'org-dashboard').map((e) => ({
      key: (e.screen as { field?: string }).field ?? '',
      home: e.home,
    })),
  ]

  it('gives every one of Today’s settings exactly one Proposed home', () => {
    expect(TODAY.length).toBeGreaterThan(40)
    for (const key of TODAY) {
      const homes = HOMES.filter((h) => h.key === key || h.key === MOVED[key]).map((h) => h.home)
      expect({ key, homes: homes.length }, homes.join(' and ')).toEqual({ key, homes: 1 })
    }
  })

  it('moves each renamed key to the Proposed key that took it, and leaves the old key nowhere', () => {
    for (const [from, to] of Object.entries(MOVED)) {
      expect(TODAY, from).toContain(from)
      expect(HOMES.filter((h) => h.key === to), to).toHaveLength(1)
      expect(HOMES.filter((h) => h.key === from), from).toHaveLength(0)
    }
  })

  it('has no Proposed key with two homes', () => {
    const keys = HOMES.map((h) => h.key)
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([])
  })
})

describe('the Settings group in search', () => {
  it('shows only when the catalogue is given', () => {
    const without = search(buildIndex(SOURCES), 'minimum length')
    expect(without.map((g) => g.heading)).not.toContain('Settings')
    const withIt = search(buildIndex({ ...SOURCES, settings: SETTINGS_CATALOGUE }), 'minimum length')
    const g = withIt.find((x) => x.heading === 'Settings')
    expect(g?.hits[0].meta).toBe('Authentication methods · Password')
    expect(g?.hits[0].screen).toMatchObject({ name: 'methods', tab: 'password', field: 'minLength' })
  })

  it('finds the session time out setting by "session timeout"', () => {
    const idx = buildIndex({ ...SOURCES, settings: SETTINGS_CATALOGUE })
    const labels = search(idx, 'session timeout').flatMap((g) => g.hits.map((h) => h.label))
    expect(labels).toContain('Enable session time out')
    expect(labels).toContain('Session time out (in minutes)')
  })

  it('gives a repeat pick of one settings hit a new screen object', () => {
    const idx = buildIndex({ ...SOURCES, settings: SETTINGS_CATALOGUE })
    const h = idx.find((x) => x.kind === 'setting')!
    expect(screenFor(h)).toEqual(h.screen)
    expect(screenFor(h)).not.toBe(screenFor(h))
  })

  it('finds a setting by a keyword', () => {
    const idx = buildIndex({ ...SOURCES, settings: SETTINGS_CATALOGUE })
    expect(search(idx, 'passkey').some((g) => g.heading === 'Settings')).toBe(true)
  })

  it('treats settings on different sections, tabs or fields as different places', () => {
    expect(samePlace({ name: 'console-settings', section: 'general' }, { name: 'console-settings', section: 'billing' })).toBe(false)
    expect(samePlace({ name: 'console-settings', section: 'general', field: 'a' }, { name: 'console-settings', section: 'general', field: 'b' })).toBe(false)
    expect(samePlace({ name: 'methods', tab: 'password' }, { name: 'methods', tab: 'general' })).toBe(false)
    expect(samePlace({ name: 'methods', tab: 'password', field: 'x' }, { name: 'methods', tab: 'password', field: 'x' })).toBe(true)
    expect(samePlace({ name: 'zones' }, { name: 'zones' })).toBe(true)
  })
})
