import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { CANT_TELL, DECISION_WORDS } from '../../../decision-words'
import { BrandProvider } from '../../../store'
import { devicePreset } from '../../testing/device-presets'
import { CUSTOM_DEVICE } from '../../testing/sign-in-fields'
import { CASE_GROUPS, CHECK_CASES, caseDecision, caseFactsLine, caseForm } from '../check-cases'
import { designEnv, designTenant } from '../check-fixture'
import { SIMULATOR_VIEWS } from '../check-view'
import { CaseShelf, type CaseResult, type CaseShelfProps } from './CaseShelf'
import shelfSrc from './CaseShelf.tsx?raw'
import sheet from './cases.css?raw'

/* The Design line (check-fixture.ts): the store seeds the showcase tenant, and the twelve cases answer as expected
   only there. */
vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))

const t = designTenant()
const noop = () => {}
const BASE: CaseShelfProps = {
  cases: CHECK_CASES,
  saved: t.savedSignIns,
  zones: t.zones,
  loadedId: null,
  results: {},
  reduced: false,
  onLoad: noop,
  onRun: noop,
}

const html = (over: Partial<CaseShelfProps> = {}) =>
  renderToStaticMarkup(
    <BrandProvider>
      <CaseShelf {...BASE} {...over} />
    </BrandProvider>,
  )
const text = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

/* Each card by its case id: the card's own tag, and what is inside it. */
function cards(markup: string): Map<string, { tag: string; inner: string }> {
  const out = new Map<string, { tag: string; inner: string }>()
  for (const m of markup.matchAll(/(<li\b[^>]*\bdata-case="([^"]+)"[^>]*>)([\s\S]*?)<\/li>/g)) out.set(m[2], { tag: m[1], inner: m[3] })
  return out
}

/* What each case answers on the Design tenant, through the evaluator a Run reads. */
function ranResults(): Record<string, CaseResult> {
  const env = designEnv(t)
  const out: Record<string, CaseResult> = {}
  for (const c of CHECK_CASES) {
    const form = caseForm(c, t.savedSignIns, t.zones)
    if (!form) throw new Error(`No form for ${c.id}`)
    const decision = caseDecision(form, { policies: t.policies, zones: t.zones, env })
    out[c.id] = { decision, asExpected: decision === c.expected }
  }
  return out
}

describe('CaseShelf', () => {
  it('draws the twelve cases in order, each with its title and who signs in to what', () => {
    const cs = cards(html())
    expect([...cs.keys()]).toEqual(CHECK_CASES.map((c) => c.id))
    for (const c of CHECK_CASES) expect(text(cs.get(c.id)!.inner), c.id).toContain(c.title)
    expect(text(cs.get('kavya-office')!.inner)).toContain('Kavya Menon · HRMS')
    expect(text(cs.get('arun-tor')!.inner)).toContain('Arun Patel · Slack')
    expect(text(cs.get('ravi-uncovered')!.inner)).toContain('Ravi Menon · AWS Console')
  })

  it('hides every answer until the case has run', () => {
    for (const [id, card] of cards(html())) {
      const words = text(card.inner)
      for (const w of [...Object.values(DECISION_WORDS), CANT_TELL, 'As expected']) expect(words, `${id}: ${w}`).not.toContain(w)
    }
  })

  it('names the place and the device before a run, never an address', () => {
    const cs = cards(html())
    expect(text(cs.get('kavya-office')!.inner)).toContain('Office network')
    expect(text(cs.get('neha-home')!.inner)).toContain('Home broadband')
    for (const [id, card] of cs) expect(text(card.inner), id).not.toMatch(/\b\d{1,3}(?:\.\d{1,3}){3}\b/)
  })

  it('never says the title twice on a card: Devon has no network, so his facts line was his title again', () => {
    for (const [id, card] of cards(html())) {
      const c = CHECK_CASES.find((x) => x.id === id)!
      expect(text(card.inner).split(c.title).length - 1, id).toBe(1)
    }
    expect(text(cards(html()).get('devon-android')!.inner)).toContain('Android 12 phone')
  })

  it('keeps each fact of the third line whole, so a wrap falls between facts, never inside "no Device Agent"', () => {
    const aisha = CHECK_CASES.find((c) => c.id === 'aisha-agentless')!
    const inner = cards(html()).get(aisha.id)!.inner
    const facts = [...inner.matchAll(/<span class="chk-case__fact">([^<]*)<\/span>/g)].map((m) => m[1])
    expect(facts).toContain('no Device Agent')
    expect(facts.join(' · ')).toBe(caseFactsLine(aisha, t.savedSignIns, t.zones))
    expect(text(inner)).toContain(caseFactsLine(aisha, t.savedSignIns, t.zones))
  })

  it('names the device only on Device profiles cards: elsewhere the facts say where the sign-in comes from', () => {
    const cs = cards(html())
    let dropped = 0
    for (const c of CHECK_CASES) {
      const form = caseForm(c, t.savedSignIns, t.zones)!
      const device = form.device.kind === 'preset' ? devicePreset(form.device.id).label : form.device.kind === 'custom' ? CUSTOM_DEVICE : null
      if (!device) continue
      const inner = cs.get(c.id)!.inner
      const facts = text([...inner.matchAll(/<span class="chk-case__fact">([^<]*)<\/span>/g)].map((m) => m[1]).join(' · '))
      if (c.group === 'devices') {
        expect(text(inner), c.id).toContain(device)
      } else {
        expect(facts, c.id).not.toContain(device)
        expect(text(inner), c.id).not.toContain(device)
        dropped += 1
      }
    }
    expect(dropped).toBeGreaterThan(0)
    /* What stays is the place. */
    const factsOf = (id: string) => [...cs.get(id)!.inner.matchAll(/<span class="chk-case__fact">([^<]*)<\/span>/g)].map((m) => m[1])
    expect(factsOf('arun-tor')).toEqual(['Tor exit'])
    expect(factsOf('rahul-48')).toEqual(['Office network'])
    expect(factsOf('arun-registered')).toEqual(['Branch office', 'Windows 11 laptop', 'registered'])
  })

  it('gives each glyph its own hop under the pointer, which reduced motion leaves still', () => {
    const glyphs = (m: string) => [...m.matchAll(/<span class="chk-case__glyph"([^>]*)><svg/g)].map((x) => x[1])
    expect(glyphs(html())).toHaveLength(CHECK_CASES.length)
    for (const attrs of glyphs(html())) expect(attrs).toMatch(/style="transform:none"/)
    for (const attrs of glyphs(html({ reduced: true }))) expect(attrs).toBe('')
    /* The card's lift stays a target: a variant label on whileHover would stop the card rising with its grid. */
    expect(shelfSrc).not.toMatch(/whileHover=("|\{[^}]*')/)
  })

  it('says each answer once it has run: on the Design tenant every case comes out as expected', () => {
    const results = ranResults()
    const cs = cards(html({ results }))
    for (const c of CHECK_CASES) {
      const r = results[c.id]
      const words = text(cs.get(c.id)!.inner)
      expect(r.asExpected, c.id).toBe(true)
      expect(words, c.id).toContain(r.decision && r.decision !== 'depends' ? DECISION_WORDS[r.decision] : CANT_TELL)
      expect(words, c.id).toContain('As expected')
      expect(words, c.id).not.toContain('Not as expected')
    }
  })

  it('never says Allow and Deny on one card', () => {
    for (const [id, card] of cards(html({ results: ranResults() }))) {
      const words = text(card.inner)
      expect(words.includes('Allow') && words.includes('Deny'), id).toBe(false)
    }
  })

  it('says when a case did not come out as expected, and only on that card', () => {
    const cs = cards(html({ results: { 'neha-home': { decision: '2fa', asExpected: false } } }))
    const neha = text(cs.get('neha-home')!.inner)
    expect(neha).toContain(`${DECISION_WORDS['2fa']} · Not as expected`)
    expect(cs.get('neha-home')!.inner).toContain('chk-case__expect is-missed')
    expect(text(cs.get('kavya-office')!.inner)).not.toContain('expected')
  })

  it("says Can't tell in grey words, never as a badge", () => {
    const card = cards(html({ results: { 'arun-tor': { decision: 'depends', asExpected: true } } })).get('arun-tor')!
    expect(card.inner).toContain('bx-canttell')
    expect(card.inner).not.toContain('bx-badge')
    expect(text(card.inner)).toContain(`${CANT_TELL} · As expected`)
  })

  it('gives every case one run press named "Run this case", and draws no orange button', () => {
    const m = html()
    const cs = cards(m)
    for (const [id, card] of cs) expect(card.inner.match(/aria-label="Run this case"/g)?.length, id).toBe(1)
    expect(m.match(/aria-label="Run this case"/g)?.length).toBe(CHECK_CASES.length)
    expect(m).not.toContain('bx-btn--brand')
  })

  it('makes the title the card press, described by the two lines under it', () => {
    for (const [id, card] of cards(html())) {
      const press = card.inner.match(/<button[^>]*class="chk-case__load"[^>]*>/g) ?? []
      expect(press.length, id).toBe(1)
      const described = /aria-describedby="([^"]+)"/.exec(press[0] ?? '')?.[1]?.split(' ') ?? []
      expect(described.length, id).toBe(2)
      for (const ref of described) expect(card.inner, `${id}: ${ref}`).toContain(`id="${ref}"`)
    }
  })

  it('filters by topic with the kit chips: All, then the five topics, no counts, All chosen', () => {
    const m = html()
    const chips = [...m.matchAll(/class="bx-chip__main"[^>]*>([\s\S]*?)<\/button>/g)].map((x) => text(x[1]))
    expect(chips).toEqual(['All', ...CASE_GROUPS.map((g) => g.word)])
    for (const w of chips) expect(w).not.toMatch(/\d/)
    expect(m.match(/class="bx-chip is-on/g)?.length).toBe(1)
    expect(m).toContain('role="group" aria-label="Filter by topic"')
  })

  it('titles the view with the kit badge, and heads each topic under All', () => {
    const m = html()
    // Simulator (spec 6 Dec 2.3, Design): the caption says what the shelf holds, so the badge goes and the h2 is screen-reader text.
    if (SIMULATOR_VIEWS) {
      expect(m).toMatch(/<h2\b[^>]*class="u-sr-only"[^>]*>Examples<\/h2>/)
      expect(m).not.toContain('Example sign-ins')
    } else expect(m).toMatch(/<h2\b[^>]*class="chk-shelf__title"[^>]*><span class="bx-badge bx-badge--neutral">[\s\S]*?Example sign-ins/)
    const heads = [...m.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>/g)].map((x) => text(x[1]))
    expect(heads).toEqual(CASE_GROUPS.map((g) => g.word))
  })

  it('marks the loaded case, and only that one', () => {
    const cs = cards(html({ loadedId: 'emily-86' }))
    for (const [id, card] of cs) {
      const loaded = id === 'emily-86'
      expect(card.tag.includes('is-loaded'), id).toBe(loaded)
      expect(card.inner.includes('aria-current="true"'), id).toBe(loaded)
    }
  })

  it('starts the cards below their place to rise from, and still under reduced motion', () => {
    expect(html()).toContain('opacity:0')
    expect(html({ reduced: true })).not.toContain('opacity:0')
  })
})

describe('cases.css', () => {
  const rules = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
  const blocks = [...rules.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ selectors: m[1].split(',').map((s) => s.trim()), body: m[2] }))

  it('is scoped to the Cases, pill, view and lens classes', () => {
    expect(blocks.length).toBeGreaterThan(0)
    for (const b of blocks) for (const s of b.selectors) expect(s).toMatch(/\.chk-(shelf|case|pill|view|lens)(?![a-z])/)
  })

  it('takes every value from the theme: type from --fs-*, px only in the named constants, no raw colour', () => {
    const sizes = [...rules.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1].trim())
    expect(sizes.length).toBeGreaterThan(0)
    for (const s of sizes) expect(s).toMatch(/^var\(--fs-(xs|sm|md|base)\)$/)
    for (const line of rules.split('\n').filter((l) => /\d+px/.test(l))) expect(line.trim()).toMatch(/^--chk-[\w-]+:\s*\d+px;$/)
    expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i)
    expect(rules).not.toMatch(/--blue/)
    for (const m of rules.matchAll(/transition:\s*([^;]+);/g)) expect(m[1]).not.toMatch(/\d+m?s\b/)
  })

  it('says "Example sign-ins" whole, and wraps the facts line to two lines rather than cutting it', () => {
    const body = (sel: string) => blocks.find((b) => b.selectors.includes(sel))?.body ?? ''
    /* A kit badge clips at 14ch (kit.css --badge-max): "Example sign-ins" is 16. */
    expect(body('.chk-shelf__title')).toMatch(/--badge-max:\s*100%/)
    expect(body('.chk-case__about')).toMatch(/-webkit-line-clamp:\s*2/)
    expect(body('.chk-case__about')).not.toMatch(/white-space:\s*nowrap|text-overflow/)
    expect(body('.chk-case__fact')).toMatch(/white-space:\s*nowrap/)
  })

  it('leaves what Motion moves to Motion: no transform anywhere, no transition on the card or the pill', () => {
    expect(rules).not.toMatch(/\btransform\s*:/)
    expect(rules).not.toMatch(/@keyframes|\banimation\s*:/)
    const moved = blocks.filter((b) => b.selectors.some((s) => /^\.chk-(case|pill|pill__body)$/.test(s)))
    expect(moved.length).toBeGreaterThan(0)
    for (const b of moved) expect(b.body).not.toMatch(/transition/)
  })
})
