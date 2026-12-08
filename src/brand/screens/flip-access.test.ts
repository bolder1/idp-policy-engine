import { describe, expect, it } from 'vitest'

import type { User } from '../data'
import { showcaseTenant } from '../fixtures'
import { envOf } from './tenant-resolver'
import { whoGetsIn, whoGroupsOf, type WhoGroupKey } from './sign-in-tests/who-gets-in'
import {
  ACCESS_ORDER,
  NO_CONDITIONS,
  accessByApp,
  conditionsSet,
  dependsOnOf,
  dependsWords,
  factsOfConditions,
  nextDay,
  personAccess,
  ruleWords,
  signature,
  type AccessOutcome,
  type PersonAccess,
} from './flip-access'

/* -----------------------------------------------------------------------------
   Flip access on the showcase tenant. The oracle is `whoGetsIn` + `whoGroupsOf`,
   the report the evaluator already answers for Check access: every person's
   outcome here must be the group they land in there, on every application,
   with and without conditions.
   -------------------------------------------------------------------------- */

const t = showcaseTenant()
const env = envOf(t)
const users = t.directory.people
const zones = t.zones

const asKey = (o: AccessOutcome): WhoGroupKey => (o === 'depends' ? 'cant-tell' : o)

const office = factsOfConditions({ origin: 'office', device: 'win11-registered', time: null }, zones, '2026-12-07')!
const tor = factsOfConditions({ origin: 'tor', device: 'android-12', time: null }, zones, '2026-12-07')!

describe('flip access, the people', { timeout: 60000 }, () => {
  it.each([
    ['no conditions', undefined],
    ['office and a registered laptop', office],
    ['Tor and an Android phone', tor],
  ] as const)('gives everyone the outcome Who gets in gives them, on every application (%s)', (_, facts) => {
    for (const app of t.apps) {
      const mine = new Map(personAccess(t.policies, app.id, users, env, facts).map((p) => [p.id, asKey(p.outcome)]))
      const theirs = new Map(whoGroupsOf(whoGetsIn(t.policies, app.id, users, env, facts)).flatMap((g) => g.people.map((p) => [p.id, g.key] as const)))
      for (const [id, key] of theirs) expect(`${app.id} ${id} ${mine.get(id)}`).toBe(`${app.id} ${id} ${key}`)
    }
  })

  it('settles GitHub with the office network and a registered laptop', () => {
    const outcomes = new Set(personAccess(t.policies, 'github', users, env, office).map((p) => p.outcome))
    expect(outcomes.has('depends')).toBe(false)
    expect([...outcomes].some((o) => o === '1fa' || o === '2fa')).toBe(true)
  })

  it('says what a Depends answer turns on, and the possible outcomes strictest first', () => {
    const people = t.apps.flatMap((a) => personAccess(t.policies, a.id, users, env))
    const depends = people.filter((p) => p.outcome === 'depends')
    expect(depends.length).toBeGreaterThan(0)
    for (const p of depends) {
      expect(p.dependsOn.length).toBeGreaterThan(0)
      expect(p.possible.length).toBeGreaterThan(1)
      const rank = (d: string) => ['deny', '2fa', '1fa'].indexOf(d)
      expect([...p.possible].sort((a, b) => rank(a) - rank(b))).toEqual(p.possible)
    }
    expect(depends.some((p) => p.dependsOn.includes('network'))).toBe(true)
  })
})

describe('flip access, the words', () => {
  it('reads the facets in the If menu words, and the decisions in the badge words', () => {
    expect(dependsWords({ dependsOn: ['network', 'device'], possible: ['2fa', 'deny'] })).toBe('Depends on network zone and device · Allow with 2FA or Deny')
    expect(dependsWords({ dependsOn: ['network', 'device', 'time'], possible: ['deny', '1fa'] })).toBe(
      'Depends on network zone, device and sign-in time · Deny or Allow on 1 factor',
    )
    expect(ruleWords({ id: 'r', name: 'Corporate device', n: 1 })).toBe('Rule 1 · Corporate device')
    expect(ruleWords({ id: 'fallback', name: 'Nothing else matched', n: null })).toBe('Nothing else matched')
  })

  it('maps unknown conditions to network, device and time, each once, in that order', () => {
    const u = (typeId: string, missing: string[]) => ({ typeId, missing }) as never
    expect(dependsOnOf({ unknowns: [u('schedule', ['time']), u('fingerprint', ['device.agent']), u('zone', ['location'])] })).toEqual(['network', 'device', 'time'])
    expect(dependsOnOf({ unknowns: [u('custom-thing', ['address']), u('zone', [])] })).toEqual(['network'])
  })
})

describe('flip access, the conditions', () => {
  it('states nothing when nothing is set', () => {
    expect(conditionsSet(NO_CONDITIONS)).toBe(false)
    expect(factsOfConditions(NO_CONDITIONS, zones)).toBeUndefined()
  })

  it('builds the facts through the sign-in form, with no person or application', () => {
    expect(office.network?.address).toBe('203.0.113.24')
    expect(office.device?.platform).toBe('windows')
    expect('personId' in office || 'appId' in office).toBe(false)
    const night = factsOfConditions({ origin: null, device: null, time: 'weekend' }, zones, '2026-12-07')!
    expect(night.when).toMatchObject({ date: '2026-12-12', time: '11:00' })
  })

  it('finds the next such day, today included', () => {
    expect(nextDay('2026-12-07', [1])).toBe('2026-12-07')
    expect(nextDay('2026-12-12', [1, 2, 3, 4, 5])).toBe('2026-12-14')
  })
})

describe('flip access, the groups', { timeout: 60000 }, () => {
  it('stacks the rows in outcome order, each group once', () => {
    for (const app of t.apps) {
      const { rows, empty } = accessByApp(t.policies, app.id, users, t.groups, env)
      const order = rows.map((r) => ACCESS_ORDER.indexOf(r.outcome))
      expect([...order].sort((a, b) => a - b)).toEqual(order)
      const placed = rows.flatMap((r) => r.groups.map((g) => g.groupId))
      expect(new Set(placed).size).toBe(placed.length)
      expect(placed.length + empty.length).toBe(t.groups.length)
    }
  })

  it('counts a person in two groups in both, and marks members who differ from their group', () => {
    const one = (id: string, groupId: string, alsoGroupIds?: string[]): User => ({
      id,
      name: id,
      email: `${id}@mo.test`,
      groupId,
      ...(alsoGroupIds ? { alsoGroupIds } : {}),
      userType: 'Employee',
      role: 'Member',
    })
    const base = users[0]
    const people = [one('fa-two', base.groupId, ['engineering']), ...users]
    const e = envOf({ ...t, directory: { people, unlisted: 0 } })
    const { rows } = accessByApp(t.policies, 'github', people, t.groups, e, office)
    const groupsWith = rows.flatMap((r) => r.groups).filter((g) => g.members.some((m) => m.id === 'fa-two')).map((g) => g.groupId)
    expect(groupsWith).toEqual(expect.arrayContaining([base.groupId, 'engineering']))
    for (const r of rows)
      for (const g of r.groups) {
        for (const d of g.differs) expect(signature(d)).not.toBe(r.key)
        for (const m of g.members.filter((x: PersonAccess) => !g.differs.includes(x))) expect(signature(m)).toBe(r.key)
      }
  })
})
