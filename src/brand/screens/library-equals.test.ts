import { describe, expect, it, vi } from 'vitest'

/* Zone and Device profile conditions read "=" on the Design line (rollout.ts `libraryEquals`). The flag is read once
   at load, so it is mocked before the modules are imported. */
vi.mock('../rollout', async (original) => ({ ...(await original<typeof import('../rollout')>()), shows: (change: string) => change === 'libraryEquals' }))

const { opWord, fixedEquals, pickMixed } = await import('./library-equals')
const { valueSource } = await import('./ConditionPopover')
const { conditionType } = await import('../data')

describe('library conditions read "=" (Design)', () => {
  it('says "=" for the affirmative and "≠" for a stored negation', () => {
    expect(opWord('zone', 'in zone')).toBe('=')
    expect(opWord('zone', 'not in zone')).toBe('≠')
    expect(opWord('fingerprint', 'matches')).toBe('=')
    expect(opWord('fingerprint', 'does not match')).toBe('≠')
    expect(opWord('group', 'in')).toBe('in')
  })

  it('draws only the affirmative as a fixed "="; a negation keeps its menu', () => {
    expect(fixedEquals('zone', 'in zone')).toBe(true)
    expect(fixedEquals('zone', 'not in zone')).toBe(false)
    expect(fixedEquals('fingerprint', 'matches')).toBe(true)
    expect(fixedEquals('group', 'in')).toBe(false)
  })
})

describe('pickMixed: one trusted device, or any number of health profiles', () => {
  const trusted = (id: string) => id.startsWith('t')
  it('ticks health profiles on and off', () => {
    expect(pickMixed([], 'h1', trusted)).toEqual(['h1'])
    expect(pickMixed(['h1'], 'h2', trusted)).toEqual(['h1', 'h2'])
    expect(pickMixed(['h1', 'h2'], 'h1', trusted)).toEqual(['h2'])
  })
  it('a trusted device replaces everything, and picking it again keeps it', () => {
    expect(pickMixed(['h1', 'h2'], 't1', trusted)).toEqual(['t1'])
    expect(pickMixed(['t1'], 't2', trusted)).toEqual(['t2'])
    expect(pickMixed(['t1'], 't1', trusted)).toEqual(['t1'])
  })
  it('ticking a health profile drops a trusted device', () => {
    expect(pickMixed(['t1'], 'h1', trusted)).toEqual(['h1'])
  })
})

describe('the device profile list', () => {
  const store = {
    fingerprints: [
      { id: 'fp-trust', name: 'Corporate laptop', mode: 'device' },
      { id: 'fp-health', name: 'Current OS', mode: 'os' },
    ],
    zones: [],
    hooks: [],
    go: () => {},
  } as never
  it('lists Device health first, ticked, and a Trusted device as a pick-one row', () => {
    const { options, single } = valueSource(conditionType('fingerprint'), [], store, () => undefined)
    expect(single).toBe(false)
    expect(options.map((o) => [o.value, !!o.single])).toEqual([
      ['fp-health', false],
      ['fp-trust', true],
    ])
  })
  it('keeps zones a multi-select', () => {
    expect(valueSource(conditionType('zone'), [], store, () => undefined).single).toBe(false)
  })
})
