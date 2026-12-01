import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { BrandProvider } from '../../store'
import { SettingsPage } from '../../admin/settings-page'
import { AdminConsolePage } from '../../screens/OrganisationPages'
import { LicensesPage } from '../../admin/license-page'
import { ManageCardsPage } from '../../admin/account-pages'
import { CustomScopesPage } from '../../admin/automation-pages'

/* Pins Today's settings-type pages as static markup, so the round-2a extractions
   (exported section data, AdminConsoleForm, LicensesBody, a `head` prop) change nothing Today draws. */

const render = (node: ReactNode) => renderToStaticMarkup(<BrandProvider>{node}</BrandProvider>)
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const h = (html: string, tag: string) => [...html.matchAll(new RegExp(`<${tag}[^>]*>(.*?)</${tag}>`, 'g'))].map((m) => text(m[1]).trim())

describe('Today: Settings page', () => {
  const out = render(<SettingsPage />)
  it('heads the page and lists the four tabs', () => {
    expect(h(out, 'h1')).toEqual(['Settings'])
    const t = text(out)
    for (const tab of ['Account', 'Users', 'Security', 'Notification']) expect(t).toContain(tab)
  })
  it('draws the Details section with its key fields', () => {
    expect(h(out, 'h2')).toContain('Details')
    const t = text(out)
    for (const label of ['Customer key', 'API key']) expect(t).toContain(label)
  })
})

describe('Today: Admin console page', () => {
  const out = render(<AdminConsolePage />)
  it('has its heading, sections and defaults table', () => {
    expect(h(out, 'h1')).toEqual(['Admin console'])
    expect(h(out, 'h2')).toEqual(['Console identity', 'Defaults for admins'])
    const t = text(out)
    for (const label of ['Environment', 'Defaults reach', 'Mode', 'Density', 'Start page', 'Time zone', 'Date format', 'Clock', 'First day of week', 'Rows per page', 'Setting', 'Default', 'Locked'])
      expect(t).toContain(label)
    expect(out).toContain('aria-label="Lock mode"')
    expect(out).toContain('aria-label="Preview"')
  })
})

describe('Today: Licenses page', () => {
  const out = render(<LicensesPage />)
  it('has its heading, tabs, toolbar and table head', () => {
    expect(h(out, 'h1')).toEqual(['Manage license'])
    const t = text(out)
    for (const s of ['Premium license', 'Releases and downloads', 'Top up transactions', 'View license keys', 'Make payment', 'License type', 'Purchase date', 'License expiry date'])
      expect(t).toContain(s)
  })
})

describe('Today: Saved cards and Custom scopes', () => {
  it('Saved cards', () => {
    const out = render(<ManageCardsPage />)
    expect(h(out, 'h1')).toEqual(['Saved cards'])
    expect(text(out)).toContain('Card')
  })
  it('Custom scopes', () => {
    const out = render(<CustomScopesPage />)
    expect(h(out, 'h1')).toEqual(['Custom scopes'])
    expect(text(out)).toContain('These scopes authorize applications to access protected resources.')
  })
})

/* Embedded in the Proposed Settings page these go secondary; on their own pages Today keeps the one orange button. */
describe('Today: each list page keeps its one orange button', () => {
  it.each([
    ['Licenses', <LicensesPage key="l" />, 'Make payment'],
    ['Saved cards', <ManageCardsPage key="c" />, 'Add card'],
    ['Custom scopes', <CustomScopesPage key="o" />, 'Add scope'],
  ])('%s', (_n, node, label) => {
    const out = render(node)
    expect(out.match(/bx-btn--brand/g)).toHaveLength(1)
    expect(text(out.slice(out.indexOf('bx-btn--brand')))).toContain(label)
  })
})

describe('Today: whole markup is unchanged by the extractions', () => {
  it.each([
    ['Settings', <SettingsPage key="s" />],
    ['Admin console', <AdminConsolePage key="a" />],
    ['Licenses', <LicensesPage key="l" />],
    ['Saved cards', <ManageCardsPage key="c" />],
    ['Custom scopes', <CustomScopesPage key="o" />],
  ])('%s', (_n, node) => {
    expect(render(node).replace(/_R_[0-9a-z]+_|:r[0-9a-z]+:|«[^»]*»/g, 'ID')).toMatchSnapshot()
  })
})
