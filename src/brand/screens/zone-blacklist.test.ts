import { describe, expect, it } from 'vitest'

import { blankPolicy, card, cond, denyKey, emptyLocation, pruneDeny, renameDeny, rule, when, withDeny, type Policy, type Zone } from '../data'
import { BLACKLIST_NAME, rawEnv, tracePolicy, type SimEnv } from './simulate'
import type { SignInFacts } from './sign-in-facts'
import { blacklistHit, zoneMember } from './zone-match'

/* -----------------------------------------------------------------------------
   Whitelist and blacklist inside a zone (rollout `zoneBlacklist`; owner, 30 Nov 2026).

   Each entry picks Allow (Whitelist) or Deny (Blacklist). A blacklisted entry is no part of the zone's match, and a
   sign-in on it is refused by a policy that names the zone before any of its rules runs.
   -------------------------------------------------------------------------- */

const office: Zone = {
  id: 'office',
  name: 'Office',
  kind: 'allowed',
  ip: ['203.0.113.0/24', '203.0.113.66'],
  asn: [],
  location: { ...emptyLocation(), countries: ['Russia'] },
  usedIn: 1,
  deny: [denyKey.net('203.0.113.66'), denyKey.place('country', 'Russia')],
}
const at = (address: string): SignInFacts => ({ network: { address, source: 'typed' } })
const env: SimEnv = { ...rawEnv, library: { zones: [office], fingerprints: [], people: [], groups: [], methods: [], policies: [] } }

const policyNaming = (zoneId: string, enabled = true): Policy => ({
  ...blankPolicy('Office only', ['salesforce']),
  status: 'active',
  rules: [rule({ name: 'From the office', enabled, when: when(card(cond('zone', 'in zone', [zoneId]))), decision: '1fa' })],
  fallback: rule({ name: 'Nothing else matched', decision: '2fa' }),
})

describe('a zone entry on the blacklist', () => {
  it('is caught by its address, even inside a whitelisted block', () => {
    expect(blacklistHit(office, at('203.0.113.66'))).toMatchObject({ state: 'pass', entry: '203.0.113.66' })
    expect(blacklistHit(office, at('203.0.113.10')).state).toBe('fail')
  })

  it('is no part of the zone match: a Russia-only place does not put the sign-in in the zone', () => {
    const place = { country: 'Russia', city: 'Moscow', lat: 55.7, lon: 37.6, source: 'stated' as const }
    expect(zoneMember(office, { location: place }, 'location').status).toBe('fail')
    expect(blacklistHit(office, { location: place }).state).toBe('pass')
  })

  it('leaves a zone with no blacklist exactly as it was', () => {
    const plain = { ...office, deny: undefined }
    expect(blacklistHit(plain, at('203.0.113.66')).state).toBe('fail')
    expect(zoneMember(plain, at('203.0.113.66'), 'ip').status).toBe('pass')
  })
})

describe('Access checks with a blacklist', () => {
  it('denies before any rule when a policy names the zone', () => {
    const t = tracePolicy(policyNaming('office'), at('203.0.113.66'), env)
    expect(t.decision).toBe('deny')
    expect(t.lastRow?.ruleName).toBe(BLACKLIST_NAME)
    expect(t.blacklist).toEqual({ zoneId: 'office', zoneName: 'Office', entry: '203.0.113.66' })
    expect(t.steps.every((s) => s.kind === 'unreached')).toBe(true)
  })

  it('runs the rules as before for an address on the whitelist', () => {
    const t = tracePolicy(policyNaming('office'), at('203.0.113.10'), env)
    expect(t.decision).toBe('1fa')
    expect(t.blacklist).toBeUndefined()
  })

  it('ignores the blacklist of a zone only a turned-off rule names', () => {
    expect(tracePolicy(policyNaming('office', false), at('203.0.113.66'), env).blacklist).toBeUndefined()
  })
})

describe('keeping the deny keys tidy', () => {
  it('sets and clears one entry', () => {
    const z = withDeny({ ...office, deny: undefined }, denyKey.net('203.0.113.66'), true)
    expect(z.deny).toEqual(['net:203.0.113.66'])
    expect('deny' in withDeny(z, 'net:203.0.113.66', false)).toBe(false)
  })

  it('carries a pick when an entry is fixed in place, and drops it when the entry goes', () => {
    expect(renameDeny(office, 'net:203.0.113.66', 'net:203.0.113.67').deny).toContain('net:203.0.113.67')
    const gone = pruneDeny({ ...office, ip: ['203.0.113.0/24'] })
    expect(gone.deny).toEqual(['country:Russia'])
  })
})
