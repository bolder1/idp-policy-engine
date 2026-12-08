import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

/* The Design line turns CHECK_TRUTH on (rollout `checkTruth: ['design']`), and with it the blacklist seed kavya-denied needs. */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import { CHECK_TRUTH } from '../../check-truth'
import { BrandProvider } from '../../store'
import { resolveSignIn } from '../tenant-resolver'
import { rowsRead } from '../testing/rows-read'
import { TestingSessionProvider } from '../testing/session'
import { factsOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseForm } from './check-cases'
import { designEnv, designTenant } from './check-fixture'
import { CheckVersionOverride } from './check-version'
import { blacklistWords, engineRun } from './engine-run'
import { refusalShown } from './layouts/board-run-model'
import { arrivals } from './layouts/classic2-model'
import Focus2Layout from './layouts/Focus2Layout'
import type { RunLayoutProps } from './layouts/types'

/* -----------------------------------------------------------------------------
   CHECK TRUTH, DRAWN (WP1): kavya-denied on Check access v3, painted as the page paints it (static markup, the run
   playing). The refusal's own card stands under the policy's head, ahead of Board's cards: the outcome piece in its
   deny state, its head the zone's. The camera follows it until the outcome card is out, then the outcome card alone.
   -------------------------------------------------------------------------- */

const T = designTenant()
const ENV = designEnv(T)
const DENIED_ADDRESS = '203.0.113.66'
const noop = () => {}

function refused(id = 'kavya-denied'): RunLayoutProps {
  const c = CHECK_CASES.find((x) => x.id === id)
  const form = c ? caseForm(c, T.savedSignIns, T.zones) : null
  if (!form) throw new Error(`no form for ${id}`)
  const { facts } = factsOf(form, T.zones)
  const res = resolveSignIn(T.policies, facts, ENV)
  const rows = rowsRead(T.policies, null, form.appId, { zones: T.zones, fingerprints: T.fingerprints })
  const plan = engineRun({ res, policies: T.policies, form, facts, env: ENV, ctx: { people: T.directory.people, apps: T.apps, zones: T.zones, rows } })
  return {
    plan,
    s: plan.steps.length - 1,
    running: true,
    animate: false,
    reduced: true,
    jumped: false,
    runKey: 1,
    form,
    rows,
    asGroup: null,
    start: <div className="test-start" />,
    answer: <div className="test-answer" />,
    screens: [],
    columns: [],
    changed: null,
    expected: null,
    weaker: null,
    onPressPerson: noop,
    onAdd: noop,
    onOpenPolicy: noop,
    onOpenRule: noop,
    onAsGroup: noop,
  }
}

const draw = (p: RunLayoutProps): string =>
  renderToStaticMarkup(
    <CheckVersionOverride.Provider value="v3">
      <BrandProvider>
        <TestingSessionProvider>
          <Focus2Layout {...p} />
        </TestingSessionProvider>
      </BrandProvider>
    </CheckVersionOverride.Provider>,
  )

/** The refusal's own card: from its wrapper to Board's stage, which follows it. */
function refusalOf(html: string): string {
  const at = html.indexOf('class="bbr__refusal"')
  if (at < 0) return ''
  const stage = html.indexOf('class="bb__stage', at)
  return html.slice(at, stage > at ? stage : undefined)
}
/** The outcome card at the chain's end, to the end of the page. */
function outOf(html: string): string {
  const at = html.indexOf('class="bbr__out"')
  return at < 0 ? '' : html.slice(at)
}
const count = (html: string, needle: string): number => html.split(needle).length - 1

const SETTLED = refused()
const OUT_AT = arrivals(SETTLED.plan).outcome
/* The step before the outcome card is out: the refusal stands, the outcome does not yet. */
const BEFORE_OUT: RunLayoutProps = { ...SETTLED, s: OUT_AT - 1 }

describe('check truth drawn: the refusal card on Check access v3', { timeout: 60_000 }, () => {
  it('is on for the Design line, and the run is refused by the zone', () => {
    expect(CHECK_TRUTH).toBe(true)
    expect(SETTLED.plan.blacklist?.zoneName).toBe('Corporate offices')
    expect(refusalShown(SETTLED.plan, BEFORE_OUT.s)).toBe(true)
  })

  it('stands ahead of Board\'s cards, the outcome piece in its deny state, the zone named and no address said', () => {
    const html = draw(SETTLED)
    const card = refusalOf(html)
    const w = blacklistWords('Corporate offices')
    expect(card).not.toBe('')
    expect(html.indexOf('class="bbr__refusal"')).toBeLessThan(html.indexOf('class="bb__stage'))
    expect(card).toContain('data-card="outcome"')
    expect(card).toContain('rl-c2__out')
    expect(card).toContain('is-deny')
    /* The card is the wrapper's own child, as board-run.css keys its edge (`.bbr__refusal > .bb__card…is-deny`). */
    expect(card).toMatch(/^class="bbr__refusal"[^>]*><div class="bb__card rl-c2__card[^"]*\bis-terminal rl-c2__out is-deny\b/)
    expect(card).toContain(w.name)
    expect(card).toContain(w.detail)
    expect(html).not.toContain(DENIED_ADDRESS)
  })

  it('is followed until the outcome card is out, then the outcome card alone', () => {
    const before = draw(BEFORE_OUT)
    expect(outOf(before)).toBe('')
    expect(count(refusalOf(before), 'data-follow')).toBe(1)
    const settled = draw(SETTLED)
    expect(count(refusalOf(settled), 'data-follow')).toBe(0)
    expect(count(outOf(settled), 'data-follow')).toBe(1)
    expect(count(settled, 'data-follow')).toBe(1)
  })

  it('folds every card under it into one tail that says it was denied before any rule (round 1 of 5 Dec)', () => {
    const html = draw({ ...SETTLED, running: false, jumped: true })
    const at = html.indexOf(' id="run-bbr-tail-btn"')
    expect(at).toBeGreaterThan(0)
    const btn = html.slice(at, html.indexOf('</button>', at))
    expect(btn).toContain('Not reached · denied before any rule')
    expect(btn).not.toContain('Nothing else matched')
  })
})

/* -----------------------------------------------------------------------------
   NO POLICY COVERS THE PERSON, DRAWN (round 1 of 5 Dec): ravi-uncovered on Check access v3. The stand-in decides and
   is never a policy to draw, so there is no Board — but never an empty canvas under the sentence: the application's own
   policy that doesn't cover him, then the Deny with the run's own line, joined by the connectors.
   -------------------------------------------------------------------------- */

const RAVI = refused('ravi-uncovered')

describe('check truth drawn: no policy covers Ravi Menon on Check access v3', { timeout: 60_000 }, () => {
  it('draws the application\'s policy under the sign-in, then the Deny — and no Board, since the stand-in has no rules', () => {
    expect(RAVI.plan.decider?.id).toBe('no-policy')
    const html = draw(RAVI)
    const pill = html.indexOf('class="bbr__pill"')
    const pol = html.indexOf('class="bbr__policy"')
    const out = html.indexOf('class="bbr__out is-standin"')
    expect(pill).toBeGreaterThan(0)
    expect(pol).toBeGreaterThan(pill)
    expect(out).toBeGreaterThan(pol)
    const policy = html.slice(pol, out)
    expect(policy).toContain('data-card="policy"')
    expect(policy).toContain('AWS access')
    expect(policy).toContain('Doesn&#x27;t cover Ravi Menon')
    const deny = html.slice(out)
    expect(deny).toContain('data-card="outcome"')
    /* The card is the wrapper's own child, as board-run.css keys its edge (`.bbr__out.is-standin > .bb__card…is-deny`). */
    expect(deny).toMatch(/^class="bbr__out is-standin"[^>]*><div class="bb__card rl-c2__card[^"]*\bis-terminal rl-c2__out is-deny\b/)
    expect(deny).toContain('No policy covers Ravi Menon on AWS Console')
    expect(html).not.toContain('class="bb__stage')
  })

  it('the camera follows the Deny once it is out', () => {
    const html = draw(RAVI)
    expect(count(html, 'data-follow')).toBe(1)
    expect(count(html.slice(html.indexOf('class="bbr__out is-standin"')), 'data-follow')).toBe(1)
  })

  it('before the stand-in decides there is no policy card yet; settled, its Details open the policy', () => {
    expect(draw({ ...RAVI, s: RAVI.plan.at.decides - 1 })).not.toContain('class="bbr__policy"')
    const settled = draw({ ...RAVI, running: false, jumped: true })
    const policy = settled.slice(settled.indexOf('class="bbr__policy"'), settled.indexOf('class="bbr__out is-standin"'))
    expect(policy).toMatch(/aria-label="(Details of|Open) AWS access"/)
  })
})
