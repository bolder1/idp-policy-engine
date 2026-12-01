import { describe, expect, it } from 'vitest'

import { REMEMBER_MAX, rememberPatch, rememberRangeText, rememberWindow, validRemember, windowText } from './remember'

/* Testers' sheet, 28 Nov 2026: Remember MFA took days only; the old console took days, hours and minutes. */
describe('Remember MFA as a number and a unit', () => {
  it('a rule saved in days reads as days, and one with no number reads 30 days', () => {
    expect(rememberWindow({ rememberDays: 7 })).toEqual({ amount: 7, unit: 'days' })
    expect(rememberWindow({})).toEqual({ amount: 30, unit: 'days' })
    expect(rememberWindow({ rememberDays: 7, rememberFor: { amount: 2, unit: 'hours' } })).toEqual({ amount: 2, unit: 'hours' })
  })

  it('says the window in words, one or many', () => {
    expect(windowText({ amount: 1, unit: 'days' })).toBe('1 day')
    expect(windowText({ amount: 2, unit: 'hours' })).toBe('2 hours')
    expect(windowText({ amount: 1, unit: 'minutes' })).toBe('1 minute')
  })

  it('a window in days keeps rememberDays for readers that know only days; another unit clears it', () => {
    expect(rememberPatch({ amount: 14, unit: 'days' })).toEqual({ rememberFor: { amount: 14, unit: 'days' }, rememberDays: 14 })
    expect(rememberPatch({ amount: 30, unit: 'minutes' })).toEqual({ rememberFor: { amount: 30, unit: 'minutes' }, rememberDays: undefined })
  })

  it('each unit has its own ceiling, and the error says it', () => {
    expect(validRemember(1, 'minutes')).toBe(true)
    expect(validRemember(0, 'hours')).toBe(false)
    expect(validRemember(REMEMBER_MAX.days + 1, 'days')).toBe(false)
    expect(validRemember(1.5, 'hours')).toBe(false)
    expect(rememberRangeText('hours')).toBe(`Enter 1 to ${REMEMBER_MAX.hours} hours.`)
  })
})
