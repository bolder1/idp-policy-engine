import { describe, expect, it } from 'vitest'
import { attentionLines } from './attention'
import type { ActivityRow } from '../screens/sign-in-tests/activity'

/* Needs attention (rollout.ts dashboardAttention): the lines are worked out from the week's rows, never seeded. */
const row = (appId: string, who: string, result: ActivityRow['result'], weight: number) => ({ appId, who, result, weight }) as ActivityRow
const workday = { id: 'workday', name: 'Workday' }
const slack = { id: 'slack', name: 'Slack' }

describe('Needs attention', () => {
  it('names the app with no policy that the most sign-ins were blocked at, with its count', () => {
    const lines = attentionLines([row('workday', 'Ana', 'blocked', 1200.4), row('workday', 'Ben', 'blocked', 746), row('jira', 'Cy', 'blocked', 500)], [workday], [])
    expect(lines[0]).toMatchObject({ key: 'no-policy', title: 'Workday has no policy', sub: '1,946 sign-ins blocked this week', fix: 'Add policy', go: { to: 'app', appId: 'workday' } })
  })
  it('falls back to its sign-ins when nothing was blocked there', () => {
    const [line] = attentionLines([row('workday', 'Ana', 'allowed', 30)], [workday], [])
    expect(line.sub).toBe('30 sign-ins this week')
  })
  it('names the busiest app whose policy is not active, and the person blocked most', () => {
    const lines = attentionLines([row('slack', 'Ana', 'allowed', 400), row('jira', 'Ben', 'blocked', 1), row('jira', 'Ben', 'blocked', 2)], [], [slack])
    expect(lines.map((l) => l.title)).toEqual(["Slack's policy is not active", 'Ben was blocked most'])
    expect(lines[1]).toMatchObject({ sub: '3 times this week', go: { to: 'user', name: 'Ben' } })
  })
  it('says nothing with nothing behind it, and three lines at most, most sign-ins first', () => {
    expect(attentionLines([], [workday], [slack])).toEqual([])
    const lines = attentionLines([row('workday', 'Ana', 'blocked', 10), row('slack', 'Ana', 'allowed', 50)], [workday], [slack])
    expect(lines.map((l) => l.key)).toEqual(['not-active', 'no-policy', 'blocked-person'])
    expect(lines.length).toBeLessThanOrEqual(3)
  })
})
