import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))
/* How it was decided is drawn into the page's panel (`why.slot`) through a portal; drawn in place here, so static
   markup can read it. */
vi.mock('react-dom', async (o) => ({ ...(await o<typeof import('react-dom')>()), createPortal: (node: ReactNode) => node }))

import { CANT_TELL, DECISION_WORDS } from '../../../decision-words'
import { BrandProvider } from '../../../store'
import { resolveSignIn } from '../../tenant-resolver'
import { rowsRead } from '../../testing/rows-read'
import { screensOf } from '../../testing/screens-of'
import { TestingSessionProvider } from '../../testing/session'
import { factsOf, formOf } from '../../testing/sign-in-form'
import { CHECK_CASES, caseFactsOf } from '../check-cases'
import { designEnv, designTenant } from '../check-fixture'
import { engineRun } from '../engine-run'
import { PREVIEW_NOTE } from '../layouts/focus2-faq'
import BriefView from './BriefView'
import css from './brief-view.css?raw'
import type { PhaseViewProps } from './types'

/* -----------------------------------------------------------------------------
   Brief (spec 5 Dec, 4.1) on the Design tenant, static markup only: the headline, at most two change rows that each
   answer otherwise, How it was decided in the dock and, open, the brief's HowPanel with the run's true words; Can't
   tell's grey reply and its Add place row. The previews, the blur and the panel's opening are checked in the browser.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const noop = () => {}
const closed = { open: false, slot: null, onOpen: noop }
const opened = { open: true, slot: {} as HTMLElement, onOpen: noop }

/** The view after a run of a case (check-cases.ts), settled at its last step. */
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
    onRunWith: noop,
    why: closed,
    extras: { phase: 2, panelOpen: false, onClosePanel: noop, onExplore: noop, onCheckPerson: noop, reviewedAt: () => null },
    ...more,
  }
}

/** The view's own markup, from its root on (the providers' wrappers left out). */
function render(p: PhaseViewProps): string {
  const html = renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>
        <BriefView {...p} />
      </TestingSessionProvider>
    </BrandProvider>,
  )
  const root = html.indexOf('<div class="chk-brief">')
  expect(root).toBeGreaterThanOrEqual(0)
  return html.slice(root)
}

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
const said = (e: El | undefined) => (e ? unescape(e.text).replace(/\s+/g, ' ').trim() : null)
/** The change rows on the canvas (not the panel's own list). */
const changeRows = (html: string) => elements(html).filter((e) => e.tag === 'li' && has(e, 'chk-brief__change'))
/** The dock's How it was decided. */
const howPress = (html: string) => elements(html).find((e) => e.tag === 'button' && has(e, 'bb__densitybtn') && e.text.includes('How it was decided'))

describe('brief view', () => {
  it('draws the hero: the brief’s question, and its reply in the brief’s own sentence', () => {
    const html = render(propsFor('neha-home'))
    const heads = elements(html).filter((e) => e.tag === 'h2')
    expect(heads).toHaveLength(1)
    expect(said(heads[0])).toMatch(/^Can .*Neha get into .*HRMS\?$/)
    expect(html).toMatch(/class="chk-brief__reply"[^>]*><p class="rl-brief__sentence is-landed is-negative rl-bt-quiet"/)
    expect(said(elements(html).find((e) => has(e, 'chk-brief__reply')))).toMatch(/^No, /)
    /* One voice, the brief's (TextAnnounce): the reply is not a live region of its own, since it holds a new run's
       answer, blurred, before that answer lands. */
    expect(html).toMatch(/<div class="chk-brief__replies">/)
    expect(html.match(/class="rl-bt-sr" aria-live="polite"/g)).toHaveLength(1)
  })

  it('shows at most two change rows, each a preview that answers otherwise, under its block head', () => {
    const html = render(propsFor('neha-home'))
    const rows = changeRows(html)
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThanOrEqual(2)
    /* A kit Chip to press, and the answer it would give: never the run's own Deny. */
    for (const r of rows) expect(said(r)).not.toContain(DECISION_WORDS.deny)
    expect(html).not.toContain('bx-btn--brand')
    expect(html).toMatch(/<li class="chk-brief__change"[^>]*><span class="bx-chip\s/)
    /* The block's own head (What they see's thumbnail carries its own h3, inside the button that opens it). */
    expect(elements(html).filter((e) => e.tag === 'h3' && has(e, 'chk-brief__label')).map(said)).toEqual(['What would change it'])
    /* The section is named by its head. */
    expect(html).toMatch(/<section class="chk-brief__block" aria-labelledby="([^"]+)"><h3 id="\1" class="chk-brief__label">What would change it<\/h3><ul class="chk-brief__changes">/)
    /* Nothing runs on the canvas until a preview is pressed: no Run with, no Back, no Preview badge yet. */
    expect(html).not.toMatch(/Run with|>Back<|>Preview</)
  })

  it('docks How it was decided after the lenses, shut until pressed', () => {
    const html = render(propsFor('neha-home', { lenses: <span className="chk-lens-probe">Lenses</span> }))
    expect(html).toMatch(/<div class="bb__dock"><div class="bb__float bb__dockbar" role="toolbar" aria-label="View"><span class="chk-lens-probe">Lenses<\/span><span class="bb__float__sep" aria-hidden="true"><\/span><button/)
    const how = howPress(html)
    expect(how?.attrs).toContain('aria-expanded="false"')
    expect(html).not.toContain('class="bfp')
  })

  it('open, How it was decided is the brief’s HowPanel, saying How it got there: the evidence alone, with no preview note', () => {
    /* Kavya at the office has changes the canvas does not show, yet the panel takes no what-ifs (spec 14.2.9): the
       canvas's rows are the view's one What would change it, so the panel has no previews and no preview note. */
    const html = render(propsFor('kavya-office', { why: opened }))
    expect(howPress(html)?.attrs).toContain('aria-expanded="true"')
    expect(html).toContain('class="bfp')
    expect(html).toContain('How it got there')
    expect(html).not.toContain('How the engine got there')
    expect(html).not.toContain('bfp-ifs__row')
    expect(html).not.toContain(PREVIEW_NOTE)
  })

  it('open, each change is said once: the canvas has the rows, the panel none, and What would change it once', () => {
    for (const id of ['neha-home', 'kavya-office', 'arun-tor', 'rahul-48', 'emily-86']) {
      const html = render(propsFor(id, { why: opened }))
      const at = html.indexOf('class="bfp')
      expect(at).toBeGreaterThan(0)
      const onCanvas = elements(html.slice(0, at)).filter((e) => has(e, 'bx-chip__main')).map(said)
      const inPanel = elements(html.slice(at)).filter((e) => has(e, 'bfp-ifs__change')).map(said)
      expect(onCanvas.length).toBeGreaterThan(0)
      expect(inPanel).toEqual([])
      expect(html.match(/What would change it/g)).toHaveLength(1)
    }
    /* Neha's two changes are both on the canvas, and What would change it is said once. */
    expect(render(propsFor('neha-home', { why: opened })).match(/What would change it/g)).toHaveLength(1)
    /* A score is said once on the page, on its row. */
    expect(render(propsFor('rahul-48', { why: opened })).match(/Score 12/g)).toHaveLength(1)
  })

  it('Can’t tell: the reply is the grey Can’t tell, and the first row adds the place', () => {
    const html = render(propsFor('arun-tor'))
    expect(html).toMatch(/class="chk-brief__reply"[^>]*><span class="bx-canttell">/)
    expect(said(elements(html).find((e) => has(e, 'chk-brief__reply')))).toBe(CANT_TELL)
    const rows = changeRows(html)
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThanOrEqual(2)
    expect(said(rows[0])).toBe('Add place')
    expect(html).toMatch(/<li class="chk-brief__change"[^>]*><button[^>]*class="bx-btn bx-btn--[a-z]+ bx-btn--sm[^"]*"[^>]*>.*?Add place<\/button>/)
    /* Two screens it could end on, one What they see: Focus's thumbnail carries both, and says its label once. */
    expect(propsFor('arun-tor').screens.length).toBeGreaterThan(1)
    expect(html.match(/class="rl-f2see"/g)).toHaveLength(1)
    expect(html.match(/class="rl-f2see__label"/g)).toHaveLength(1)
  })

  it('a denial before any rule says the zone, never the address', () => {
    const html = render(propsFor('kavya-denied'))
    expect(said(elements(html).find((e) => has(e, 'chk-brief__reply')))).toBe('No, Corporate offices denies this address')
    expect(html).not.toContain('203.0.113.66')
  })
})

/* Round 1 of 5 Dec (group B): the headline centred on the stage, the rows and What they see in one centred column, and a
   step-up's true because. */
describe('brief view, round 1', () => {
  const sheet = css.replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '')

  it('holds What would change it, the also-applies line and What they see in one column under the headline', () => {
    const html = render(propsFor('neha-home'))
    const col = html.indexOf('<div class="chk-brief__col">')
    expect(col).toBeGreaterThan(html.indexOf('class="chk-brief__top"'))
    const inCol = html.slice(col)
    const block = inCol.indexOf('<section class="chk-brief__block"')
    expect(block).toBeGreaterThan(0)
    expect(inCol.indexOf('class="chk-brief__see"')).toBeGreaterThan(block)
    expect(html.match(/class="chk-brief__col"/g)).toHaveLength(1)
  })

  it('centres the headline as Basics does, and the column across the page with each piece centred on it', () => {
    expect(sheet).toMatch(/\.rl-brief\.chk-brief__hero \{\s*align-items: center;[^}]*text-align: center;/)
    expect(sheet).toMatch(/\.chk-brief__reply \{[^}]*justify-content: center;/)
    expect(sheet).toMatch(/\.chk-brief__reply \.rl-brief__sentence \{[^}]*text-align: center;/)
    /* Round 2 of 5 Dec: never a narrow column on the left — it fills the page's measure, its pieces centred. */
    expect(sheet).toMatch(/\.chk-brief__col \{[^}]*align-items: center;[^}]*width: 100%;/)
    expect(sheet).not.toMatch(/\.chk-brief__col \{[^}]*width: fit-content;/)
    expect(sheet).toMatch(/\.chk-brief__block \{[^}]*align-items: center;/)
    expect(sheet).toMatch(/\.chk-brief__see \{[^}]*justify-content: center;/)
    expect(sheet).not.toMatch(/text-align: left/)
  })

  it('a step-up Deny says the score past the step, never the profile check its device passed', () => {
    const html = render(propsFor('emily-86'))
    expect(said(elements(html).find((e) => has(e, 'chk-brief__reply')))).toBe('No, her device risk score is past the rule’s Deny step')
  })
})
