import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import type { Policy } from '../../data'
import { showcaseTenant } from '../../fixtures'
import { emptyDraft, forRun, withDefaults } from '../sign-in-tests/sign-in-card'
import { envOf } from '../tenant-resolver'
import { rowsRead } from '../testing/rows-read'
import type { SignInForm } from '../testing/sign-in-form'
import { basicCheck, missLine, type BasicDeps } from './check-basic'

/* Design line (checkMissNeeds on, 7 Dec 2026): a missed rule's line in the v1 panel never reads like a reason to match. */

describe('missLine', () => {
  it('adds what the rule needs when the fact alone reads like a match', () => {
    expect(missLine('Network · Office network is in Corporate offices', 'Not in Corporate offices')).toBe(
      'Network · Office network is in Corporate offices · Needs not in Corporate offices',
    )
  })

  it('leaves a line that already says the miss', () => {
    expect(missLine('Who · Priya Sharma is not in Contractors', 'Contractors')).toBe('Who · Priya Sharma is not in Contractors')
    expect(missLine('Network · Home broadband isn’t in Corporate offices', 'Corporate offices')).toBe('Network · Home broadband isn’t in Corporate offices')
  })

  it('leaves a line with no requirement, and an empty line, as they are', () => {
    expect(missLine('Switched off', undefined)).toBe('Switched off')
    expect(missLine('', 'Corporate offices')).toBe('')
  })
})

const t = showcaseTenant()
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const TODAY = '2026-12-07'

function run(p: Policy, personId: string, patch: Partial<SignInForm> = {}) {
  const appId = p.appIds[0]
  const rows = rowsRead(t.policies, p, appId, lib)
  const touched = 'address' in patch ? (['address'] as const) : []
  const form = forRun(withDefaults({ ...emptyDraft(TODAY, '09:30'), personId, appId, ...patch }, rows, touched, TODAY, '09:30'), rows)
  const deps: BasicDeps = {
    policies: t.policies,
    zones: t.zones,
    env,
    users: t.directory.people,
    groups: t.groups,
    methods: t.methods,
    defaultMethodId: undefined,
    ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows },
  }
  return basicCheck(p, p, form, deps)
}

describe('basicCheck on the Design line', () => {
  const lines = (() => {
    const out = new Set<string>()
    for (const p of t.policies) {
      if (!p.appIds[0]) continue
      for (const person of t.directory.people)
        for (const patch of [{}, { address: '203.0.113.66' }, { address: '10.0.0.5' }] as Partial<SignInForm>[])
          for (const r of run(p, person.id, patch).rules) if (r.state === 'missed' && r.line) out.add(r.line)
    }
    return [...out]
  })()

  it('never leaves a bare "is in" fact as the reason a rule missed', () => {
    const bare = lines.filter((l) => / is in /.test(l) && !/ · Needs /.test(l))
    expect(bare).toEqual([])
    expect(lines.some((l) => / · Needs /.test(l))).toBe(true)
  })

  it('says a rule that could not tell by what is missing, without repeating its number', () => {
    const cant = lines.filter((l) => /can’t tell/i.test(l))
    expect(cant.length).toBeGreaterThan(0)
    for (const l of cant) {
      expect(l).toMatch(/^Can’t tell · .+ not stated$/)
      expect(l).not.toMatch(/Rule \d/)
    }
  })
})
