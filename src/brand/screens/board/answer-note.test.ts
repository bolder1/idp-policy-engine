import { describe, expect, it } from 'vitest'
import type { TenantResolution } from '../tenant-resolver'
import { MISSING_NOTE, definiteOf, missingOf, tokenOfFact } from './answer-note'

const step = (index: number, match: 'yes' | 'no' | 'unknown', missing: string[] = []) => ({
  index,
  match,
  conditions: [{ missing }],
})

/* Rules 2 and 3 check the device and the network, which the test left out; rule 4 matches; the definite reading
   lands on rule 4 and allows. */
const depends = {
  status: 'depends',
  decision: null,
  trace: {
    hitIndex: 3,
    decision: 'allow',
    steps: [step(0, 'no'), step(1, 'unknown', ['device.platform', 'device.integrity']), step(2, 'unknown', ['address']), step(3, 'yes'), step(4, 'unknown', ['risk'])],
  },
} as unknown as TenantResolution

describe('Phase 1: always an answer (answer-note.ts)', () => {
  it('reads a run that depends by its definite decision', () => {
    const d = definiteOf(depends)
    expect(d.status).toBe('decided')
    expect(d.decision).toBe('allow')
  })

  it('leaves a decided run alone', () => {
    const decided = { ...depends, status: 'decided', decision: 'deny' } as TenantResolution
    expect(definiteOf(decided)).toBe(decided)
    expect(missingOf(decided)).toBeNull()
  })

  it('names the rows to add, in form order, from the unread rules above the decider only', () => {
    expect(missingOf(depends)).toEqual({ tokens: ['from', 'device'], rules: [2, 3] })
  })

  it('maps each fact to its form row', () => {
    expect(tokenOfFact('device.browser')).toBe('device')
    expect(tokenOfFact('location.city')).toBe('from')
    expect(tokenOfFact('asn')).toBe('from')
    expect(tokenOfFact('time')).toBe('when')
    expect(tokenOfFact('app')).toBeNull()
  })

  it('says it generically, with the fix, in sentence case', () => {
    expect(MISSING_NOTE).toMatch(/answer may change/)
    expect(MISSING_NOTE).toMatch(/Add sign-in conditions/)
    expect(MISSING_NOTE).not.toMatch(/device|network/i)
  })
})
