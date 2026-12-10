import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
/* The folds below are Phase 2's (test-phase.ts): Phase 1 shows the answer alone. */
vi.mock('./test-phase', async (o) => ({ ...(await o<typeof import('./test-phase')>()), useTestPhase: () => [2, () => {}] }))

import { StartTest } from './StartTest'
import { DECISION_WORDS } from '../../decision-words'
import { showcaseTenant } from '../../fixtures'
import { BrandProvider } from '../../store'
import { emptyDraft, forRun, withDefaults } from '../sign-in-tests/sign-in-card'
import { envOf } from '../tenant-resolver'
import { rowsRead } from '../testing/rows-read'
import { TestingSessionProvider } from '../testing/session'
import { originPatch } from '../testing/sign-in-form'
import { BoardBarActions } from './BoardBar'
import { BoardCheck } from './BoardCheck'
import { BoardCheckRun } from './BoardCheckRun'
import { CheckBoardResultBody, CheckBoardResultFoot, CheckRunningBody, CheckRunningFoot } from './CheckBoardResult'
import { resultModel } from './check-board-result-model'
import { boardTimeline } from './board-check-run'
import { CHECK_ON_BOARD, basicCheckRun, walkable } from './check-basic'
import { TEST_SIGN_IN_GATE } from './test-availability'
import css from './check-on-board.css?raw'
import runSrc from './BoardCheckRun.tsx?raw'
import resultSrc from './CheckBoardResult.tsx?raw'
import builderSrc from './BoardBuilder.tsx?raw'
import checkSrc from './BoardCheck.tsx?raw'

/* Test sign-in on the board (rollout.ts `checkOnBoard`, Design line): static markup only. The form opens in the
   right-hand slider (TryPanel, as the rule panel opens) over a test-mode ground; the run is drawn on the draft's own
   cards under the builder's start pill; the slider then holds the result: the hero, the reason folded, no orange.
   Nothing clicks here: the browser walk does that. */

const t = showcaseTenant()
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const aws = t.policies.find((p) => p.id === 'sc-aws-engineering')!
const noop = () => {}

const slack = t.policies.find((p) => p.id === 'sc-slack-everyone')!
const first = t.directory.people[0].id

/* who on Slack (this draft decides: the board walk), or Devon from home on AWS (a refusal). */
function runFor(who: 'first' | 'devon') {
  const [p, personId, appId, home] = who === 'first' ? [slack, first, 'slack', false] : [aws, 'devon', 'aws', true]
  const rows = rowsRead(t.policies, p, appId, lib)
  const form = forRun(withDefaults({ ...emptyDraft('2026-12-06', '09:30'), personId, appId, ...originPatch(home ? 'home' : 'office') }, rows, home ? ['address'] : [], '2026-12-06', '09:30'), rows)
  return basicCheckRun(p, p, form, {
    policies: t.policies,
    zones: t.zones,
    env,
    users: t.directory.people,
    groups: t.groups,
    methods: t.methods,
    defaultMethodId: undefined,
    ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows },
  })
}

const wrap = (node: React.ReactNode) =>
  renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>{node}</TestingSessionProvider>
    </BrandProvider>,
  )

const brandButtons = (html: string) => (html.match(/bx-btn--brand/g) ?? []).length
const count = (html: string, text: string) => html.split(text).length - 1

const signInOf = (ran: ReturnType<typeof runFor>) => ({ who: ran.result.see.who, appId: ran.result.see.appId, appName: ran.result.see.appName })

const runHtml = (who: 'first' | 'devon', hold?: number, editing = false) => {
  const ran = runFor(who)
  return wrap(
    <BoardCheckRun
      plan={ran.plan}
      walked={ran.walked}
      runKey={1}
      reduced={hold === undefined}
      skipped={false}
      pinned={null}
      panelOpen={false}
      onLanded={noop}
      signIn={signInOf(ran)}
      onChange={noop}
      editing={editing}
      onPin={noop}
      hold={hold}
    />,
  )
}

const resultHtml = (who: 'first' | 'devon', walkedOverride?: boolean) => {
  const ran = runFor(who)
  const walked = walkedOverride ?? walkable(ran.plan, ran.walked.id)
  return wrap(
    <>
      <CheckBoardResultBody result={ran.result} plan={ran.plan} walked={walked} reduced pinned={null} onPin={noop} />
      <CheckBoardResultFoot onRunAgain={noop} onChange={walked ? undefined : noop} />
    </>,
  )
}

describe('Test sign-in on the board, Design line', () => {
  it('is on for Design, with its availability gate', () => {
    expect(CHECK_ON_BOARD).toBe(true)
    expect(TEST_SIGN_IN_GATE).toBe(true)
  })

  it('opens the form in the right-hand slider, never a centred popup, with Run its one orange press', () => {
    const html = wrap(<BoardCheck saved={slack} draft={slack} kept={{ current: null }} onClose={noop} onPhase={noop} />)
    expect(html).toContain('bcr-slider')
    expect(html).toContain('bb__insp sit-panel')
    expect(html).not.toContain('role="dialog"')
    expect(html).not.toContain('aria-modal')
    expect(html).not.toContain('bcr-pop')
    expect(brandButtons(html)).toBe(1)
    expect(html).toContain('>Run<')
    expect(html).not.toMatch(/log ?in/i)
  })

  it('frames the canvas in test mode (Graphite): a thin neutral frame under everything, no tag, never orange or blue', () => {
    const html = wrap(<BoardCheck saved={slack} draft={slack} kept={{ current: null }} onClose={noop} onPhase={noop} />)
    expect(html).toMatch(/class="bcr-ground is-graphite"[^>]*aria-hidden="true"/)
    expect(html).not.toContain('bcr-ground__tag')
    const at = css.indexOf('.bb > .bcr-ground.is-graphite {')
    const ground = css.slice(at, css.indexOf('}', at))
    expect(ground).toContain('--border-default')
    expect(ground).not.toMatch(/--brand|--accent/)
  })

  it('walks the draft on its own cards under the start pill: the sign-in, a pencil, quiet progress, and no status box', () => {
    const ran = runFor('first')
    expect(walkable(ran.plan, slack.id)).toBe(true)
    const tl = boardTimeline(ran.plan)
    const mid = tl.from + Math.max(1, Math.floor((tl.to - tl.from) / 2))
    const html = runHtml('first', mid)
    expect(html).toContain('bcr is-graphite is-play')
    expect(html).toContain('bcr__testhead')
    /* A static heading (owner, 7 Dec 2026: "a generic one with a heading… make it static"): the surface's name, then
       where the run is. */
    /* Design (rollout `runInTestFlag`, owner 10 Dec 2026): the head is the sign-in, one static line; what the run is
       doing is said in the Test mode tag (run-line.ts), so the head has no moving line and no progress bar. */
    expect(html).toContain('bcr__testhead is-static')
    expect(html).toMatch(/A sign-in from <b class="bb__start__at">[^<]+<\/b> arrives at/)
    expect(html).not.toContain('bcr__testhead__now')
    /* Change sign-in is the slider's foot now, not the pill's (owner, 7 Dec 2026). */
    expect(html).not.toContain('aria-label="Change sign-in"')
    expect(html).not.toContain('bcr__progress')
    expect(html).not.toContain('bcr__status')
    expect(html).not.toContain('bcr__step')
    /* Skip is the slider's while the run plays, not the board's. */
    expect(html).not.toContain('>Skip<')
    expect(html).toContain('bcr__band')
    expect(html).toContain('is-run')
    expect(brandButtons(html)).toBe(0)
  })

  it('lands on the deciding card; the pill never repeats the decision', () => {
    const ran = runFor('first')
    const html = runHtml('first')
    expect(html).toContain('is-landed')
    expect(html).toContain('is-r-decided')
    expect(html).toMatch(/data-bcr-mark="pass"/)
    expect(html).toContain('bcr__val')
    expect(html).not.toContain('bcr__progress')
    const verdict = ran.plan.outcome.decision ? DECISION_WORDS[ran.plan.outcome.decision] : ''
    /* What shows on the pill (the screen-reader status still says the outcome once). */
    const pill = html.slice(html.indexOf('bcr__head'), html.indexOf('u-sr-only', html.indexOf('bcr__head')))
    expect(pill).not.toContain('Decided by rule')
    expect(verdict).not.toBe('')
    expect(pill).not.toContain(verdict)
    expect(brandButtons(html)).toBe(0)
  })

  it('marks the pill while its form is open in the slider again', () => {
    const html = runHtml('first', undefined, true)
    expect(html).toContain('bcr__testhead is-static is-editing')
  })

  it('keeps Change sign-in in the landed foot beside Run again', () => {
    const html = wrap(<CheckBoardResultFoot onRunAgain={noop} onChange={noop} />)
    expect(html).toContain('>Change sign-in<')
    expect(html).toContain('>Run again<')
    /* Both secondary, Change sign-in after Run again (owner, 8 Dec 2026: "make both buttons the same, no need for an orange
       button here"). */
    expect(brandButtons(html)).toBe(0)
    expect(html.indexOf('>Run again<')).toBeLessThan(html.indexOf('>Change sign-in<'))
  })

  it('holds a running state in the slider: a skeleton with no words, and Skip', () => {
    const ran = runFor('first')
    const html = wrap(
      <>
        <CheckRunningBody reduced={false} plan={ran.plan} see={ran.result.see} />
        <CheckRunningFoot onSkip={noop} skipRef={{ current: null }} />
      </>,
    )
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('bcrp__skel')
    expect(html).not.toContain('Checking the sign-in')
    expect(html).toContain('bcrp__skline')
    expect(html).toContain('>Skip<')
    expect(brandButtons(html)).toBe(0)
  })

  it('makes the result the hero: the decision in its tone, person → app, the deciding rule as one line', () => {
    const ran = runFor('first')
    const html = resultHtml('first')
    expect(html).toContain('bcrp__hero')
    expect(html).toMatch(/bcrp__body is-(positive|negative|notice)/)
    expect(html).toContain('bcrp__verdict')
    expect(html).toContain('bcrp__cite')
    expect(html).toMatch(/class="bcrp__no">\d+</)
    expect(brandButtons(html)).toBe(0)
    /* Each fact once: the person, the app and the rule are said in the hero only. */
    const m = resultModel(ran.result, ran.plan, true)
    expect(count(html, `>${ran.result.see.who}<`)).toBe(1)
    expect(count(html, `>${ran.result.see.appName}<`)).toBe(1)
    const name = /^Rule \d+ · (.*)$/.exec(m.rule.text)?.[1] ?? m.rule.text
    expect(count(html, `>${name}<`)).toBe(1)
    /* The board shows the rules not reached and the rules passed: no list here. */
    expect(html).not.toContain('Not reached')
    expect(html).not.toContain('bcrp__misses')
    expect(html).not.toMatch(/\b(AI|assistant|gauntlet|blast radius|rehearse)\b/i)
    expect(html).not.toMatch(/log ?in/i)
  })

  it('folds the reason behind one control, open by default and wired for keyboard and screen readers', () => {
    const html = resultHtml('first')
    expect(count(html, 'bcrp__fold')).toBe(1)
    expect(html).toContain('Why this result')
    expect(html).toMatch(/class="bcrp__fold" aria-expanded="true" aria-controls="bcrp-why-list"/)
    expect(html).toContain('bcrp__line')
  })

  it('builds the reason from the run only: the count, each condition with both values and a mark, then the Then', () => {
    const ran = runFor('first')
    const m = resultModel(ran.result, ran.plan, true)
    const conds = m.lines.filter((l) => l.kind === 'cond')
    expect(conds.length).toBeGreaterThan(0)
    for (const l of conds) {
      if (l.kind !== 'cond') continue
      expect(l.row.word).not.toBe('')
      expect(l.row.value).not.toBe('')
      expect(['pass', 'fail', 'unknown']).toContain(l.row.status)
    }
    /* The rows are the engine's own, in its order. */
    const land = ran.plan.rules[ran.plan.landing ?? 0]
    expect(conds.map((l) => (l.kind === 'cond' ? l.row.key : ''))).toEqual(land.checks.slice(0, land.checked || land.checks.length).map((c) => c.key))
    const kinds = m.lines.map((l) => l.kind)
    if (kinds.includes('then')) expect(kinds.at(-1)).toBe('then')
    if (kinds.includes('above')) expect(kinds[0]).toBe('above')
    expect(m.lines.filter((l) => l.kind === 'above').length).toBeLessThanOrEqual(1)
  })

  it('keeps Run again in the foot, and Change sign-in only where there is no pill', () => {
    const walked = resultHtml('first')
    expect(walked).toContain('Run again')
    expect(walked).not.toContain('Change sign-in')
    const notWalked = resultHtml('first', false)
    expect(notWalked).toContain('Change sign-in')
    expect(notWalked).toContain('Run again')
  })

  it('details a refusal in its tone, with no orange', () => {
    const html = resultHtml('devon')
    expect(brandButtons(html)).toBe(0)
    expect(html).toContain('bcrp__body is-negative')
  })

  it('keeps its sheet scoped, on tokens, and off Motion transforms', () => {
    for (const sel of css.replace(/\/\*[\s\S]*?\*\//g, '').match(/^[^@\s{}][^{}]*\{/gm) ?? []) {
      if (/^\s*(from|to|\d+%)\s*\{/.test(sel)) continue
      expect(sel, sel).toMatch(/^\.bcr|^\.bb\.is-board-run|^\.bb\.is-run-glow \.bcr|^\.bb > \.bcr|^\.bbchk-seebanner|^\.bbchk-seemodal/)
    }
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    /* Orange only as one stop in a ring's turning gradient (owner 9 Dec 2026, runGlow / testButtonRing: "blue-and-orange");
       never a fill, a border or a button. */
    expect(css.replace(/conic-gradient\([^;]*;/g, '')).not.toMatch(/var\(--brand/)
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/\btransform\s*:/)
    expect(css).toContain('prefers-reduced-motion')
    /* No scrollbar shows in the run or the slider; both still scroll. */
    expect(css).toMatch(/\.bb > \.bcr \{[^}]*scrollbar-width: none/)
    expect(css).toMatch(/\.bcr-slider \.bb__inspbody \{[^}]*scrollbar-width: none/)
    for (const src of [runSrc, resultSrc, checkSrc]) {
      expect(src).not.toMatch(/style=\{\{[^}]*transform/)
      expect(src).toContain('reduced')
      expect(src).toContain("import './check-on-board.css'")
    }
    expect(checkSrc).toContain('useReducedMotion()')
  })
})

describe('Test sign-in on the board, wiring', () => {
  it('mounts the slider flow only behind the flag, and the side panel otherwise', () => {
    expect(builderSrc).toContain('basicOn && CHECK_ON_BOARD')
    expect(builderSrc).toMatch(/!CHECK_ON_BOARD/)
    /* The slider takes the rule panel's width and grip. */
    expect(builderSrc).toContain('CHECK_ON_BOARD ? inspW')
    expect(builderSrc).toContain('(CHECK_ON_BOARD && basicOn)')
  })

  it('gates Test sign-in on the policy being whole and saved', () => {
    expect(builderSrc).toContain('testAvailability({')
    expect(builderSrc).toContain('testOff={testOff}')
    expect(builderSrc).toMatch(/if \(testOff && !testOn && !basicOn\) return/)
    expect(builderSrc).toMatch(/if \(testOff && basicOn\) closeRef\.current\(\)/)
  })

  /* Design (rollout `testCardOnCanvas`, owner 10 Dec 2026): Test sign-in moved from the bar to the canvas's start line. */
  it('has Test sign-in in the bar again; the kept start line button says why it cannot run yet, as its title', () => {
    const bar = renderToStaticMarkup(
      <BrandProvider>
        <BoardBarActions reading={false} onRead={noop} testing={false} canTest offerTest onTest={noop} testOff={null} toPublish unsaved canDiscard blockers={0} saveBlocked={false} onSaveDraft={noop} onDiscard={noop} onSave={noop} />
      </BrandProvider>,
    )
    /* The start-line button is off (owner, 10 Dec 2026): Test sign-in is back in the bar. */
    expect(bar).toContain('Test sign-in<')
    const card = (blocked?: string) => renderToStaticMarkup(<StartTest onTest={noop} blocked={blocked} btnRef={{ current: null }} />)
    const off = card('Save rule 2 to test a sign-in')
    expect(off).toContain('class="bbst"')
    expect(off).toContain('aria-disabled="true"')
    expect(off).toContain('title="Save rule 2 to test a sign-in"')
    const on = card()
    expect(on).not.toContain('aria-disabled')
    expect(on).toContain('title="Test sign-in (T)"')
    expect(on).toContain('aria-keyshortcuts="T"')
    expect(on).toContain('data-tour="try-sign-in"')
  })
})
