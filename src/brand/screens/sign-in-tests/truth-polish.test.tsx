import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

/* The Design line turns CHECK_TRUTH on (rollout `checkTruth: ['design']`), and with it the blacklist seed kavya-denied needs. */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
/* These scenes are the September showcase's (Compliant devices, the office readers, its saved sign-ins): pinned to the
   seed before the data sweep (rollout `seedSweep`), which seed-sweep.test.ts covers on its own. */
vi.mock('../../rollout', async (o) => {
  const actual = await o<typeof import('../../rollout')>()
  return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
})
/* Brief's How it was decided is drawn into the page's panel through a portal; drawn in place here, so static markup can read it. */
vi.mock('react-dom', async (o) => ({ ...(await o<typeof import('react-dom')>()), createPortal: (node: ReactNode) => node }))
/* Directions's stage as Aruna leaves the shared key: dark, its toggle a press that says so (the real toggle draws nothing
   while the top bar holds the stage, so it could not be told apart from a lens that drops it). */
vi.mock('./layouts/directions-theme', async () => {
  const { createElement } = await import('react')
  return {
    useStageTheme: () => ['dark', () => {}],
    StageThemeToggle: () => createElement('button', { type: 'button', className: 'bb__act', 'aria-label': 'Dark stage' }),
  }
})

import { CHECK_TRUTH } from '../../check-truth'
import { cond } from '../../data'
import { CANT_TELL, DECISION_WORDS } from '../../decision-words'
import type { FingerprintProfile } from '../../fingerprint'
import { showcaseTenant } from '../../fixtures'
import { Chip } from '../../kit'
import { showcaseProfiles } from '../../showcase-seed'
import { BrandProvider } from '../../store'
import type { SignInDevice } from '../sign-in-facts'
import { evalCondition } from '../simulate'
import { envOf, resolveSignIn } from '../tenant-resolver'
import type { Band } from '../testing/boundaries'
import { devicePreset, type DevicePresetId } from '../testing/device-presets'
import { rowsRead } from '../testing/rows-read'
import { screensOf } from '../testing/screens-of'
import { TestingSessionProvider } from '../testing/session'
import { BandStrip } from '../testing/SignInFields'
import { factsOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseForm } from './check-cases'
import { designEnv, designTenant } from './check-fixture'
import { CheckVersionOverride } from './check-version'
import { DENY_REASON_WORD, denyReasonOf, denyRef } from './deny-reason'
import { engineRun, type EngineRun } from './engine-run'
import DirectionsLayout from './layouts/DirectionsLayout'
import Focus2Layout from './layouts/Focus2Layout'
import { wordsOfPlan, type Variation } from './layouts/assistant/what-if'
import { Classic2Card } from './layouts/classic2-chain'
import type { CardKey } from './layouts/classic2-model'
import { useChainRun } from './layouts/classic2-run'
import type { RunLayoutProps } from './layouts/types'
import BasicsView from './views/BasicsView'
import BriefView from './views/BriefView'
import { CaseShelf } from './views/CaseShelf'
import { WhatIfChips } from './views/WhatIfStrip'
import type { PhaseViewProps } from './views/types'
import focusSrc from './layouts/Focus2Layout.tsx?raw'
import barSrc from './layouts/focus2-canvasbar.tsx?raw'
import basicsCss from './views/basics.css?raw'
import briefSrc from './views/BriefView.tsx?raw'
import caseShelfSrc from './views/CaseShelf.tsx?raw'
import whatIfSrc from './views/WhatIfStrip.tsx?raw'

/* -----------------------------------------------------------------------------
   TRUTH AND POLISH (spec 14.2, INT-2b), on the Design line, static markup over the Design tenant's own cases
   (check-cases.ts, check-fixture.ts). truth-polish-off.test.tsx holds the same places with CHECK_TRUTH off.

     1  a zone's deny list refuses: the reason is the zone's, "Network or place is not allowed · Ref: zone"
     2  Focus's camera finds the outcome at the chain's end, not v3's refusal card ahead of it
     3  that refusal on Classic v2's cards: the zone's mark, a still row with no body, never the fallback's
     4  Basics' Can't tell title in CantTell's grey
     5  a Can't tell preview says Can't tell
     6  a v2 device health says its failing fact once, and a null report "was not reported"
     7  the form's band strips say a decision once across neighbouring bands, the ticks kept
     8  Chip's `pressed`: aria-pressed only when given
     9  Brief's panel is the evidence alone
    10  Directions as a lens: light, and no stage toggle
   -------------------------------------------------------------------------- */

const T = designTenant()
const ENV = designEnv(T)
const LIB = { zones: T.zones, fingerprints: T.fingerprints }
const DENIED_ADDRESS = '203.0.113.66'
const noop = () => {}

/** A case run as the page runs it, settled at its last step: the layout's props. */
function layoutProps(id: string, more: Partial<RunLayoutProps> = {}): RunLayoutProps {
  const c = CHECK_CASES.find((x) => x.id === id)
  const form = c ? caseForm(c, T.savedSignIns, T.zones) : null
  if (!form) throw new Error(`no form for ${id}`)
  const { facts } = factsOf(form, T.zones)
  const res = resolveSignIn(T.policies, facts, ENV)
  const rows = rowsRead(T.policies, null, form.appId, LIB)
  const plan = engineRun({ res, policies: T.policies, form, facts, env: ENV, ctx: { people: T.directory.people, apps: T.apps, zones: T.zones, rows }, intro: 'collapse' })
  const person = T.directory.people.find((u) => u.id === form.personId) ?? null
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
    policies: T.policies,
    start: null,
    answer: null,
    screens: screensOf(res, { policies: T.policies, methods: T.methods, defaultMethodId: undefined, person }),
    columns: [],
    changed: null,
    expected: null,
    weaker: null,
    onPressPerson: noop,
    onAdd: noop,
    onOpenPolicy: noop,
    onOpenRule: noop,
    onAsGroup: noop,
    ...more,
  }
}

const phaseProps = (id: string, phase: 1 | 2, more: Partial<PhaseViewProps> = {}): PhaseViewProps => ({
  ...layoutProps(id),
  onRunWith: noop,
  extras: { phase, panelOpen: false, onClosePanel: noop, onExplore: noop, onCheckPerson: noop, reviewedAt: () => null },
  ...more,
})

const wrap = (node: ReactNode): string =>
  renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>{node}</TestingSessionProvider>
    </BrandProvider>,
  )

/** One of Classic v2's cards on its own, open, with the chain's own reading of the run (classic2-run.ts `useChainRun`). */
function OneCard({ p, card, onePolicy = false, canvas = false }: { p: RunLayoutProps; card: CardKey; onePolicy?: boolean; canvas?: boolean }) {
  const data = useChainRun(p, { onePolicy })
  return <Classic2Card card={card} run={p} data={data} open onFold={noop} snap animate={false} canvas={canvas} />
}

interface El {
  tag: string
  cls: string
  attrs: string
  text: string
  /** Where its tag opens in the markup, and where its own markup ends. */
  at: number
  end: number
}

/** Every element of the markup, with its classes, its attributes, all the text inside it and where it stands. */
function elements(html: string): El[] {
  const all: El[] = []
  const open: El[] = []
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g)) {
    const [, close, tag, attrs, self, text] = m
    if (text !== undefined) {
      for (const el of open) el.text += text
    } else if (close) {
      const el = open.pop()
      if (el) el.end = (m.index ?? 0) + m[0].length
    } else {
      const el: El = { tag, cls: /class="([^"]*)"/.exec(attrs)?.[1] ?? '', attrs, text: '', at: m.index ?? 0, end: -1 }
      all.push(el)
      if (!self) open.push(el)
      else el.end = (m.index ?? 0) + m[0].length
    }
  }
  return all
}
const has = (e: El, cls: string) => e.cls.split(/\s+/).includes(cls)
const unescape = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
const said = (e: El | undefined) => (e ? unescape(e.text).replace(/\s+/g, ' ').trim() : '')
/** An element's own markup. */
const markupOf = (html: string, e: El) => html.slice(e.at, e.end)
/** The card a `data-card` names, from its tag to its close. */
function cardOf(html: string, key: CardKey): string {
  const e = elements(html).find((x) => x.attrs.includes(`data-card="${key}"`))
  return e ? markupOf(html, e) : ''
}
/** A step of Basics' path (views/BasicsView.tsx), by its `data-step`, from its tag to its close. */
function stepOf(html: string, key: CardKey): string {
  const e = elements(html).find((x) => x.cls.split(/\s+/).includes('chk-basics__step') && x.attrs.includes(`data-step="${key}"`))
  return e ? markupOf(html, e) : ''
}
/** The card's head: what is drawn before its body. */
const headOf = (card: string) => card.slice(0, card.includes('class="bb__tbody"') ? card.indexOf('class="bb__tbody"') : undefined)

const DENIED = layoutProps('kavya-denied')

describe('truth and polish: the flag and the refusal', () => {
  it('is on for the Design line, and kavya-denied is refused by the zone before any rule', () => {
    expect(CHECK_TRUTH).toBe(true)
    expect(DENIED.plan.blacklist?.zoneName).toBe('Corporate offices')
    expect(DENIED.plan.outcome).toMatchObject({ status: 'decided', decision: 'deny' })
  })
})

/* --- 1. The reason is the zone's ------------------------------------------------------------------------------------ */

describe('1: a refusal by a zone says the zone is the reason', { timeout: 60_000 }, () => {
  it('denyReasonOf reads the run\'s blacklist: zone, not default-deny', () => {
    expect(denyReasonOf(DENIED.plan)).toBe('zone')
    expect(`${DENY_REASON_WORD.zone} · ${denyRef('zone')}`).toBe('Network or place is not allowed · Ref: zone')
  })

  it('a run that lands on the last row without a blacklist is still default-deny, and an allow has no reason', () => {
    const fallback: EngineRun = { ...DENIED.plan, blacklist: undefined }
    expect(denyReasonOf(fallback)).toBe('default-deny')
    expect(denyReasonOf(layoutProps('kavya-office').plan)).toBeNull()
  })

  it('the outcome under the refusal card says it, on Check access v3 and on Basics', () => {
    const v3 = wrap(<OneCard p={DENIED} card="outcome" canvas />)
    expect(v3).toContain('rl-c2__out is-deny')
    expect(said(elements(v3).find((e) => has(e, 'rl-c2__reason')))).toBe('Network or place is not allowed · Ref: zone')
    /* Basics (judge round 3, 5 Dec: "Ref: zone" is jargon): the zone step says the refusal, the outcome what happens
       to the person, and no reason code shows. */
    const basics = wrap(<BasicsView {...phaseProps('kavya-denied', 1)} />)
    expect(basics).not.toContain('Ref: zone')
    expect(basics).not.toContain('rl-c2__reason')
    expect(stepOf(basics, 'outcome')).toContain('Stopped at sign-in')
    expect(basics).not.toContain('No rule let this person in')
    expect(basics).not.toContain(DENIED_ADDRESS)
  })
})

/* --- 2. Focus's camera: the outcome at the chain's end ------------------------------------------------------------- */

describe('2: Focus\'s camera follows the outcome at the chain\'s end', { timeout: 60_000 }, () => {
  it('on v3 the refusal card is an outcome piece ahead of the end, so the plain selector would find it first', () => {
    const html = renderToStaticMarkup(
      <CheckVersionOverride.Provider value="v3">
        <BrandProvider>
          <TestingSessionProvider>
            <Focus2Layout {...DENIED} running s={DENIED.plan.steps.length - 1} jumped={false} />
          </TestingSessionProvider>
        </BrandProvider>
      </CheckVersionOverride.Provider>,
    )
    const firstOutcome = html.indexOf('data-card="outcome"')
    const refusal = html.indexOf('class="bbr__refusal"')
    const end = html.indexOf('class="bbr__out"')
    expect(refusal).toBeGreaterThan(0)
    expect(end).toBeGreaterThan(refusal)
    /* `.rl-f2v [data-card="outcome"]` would take the refusal; `.rl-f2v .bbr__out [data-card="outcome"]` takes the end. */
    expect(firstOutcome).toBeGreaterThan(refusal)
    expect(firstOutcome).toBeLessThan(end)
    expect(html.indexOf('data-card="outcome"', end)).toBeGreaterThan(end)
  })

  it('every camera query for the outcome goes through the end, the plain selector the fallback', () => {
    expect(focusSrc).toContain(`const OUTCOME_END = '.rl-f2v .bbr__out [data-card="outcome"]'`)
    expect(focusSrc).toContain(`const OUTCOME_ANY = '.rl-f2v [data-card="outcome"]'`)
    expect(focusSrc).toContain('(CHECK_TRUTH ? root.querySelector(OUTCOME_END) : null) ?? root.querySelector(OUTCOME_ANY)')
    /* The selector is said in the two constants only, and a card by its key in one place. */
    expect(focusSrc.match(/data-card="outcome"/g)).toHaveLength(2)
    expect(focusSrc.match(/querySelector[^\n]*data-card=/g)).toEqual(['querySelector(`.rl-f2v [data-card='])
    expect(focusSrc).toContain("k === 'outcome' ? outcomeCardIn(root) :")
    /* The landed camera (v3 and Classic v2), the press follow, and the keyed queries (`bring`, the Classic v2 press). */
    expect(focusSrc.match(/stage\.follow\(outcomeCardIn\(worldEl\), \{ lazy: true, jump: instant \}\)/g)).toHaveLength(2)
    expect(focusSrc).toContain(': outcomeCardIn(rootRef.current)')
    expect(focusSrc.match(/chainCardIn\(rootRef\.current, k\)/g)).toHaveLength(2)
  })

  it('keeps the strings other packages pin', () => {
    for (const s of [
      'details={DETAILS_IN_BAR && landed',
      'const whyDone = landed && !running && !presenting',
      'const focusWhy = useFocusWhy(props, whyDone, rootRef)',
      'why={focusWhy.link}',
      '\nconst FOCUS_VOICE = false\n',
      'quiet: settled || !FOCUS_VOICE',
      'voice={FOCUS_VOICE ? {',
      'const sayingAnswer = FOCUS_VOICE && ',
      '\nconst ROUTE_MAP = false\n',
      'const HORIZONTAL_VIEW = false\n',
      'pair={HORIZONTAL_VIEW && !runFlags.canvas}',
      "HORIZONTAL_VIEW ? readFocusView() : 'vertical'",
      "orientation={across ? 'horizontal' : 'vertical'}",
      '{runFlags.canvas ? (',
      '<BoardRunChain',
    ])
      expect(focusSrc.replace(/\r\n/g, '\n'), s).toContain(s)
    /* The bar Focus draws (focus2-canvasbar.tsx) keeps its own two. */
    for (const s of ['data-fn="details"', 'f2cb__btn f2cb__break']) expect(barSrc, s).toContain(s)
    expect(focusSrc.match(/<Classic2Chain/g)).toHaveLength(1)
    expect(focusSrc.match(/key="chain"/g)).toHaveLength(1)
  })
})

/* --- 3. The refusal on Classic v2's cards --------------------------------------------------------------------------- */

describe('3: the refusal on Classic v2\'s cards', { timeout: 60_000 }, () => {
  it('Basics\' rule step takes the zone\'s mark, never the last row\'s Asterisk', () => {
    const html = wrap(<BasicsView {...phaseProps('kavya-denied', 1)} />)
    const step = stepOf(html, 'rule')
    expect(step).toContain('Denied by Corporate offices')
    expect(step).toContain('lucide-globe')
    expect(step).not.toContain('lucide-asterisk')
    /* Basics draws no rule card at all for the refusal, and nothing in it opens the default. */
    expect(cardOf(html, 'rule')).toBe('')
    expect(html).not.toContain('Open the default in its policy')
  })

  it('the refusal card\'s fold says what it opens, the rules, in the policy card\'s words, never the default', () => {
    const head = headOf(cardOf(wrap(<OneCard p={DENIED} card="rule" />), 'rule'))
    expect(head).toContain('aria-label="Hide the rules"')
    expect(head).toContain('title="Fold this card"')
    for (const s of ['the default does', 'Fold this rule', 'Show what it does']) expect(head, s).not.toContain(s)
    /* Basics says the rule once (round 2 of 5 Dec; its path after the judge): the refusal is the rule step's head alone,
       a still step with nothing to open, so there is no rule list and no fold, and it never says the default's words. */
    const basicsHtml = wrap(<BasicsView {...phaseProps('kavya-denied', 1)} />)
    const basics = stepOf(basicsHtml, 'rule')
    expect(basics).toContain('Denied by Corporate offices')
    expect(basics).toMatch(/^<div class="chk-basics__step is-refusal is-still"/)
    expect(basics).not.toMatch(/aria-label="(Hide|Show) |aria-expanded/)
    expect(basicsHtml).not.toContain('rl-c2__rules')
    expect(basicsHtml).not.toContain('the default does')
    /* A run that lands on the last row with no zone keeps the default's words. */
    const fallback = headOf(cardOf(wrap(<OneCard p={{ ...DENIED, plan: { ...DENIED.plan, blacklist: undefined } }} card="rule" />), 'rule'))
    expect(fallback).toContain('aria-label="Hide what the default does"')
    expect(fallback).toContain('title="Fold this rule"')
  })

  for (const [name, onePolicy, card] of [
    ['the rule card', false, 'rule'],
    ['Focus\'s merged policy card', true, 'policy'],
  ] as const) {
    it(`${name}: the refusal row is still, with the zone's mark, no body and never the fallback`, () => {
      const html = wrap(<OneCard p={DENIED} card={card} onePolicy={onePolicy} />)
      const els = elements(html)
      const still = els.filter((e) => has(e, 'rl-c2__rulehead') && has(e, 'is-still'))
      expect(still).toHaveLength(1)
      const head = still[0]
      expect(head.tag).toBe('div')
      expect(head.attrs).not.toMatch(/aria-expanded|aria-controls|tabindex/)
      expect(said(els.find((e) => e.at > head.at && has(e, 'rl-c2__rulename')))).toBe('Denied by Corporate offices')
      expect(said(els.find((e) => e.at > head.at && has(e, 'rl-c2__rulestate')))).toBe('Before any rule')
      const row = markupOf(html, head)
      expect(row).toContain('lucide-globe')
      expect(row).not.toContain('lucide-asterisk')
      /* The fold's track is held, unseen, so the row's end lines up. */
      expect(row).toMatch(/<svg[^>]*visibility="hidden"[^>]*lucide-chevron-down|<svg[^>]*lucide-chevron-down[^>]*visibility="hidden"/)
      /* Its li neither opens nor holds a body; no row says the fallback. */
      const li = els.filter((e) => e.tag === 'li' && e.at < head.at && e.end > head.end).at(-1)
      expect(li).toBeDefined()
      expect(li?.cls).not.toContain('is-open')
      expect(markupOf(html, li!)).not.toContain('rl-c2__rulebody')
      expect(html).not.toContain('Nothing else matched')
      /* The other rows still open as buttons. */
      expect(els.filter((e) => e.tag === 'button' && has(e, 'rl-c2__rulehead')).length).toBeGreaterThan(0)
      expect(html).not.toContain('Details of the last row')
      expect(html).not.toContain('Open the default in its policy')
    })
  }

  it('the merged card\'s refusal row keeps its Deny', () => {
    const html = wrap(<OneCard p={DENIED} card="policy" onePolicy />)
    const head = elements(html).find((e) => has(e, 'is-still'))!
    expect(markupOf(html, head)).toContain('bx-decision-badge')
    expect(said(head)).toContain('Deny')
  })

  it('with the page\'s panel, the refusal row\'s Details open the zone that refused, not the last row', () => {
    const p: RunLayoutProps = { ...DENIED, onInspect: noop }
    const html = wrap(<OneCard p={p} card="rule" />)
    expect(html).toContain('aria-label="Details of Corporate offices"')
    expect(html).not.toContain('Details of the last row')
  })

  it('the keys walk the row heads that are buttons', async () => {
    const src = (await import('./layouts/classic2-chain.tsx?raw')).default
    expect(src).toContain("querySelectorAll<HTMLButtonElement>(':scope > li button.rl-c2__rulehead')")
  })

  it('Basics offers no press on the refusal: the still step is no button, and only buttons take the pointer', () => {
    const html = wrap(<BasicsView {...phaseProps('kavya-denied', 1)} />)
    expect(stepOf(html, 'rule')).toMatch(/^<div /)
    /* The outcome opens nothing either (judge round 3): it says what happens; the panel says why. */
    expect(stepOf(html, 'outcome')).toMatch(/^<div /)
    expect(basicsCss).toMatch(/button\.chk-basics__step \{\s*cursor: pointer;/)
    expect(basicsCss).not.toMatch(/(^|\n)\.chk-basics__step \{[^}]*cursor/)
  })

  /* Round 1 of 5 Dec (group B): grey, the refusal read as a rule passed over. */
  it('Basics\' refusal step is in the deny tone v3\'s refusal card has: its class, and the sheet\'s tokens on the edge, tile and head', () => {
    expect(stepOf(wrap(<BasicsView {...phaseProps('kavya-denied', 1)} />), 'rule')).toMatch(/^<div class="chk-basics__step is-refusal\b/)
    expect(stepOf(wrap(<BasicsView {...phaseProps('kavya-office', 1)} />), 'rule')).not.toContain('is-refusal')
    const sheet = basicsCss.replace(/\r\n/g, '\n')
    expect(sheet).toMatch(/\.chk-basics__step\.is-refusal \{\s*border-color: var\(--fb-negative-border\);\s*\}/)
    expect(sheet).toMatch(/\.chk-basics__step\.is-refusal \.chk-basics__tile \{\s*background: var\(--fb-negative-bg\);\s*color: var\(--fb-negative-fg\);\s*\}/)
    expect(sheet).toMatch(/\.chk-basics__step\.is-refusal \.chk-basics__head \{\s*color: var\(--fb-negative-fg\);\s*\}/)
  })

  it('Basics wraps a Deny\'s message whole, never cut on one line, and leaves the message to What they see', () => {
    expect(basicsCss).toMatch(/\.chk-basics \.rl-c2__said \{\s*white-space: normal;\s*\}/)
    /* The outcome card's body (and its message) is not drawn in Basics since judge round 3: What they see shows it. */
    expect(cardOf(wrap(<BasicsView {...phaseProps('kavya-denied', 1)} />), 'outcome')).toBe('')
  })

  it('Basics draws no zoomed column, says the rule once, and What they see is two and a half times Focus\'s thumbnail (judge, round 2 of 5 Dec)', async () => {
    const src = (await import('./views/BasicsView.tsx?raw')).default.replace(/\r\n/g, '\n')
    expect(src).not.toContain('<Classic2Chain')
    expect(src).not.toContain('--chk-basics-z')
    expect(src).toContain('const head = payoffHead(view)')
    expect(src).toContain('snap animate={false} ruleOnce />')
    const sheet = basicsCss.replace(/\r\n/g, '\n')
    expect(sheet).toMatch(/--chk-basics-see-at: 0\.75;/)
    expect(sheet).toMatch(/--chk-basics-see-w: calc\(144px \* var\(--chk-basics-see-at\) \/ 0\.3\);/)
    // The frame ends where the page does (no empty band where the hidden step chips were).
    expect(sheet).toMatch(/--chk-basics-see-h: calc\(72px \* var\(--chk-basics-see-at\) \/ 0\.3\);/)
    expect(sheet).toMatch(/\.chk-basics__see \.rl-f2see__frame \{\s*width: var\(--chk-basics-see-w\);\s*height: var\(--chk-basics-see-h\);\s*\}/)
    expect(sheet).toMatch(/\.chk-basics__see \.rl-f2see__scale \{\s*transform: scale\(var\(--chk-basics-see-at\)\);\s*\}/)
  })

  it('keeps the outcome\'s decision ground when it is the open step (a blue ring, never a blue ground), and points the panel at its step (review, 5 Dec)', () => {
    const sheet = basicsCss.replace(/\r\n/g, '\n')
    /* The outcome is never the open step since judge round 3: its column is the card, on its decision's ground. */
    expect(sheet).toMatch(/\.chk-basics__at\.is-out \{[^}]*border: 1px solid var\(--chk-basics-tone-border\);[^}]*background: var\(--chk-basics-tone-bg\);/)
    expect(sheet).toMatch(/\.chk-basics__detail:not\(\.is-outcome\)::before \{/)
    expect(sheet).toMatch(/\.chk-basics__detail\.is-rule \{\s*--chk-basics-k: 2;\s*\}/)
    expect(sheet).not.toMatch(/--brand/)
  })
})

/* --- 4. Basics' Can't tell title ----------------------------------------------------------------------------------- */

describe('4: Basics\' Can\'t tell title is grey', { timeout: 60_000 }, () => {
  it('points the outcome step\'s tone at CantTell\'s grey under .chk-basics, through a token', () => {
    expect(basicsCss).toMatch(/\.chk-basics__at\.is-depends \{\s*--chk-basics-tone-fg: var\(--text-secondary\);\s*\}/)
  })

  it('the outcome step Basics draws for a Can\'t tell takes the tone and says what it needs; the reply says Can\'t tell', () => {
    const html = wrap(<BasicsView {...phaseProps('arun-tor', 1)} />)
    expect(html.startsWith('<div class="chk-basics">')).toBe(true)
    const out = stepOf(html, 'outcome')
    expect(out).toMatch(/^<div class="chk-basics__step is-out is-depends\b/)
    expect(out).toContain('Needs place')
    expect(html).toMatch(/class="chk-basics__reply"[^>]*><span class="bx-canttell">/)
  })
})

/* --- 5. A Can't tell preview ---------------------------------------------------------------------------------------- */

describe('5: a Can\'t tell preview says Can\'t tell', () => {
  it('wordsOfPlan', () => {
    const plan = layoutProps('arun-tor').plan
    expect(plan.outcome.status).toBe('depends')
    expect(wordsOfPlan(plan)).toBe(CANT_TELL)
    expect(wordsOfPlan(plan)).not.toBe('Depends')
    /* A decided run keeps its decision's words. */
    expect(wordsOfPlan(DENIED.plan)).toBe('Deny')
  })
})

/* --- 6. A v2 device health's failing fact --------------------------------------------------------------------------- */

describe('6: a v2 device health says its failing fact once', () => {
  const compliant = showcaseProfiles.find((p) => p.id === 'fp-compliant')!
  const V2A: FingerprintProfile = {
    ...compliant,
    os: 'android',
    enabled: ['android:min_os_version', 'android:block_root', 'android:block_emulator', 'android:require_screen_lock'],
    config: { 'android:min_os_version': { op: 'gte', value: '13' } },
  }
  const t = showcaseTenant()
  const env = envOf({ ...t, fingerprints: t.fingerprints.map((p) => (p.id === V2A.id ? V2A : p)) })
  const device = (id: DevicePresetId, over: Partial<SignInDevice> = {}): SignInDevice => ({ ...devicePreset(id).facts, ...over })
  const detail = (d: SignInDevice) => evalCondition(cond('fingerprint', 'matches', [V2A.id]), { device: d }, env)

  it('a failed flag states the device\'s fact in plain words', () => {
    const cases: [Partial<SignInDevice>, string][] = [
      [{ integrity: { rooted: true, tampered: false, emulated: false } }, 'Compliant devices: this device is rooted'],
      [{ integrity: { rooted: false, tampered: false, emulated: true } }, 'Compliant devices: this device is an emulator'],
      [{ screenLock: 'none' }, 'Compliant devices: this device has no screen lock'],
    ]
    for (const [over, words] of cases) {
      const r = detail(device('android-14', over))
      expect(r.status).toBe('fail')
      expect(r.detail).toBe(words)
      expect(r.detail).not.toMatch(/Not rooted is|it needs not|Not an emulator is|Screen lock enabled is/)
    }
  })

  it('the gate and the version floor keep their sentences', () => {
    expect(detail(device('iphone')).detail).toBe('Compliant devices: Operating system is iOS, and it needs an Android device')
    expect(detail(device('android-12')).detail).toBe('Compliant devices: Minimum Android version is 12, and it needs ≥ 13')
  })

  it('a report the app sent empty "was not reported"; a fact nobody gave "was not stated"', () => {
    const one = detail(device('android-14', { integrity: null }))
    expect(one.status).toBe('unknown')
    expect(one.detail).toBe('Compliant devices: device integrity was not reported, so this is undecided')
    expect(detail(device('android-14', { integrity: null, screenLock: null })).detail).toBe(
      'Compliant devices: device integrity and the screen lock were not reported, so this is undecided',
    )
    expect(detail(device('android-14', { integrity: null, osVersion: undefined })).detail).toBe(
      'Compliant devices: device integrity was not reported and the OS version was not stated, so this is undecided',
    )
    expect(detail(device('android-14', { osVersion: undefined })).detail).toBe('Compliant devices: the OS version was not stated, so this is undecided')
  })
})

/* --- 7. The form's band strips -------------------------------------------------------------------------------------- */

describe('7: neighbouring bands with the same decision say it once', () => {
  const BANDS: Band[] = [
    { from: 0, to: 39, decision: 'deny' },
    { from: 40, to: 69, decision: 'deny' },
    { from: 70, to: 100, decision: '2fa' },
  ]
  const TICKS = [
    { at: 40, label: '40' },
    { at: 70, label: '70' },
  ]

  it('joins them, and keeps every edge\'s tick', () => {
    const html = renderToStaticMarkup(<BandStrip bands={BANDS} max={100} ticks={TICKS} />)
    const labels = [...html.matchAll(/<span class="tband__label[^"]*"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1])
    expect(labels).toEqual([DECISION_WORDS.deny, DECISION_WORDS['2fa']])
    expect(html.match(/class="tband__seg /g)).toHaveLength(2)
    expect(html).toContain('style="flex-grow:70"')
    expect([...html.matchAll(/<span class="tband__tick"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1])).toEqual(['40', '70'])
  })

  it('leaves bands that differ, or that do not touch, apart', () => {
    const apart: Band[] = [
      { from: 0, to: 39, decision: 'deny' },
      { from: 41, to: 69, decision: 'deny' },
      { from: 70, to: 100, decision: null },
    ]
    const html = renderToStaticMarkup(<BandStrip bands={apart} max={100} ticks={[]} />)
    expect(html.match(/class="tband__label[ "]/g)).toHaveLength(3)
  })
})

/* --- 8. Chip's pressed ---------------------------------------------------------------------------------------------- */

describe('8: Chip says aria-pressed only when it is given', { timeout: 60_000 }, () => {
  it('a chip without it draws exactly as before', () => {
    expect(renderToStaticMarkup(<Chip onClick={noop}>All</Chip>)).toBe('<span class="bx-chip  is-clickable"><button type="button" class="bx-chip__main">All</button></span>')
    expect(renderToStaticMarkup(<Chip active>All</Chip>)).toBe('<span class="bx-chip is-on "><button type="button" disabled="" class="bx-chip__main">All</button></span>')
    expect(renderToStaticMarkup(<Chip removable onRemove={noop}>Tag</Chip>)).not.toContain('aria-pressed')
  })

  it('a toggle chip says whether it is on', () => {
    expect(renderToStaticMarkup(<Chip active pressed onClick={noop}>All</Chip>)).toContain('<button type="button" class="bx-chip__main" aria-pressed="true">All</button>')
    expect(renderToStaticMarkup(<Chip pressed={false} onClick={noop}>All</Chip>)).toContain('<button type="button" class="bx-chip__main" aria-pressed="false">All</button>')
  })

  it('the what-if chips, the topic filter and Brief\'s change rows pass it', () => {
    const HOME: Variation = { key: 'from:home', label: 'From Home broadband', value: '', patch: { origin: 'home' } as Variation['patch'], field: 'address' }
    const TOR: Variation = { key: 'from:tor', label: 'From a Tor exit', value: '', patch: { origin: 'tor' } as Variation['patch'], field: 'address' }
    const chips = renderToStaticMarkup(<WhatIfChips list={[HOME, TOR]} on="from:tor" onToggle={noop} />)
    expect([...chips.matchAll(/class="bx-chip__main" aria-pressed="(true|false)">([^<]+)</g)].map((m) => [m[2], m[1]])).toEqual([
      ['From Home broadband', 'false'],
      ['From a Tor exit', 'true'],
    ])

    const shelf = renderToStaticMarkup(
      <BrandProvider>
        <CaseShelf cases={CHECK_CASES} saved={T.savedSignIns} zones={T.zones} loadedId={null} results={{}} reduced={false} onLoad={noop} onRun={noop} />
      </BrandProvider>,
    )
    const topics = [...shelf.matchAll(/class="bx-chip__main" aria-pressed="(true|false)">([^<]+)</g)].map((m) => [m[2], m[1]])
    expect(topics[0]).toEqual(['All', 'true'])
    expect(topics.length).toBeGreaterThan(1)
    for (const [, on] of topics.slice(1)) expect(on).toBe('false')

    const brief = wrap(<BriefView {...phaseProps('neha-home', 2, { why: { open: false, slot: null, onOpen: noop } })} />)
    const rows = elements(brief).filter((e) => e.tag === 'li' && has(e, 'chk-brief__change'))
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) expect(markupOf(brief, r)).toMatch(/class="bx-chip__main" aria-pressed="false"/)

    expect(caseShelfSrc).toContain("pressed={topic === 'all'}")
    expect(caseShelfSrc).toContain('pressed={topic === g.id}')
    expect(whatIfSrc).toContain('pressed={on === v.key}')
    expect(briefSrc).toContain('pressed={pv === w.key}')
  })
})

/* --- 9. Brief's panel ------------------------------------------------------------------------------------------------ */

describe('9: Brief keeps one What would change it per view', { timeout: 60_000 }, () => {
  it('passes HowPanel no what-ifs', () => {
    expect(briefSrc).toContain('whatIfs={[]}')
    expect(briefSrc).not.toContain('panelWhatIfs')
  })

  it('open, the panel is the evidence alone, and the canvas keeps its rows', () => {
    for (const id of ['kavya-office', 'neha-home', 'rahul-48']) {
      const html = wrap(<BriefView {...phaseProps(id, 2, { why: { open: true, slot: {} as HTMLElement, onOpen: noop } })} />)
      expect(html, id).toContain('class="bfp')
      expect(html, id).toContain('How it got there')
      expect(html, id).not.toContain('bfp-ifs')
      expect(html.match(/What would change it/g), id).toHaveLength(1)
      const rows = elements(html).filter((e) => e.tag === 'li' && has(e, 'chk-brief__change'))
      expect(rows.length, id).toBeGreaterThan(0)
      expect(rows.length, id).toBeLessThanOrEqual(2)
    }
  })
})

/* --- 10. Directions as a lens --------------------------------------------------------------------------------------- */

describe('10: Directions as a lens stays light and draws no stage toggle', { timeout: 60_000 }, () => {
  const draw = (p: RunLayoutProps) => wrap(<DirectionsLayout {...p} />)

  it('as a lens: light, whatever the stage key holds, and no toggle', () => {
    const html = draw(layoutProps('kavya-office', { lenses: <span className="test-lenses">L</span> }))
    expect(html).toMatch(/<div class="rl-directions-root is-lens" data-stage="light">/)
    expect(html).not.toContain('aria-label="Dark stage"')
    expect(html).toContain('class="test-lenses"')
  })

  it('on its own page: the stage key\'s, and its toggle', () => {
    const html = draw(layoutProps('kavya-office'))
    expect(html).toMatch(/<div class="rl-directions-root" data-stage="dark">/)
    expect(html).toContain('aria-label="Dark stage"')
  })
})
