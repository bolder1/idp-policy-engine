/// <reference types="vite/client" />
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import policiesSrc from './Policies.tsx?raw'
import screensCss from '../screens.css?raw'

/* -----------------------------------------------------------------------------
   The All policies bar in three groups (rollout `policyBarTidy`, owner 7 Dec 2026: "organise the buttons …
   distinguish the difference between the filters and the other buttons"). On Design: View (Table · Access), a thin
   rule, Find (search, Status, More filters, Columns as an icon button), and on the right Act (Sign-in activity and the
   simulator as icon buttons, then New policy, the one orange button). Dev handoff and Tester keep today's bar.
   Static markup, so nothing is pressed or hovered: a tooltip is read as the Tip wrapper plus the button's aria-label.
   -------------------------------------------------------------------------- */

async function load(line: 'design' | 'handoff' | 'tester') {
  vi.resetModules()
  vi.doMock('../lines', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../lines')>()
    return { ...actual, LINE: line }
  })
  const { BrandProvider } = await import('../store')
  const { Policies } = await import('./Policies')
  const { shows, ROLLOUT } = await import('../rollout')
  const { SIMULATOR_OPEN } = await import('./sign-in-tests/names')
  const html = renderToStaticMarkup(
    <BrandProvider>
      <Policies />
    </BrandProvider>,
  )
  return { html, on: shows('policyBarTidy'), lines: ROLLOUT.policyBarTidy, SIMULATOR_OPEN }
}

afterEach(() => {
  vi.doUnmock('../lines')
  vi.resetModules()
})

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
/** The bar: from its opening tag to the table that follows it. */
function barOf(html: string) {
  const at = html.indexOf('class="btoolbar bbar')
  expect(at).toBeGreaterThan(-1)
  return html.slice(at, html.indexOf('<table', at) > -1 ? html.indexOf('<table', at) : undefined)
}
function slot(bar: string, name: 'bbar__left' | 'bbar__right') {
  const at = bar.indexOf(`class="${name}"`)
  expect(at).toBeGreaterThan(-1)
  return name === 'bbar__left' ? bar.slice(at, bar.indexOf('class="bbar__right"')) : bar.slice(at)
}

describe('policyBarTidy on Design', { timeout: 60000 }, () => {
  it('is a Design-only entry, read once as a module constant', async () => {
    const { on, lines } = await load('design')
    expect(on).toBe(true)
    expect(lines).toEqual(['design'])
    expect(policiesSrc).toContain("const BAR_TIDY: boolean = shows('policyBarTidy')")
  })

  it('reads View, a rule, then Find on the left', async () => {
    const { html } = await load('design')
    const bar = barOf(html)
    expect(bar).toContain('class="btoolbar bbar bpol__tidy"')
    const left = slot(bar, 'bbar__left')
    const view = left.indexOf('aria-label="Policy view"')
    const rule = left.indexOf('class="bpol__barsep"')
    const find = left.indexOf('class="bpol__find" role="group" aria-label="Find policies"')
    expect(view).toBeGreaterThan(-1)
    expect(rule).toBeGreaterThan(view)
    expect(find).toBeGreaterThan(rule)
    const findGroup = left.slice(find)
    const order = ['aria-label="Search policies"', 'aria-label="Filter by status"', 'bmf__trigger', 'aria-label="Columns"'].map((s) => findGroup.indexOf(s))
    for (const at of order) expect(at).toBeGreaterThan(-1)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('draws Columns as an icon button with a tooltip at the end of Find, only on the table', async () => {
    const { html } = await load('design')
    const bar = barOf(html)
    const left = slot(bar, 'bbar__left')
    expect(left).toMatch(/<span class="bx-tip"[^>]*><button[^>]*aria-label="Columns"[^>]*aria-expanded="false"[^>]*class="bx-iconbtn bx-iconbtn--md bx-iconbtn--neutral/)
    expect(slot(bar, 'bbar__right')).not.toContain('Columns')
    expect(policiesSrc).toContain("{MANAGE_COLUMNS && libView === 'table' && <ManageColumns columns={cols} iconOnly />}")
    /* Inside the !offTable block: the Access view has no Find group, so no Columns either. */
    const tidy = policiesSrc.slice(policiesSrc.indexOf('{BAR_TIDY ? ('), policiesSrc.indexOf(') : (', policiesSrc.indexOf('{BAR_TIDY ? (')))
    expect(tidy.indexOf('{!offTable && (')).toBeLessThan(tidy.indexOf('<ManageColumns'))
  })

  it('puts Sign-in activity and the simulator on the right as named icon buttons with tooltips, then New policy', async () => {
    const { html, SIMULATOR_OPEN } = await load('design')
    const right = slot(barOf(html), 'bbar__right')
    const buttons = [...right.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map((m) => ({ attrs: m[1], label: text(m[2]) }))
    const names = buttons.map((b) => b.attrs.match(/aria-label="([^"]*)"/)?.[1] ?? b.label)
    expect(names.slice(-3)).toEqual(['Sign-in activity', SIMULATOR_OPEN.replace(/'/g, '&#x27;'), 'New policy'])
    for (const b of buttons.slice(-3, -1)) {
      expect(b.attrs).toContain('bx-iconbtn bx-iconbtn--md bx-iconbtn--neutral')
      expect(b.label).toBe('')
    }
    for (const name of ['Sign-in activity', SIMULATOR_OPEN]) {
      expect(right).toMatch(new RegExp(`<span class="bx-tip"[^>]*><button[^>]*aria-label="${name}"`))
    }
    expect(buttons.at(-1)!.attrs).toContain('bx-btn--brand')
  })

  it('marks Find | Act with a rule that costs no width, and the fields share the field look', () => {
    expect(screensCss).toContain('.bpol__main > .bbar.bpol__tidy .bbar__left:has(.bpol__find) + .bbar__right:not(:empty)::before {')
    expect(screensCss).toMatch(/\.bpol__tidy \.bmf \.bmf__trigger \{[\s\S]*?background: var\(--ctl-bg\);[\s\S]*?border: var\(--bw-thin\) solid var\(--ctl-border\);/)
    expect(screensCss).toContain('.bpol__main > .bbar.bpol__tidy .bmf__pop { left: auto; right: 0; }')
    expect(screensCss).toContain('.bpol__main > .bbar.bpol__tidy .bbar__filter .bx-picker__trigger { min-width: 12em; }')
  })

  it('keeps one orange button in the bar', async () => {
    const { html } = await load('design')
    expect(barOf(html).match(/bx-btn--brand/g)).toHaveLength(1)
  })

  it('scopes its rules to the bar, Find wrapping onto its own line rather than overlap', () => {
    const tidyRules = screensCss.slice(screensCss.indexOf('.bpol__main > .bbar.bpol__tidy {'))
    expect(tidyRules).toContain('flex-wrap: wrap')
    expect(tidyRules).toMatch(/@container bpolbar \(max-width: 1040px\)[\s\S]*?\.bpol__find \{ order: 3; flex: 1 0 100%; \}/)
    for (const sel of screensCss.match(/^[^@/\s*][^{]*\.bpol__(?:tidy|find|barsep)[^{]*\{/gm) ?? []) expect(sel).toContain('.bpol__tidy')
  })
})

describe.each(['handoff', 'tester'] as const)('policyBarTidy off on %s', (line) => {
  it('keeps the bar it had: no groups, worded buttons, Columns on the right', { timeout: 60000 }, async () => {
    const { html, on } = await load(line)
    expect(on).toBe(false)
    expect(html).not.toContain('bpol__tidy')
    expect(html).not.toContain('bpol__find')
    expect(html).not.toContain('bpol__barsep')
    /* The unchanged branch, read from source so it is held even where the first render has no bar (Tester's tenant
       opens on the empty page): worded secondary buttons, no icon buttons, no tidy class. */
    const start = policiesSrc.indexOf('{BAR_TIDY ? (')
    const legacy = policiesSrc.slice(policiesSrc.indexOf(') : (', start), policiesSrc.indexOf('<PageBar', policiesSrc.indexOf(') : (', start)) + 4000)
    expect(legacy).not.toContain('<IconButton')
    expect(legacy).not.toContain('bpol__tidy')
    expect(legacy).toContain('<span className="bbar__label">Sign-in activity</span>')
    if (!html.includes('class="btoolbar bbar')) return
    const right = slot(barOf(html), 'bbar__right')
    expect(right).not.toContain('bx-iconbtn')
    expect(text(right)).toContain('New policy')
  })
})
