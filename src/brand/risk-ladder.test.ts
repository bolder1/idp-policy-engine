import { describe, expect, it } from 'vitest'

import type { Rule } from './data'
import { activeLadder, bandOf, bandRange, clampBands, ladderDecision, ladderLine, ladderProblem, storedBands, type RiskLadder } from './risk-ladder'

const L: RiskLadder = { middle: 'mfa', high: 'deny' }
const when = (typeId: string): Rule['when'] => ({ cards: [{ id: 'k', conditions: [{ id: 'c', typeId, operator: 'matches', values: ['fp-corp'] }] }] }) as Rule['when']

describe('risk ladder bands', () => {
  it('defaults to 40 and 70', () => {
    expect(bandOf(L, 39)).toBe('low')
    expect(bandOf(L, 40)).toBe('middle')
    expect(bandOf(L, 69)).toBe('middle')
    expect(bandOf(L, 70)).toBe('high')
    expect([bandRange(L, 'low'), bandRange(L, 'middle'), bandRange(L, 'high')]).toEqual(['0–39', '40–69', '70–100'])
  })

  it('snaps to 5 and keeps the middle band at least one step wide', () => {
    expect(clampBands(42, 71, 'allow')).toEqual({ allow: 40, deny: 70 })
    expect(clampBands(70, 70, 'allow')).toEqual({ allow: 65, deny: 70 })
    expect(clampBands(50, 45, 'deny')).toEqual({ allow: 50, deny: 55 })
    expect(clampBands(-20, 140, 'deny')).toEqual({ allow: 5, deny: 100 })
  })

  it('never stores the defaults', () => {
    expect(storedBands({ allow: 40, deny: 70 })).toBeUndefined()
    expect(storedBands({ allow: 30, deny: 80 })).toEqual({ allow: 30, deny: 80 })
  })

  it('reads as one line for the card', () => {
    expect(ladderLine({ ...L, bands: { allow: 30, deny: 80 } })).toBe('30–79 Ask for MFA · 80–100 Deny')
  })
})

describe('risk ladder decisions', () => {
  it('keeps the rule’s own Allow below the first band', () => {
    expect(ladderDecision(L, '1fa', 12)).toMatchObject({ band: 'low', step: 'Allow', decision: '1fa' })
  })

  it('asks for MFA in the middle band, and denies in the high band', () => {
    expect(ladderDecision(L, '1fa', 52)).toMatchObject({ band: 'middle', step: 'Ask for MFA', decision: '2fa' })
    expect(ladderDecision(L, '1fa', 86)).toMatchObject({ band: 'high', step: 'Deny', decision: 'deny' })
  })

  it('lets the high band ask for MFA instead', () => {
    expect(ladderDecision({ ...L, high: 'mfa' }, '1fa', 86)).toMatchObject({ step: 'Ask for MFA', decision: '2fa' })
  })

  it('lets a grace period, limited access or an alert through on the rule’s factors', () => {
    for (const middle of ['grace', 'limited', 'alert'] as const) expect(ladderDecision({ ...L, middle }, '1fa', 50).decision).toBe('1fa')
  })

  it('treats no score as the middle band', () => {
    expect(ladderDecision(L, '1fa', null)).toMatchObject({ score: null, band: 'middle', decision: '2fa' })
  })

  it('only applies on an Allow whose If names a device profile', () => {
    const rule = { when: when('fingerprint'), decision: '1fa', riskLadder: L } as Pick<Rule, 'when' | 'decision' | 'riskLadder'>
    expect(activeLadder(rule)).toBe(L)
    expect(activeLadder({ ...rule, decision: 'deny' })).toBeNull()
    expect(activeLadder({ ...rule, when: when('zone') })).toBeNull()
    expect(activeLadder({ ...rule, riskLadder: undefined })).toBeNull()
  })
})

describe('risk ladder fields', () => {
  it('asks a grace period for its days or its date', () => {
    expect(ladderProblem({ ...L, middle: 'grace' })).toBe('Enter 1 to 180 days.')
    expect(ladderProblem({ ...L, middle: 'grace', graceDays: 30 })).toBeNull()
    expect(ladderProblem({ ...L, middle: 'grace', graceBy: 'date' })).toBe('Select a due date.')
    expect(ladderProblem({ ...L, middle: 'grace', graceBy: 'date', graceDate: '2026-12-31' })).toBeNull()
  })

  it('asks limited access for its hours', () => {
    expect(ladderProblem({ ...L, middle: 'limited', limitHours: 25 })).toBe('Enter 1 to 24 hours.')
    expect(ladderProblem({ ...L, middle: 'limited', limitHours: 8 })).toBeNull()
  })
})
