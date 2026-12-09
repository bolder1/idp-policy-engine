/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'

import { DEFAULT_APPEARANCE, withOrgDefaults, type Appearance } from './appearance'
import { featuresOf } from './edition'
import { screenOffered } from './edition-screens'
import {
  CAPTION_MAX,
  DEFAULT_ORG,
  ENV_LABEL_MAX,
  HEADING_MAX,
  ORGANISATION,
  TEXT_MAX,
  TITLE_MAX,
  audienceLine,
  envLabel,
  liveFor,
  orgDefaultsNow,
  parseOrganisation,
  type AdminDefaults,
  type Announcement,
} from './organisation'
import { ROLLOUT } from './rollout'
import mainSrc from '../main.tsx?raw'

const own = (patch: Partial<Appearance> = {}): Appearance => ({ ...DEFAULT_APPEARANCE, ...patch })
const org = (patch: Partial<AdminDefaults> = {}): AdminDefaults => ({ apply: 'unset', values: {}, locked: [], ...patch })
const note = (patch: Partial<Announcement> = {}): Announcement => ({
  id: 'a1',
  title: 'Maintenance on Sunday',
  text: 'Sign-in may be slow from 02:00 to 03:00.',
  tone: 'info',
  audience: 'users',
  groups: [],
  dismissible: true,
  status: 'live',
  updatedAt: '2026-11-26T09:00:00.000Z',
  ...patch,
})

describe('reading the stored organisation', () => {
  it('starts with nothing set and the User Dashboard’s own words', () => {
    expect(parseOrganisation(null)).toEqual(DEFAULT_ORG)
    expect(DEFAULT_ORG.dashboard.heading).toBe('Sign in to your apps')
    expect(DEFAULT_ORG.dashboard.caption).toBe('Apps your administrator has given you access to.')
  })

  it('falls back part by part, so one bad part never costs the others', () => {
    for (const raw of [undefined, '', '{', '[]', 42, 'null', { identity: 7, dashboard: 'x' }]) {
      expect(parseOrganisation(raw), String(raw)).toEqual(DEFAULT_ORG)
    }
    const parsed = parseOrganisation({ identity: { kind: 'staging', colour: 'pink' }, dashboard: { layout: 'list', heading: 5 } })
    expect(parsed.identity).toEqual({ kind: 'staging', custom: '', colour: 'slate' })
    expect(parsed.dashboard.layout).toBe('list')
    expect(parsed.dashboard.heading).toBe(DEFAULT_ORG.dashboard.heading)
  })

  it('keeps only the defaults an organisation can set, and caps every text', () => {
    const parsed = parseOrganisation({
      identity: { kind: 'custom', custom: 'x'.repeat(40) },
      defaults: { apply: 'new', values: { mode: 'dark', accent: 'petrol' }, locked: ['mode', 'accent', 3] },
      dashboard: { heading: 'h'.repeat(90), caption: 'c'.repeat(200) },
      announcements: [{ id: 'a', title: 't'.repeat(100), text: 'x'.repeat(300) }, { id: 'no title' }, 'junk'],
    })
    expect(parsed.identity.custom).toHaveLength(ENV_LABEL_MAX)
    expect(parsed.defaults).toEqual({ apply: 'new', values: { mode: 'dark' }, locked: ['mode'] })
    expect(parsed.dashboard.heading).toHaveLength(HEADING_MAX)
    expect(parsed.dashboard.caption).toHaveLength(CAPTION_MAX)
    expect(parsed.announcements).toHaveLength(1)
    expect(parsed.announcements[0].title).toHaveLength(TITLE_MAX)
    expect(parsed.announcements[0].text).toHaveLength(TEXT_MAX)
    expect(parsed.announcements[0]).toMatchObject({ tone: 'info', audience: 'users', status: 'draft', dismissible: true, groups: [] })
  })
})

describe('the environment on every admin’s top bar', () => {
  it('names the environment, or a custom label, or nothing', () => {
    expect(envLabel({ kind: 'none', custom: '', colour: 'slate' })).toBeNull()
    expect(envLabel({ kind: 'production', custom: '', colour: 'crimson' })).toBe('Production')
    expect(envLabel({ kind: 'custom', custom: '  EU tenant  ', colour: 'teal' })).toBe('EU tenant')
    expect(envLabel({ kind: 'custom', custom: '   ', colour: 'teal' })).toBeNull()
  })
})

describe('announcements and who sees them', () => {
  it('shows only live ones, on the side they are for', () => {
    const list = [note({ id: 'u' }), note({ id: 'a', audience: 'admins' }), note({ id: 'b', audience: 'both' }), note({ id: 'd', status: 'draft' })]
    expect(liveFor(list, 'users').map((a) => a.id)).toEqual(['u', 'b'])
    expect(liveFor(list, 'admins').map((a) => a.id)).toEqual(['a', 'b'])
  })

  it('reaches end users only in the groups it names, and admins whatever the groups', () => {
    const list = [note({ id: 'fin', groups: ['finance'] }), note({ id: 'both', audience: 'both', groups: ['finance'] })]
    expect(liveFor(list, 'users', ['engineering']).map((a) => a.id)).toEqual([])
    expect(liveFor(list, 'users', ['engineering', 'finance']).map((a) => a.id)).toEqual(['fin', 'both'])
    expect(liveFor(list, 'admins').map((a) => a.id)).toEqual(['both'])
  })

  it('says who sees it in a line', () => {
    const name = (id: string) => ({ fin: 'Finance', eng: 'Engineering', ops: 'Operations' })[id] ?? id
    expect(audienceLine({ audience: 'users', groups: [] }, name)).toBe('Every end user')
    expect(audienceLine({ audience: 'users', groups: ['fin'] }, name)).toBe('End users in Finance')
    expect(audienceLine({ audience: 'users', groups: ['fin', 'eng', 'ops'] }, name)).toBe('End users in Finance, Engineering and Operations')
    expect(audienceLine({ audience: 'admins', groups: ['fin'] }, name)).toBe('Admins')
    expect(audienceLine({ audience: 'both', groups: [] }, name)).toBe('Admins and every end user')
  })
})

describe('defaults for admins', () => {
  it('reaches the settings an admin has not chosen', () => {
    const d = org({ values: { density: 'compact', clock: '12' } })
    const got = withOrgDefaults(own({ density: 'spacious' }), ['density'], false, d)
    expect(got.density).toBe('spacious')
    expect(got.clock).toBe('12')
  })

  it('reaches only admins with no Preferences yet when set to new admins', () => {
    const d = org({ apply: 'new', values: { density: 'compact' } })
    expect(withOrgDefaults(own(), [], false, d).density).toBe(DEFAULT_APPEARANCE.density)
    expect(withOrgDefaults(own(), [], true, d).density).toBe('compact')
  })

  it('wins over an admin’s own choice when locked', () => {
    const d = org({ values: { density: 'compact' }, locked: ['density'] })
    expect(withOrgDefaults(own({ density: 'spacious' }), ['density'], false, d).density).toBe('compact')
  })

  it('checks a default like any stored Preference, and picks the dark it names', () => {
    const bad = org({ values: { pageSize: 999 as never, density: 'huge' as never } })
    const got = withOrgDefaults(own(), [], false, bad)
    expect(got.pageSize).toBe(DEFAULT_APPEARANCE.pageSize)
    expect(got.density).toBe(DEFAULT_APPEARANCE.density)
    const onyx = withOrgDefaults(own(), [], false, org({ values: { mode: 'onyx' } }))
    expect(onyx.mode).toBe('onyx')
    expect(onyx.dark).toBe('onyx')
  })

  it('leaves an admin’s Preferences alone when nothing is set', () => {
    const mine = own({ density: 'compact' })
    expect(withOrgDefaults(mine, [], true, org())).toBe(mine)
  })
})

describe('rollout', () => {
  it('ships to Design only, and offers nothing where no line is signed in, as in this test run', () => {
    expect(ROLLOUT.organisation).toEqual(['design', 'handoff', 'tester'])
    expect(ORGANISATION).toBe(false)
    expect(orgDefaultsNow()).toEqual(DEFAULT_ORG.defaults)
    for (const name of ['org-console', 'org-dashboard', 'org-announcements'] as const) {
      expect(screenOffered({ name }, featuresOf('full')), name).toBe(false)
    }
  })

  it('loads the band and banners after the Appearance looks', () => {
    const at = (path: string) => mainSrc.indexOf(`import './brand/${path}'`)
    expect(at('organisation.css')).toBeGreaterThan(at('appearance.css'))
    expect(at('screens/organisation-pages.css')).toBeGreaterThan(0)
  })
})
