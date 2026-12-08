import { describe, expect, it } from 'vitest'

import { FALLBACK_NAME, card, cond, when, type Rule } from '../../data'
import { DENY_ACTION_SUGGESTION, DENY_REASON_WORD, denyReasonOfRule, denyRef, nearestMiss, reasonOfCondition, type DenyReason, type PassedRule } from './deny-reason'

const rule = (over: Partial<Rule>): Partial<Pick<Rule, 'name' | 'when' | 'who'>> => ({ name: 'A rule', ...over })

describe('denyReasonOfRule', () => {
  it('names the first condition that is not about who', () => {
    expect(denyReasonOfRule(rule({ when: when(card(cond('zone', 'not in zone', ['z1']))) }))).toBe('zone')
    expect(denyReasonOfRule(rule({ when: when(card(cond('fingerprint', 'does not match', ['f1']))) }))).toBe('device')
    expect(denyReasonOfRule(rule({ when: when(card(cond('device-risk', 'above', ['70']))) }))).toBe('risk')
    expect(denyReasonOfRule(rule({ when: when(card(cond('time', 'not between', ['09:00', '18:00']))) }))).toBe('time')
  })

  it('says group when only who is asked, rule when nothing is, and default-deny for the last row', () => {
    expect(denyReasonOfRule(rule({ when: when(), who: { groupIds: ['g1'], userIds: [] } }))).toBe('group')
    expect(denyReasonOfRule(rule({ when: when() }))).toBe('rule')
    expect(denyReasonOfRule({ name: FALLBACK_NAME })).toBe('default-deny')
  })
})

describe('denial reasons', () => {
  it('has plain words and a reference for every reason', () => {
    const all: DenyReason[] = ['zone', 'device', 'risk', 'time', 'group', 'default-deny', 'rule']
    for (const r of all) {
      expect(DENY_REASON_WORD[r].length).toBeGreaterThan(10)
      expect(denyRef(r)).toBe(`Ref: ${r}`)
      expect(DENY_ACTION_SUGGESTION[r].length).toBeGreaterThan(10)
      expect(DENY_ACTION_SUGGESTION[r]).not.toMatch(/log ?in|\bAI\b|assistant/i)
      expect(DENY_REASON_WORD[r]).not.toMatch(/log ?in|\bAI\b|assistant/i)
    }
  })
})

describe('nearestMiss (a refusal by Nothing else matched, rollout.ts nearestMiss)', () => {
  const passed = (p: Partial<PassedRule>): PassedRule => ({ decision: '1fa', off: false, forThem: true, failed: [], ...p })

  it('names the first failing condition of the one rule meant for them', () => {
    expect(nearestMiss([passed({ failed: ['device'] })])).toBe('device')
    expect(nearestMiss([passed({ failed: ['zone', 'device'] })])).toBe('zone')
  })

  it('takes the rule they came closest to, the earlier on a tie', () => {
    const office = passed({ failed: ['zone', 'device'] })
    const remote = passed({ failed: ['device'] })
    expect(nearestMiss([office, remote])).toBe('device')
    expect(nearestMiss([passed({ failed: ['time'] }), passed({ failed: ['zone'] })])).toBe('time')
  })

  it('never names a rule that denies, is switched off, or is for other people', () => {
    const rules = [passed({ decision: 'deny', failed: ['risk'] }), passed({ off: true, failed: ['time'] }), passed({ forThem: false, failed: ['zone'] }), passed({ failed: ['zone', 'device'] })]
    expect(nearestMiss(rules)).toBe('zone')
  })

  it('says group when every rule that lets people in is for other people', () => {
    expect(nearestMiss([passed({ forThem: false, failed: [] }), passed({ forThem: false, failed: ['device'] })])).toBe('group')
  })

  it('keeps default-deny with no rule that lets anyone in, or a miss no reason names', () => {
    expect(nearestMiss([])).toBe('default-deny')
    expect(nearestMiss([passed({ decision: 'deny', failed: ['zone'] })])).toBe('default-deny')
    expect(nearestMiss([passed({ failed: [null] })])).toBe('default-deny')
    expect(nearestMiss([passed({ failed: [null, 'time'] })])).toBe('time')
  })

  it('reads a failing condition by its type', () => {
    expect(reasonOfCondition('zone')).toBe('zone')
    expect(reasonOfCondition('fingerprint')).toBe('device')
    expect(reasonOfCondition('device-risk')).toBe('risk')
    expect(reasonOfCondition('schedule')).toBe('time')
    expect(reasonOfCondition('label')).toBeNull()
  })
})
