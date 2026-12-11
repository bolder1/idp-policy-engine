/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'

import { ROLLOUT } from './rollout'
import {
  APP_LAUNCHER,
  NEW_FOR_MS,
  SEED_ASSIGNED_AGO,
  SEED_DESCRIPTIONS,
  SEED_OPENED_AGO,
  appLink,
  assignedAt,
  firstPrefs,
  isNewToYou,
  lastOpenedCell,
  launcherSections,
  openedLabel,
  parsePrefs,
  sortApps,
  toLauncherApp,
  type LauncherApp,
  type LauncherOrg,
  type LauncherPrefs,
} from './user-launcher'
import userAppsSrc from './screens/UserApps.tsx?raw'
import launcherSrc from './screens/app-launcher.tsx?raw'
import launcherCss from './screens/app-launcher.css?raw'
import mainSrc from '../main.tsx?raw'

const NOW = Date.UTC(2026, 10, 26, 12, 0, 0)
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const app = (id: string, name = id, patch: Partial<LauncherApp> = {}): LauncherApp => ({ id, name, protocol: 'SAML', ...patch })
const APPS = [app('slack', 'Slack'), app('jira', 'Jira'), app('zoom', 'Zoom'), app('box', 'Box'), app('asana', 'Asana'), app('figma', 'Figma')]
const prefs = (patch: Partial<LauncherPrefs> = {}): LauncherPrefs => ({ view: null, sort: 'default', favourites: [], hidden: [], opened: {}, ...patch })
const ORG: LauncherOrg = { featured: [], recent: true, sort: 'listed' }
const names = (list: readonly LauncherApp[]) => list.map((a) => a.name)

describe('what a card says about when you last opened an app', () => {
  it('counts up from just now, then gives the date', () => {
    expect(openedLabel(undefined, NOW)).toBe('Not opened yet')
    expect(openedLabel(NOW - 10_000, NOW)).toBe('Opened just now')
    expect(openedLabel(NOW - MIN, NOW)).toBe('Opened 1 minute ago')
    expect(openedLabel(NOW - 5 * MIN, NOW)).toBe('Opened 5 minutes ago')
    expect(openedLabel(NOW - HOUR, NOW)).toBe('Opened 1 hour ago')
    expect(openedLabel(NOW - 26 * HOUR, NOW)).toBe('Opened yesterday')
    expect(openedLabel(NOW - 12 * DAY, NOW)).toBe('Opened 12 days ago')
    expect(openedLabel(Date.UTC(2026, 9, 17, 12), NOW)).toBe('Opened on 17 Oct 2026')
  })

  it('says the same in the list’s Last opened column, without the verb', () => {
    expect(lastOpenedCell(undefined, NOW)).toBe('Not yet')
    expect(lastOpenedCell(NOW - 2 * HOUR, NOW)).toBe('2 hours ago')
    expect(lastOpenedCell(NOW - 30 * HOUR, NOW)).toBe('Yesterday')
    expect(lastOpenedCell(Date.UTC(2026, 9, 17, 12), NOW)).toBe('17 Oct 2026')
  })
})

describe('new to you', () => {
  it('marks an app for seven days after it is assigned, until it is opened', () => {
    const fresh = app('added', 'Added', { addedAt: NOW - 2 * DAY })
    expect(isNewToYou(fresh, prefs(), NOW)).toBe(true)
    expect(isNewToYou(fresh, prefs({ opened: { added: NOW - DAY } }), NOW)).toBe(false)
    expect(isNewToYou(fresh, prefs(), NOW + NEW_FOR_MS)).toBe(false)
  })

  it('dates the seed apps: two this week, the rest long ago, the same every time', () => {
    for (const id of Object.keys(SEED_ASSIGNED_AGO)) expect(isNewToYou(app(id), prefs(), NOW), id).toBe(true)
    expect(isNewToYou(app('slack'), prefs(), NOW)).toBe(false)
    expect(assignedAt(app('slack'), NOW)).toBe(assignedAt(app('slack'), NOW))
    expect(NOW - assignedAt(app('slack'), NOW)).toBeGreaterThanOrEqual(40 * DAY)
  })
})

describe('the sections, top to bottom', () => {
  it('puts the organisation’s featured apps first, then favourites, then the last four opened', () => {
    const p = prefs({
      favourites: ['jira', 'box'],
      opened: { slack: NOW - HOUR, jira: NOW - 2 * HOUR, zoom: NOW - 3 * HOUR, asana: NOW - 4 * HOUR, figma: NOW - 5 * HOUR, box: NOW - 6 * HOUR },
    })
    const s = launcherSections(APPS, p, { ...ORG, featured: ['slack', 'jira'] }, '', NOW)
    expect(names(s.featured)).toEqual(['Slack', 'Jira'])
    expect(names(s.favourites)).toEqual(['Box'])
    expect(names(s.recent)).toEqual(['Zoom', 'Asana', 'Figma'])
    expect(s.all).toHaveLength(APPS.length)
  })

  it('leaves Recently used out when the organisation turns it off', () => {
    const s = launcherSections(APPS, prefs({ opened: { zoom: NOW - HOUR } }), { ...ORG, recent: false }, '', NOW)
    expect(s.recent).toEqual([])
  })

  it('moves a hidden app out of every row and into Hidden apps', () => {
    const s = launcherSections(APPS, prefs({ hidden: ['zoom'], favourites: ['zoom'], opened: { zoom: NOW } }), { ...ORG, featured: ['zoom'] }, '', NOW)
    expect([...s.featured, ...s.favourites, ...s.recent, ...s.all].some((a) => a.id === 'zoom')).toBe(false)
    expect(names(s.hidden)).toEqual(['Zoom'])
  })

  it('shows a search’s matches alone, by name or description, hidden ones included', () => {
    const list = [...APPS, app('docs', 'Notion', { description: 'Notes and team wikis' })]
    const s = launcherSections(list, prefs({ hidden: ['jira'], favourites: ['slack'] }), { ...ORG, featured: ['slack'] }, 'wik', NOW)
    expect(names(s.all)).toEqual(['Notion'])
    expect([...s.featured, ...s.favourites, ...s.recent]).toEqual([])
    expect(names(launcherSections(list, prefs({ hidden: ['jira'] }), ORG, 'ji', NOW).hidden)).toEqual(['Jira'])
  })
})

describe('sorting All apps', () => {
  const p = prefs({ opened: { box: NOW - HOUR, zoom: NOW - DAY } })
  it('keeps the organisation’s order by default, or A to Z when it says so', () => {
    expect(names(sortApps(APPS, 'default', { sort: 'listed' }, p, NOW))).toEqual(names(APPS))
    expect(names(sortApps(APPS, 'default', { sort: 'az' }, p, NOW))).toEqual(['Asana', 'Box', 'Figma', 'Jira', 'Slack', 'Zoom'])
    expect(names(sortApps(APPS, 'az', { sort: 'listed' }, p, NOW))).toEqual(['Asana', 'Box', 'Figma', 'Jira', 'Slack', 'Zoom'])
  })

  it('puts the latest opened first, and apps never opened after them A to Z', () => {
    expect(names(sortApps(APPS, 'used', { sort: 'listed' }, p, NOW))).toEqual(['Box', 'Zoom', 'Asana', 'Figma', 'Jira', 'Slack'])
  })

  it('puts the latest assigned first', () => {
    expect(names(sortApps(APPS, 'added', { sort: 'listed' }, p, NOW)).slice(0, 1)).toEqual(['Zoom'])
  })
})

describe('reading what a person stored', () => {
  it('starts with no view picked, nothing starred or hidden, and the seeded opens', () => {
    const first = firstPrefs(NOW)
    expect(first).toMatchObject({ view: null, sort: 'default', favourites: [], hidden: [] })
    expect(first.opened.slack).toBe(NOW - SEED_OPENED_AGO.slack)
    for (const raw of [null, '', '{', '[]', 7]) expect(parsePrefs(raw, NOW), String(raw)).toEqual(first)
  })

  it('keeps what is good and drops the rest', () => {
    const p = parsePrefs({ view: 'list', sort: 'sideways', favourites: ['a', 'a', 3], hidden: 'x', opened: { a: 5, b: 'soon', c: Infinity } }, NOW)
    expect(p).toEqual({ view: 'list', sort: 'default', favourites: ['a'], hidden: [], opened: { a: 5 } })
  })
})

describe('content and links', () => {
  it('fills in a description only where the console has none', () => {
    expect(toLauncherApp(app('slack', 'Slack')).description).toBe(SEED_DESCRIPTIONS.slack)
    expect(toLauncherApp(app('slack', 'Slack', { description: 'Our chat' })).description).toBe('Our chat')
    expect(toLauncherApp(app('x', 'Something new')).description).toBeUndefined()
  })

  it('copies a link on the console’s host with a made-up tenant', () => {
    expect(appLink('google-workspace')).toBe('https://login.xecurify.com/moas/launch/acme/google-workspace')
  })

  /* The descriptions say what an app is for (a VPN does connect to the company network); the launcher itself never
     says what an app's sign-in asks for, or why one was refused. */
  it('never tells an end user what a sign-in asks for', () => {
    expect(launcherSrc).not.toMatch(/\b(2FA|MFA|second factor|zone|risk|trusted device|policy|denied|refused)\b/i)
  })
})

describe('rollout and the page', () => {
  it('ships to every line (11 Dec), and is off where no line is signed in, as in this test run', () => {
    expect(ROLLOUT.appLauncher).toEqual(['design', 'handoff', 'tester'])
    expect(APP_LAUNCHER).toBe(false)
    expect(userAppsSrc).toContain('return APP_LAUNCHER ? <LauncherApps /> : <ClassicApps />')
  })

  it('scopes its styles to the launcher and loads them after the user shell', () => {
    for (const rule of launcherCss.split('}').map((r) => r.trim()).filter((r) => r && !r.startsWith('@') && !r.startsWith('/*'))) {
      const selector = rule.slice(0, rule.indexOf('{')).replace(/\/\*[\s\S]*?\*\//g, '').trim()
      if (!selector) continue
      expect(selector, selector).toMatch(/\.(buapps|bul-|bus--fit)/)
    }
    const at = (path: string) => mainSrc.indexOf(`import './brand/${path}'`)
    expect(at('screens/app-launcher.css')).toBeGreaterThan(at('user-shell.css'))
  })
})
