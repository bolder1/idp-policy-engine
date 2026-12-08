import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))

import { viewsFor } from '../check-view'
import css from './simulator.css?raw'
import { SIMULATOR } from '../names'
import { SIMULATOR_TABS, SIMULATOR_TABS_NAME } from './simulator-tabs'
import { SimulatorTabs, ViewSwitch } from './ViewSwitch'

/* The Simulator's sections as page tabs (owner, 7 Dec 2026: "make this part of the simulator, not an option"), Design
   line: static markup only, the browser walk does the clicking and the keys. */

const noop = () => {}
const tabs = (html: string) => [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map((m) => m[0])

describe('SimulatorTabs (rollout simulatorTabs, Design only)', () => {
  it('is on for the Design line', () => {
    expect(SIMULATOR_TABS).toBe(true)
  })

  it('draws Examples · Result · Zones · Devices as a named tablist, the kit segmented look, no label', () => {
    const views = viewsFor(2, true)
    const html = renderToStaticMarkup(<SimulatorTabs views={views} value="answer" onChange={noop} />)
    expect(html).toMatch(/^<div class="sim-tabs"><div class="bx-tabs sim-tabs__list" role="tablist" aria-label="Sign-in simulator sections">/)
    expect(SIMULATOR_TABS_NAME).toBe(`${SIMULATOR} sections`)
    expect(html).not.toContain('bx-tabs--line')
    expect(html).not.toContain('bwidth')
    expect(html).not.toContain('radiogroup')
    expect(html).not.toMatch(/>View</)
    const labels = [...html.matchAll(/<span class="bx-tabs__label">([^<]+)<\/span>/g)].map((m) => m[1])
    expect(labels).toEqual(['Examples', 'Result', 'Zones', 'Devices'])
    /* No count on any tab. */
    expect(html.replace(/<[^>]+>/g, '')).not.toMatch(/\d/)
  })

  it('chooses exactly one tab, the given view, and gives it the one Tab stop', () => {
    const ts = tabs(renderToStaticMarkup(<SimulatorTabs views={viewsFor(2, true)} value="zones" onChange={noop} />))
    expect(ts).toHaveLength(4)
    expect(ts.filter((t) => t.includes('aria-selected="true"'))).toHaveLength(1)
    expect(ts.filter((t) => t.includes('tabindex="0"'))).toHaveLength(1)
    const on = ts.find((t) => t.includes('aria-selected="true"')) ?? ''
    expect(on).toContain('tabindex="0"')
    expect(on).toContain('is-on')
    expect(on).toMatch(/id="[^"]*-zones"/)
  })

  it('falls back to the first tab when the value is not offered, so a tab stays reachable', () => {
    const ts = tabs(renderToStaticMarkup(<SimulatorTabs views={viewsFor(2, true)} value="week" onChange={noop} />))
    expect(ts[0]).toContain('aria-selected="true"')
    expect(ts[0]).toContain('tabindex="0"')
  })

  it('draws nothing where the phase offers no views', () => {
    expect(renderToStaticMarkup(<SimulatorTabs views={viewsFor(1)} value="answer" onChange={noop} />)).toBe('')
  })

  it('leaves the bar View switch as it was', () => {
    const html = renderToStaticMarkup(<ViewSwitch views={viewsFor(2, true)} value="answer" onChange={noop} />)
    expect(html).toMatch(/^<div class="bwidth chk-view"><span class="bwidth__label" aria-hidden="true">View<\/span>/)
  })

  it('scopes its rules to the tabs row, tokens only, no transforms', () => {
    const part = css.slice(css.lastIndexOf('/*', css.indexOf("THE SIMULATOR'S SECTIONS"))).replace(/\/\*[\s\S]*?\*\//g, '')
    const selectors = [...part.matchAll(/^([^\s@}][^{]*)\{/gm)].map((m) => m[1].trim())
    expect(selectors.length).toBeGreaterThan(0)
    for (const s of selectors) expect(s).toContain('sim-tabs')
    expect(part).not.toMatch(/transform/)
    expect(part).not.toMatch(/#[0-9a-f]{3,6}\b/i)
    expect(part.replace(/@media[^{]*/g, '')).not.toMatch(/:\s*\d+px/)
  })
})
