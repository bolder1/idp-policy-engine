import { describe, expect, it } from 'vitest'

import { blankPolicy, card, cond, rule, when, type Policy, type Rule } from '../data'
import type { RiskLadder } from '../risk-ladder'
import { rawEnv, tracePolicy } from './simulate'

/* -----------------------------------------------------------------------------
   Decide by device risk in the engine (risk-ladder.ts, rollout `riskLadder`).

   The rule matches through its second card (a stated risk score above 0), and names a device profile in its first,
   so its ladder is live: the score picks the step, and the step is the policy's decision.
   -------------------------------------------------------------------------- */

const ladder: RiskLadder = { middle: 'mfa', high: 'deny' }
const policyWith = (over: Partial<Rule> = {}): Policy => ({
  ...blankPolicy('Typed', ['salesforce']),
  status: 'active',
  rules: [
    rule({
      name: 'Managed devices',
      when: when(card(cond('fingerprint', 'matches', ['fp-corp'])), card(cond('device-risk', 'above', ['0']))),
      decision: '1fa',
      riskLadder: ladder,
      ...over,
    }),
  ],
  fallback: rule({ name: 'Nothing else matched', decision: 'deny' }),
})
const at = (score: number) => ({ risk: { score, source: 'stated' as const } })

describe('a rule that decides by device risk', () => {
  it('allows on its own factors below the middle band', () => {
    const t = tracePolicy(policyWith(), at(12), rawEnv)
    expect(t.decision).toBe('1fa')
    expect(t.ladder).toMatchObject({ score: 12, band: 'low', step: 'Allow' })
  })

  it('asks for MFA in the middle band', () => {
    const t = tracePolicy(policyWith(), at(52), rawEnv)
    expect(t.decision).toBe('2fa')
    expect(t.ladder).toMatchObject({ band: 'middle', step: 'Ask for MFA' })
    expect(t.possible.map((o) => o.decision)).toEqual(['2fa'])
  })

  it('denies in the high band, at the rule’s own bands', () => {
    expect(tracePolicy(policyWith(), at(86), rawEnv).decision).toBe('deny')
    expect(tracePolicy(policyWith({ riskLadder: { ...ladder, bands: { allow: 30, deny: 90 } } }), at(86), rawEnv).decision).toBe('2fa')
  })

  it('decides as it always has without a ladder, and carries no ladder on the trace', () => {
    const t = tracePolicy(policyWith({ riskLadder: undefined }), at(86), rawEnv)
    expect(t.decision).toBe('1fa')
    expect(t).not.toHaveProperty('ladder')
  })
})
