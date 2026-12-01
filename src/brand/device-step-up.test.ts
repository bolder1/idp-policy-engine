import { describe, expect, it } from 'vitest'
import type { Rule } from './data'
import type { FingerprintProfile } from './fingerprint'
import { DEFAULT_STEP_UP, stepUpDecision, stepUpOf, stepUpProfile, stepUpWords } from './device-step-up'

const prof = (id: string, mode: 'device' | 'os', stepUp?: FingerprintProfile['stepUp']) =>
  ({ id, mode, stepUp }) as FingerprintProfile

const ruleNaming = (...ids: string[]) =>
  ({ when: { cards: [{ conditions: [{ id: 'c1', typeId: 'fingerprint', op: 'in', values: ids }] }] } }) as unknown as Pick<Rule, 'when'>

describe('device step-up', () => {
  it('reads a profile saved before the feature as the defaults', () => {
    expect(stepUpOf(prof('a', 'device'))).toEqual(DEFAULT_STEP_UP)
    expect(DEFAULT_STEP_UP).toEqual({ medium: 'mfa', high: 'deny' })
  })

  it('low keeps the rule, medium asks for MFA, high denies by default', () => {
    expect(stepUpDecision(DEFAULT_STEP_UP, '1fa', 'low')).toBe('1fa')
    expect(stepUpDecision(DEFAULT_STEP_UP, '1fa', 'medium')).toBe('2fa')
    expect(stepUpDecision(DEFAULT_STEP_UP, '1fa', 'high')).toBe('deny')
  })

  it("a rule's own Deny wins at every level", () => {
    for (const level of ['low', 'medium', 'high'] as const) expect(stepUpDecision({ medium: 'mfa', high: 'mfa' }, 'deny', level)).toBe('deny')
  })

  it('uses the first Trusted device profile the If names', () => {
    const profiles = [prof('os1', 'os'), prof('d1', 'device'), prof('d2', 'device')]
    expect(stepUpProfile(ruleNaming('os1', 'd2', 'd1'), profiles)?.id).toBe('d2')
    expect(stepUpProfile(ruleNaming('os1'), profiles)).toBeNull()
  })

  it('says each level in plain words', () => {
    expect(stepUpWords(DEFAULT_STEP_UP, 'low')).toBe('Allow')
    expect(stepUpWords(DEFAULT_STEP_UP, 'medium')).toBe('Ask for MFA')
    expect(stepUpWords(DEFAULT_STEP_UP, 'high')).toBe('Deny')
    expect(stepUpWords({ medium: 'mfa', high: 'deny', mediumMethod: 'no-such-method' }, 'medium')).toBe('Ask for MFA')
  })
})
