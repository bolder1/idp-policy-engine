import { describe, expect, it, vi } from 'vitest'

/* rollout.ts nearestMiss on the showcase tenant's modelled week, read as the Design line reads it: every change set to
   Design is on, as it is there. */
vi.mock('../../rollout', async (original) => {
  const m = await original<typeof import('../../rollout')>()
  return { ...m, shows: (c: keyof typeof m.ROLLOUT) => (m.ROLLOUT[c] as readonly string[]).includes('design') }
})

const { showcaseTenant } = await import('../../fixtures')
const { envOf } = await import('../tenant-resolver')
const { SAMPLE_DAY } = await import('../monitor-sample')
const { signInActivity } = await import('./activity')
const { NO_POLICY_ID } = await import('../../no-global-default')
const { resolveSignIn } = await import('../tenant-resolver')
const { factsOf, formOf } = await import('../testing/sign-in-form')
const { rowsRead } = await import('../testing/rows-read')
const { engineRun } = await import('./engine-run')
const { denyReasonOf } = await import('./deny-reason')
const { lastSignInOf } = await import('../../dashboard/week')

const t = showcaseTenant()
const policies = t.policies.filter((p) => !p.isSystem)
const rows = signInActivity(policies, envOf({ ...t, policies }), SAMPLE_DAY, t.apps)
const fellThrough = (appId: string) => rows.filter((r) => r.appId === appId && r.result === 'blocked' && r.ruleKey === 'fallback' && r.policyId !== null && r.policyId !== NO_POLICY_ID)

describe('a refusal by Nothing else matched names what was missed (nearestMiss)', () => {
  it('says the device where only a corporate device was let in', () => {
    const google = fellThrough('google-workspace')
    expect(google.length).toBeGreaterThan(0)
    expect(new Set(google.map((r) => r.reason))).toEqual(new Set(['device']))
  })

  it('says the network or place where only the office was let in', () => {
    const hrms = fellThrough('hrms')
    expect(hrms.length).toBeGreaterThan(0)
    expect(new Set(hrms.map((r) => r.reason))).toEqual(new Set(['zone']))
  })

  it('keeps "No rule let this person in" where no policy decided', () => {
    const none = rows.filter((r) => r.result === 'blocked' && r.policyId === NO_POLICY_ID)
    expect(none.length).toBeGreaterThan(0)
    expect(none.every((r) => r.reason === 'default-deny')).toBe(true)
  })

  it('leaves a refusal by a deny rule as that rule says it', () => {
    const byRule = rows.filter((r) => r.result === 'blocked' && r.ruleKey !== 'fallback')
    for (const r of byRule) expect(r.reason).not.toBeNull()
  })

  it('says the same reason in Check access’s Why as on the Sign-in activity row', () => {
    const env = envOf({ ...t, policies })
    const refused = rows.filter((r) => r.result === 'blocked')
    expect(refused.length).toBeGreaterThan(10)
    for (const row of refused) {
      const form = formOf(row.facts, t.zones)
      const { facts } = factsOf(form, t.zones)
      const res = resolveSignIn(policies, facts, env)
      const ctx = { people: t.directory.people, apps: t.apps, zones: t.zones, rows: rowsRead(policies, null, form.appId, { zones: t.zones, fingerprints: t.fingerprints }) }
      const run = engineRun({ res, policies, form, facts, env, ctx })
      expect(`${row.app} · ${row.who} · ${row.from}: ${denyReasonOf(run)}`).toBe(`${row.app} · ${row.who} · ${row.from}: ${row.reason}`)
    }
  })
})

describe('the Dashboard’s Check access answers from the last sign-in (rollout.ts checkLastSignIn)', () => {
  it('finds each sign-in’s person by id, so a person picked in the widget finds their sign-ins', () => {
    expect(rows.every((r) => typeof r.facts.personId === 'string' && r.facts.personId.length > 0)).toBe(true)
  })

  it('says why Priya cannot get into HRMS: the network or place, as Sign-in activity and Why say it', () => {
    const last = lastSignInOf(rows, 'priya', 'hrms')
    expect(last?.result).toBe('blocked')
    expect(last?.reason).toBe('zone')
  })
})
