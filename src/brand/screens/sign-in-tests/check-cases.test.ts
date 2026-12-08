import { describe, expect, it, vi } from 'vitest'

/* The Design tenant answers only on the Design line: under vitest `LINE` is null, so the line is mocked (spec 5.0). */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import { isPostSignIn } from '../../post-sign-in'
import { resolveSignIn } from '../tenant-resolver'
import { devicePreset } from '../testing/device-presets'
import {
  ARUNA_CHIPS,
  CASE_GROUPS,
  CHECK_CASES,
  CHECK_CASES_ON,
  DENY_LIST_WORD,
  caseDecision,
  caseDecisionOf,
  caseFactsLine,
  caseFactsOf,
  caseForm,
  signInWhereWord,
  type CaseDecision,
  type CaseGlyph,
  type CaseGroup,
  type CheckCase,
} from './check-cases'
import { designDeps, designEnv, designLib, designTenant } from './check-fixture'

const t = designTenant()
const env = designEnv(t)
const deps = { policies: t.policies, zones: t.zones, env }

/* Spec 2.2 and 5.3, row for row: id · group · title · glyph · person · app · where the facts come from · expected. */
const TABLE: [string, CaseGroup, string, CaseGlyph, string, string, string, CaseDecision][] = [
  ['kavya-office', 'zones', 'In the office', 'office', 'u-hr-1', 'hrms', 'ssi-kavya-office', '2fa'],
  ['neha-home', 'zones', 'At home', 'home', 'u-hr-2', 'hrms', 'ssi-neha-home', 'deny'],
  ['kavya-denied', 'zones', 'From a denied address', 'blocked', 'u-hr-1', 'hrms', 'inline', 'deny'],
  ['arun-tor', 'zones', 'From a Tor exit', 'tor', 'arun', 'slack', 'inline', 'depends'],
  ['arun-registered', 'devices', 'Registered laptop', 'laptop', 'arun', 'github', 'ssi-arun-office', '1fa'],
  ['devon-android', 'devices', 'Android 12 phone', 'phone', 'devon', 'outlook', 'ssi-devon-android', 'deny'],
  ['aisha-agentless', 'devices', 'Laptop without the agent', 'laptop', 'u-sales-1', 'google-workspace', 'ssi-aisha-laptop', 'deny'],
  ['rahul-48', 'risk', 'Score 48', 'gauge', 'u-sales-2', 'google-workspace', 'inline', '2fa'],
  ['emily-86', 'risk', 'Score 86', 'gauge', 'u-sales-3', 'google-workspace', 'ssi-emily-high', 'deny'],
  ['tanmay-two', 'people', 'In two groups', 'people', 'u-tanmay', 'box', 'ssi-tanmay-box', '1fa'],
  ['thomas-named', 'people', 'Named in a later rule', 'named', 'u-fin-4', 'aws', 'ssi-thomas-aws', '2fa'],
  ['ravi-uncovered', 'no-policy', 'IT admin on AWS', 'none', 'u-it-1', 'aws', 'ssi-ravi-aws', 'deny'],
]

/* The facts line each card shows before it runs: where from, then the device. */
const FACTS_LINE: Record<string, string> = {
  'kavya-office': 'Office network · Windows 11 laptop · registered',
  'neha-home': 'Home broadband · Windows 11 laptop · registered',
  'kavya-denied': 'Address on the deny list',
  'arun-tor': 'Tor exit · Windows 11 laptop · registered',
  'arun-registered': 'Branch office · Windows 11 laptop · registered',
  'devon-android': 'Android 12 phone',
  'aisha-agentless': 'Home broadband · Windows 11 laptop · no Device Agent',
  'rahul-48': 'Office network · Windows 11 laptop · registered',
  'emily-86': 'Home broadband · Windows 11 laptop · registered',
  'tanmay-two': 'Branch office · Windows 11 laptop · registered',
  'thomas-named': 'Branch office · Windows 11 laptop · registered',
  'ravi-uncovered': 'Branch office · Windows 11 laptop · registered',
}

const byId = (id: string): CheckCase => {
  const c = CHECK_CASES.find((x) => x.id === id)
  if (!c) throw new Error(`no case ${id}`)
  return c
}

describe('check-cases: the twelve example sign-ins (spec 5.3)', () => {
  it('is offered on the Design line', () => {
    expect(CHECK_CASES_ON).toBe(true)
  })

  it('holds the twelve, in shelf order, with unique ids', () => {
    expect(CHECK_CASES.map((c) => c.id)).toEqual(TABLE.map((r) => r[0]))
    expect(new Set(CHECK_CASES.map((c) => c.id)).size).toBe(12)
  })

  it.each(TABLE)('%s: %s · %s · %s · %s on %s · %s · %s', (id, group, title, glyph, personId, appId, from, expected) => {
    const c = byId(id)
    expect(c.group).toBe(group)
    expect(c.title).toBe(title)
    expect(c.glyph).toBe(glyph)
    expect(c.expected).toBe(expected)
    if (from === 'inline') {
      expect(c.savedId).toBeUndefined()
      expect(c.facts?.personId).toBe(personId)
      expect(c.facts?.appId).toBe(appId)
    } else {
      expect(c.facts).toBeUndefined()
      expect(c.savedId).toBe(from)
      expect(t.savedSignIns.some((s) => s.id === from)).toBe(true)
    }
    const facts = caseFactsOf(c, t.savedSignIns)
    expect(facts?.personId).toBe(personId)
    expect(facts?.appId).toBe(appId)
  })

  it.each(TABLE)('%s answers as expected through the real evaluator', (id) => {
    const c = byId(id)
    const form = caseForm(c, t.savedSignIns, t.zones)
    expect(form).not.toBeNull()
    expect(caseDecision(form!, deps)).toBe(c.expected)
  })

  it('carries the built cases facts as the spec writes them', () => {
    expect(byId('kavya-denied').facts).toEqual({ appId: 'hrms', personId: 'u-hr-1', network: { address: '203.0.113.66', source: 'stated' } })
    const registered = devicePreset('win11-registered').facts
    expect(byId('arun-tor').facts).toEqual({ appId: 'slack', personId: 'arun', network: { address: '192.0.2.66', source: 'stated' }, device: registered })
    expect(byId('rahul-48').facts).toEqual({
      appId: 'google-workspace',
      personId: 'u-sales-2',
      network: { address: '203.0.113.24', source: 'stated' },
      device: registered,
      risk: { score: 48, source: 'stated' },
    })
  })
})

describe('check-cases: the facts line', () => {
  it.each(Object.entries(FACTS_LINE))('%s reads "%s"', (id, line) => {
    expect(caseFactsLine(byId(id), t.savedSignIns, t.zones)).toBe(line)
  })

  it('never says an address or a score', () => {
    for (const c of CHECK_CASES) {
      const line = caseFactsLine(c, t.savedSignIns, t.zones)
      expect(line).not.toBe('')
      expect(line).not.toMatch(/\d+\.\d+/)
      for (const n of line.match(/\d+/g) ?? []) expect(Number(n)).toBeLessThanOrEqual(99)
    }
  })

  it('says why the denied address is refused, not the allowed place it is in (judge round 2)', () => {
    const c = byId('kavya-denied')
    const facts = caseFactsOf(c, t.savedSignIns)!
    const form = caseForm(c, t.savedSignIns, t.zones)!
    /* The address is inside Corporate offices' allowed block and placed in Pune, an allowed range; only the address
       itself is set to Deny (Blacklist). */
    const office = t.zones.find((z) => z.id === 'corp-offices')!
    expect(office.ip).toContain('203.0.113.0/24')
    expect(office.deny).toEqual(['net:203.0.113.66'])
    expect(office.location.ranges.map((r) => r.label)).toContain('Pune')
    expect(signInWhereWord(form, facts, t.zones)).toBe(DENY_LIST_WORD)
    expect(caseFactsLine(c, t.savedSignIns, t.zones)).not.toMatch(/Pune/)
    /* With no deny list the same sign-in is said by its place again. */
    const open = t.zones.map((z) => ({ ...z, deny: [] }))
    expect(signInWhereWord(form, facts, open)).toBe('Pune')
  })

  it('says the deny list for no other case', () => {
    for (const c of CHECK_CASES) if (c.id !== 'kavya-denied') expect(caseFactsLine(c, t.savedSignIns, t.zones)).not.toContain(DENY_LIST_WORD)
  })

  it('says nothing, and builds no form, for a saved sign-in the tenant does not have', () => {
    const lost: CheckCase = { id: 'lost', group: 'zones', title: 'Lost', glyph: 'none', savedId: 'ssi-not-here', expected: 'deny' }
    expect(caseFactsOf(lost, t.savedSignIns)).toBeNull()
    expect(caseForm(lost, t.savedSignIns, t.zones)).toBeNull()
    expect(caseFactsLine(lost, t.savedSignIns, t.zones)).toBe('')
  })
})

describe('check-cases: groups and Aruna chips', () => {
  it('names the topics in shelf order', () => {
    expect(CASE_GROUPS).toEqual([
      { id: 'zones', word: 'Zones' },
      { id: 'devices', word: 'Device profiles' },
      { id: 'risk', word: 'Device risk' },
      { id: 'people', word: 'People and groups' },
      { id: 'no-policy', word: 'No policy' },
    ])
  })

  it('keeps every case in a topic, the topics in the shelf order', () => {
    const order = CASE_GROUPS.map((g) => g.id)
    const seen = CHECK_CASES.map((c) => order.indexOf(c.group))
    expect(seen.every((i) => i >= 0)).toBe(true)
    expect([...seen].sort((a, b) => a - b)).toEqual(seen)
  })

  it('offers the four door chips, each a case that exists, each saying Run', () => {
    expect(ARUNA_CHIPS).toEqual([
      { caseId: 'kavya-denied', label: 'Run Kavya Menon from a denied address' },
      { caseId: 'devon-android', label: 'Run Devon Rao on an Android 12 phone' },
      { caseId: 'emily-86', label: 'Run Emily Carter at score 86' },
      { caseId: 'arun-tor', label: 'Run Arun Patel from a Tor exit' },
    ])
    for (const chip of ARUNA_CHIPS) {
      expect(CHECK_CASES.some((c) => c.id === chip.caseId)).toBe(true)
      expect(chip.label.startsWith('Run ')).toBe(true)
    }
  })
})

describe('check-cases: the answer as a case states it', () => {
  it('reads decided as the decision, depends as depends, and incomplete as nothing', () => {
    const decided = resolveSignIn(t.policies, caseFactsOf(byId('kavya-office'), t.savedSignIns)!, env)
    expect(decided.status).toBe('decided')
    expect(caseDecisionOf(decided)).toBe('2fa')
    const depends = resolveSignIn(t.policies, caseFactsOf(byId('arun-tor'), t.savedSignIns)!, env)
    expect(depends.status).toBe('depends')
    expect(caseDecisionOf(depends)).toBe('depends')
    const incomplete = resolveSignIn(t.policies, { appId: 'hrms' }, env)
    expect(incomplete.status).toBe('incomplete')
    expect(caseDecisionOf(incomplete)).toBeNull()
  })
})

describe('check-fixture: the Design tenant (spec 5.0)', () => {
  it('seeds no system policy, and turns on every inactive policy that has applications (Simple)', () => {
    expect(t.policies.length).toBeGreaterThan(0)
    expect(t.policies.some((p) => p.isSystem)).toBe(false)
    expect(t.policies.some((p) => p.status === 'inactive' && p.appIds.length > 0 && !isPostSignIn(p))).toBe(false)
  })

  it('gives a view what useWhatIfDeps gives it', () => {
    const d = designDeps(t)
    expect(d.policies).toBe(t.policies)
    expect(d.zones).toBe(t.zones)
    expect(d.fingerprints).toBe(t.fingerprints)
    expect(d.users).toBe(t.directory.people)
    expect(d.apps).toBe(t.apps)
    expect(d.methods).toBe(t.methods)
    expect(d.defaultMethodId).toBeUndefined()
    expect(d.names).toBeUndefined()
    expect(designLib(t)).toEqual({ zones: t.zones, fingerprints: t.fingerprints })
  })
})
