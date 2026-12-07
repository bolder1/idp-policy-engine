import { describe, expect, it } from 'vitest'
import { showcaseTenant } from '../fixtures'
import { envOf } from '../screens/tenant-resolver'
import { signInActivity, type ActivityRow } from '../screens/sign-in-tests/activity'
import { SAMPLE_DAY } from '../screens/monitor-sample'
import { policyFacts, recentMix } from './sources'
import type { Policy } from '../data'

const t = showcaseTenant()
const week = [...signInActivity(t.policies, envOf(t), SAMPLE_DAY, t.apps)].sort((a, b) => b.date.localeCompare(a.date) || b.when.localeCompare(a.when))
const order = (r: ActivityRow) => `${r.date} ${r.when.slice(4)}`

describe('recentMix (Recent sign-ins on the dashboard)', () => {
  const mixed = recentMix(week)
  const top = mixed.slice(0, 4)
  /* The most a tile shows: every one a different person, and When reads down in time. */
  const tile = mixed.slice(0, 8)

  it('reads newest first, one person a row, as far as the tallest tile shows', () => {
    expect(new Set(tile.map((r) => r.who)).size).toBe(tile.length)
    expect(tile.map(order)).toEqual([...tile.map(order)].sort().reverse())
  })

  it('keeps every row, once', () => {
    expect(mixed).toHaveLength(week.length)
    expect(new Set(mixed.map((r) => r.id)).size).toBe(week.length)
  })

  it('shows a different person on each of the top rows, newest first', () => {
    expect(new Set(top.map((r) => r.who)).size).toBe(top.length)
    expect(top.map(order)).toEqual([...top.map(order)].sort().reverse())
  })

  it('has a refusal in the top rows when the week has one', () => {
    expect(top.some((r) => r.result === 'blocked')).toBe(true)
  })

  it('needs no refusal when there is none, and copes with nothing', () => {
    const allowed = week.filter((r) => r.result === 'allowed')
    expect(recentMix(allowed).slice(0, 4).every((r) => r.result === 'allowed')).toBe(true)
    expect(recentMix([])).toEqual([])
  })
})

describe('policyFacts (Apps without a sign-in policy and Policy coverage)', () => {
  const policy = (id: string, appIds: string[], status: Policy['status'], movedFrom?: string[]) =>
    ({ id, type: 'App Access', isSystem: false, appIds, status, movedFrom }) as unknown as Policy
  const policies = [
    policy('p-live', ['a-live'], 'active'),
    policy('p-moved', ['a-moved'], 'draft', ['old-1']),
    policy('p-draft', ['a-draft'], 'draft'),
  ]
  const apps = [{ id: 'a-live' }, { id: 'a-moved' }, { id: 'a-draft' }, { id: 'a-none' }]
  const ids = (list: readonly { id: string }[]) => list.map((a) => a.id)

  it('leaves out an app its old policy still decides (appsWithoutCount)', () => {
    const f = policyFacts(policies, apps, true)
    expect(ids(f.onOld)).toEqual(['a-moved'])
    expect(ids(f.gaps)).toEqual(['a-none', 'a-draft'])
  })

  it('counts the list as coverage counts Policy not active plus No policy', () => {
    const f = policyFacts(policies, apps, true)
    expect(f.gaps).toHaveLength(f.waiting.length - f.onOld.length + f.bare.length)
  })

  it('keeps every app with no active policy where the old policy is not set apart', () => {
    const f = policyFacts(policies, apps, false)
    expect(f.onOld).toEqual([])
    expect(ids(f.gaps)).toEqual(['a-none', 'a-moved', 'a-draft'])
  })

  it('stops calling an app a gap once its moved draft is active, or a second policy is', () => {
    const live = policyFacts([...policies, policy('p-more', ['a-moved'], 'active')], apps, true)
    expect(ids(live.onOld)).toEqual([])
    expect(ids(live.gaps)).toEqual(['a-none', 'a-draft'])
  })
})
