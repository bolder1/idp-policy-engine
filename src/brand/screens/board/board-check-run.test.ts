import { describe, expect, it } from 'vitest'

import type { Policy } from '../../data'
import { showcaseTenant } from '../../fixtures'
import { runCards } from '../sign-in-tests/layouts/board-run-model'
import { emptyDraft, forRun, withDefaults } from '../sign-in-tests/sign-in-card'
import { envOf } from '../tenant-resolver'
import { rowsRead } from '../testing/rows-read'
import { originPatch, type SignInForm } from '../testing/sign-in-form'
import {
  BCR_MS,
  aboveWords,
  activeRule,
  alsoOf,
  boardTimeline,
  decidedBy,
  firstBeat,
  missesOf,
  needsWords,
  negatedMiss,
  openOf,
  pillFactsOf,
  progressOf,
  skimsOf,
  statusOf,
  stepAt,
  targetOf,
  trackOf,
  unreachedOf,
  whoValueOf,
  whyOf,
} from './board-check-run'
import { CHECK_ON_BOARD, basicCheck, basicCheckRun, walkable, type BasicDeps } from './check-basic'

/* Test sign-in played on the board (rollout.ts `checkOnBoard`): the pace, the band's place, the cards open by
   themselves, the status words and the panel's rows, on the showcase tenant's own policies and people. */

const t = showcaseTenant()
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const TODAY = '2026-12-06'
const policy = (id: string) => t.policies.find((p) => p.id === id)!

function runOf(p: Policy, personId: string, appId: string, patch: Partial<SignInForm> = {}) {
  const rows = rowsRead(t.policies, p, appId, lib)
  const touched = 'address' in patch ? (['address'] as const) : []
  const form = forRun(withDefaults({ ...emptyDraft(TODAY, '09:30'), personId, appId, ...patch }, rows, touched, TODAY, '09:30'), rows)
  const deps: BasicDeps = {
    policies: t.policies,
    zones: t.zones,
    env,
    users: t.directory.people,
    groups: t.groups,
    methods: t.methods,
    defaultMethodId: undefined,
    ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows },
  }
  return { ...basicCheckRun(p, p, form, deps), form, deps }
}

const slack = policy('sc-slack-everyone')
const hrms = policy('sc-hrms-office')
const aws = policy('sc-aws-engineering')
const first = t.directory.people[0].id

describe('check on board: the gate and the run', () => {
  it('is off with no line (vitest), as every rollout constant is', () => {
    expect(CHECK_ON_BOARD).toBe(false)
  })

  it('basicCheck is basicCheckRun’s answer, unchanged', () => {
    const r = runOf(slack, first, 'slack')
    expect(basicCheck(slack, slack, r.form, r.deps)).toEqual(r.result)
    expect(r.walked.id).toBe(slack.id)
  })

  it('plays on the board only where this draft decided', () => {
    expect(walkable(runOf(slack, first, 'slack').plan, slack.id)).toBe(true)
    /* Not in this policy: the Global Default decides, and its rules are not this draft's cards. */
    expect(walkable(runOf(aws, 'u-hr-1', 'aws').plan, aws.id)).toBe(false)
  })
})

describe('the pace', () => {
  it('starts at the first rule, after the lead-in, and lands on the outcome', () => {
    const { plan } = runOf(slack, first, 'slack')
    const tl = boardTimeline(plan)
    expect(plan.steps[tl.from].kind).toBe('rule')
    expect(tl.from).toBe(firstBeat(plan))
    expect(tl.to).toBe(plan.at.outcome)
    expect(tl.starts[0]).toBe(BCR_MS.lead)
    expect(stepAt(tl, 0)).toBe(tl.from - 1)
    expect(stepAt(tl, tl.starts[0])).toBe(tl.from)
    expect(stepAt(tl, tl.end + 1000)).toBe(tl.to)
  })

  it('lands a short policy in a few seconds and any policy inside the cap', () => {
    for (const [p, who, app] of [
      [slack, first, 'slack'],
      [hrms, first, 'hrms'],
    ] as const) {
      const tl = boardTimeline(runOf(p, who, app).plan)
      expect(tl.end).toBeGreaterThan(1200)
      expect(tl.end).toBeLessThanOrEqual(BCR_MS.cap + BCR_MS.outcome)
    }
    /* A long policy: every rule repeated, the walk still lands inside the cap. */
    const long: Policy = { ...slack, rules: [...slack.rules, ...slack.rules.map((r) => ({ ...r, id: `${r.id}-b` })), ...slack.rules.map((r) => ({ ...r, id: `${r.id}-c` }))] }
    const tl = boardTimeline(runOf(long, first, 'slack').plan)
    expect(tl.end).toBeLessThanOrEqual(BCR_MS.cap + 1)
  })

  it('never goes back in time', () => {
    const tl = boardTimeline(runOf(slack, first, 'slack').plan)
    for (let k = 1; k < tl.starts.length; k++) expect(tl.starts[k]).toBeGreaterThanOrEqual(tl.starts[k - 1])
  })
})

describe('the cards and the band', () => {
  it('reads a rule that missed on who like any other: it opens, and the band sits on its who row', () => {
    const { plan, walked } = runOf(slack, first, 'slack')
    const skims = skimsOf(plan)
    /* Rules 1 and 2 miss on who (check-basic.test.ts): walked, not skimmed. Only a rule switched off is a skim. */
    expect(skims.has(0)).toBe(false)
    expect(skims.has(1)).toBe(false)
    expect([...skims].every((i) => plan.rules[i].state === 'off')).toBe(true)
    const at = plan.rules[0].checkAt[0]
    expect(targetOf(plan, walked, at)).toEqual({ card: plan.rules[0].id, row: 'who' })
    const cards = runCards(plan, walked, at, { asGroup: false, lock: false })
    expect(openOf(cards, skims).has(plan.rules[0].id)).toBe(true)
  })

  it('opens only the card being read, then keeps the one that decided', () => {
    const { plan, walked } = runOf(hrms, first, 'hrms')
    const skims = skimsOf(plan)
    const r = plan.rules[0]
    const reading = runCards(plan, walked, r.startAt, { asGroup: false, lock: false })
    expect([...openOf(reading, skims)]).toEqual([r.id])
    const landed = runCards(plan, walked, plan.at.outcome, { asGroup: false, lock: false })
    expect([...openOf(landed, skims)]).toEqual([r.id])
  })

  it('puts the band on the head as a rule opens, on each row as it is read, and parks it on the decider', () => {
    const { plan, walked } = runOf(hrms, first, 'hrms')
    const r = plan.rules[0]
    expect(targetOf(plan, walked, r.startAt)).toEqual({ card: r.id, row: 'head' })
    const rule = walked.rules.find((x) => x.id === r.id)!
    for (let k = 0; k < r.checked; k++) {
      const at = targetOf(plan, walked, r.checkAt[k])
      expect(at?.card).toBe(r.id)
      if (r.checks[k].category === 'who') expect(at?.row).toBe('who')
      else expect(at?.row === 'head' || rule.when.cards.some((c) => c.conditions.some((x) => x.id === at?.row))).toBe(true)
    }
    /* Once the walk is over the band goes: the decider takes its tone and locks on its own. */
    const deciding = plan.steps.findIndex((s) => s.kind === 'deciding')
    expect(targetOf(plan, walked, deciding)).toBeNull()
    expect(targetOf(plan, walked, plan.at.outcome)).toBeNull()
    expect(activeRule(plan, plan.at.outcome)).toBeNull()
  })
})

describe('the status', () => {
  it('says the rule of how many and the row, then the answer', () => {
    const { plan } = runOf(slack, first, 'slack')
    const n = plan.rules.filter((r) => r.index !== null).length
    const r = plan.rules[0]
    expect(statusOf(plan, r.startAt).words).toBe(`Checking rule 1 of ${n}`)
    expect(statusOf(plan, r.checkAt[0]).words).toBe(`Checking rule 1 of ${n} · Who`)
    /* What is compared on that row, after it: the person's groups, never their name. */
    const said = statusOf(plan, r.checkAt[0]).value
    expect(said).not.toBe(t.directory.people[0].name)
    const landed = statusOf(plan, plan.at.outcome)
    expect(landed.landed).toBe(true)
    expect(landed.words).toBe('Allow on 1 factor · Decided by rule 3')
    expect(progressOf(plan, plan.at.outcome)).toBe(1)
    expect(progressOf(plan, -1)).toBe(0)
  })

  it('says a refusal before any rule by its zone', () => {
    const { plan } = runOf(aws, 'devon', 'aws', originPatch('home'))
    if (!plan.blacklist) return
    expect(decidedBy(plan)).toContain(plan.blacklist.zoneName)
    expect(statusOf(plan, plan.at.outcome).words.startsWith('Deny')).toBe(true)
    expect(missesOf(plan)).toEqual([])
    expect(unreachedOf(plan).length).toBe(plan.rules.length)
  })

  it('uses none of the banned words', () => {
    const { plan } = runOf(slack, first, 'slack')
    const all = plan.steps.map((_, i) => statusOf(plan, i).words).join(' ')
    expect(all).not.toMatch(/\b(AI|assistant|log ?in|gauntlet|rehearse|thinking|analys)/i)
  })
})

describe('the panel’s rows', () => {
  it('lists the deciding rule’s rows in the order read, and each miss above it', () => {
    const { plan } = runOf(slack, first, 'slack')
    const land = plan.rules[plan.landing!]
    expect(whyOf(plan).map((h) => h.key)).toEqual(land.checks.slice(0, land.checked).map((c) => c.key))
    const misses = missesOf(plan)
    expect(misses.map((m) => m.n)).toEqual([1, 2])
    expect(misses.every((m) => m.kind === 'miss' && m.word === 'Who')).toBe(true)
    expect(unreachedOf(plan).at(-1)?.name).toBe('Nothing else matched')
  })

  it('says the who row by the group, on a match and on a miss', () => {
    const { plan } = runOf(slack, first, 'slack')
    const person = t.directory.people[0].name
    const land = plan.rules[plan.landing!]
    const held = whyOf(plan).find((h) => h.word === 'Who')
    if (held) expect(held.value).not.toBe(person)
    expect(whoValueOf(plan, land)).not.toBe(person)
    for (const m of missesOf(plan)) {
      expect(m.value).not.toBe(person)
      /* "not in Engineering or DevOps": the person's name taken off the engine's line. */
      expect(m.needs.startsWith(person)).toBe(false)
    }
  })

  it('never lists a rule that also matches as not reached', () => {
    for (const [p, who, app] of [
      [slack, first, 'slack'],
      [hrms, first, 'hrms'],
      [aws, 'devon', 'aws'],
    ] as const) {
      const { plan } = runOf(p, who, app)
      const also = new Set(alsoOf(plan).map((a) => a.id))
      expect(unreachedOf(plan).some((u) => also.has(u.id))).toBe(false)
      for (const a of alsoOf(plan)) expect(plan.rules.find((r) => r.id === a.id)?.alsoChecks).toBeTruthy()
    }
  })

  it('says a negated condition by what it needs, the operator in lower case', () => {
    expect(needsWords('Not in Corporate offices')).toBe('outside Corporate offices')
    expect(needsWords('Not Windows')).toBe('not Windows')
    expect(needsWords('Corporate offices')).toBe('Corporate offices')
    expect(negatedMiss({ requirement: 'Not in Corporate offices', value: 'Office network', status: 'fail' })).toBe('Office network · needs outside Corporate offices')
    expect(negatedMiss({ requirement: 'Corporate offices', value: 'Home broadband', status: 'fail' })).toBeNull()
  })
})

describe('the step track', () => {
  it('has a step per card: ahead before the walk, the one read now, then the passed ones and the decider', () => {
    const { plan } = runOf(slack, first, 'slack')
    expect(trackOf(plan, -1).every((s) => s === 'ahead')).toBe(true)
    const r1 = plan.rules[1]
    const mid = trackOf(plan, r1.checkAt[0] ?? r1.startAt)
    expect(mid[0]).toBe('done')
    expect(mid[1]).toBe('now')
    const landed = trackOf(plan, plan.at.outcome)
    expect(landed.length).toBe(plan.rules.length)
    expect(landed[plan.landing!]).toBe('decided')
    expect(landed.filter((s) => s === 'decided').length).toBe(1)
  })
})

describe('the start pill and the reason line (panel pass, 7 Dec 2026)', () => {
  const check = (category: string, value: string) => ({ category, value }) as never
  it('says the facts the rules compare, once each, never the who row or an unstated value', () => {
    const plan = {
      rules: [
        { checks: [check('who', 'Finance'), check('device', 'Windows 11 laptop'), check('zone', 'Not stated')] },
        { checks: [check('device', 'Windows 11 laptop'), check('zone', 'Office network'), check('time', 'Monday 09:30')] },
      ],
    } as never
    expect(pillFactsOf(plan)).toEqual(['Windows 11 laptop', 'Office network'])
    expect(pillFactsOf(plan, 3)).toEqual(['Windows 11 laptop', 'Office network', 'Monday 09:30'])
    expect(pillFactsOf({ rules: [] } as never)).toEqual([])
  })

  it('counts the rules the walk passed in one line, and says nothing when it passed none', () => {
    expect(aboveWords([])).toBe('')
    expect(aboveWords([{ kind: 'miss' }])).toBe('1 rule above did not match')
    expect(aboveWords([{ kind: 'miss' }, { kind: 'miss' }, { kind: 'off' }])).toBe('2 rules above did not match · 1 switched off')
    expect(aboveWords([{ kind: 'off' }, { kind: 'off' }])).toBe('2 rules above switched off')
    expect(aboveWords([{ kind: 'unknown' }])).toBe('1 rule above could not be told')
  })
})
