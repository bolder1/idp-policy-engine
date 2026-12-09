import { describe, expect, it, vi } from 'vitest'

/* The Design tenant answers only on the Design line: under vitest `LINE` is null, so the line is mocked (spec 5.0). */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
/* These scenes are the September showcase's (Compliant devices, the office readers, its saved sign-ins): pinned to the
   seed before the data sweep (rollout `seedSweep`), which seed-sweep.test.ts covers on its own. */
vi.mock('../../rollout', async (o) => {
  const actual = await o<typeof import('../../rollout')>()
  return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
})

import type { Policy } from '../../data'
import { designTenant } from '../sign-in-tests/check-fixture'
import type { SignInFacts } from '../sign-in-facts'
import { distancePlace } from './sign-in-form'
import { appPolicyOf, readersOf, readFirst, readOrder, ZONE_SHOW_VALUES, zoneCheck, type ZoneReport } from './zone-check'

const t = designTenant()
const net = (address: string) => ({ address, source: 'stated' as const })
const check = (facts: SignInFacts, appId: string | null = facts.appId ?? null, policies: readonly Policy[] = t.policies) =>
  zoneCheck(t.zones, policies, facts, appId)
const zone = (reports: ZoneReport[], id: string): ZoneReport => {
  const r = reports.find((x) => x.zoneId === id)
  if (!r) throw new Error(`no report for ${id}`)
  return r
}
const readers = (r: ZoneReport) => r.readBy.map((x) => `${x.policyId} ${x.ruleNo}`)

describe('zoneCheck: the words, spec 5.1', () => {
  it('Z1: Kavya on the office network is Inside the office zone, read first by the HRMS policy', () => {
    const reports = check({ appId: 'hrms', personId: 'u-hr-1', network: net('203.0.113.24') })
    const r = zone(reports, 'corp-offices')
    expect(r.word).toBe('Inside')
    expect(r.network).toBe('pass')
    expect(r.location).toBe('pass')
    expect(r.placeWord).toBe('Pune range')
    expect(r.denied).toBeNull()
    expect(r.missing).toEqual([])
    expect(r.readHere).toBe(true)
    expect(r.readBy[0]).toEqual({ policyId: 'sc-hrms-office', policyName: 'HRMS access from corporate offices', ruleId: r.readBy[0].ruleId, ruleNo: 1, ruleName: 'In a corporate office' })
    /* The zone HRMS reads is the first card. */
    expect(reports[0].zoneId).toBe('corp-offices')
  })

  it("Z2: the guest Wi-Fi address is Denied, by a network entry, and every rule that reads the zone is listed", () => {
    const r = zone(check({ appId: 'hrms', personId: 'u-hr-1', network: net('203.0.113.66') }), 'corp-offices')
    expect(r.word).toBe('Denied')
    expect(r.denied).toBe('network')
    expect(r.missing).toEqual([])
    expect(readers(r)).toEqual(['sc-hrms-office 1', 'sc-dev-tools 1', 'sc-aws-engineering 1', 'sc-aws-engineering 3'])
  })

  it('Z3: Neha on home broadband is Outside: the network fails, the place passes', () => {
    const r = zone(check({ appId: 'hrms', personId: 'u-hr-2', network: net('192.0.2.10') }), 'corp-offices')
    expect(r.word).toBe('Outside')
    expect(r.network).toBe('fail')
    expect(r.location).toBe('pass')
    expect(r.placeWord).toBe('Pune range')
  })

  it("Z4: a Tor exit is Outside the office zone and Can't tell for the countries, which need the place", () => {
    const reports = check({ appId: 'slack', personId: 'arun', network: net('192.0.2.66') })
    const office = zone(reports, 'corp-offices')
    expect(office.word).toBe('Outside')
    expect(office.network).toBe('fail')
    expect(office.location).toBe('unknown')
    expect(office.placeWord).toBeNull()
    const countries = zone(reports, 'operating-countries')
    expect(countries.word).toBe("Can't tell")
    expect(countries.network).toBe('any')
    expect(countries.missing).toEqual(['location'])
    /* Slack reads the countries, not the offices. */
    expect(reports[0].zoneId).toBe('operating-countries')
    expect(countries.readHere).toBe(true)
    expect(office.readHere).toBe(false)
  })

  it('Z5: 30 km from Pune with no address is Outside: the place fails, the network is undecided', () => {
    const r = zone(check({ appId: 'hrms', personId: 'u-hr-1', location: distancePlace(t.zones, 'corp-offices', 0, 30) }), 'corp-offices')
    expect(r.word).toBe('Outside')
    expect(r.location).toBe('fail')
    expect(r.network).toBe('unknown')
    expect(r.range?.rangeIndex).toBe(0)
    expect(r.range?.name).toBe('Pune')
    expect(r.range?.edgeKm).toBe(25)
    expect(r.range?.km).toBeCloseTo(30, 0)
    expect(Math.abs((r.range?.km ?? 0) - 30)).toBeLessThan(0.5)
    /* Outside the zone, the nearest place it holds: the range, 5 km past its edge. */
    expect(r.placeWord).toBe('Pune range')
  })

  it("Z6: 20 km from Pune passes the place, and with no address the zone is still Can't tell", () => {
    const r = zone(check({ appId: 'hrms', personId: 'u-hr-1', location: distancePlace(t.zones, 'corp-offices', 0, 20) }), 'corp-offices')
    expect(r.location).toBe('pass')
    expect(r.network).toBe('unknown')
    expect(r.word).toBe("Can't tell")
    expect(r.missing).toEqual(['address'])
    expect(r.range?.km).toBeCloseTo(20, 0)
  })

  it('Z7: no value shows: no report carries an office address or block', () => {
    expect(ZONE_SHOW_VALUES).toBe(false)
    const facts: SignInFacts[] = [
      { appId: 'hrms', personId: 'u-hr-1', network: net('203.0.113.24') },
      { appId: 'hrms', personId: 'u-hr-1', network: net('203.0.113.66') },
      { appId: 'slack', personId: 'arun', network: net('192.0.2.66') },
      { appId: 'hrms', personId: 'u-hr-2', network: net('198.51.100.20') },
      { appId: 'hrms', personId: 'u-hr-1', location: distancePlace(t.zones, 'corp-offices', 0, 30) },
    ]
    for (const f of facts) {
      const said = JSON.stringify(check(f))
      expect(said).not.toContain('203.0.113')
      expect(said).not.toContain('198.51.100')
      expect(said).not.toContain('192.0.2')
    }
  })
})

describe('zoneCheck: places by name', () => {
  it('names the entry that placed the sign-in: a city, a country', () => {
    const reports = check({ appId: 'hrms', personId: 'u-hr-2', network: net('198.51.100.20') })
    expect(zone(reports, 'corp-offices').word).toBe('Inside')
    expect(zone(reports, 'corp-offices').placeWord).toBe('Bengaluru')
    expect(zone(reports, 'operating-countries').placeWord).toBe('India')
  })

  it('outside every place, names the nearest one the zone holds', () => {
    /* Austin: outside India and the United Kingdom, which have no point to measure from, so no word. */
    const reports = check({ appId: 'hrms', personId: 'u-hr-1', network: net('192.0.2.130') })
    expect(zone(reports, 'operating-countries').location).toBe('fail')
    expect(zone(reports, 'operating-countries').placeWord).toBeNull()
    /* The office zone has cities and a range, so the nearest of them is named. */
    expect(zone(reports, 'corp-offices').location).toBe('fail')
    expect(['Pune range', 'Bengaluru', 'Mumbai']).toContain(zone(reports, 'corp-offices').placeWord)
  })

  it('a zone with no range has no range', () => {
    const r = zone(check({ appId: 'hrms', personId: 'u-hr-1', network: net('203.0.113.24') }), 'operating-countries')
    expect(r.range).toBeNull()
    /* The office address is Pune's own centre: 0 km from the range's. */
    expect(zone(check({ appId: 'hrms', personId: 'u-hr-1', network: net('203.0.113.24') }), 'corp-offices').range?.km).toBeLessThan(1)
  })
})

describe('zoneCheck: who reads a zone', () => {
  it("a switched-off rule reads nothing, and the board's numbering still counts it", () => {
    const off = t.policies.map((p) => (p.id === 'sc-aws-engineering' ? { ...p, rules: p.rules.map((r, i) => (i === 0 ? { ...r, enabled: false } : r)) } : p))
    const r = zone(check({ appId: 'hrms', personId: 'u-hr-1', network: net('203.0.113.24') }, 'hrms', off), 'corp-offices')
    expect(readers(r)).toEqual(['sc-hrms-office 1', 'sc-dev-tools 1', 'sc-aws-engineering 3'])
  })

  it('a policy that decides nothing reads nothing: inactive, draft, or a post sign-in policy', () => {
    const quiet = t.policies.map((p) => (p.id === 'sc-dev-tools' ? { ...p, status: 'inactive' as const } : p))
    const r = zone(check({ appId: 'hrms', personId: 'u-hr-1', network: net('203.0.113.24') }, 'hrms', quiet), 'corp-offices')
    expect(readers(r)).toEqual(['sc-hrms-office 1', 'sc-aws-engineering 1', 'sc-aws-engineering 3'])
    /* The Collaboration tools post sign-in policy names the office zone and is never a reader, active or not: it runs
       after the sign-in a check is about. */
    expect(r.readBy.some((x) => x.policyId === 'ps-collab')).toBe(false)
    const collabOn = t.policies.map((p) => (p.id === 'ps-collab' ? { ...p, status: 'active' as const } : p))
    expect(collabOn.find((p) => p.id === 'ps-collab')?.rules.some((x) => JSON.stringify(x.when).includes('corp-offices'))).toBe(true)
    const withCollab = zone(check({ appId: 'slack', personId: 'arun', network: net('203.0.113.24') }, 'slack', collabOn), 'corp-offices')
    expect(withCollab.readBy.some((x) => x.policyId === 'ps-collab')).toBe(false)
    expect(withCollab.readHere).toBe(false)
  })

  it("with another app the app's own policy comes first", () => {
    const r = zone(check({ appId: 'aws', personId: 'u-fin-4', network: net('203.0.113.24') }), 'corp-offices')
    expect(readers(r)).toEqual(['sc-aws-engineering 1', 'sc-aws-engineering 3', 'sc-hrms-office 1', 'sc-dev-tools 1'])
    expect(r.readHere).toBe(true)
  })

  it("left out, the application is the sign-in's own", () => {
    const reports = zoneCheck(t.zones, t.policies, { appId: 'slack', personId: 'arun', network: net('203.0.113.24') })
    expect(reports[0]?.zoneId).toBe('operating-countries')
    expect(reports[0]?.readHere).toBe(true)
  })

  it('without an application nothing is read here, and the zones keep the tenant order', () => {
    const reports = check({ personId: 'u-hr-1', network: net('203.0.113.24') }, null)
    expect(reports.every((r) => !r.readHere)).toBe(true)
    expect(reports.map((r) => r.zoneId)).toEqual(t.zones.map((z) => z.id))
    expect(appPolicyOf(t.policies, null)).toBeNull()
  })

  it('the helpers agree: the app policy, its read order, and its readers', () => {
    expect(appPolicyOf(t.policies, 'hrms')?.id).toBe('sc-hrms-office')
    expect(readOrder(t.policies, 'zone', 'hrms')).toEqual(['corp-offices'])
    expect(readOrder(t.policies, 'fingerprint', 'outlook')).toEqual(['fp-compliant'])
    expect(readersOf(t.policies, 'fingerprint', 'fp-compliant', 'outlook').readBy[0]?.policyId).toBe('sc-device-compliance')
    expect(readFirst(['a', 'b', 'c', 'd'], ['c', 'a'], (x) => x)).toEqual(['c', 'a', 'b', 'd'])
  })
})
