import { describe, expect, it } from 'vitest'
import { isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { BrandScreen } from '../store'
import { proposedBadges, proposedSections } from './proposed-nav'
import { ProposedRail } from './ProposedRail'

const sections = proposedSections(true, () => true)
const draw = (screen: BrandScreen, over: { collapsed?: boolean; folded?: string[]; badges?: Record<string, string>; sections?: typeof sections } = {}) =>
  renderToStaticMarkup(
    <ProposedRail
      sections={over.sections ?? sections}
      screen={screen}
      collapsed={over.collapsed ?? false}
      folded={over.folded ?? []}
      onFold={() => {}}
      go={() => {}}
      badges={over.badges ?? {}}
    />,
  )
const count = (html: string, needle: string) => html.split(needle).length - 1

describe('ProposedRail', () => {
  it('draws every row and no chevrons', () => {
    const html = draw({ name: 'users' })
    expect(count(html, 'data-rail-item=')).toBe(25)
    expect(html).not.toContain('bshell__chev')
  })

  it('lights the row for the page', () => {
    const html = draw({ name: 'groups' })
    expect(count(html, 'is-active')).toBe(1)
    expect(count(html, 'aria-current="page"')).toBe(1)
    expect(html).toMatch(/is-active[^>]*data-rail-item="Groups"/)
  })

  it('folds a section', () => {
    const html = draw({ name: 'users' }, { folded: ['branding'] })
    for (const l of ['Sign-in pages', 'Email and SMS', 'End-user dashboard', 'Announcements']) expect(html).not.toContain(`data-rail-item="${l}"`)
    expect(html).toMatch(/cx-section[^>]*aria-expanded="false"[^>]*>.*?Branding|aria-expanded="false"[^>]*cx-section[^>]*>.*?Branding/)
  })

  it('never folds the section you are in', () => {
    const html = draw({ name: 'users' }, { folded: ['directory'] })
    for (const l of ['Users', 'Groups', 'Devices', 'Identity providers', 'Provisioning']) expect(html).toContain(`data-rail-item="${l}"`)
  })

  it('collapsed shows every icon and no headings', () => {
    const html = draw({ name: 'users' }, { collapsed: true, folded: ['branding', 'monitoring'] })
    expect(count(html, 'data-rail-item=')).toBe(25)
    expect(html).not.toContain('cx-section')
  })

  it('collapsed draws a divider per titled section, without text', () => {
    const html = draw({ name: 'users' }, { collapsed: true })
    expect(count(html, 'bshell__section')).toBe(6)
    expect(html).toContain('<div class="bshell__section" aria-hidden="true"></div>')
    for (const t of ['Directory', 'Access', 'Libraries', 'Branding', 'Automation', 'Monitoring']) expect(html).not.toContain(`>${t}<`)
  })

  it('the heading of the section holding the page is disabled and folds nothing', () => {
    const html = draw({ name: 'users' })
    expect(html).toMatch(/<button[^>]*aria-expanded="true"[^>]*aria-disabled="true"[^>]*><span>Directory</)
    expect(count(html, 'aria-disabled=')).toBe(1)
    const other = draw({ name: 'users' }, { folded: ['branding'] })
    expect(other).toMatch(/<button[^>]*aria-expanded="false"[^>]*><span>Branding</)
  })

  it('a click on the heading folds only a section that does not hold the page', () => {
    const folds: string[] = []
    const tree = ProposedRail({ sections, screen: { name: 'users' }, collapsed: false, folded: [], onFold: (id) => folds.push(id), go: () => {}, badges: {} })
    const headings: { title: string; click: () => void }[] = []
    const walk = (n: unknown): void => {
      if (Array.isArray(n)) return n.forEach(walk)
      if (!isValidElement(n)) return
      const props = n.props as { className?: string; onClick?: () => void; children?: unknown }
      if (typeof props.className === 'string' && props.className.includes('cx-section') && props.onClick) {
        const title = ((props.children as unknown[])[0] as { props: { children: string } }).props.children
        headings.push({ title, click: props.onClick })
      }
      walk(props.children)
    }
    walk(tree)
    for (const h of headings) h.click()
    expect(headings.length).toBe(6)
    expect(folds).toEqual(['access', 'libraries', 'branding', 'automation', 'monitoring'])
  })

  it('Old policies carries no Policies badge before migration', () => {
    const before = proposedSections(false, () => true)
    const html = draw({ name: 'old-login' }, { sections: before, badges: proposedBadges(true, false, false) })
    expect(html).toContain('data-rail-item="Old policies"')
    expect(html).not.toContain('bshell__badge')
    const after = draw({ name: 'policies' }, { badges: proposedBadges(true, true, false) })
    expect(after).toMatch(/data-rail-item="Policies"[\s\S]*?bshell__badge[^>]*>New</)
  })

  it('carries badges', () => {
    const html = draw({ name: 'users' }, { badges: { methods: 'New' } })
    expect(count(html, 'bshell__badge')).toBe(1)
    expect(html).toMatch(/data-rail-item="Authentication methods"[\s\S]*?bshell__badge[^>]*>New</)
  })
})
