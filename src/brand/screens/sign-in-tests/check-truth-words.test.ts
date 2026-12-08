import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

/* The Design line turns CHECK_TRUTH on (rollout `checkTruth: ['design']`), and with it the blacklist seed the cases need. */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import { CHECK_TRUTH } from '../../check-truth'
import { CANT_TELL } from '../../decision-words'
import type { NameLookup } from '../predicate-prose'
import { resolveSignIn } from '../tenant-resolver'
import { lastRowWordOf } from '../testing/evidence'
import { rowsRead } from '../testing/rows-read'
import { factsOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseForm, type CheckCase } from './check-cases'
import { designEnv, designTenant } from './check-fixture'
import { denyReasonOf } from './deny-reason'
import { blacklistWords, engineRun, noPolicyWords, stepUpSaid, type EngineRun } from './engine-run'
import { answer, narration, plain, type AskProps } from './layouts/assistant/intents'
import type { WhatIf } from './layouts/assistant/what-if'
import { RUN_DENIED_FIRST, RUN_NOT_REACHED, refusalShown, refusalView, runCards, runGroups, runLink, standInCards, standInShown, tailLabel, tailWords, wordText } from './layouts/board-run-model'
import { evidenceOf, howStepsOf } from './layouts/brief-evidence'
import { briefOf, stepUpBecause, stepUpBecauseWords, type BriefInput } from './layouts/brief-model'
import { HowPanel, type HowPanelProps } from './layouts/brief-panel'
import { plainOf, textOf } from './layouts/brief-text'
import { LAST_RULE, REFUSAL_KICKER, decidedByOnce, doesntCover, outcomeHead, outcomeView, policyHead, policyRows, refusalHead, ruleHead, ruleRowState, ruleShown, standInPolicy } from './layouts/classic2-model'
import { oneHead, oneReasonWords, oneRowWord, oneWhy } from './layouts/classic2-one-model'
import { momentsOf } from './layouts/explainer-model'
import { storyOf } from './layouts/explainer-words'
import { PREVIEW_NOTE, noteOf } from './layouts/focus2-faq'
import type { Answer } from './layouts/assistant/intents'

/* --- The Design tenant's cases, run as the page runs them --------------------------------------------------------- */

const T = designTenant()
const ENV = designEnv(T)
const DENIED_ADDRESS = '203.0.113.66'

interface Run {
  plan: EngineRun
  res: ReturnType<typeof resolveSignIn>
}

function runCase(c: CheckCase): Run {
  const form = caseForm(c, T.savedSignIns, T.zones)
  if (!form) throw new Error(`no form for ${c.id}`)
  const { facts } = factsOf(form, T.zones)
  const res = resolveSignIn(T.policies, facts, ENV)
  const rows = rowsRead(T.policies, null, form.appId, { zones: T.zones, fingerprints: T.fingerprints })
  const plan = engineRun({ res, policies: T.policies, form, facts, env: ENV, ctx: { people: T.directory.people, apps: T.apps, zones: T.zones, rows } })
  return { plan, res }
}

const caseOf = (id: string): CheckCase => {
  const c = CHECK_CASES.find((x) => x.id === id)
  if (!c) throw new Error(`no case ${id}`)
  return c
}
const run = (id: string): Run => runCase(caseOf(id))

/** The run settled: its last step. */
const done = (plan: EngineRun): number => plan.steps.length - 1
const landingOf = (plan: EngineRun) => (plan.landing !== null ? plan.rules[plan.landing] : undefined)
const policyOf = (plan: EngineRun) => T.policies.find((p) => p.id === plan.decider?.id) ?? null
const resolve: NameLookup = () => undefined

function briefInput(plan: EngineRun): BriefInput {
  const person = plan.personName ?? ''
  return { person, first: person.split(' ')[0] ?? person, app: plan.appName, via: null, second: '', name: person, groups: [], appId: null, facts: [] }
}
const ASK: AskProps = { asGroup: null, screens: [] }
const said = (x: unknown): string => JSON.stringify(x)

describe('check truth words: the flag', () => {
  it('is on for the Design line', () => {
    expect(CHECK_TRUTH).toBe(true)
  })
})

/* --- T1: a refusal before any rule is named, never "Nothing else matched" -------------------------------------- */

describe('T1: kavya-denied names the zone that refused it', () => {
  const { plan, res } = run('kavya-denied')

  it('the landing row reads "Denied by Corporate offices" / "Before any rule"', () => {
    const land = landingOf(plan)
    expect(land?.index).toBeNull()
    expect(land?.name).toBe('Denied by Corporate offices')
    expect(land?.detail).toBe('Before any rule')
    expect(blacklistWords('Corporate offices')).toEqual({ name: 'Denied by Corporate offices', detail: 'Before any rule' })
  })

  it('every rule is unreached, and the last row too', () => {
    const rules = plan.rules.filter((r) => r.index !== null)
    expect(rules.length).toBeGreaterThan(0)
    for (const r of rules) expect(r.state).toBe('not-reached')
    expect(lastRowWordOf(res.trace ?? null)).toEqual({ word: 'Not reached', state: 'not-reached' })
  })

  it('the merged card\'s row for it reads its name over "Before any rule", never "Matches"', () => {
    const land = landingOf(plan)!
    const row = ruleRowState(land, done(plan), true)
    expect(row).toMatchObject({ tone: 'match', word: 'Before any rule' })
    expect(oneRowWord(land, row, true, false)?.word).toBe('Before any rule')
  })

  it('carries the zone and the person, never the entry', () => {
    expect(plan.blacklist).toEqual({ zoneId: 'corp-offices', zoneName: 'Corporate offices' })
    expect(plan.personName).toBe('Kavya Menon')
    expect(plan.outcome.ruleLine).toBe('Denied by Corporate offices · Before any rule')
  })
})

/* --- T2: the reply, and no deny entry's value anywhere ------------------------------------------------------------ */

describe('T2: the reply names the zone, and no string says the address', () => {
  const { plan } = run('kavya-denied')
  const inp = briefInput(plan)
  const brief = briefOf(plan, inp)
  const text = textOf(plan, inp, brief)
  const s = done(plan)

  it('the reply is "No" / ", Corporate offices denies this address"', () => {
    expect(text.reply.word.text).toBe('No')
    expect(plainOf(text.reply.rest)).toBe(', Corporate offices denies this address')
    expect(plainOf(text.rule)).toBe('Corporate offices denies this address before any rule')
  })

  it('no word of the run contains the denied address', () => {
    const ev = evidenceOf(plan, brief, { first: inp.first, asGroup: null, name: inp.person, groups: [], via: null, appName: plan.appName, screens: [] })
    const story = storyOf(plan, momentsOf(plan, false), { person: inp.person, first: inp.first, app: plan.appName, via: null, facts: [], screens: [], groups: null, hero: null })
    const view = outcomeView(plan, [])
    const words = [
      plan.steps,
      plan.rules,
      plan.outcome,
      plan.blacklist,
      brief,
      text,
      ev,
      story,
      policyHead(plan, s, inp.person),
      policyRows(plan, s),
      plan.rules.map((_, i) => ruleHead(plan, i, s)),
      view,
      outcomeHead(plan, view),
      refusalView(plan),
      runCards(plan, policyOf(plan), s, { asGroup: false, lock: false }),
      runGroups(plan, policyOf(plan), { person: inp.person, resolve }),
      ['ask:why', 'ask:verdict', 'ask:checks', 'ask:why:1'].map((q) => answer(q, plan, ASK)),
      narration(plan, ASK),
    ]
    for (const w of words) expect(said(w)).not.toContain(DENIED_ADDRESS)
  })
})

/* --- T3: the same refusal on another application -------------------------------------------------------------- */

describe('T3: arun on github from the denied address', () => {
  const saved = T.savedSignIns.find((x) => x.id === 'ssi-arun-office')
  const c: CheckCase = { id: 't3', group: 'zones', title: 'T3', glyph: 'blocked', facts: { ...saved!.facts, network: { address: DENIED_ADDRESS, source: 'stated' } }, expected: 'deny' }
  const { plan } = runCase(c)

  it('is named the same way', () => {
    expect(saved?.facts.appId).toBe('github')
    expect(plan.outcome.decision).toBe('deny')
    expect(plan.blacklist?.zoneName).toBe('Corporate offices')
    expect(landingOf(plan)?.name).toBe('Denied by Corporate offices')
    expect(landingOf(plan)?.detail).toBe('Before any rule')
    expect(said(plan)).not.toContain(DENIED_ADDRESS)
  })
})

/* --- T4, T4b, T4c: no policy covers the person ------------------------------------------------------------------- */

describe('T4: ravi-uncovered says no policy covers him', () => {
  const { plan } = run('ravi-uncovered')
  const words = 'No policy covers Ravi Menon on AWS Console'

  it('outcome.view.line carries the no-policy words', () => {
    expect(plan.decider?.id).toBe('no-policy')
    expect(plan.personName).toBe('Ravi Menon')
    expect(noPolicyWords('Ravi Menon', 'AWS Console')).toBe(words)
    expect(plan.outcome.view.line).toBe(words)
  })

  it('T4b: Basics reads the words in its head, "Doesn\'t cover" on the row, and never "Applies"', () => {
    const s = done(plan)
    const head = policyHead(plan, s, 'Ravi Menon')
    expect(head.title).toBe(words)
    expect(head.meta?.text).toBe("AWS access · Doesn't cover Ravi Menon")
    const rows = policyRows(plan, s)
    expect(rows.map((r) => r.words)).toEqual(["Doesn't cover Ravi Menon"])
    expect(doesntCover('Ravi Menon')).toBe("Doesn't cover Ravi Menon")
    expect(said({ head, rows })).not.toMatch(/Applies|Policy 1 of 1/)
  })

  it('T4b: the head is still finding until the stand-in decides', () => {
    const head = policyHead(plan, plan.at.decides - 1, 'Ravi Menon')
    expect(head.kind).toBe('finding')
  })

  it('Basics draws no rule for him, and its outcome names no last rule and opens nothing', () => {
    const s = done(plan)
    const shown = ruleShown(plan, s, true)
    expect(shown).toBeNull()
    const rule = ruleHead(plan, shown, s)
    expect(rule).toMatchObject({ kicker: 'Rules', title: 'No rule', meta: null })
    const view = outcomeView(plan, [])
    expect(view).toMatchObject({ tone: 'deny', title: 'Deny', by: '', link: '', open: null })
    const out = outcomeHead(plan, view)
    expect(out.meta).toBeNull()
    expect(said({ rule, view, out })).not.toMatch(/Nothing else matched|Decided by|No policy decides|Last rule/)
  })

  it('T4c: the merged card says the same in its head and its reason', () => {
    const head = oneHead(plan, done(plan))
    expect(head.title).toBe(words)
    expect(head.meta).toBeNull()
    const why = oneWhy(plan)
    expect(why.kind).toBe('outside')
    const r = oneReasonWords(why, plan.appName)
    expect(r && `${r.before}${r.name ?? ''}${r.after}`).toBe("AWS access · Doesn't cover Ravi Menon")
  })

  it('the brief, the evidence, the story and the answers say the same words', () => {
    const inp = briefInput(plan)
    const brief = briefOf(plan, inp)
    const text = textOf(plan, inp, brief)
    expect(plainOf(text.rule)).toBe('no policy covers Ravi Menon on AWS Console')
    expect(plainOf(text.reply.rest)).toBe(', no policy covers Ravi Menon on AWS Console')
    const ev = evidenceOf(plan, brief, { first: inp.first, asGroup: null, name: inp.person, groups: [], via: null, appName: plan.appName, screens: [] })
    expect(ev.deciding?.line).toBe(`${words}.`)
    const story = storyOf(plan, momentsOf(plan, false), { person: inp.person, first: inp.first, app: plan.appName, via: null, facts: [], screens: [], groups: null, hero: null })
    expect(story.map((p) => p.segs.map((x) => x.t).join(''))).toContain(`${words}.`)
    expect(plain(answer('ask:why', plan, ASK).sentence)).toContain(': no policy covers Ravi Menon on AWS Console.')
    expect(answer('ask:verdict', plan, ASK).more?.map(plain)).toEqual([`${words}.`])
    expect(plain(answer('ask:checks', plan, ASK).sentence)).toBe(`${words}.`)
    const n = narration(plan, ASK)
    expect(n.policy).toBe(`${words}.`)
    expect(n.rules).toBe('')
    expect(said({ text, ev, story })).not.toMatch(/has no rules|Nothing else matched decides/)
  })
})

/* --- T5: Can't tell over what it needs ---------------------------------------------------------------------------- */

describe('T5: arun-tor reads Can\'t tell over "Needs place"', () => {
  const { plan } = run('arun-tor')

  it('Classic v2\'s outcome says CANT_TELL and what it needs', () => {
    expect(plan.outcome.status).toBe('depends')
    const view = outcomeView(plan, [])
    expect(view.title).toBe(CANT_TELL)
    expect(outcomeHead(plan, view).meta?.text).toBe('Needs place')
  })

  it('the run\'s last beat says it too, never "Depends"', () => {
    expect(plan.steps[plan.at.outcome]).toMatchObject({ kind: 'outcome', text: CANT_TELL })
    expect(said(plan.steps)).not.toContain('Depends')
  })

  it('an acronym keeps its case in what it needs, as the answer strip says it', () => {
    const view = outcomeView(plan, [])
    expect(outcomeHead(plan, { ...view, needs: ['IP address', 'Device risk score'] }).meta?.text).toBe('Needs IP address, device risk score')
  })
})

/* --- T6, T7, T9: the step-up keeps the score --------------------------------------------------------------------- */

describe('T6: rahul-48\'s rule line keeps the score', () => {
  const { plan } = run('rahul-48')

  it('says "Score 48 · Ask for MFA", never a level', () => {
    expect(plan.outcome.ruleLine).toContain('Score 48 · Ask for MFA')
    expect(plan.outcome.ruleLine).not.toMatch(/Medium|Low|High/)
    expect(plan.outcome.stepUp).toEqual({ profile: 'Corporate devices', score: 48, step: 'Ask for MFA' })
  })
})

describe('T7: no score is said as not stated', () => {
  it('stepUpSaid', () => {
    expect(stepUpSaid(null, 'Ask for MFA')).toBe('Risk · not stated · Ask for MFA')
    expect(stepUpSaid(48, 'Ask for MFA')).toBe('Score 48 · Ask for MFA')
    expect(stepUpSaid(86, 'Deny')).toBe('Score 86 · Deny')
  })
})

describe('T9: rahul-48\'s Classic v2 rule card and board-run deciding card hold the step-up', () => {
  const { plan } = run('rahul-48')
  const s = done(plan)

  it('Classic v2\'s rule card', () => {
    const head = ruleHead(plan, plan.landing, s)
    expect(head.meta?.text).toBe('Matches · Score 48 · Ask for MFA')
  })

  it('board-run\'s deciding card, and its screen reader line has no "then" of the rule\'s own', () => {
    const cards = runCards(plan, policyOf(plan), s, { asGroup: false, lock: false })
    const decided = cards.filter((c) => c.decided)
    expect(decided).toHaveLength(1)
    expect(wordText(decided[0].word)).toContain('Score 48 · Ask for MFA')
    expect(decided[0].describe).toContain('Score 48 · Ask for MFA')
    expect(decided[0].describe).not.toContain(', then ')
    for (const c of cards.filter((x) => !x.decided)) expect(wordText(c.word)).not.toContain('Score 48')
  })

  it('emily-86 says the deny step', () => {
    const e = run('emily-86').plan
    expect(ruleHead(e, e.landing, done(e)).meta?.text).toBe('Matches · Score 86 · Deny')
  })
})

/* --- The refusal on Check access v3's canvas (board-run) -------------------------------------------------------- */

describe('board-run: a refusal before any rule', () => {
  const { plan } = run('kavya-denied')
  const s = done(plan)
  const n = plan.rules.length

  it('the last row is not reached, never decides, locks or leads', () => {
    const cards = runCards(plan, policyOf(plan), s, { asGroup: false, lock: true })
    const last = cards[n - 1]
    expect(last.state).toBe('not-reached')
    expect(last.word).toEqual({ lead: RUN_NOT_REACHED, mark: null, tone: 'faint' })
    expect(last.describe).toBe(RUN_NOT_REACHED)
    expect(cards.some((c) => c.decided || c.lock || c.follow)).toBe(false)
    expect(last.always).toBeNull()
    expect(said(cards)).not.toContain('no rule above matched')
    /* Before the walk is over it waits. */
    expect(runCards(plan, policyOf(plan), plan.rules[n - 1].startAt, { asGroup: false, lock: false })[n - 1].state).toBe('wait')
  })

  it('every card folds into one tail from the first, under the refusal, saying it was denied before any rule', () => {
    /* Round 1 of 5 Dec: never "Not reached · rule 1 and Nothing else matched", which read as though that matched. */
    expect(runGroups(plan, policyOf(plan), { person: 'Kavya Menon', resolve })).toEqual([{ id: 'tail', kind: 'tail', from: 0, to: n - 1, words: 'Not reached · denied before any rule', open: RUN_NOT_REACHED }])
    expect(tailLabel(0, n, true)).toBe(`${RUN_NOT_REACHED} · ${RUN_DENIED_FIRST}`)
    expect(tailWords(0, n)).toContain('Nothing else matched')
  })

  it('folded, the tail\'s connector is the way on; opened, nothing was taken', () => {
    expect(runLink(plan, 0, s, false)).toBe('taken')
    expect(runLink(plan, n, s, false)).toBe('hidden')
    for (let slot = 0; slot <= n; slot++) expect(runLink(plan, slot, s, true)).toBe('skip')
  })

  it('the refusal\'s own card: the outcome card in its deny state, its head the refusal\'s', () => {
    const v = refusalView(plan)
    expect(v).not.toBeNull()
    expect(v?.tone).toBe('deny')
    expect(v?.decision).toBeNull()
    expect(v?.refusal).toEqual({ kicker: REFUSAL_KICKER, title: 'Denied by Corporate offices', meta: { tone: 'bad', mark: 'cross', text: 'Before any rule' } })
    expect(outcomeHead(plan, v!)).toEqual(refusalHead(plan))
  })

  it('arrives at the step the engine reads it', () => {
    const at = plan.rules[n - 1].startAt
    expect(at).toBeGreaterThanOrEqual(0)
    expect(refusalShown(plan, at - 1)).toBe(false)
    expect(refusalShown(plan, at)).toBe(true)
  })

  it('a run that was not refused draws no refusal', () => {
    const other = run('kavya-office').plan
    expect(refusalView(other)).toBeNull()
    expect(refusalShown(other, done(other))).toBe(false)
  })
})

/* --- Classic v2's cards and the other words for a refusal -------------------------------------------------------- */

describe('a refusal in Classic v2, the evidence, the story and the answers', () => {
  const { plan } = run('kavya-denied')
  const s = done(plan)
  const inp = briefInput(plan)

  it('Classic v2\'s last rule card is the refusal; its outcome says no "Decided by the last rule"', () => {
    const head = ruleHead(plan, plan.landing, s)
    expect(head.kicker).toBe(REFUSAL_KICKER)
    expect(head.title).toBe('Denied by Corporate offices')
    expect(head.meta).toEqual({ tone: 'bad', mark: 'cross', text: 'Before any rule' })
    const view = outcomeView(plan, [])
    expect(view.title).toBe('Deny')
    expect(outcomeHead(plan, view).meta).toBeNull()
    /* Its link names the zone and opens the policy, never the last row it never reached. */
    expect(view.link).toBe(`${plan.outcome.policyName} · Denied by Corporate offices`)
    expect(view.open).toEqual({ policyId: plan.outcome.policyId, ruleId: null })
  })

  it('the evidence and the story name it', () => {
    const brief = briefOf(plan, inp)
    const ev = evidenceOf(plan, brief, { first: inp.first, asGroup: null, name: inp.person, groups: [], via: null, appName: plan.appName, screens: [] })
    expect(ev.deciding?.line).toBe('Denied by Corporate offices before any rule.')
    const story = storyOf(plan, momentsOf(plan, false), { person: inp.person, first: inp.first, app: plan.appName, via: null, facts: [], screens: [], groups: null, hero: null })
    expect(story.map((p) => p.segs.map((x) => x.t).join(''))).toContain('Denied by Corporate offices before any rule.')
    expect(said(story)).not.toContain('Its rules are read in order')
  })

  it('the answers name it, never Nothing else matched', () => {
    const why = plain(answer('ask:why', plan, ASK).sentence)
    expect(why).toContain(', but the sign-in is denied by Corporate offices before any rule.')
    const verdict = answer('ask:verdict', plan, ASK)
    expect(verdict.more?.map(plain)[0]).toContain('Denied by Corporate offices before any rule')
    expect(plain(answer('ask:checks', plan, ASK).sentence)).toBe('Denied by Corporate offices before any rule.')
    expect(plain(answer('ask:why:1', plan, ASK).sentence)).toContain("wasn't read: the sign-in was denied by Corporate offices before any rule.")
    expect(narration(plan, ASK).rules).toBe('Denied by Corporate offices before any rule.')
    const all = ['ask:why', 'ask:verdict', 'ask:checks', 'ask:why:1'].map((q) => answer(q, plan, ASK))
    expect(said(all)).not.toContain('Nothing else matched')
  })
})

/* --- T8: the panel's words ---------------------------------------------------------------------------------------- */

describe('T8: the evidence panel', () => {
  const { plan } = run('rahul-48')
  const inp = briefInput(plan)
  const ev = evidenceOf(plan, briefOf(plan, inp), { first: inp.first, asGroup: null, name: inp.person, groups: [], via: null, appName: plan.appName, screens: [] })
  const noop = () => {}
  const whatIf = { key: 'device', label: 'Device', tone: 'negative', words: 'Deny', source: '', patch: {}, field: 'device', value: 'Android 12 phone' } as unknown as WhatIf
  const props: HowPanelProps = {
    ev,
    steps: howStepsOf(ev),
    first: inp.first,
    appName: plan.appName,
    appId: null,
    who: inp.person,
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
  }

  it('heads the path "How it got there" and draws no preview note', () => {
    const html = renderToStaticMarkup(createElement(HowPanel, props))
    expect(html).toContain('How it got there')
    expect(html).not.toContain('How the engine got there')
    expect(html).toContain('What would change it')
    expect(html).not.toContain(PREVIEW_NOTE)
  })

  it('an answer carries no preview note', () => {
    expect(noteOf({ kind: 'what-if', actions: [] } as unknown as Answer)).toBeNull()
    expect(noteOf({ kind: 'depends', actions: [{ kind: 'runWith' }] } as unknown as Answer)).toBeNull()
  })
})

/* --- Round 1 of 5 Dec: the truth words (group B) ------------------------------------------------------------------ */

describe('R1 F1: no policy covers Ravi Menon — Check access v3\'s two cards, and his name once in Focus\'s sentence', () => {
  const { plan } = run('ravi-uncovered')

  it('the application\'s own policy, as Basics\' Policies card says it, then the Deny with the run\'s own line', () => {
    const cards = standInCards(plan, 'Ravi Menon')
    expect(cards).toEqual({
      policy: { id: plan.policies[0].policyId, name: 'AWS access', words: "Doesn't cover Ravi Menon" },
      meta: { tone: 'plain', mark: null, text: 'No policy covers Ravi Menon on AWS Console' },
    })
    expect(standInPolicy(plan, 'Ravi Menon')).toEqual(cards?.policy)
    /* The same words Basics' Policies card says on its second line. */
    expect(policyHead(plan, done(plan), 'Ravi Menon').meta?.text).toBe(`${cards?.policy?.name} · ${cards?.policy?.words}`)
  })

  it('the policy arrives as the stand-in decides, not before', () => {
    expect(plan.at.decides).toBeGreaterThan(0)
    expect(standInShown(plan, plan.at.decides - 1)).toBe(false)
    expect(standInShown(plan, plan.at.decides)).toBe(true)
  })

  it('a run a policy decides has no stand-in', () => {
    const other = run('kavya-office').plan
    expect(standInCards(other, 'Kavya Menon')).toBeNull()
    expect(standInPolicy(other, 'Kavya Menon')).toBeNull()
  })

  it('Focus\'s sentence names him once: "Ravi Menon is denied the AWS Console app: no policy covers him."', () => {
    const sentence = plainOf(briefOf(plan, briefInput(plan)).parts)
    expect(sentence).toBe('Ravi Menon is denied the AWS Console app: no policy covers him.')
    expect(sentence.split('Ravi Menon')).toHaveLength(2)
  })
})

describe('R1 F2: a step-up decided it — the score past the step is the because, never the profile check it passed', () => {
  const emily = run('emily-86').plan
  const rahul = run('rahul-48').plan
  const words = (plan: EngineRun) => {
    const inp = briefInput(plan)
    const brief = briefOf(plan, inp)
    return { brief, text: textOf(plan, inp, brief) }
  }

  it('stepUpBecause: the step the score passed, and whether a score was stated; null where no step decided', () => {
    expect(stepUpBecause(emily)).toEqual({ step: 'Deny', stated: true })
    expect(stepUpBecause(rahul)).toEqual({ step: 'MFA', stated: true })
    expect(stepUpBecause(run('kavya-office').plan)).toBeNull()
    expect(stepUpBecause(run('kavya-denied').plan)).toBeNull()
    expect(stepUpBecauseWords({ step: 'Deny', stated: true }, 'her')).toBe('her device risk score is past the rule’s Deny step')
    expect(stepUpBecauseWords({ step: 'MFA', stated: false })).toBe('the device risk score is not stated')
  })

  it('Focus: Emily Carter is denied because the score is past the Deny step, never because her laptop meets the profile', () => {
    const sentence = plainOf(words(emily).brief.parts)
    expect(sentence).toMatch(/^Emily Carter is denied the .+ matches because the device risk score is past the rule’s Deny step\.$/)
    expect(sentence).not.toMatch(/meets|Corporate devices profile|86/)
  })

  it('the Brief view and Basics\' hero: "No, her device risk score is past the rule’s Deny step" — the number stays on the rule card', () => {
    const { text } = words(emily)
    expect(text.reply.word.text).toBe('No')
    expect(plainOf(text.reply.rest)).toBe(', her device risk score is past the rule’s Deny step')
    expect(plainOf(text.fact)).toBe('her device risk score is past the rule’s Deny step')
    expect(said({ parts: text.parts, reply: text.reply, short: text.short })).not.toMatch(/meets|is a corporate device|86/)
  })

  it('Rahul Verma\'s MFA step: the score past the MFA step, in Focus and in the Brief view', () => {
    const { brief, text } = words(rahul)
    expect(plainOf(brief.parts)).toContain(' because the device risk score is past the rule’s MFA step.')
    expect(plainOf(text.fact)).toBe('his device risk score is past the rule’s MFA step')
    expect(said({ parts: text.parts, reply: text.reply })).not.toContain('48')
  })

  it('the deny reason is the risk, never the device row of the rule that matched', () => {
    expect(denyReasonOf(emily)).toBe('risk')
    expect(denyReasonOf(rahul)).toBeNull()
    expect(denyReasonOf(run('kavya-denied').plan)).toBe('zone')
    expect(denyReasonOf(run('ravi-uncovered').plan)).toBe('default-deny')
  })
})

describe('R1 F3: Basics says the rule once, on its own card', () => {
  const { plan } = run('kavya-office')
  const view = outcomeView(plan, [])

  it('ruleOnce: no "Decided by Rule 1" in the outcome\'s head, and the decided by row is the policy alone', () => {
    expect(outcomeHead(plan, view).meta?.text).toMatch(/^Decided by Rule \d+$/)
    expect(outcomeHead(plan, view, { ruleOnce: true }).meta).toBeNull()
    expect(view.link).toMatch(/ · Rule \d+$/)
    expect(decidedByOnce(plan, view)).toBe(plan.outcome.policyName)
    expect(decidedByOnce(plan, view)).not.toMatch(/Rule \d/)
  })

  it('a refusal keeps its policy alone, and the stand-in still names nothing', () => {
    const k = run('kavya-denied').plan
    expect(decidedByOnce(k, outcomeView(k, []))).toBe(k.outcome.policyName)
    const r = run('ravi-uncovered').plan
    expect(decidedByOnce(r, outcomeView(r, []))).toBe('')
  })
})

describe('R1 F4: the folded tail lists its rows, never a clause', () => {
  it('"Not reached · Rules 3–6 · Last rule", "… · Rule 6 · Last rule", "… · Last rule"; a refusal says it was denied first', () => {
    expect([tailLabel(2, 7), tailLabel(5, 7), tailLabel(6, 7)]).toEqual(['Not reached · Rules 3–6 · Last rule', 'Not reached · Rule 6 · Last rule', 'Not reached · Last rule'])
    expect(tailLabel(0, 7, true)).toBe('Not reached · denied before any rule')
    expect(LAST_RULE).toBe('Last rule')
  })

  it('a run a rule decides: its tail lists the rows under it, its last row as the card names it', () => {
    const { plan } = run('kavya-office')
    const n = plan.rules.length
    const tails = runGroups(plan, policyOf(plan), { person: 'Kavya Menon', resolve }).filter((g) => g.kind === 'tail')
    expect(tails).toHaveLength(1)
    expect(tails[0].words).toBe(tailLabel(tails[0].from, n))
    expect(tails[0].words).toMatch(/^Not reached · (Rules? [\d–]+ · )?Last rule$/)
    expect(tails[0].words).not.toMatch(/ and |Nothing else matched/)
    /* The last row's card is named so. */
    expect(ruleHead(plan, n - 1, done(plan)).kicker).toBe(LAST_RULE)
  })
})
