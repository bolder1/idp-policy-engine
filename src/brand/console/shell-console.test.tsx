/// <reference types="vite/client" />
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import shellSrc from '../Shell.tsx?raw'
import { BrandProvider } from '../store'
import { Shell } from '../Shell'

/* The 25 rows, in order (spec 5.2). */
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

/* The Proposed console is wired into the shell for the Design line only. */
const code = shellSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

describe('the shell’s Proposed console', { timeout: 30_000 }, () => {
  it('never draws off Design', () => {
    const out = renderToStaticMarkup(
      <BrandProvider>
        <Shell>
          <div />
        </Shell>
      </BrandProvider>,
    )
    expect(out).not.toContain('cx-switch')
    expect(out).not.toContain('cx-row')
    expect(out).not.toContain('cx-hub')
    expect(out).toContain('data-rail-item="Dashboard"')
  })

  it('gates on the rollout and the picker flag', () => {
    expect(code).toContain("shows('consoleProposed')")
    expect(code).toContain('CONSOLE_PROPOSED && CONSOLE_PICKERS &&')
    expect(code).toContain('CUSTOMIZE_SIDEBAR && !TESTER && !proposed &&')
  })

  it('ends Customize sidebar’s edit mode in Proposed', () => {
    expect(code).toContain('if (proposed) setEditing(false)')
    expect(code).toContain('{editing && !proposed ? (')
  })

  it('says where Customize sidebar is when Appearance asks in Proposed', () => {
    expect(code).toContain("showToast('Customize sidebar is in the Today console.')")
  })

  it('feeds the rail its badges and search from the model', () => {
    expect(code).toContain('badges={proposedBadges(migrating, migrationStarted, METHODS_NEW)}')
    expect(code).toContain('proposedSearchPages(sections, migrationStarted,')
  })

  it('draws the Proposed rail and the hub strip when Proposed is on', async () => {
    vi.resetModules()
    vi.doMock('../lines', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../lines')>()
      return { ...actual, LINE: 'design' }
    })
    vi.doMock('./version', async (importOriginal) => {
      const actual = await importOriginal<typeof import('./version')>()
      /* After a flip the page reloads into Proposed, so the load-time read (console/proposed-only.ts) says Proposed too. */
      return { ...actual, readConsoleVersion: () => 'proposed', useConsoleVersion: () => ['proposed', () => {}], useRailFolds: () => [[], () => {}] }
    })
    vi.doMock('../store', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../store')>()
      return { ...actual, useBrand: () => ({ ...actual.useBrand(), screen: { name: 'users' } }) }
    })
    try {
      const { BrandProvider: Provider } = await import('../store')
      const { Shell: ProposedShell } = await import('../Shell')
      const out = renderToStaticMarkup(
        <Provider>
          <ProposedShell>
            <div />
          </ProposedShell>
        </Provider>,
      )
      expect(out).toContain('cx-row')
      /* Nothing folded: all 25 rows in the tree's order (Old policies reads Policies once the migration has started). */
      const labels = [...out.matchAll(/data-rail-item="([^"]+)"/g)].map((m) => m[1].replace('Old policies', 'Policies'))
      expect(labels).toEqual(ROW_LABELS)
      expect(out).toContain('data-rail-item="Sign-in activity"')
      expect(out).toContain('data-rail-item="Sign-in pages"')
      expect(out).toContain('data-rail-item="Log streaming"')
      expect(out).toContain('data-rail-item="Audit log"')
      expect(out).not.toContain('data-rail-item="Dashboard"')
      expect(out).toContain('cx-hub')
      expect(out).toContain('aria-label="Users pages"')
    } finally {
      vi.doUnmock('../lines')
      vi.doUnmock('./version')
      vi.doUnmock('../store')
      vi.resetModules()
    }
  })
})

import activitySrc from '../screens/SignInActivity.tsx?raw'
import appSrc from '../BrandApp.tsx?raw'

describe('Sign-in activity in Proposed', () => {
  it('opens the route from its view tab, so the rail follows the view', () => {
    const src = activitySrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    expect(src).toContain("shows('consoleProposed')")
    expect(src).toContain("onChange={(v) => (proposed ? go({ name: 'sign-in-activity', appId, view: v, q, from }) : setView(v))}")
  })

  it('follows the route’s view in Proposed and keeps the page mounted', () => {
    const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    const src = strip(activitySrc)
    expect(src).toContain("if (proposed) setView(startView ?? 'sign-ins')")
    expect(src).toContain('[proposed, startView]')
    const app = strip(appSrc)
    expect(app).toContain("const CONSOLE_PROPOSED: boolean = shows('consoleProposed')")
    expect(app).toContain("const proposed = CONSOLE_PROPOSED && consoleVersion === 'proposed'")
    expect(app).toContain("key={proposed ? `${appId ?? ''}|${q ?? ''}` : `${appId ?? ''}|${view ?? ''}|${q ?? ''}`}")
  })
})

describe('Today’s search sources', { timeout: 30_000 }, () => {
  it('Today’s pages carry no keywords: the sources the shell builds for Today are unchanged', async () => {
    vi.resetModules()
    const seen: { pages: { label: string; keywords?: string[] }[] }[] = []
    vi.doMock('../lines', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../lines')>()
      return { ...actual, LINE: 'design' }
    })
    vi.doMock('./version', async (importOriginal) => {
      const actual = await importOriginal<typeof import('./version')>()
      return { ...actual, useConsoleVersion: () => ['today', () => {}] }
    })
    vi.doMock('../GlobalSearch', () => ({
      GlobalSearch: (props: { pages: { label: string; keywords?: string[] }[] }) => {
        seen.push(props)
        return null
      },
    }))
    try {
      const { BrandProvider: Provider } = await import('../store')
      const { Shell: TodayShell } = await import('../Shell')
      const { buildIndex } = await import('../global-search')
      renderToStaticMarkup(
        <Provider>
          <TodayShell>
            <div />
          </TodayShell>
        </Provider>,
      )
      expect(seen.length).toBeGreaterThan(0)
      const pages = seen[0].pages as Parameters<typeof buildIndex>[0]['pages']
      expect(pages.length).toBeGreaterThan(10)
      const index = buildIndex({ pages, policies: [], apps: [], users: [], groups: [], zones: [], fingerprints: [], riskProfiles: [], hooks: [] })
      expect(index.filter((h) => h.kind === 'page' && h.keywords !== undefined)).toEqual([])
    } finally {
      vi.doUnmock('../lines')
      vi.doUnmock('./version')
      vi.doUnmock('../GlobalSearch')
      vi.resetModules()
    }
  })
})
