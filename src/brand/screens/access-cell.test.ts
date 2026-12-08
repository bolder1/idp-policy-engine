import { describe, expect, it } from 'vitest'

import { EVERYONE, blankPolicy, rule, type App, type Group, type Policy, type User } from '../data'
import { cellPolicyName, cellStory, gapWords, rulesFor } from './access-cell'

const app: App = { id: 'hrms', name: 'HRMS' } as App
const finance: Group = { id: 'finance', name: 'Finance', memberCount: 3 } as Group
const legal: Group = { id: 'legal', name: 'Legal', memberCount: 2 } as Group
const directory: User[] = [{ id: 'u1', name: 'Mehak Rao', groupId: 'finance' } as User]

function policy(over: Partial<Policy>): Policy {
  return { ...blankPolicy('HRMS access', ['hrms']), status: 'active', ...over }
}

describe('access cell story', () => {
  it('lists the rules that reach the group, numbered by their place in the policy', () => {
    const p = policy({
      rules: [
        rule({ name: 'Legal only', decision: 'deny', who: { groupIds: ['legal'], userIds: [] } }),
        rule({ name: 'Finance office', decision: '2fa', who: { groupIds: ['finance'], userIds: [] } }),
        rule({ name: 'Everyone', decision: '1fa' }),
      ],
    })
    expect(rulesFor(p, finance, directory).map((r) => [r.n, r.rule.name])).toEqual([
      [2, 'Finance office'],
      [3, 'Everyone'],
    ])
    const s = cellStory(app, finance, p, [p], directory)
    expect(s.kind).toBe('covered')
    expect(s.decision).toBe('2fa')
  })

  it('a named member reaches their group', () => {
    const p = policy({ rules: [rule({ name: 'Mehak', decision: 'deny', who: { groupIds: [], userIds: ['u1'] } })] })
    expect(rulesFor(p, finance, directory)).toHaveLength(1)
    expect(rulesFor(p, legal, directory)).toHaveLength(0)
  })

  it('a gap on an application with no policy can start one', () => {
    expect(cellStory(app, finance, null, [], directory)).toMatchObject({ kind: 'open-gap', owner: null })
  })

  it('a gap on an application that has its policy says why', () => {
    const draft = policy({ status: 'draft' })
    expect(cellStory(app, finance, null, [draft], directory)).toMatchObject({ kind: 'owned-gap', why: 'draft' })
    const narrow = policy({ audience: { everyone: false, groupIds: ['legal'], userIds: [] } })
    expect(cellStory(app, finance, null, [narrow], directory).why).toBe('audience')
    const noRule = policy({ audience: EVERYONE, rules: [] })
    expect(cellStory(app, finance, null, [noRule], directory).why).toBe('no-rule')
    expect(gapWords('no-rule', 'Finance')).toBe('No rule reaches Finance.')
  })
})

describe('cellPolicyName', () => {
  it('names the pair, and numbers it when taken', () => {
    expect(cellPolicyName('HRMS', 'Finance', [])).toBe('HRMS for Finance')
    expect(cellPolicyName('HRMS', 'Finance', ['hrms for finance'])).toBe('HRMS for Finance 2')
  })
  it('stays inside the 50-character field', () => {
    const long = 'A'.repeat(40)
    expect(cellPolicyName(long, 'Finance', []).length).toBeLessThanOrEqual(50)
    expect(cellPolicyName(long, 'Finance', [cellPolicyName(long, 'Finance', [])]).length).toBeLessThanOrEqual(50)
  })
})
