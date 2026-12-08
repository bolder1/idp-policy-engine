import { describe, expect, it } from 'vitest'
import { NOT_TESTABLE, rulesWords, testAvailability, type TestAvailabilityInput } from './test-availability'

/* When Test sign-in may run (owner, 7 Dec 2026): every rule whole and saved first; one reason at a time. */
const ok: TestAvailabilityInput = { canTest: true, ruleCount: 3, gapRules: [], fallbackGap: false, unsavedRules: [], fallbackUnsaved: false }

describe('test availability', () => {
  it('runs when every rule is whole and saved', () => {
    expect(testAvailability(ok)).toEqual({ on: true })
  })

  it('keeps the existing reason for a policy that decides no sign-in', () => {
    expect(testAvailability({ ...ok, canTest: false, unsavedRules: [1] })).toEqual({ on: false, reason: NOT_TESTABLE })
  })

  it('asks for a rule first', () => {
    expect(testAvailability({ ...ok, ruleCount: 0 })).toEqual({ on: false, reason: 'Add a rule to test a sign-in' })
  })

  it('waits for a rule being made: finishing comes before saving', () => {
    expect(testAvailability({ ...ok, gapRules: [3], unsavedRules: [3] })).toEqual({ on: false, reason: 'Finish rule 3 to test a sign-in' })
    expect(testAvailability({ ...ok, fallbackGap: true })).toEqual({ on: false, reason: 'Finish Nothing else matched to test a sign-in' })
  })

  it('waits for Save rule', () => {
    expect(testAvailability({ ...ok, unsavedRules: [2] })).toEqual({ on: false, reason: 'Save rule 2 to test a sign-in' })
    expect(testAvailability({ ...ok, unsavedRules: [3, 1], fallbackUnsaved: true })).toEqual({ on: false, reason: 'Save rules 1 and 3 and Nothing else matched to test a sign-in' })
  })

  it('names the rules as the cards number them', () => {
    expect(rulesWords([2])).toBe('rule 2')
    expect(rulesWords([5, 2, 3])).toBe('rules 2, 3 and 5')
  })

  it('never says login', () => {
    const reasons = [
      testAvailability({ ...ok, ruleCount: 0 }),
      testAvailability({ ...ok, gapRules: [1] }),
      testAvailability({ ...ok, unsavedRules: [1] }),
    ].map((r) => (r.on ? '' : r.reason))
    for (const r of reasons) expect(r).not.toMatch(/log ?in/i)
  })
})
