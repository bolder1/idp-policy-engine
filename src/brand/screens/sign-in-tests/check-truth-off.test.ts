import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

/* The Design line keeps the blacklist seed on, so kavya-denied is still refused; CHECK_TRUTH off is what Dev handoff and
   Tester run (rollout `checkTruth: ['design']`). With no mock at all the seed is off too, and this would prove nothing. */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
vi.mock('../../check-truth', () => ({ CHECK_TRUTH: false }))

import { CHECK_TRUTH } from '../../check-truth'
import { FALLBACK_NAME } from '../../data'
import { NO_POLICY_LINE } from '../../no-global-default'
import type { NameLookup } from '../predicate-prose'
import { resolveSignIn } from '../tenant-resolver'
import { lastRowWordOf } from '../testing/evidence'
import { rowsRead } from '../testing/rows-read'
import { factsOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseForm } from './check-cases'
import { designEnv, designTenant } from './check-fixture'
import { engineRun, type EngineRun } from './engine-run'
import { answer, plain, type Answer, type AskProps } from './layouts/assistant/intents'
import type { WhatIf } from './layouts/assistant/what-if'
import { refusalShown, refusalView, runCards, runGroups, runLink, wordText } from './layouts/board-run-model'
import { evidenceOf, howStepsOf } from './layouts/brief-evidence'
import { briefOf, type BriefInput } from './layouts/brief-model'
import { HowPanel } from './layouts/brief-panel'
import { plainOf, textOf } from './layouts/brief-text'
import { outcomeHead, outcomeView, policyHead, refusalHead, ruleHead, ruleRowState, ruleShown } from './layouts/classic2-model'
import { oneHead } from './layouts/classic2-one-model'
import { PREVIEW_NOTE, noteOf } from './layouts/focus2-faq'

const T = designTenant()
const ENV = designEnv(T)

function run(id: string): { plan: EngineRun; res: ReturnType<typeof resolveSignIn> } {
  const c = CHECK_CASES.find((x) => x.id === id)
  const form = c ? caseForm(c, T.savedSignIns, T.zones) : null
  if (!form) throw new Error(`no form for ${id}`)
  const { facts } = factsOf(form, T.zones)
  const res = resolveSignIn(T.policies, facts, ENV)
  const rows = rowsRead(T.policies, null, form.appId, { zones: T.zones, fingerprints: T.fingerprints })
  return { res, plan: engineRun({ res, policies: T.policies, form, facts, env: ENV, ctx: { people: T.directory.people, apps: T.apps, zones: T.zones, rows } }) }
}
const done = (plan: EngineRun): number => plan.steps.length - 1
const policyOf = (plan: EngineRun) => T.policies.find((p) => p.id === plan.decider?.id) ?? null
const resolve: NameLookup = () => undefined
const ASK: AskProps = { asGroup: null, screens: [] }
const input = (person: string, app: string): BriefInput => ({ person, first: person.split(' ')[0] ?? person, app, via: null, second: '', name: person, groups: [], appId: null, facts: [] })

describe('check truth off: every line but Design reads as today', () => {
  it('the flag is off and the zone still refuses kavya-denied', () => {
    expect(CHECK_TRUTH).toBe(false)
    const { res } = run('kavya-denied')
    expect(res.trace?.blacklist?.zoneName).toBe('Corporate offices')
  })

  it("T1's landing row reads today's fallback words, with no refusal on the run", () => {
    const { plan, res } = run('kavya-denied')
    const land = plan.landing !== null ? plan.rules[plan.landing] : undefined
    expect(land?.index).toBeNull()
    expect(land?.name).toBe(FALLBACK_NAME)
    expect(land?.detail).toBeUndefined()
    expect(plan.blacklist).toBeUndefined()
    expect(plan.personName).toBeUndefined()
    expect(plan.outcome.ruleLine).toBe(FALLBACK_NAME)
    expect(lastRowWordOf(res.trace ?? null)).toEqual({ word: 'Matched', state: 'pass' })
  })

  it('the words built on the run stay as today', () => {
    const { plan } = run('kavya-denied')
    const s = done(plan)
    const inp = input('Kavya Menon', plan.appName)
    const text = textOf(plan, inp, briefOf(plan, inp))
    expect(plainOf(text.reply.rest)).toBe('access is denied')
    expect(ruleHead(plan, plan.landing, s).title).toBe(FALLBACK_NAME)
    expect(ruleRowState(plan.rules[plan.landing ?? 0], s, true).word).toBe('Matches')
    expect(refusalHead(plan)).toBeNull()
    const view = outcomeView(plan, [])
    expect(view.refusal).toBeUndefined()
    expect(outcomeHead(plan, view).meta?.text).toBe('Decided by the last rule')
    expect(view.open).toEqual({ policyId: plan.outcome.policyId, ruleId: plan.rules[plan.landing ?? 0].id })
    expect(outcomeHead(plan, { ...view, tone: 'depends', decision: null, needs: ['IP address'] }).meta?.text).toBe('IP address not stated')
    expect(plain(answer('ask:why', plan, ASK).sentence)).toContain('Nothing else matched')
  })

  it("board-run draws no refusal card, no tail from the first, and the last row decides", () => {
    const { plan } = run('kavya-denied')
    const s = done(plan)
    const n = plan.rules.length
    expect(refusalView(plan)).toBeNull()
    expect(refusalShown(plan, s)).toBe(false)
    expect(runGroups(plan, policyOf(plan), { person: 'Kavya Menon', resolve })).toEqual([])
    const last = runCards(plan, policyOf(plan), s, { asGroup: false, lock: false })[n - 1]
    expect(last.decided).toBe(true)
    expect(wordText(last.word)).toBe('Matches · no rule above matched')
    expect(runLink(plan, n, s, false)).toBe('taken')
  })

  it('ravi-uncovered keeps the stand-in line, and rahul-48 the level', () => {
    const ravi = run('ravi-uncovered').plan
    expect(ravi.outcome.view.line).toBe(NO_POLICY_LINE)
    expect(policyHead(ravi, done(ravi), 'Ravi Menon')).toMatchObject({ kind: 'applies', title: 'No policy' })
    expect(oneHead(ravi, done(ravi)).title).toBe(ravi.decider?.name)
    /* Today's rule card is the stand-in's last row, and its outcome is decided by it. */
    const shown = ruleShown(ravi, done(ravi), true)
    expect(shown).toBe(ravi.landing)
    expect(ruleHead(ravi, shown, done(ravi))).toMatchObject({ kicker: 'Last rule', title: FALLBACK_NAME })
    const view = outcomeView(ravi, [])
    expect(view.open).toEqual({ policyId: 'no-policy', ruleId: ravi.rules[ravi.landing ?? 0].id })
    expect(outcomeHead(ravi, view).meta?.text).toBe('Decided by the last rule')
    const arun = run('arun-tor').plan
    expect(arun.steps[arun.at.outcome]).toMatchObject({ kind: 'outcome', text: 'Depends' })
    const rahul = run('rahul-48').plan
    expect(rahul.outcome.ruleLine).toContain('Medium risk')
    expect(rahul.outcome.stepUp).toBeUndefined()
    const decided = runCards(rahul, policyOf(rahul), done(rahul), { asGroup: false, lock: false }).find((c) => c.decided)
    expect(wordText(decided?.word ?? null)).not.toContain('Score 48')
    expect(decided?.describe).toContain(', then ')
  })

  it('the panel and the answers keep the preview note and the old heading', () => {
    expect(noteOf({ kind: 'what-if', actions: [] } as unknown as Answer)).toBe(PREVIEW_NOTE)
    const { plan } = run('rahul-48')
    const inp = input('Rahul Verma', plan.appName)
    const ev = evidenceOf(plan, briefOf(plan, inp), { first: 'Rahul', asGroup: null, name: 'Rahul Verma', groups: [], via: null, appName: plan.appName, screens: [] })
    const noop = () => {}
    const whatIf = { key: 'device', label: 'Device', tone: 'negative', words: 'Deny', source: '', patch: {}, field: 'device', value: 'Android 12 phone' } as unknown as WhatIf
    const html = renderToStaticMarkup(
      createElement(HowPanel, {
        ev,
        steps: howStepsOf(ev),
        first: 'Rahul',
        appName: plan.appName,
        appId: null,
        who: 'Rahul Verma',
        asGroup: false,
        facts: [],
        tone: 'positive',
        lit: null,
        pinned: null,
        onHot: noop,
        onPin: noop,
        onClose: noop,
        id: 'how',
        screens: [],
        reduced: true,
        also: null,
        whatIfs: [whatIf],
        expected: null,
        weaker: null,
        breakIn: null,
        onOpenPolicy: noop,
        onOpenRule: noop,
        onAdd: noop,
        inline: true,
      }),
    )
    expect(html).toContain('How the engine got there')
    expect(html).toContain(PREVIEW_NOTE)
  })
})
