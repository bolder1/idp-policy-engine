import { describe, expect, it } from 'vitest'

import { ROLLOUT } from './rollout'
import { rememberSpan, spanPatch, spanText, validSpan } from './remember'
import whatSrc from './screens/board/WhatEditor.tsx?raw'

/* Remember MFA in days, hours and minutes (rollout.ts `rememberDhm`), and Remember MFA and Force MFA on each login as
   one or the other (`mfaExclusive`). The fields' arithmetic is run; the switches' wiring is pinned on the source. */
describe('Remember MFA in days, hours and minutes', () => {
  it('is on the Design line only', () => {
    expect(ROLLOUT.rememberDhm).toEqual(['design', 'handoff', 'tester'])
    expect(ROLLOUT.mfaExclusive).toEqual(['design', 'handoff', 'tester'])
  })
  it('splits a stored window into its three fields, whatever unit it was stored in', () => {
    expect(rememberSpan({ rememberDays: 30 })).toEqual({ days: 30, hours: 0, minutes: 0 })
    expect(rememberSpan({ rememberFor: { amount: 26, unit: 'hours' } })).toEqual({ days: 1, hours: 2, minutes: 0 })
    expect(rememberSpan({ rememberFor: { amount: 95, unit: 'minutes' } })).toEqual({ days: 0, hours: 1, minutes: 35 })
  })
  it('writes the window in the largest unit that holds it whole, keeping days for readers that know only days', () => {
    expect(spanPatch({ days: 2, hours: 0, minutes: 0 })).toEqual({ rememberFor: { amount: 2, unit: 'days' }, rememberDays: 2 })
    expect(spanPatch({ days: 1, hours: 2, minutes: 0 })).toEqual({ rememberFor: { amount: 26, unit: 'hours' }, rememberDays: undefined })
    expect(spanPatch({ days: 0, hours: 1, minutes: 30 })).toEqual({ rememberFor: { amount: 90, unit: 'minutes' }, rememberDays: undefined })
    /* And reads back as it was typed. */
    expect(rememberSpan(spanPatch({ days: 3, hours: 4, minutes: 5 }))).toEqual({ days: 3, hours: 4, minutes: 5 })
  })
  it('takes at least a minute, at most 365 days, 23 hours and 59 minutes', () => {
    expect(validSpan({ days: 0, hours: 0, minutes: 0 })).toBe(false)
    expect(validSpan({ days: 0, hours: 0, minutes: 1 })).toBe(true)
    expect(validSpan({ days: 366, hours: 0, minutes: 0 })).toBe(false)
    expect(validSpan({ days: 0, hours: 24, minutes: 0 })).toBe(false)
    expect(validSpan({ days: 0, hours: 0, minutes: 60 })).toBe(false)
    expect(validSpan({ days: 365, hours: 23, minutes: 59 })).toBe(true)
  })
  it('says the window as its parts', () => {
    expect(spanText({ days: 1, hours: 2, minutes: 30 })).toBe('1 day 2 hours 30 minutes')
    expect(spanText({ days: 0, hours: 0, minutes: 1 })).toBe('1 minute')
  })
})

describe('Remember MFA and Force MFA on each login, one or the other', () => {
  const code = whatSrc.replace(/\/\*[\s\S]*?\*\//g, '')
  it('unticks Force MFA when Remember MFA is ticked, and the other way round', () => {
    expect(code).toContain('onPatch(MFA_EXCLUSIVE && rememberMfa ? { rememberMfa, forceMfaEachLogin: false } : { rememberMfa })')
    expect(code).toContain('onPatch(MFA_EXCLUSIVE && forceMfaEachLogin ? { forceMfaEachLogin, rememberMfa: false } : { forceMfaEachLogin })')
  })
  it('draws the three fields under Remember MFA', () => {
    expect(code).toContain('REMEMBER_DHM ? <RememberSpanFields rule={rule} onPatch={onPatch} /> : <RememberFor rule={rule} onPatch={onPatch} />')
  })
})
