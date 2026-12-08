import { describe, expect, it, vi } from 'vitest'

/* The Design line (check-fixture.ts): the twelve cases answer as verified only on the Design tenant. */
vi.mock('../../lines', async (o) => ({
  ...(await o<typeof import('../../lines')>()),
  LINE: 'design',
}))

import type { Policy } from '../../data'
import { resolveSignIn } from '../tenant-resolver'
import { factsOf, formOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseDecisionOf, caseFactsOf, caseForm, type CheckCase } from './check-cases'
import { designEnv, designTenant } from './check-fixture'
import { SIMULATOR_REVIEW, reviewCases, reviewCasesTitle } from './review-sim'

const t = designTenant()
const deps = {
  policies: t.policies,
  zones: t.zones,
  env: designEnv(t),
  savedSignIns: t.savedSignIns,
}
const policy = (id: string): Policy => {
  const p = t.policies.find((x) => x.id === id)
  if (!p) throw new Error(`No policy ${id}`)
  return p
}
/* A moved draft as Move policies makes one: its own id, still a draft, on HRMS. */
const movedHrms = (over: Partial<Policy> = {}): Policy => ({
  ...policy('sc-hrms-office'),
  id: 'mv-hrms',
  name: 'Moved HRMS',
  status: 'draft',
  movedFrom: ['Old HRMS'],
  ...over,
})

describe('reviewCases', () => {
  it('is on for Design', () => {
    expect(SIMULATOR_REVIEW).toBe(true)
  })

  it("runs only the cases on the policy's applications, in shelf order", () => {
    const rows = reviewCases([policy('sc-hrms-office')], deps)
    expect(rows.map((r) => r.caseId)).toEqual(['kavya-office', 'neha-home', 'kavya-denied'])
    expect(rows.every((r) => r.policyId === 'sc-hrms-office')).toBe(true)
    expect(rows.map((r) => r.title)).toEqual(['In the office', 'At home', 'From a denied address'])
  })

  it('answers each case with the policy as its own substitute', () => {
    for (const p of [policy('sc-corporate-devices'), movedHrms()]) {
      for (const r of reviewCases([p], deps)) {
        const c = CHECK_CASES.find((x) => x.id === r.caseId)!
        const form = caseForm(c, t.savedSignIns, t.zones)!
        expect(r.decision, r.caseId).toBe(
          caseDecisionOf(
            resolveSignIn(t.policies, factsOf(form, t.zones).facts, deps.env, {
              substitute: p,
            }),
          ),
        )
      }
    }
  })

  it('reads the draft as drafted: an edit to the draft changes its answer', () => {
    const stored = reviewCases([policy('sc-hrms-office')], deps)
    expect(stored.find((r) => r.caseId === 'kavya-office')?.decision).toBe('2fa')
    /* Its office rule taken out: only "Nothing else matched" (Deny) is left. */
    const edited = reviewCases([{ ...policy('sc-hrms-office'), status: 'draft', rules: [] }], deps)
    expect(edited.find((r) => r.caseId === 'kavya-office')?.decision).toBe('deny')
  })

  it('answers the verified cases as expected when the live policy is the substitute', () => {
    const live = t.policies.filter((p) => p.type === 'App Access' && p.status === 'active')
    const rows = reviewCases(live, deps)
    for (const r of rows) expect(r.decision, r.caseId).toBe(CHECK_CASES.find((c) => c.id === r.caseId)!.expected)
    expect(new Set(rows.map((r) => r.caseId)).size).toBe(CHECK_CASES.length)
  })

  it('handles a list of two policies, each with its own cases', () => {
    const rows = reviewCases([movedHrms(), policy('sc-box-engineering')], deps)
    expect(rows.map((r) => `${r.policyId}:${r.caseId}`)).toEqual([
      'mv-hrms:kavya-office',
      'mv-hrms:neha-home',
      'mv-hrms:kavya-denied',
      'sc-box-engineering:tanmay-two',
    ])
  })

  it('runs a moved draft on other applications as if on its own app, without the no-policy example', () => {
    const app = t.apps.find((a) => !CHECK_CASES.some((c) => caseFactsOf(c, t.savedSignIns)?.appId === a.id))!
    const moved = movedHrms({ appIds: [app.id] })
    const rows = reviewCases([moved], deps)
    expect(rows.map((r) => r.caseId)).toEqual(CHECK_CASES.filter((c) => c.group !== 'no-policy').map((c) => c.id))
    for (const r of rows) {
      const facts = caseFactsOf(CHECK_CASES.find((c) => c.id === r.caseId)!, t.savedSignIns)!
      const form = formOf({ ...facts, appId: app.id }, t.zones)
      expect(r.decision, r.caseId).toBe(caseDecisionOf(resolveSignIn(t.policies, factsOf(form, t.zones).facts, deps.env, { substitute: moved })))
    }
    /* A live policy on the same app keeps its own apps' cases: none. */
    expect(reviewCases([{ ...moved, movedFrom: undefined }], deps)).toEqual([])
  })

  it('skips a case whose saved sign-in is missing, and a policy with no applications has none', () => {
    const lost: CheckCase = {
      id: 'lost',
      group: 'zones',
      title: 'Lost',
      glyph: 'office',
      savedId: 'ssi-gone',
      expected: 'deny',
    }
    expect(caseFactsOf(lost, t.savedSignIns)).toBeNull()
    expect(reviewCases([policy('sc-hrms-office')], deps, [lost, ...CHECK_CASES]).some((r) => r.caseId === 'lost')).toBe(false)
    expect(reviewCases([movedHrms({ appIds: [] })], deps)).toEqual([])
    expect(reviewCases([], deps)).toEqual([])
  })
})

describe('reviewCasesTitle', () => {
  it('carries the one number, or says there are none', () => {
    expect(reviewCasesTitle(0)).toBe('No examples for these applications')
    expect(reviewCasesTitle(1)).toBe('1 example sign-in')
    expect(reviewCasesTitle(4)).toBe('4 example sign-ins')
    for (const n of [0, 1, 4, 12]) expect(reviewCasesTitle(n).match(/\d+/g)?.length ?? 0).toBeLessThanOrEqual(1)
  })
})
