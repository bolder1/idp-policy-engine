import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))

import { BrandProvider } from '../../../store'
import { designEnv, designTenant } from '../check-fixture'
import { weekOf, type WeekReport } from '../week'
import { WeekView } from './WeekView'
import css from './week.css?raw'

/* -----------------------------------------------------------------------------
   This week (spec 5 Dec, 4.5) on the Design tenant, static markup only: four tiles, the "Sample" badge, a chart that
   names its measure and period, and rows whose shares add up to their tile. The lines drawing in and the tiles counting are checked in the browser.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const MONDAY = new Date('2026-12-07T09:00:00')
/* Without the 20-rule stress test (rollout `stressSeed`, 10 Dec 2026): a draft on Trello and BambooHR that changes
   their sign-ins, seeded for testing Test sign-in, not for this week's numbers. */
const week = weekOf(t.policies.filter((p) => p.id !== 'stress-20-rules'), env, MONDAY)
const noop = () => {}

/** The view's own markup, from its root on (the provider's wrappers left out). */
function render(report: WeekReport, reduced = true): string {
  const html = renderToStaticMarkup(
    <BrandProvider>
      <WeekView report={report} reduced={reduced} onRunFacts={noop} />
    </BrandProvider>,
  )
  const root = html.indexOf('<div class="chk-week">')
  expect(root).toBeGreaterThanOrEqual(0)
  return html.slice(root)
}

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'")

/** The markup with the tiles taken out. */
function withoutTiles(html: string): string {
  const from = html.indexOf('<ul class="chk-week__tiles">')
  const to = html.indexOf('</ul>', from)
  expect(from).toBeGreaterThanOrEqual(0)
  return html.slice(0, from) + html.slice(to + '</ul>'.length)
}

describe('this week view', () => {
  it('shows four tiles, in the tiles’ order, each with its number', () => {
    const html = render(week)
    const tiles = [...html.matchAll(/<li class="chk-week__tile"><span class="chk-week__word">([^<]+)<\/span><span class="chk-week__n">([^<]+)<\/span><\/li>/g)].map((m) => [m[1].replace('&#x27;', "'"), m[2]])
    expect(tiles).toEqual([
      ['Newly blocked', '0'],
      ['Newly allowed', '230'],
      ['MFA changes', '0'],
      ["Can't tell", '3'],
    ])
  })

  it('carries the "Sample" badge beside the title, because the week is modelled', () => {
    expect(render(week)).toMatch(/<h2 class="chk-week__title">Draft changes this week<\/h2><span class="bx-badge bx-badge--neutral"><span class="bx-badge__label"[^>]*>Sample<\/span><\/span>/)
  })

  it('never says "If turned on"', () => {
    expect(text(render(week))).not.toMatch(/if turned on/i)
  })

  it('outside the tiles, the only numbers are the chart’s period, its scale, the rows’ times and every row’s share', () => {
    const digits = text(withoutTiles(render(week))).match(/\d[\d:.,]*/g) ?? []
    expect(digits).toEqual(['7', '500', '250', '0', '09:30', '218', '11:20', '12', '02:40', '3'])
  })

  it('says the chart’s scale on a quiet axis: the top, the middle and 0, the top rounded up past the busiest day', () => {
    const html = render(week)
    const axis = /<ol class="chk-week__axis" aria-hidden="true">([\s\S]*?)<\/ol>/.exec(html)?.[1] ?? ''
    const ticks = [...axis.matchAll(/<li>([^<]+)<\/li>/g)].map((m) => Number(m[1].replace(/,/g, '')))
    expect(ticks).toHaveLength(3)
    expect(ticks[2]).toBe(0)
    expect(ticks[1] * 2).toBe(ticks[0])
    const most = Math.max(...week.days.flatMap((d) => [d.today, d.drafts]))
    expect(ticks[0]).toBeGreaterThanOrEqual(most)
  })

  it('titles the chart with its measure and period, and names the lines by what they are, never "Today"', () => {
    const html = render(week)
    expect(html).toContain('<figcaption class="chk-week__caption">Refused sign-ins per day, last 7 days</figcaption>')
    const keys = [...html.matchAll(/<li class="chk-week__key [^"]+">([^<]+)<\/li>/g)].map((m) => m[1])
    expect(keys).toEqual(['Policies now', 'With drafts'])
  })

  it('every row says its share, and a kind’s row shares add up to its tile, a lone row’s included', () => {
    const html = render(week)
    const shares = [...html.matchAll(/<span class="chk-week__share">([^<]+)<\/span>/g)].map((m) => m[1])
    expect(shares).toEqual(['218 sign-ins', '12 sign-ins', '3 sign-ins'])
    expect(218 + 12).toBe(week.tiles[1].n)
    expect(3).toBe(week.tiles[3].n)
  })

  it('lists each change by its noun, the person, the application, when and from where, each with a Run', () => {
    const html = render(week)
    const rows = [...html.matchAll(/<li class="chk-week__row">([\s\S]*?)<\/li>/g)].map((m) => text(m[1]).replace(/\s+/g, ' ').trim())
    expect(rows).toEqual([
      'Newly allowed · Kavya Menon · Workday · Sun 09:30 · Office network 218 sign-ins',
      'Newly allowed · Rahul Verma · Salesforce · Mon 11:20 · Frankfurt, Germany 12 sign-ins',
      "Can't tell · Aisha Khan · Salesforce · Tue 02:40 · Tor exit 3 sign-ins",
    ])
    expect(html.match(/aria-label="Run this sign-in"/g)).toHaveLength(3)
    /* Can't tell is grey words, never a badge. */
    expect(html).toMatch(/<span class="bx-canttell"><span class="bx-canttell__word">Can&#x27;t tell<\/span><\/span>/)
  })

  it('marks each change in its decision’s tone, and Can’t tell with the family’s mark for an answer that depends', () => {
    const marks = [...render(week).matchAll(/<span class="chk-week__mark is-([a-z-]+)" aria-hidden="true"><svg[^>]*class="lucide lucide-([a-z-]+)/g)].map((m) => [m[1], m[2]])
    expect(marks).toEqual([
      ['positive', 'shield-check'],
      ['positive', 'shield-check'],
      ['quiet', 'circle-question-mark'],
    ])
  })

  it('with no drafts the tiles read 0, there is no dashed line and nothing is listed under Changes', () => {
    const live = t.policies.filter((p) => p.status !== 'draft').map((p) => ({ ...p, pendingDraft: undefined }))
    const html = render(weekOf(live, env, MONDAY))
    expect([...html.matchAll(/<span class="chk-week__n">([^<]+)<\/span>/g)].map((m) => m[1])).toEqual(['0', '0', '0', '0'])
    expect(html).not.toContain('With drafts')
    expect(html).toContain('Changes')
    expect(html).not.toContain('chk-week__row')
  })

  it('the tiles start from 0 and count up when motion is allowed', () => {
    expect([...render(week, false).matchAll(/<span class="chk-week__n">([^<]+)<\/span>/g)].map((m) => m[1])).toEqual(['0', '0', '0', '0'])
  })

  it('names the days, oldest first', () => {
    expect([...render(week).matchAll(/<li>(Mon|Tue|Wed|Thu|Fri|Sat|Sun)<\/li>/g)].map((m) => m[1])).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  })

  it('its sheet is scoped to the view, in tokens, and moves nothing with a CSS transform', () => {
    const sheet = css.replace(/\/\*[\s\S]*?\*\//g, '')
    const selectors = [...sheet.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith('@'))
    expect(selectors.length).toBeGreaterThan(0)
    for (const s of selectors) expect(s).toMatch(/\.chk-week/)
    expect(sheet).not.toMatch(/transform/)
    expect(sheet).not.toMatch(/font-size:\s*\d/)
    expect(sheet).not.toMatch(/#[0-9a-f]{3,8}\b/i)
  })
})
