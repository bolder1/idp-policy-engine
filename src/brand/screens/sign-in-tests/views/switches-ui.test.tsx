import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { CHECK_LENS_WORD, CHECK_VIEW_WORD, lensesFor, viewsFor } from '../check-view'
import { LensSwitch } from './LensSwitch'
import { PillMorph } from './PillMorph'
import { ViewSwitch } from './ViewSwitch'

const noop = () => {}
const text = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

/* Every radio in the markup: its attributes and its words. */
const radios = (m: string) =>
  [...m.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].filter((x) => /\brole="radio"/.test(x[1])).map((x) => ({ attrs: x[1], words: text(x[2]) }))
const checked = (rs: { attrs: string; words: string }[]) => rs.filter((r) => r.attrs.includes('aria-checked="true"')).map((r) => r.words)
const tabStops = (rs: { attrs: string; words: string }[]) => rs.filter((r) => /\btabindex="0"/.test(r.attrs)).map((r) => r.words)

describe('ViewSwitch', () => {
  it.each([2, 3] as const)('phase %i: at most five radios, one per view, words without a digit', (phase) => {
    const views = viewsFor(phase, true)
    const rs = radios(renderToStaticMarkup(<ViewSwitch views={views} value={views[1]} onChange={noop} />))
    expect(rs.length).toBe(views.length)
    expect(rs.length).toBeLessThanOrEqual(5)
    expect(rs.map((r) => r.words)).toEqual(views.map((v) => CHECK_VIEW_WORD[v]))
    for (const r of rs) expect(r.words).not.toMatch(/\d/)
    for (const r of rs) expect(r.attrs).not.toMatch(/title="[^"]*\d/)
  })

  it('offers All in only what Explore does not: Answer · Everyone · This week (round 1, J1)', () => {
    const rs = radios(renderToStaticMarkup(<ViewSwitch views={viewsFor(3, true)} value="answer" onChange={noop} />))
    expect(rs.map((r) => r.words)).toEqual(['Answer', 'Everyone', 'This week'])
    expect(rs.map((r) => r.words)).not.toContain(CHECK_VIEW_WORD.zones)
    expect(rs.map((r) => r.words)).not.toContain(CHECK_VIEW_WORD.devices)
  })

  it('checks the value alone and gives it the Tab stop, in the bar segment named for the surface', () => {
    const views = viewsFor(3, true)
    const m = renderToStaticMarkup(<ViewSwitch views={views} value="everyone" onChange={noop} />)
    const rs = radios(m)
    expect(checked(rs)).toEqual([CHECK_VIEW_WORD.everyone])
    expect(rs.filter((r) => r.attrs.includes('aria-checked="false"')).length).toBe(views.length - 1)
    expect(tabStops(rs)).toEqual([CHECK_VIEW_WORD.everyone])
    expect(rs.filter((r) => /\bclass="is-on"/.test(r.attrs)).map((r) => r.words)).toEqual([CHECK_VIEW_WORD.everyone])
    expect(m).toContain('class="bwidth chk-view"')
    expect(m).toContain('class="bseg" role="radiogroup" aria-label="Check access view"')
    expect(text(m).startsWith('View ')).toBe(true)
    expect(m).not.toContain('bx-btn--brand')
  })

  it('keeps one Tab stop when the value is not a view the phase offers', () => {
    const views = viewsFor(2, false)
    const rs = radios(renderToStaticMarkup(<ViewSwitch views={views} value="cases" onChange={noop} />))
    expect(checked(rs)).toEqual([])
    expect(tabStops(rs)).toEqual([CHECK_VIEW_WORD[views[0]]])
  })

  it('draws nothing for a phase with no views', () => {
    expect(renderToStaticMarkup(<ViewSwitch views={viewsFor(1)} value="answer" onChange={noop} />)).toBe('')
  })
})

describe('LensSwitch', () => {
  it('has no choice to offer in All in: Aruna alone, so the page draws no lens switch there (round 1, J1)', () => {
    expect(lensesFor(3)).toEqual(['aruna'])
    for (const l of lensesFor(3)) expect(lensesFor(2)).not.toContain(l)
  })

  it.each([2] as const)('phase %i: every radio carries aria-checked, and one is checked', (phase) => {
    const lenses = lensesFor(phase)
    const m = renderToStaticMarkup(<LensSwitch lenses={lenses} value={lenses[0]} onChange={noop} />)
    const rs = radios(m)
    expect(rs.length).toBe(lenses.length)
    for (const r of rs) expect(r.attrs).toMatch(/\baria-checked="(true|false)"/)
    expect(checked(rs)).toEqual([CHECK_LENS_WORD[lenses[0]]])
    expect(rs.map((r) => r.words)).toEqual(lenses.map((l) => CHECK_LENS_WORD[l]))
    expect(m).toContain('class="chk-lens" role="radiogroup" aria-label="Show the run as"')
  })

  it('raises the value and gives it the Tab stop; each side is a 14 px mark and its word', () => {
    const lenses = lensesFor(2)
    const m = renderToStaticMarkup(<LensSwitch lenses={lenses} value="tree" onChange={noop} onPreload={noop} />)
    const rs = radios(m)
    expect(checked(rs)).toEqual([CHECK_LENS_WORD.tree])
    expect(rs.filter((r) => r.attrs.includes('class="chk-lens__side is-on"')).map((r) => r.words)).toEqual([CHECK_LENS_WORD.tree])
    expect(tabStops(rs)).toEqual([CHECK_LENS_WORD.tree])
    expect(m.match(/<svg\b[^>]*\bwidth="14"[^>]*\baria-hidden="true"/g)?.length).toBe(lenses.length)
    for (const r of rs) expect(r.words).not.toMatch(/\d/)
  })

  it('keeps one Tab stop when the value is not a lens the phase offers', () => {
    const lenses = lensesFor(2)
    const rs = radios(renderToStaticMarkup(<LensSwitch lenses={lenses} value="aruna" onChange={noop} />))
    expect(checked(rs)).toEqual([])
    expect(tabStops(rs)).toEqual([CHECK_LENS_WORD[lenses[0]]])
  })

  it('draws nothing for a phase with no lenses', () => {
    expect(renderToStaticMarkup(<LensSwitch lenses={lensesFor(1)} value="focus" onChange={noop} />)).toBe('')
  })
})

describe('PillMorph', () => {
  it('draws nothing under reduced motion: no morph, and no ghost to fade', () => {
    expect(renderToStaticMarkup(<PillMorph caseId="kavya-office" label="Kavya Menon · HRMS" reduced />)).toBe('')
  })

  it('draws the ghost of the case that runs, with its glyph, silent to a screen reader', () => {
    const m = renderToStaticMarkup(<PillMorph caseId="kavya-office" label="Kavya Menon · HRMS" reduced={false} />)
    expect(m).toMatch(/^<div class="chk-pill-lane" aria-hidden="true">/)
    expect(m).toContain('class="chk-pill"')
    expect(m).toContain('lucide-building')
    expect(text(m)).toBe('Kavya Menon · HRMS')
  })

  it('keeps only its empty lane between runs', () => {
    const m = renderToStaticMarkup(<PillMorph caseId={null} label="" reduced={false} />)
    expect(m).toContain('class="chk-pill-lane"')
    expect(m).not.toContain('class="chk-pill"')
    expect(text(m)).toBe('')
  })
})
