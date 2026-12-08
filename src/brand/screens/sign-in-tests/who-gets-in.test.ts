import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { audienceOf, blankPolicy, card, cond, fallbackRule, rule, when, type AccessDecision, type Policy, type User } from '../../data'
import { showcaseTenant } from '../../fixtures'
import { envOf } from '../tenant-resolver'
import { whoGetsIn, whoGroupsOf, type WhoPerson, type WhoReport } from './who-gets-in'

/* -----------------------------------------------------------------------------
   Who gets in, on the cases that would lie first: a person in two groups
   counted twice, a dead rule passed over in silence, an audience miss blamed
   on the policy's own Deny, and a policy with nothing but its last row.
   -------------------------------------------------------------------------- */

const t = showcaseTenant()

const person = (id: string, name: string, groupId: string, alsoGroupIds?: string[]): User => ({
  id,
  name,
  email: `${id}@mo.test`,
  groupId,
  ...(alsoGroupIds ? { alsoGroupIds } : {}),
  userType: 'Employee',
  role: 'Member',
})

const people: User[] = [
  person('w-two', 'Two Groups', 'finance', ['engineering']),
  person('w-one', 'One Group', 'finance'),
  person('w-out', 'Out Side', 'sales'),
]

const envFor = (users: User[]) => envOf({ ...t, directory: { people: users, unlisted: 0 } })

const globalDefault = t.policies.find((p) => p.isSystem)!

const financePolicy = (rules: Policy['rules'], over: Partial<Policy> = {}): Policy => ({
  ...blankPolicy('Finance on Salesforce', ['salesforce']),
  id: 'p-who-finance',
  status: 'active',
  audience: audienceOf(['finance']),
  rules,
  fallback: fallbackRule('deny'),
  ...over,
})

describe('who gets in', () => {
  it('lists a person in two groups once per rule, not once per group', () => {
    const p = financePolicy([rule({ name: 'Everyone in', decision: '1fa' })])
    const report = whoGetsIn([p, globalDefault], 'salesforce', people, envFor(people))
    const onRule = report.rules[0].people.filter((x) => x.id === 'w-two')
    expect(onRule).toHaveLength(1)
    expect(onRule[0].sure).toBe(true)
    expect(onRule[0].decision).toBe('1fa')
    expect(onRule[0].groups).toEqual(['Finance', 'Engineering'])
  })

  it('names the rule no one can reach, and keeps its number', () => {
    const p = financePolicy([rule({ name: 'Everyone in', decision: '1fa' }), rule({ name: 'Never reached', decision: 'deny' })])
    const report = whoGetsIn([p, globalDefault], 'salesforce', people, envFor(people))
    expect(report.rules[1].n).toBe(2)
    expect(report.dead).toEqual([report.rules[1].ruleId])
    expect(report.lastRow?.people).toHaveLength(0)
  })

  it('puts a person outside the audience under the Global Default, never under this policy', () => {
    const p = financePolicy([rule({ name: 'Everyone in', decision: '1fa' })])
    const report = whoGetsIn([p, globalDefault], 'salesforce', people, envFor(people))
    const out = report.outside.find((o) => o.person.id === 'w-out')
    expect(out).toBeDefined()
    expect(out!.by.isGlobalDefault).toBe(true)
    for (const r of [...report.rules, report.lastRow!]) expect(r.people.some((x) => x.id === 'w-out')).toBe(false)
  })

  it('a person whose outcome depends stands on every rule they could land on, not sure', () => {
    const p = financePolicy([rule({ name: 'From an office', when: when(card(cond('zone', 'in zone', ['corp-offices']))), decision: '2fa' })])
    const report = whoGetsIn([p, globalDefault], 'salesforce', people, envFor(people))
    const onRule = report.rules[0].people.find((x) => x.id === 'w-one')
    const onLast = report.lastRow!.people.find((x) => x.id === 'w-one')
    expect(onRule?.sure).toBe(false)
    expect(onRule?.decision).toBe('2fa')
    expect(onLast?.sure).toBe(false)
    expect(onLast?.decision).toBe('deny')
    expect(report.dead).toEqual([])
  })

  it('a policy of nothing but its last row sends everyone it governs there', () => {
    const p = financePolicy([])
    const report = whoGetsIn([p, globalDefault], 'salesforce', people, envFor(people))
    expect(report.rules).toHaveLength(0)
    expect(report.lastRow?.people.map((x) => x.id).sort()).toEqual(['w-one', 'w-two'])
  })

  it('with no Global Default, a person nothing decides for is said so', () => {
    const p = financePolicy([rule({ name: 'Everyone in', decision: '1fa' })])
    const report = whoGetsIn([p], 'salesforce', people, envFor(people))
    expect(report.nothingDecides.map((x) => x.id)).toEqual(['w-out'])
  })

  it('an app only the Global Default decides lists its chain, with no one outside', () => {
    const report = whoGetsIn([globalDefault], 'salesforce', people, envFor(people))
    expect(report.policy?.isGlobalDefault).toBe(true)
    expect(report.outside).toEqual([])
    expect(report.nothingDecides).toEqual([])
    const listed = [...report.rules, ...(report.lastRow ? [report.lastRow] : [])].flatMap((r) => r.people.map((p) => p.id))
    for (const id of ['w-two', 'w-one', 'w-out']) expect(listed).toContain(id)
  })
})

/* --- Everyone, by what they get (spec 5 Dec, 4.4) --------------------------------------------- */

const wp = (id: string, decision: AccessDecision | null, sure: boolean): WhoPerson => ({ id, name: id, groups: [], decision, sure })

describe('everyone, by what they get', () => {
  it('stacks 1 factor, 2FA, Deny, Can\'t tell, then Not covered, and leaves an empty group out', () => {
    const report: WhoReport = {
      appId: 'salesforce',
      policy: { policyId: 'p', policyName: 'P', isGlobalDefault: false },
      rules: [{ ruleId: 'r1', name: 'R1', n: 1, enabled: true, people: [wp('a', 'deny', true), wp('b', '2fa', false)] }],
      lastRow: { ruleId: 'fallback', name: 'Nothing else matched', n: null, enabled: true, people: [wp('b', 'deny', false), wp('c', '1fa', true)] },
      outside: [{ person: wp('d', '1fa', true), by: { policyId: 'q', policyName: 'Q', isGlobalDefault: false } }],
      uncovered: [wp('e', 'deny', true)],
      nothingDecides: [wp('f', null, false)],
      dead: [],
      people: 6,
    }
    expect(whoGroupsOf(report).map((g) => [g.key, g.people.map((x) => x.id)])).toEqual([
      ['1fa', ['c', 'd']],
      ['deny', ['a']],
      ['cant-tell', ['b']],
      ['not-covered', ['e', 'f']],
    ])
  })

  it('a person whose answer depends is Can\'t tell, once, whatever rules they could land on', () => {
    const p = financePolicy([rule({ name: 'From an office', when: when(card(cond('zone', 'in zone', ['corp-offices']))), decision: '2fa' })])
    const groups = whoGroupsOf(whoGetsIn([p, globalDefault], 'salesforce', people, envFor(people)))
    const cant = groups.find((g) => g.key === 'cant-tell')
    expect(cant?.people.filter((x) => x.id === 'w-one')).toEqual([{ id: 'w-one', name: 'One Group', groups: ['Finance'], decision: null, sure: false }])
    expect(groups.flatMap((g) => g.people.map((x) => x.id)).sort()).toEqual(['w-one', 'w-out', 'w-two'])
  })

  it('a person in two groups is in one group of the view, and no one is in two', () => {
    const p = financePolicy([rule({ name: 'Everyone in', decision: '1fa' })])
    const groups = whoGroupsOf(whoGetsIn([p], 'salesforce', people, envFor(people)))
    expect(groups.map((g) => [g.key, g.people.map((x) => x.id)])).toEqual([
      ['1fa', ['w-two', 'w-one']],
      ['not-covered', ['w-out']],
    ])
  })
})

/* --- With the ran sign-in's facts, on the Design tenant (spec 5 Dec, 5.8, W1–W4) ---------------
   The Design line has no Global Default: whoever no policy covers is blocked by the stand-in (uncovered). The modules
   are reloaded with the line mocked, so the tests above keep the line vitest gives (none). */

describe('who gets in with the ran sign-in\'s facts (Design)', () => {
  let mods: {
    who: typeof import('./who-gets-in')
    fixture: typeof import('./check-fixture')
  }
  beforeAll(async () => {
    vi.resetModules()
    vi.doMock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
    mods = { who: await import('./who-gets-in'), fixture: await import('./check-fixture') }
  })
  afterAll(() => {
    vi.doUnmock('../../lines')
    vi.resetModules()
  })

  const office = { network: { address: '203.0.113.24', source: 'stated' as const } }
  const elsewhere = { network: { address: '192.0.2.10', source: 'stated' as const } }
  const report = (appId: string, facts?: typeof office) => {
    const t = mods.fixture.designTenant()
    return mods.who.whoGetsIn(t.policies, appId, t.directory.people, mods.fixture.designEnv(t), facts)
  }
  const on = (r: WhoReport, id: string) =>
    [...r.rules, ...(r.lastRow ? [r.lastRow] : [])].flatMap((row) =>
      row.people.filter((x) => x.id === id).map((x) => ({ row: row.n === null ? 'last row' : `rule ${row.n}`, decision: x.decision, sure: x.sure })),
    )

  it('W1: from the office network, Kavya is sure to get 2FA on HRMS', () => {
    const r = report('hrms', office)
    expect(on(r, 'u-hr-1')).toEqual([{ row: 'rule 1', decision: '2fa', sure: true }])
    expect(mods.who.whoGroupsOf(r).map((g) => [g.key, g.people.length])).toEqual([
      ['2fa', 10],
      ['not-covered', 33],
    ])
  })

  it('W2: from another network, HRMS denies Neha and Kavya, surely', () => {
    const r = report('hrms', elsewhere)
    expect(on(r, 'u-hr-2')).toEqual([{ row: 'last row', decision: 'deny', sure: true }])
    expect(on(r, 'u-hr-1')).toEqual([{ row: 'last row', decision: 'deny', sure: true }])
  })

  it('W3: on AWS, an IT admin no policy covers is uncovered', () => {
    const r = report('aws', office)
    expect(r.uncovered.find((x) => x.id === 'u-it-1')).toMatchObject({ decision: 'deny', sure: true })
    expect(on(r, 'u-it-1')).toEqual([])
    expect(mods.who.whoGroupsOf(r).find((g) => g.key === 'not-covered')?.people.some((x) => x.id === 'u-it-1')).toBe(true)
  })

  it('W4: with no facts the report is what it was before facts existed', () => {
    const r = report('hrms')
    const office10 = ['priya', 'u-fin-2', 'u-fin-3', 'u-fin-4', 'u-fin-5', 'u-cfo', 'u-hr-1', 'u-hr-2', 'u-hr-3', 'u-maya']
    expect(r.policy?.policyName).toBe('HRMS access from corporate offices')
    expect(r.rules.map((x) => [x.n, x.name, x.enabled])).toEqual([[1, 'In a corporate office', true]])
    expect(r.rules[0].people.map((x) => [x.id, x.decision, x.sure])).toEqual(office10.map((id) => [id, '2fa', false]))
    expect(r.lastRow?.people.map((x) => [x.id, x.decision, x.sure])).toEqual(office10.map((id) => [id, 'deny', false]))
    expect(r.uncovered).toHaveLength(33)
    expect(r.uncovered.every((x) => x.decision === 'deny' && x.sure)).toBe(true)
    expect([r.outside, r.nothingDecides, r.dead, r.people]).toEqual([[], [], [], 43])
  })
})
