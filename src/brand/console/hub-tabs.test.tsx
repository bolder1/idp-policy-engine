import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { proposedSections } from './proposed-nav'
import { HubTabs } from './HubTabs'

const rows = proposedSections(true, () => true).flatMap((s) => s.rows)
const users = rows.find((r) => r.id === 'users')!
const count = (html: string, needle: string) => html.split(needle).length - 1

describe('HubTabs', () => {
  it('draws the users strip with the current page marked', () => {
    const html = renderToStaticMarkup(<HubTabs row={users} tab={1} go={() => {}} />)
    expect(count(html, '<button')).toBe(5)
    expect(html).toMatch(/aria-current="page"[^>]*>(?:(?!<button).)*User roles/)
    expect(count(html, 'aria-current="page"')).toBe(1)
  })

  it('is a nav, not a tablist', () => {
    const html = renderToStaticMarkup(<HubTabs row={users} tab={0} go={() => {}} />)
    expect(html).toContain('<nav')
    expect(html).toContain('aria-label="Users pages"')
    expect(html).not.toContain('role="tablist"')
    expect(html).not.toContain('role="tab"')
  })

  it('draws nothing with one tab left', () => {
    const one = { ...users, tabs: users.tabs!.slice(0, 1) }
    expect(renderToStaticMarkup(<HubTabs row={one} tab={0} go={() => {}} />)).toBe('')
    expect(renderToStaticMarkup(<HubTabs row={{ ...users, tabs: [] }} tab={0} go={() => {}} />)).toBe('')
  })
})
