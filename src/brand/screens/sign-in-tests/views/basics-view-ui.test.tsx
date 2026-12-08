import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))
/* Brief's How it was decided is drawn into the page's panel through a portal; drawn in place here, so the cross-check
   below can read it in static markup. */
vi.mock('react-dom', async (o) => ({ ...(await o<typeof import('react-dom')>()), createPortal: (node: ReactNode) => node }))

import { CANT_TELL } from '../../../decision-words'
import { BrandProvider } from '../../../store'
import type { BreakInCounts } from '../../gauntlet'
import { resolveSignIn } from '../../tenant-resolver'
import { rowsRead } from '../../testing/rows-read'
import { rowFacts } from '../layouts/shared/sign-in-row'
import { factRows } from '../layouts/classic2-model'
import { screensOf } from '../../testing/screens-of'
import { TestingSessionProvider } from '../../testing/session'
import { factsOf, formOf } from '../../testing/sign-in-form'
import { CHECK_CASES, caseFactsOf } from '../check-cases'
import { designEnv, designTenant } from '../check-fixture'
import { engineRun } from '../engine-run'
import BasicsView from './BasicsView'
import BriefView from './BriefView'
import type { PhaseViewProps } from './types'

/* -----------------------------------------------------------------------------
   Basics (spec 5 Dec, 2.1; redrawn after the round 2 judge) on the Design tenant, static markup only: the question,
   the path of four steps across the stage, the outcome's payoff and its picture, the one open detail, and the dock's
   presses; no orange and no break-in; Can't tell's grey words and its Add place. The motion, the fit and the presses
   are checked in the browser.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const noop = () => {}

/** The view after a run of a case (check-cases.ts), settled at its last step unless `more` says otherwise. */
function propsFor(caseId: string, more: Partial<PhaseViewProps> = {}): PhaseViewProps {
  const c = CHECK_CASES.find((x) => x.id === caseId)
  const raw = c ? caseFactsOf(c, t.savedSignIns) : null
  if (!raw) throw new Error(`no case ${caseId}`)
  const form = formOf(raw, t.zones)
  const { facts } = factsOf(form, t.zones)
  const rows = rowsRead(t.policies, null, form.appId, lib)
  const res = resolveSignIn(t.policies, facts, env)
  const plan = engineRun({ res, policies: t.policies, form, facts, env, ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows }, intro: 'collapse' })
  const person = t.directory.people.find((u) => u.id === form.personId) ?? null
  const screens = screensOf(res, { policies: t.policies, methods: t.methods, defaultMethodId: undefined, person })
  return {
    plan,
    s: plan.steps.length - 1,
    running: false,
    animate: false,
    reduced: true,
    jumped: true,
    runKey: 1,
    form,
    rows,
    asGroup: null,
    policies: t.policies,
    start: null,
    answer: null,
    screens,
    columns: [],
    changed: null,
    expected: null,
    weaker: null,
    onPressPerson: noop,
    onAdd: noop,
    onOpenPolicy: noop,
    onOpenRule: noop,
    extras: { phase: 1, panelOpen: false, onClosePanel: noop, onExplore: noop, onCheckPerson: noop, reviewedAt: () => null },
    ...more,
  }
}

/** A view's own markup, from its root on (the providers' wrappers left out). */
function render(node: ReactNode, rootClass: string): string {
  const html = renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>{node}</TestingSessionProvider>
    </BrandProvider>,
  )
  const root = html.search(new RegExp(`<div class="${rootClass}"[ >]`))
  expect(root).toBeGreaterThanOrEqual(0)
  return html.slice(root)
}
const basics = (p: PhaseViewProps) => render(<BasicsView {...p} />, 'chk-basics')

interface El {
  tag: string
  cls: string
  attrs: string
  text: string
}

/** Every element of the markup with its classes, its attributes and all the text inside it. */
function elements(html: string): El[] {
  const all: El[] = []
  const open: El[] = []
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g)) {
    const [, close, tag, attrs, self, text] = m
    if (text !== undefined) {
      for (const el of open) el.text += text
    } else if (close) {
      open.pop()
    } else {
      const el = { tag, cls: /class="([^"]*)"/.exec(attrs)?.[1] ?? '', attrs, text: '' }
      all.push(el)
      if (!self) open.push(el)
    }
  }
  return all
}
const unescape = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
const has = (e: El, cls: string) => e.cls.split(/\s+/).includes(cls)
/** The words of the first element with this class. */
const wordsOf = (html: string, cls: string): string | null => {
  const e = elements(html).find((x) => has(x, cls))
  return e ? unescape(e.text).replace(/\s+/g, ' ').trim() : null
}
/** The view's kit presses (the way onward, Add place), in order. */
const presses = (html: string): string[] =>
  elements(html)
    .filter((e) => e.tag === 'button' && has(e, 'bx-btn'))
    .map((e) => unescape(e.text).trim())

/** The steps across the stage, left to right: their keys. */
const stepKeys = (html: string): string[] => [...html.matchAll(/class="chk-basics__step[^"]*" data-step="([a-z-]+)"/g)].map((m) => m[1])
/** One step's element: its classes, attributes and words. */
const stepEl = (html: string, key: string): El | undefined => elements(html).find((e) => has(e, 'chk-basics__step') && e.attrs.includes(`data-step="${key}"`))
/** The whole element that opens at `from` (the index of its `<`), by its tag's depth. */
function markupAt(html: string, from: number): string {
  const tag = /^<([a-zA-Z][\w-]*)/.exec(html.slice(from))?.[1]
  if (!tag) return ''
  const re = new RegExp(String.raw`<(/?)${tag}\b[^>]*?(/?)>`, 'g')
  re.lastIndex = from
  let depth = 0
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m[2]) continue
    depth += m[1] ? -1 : 1
    if (depth === 0) return html.slice(from, re.lastIndex)
  }
  return html.slice(from)
}
const said = (markup: string): string => unescape(markup.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
/** A step's words, its tile's glyph left out: the kicker, the head and its line. */
const stepWords = (html: string, key: string): string => {
  const at = html.indexOf(`data-step="${key}"`)
  if (at < 0) return ''
  const words = html.indexOf('<span class="chk-basics__words"', at)
  return said(markupAt(html, words))
}
/** The open step's detail panel, from its root on. */
const detailOf = (html: string): string => {
  const at = html.indexOf('chk-basics__detail')
  return at < 0 ? '' : html.slice(at, html.indexOf('class="chk-basics__onward', at))
}

const COUNTS: BreakInCounts = { held: 6, gotThrough: 2, weakerFactor: 1, lessThanAsked: 0, lockedOut: 0, extraPrompts: 0, undecided: 0, skipped: 0 }
const withAttempts = (p: PhaseViewProps): Partial<PhaseViewProps> => ({
  breakIn: { summary: { appId: p.form.appId ?? '', appName: p.plan.appName, counts: COUNTS, holes: 3 }, open: true },
  onReviewBreakIn: noop,
})

describe('basics view', () => {
  it('asks the question, answers it in the brief’s own sentence, and draws the path: four steps in one row', () => {
    const html = basics(propsFor('kavya-office'))
    const heads = elements(html).filter((e) => e.tag === 'h2')
    expect(heads).toHaveLength(1)
    expect(unescape(heads[0].text)).toMatch(/^Can .*Kavya get into .*HRMS\?$/)
    /* The reply is BriefText0's sentence (the brief's `.rl-brief__sentence`), saying textOf's yes. */
    expect(html).toMatch(/class="chk-basics__reply"[^>]*><p class="rl-brief__sentence is-landed is-positive rl-bt-quiet"/)
    expect(wordsOf(html, 'chk-basics__reply')).toMatch(/^Yes, with 2FA/)
    expect(html).toMatch(/^<div class="chk-basics"><div class="rl-brief chk-basics__hero" data-stage="light"><h2 /)
    /* The path: one list of four steps, left to right, in Classic v2's heads' words. */
    expect(elements(html).filter((e) => e.tag === 'ol' && has(e, 'chk-basics__steps'))).toHaveLength(1)
    expect(stepKeys(html)).toEqual(['sign-in', 'policy', 'rule', 'outcome'])
    expect(stepWords(html, 'sign-in')).toMatch(/^Sign-in Kavya Menon to HRMS 1 sign-in condition$/)
    expect(stepWords(html, 'policy')).toMatch(/^Policies HRMS access from corporate offices Policy 1 of 1 applies/)
    expect(stepWords(html, 'rule')).toBe('Rule 1 of 1 In a corporate office Matches')
    /* The outcome says what happens to them, never the decision the reply already said (judge round 3). */
    expect(stepWords(html, 'outcome')).toBe('They sign in with Password then Google Authenticator')
    expect(stepWords(html, 'outcome')).not.toContain('Allow with 2FA')
    /* One line joins them: its piece before each step after the first. */
    expect(elements(html).filter((e) => has(e, 'chk-basics__join'))).toHaveLength(3)
    /* No column of cards: Basics draws no chain and no card of its own; the only card is the open detail's body. */
    expect(html).not.toContain('rl-c2__chain')
    expect(html).not.toContain('chk-basics__scroll')
    const cards = elements(html).filter((e) => has(e, 'bb__card'))
    expect(cards).toHaveLength(1)
    expect(html.indexOf('bb__card')).toBeGreaterThan(html.indexOf('chk-basics__detail'))
  })

  it('the outcome is the payoff: one card in its decision’s own tone, never orange, What they see inside it', () => {
    const html = basics(propsFor('kavya-office'))
    const out = stepEl(html, 'outcome')
    expect(out?.cls).toMatch(/\bis-out is-mfa\b/)
    expect(out?.cls).not.toMatch(/brand|orange/)
    /* The column is the card: it carries the tone; its step opens nothing. */
    expect(html).toContain('class="chk-basics__at is-outcome is-out is-mfa"')
    expect(out?.tag).toBe('div')
    expect(out?.cls).toContain('is-still')
    /* What they see is Focus's thumbnail, inside the outcome's place in the row, after its step. */
    const li = html.indexOf('chk-basics__at is-outcome')
    expect(li).toBeGreaterThan(0)
    expect(html.indexOf('class="chk-basics__see"')).toBeGreaterThan(html.indexOf('data-step="outcome"'))
    expect(html.indexOf('class="chk-basics__see"', li)).toBeGreaterThan(li)
    expect(html).toContain('class="rl-f2see"')
    /* Each decision takes its own tone class. */
    expect(stepEl(basics(propsFor('kavya-denied')), 'outcome')?.cls).toMatch(/\bis-deny\b/)
    expect(stepEl(basics(propsFor('arun-tor')), 'outcome')?.cls).toMatch(/\bis-depends\b/)
  })

  it('opens one step’s detail at a time, under the row: the deciding rule’s at landing, Classic v2’s own card body', () => {
    const html = basics(propsFor('kavya-office'))
    const open = elements(html).filter((e) => has(e, 'chk-basics__step') && e.attrs.includes('aria-expanded="true"'))
    expect(open).toHaveLength(1)
    expect(open[0].attrs).toContain('data-step="rule"')
    expect(open[0].cls).toContain('is-open')
    /* The others are presses that open their own, folded now. */
    for (const k of ['sign-in', 'policy']) {
      const e = stepEl(html, k)
      expect(e?.tag, k).toBe('button')
      expect(e?.attrs, k).toContain('aria-expanded="false"')
    }
    /* One panel, after the row, holding the rule card's body: why it matched. */
    expect(elements(html).filter((e) => has(e, 'chk-basics__detail'))).toHaveLength(1)
    expect(html.indexOf('chk-basics__detail')).toBeGreaterThan(html.indexOf('</ol>'))
    const panel = detailOf(html)
    expect(panel).toMatch(/^chk-basics__detail is-rule"/)
    expect(panel).toContain('In a corporate office')
    /* The open step points at its panel. */
    const section = /<section [^>]*chk-basics__detail[^>]*>/.exec(html)?.[0] ?? ''
    expect(section).toContain('class="rl-c2 chk-basics__detail is-rule"')
    const id = / id="([^"]+)"/.exec(section)?.[1]
    expect(id).toBeTruthy()
    expect(open[0].attrs).toContain(`aria-controls="${id}"`)
  })

  it('offers one way onward, centred under the path, and no Expand or Collapse all: one step opens at a time', () => {
    const html = basics(propsFor('kavya-office'))
    expect(html).not.toContain('bb__dock')
    expect(html).toMatch(/<div class="chk-basics__onward"><button type="button" class="bx-btn bx-btn--neutral bx-btn--md /)
    expect(presses(html)).toEqual(['Explore this sign-in'])
    /* The form's way back stays, where Classic v2's sign-in card kept it: its pencil, beside the sign-in step. */
    expect(html).toMatch(/<button type="button" class="bb__act chk-basics__edit" aria-label="Edit sign-in"/)
  })

  it('while the run plays, the steps arrive as the engine reaches them, and none opens', () => {
    const settled = propsFor('kavya-office')
    const html = basics({ ...settled, s: settled.plan.at.decides, running: true, animate: true, reduced: false, jumped: false })
    expect(stepKeys(html).length).toBeLessThan(4)
    expect(stepKeys(html)[0]).toBe('sign-in')
    expect(html).not.toContain('chk-basics__detail')
    expect(html).not.toContain('class="chk-basics__see"')
    /* Busy while it plays, so nothing reads the answer before it lands; and no way onward yet. */
    expect(html).toMatch(/^<div class="chk-basics" aria-busy="true">/)
    expect(html).not.toContain('chk-basics__onward')
    expect(basics(settled)).toMatch(/^<div class="chk-basics">/)
  })

  it('has no orange button and no break-in, though the application has attempts to review', () => {
    const p = propsFor('kavya-office')
    const more = withAttempts(p)
    const html = basics({ ...p, ...more })
    expect(html).not.toContain('bx-btn--brand')
    expect(html).not.toMatch(/break-in|bfp-bi|Review attempts/i)
    /* The same props carry the attempts: Brief's How it was decided says them. Basics leaves them out. */
    const brief = render(<BriefView {...p} {...more} why={{ open: true, slot: {} as HTMLElement, onOpen: noop }} />, 'chk-brief')
    expect(brief).toContain('Break-in attempts')
  })

  it('while the run plays, the question is sharp and the reply waits blurred and dim', () => {
    const settled = propsFor('kavya-office')
    const at = Math.max(0, settled.plan.at.outcome - 1)
    const html = basics({ ...settled, s: at, running: true, animate: true, reduced: false, jumped: false })
    expect(html).toMatch(/class="chk-basics__reply" style="[^"]*filter:blur\(6px\)[^"]*"/)
    expect(html).toMatch(/class="chk-basics__reply" style="[^"]*opacity:0\.5[^"]*"/)
    expect(unescape(elements(html).find((e) => e.tag === 'h2')?.text ?? '')).toMatch(/^Can .*Kavya get into .*HRMS\?$/)
    /* Landed, it is sharp. */
    const landed = basics({ ...settled, reduced: false, jumped: false })
    expect(landed).toMatch(/class="chk-basics__reply" style="[^"]*filter:blur\(0px\)[^"]*"/)
  })

  it('a denial before any rule says the zone, never the address', () => {
    const html = basics(propsFor('kavya-denied'))
    expect(wordsOf(html, 'chk-basics__reply')).toBe('No, Corporate offices denies this address')
    expect(html).not.toContain('203.0.113.66')
  })

  it('Can’t tell: grey words, never a badge, and the outcome adds the place where it is missing', () => {
    const html = basics(propsFor('arun-tor'))
    expect(wordsOf(html, 'chk-basics__reply')).toBe(CANT_TELL)
    expect(html).toMatch(/class="chk-basics__reply"[^>]*><span class="bx-canttell">/)
    /* The outcome says what it needs, not Can't tell again, and its press adds it. */
    const out = stepEl(html, 'outcome')
    expect(stepWords(html, 'outcome')).toBe('Outcome Needs place')
    expect(out?.cls).toContain('is-depends')
    const li = html.indexOf('chk-basics__at is-outcome')
    expect(html.indexOf('class="chk-basics__need"', li)).toBeGreaterThan(li)
    expect(presses(html)).toEqual(['Add place', 'Explore this sign-in'])
  })

  it('says the decision once: the reply, never again on the outcome', () => {
    for (const id of ['kavya-office', 'kavya-denied', 'neha-home', 'arun-registered', 'emily-86']) {
      const out = stepWords(basics(propsFor(id)), 'outcome')
      expect(out, id).not.toMatch(/Allow|Deny|Can.t tell/)
    }
    expect(stepWords(basics(propsFor('kavya-denied')), 'outcome')).toBe('Outcome Stopped at sign-in')
    expect(stepWords(basics(propsFor('arun-registered')), 'outcome')).toBe('They sign in with Password')
  })
})

/* Round 1 of 5 Dec (group B): the rule said once, a step-up's true because, the zone's refusal in the deny tone. */
describe('basics view, round 1', () => {
  it('says the rule once: the rule step’s kicker, never "Decided by Rule 1" or "· Rule 1" on the outcome', () => {
    const p = propsFor('kavya-office')
    const html = basics(p)
    expect(stepWords(html, 'rule')).toMatch(/^Rule 1 of \d/)
    expect(stepWords(html, 'outcome')).not.toMatch(/Rule \d|Decided by/)
    /* The decision is said by the outcome, not again at the end of the rule's line. */
    expect(stepWords(html, 'rule')).not.toContain('Allow with 2FA')
  })

  it('a step-up Deny says the score past the step in the reply and the reason, never the device it matched', () => {
    const html = basics(propsFor('emily-86'))
    expect(wordsOf(html, 'chk-basics__reply')).toBe('No, her device risk score is past the rule’s Deny step')
    expect(html).not.toContain('Device does not meet the requirement')
    /* The number once: on the rule step's line, never in the reply. */
    expect(wordsOf(html, 'chk-basics__reply')).not.toContain('86')
    expect(stepWords(html, 'rule')).toContain('Score 86 · Deny')
  })

  it('the zone’s refusal is the rule step in the deny tone (`is-refusal`), and only there', () => {
    const refused = elements(basics(propsFor('kavya-denied'))).filter((e) => has(e, 'is-refusal'))
    expect(refused).toHaveLength(1)
    expect(refused[0].attrs).toContain('data-step="rule"')
    expect(elements(basics(propsFor('kavya-office'))).some((e) => has(e, 'is-refusal'))).toBe(false)
  })
})

/* Round 2 of 5 Dec: the chain and the truth. */
describe('basics view, round 2', () => {
  it('the reply stops at "with 2FA": the method is the outcome’s detail and What they see’s', () => {
    const html = basics(propsFor('kavya-office'))
    expect(wordsOf(html, 'chk-basics__reply')).toBe('Yes, with 2FA')
  })

  it('says no "Changed by …" on the cards, though the run carries a change', () => {
    const html = basics(propsFor('kavya-office', { changed: 'Zones' }))
    expect(html).not.toContain('Changed by')
  })

  it('a zone’s refusal is the step’s head alone: a still step with nothing to open, no rule list, no "Not reached"', () => {
    const html = basics(propsFor('kavya-denied'))
    const rule = stepEl(html, 'rule')
    expect(rule?.tag).toBe('div')
    expect(rule?.cls).toContain('is-still')
    expect(rule?.attrs).not.toMatch(/aria-expanded|aria-controls/)
    expect(stepWords(html, 'rule')).toBe('Zone Denied by Corporate offices Before any rule')
    expect(html).not.toContain('rl-c2__rules')
    expect(html).not.toContain('Not reached')
    /* The zone's mark, never the last row's Asterisk. */
    const at = html.indexOf('data-step="rule"')
    const step = html.slice(at, html.indexOf('</div>', html.indexOf('chk-basics__words', at)))
    expect(step).toContain('lucide-globe')
    expect(step).not.toContain('lucide-asterisk')
  })

  it('the sign-in card says the network in words: never "Network zone", never the address', () => {
    const p = propsFor('kavya-denied')
    const rows = factRows(rowFacts(p.form, p.rows, { zones: t.zones }))
    const net = rows.find((r) => r.field === 'address')
    expect(net?.attr).toBe('Network')
    expect(net?.value).not.toMatch(/\d+\.\d+\.\d+\.\d+/)
    expect(rows.some((r) => r.attr === 'Network zone')).toBe(false)
    /* A preset stays its own words. */
    const office = factRows(rowFacts(propsFor('kavya-office').form, propsFor('kavya-office').rows, { zones: t.zones }))
    expect(office.find((r) => r.field === 'address')).toMatchObject({ attr: 'Network', value: 'Office network' })
  })

  it('What they see draws the decided page: a step-up Deny is the deny page, never a signed-in one', () => {
    const { screens } = propsFor('emily-86')
    expect(screens[0].decision).toBe('deny')
    expect(screens[0].steps.map((x) => x.kind)).toEqual(['deny'])
  })

  it('a middle score that asks for MFA draws a second factor', () => {
    const { screens } = propsFor('rahul-48')
    expect(screens[0].decision).toBe('2fa')
    expect(screens[0].steps.map((x) => x.kind)).toEqual(['password', 'second'])
  })
})
