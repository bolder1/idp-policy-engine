import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { showcaseTenant } from '../../../fixtures'
import { BrandProvider } from '../../../store'
import { columnView, runColumns, type ColumnSpec } from '../../board/try-sign-in'
import { envOf } from '../../tenant-resolver'
import { rowsRead } from '../../testing/rows-read'
import { screensOf } from '../../testing/screens-of'
import { TestingSessionProvider } from '../../testing/session'
import { factsOf, formOf, originPatch, type SignInForm } from '../../testing/sign-in-form'
import { engineRun } from '../engine-run'
import { emptyDraft, forRun, withDefaults } from '../sign-in-card'
import DepthLayout from './DepthLayout'
import DirectionsLayout from './DirectionsLayout'
import TreeLayout from './TreeLayout'
import type { AskProps } from './assistant/intents'
import { useNarrator, type Narrator } from './assistant/voice'
import { previewOf, rankWhatIfs, variationsOf, type WhatIf } from './assistant/what-if'
import directionsCss from './directions.css?raw'
import { Focus2CanvasBar } from './focus2-canvasbar'
import { ArunaAsk } from './jarvis1-ask'
import { questionsOf } from './jarvis1-ask-model'
import type { RunLayoutProps } from './types'

/* -----------------------------------------------------------------------------
   The lens slots and the canvas trims (spec 5 Dec, WP7), static markup only, over real runs of the showcase tenant:

     · Tree, Depth and Directions drawn as a lens of Access checks (`props.lenses` set) draw the lens switch first in
       their dock, keep Fit to view and drop Zoom out and Zoom in; Depth drops Step back and Step forward, Directions
       Previous step, Next step and the step number. Without `lenses`, every one of those is still there.
     · Focus's canvas bar draws the lenses in its view pair's slot, and then no Brief toggle of its own.
     · A silent narrator never speaks and is not `available`, where speech is (window.speechSynthesis stubbed: under
       node there is none, so an unstubbed check would pass either way); Aruna's bar draws no Voice button for it.

   Nothing moves in a static render: the Tree's hover card clamp and the flips are checked in the browser.
   -------------------------------------------------------------------------- */

const TODAY = '2026-10-02'
const t = showcaseTenant()
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const AS_IT_STANDS: ColumnSpec = { id: 'live', label: 'As the tenant stands', tip: 'Every policy as saved' }
const noop = () => {}
const LENSES = <div className="test-lenses">L</div>

/* The sign-in as the panel would send it (layouts-render.test.tsx). */
function asRun(f: SignInForm): SignInForm {
  const rows = rowsRead(t.policies, null, f.appId, lib)
  return forRun(withDefaults(f, rows, [], TODAY, '09:30'), rows)
}

/** A settled run's layout props (layouts-render.test.tsx `propsFor`), with or without the lens switch. */
function settled(form: SignInForm, lenses?: ReactNode): RunLayoutProps {
  const rows = rowsRead(t.policies, null, form.appId, lib)
  const { facts } = factsOf(form, t.zones)
  const cols = runColumns([AS_IT_STANDS], t.policies, facts, env)
  const res = cols[0].resolution
  const ctx = { people: t.directory.people, apps: t.apps, zones: t.zones, rows }
  const plan = engineRun({ res, policies: t.policies, form, facts, env, ctx, intro: 'none' })
  return {
    plan,
    s: plan.steps.length - 1,
    running: false,
    animate: false,
    reduced: true,
    jumped: true,
    runKey: 2,
    form,
    rows,
    asGroup: null,
    start: <div className="test-start" />,
    answer: <div className="test-answer" />,
    screens: screensOf(res, { policies: t.policies, methods: t.methods, defaultMethodId: undefined, person: t.directory.people.find((p) => p.id === form.personId) ?? null }),
    columns: cols.map((c) => columnView(c, '', t.policies, (id) => t.apps.find((a) => a.id === id)?.name ?? id)),
    changed: null,
    expected: null,
    weaker: null,
    onPressPerson: noop,
    onAdd: noop,
    onOpenPolicy: noop,
    onOpenRule: noop,
    onAsGroup: noop,
    ...(lenses ? { lenses } : {}),
  }
}

const draw = (Layout: ComponentType<RunLayoutProps>, p: RunLayoutProps) =>
  renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>
        <Layout {...p} />
      </TestingSessionProvider>
    </BrandProvider>,
  )

/* The sign-ins: every saved one, then two people on the first applications, one from home and one from a Tor exit. */
const people = t.directory.people.slice(0, 3).map((p) => p.id)
const forms: { name: string; form: SignInForm }[] = [
  ...t.savedSignIns.map((sv) => ({ name: `saved ${sv.name}`, form: formOf(sv.facts, t.zones) })),
  ...t.apps.slice(0, 3).flatMap((a) =>
    (['home', 'tor'] as const).map((o) => ({ name: `${people[1]} on ${a.name} from ${o}`, form: asRun({ ...emptyDraft(TODAY, '09:30'), ...originPatch(o), personId: people[1], appId: a.id }) })),
  ),
]

/** Each canvas's own presses that a lens drops (RunStage's zoom pair, and the canvas's stepping), and the dock's own
 *  words it drops with them (Directions' step number, "2 of 5"). */
const CANVASES: { id: string; Layout: ComponentType<RunLayoutProps>; dropped: readonly string[]; droppedClasses: readonly string[] }[] = [
  { id: 'tree', Layout: TreeLayout, dropped: ['Zoom out', 'Zoom in'], droppedClasses: [] },
  { id: 'depth', Layout: DepthLayout, dropped: ['Zoom out', 'Zoom in', 'Step back', 'Step forward'], droppedClasses: [] },
  { id: 'directions', Layout: DirectionsLayout, dropped: ['Zoom out', 'Zoom in', 'Previous step', 'Next step'], droppedClasses: ['rl-directions__stepno'] },
]
/** Each loop draws every sign-in through a whole canvas: well past vitest's 5 s on a busy machine. */
const LOOP_MS = 60_000
const ALL_DROPPED = ['Zoom in', 'Zoom out', 'Step back', 'Step forward', 'Previous step', 'Next step']
const label = (l: string) => `aria-label="${l}"`
/** Text as renderToStaticMarkup writes it into an attribute. */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

describe('a canvas drawn as a lens of Access checks', () => {
  it('finds runs to draw', () => {
    expect(forms.length).toBeGreaterThan(5)
    expect(forms.filter((f) => !settled(f.form).plan.empty).length).toBeGreaterThan(5)
  })

  for (const { id, Layout, dropped, droppedClasses } of CANVASES) {
    it(`${id}: with the lenses, draws them first in its dock, keeps Fit to view, and drops ${dropped.join(', ')}`, () => {
      for (const { name, form } of forms) {
        const p = settled(form, LENSES)
        if (p.plan.empty) continue
        const html = draw(Layout, p)
        const dock = html.indexOf('class="bb__float bb__dockbar"')
        expect(dock, `${id} · ${name}: the dock`).toBeGreaterThanOrEqual(0)
        expect(html, `${id} · ${name}: Fit to view`).toContain(label('Fit to view'))
        expect(html.indexOf('class="test-lenses"'), `${id} · ${name}: the lenses, in the dock`).toBeGreaterThan(dock)
        expect(html.indexOf('class="test-lenses"'), `${id} · ${name}: the lenses before Fit to view`).toBeLessThan(html.indexOf(label('Fit to view')))
        expect(html.match(/class="test-lenses"/g), `${id} · ${name}: drawn once`).toHaveLength(1)
        expect(html, `${id} · ${name}`).toMatch(/class="[^"]*\bis-lens\b[^"]*"/)
        for (const l of ALL_DROPPED) expect(html, `${id} · ${name}: ${l}`).not.toContain(label(l))
        for (const c of droppedClasses) expect(html, `${id} · ${name}: ${c}`).not.toContain(`class="${c}"`)
      }
    }, LOOP_MS)

    it(`${id}: without the lenses, draws every press it had, and no lens`, () => {
      for (const { name, form } of forms) {
        const p = settled(form)
        if (p.plan.empty) continue
        const html = draw(Layout, p)
        expect(html, `${id} · ${name}`).toContain(label('Fit to view'))
        for (const l of dropped) expect(html, `${id} · ${name}: ${l}`).toContain(label(l))
        for (const c of droppedClasses) expect(html, `${id} · ${name}: ${c}`).toContain(`class="${c}"`)
        expect(html, `${id} · ${name}`).not.toContain('test-lenses')
        expect(html, `${id} · ${name}`).not.toMatch(/class="[^"]*\bis-lens\b[^"]*"/)
      }
    }, LOOP_MS)
  }

  /** The plate's own label (the rules board beside the stack numbers its policy too). */
  const plateOf = (html: string) => {
    const m = html.match(/<button type="button" class="rl-depth__label[^"]*"[^>]*>[\s\S]*?<\/button>/)
    expect(m, 'the plate label').not.toBeNull()
    return m?.[0] ?? ''
  }

  it('depth: a lone plate is labelled by its application as a lens, and by its number otherwise', () => {
    let seen = 0
    for (const { name, form } of forms) {
      const p = settled(form, LENSES)
      if (p.plan.empty || p.plan.policies.length !== 1) continue
      const policy = p.plan.policies[0]
      const app = t.apps.find((a) => a.id === form.appId)
      if (!app) continue
      seen++
      const lens = plateOf(draw(DepthLayout, p))
      expect(lens, name).toContain('class="rl-depth__lapp"')
      expect(lens, name).not.toContain('class="rl-depth__lnum"')
      expect(lens, name).toContain(`aria-label="${esc(`${app.name}: ${policy.name}`)}"`)
      const plain = plateOf(draw(DepthLayout, settled(form)))
      expect(plain, name).toContain('class="rl-depth__lnum"')
      expect(plain, name).not.toContain('class="rl-depth__lapp"')
      expect(plain, name).toContain(`aria-label="${esc(`Policy ${policy.order}: ${policy.name}`)}"`)
    }
    expect(seen).toBeGreaterThan(0)
  })

  it('directions: the arrival card does not repeat the verdict as a lens (its words are the route head’s)', () => {
    const rules = directionsCss.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(rules).toMatch(/\.rl-directions-root\.is-lens \.rl-directions__arr:not\(\.is-whatif\) > \.rl-directions__verdict \{ display: none; \}/)
  })
})

describe("Focus's canvas bar, with the lenses", () => {
  const bar = (lenses?: ReactNode) =>
    renderToStaticMarkup(
      <Focus2CanvasBar view="vertical" onView={noop} lenses={lenses} brief={false} onBrief={noop} questions={{ open: false, onToggle: noop }} onBack={null} backAfter={0} narrow={false} tight={false} reduced left={0} right={0} bottom={0} />,
    )

  it('draws the lenses in the view pair’s slot, and no Brief toggle of its own', () => {
    const html = bar(LENSES)
    expect(html).toContain('class="test-lenses"')
    expect(html).not.toContain('data-fn="brief"')
    expect(html).not.toContain('class="f2cb__pair"')
    /* The rest of the bar stays: Questions. */
    expect(html).toContain('data-fn="questions"')
  })

  it('without them, draws the pair and the Brief toggle, as today', () => {
    const html = bar()
    expect(html).not.toContain('test-lenses')
    expect(html).toContain('data-fn="brief"')
    expect(html).toContain('class="f2cb__pair"')
  })
})

describe('a silent narrator', () => {
  const speak = vi.fn()
  let probe: Narrator | null = null
  function Probe({ silent }: { silent?: boolean }) {
    probe = useNarrator({ runKey: 1, running: false, jumped: false, reduced: true, silent })
    return null
  }
  const narratorOf = (silent?: boolean): Narrator => {
    probe = null
    renderToStaticMarkup(<Probe silent={silent} />)
    if (!probe) throw new Error('the probe did not render')
    return probe
  }

  beforeEach(() => {
    vi.stubGlobal('window', { speechSynthesis: { speaking: false, pending: false, cancel() {}, speak, getVoices: () => [] }, setTimeout: () => 0, clearTimeout: () => {} })
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        text: string
        constructor(text: string) {
          this.text = text
        }
      },
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    speak.mockReset()
  })

  it('is not available where speech is, and says it is silent; the same narrator unsilenced is available', () => {
    const plain = narratorOf()
    expect(plain.available).toBe(true)
    expect(plain.silent).toBe(false)
    const silent = narratorOf(true)
    expect(silent.available).toBe(false)
    expect(silent.silent).toBe(true)
  })

  it('says nothing, even a line answering a press; unsilenced, the same line is spoken', async () => {
    await narratorOf(true).say('Maya Iyer gets in on one factor.', { gesture: true })
    expect(speak).not.toHaveBeenCalled()
    void narratorOf().say('Maya Iyer gets in on one factor.', { gesture: true })
    expect(speak).toHaveBeenCalledTimes(1)
  })
})

describe("Aruna's bar", () => {
  /* A landed run, as jarvis1-ask.test.tsx builds one: Maya Iyer on AWS Console. */
  const person = t.directory.people.find((p) => p.name === 'Maya Iyer')
  const app = t.apps.find((a) => a.name === 'AWS Console')
  if (!person || !app) throw new Error('no Maya Iyer or AWS Console in the showcase')
  const form = asRun({ ...emptyDraft(TODAY, '09:30'), personId: person.id, appId: app.id })
  const layout = settled(form)
  const deps = { policies: t.policies, zones: t.zones, fingerprints: t.fingerprints, users: t.directory.people, apps: t.apps, methods: t.methods, defaultMethodId: undefined, env }
  const whatIfs: WhatIf[] = rankWhatIfs(variationsOf(form, layout.rows).flatMap((v) => previewOf(form, v.patch, deps, layout.plan, v) ?? []), layout.plan)
  const askProps: AskProps = { asGroup: null, screens: layout.screens, form, rows: layout.rows, whatIfs, preview: (patch) => previewOf(form, patch, deps, layout.plan), onAsGroup: noop, onAdd: noop, onOpenRule: noop, onOpenPolicy: noop, onRunWith: noop }
  const narrator = (silent?: boolean): Narrator => ({
    say: () => Promise.resolve(),
    cancel: noop,
    muted: false,
    setMuted: noop,
    speaking: null,
    available: true,
    readAgain: () => Promise.resolve(),
    script: () => [],
    ...(silent === undefined ? {} : { silent }),
  })
  const bar = (n: Narrator, lenses?: ReactNode) =>
    renderToStaticMarkup(
      <BrandProvider>
        <TestingSessionProvider>
          <ArunaAsk
            run={layout}
            ready
            groups={questionsOf(layout.plan, askProps, true)}
            askProps={askProps}
            narrator={n}
            theme="jarvis"
            lead={<span className="test-lead" />}
            lenses={lenses}
            runNote={{ divider: 'Run 2', receipt: null }}
            onAnswer={noop}
            onCite={noop}
            onAction={() => false}
            onOpenChange={noop}
            onThinking={noop}
            pressRef={{ current: null }}
            askRef={{ current: null }}
          />
        </TestingSessionProvider>
      </BrandProvider>,
    )
  const voice = (html: string) => html.match(/Voice<\/button>/g)?.length ?? 0

  it('draws no Voice button for a silent narrator', () => {
    expect(voice(bar(narrator(true)))).toBe(0)
  })

  it('draws today’s Voice button for a narrator that is not silent, or does not say', () => {
    expect(voice(bar(narrator(false)))).toBe(1)
    expect(voice(bar(narrator()))).toBe(1)
  })

  it('draws the lenses right after her mark, first in her dock, and nothing there without them', () => {
    const html = bar(narrator(true), LENSES)
    const lead = html.indexOf('class="test-lead"')
    const lenses = html.indexOf('class="test-lenses"')
    expect(lead).toBeGreaterThanOrEqual(0)
    expect(lenses).toBeGreaterThan(lead)
    expect(html.slice(lead, lenses)).not.toMatch(/<button/)
    expect(bar(narrator(true))).not.toContain('test-lenses')
  })
})

/* -----------------------------------------------------------------------------
   Round 2's walk of the lenses (5 Dec), on the Design line: CHECK_PHASES and CHECK_TRUTH on, as check-agree.test.ts
   turns them on. The module graph is loaded afresh under the Design line inside this block alone, so the blocks above
   keep drawing every line but Design (both flags off), as they did.

     · A lens never fits under zoom 1 (RunStage leastZoom / fitZoom): the stage pans instead.
     · A refusal by a zone's deny list (kavya-denied): no lens says the rules decided — no "none matched", "No match",
       "Nothing else matched" or a bare "Arrive · refused"; the zone's words are said, and every rule is Not reached.
     · No lens prints the stated address: its place (Pune) instead.
     · Directions says the answer once (Arrive), with no policy count; its dock says "Run again", Depth's "Tilt".
   -------------------------------------------------------------------------- */

describe('the lenses on the Design line (round 2)', () => {
  type Mods = {
    RS: typeof import('./RunStage')
    model: typeof import('./directions-model')
    Tree: ComponentType<RunLayoutProps>
    Depth: ComponentType<RunLayoutProps>
    Directions: ComponentType<RunLayoutProps>
    Brand: typeof import('../../../store')
    Session: typeof import('../../testing/session')
    fixture: typeof import('../check-fixture')
    cases: typeof import('../check-cases')
    engine: typeof import('../engine-run')
    resolver: typeof import('../../tenant-resolver')
    rowsMod: typeof import('../../testing/rows-read')
    formMod: typeof import('../../testing/sign-in-form')
    card: typeof import('../sign-in-card')
    screensMod: typeof import('../../testing/screens-of')
    tryMod: typeof import('../../board/try-sign-in')
    truth: typeof import('../../../check-truth')
    phase: typeof import('../check-phase')
  }
  let m: Mods

  beforeAll(async () => {
    vi.resetModules()
    vi.doMock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))
    m = {
      RS: await import('./RunStage'),
      model: await import('./directions-model'),
      Tree: (await import('./TreeLayout')).default,
      Depth: (await import('./DepthLayout')).default,
      Directions: (await import('./DirectionsLayout')).default,
      Brand: await import('../../../store'),
      Session: await import('../../testing/session'),
      fixture: await import('../check-fixture'),
      cases: await import('../check-cases'),
      engine: await import('../engine-run'),
      resolver: await import('../../tenant-resolver'),
      rowsMod: await import('../../testing/rows-read'),
      formMod: await import('../../testing/sign-in-form'),
      card: await import('../sign-in-card'),
      screensMod: await import('../../testing/screens-of'),
      tryMod: await import('../../board/try-sign-in'),
      truth: await import('../../../check-truth'),
      phase: await import('../check-phase'),
    }
  }, 60_000)
  afterAll(() => {
    vi.doUnmock('../../../lines')
    vi.resetModules()
  })

  /** A case's settled run, as the page draws it, with the lens switch. */
  const caseRun = (id: string): RunLayoutProps => {
    const T = m.fixture.designTenant()
    const ENV = m.fixture.designEnv(T)
    const LIB = m.fixture.designLib(T)
    const c = m.cases.CHECK_CASES.find((x) => x.id === id)
    if (!c) throw new Error(`no case ${id}`)
    const loaded = m.cases.caseForm(c, T.savedSignIns, T.zones)
    if (!loaded) throw new Error(`no form for ${id}`)
    const rows = m.rowsMod.rowsRead(T.policies, null, loaded.appId, LIB)
    const form = m.card.forRun(loaded, rows)
    const { facts } = m.formMod.factsOf(form, T.zones)
    const res = m.resolver.resolveSignIn(T.policies, facts, ENV)
    const plan = m.engine.engineRun({ res, policies: T.policies, form, facts, env: ENV, ctx: { people: T.directory.people, apps: T.apps, zones: T.zones, rows }, intro: 'none' })
    const cols = m.tryMod.runColumns([AS_IT_STANDS], T.policies, facts, ENV)
    return {
      plan,
      s: plan.steps.length - 1,
      running: false,
      animate: false,
      reduced: true,
      jumped: true,
      runKey: 2,
      form,
      rows,
      asGroup: null,
      start: <div className="test-start" />,
      answer: <div className="test-answer" />,
      screens: m.screensMod.screensOf(res, { policies: T.policies, methods: T.methods, defaultMethodId: undefined, person: T.directory.people.find((p) => p.id === form.personId) ?? null }),
      columns: cols.map((col) => m.tryMod.columnView(col, '', T.policies, (x) => T.apps.find((a) => a.id === x)?.name ?? x)),
      changed: null,
      expected: null,
      weaker: null,
      onPressPerson: noop,
      onAdd: noop,
      onOpenPolicy: noop,
      onOpenRule: noop,
      onAsGroup: noop,
      lenses: LENSES,
    }
  }
  const drawOn = (Layout: ComponentType<RunLayoutProps>, p: RunLayoutProps) =>
    renderToStaticMarkup(
      <m.Brand.BrandProvider>
        <m.Session.TestingSessionProvider>
          <Layout {...p} />
        </m.Session.TestingSessionProvider>
      </m.Brand.BrandProvider>,
    )
  /** What the canvas itself draws: the zoomed world, without the stage's overlays (the Tree's sign-in row) or the dock. */
  const worldOf = (html: string) => {
    const from = html.indexOf('class="rstage__world"')
    const ends = [html.indexOf('class="sir'), html.indexOf('class="bb__dock rstage__dock"')].filter((i) => i > from)
    return html.slice(from, Math.min(...ends))
  }
  const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
  const lenses = () => [
    { id: 'tree', Layout: m.Tree },
    { id: 'depth', Layout: m.Depth },
    { id: 'directions', Layout: m.Directions },
  ]

  it('has the phases and the truth fix on', () => {
    expect(m.phase.CHECK_PHASES).toBe(true)
    expect(m.truth.CHECK_TRUTH).toBe(true)
  })

  it('a lens never fits under zoom 1; a canvas with zoom buttons still fits down to the dock’s least', () => {
    const { leastZoom, fitZoom } = m.model
    const MIN = m.RS.ZOOM_MIN
    expect(leastZoom(false, MIN)).toBe(1)
    expect(leastZoom(true, MIN)).toBe(MIN)
    /* A 1024 window with the form open: a 1300 px world in a 560 px room. */
    expect(fitZoom(560, 500, 1300, 600, { max: 1, least: leastZoom(false, MIN), most: m.RS.ZOOM_MAX })).toBe(1)
    expect(fitZoom(560, 500, 1300, 600, { max: 1, least: leastZoom(true, MIN), most: m.RS.ZOOM_MAX })).toBe(MIN)
    /* A world that fits stays at its words' size either way. */
    expect(fitZoom(1200, 800, 900, 500, { max: 1, least: 1, most: m.RS.ZOOM_MAX })).toBe(1)
  })

  it('a refusal by a zone’s deny list: every rule Not reached, and the zone’s words, in all three lenses', () => {
    const p = caseRun('kavya-denied')
    expect(p.plan.blacklist?.zoneName, 'the run was refused by a zone').toBeTruthy()
    const zone = p.plan.blacklist!.zoneName
    const run = m.model.truthRun(p.plan)
    expect(run.rules.filter((r) => r.index !== null).length).toBeGreaterThan(0)
    for (const r of run.rules) if (r.index !== null) expect(r.state, r.name).toBe('not-reached')
    expect(m.model.truthRun(p.plan), 'one object per plan').toBe(run)
    for (const { id, Layout } of lenses()) {
      /* Directions' arrival card (directions-arrival.tsx, another file's) still says its own "Decided by" line: read
         the list and the map before it. */
      const whole = textOf(worldOf(drawOn(Layout, p)))
      const text = id === 'directions' ? whole.split(' Decided by ')[0] : whole
      for (const said of ['none matched', 'No match', 'Nothing else matched', 'nothing else matched', 'No rule above matched']) expect(text, `${id}: ${said}`).not.toContain(said)
      expect(text, `${id}: names the zone`).toContain(`Denied by ${zone}`)
    }
    /* The Tree's edge labels ("before any rule") are drawn once its boxes are measured: checked in the browser. */
    const dir = textOf(worldOf(drawOn(m.Directions, p)))
    expect(dir).toContain(`Arrive · refused by ${zone}`)
    expect(dir).toContain('Before any rule')
  })

  it('no lens prints the stated address: its place instead', () => {
    const p = caseRun('kavya-denied')
    const address = p.form.address.trim()
    expect(address).toBe('203.0.113.66')
    expect(m.model.addressSaid(address, address)).toBe('Pune')
    expect(m.model.addressSaid(`${address} · Pune`, address)).toBe('Pune')
    expect(m.model.addressSaid('Office network', address)).toBe('Office network')
    for (const { id, Layout } of lenses()) expect(worldOf(drawOn(Layout, p)), id).not.toContain(address)
  })

  it('directions as a lens: the answer once, by Arrive, with no policy count; its dock says Run again', () => {
    for (const id of ['kavya-denied', 'kavya-office']) {
      const c = m.cases.CHECK_CASES.find((x) => x.id === id)
      if (!c) continue
      const p = caseRun(id)
      const html = drawOn(m.Directions, p)
      expect(html, id).not.toContain('class="rl-directions__headword"')
      expect(html, id).not.toContain('class="rl-directions__headvia"')
      expect(html, id).not.toContain('class="rl-directions__dist"')
      expect(textOf(html), id).not.toMatch(/Head into [^<]*’s \d+ polic/)
      expect(html, id).toContain('>Run again</button>')
      expect(html, id).not.toContain('aria-label="Drive it again"')
    }
  })

  it('depth as a lens: one plain Tilt press, no arrow presses', () => {
    const html = drawOn(m.Depth, caseRun('kavya-denied'))
    expect(html).toContain('aria-label="Tilt the stack"')
    expect(html).toMatch(/class="bb__densitybtn rl-depth__tilt"[^>]*>Tilt<\/button>/)
    expect(html).not.toContain('aria-label="Tilt the stack left"')
    expect(html).not.toContain('aria-label="Tilt the stack right"')
  })
})
