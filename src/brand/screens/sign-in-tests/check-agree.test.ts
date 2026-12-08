import { describe, expect, it, vi } from 'vitest'

/* The Design line (spec 5.0): it turns on CHECK_TRUTH, the example sign-ins and the phases, and the seed the cases need.
   Under vitest no line is signed in, so every one of them would be off. */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import { CHECK_TRUTH } from '../../check-truth'
import pageSrc from '../SignInTests.tsx?raw'
import { resolveSignIn } from '../tenant-resolver'
import { rowsRead, type RowsRead } from '../testing/rows-read'
import { factsOf, type SignInForm } from '../testing/sign-in-form'
import { tenantVariationsOf } from '../testing/tenant-variations'
import { CHECK_CASES, CHECK_CASES_ON, caseDecision, caseForm, type CaseDecision, type CheckCase } from './check-cases'
import { designDeps, designEnv, designLib, designTenant } from './check-fixture'
import { CHECK_PHASES, type CheckPhase } from './check-phase'
import { LENS_LAYOUT, SIMULATOR_SLIM, defaultLens, lensesFor, targetOf, viewsFor, type CheckLens, type CheckTarget, type CheckView } from './check-view'
import { engineRun, type EngineRun } from './engine-run'
import { previewOf } from './layouts/assistant/what-if'
import { RUN_LAYOUTS } from './run-layout'
import { forRun } from './sign-in-card'
import { PHASE_VIEWS, drawsWhy } from './views/phase-views'

/* Check access in three phases agrees with itself (spec 5 Dec 2026, Integration step 8): a case answers the same way
   whichever way the page runs it, a what-if previews what Run gives, the run's words are the truth fix's, and every
   view a phase offers draws something the page has. */

const T = designTenant()
const ENV = designEnv(T)
const LIB = designLib(T)
const DEPS = designDeps(T)
const RESOLVE = { policies: T.policies, zones: T.zones, env: ENV }

const caseOf = (id: string): CheckCase => {
  const c = CHECK_CASES.find((x) => x.id === id)
  if (!c) throw new Error(`no case ${id}`)
  return c
}
const formOf = (c: CheckCase): SignInForm => {
  const form = caseForm(c, T.savedSignIns, T.zones)
  if (!form) throw new Error(`no form for ${c.id}`)
  return form
}
const rowsOf = (form: SignInForm): RowsRead => rowsRead(T.policies, null, form.appId, LIB)
/** What Run runs once a case's card has loaded the form: the form, less the facts no rule on the application reads. */
const asRun = (form: SignInForm): SignInForm => forRun(form, rowsOf(form))
/** The run the canvas draws for a sign-in, as the page builds it. */
function planOf(form: SignInForm): EngineRun {
  const rows = rowsOf(form)
  const { facts } = factsOf(form, T.zones)
  const res = resolveSignIn(T.policies, facts, ENV)
  return engineRun({ res, policies: T.policies, form, facts, env: ENV, ctx: { people: T.directory.people, apps: T.apps, zones: T.zones, rows } })
}
/** A preview's decision for a case's answer: Can't tell decides nothing. */
const previewed = (d: CaseDecision | null) => (d === 'depends' ? null : d)
const withRisk = (read: RowsRead): RowsRead => ({ ...read, rows: new Set([...read.rows, 'risk']) })

describe('check agree: the Design line', () => {
  it('has the truth fix, the example sign-ins and the phases on', () => {
    expect(CHECK_TRUTH).toBe(true)
    expect(CHECK_CASES_ON).toBe(true)
    expect(CHECK_PHASES).toBe(true)
    expect(CHECK_CASES.length).toBe(12)
  })
})

describe('check agree: every case decides as expected, however it runs', () => {
  it.each(CHECK_CASES.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const form = formOf(c)
    /* ▷ on the card, or an Aruna chip: the case's own sign-in. */
    expect(caseDecision(form, RESOLVE)).toBe(c.expected)
    /* The card loads the form, then Run: the sign-in trimmed to the facts the rules read. */
    expect(caseDecision(asRun(form), RESOLVE)).toBe(c.expected)
    /* The canvas's own answer for it. */
    expect(previewOf(form, {}, DEPS, null)?.decision ?? null).toBe(previewed(c.expected))
  })
})

describe('check agree: TV4, a preview is what Run gives', () => {
  it('for every variation of every case', () => {
    let checked = 0
    for (const c of CHECK_CASES) {
      const form = formOf(c)
      for (const v of tenantVariationsOf(form, withRisk(rowsOf(form)), T.policies, LIB)) {
        const preview = previewOf(form, v.patch, DEPS, null)
        const run = caseDecision({ ...form, ...v.patch }, RESOLVE)
        expect(preview, `${c.id} · ${v.label}`).not.toBeNull()
        expect(preview?.decision ?? null, `${c.id} · ${v.label}`).toBe(previewed(run))
        checked++
      }
    }
    expect(checked).toBeGreaterThan(CHECK_CASES.length * 3)
  }, 180_000)
})

describe('check agree: the words a run lands on, as Run runs it', () => {
  it('kavya-denied lands on the zone that refused it, before any rule', () => {
    const plan = planOf(asRun(formOf(caseOf('kavya-denied'))))
    const land = plan.landing !== null ? plan.rules[plan.landing] : undefined
    expect(land?.name).toBe('Denied by Corporate offices')
    expect(land?.detail).toBe('Before any rule')
    expect(plan.outcome.ruleLine).toBe('Denied by Corporate offices · Before any rule')
  })

  it('Ravi Menon on AWS Console: no policy covers him', () => {
    const plan = planOf(asRun(formOf(caseOf('ravi-uncovered'))))
    expect(plan.outcome.view.line).toBe('No policy covers Ravi Menon on AWS Console')
  })

  it("Emily Carter's score of 86 is kept through Run, and decides", () => {
    const form = asRun(formOf(caseOf('emily-86')))
    expect(form.risk).toBe('86')
    const plan = planOf(form)
    expect(plan.outcome.ruleLine).toContain('Score 86 · Deny')
    expect(plan.outcome.ruleLine).not.toMatch(/Low|Medium|High/)
  })

  it('Rahul Verma at 48 says "Score 48 · Ask for MFA", never a level', () => {
    const plan = planOf(asRun(formOf(caseOf('rahul-48'))))
    expect(plan.outcome.ruleLine).toContain('Score 48 · Ask for MFA')
    expect(plan.outcome.ruleLine).not.toMatch(/Low|Medium|High/)
  })
})

describe('check agree: every view a phase offers draws something the page has', () => {
  const PHASES: readonly CheckPhase[] = [1, 2, 3]
  const HOSTS: readonly string[] = ['cases', 'aruna-door', 'week']
  const LAYOUT_IDS = RUN_LAYOUTS.map((l) => l.value)
  const VIEW_IDS = Object.keys(PHASE_VIEWS)

  /* Basics offers no view or lens: it draws what it ran. */
  const viewsOf = (p: CheckPhase): readonly CheckView[] => (viewsFor(p).length > 0 ? viewsFor(p) : ['answer'])
  const lensesOf = (p: CheckPhase): readonly CheckLens[] => (lensesFor(p).length > 0 ? lensesFor(p) : [defaultLens(p)])
  const targets: { said: string; target: CheckTarget }[] = PHASES.flatMap((p) =>
    viewsOf(p).flatMap((v) => lensesOf(p).flatMap((l) => [false, true].map((ran) => ({ said: `phase ${p} · ${v} · ${l} · ${ran ? 'ran' : 'not run'}`, target: targetOf(p, v, l, ran) })))),
  )

  it('draws one thing per target: a phase view, a canvas or a host view', () => {
    for (const { said, target } of targets) {
      const drawn = [target.phaseView, target.layout, target.host].filter((x) => x !== undefined)
      expect(drawn.length, said).toBeLessThanOrEqual(1)
      if (target.phaseView) expect(VIEW_IDS, said).toContain(target.phaseView)
      if (target.layout) {
        expect(LAYOUT_IDS, said).toContain(target.layout)
        expect(target.layout, said).not.toBe('column')
      }
      if (target.host) expect(HOSTS, said).toContain(target.host)
    }
  })

  it('draws Basics after a run, and nothing before it', () => {
    expect(targetOf(1, 'answer', defaultLens(1), true)).toEqual({ phaseView: 'basics' })
    expect(targetOf(1, 'answer', defaultLens(1), false)).toEqual({})
  })

  it('reaches every phase view, and each loads only when drawn', () => {
    const reached = new Set(targets.map((t) => t.target.phaseView).filter((x) => x !== undefined))
    /* The slim simulator (7 Dec) draws its brief over Steps, so the Brief phase view is kept but not reached on Design. */
    expect([...reached].sort()).toEqual([...VIEW_IDS].filter((id) => !(SIMULATOR_SLIM && id === 'brief')).sort())
    for (const id of VIEW_IDS) expect(PHASE_VIEWS[id as keyof typeof PHASE_VIEWS].$$typeof, id).toBe(Symbol.for('react.lazy'))
  })

  it('keeps All in to what Explore does not draw: Aruna, everyone at once and the week (round 1, J1)', () => {
    const drawnIn = (p: CheckPhase) => new Set(targets.filter((t) => t.said.startsWith(`phase ${p} `)).map((t) => JSON.stringify(t.target)))
    const allIn = drawnIn(3)
    const explore = drawnIn(2)
    expect([...allIn].sort()).toEqual(
      [{ host: 'aruna-door' }, { layout: 'jarvis' }, { phaseView: 'everyone' }, { host: 'week' }].map((t) => JSON.stringify(t)).sort(),
    )
    for (const t of allIn) expect(explore.has(t), t).toBe(false)
    /* One lens, so the page draws no lens switch for All in. */
    expect(lensesFor(3)).toEqual(['aruna'])
    expect(pageSrc).toContain('lensesFor(checkPhase).length > 1 ?')
  })

  it('gives every lens a canvas the page has', () => {
    for (const layout of Object.values(LENS_LAYOUT)) {
      expect(LAYOUT_IDS).toContain(layout)
      expect(layout).not.toBe('column')
    }
  })

  /* The file each drawn thing comes from (TryJourney's LAYOUTS, phase-views.ts, the host's three views). */
  const SOURCES = import.meta.glob<string>(['./layouts/*Layout.tsx', './views/*.tsx', '!./views/*.test.tsx'], { query: '?raw', import: 'default', eager: true })
  const FILE_OF: Record<string, string> = {
    focus2: './layouts/Focus2Layout.tsx',
    tree: './layouts/TreeLayout.tsx',
    depth: './layouts/DepthLayout.tsx',
    directions: './layouts/DirectionsLayout.tsx',
    jarvis: './layouts/JarvisLayout.tsx',
    basics: './views/BasicsView.tsx',
    brief: './views/BriefView.tsx',
    zones: './views/ZonesView.tsx',
    devices: './views/DevicesView.tsx',
    everyone: './views/EveryoneView.tsx',
    cases: './views/CaseShelf.tsx',
    'aruna-door': './views/ArunaDoor.tsx',
    week: './views/WeekView.tsx',
  }

  it('keeps the why panel open only beside what draws into it, under reduced motion too (spec 14.1.8)', () => {
    for (const { said, target } of targets) {
      const drawn = target.layout ?? target.phaseView ?? target.host
      const src = drawn === undefined ? '' : SOURCES[FILE_OF[drawn]]
      expect(src, `${said}: no source for ${drawn}`).toBeDefined()
      /* Into the panel means a portal into `why.slot`, as Focus2Layout and BriefView draw the why there. */
      expect(drawsWhy(target), said).toBe(/createPortal\([^;]*?\bwhy\.slot\)/.test(src))
    }
    expect(drawsWhy({ layout: 'focus2' })).toBe(true)
    expect(drawsWhy({ phaseView: 'brief' })).toBe(true)
    for (const layout of ['tree', 'depth', 'directions', 'jarvis'] as const) expect(drawsWhy({ layout }), layout).toBe(false)
    expect(pageSrc).toContain('const whyless = !!target && !drawsWhy(target)')
    expect(pageSrc).toContain("if (whyless && panel === 'why') setPanel(null)")
  })
})

describe("check agree: Aruna's film, one take per change of stage", () => {
  it('starts the film again for a change that comes while one plays, never turning the stage under its tail', () => {
    const film = pageSrc.slice(pageSrc.indexOf('const withFilm = '), pageSrc.indexOf('const replayRun = '))
    expect(film).toContain('setFilmTake((n) => n + 1)')
    expect(film.indexOf('setFilmTake((n) => n + 1)')).toBeGreaterThan(film.indexOf('if (reduced) {'))
    expect(pageSrc).toContain('<JarvisTransition key={filmTake} phase={jarvisPhase} stage={jarvisCover} />')
    /* Aruna's own button keeps one take: toggleJarvis never counts one. */
    const own = pageSrc.slice(pageSrc.indexOf('const toggleJarvis = '), pageSrc.indexOf('// --- The panel'))
    expect(own).not.toContain('setFilmTake')
  })

  it('lands a change between her dark stage and the light one under the film, with no crossfade of its own (round 1, J1)', () => {
    /* A crossfade started in the frame the ground turned kept the stage's root on Aruna's ground: Focus's fold pill
       drew her warm black on the light stage after Explore → All in → Explore. The film is that change's motion. */
    const fade = pageSrc.slice(pageSrc.indexOf('const stageKey = '), pageSrc.indexOf("/* The tables' doors"))
    expect(fade).toContain('const stageAruna = !!target && arunaOf(target)')
    expect(fade).toContain('const stageShown = useRef({ key: stageKey, aruna: stageAruna })')
    expect(fade).toContain('if (!CHECK_PHASES || reduced || (was.aruna !== stageAruna && !quick)) return')
    expect(fade.indexOf('was.aruna !== stageAruna')).toBeLessThan(fade.indexOf('animate(el, { opacity: [0, 1] }'))
    expect(fade).toContain('}, [stageKey, stageAruna, reduced])')
    /* A change of phase goes through the film (or lands at once under reduced motion); a view switch inside All in that
       turns the ground takes the quick crossfade instead (turnQuick), so none is left without motion. */
    expect(pageSrc).toContain('const film = phaseChange || (toDark && !arunaMet.current)')
    expect(pageSrc).toMatch(/if \(film\) withFilm\(toDark, land\)\s+else turnQuick\(toDark, land\)/)
  })
})

describe('check agree: the page keeps the break-in attempt', () => {
  it('passes breakIn through to every view, and never blanks it', () => {
    expect(pageSrc).toContain('breakIn={breakIn}')
    expect(pageSrc).not.toContain('breakIn={null}')
  })
})
