import { describe, expect, it } from 'vitest'
import type { SimEnv } from '../simulate'
import { realWeight, sampleWeight } from './test-dock'

/* rollout.ts weightedWeek: a modelled sign-in stands for as many of the week's as its kind really makes. */
const env = { library: { people: [{ id: 'u-in', groupId: 'g-eng' }, { id: 'u-out', groupId: 'g-sales' }] } } as unknown as SimEnv
const forEng = { audience: { everyone: false, groupIds: ['g-eng'], userIds: [] } }
const sample = (id: string, address: string, personId: string) => ({ id, address, facts: { personId } })

describe('realWeight', () => {
  it('counts a sign-in from the office for far more than one from a Tor exit', () => {
    const office = realWeight(sample('p-0', '203.0.113.24', 'u-in'), forEng, env)
    const tor = realWeight(sample('p-0', '192.0.2.66', 'u-in'), forEng, env)
    expect(office).toBe(Math.round(sampleWeight('p-0') * 2.4))
    expect(office).toBeGreaterThan(tor * 20)
  })

  it('counts someone outside the audience for a tenth of a member', () => {
    const member = realWeight(sample('p-1', '192.0.2.10', 'u-in'), forEng, env)
    const outsider = realWeight(sample('p-1', '192.0.2.10', 'u-out'), forEng, env)
    expect(outsider).toBe(Math.max(1, Math.round(sampleWeight('p-1') * 1.2 * 0.1)))
    expect(member).toBeGreaterThan(outsider * 5)
  })

  it('treats everyone as inside an audience of everyone', () => {
    const all = { audience: { everyone: true, groupIds: [], userIds: [] } }
    expect(realWeight(sample('p-2', '192.0.2.10', 'u-out'), all, env)).toBe(Math.round(sampleWeight('p-2') * 1.2))
  })

  it('never lets a sign-in stand for nothing', () => {
    expect(realWeight(sample('p-3', '192.0.2.66', 'u-out'), forEng, env)).toBeGreaterThanOrEqual(1)
  })
})
