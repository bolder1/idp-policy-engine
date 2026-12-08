import { afterEach, describe, expect, it, vi } from 'vitest'

/* The Design tenant answers only on the Design line (check-fixture.ts): under vitest `LINE` is null, so it is mocked. */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import type { Policy } from '../../data'
import { resolveSignIn } from '../tenant-resolver'
import { factsOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseDecisionOf, caseForm } from './check-cases'
import { designEnv, designTenant } from './check-fixture'
import {
  OLD_POLICY_DECIDES,
  SIMULATOR_COMPARE,
  carrySide,
  compareDecisionWord,
  compareTargetOf,
  isMovedDraft,
  liveLineOf,
  peekCarriedSide,
  samePillOf,
  simCompare,
  takeCarriedSide,
} from './sim-compare'

const t = designTenant()
const env = designEnv(t)

/* A case's sign-in, laid on another person and application: the facts a Run would read. */
const factsFor = (caseId: string, personId: string, appId: string) => {
  const c = CHECK_CASES.find((x) => x.id === caseId)!
  const f = caseForm(c, t.savedSignIns ?? [], t.zones)!
  return factsOf({ ...f, personId, appId }, t.zones).facts
}

describe('Live · Draft on the Simulator (spec 6 Dec, 2.4)', () => {
  afterEach(() => {
    takeCarriedSide()
  })

  it('is on for Design', () => {
    expect(SIMULATOR_COMPARE).toBe(true)
  })

  it('finds the saved draft of the policy that answers: Salesforce for Sales', () => {
    const facts = factsFor('kavya-office', 'u-sales-1', 'salesforce')
    const target = compareTargetOf(t.policies, facts, env)
    expect(target?.kind).toBe('pending')
    expect(target?.saved.id).toBe('sc-salesforce-sales')
    /* The draft as the builder opens it: the saved draft's rules, the live ones kept on the stored policy. */
    expect(target?.draft.rules.map((r) => r.name)).toEqual(target?.saved.pendingDraft?.rules.map((r) => r.name))
    expect(target?.saved.rules).toBe(t.policies.find((p) => p.id === 'sc-salesforce-sales')!.rules)
  })

  it('offers nothing where the policy that answers has no draft', () => {
    expect(compareTargetOf(t.policies, factsFor('kavya-office', 'u-hr-1', 'hrms'), env)).toBeNull()
    expect(compareTargetOf(t.policies, { personId: 'u-hr-1' }, env)).toBeNull()
  })

  it('says Differs when the draft answers otherwise, and the live side is the stored list as it decides', () => {
    const facts = factsFor('kavya-office', 'u-sales-1', 'salesforce')
    const target = compareTargetOf(t.policies, facts, env)!
    const view = simCompare(target, t.policies, facts, env)
    const live = caseDecisionOf(resolveSignIn(t.policies, facts, env))
    const draft = caseDecisionOf(resolveSignIn(t.policies, facts, env, { substitute: target.draft }))
    expect(view.draft).toBe(draft)
    expect(view.live).toEqual({ kind: 'decision', decision: live, same: false })
    expect(liveLineOf(view)).toBe(`Live: ${compareDecisionWord(live)}`)
    expect(samePillOf(view)).toBe('Differs')
  })

  it('says Same when both answer alike', () => {
    const facts = factsFor('aisha-agentless', 'u-sales-1', 'salesforce')
    const view = simCompare(compareTargetOf(t.policies, facts, env)!, t.policies, facts, env)
    expect(view.live.kind === 'decision' && view.live.same).toBe(true)
    expect(samePillOf(view)).toBe('Same')
  })

  it('says "Old policy decides" for a migrated draft, with no decision made up and no pill', () => {
    const moved: Policy = { ...t.policies.find((p) => p.id === 'sc-hrms-office')!, id: 'mv-hrms', name: 'HRMS (moved)', status: 'draft', movedFrom: ['HRMS login'], appIds: ['workday'] }
    expect(isMovedDraft(moved)).toBe(true)
    const policies = [...t.policies.filter((p) => p.id !== 'sc-workday-hr'), moved]
    const facts = factsFor('kavya-office', 'u-hr-1', 'workday')
    const target = compareTargetOf(policies, facts, env)
    expect(target?.kind).toBe('moved')
    expect(target?.saved.id).toBe('mv-hrms')
    const view = simCompare(target!, policies, facts, env)
    expect(view.live).toEqual({ kind: 'old' })
    expect(view.draft).toBe(caseDecisionOf(resolveSignIn(policies, facts, env, { substitute: target!.draft })))
    expect(liveLineOf(view)).toBe(`Live: ${OLD_POLICY_DECIDES}`)
    expect(samePillOf(view)).toBeNull()
    /* Approved or published, it is no longer under review. */
    expect(isMovedDraft({ ...moved, status: 'active' })).toBe(false)
  })

  it('says a decision in the house words, and Can’t tell for one that reaches more than one', () => {
    expect(compareDecisionWord('2fa')).toBe('Allow with 2FA')
    expect(compareDecisionWord('deny')).toBe('Deny')
    expect(compareDecisionWord('depends')).toBe("Can't tell")
    expect(compareDecisionWord(null)).toBe("Can't tell")
  })

  it('carries a side from the builder once, and a peek does not take it', () => {
    expect(peekCarriedSide()).toBeNull()
    carrySide('draft')
    expect(peekCarriedSide()).toBe('draft')
    expect(peekCarriedSide()).toBe('draft')
    expect(takeCarriedSide()).toBe('draft')
    expect(takeCarriedSide()).toBeNull()
  })
})
