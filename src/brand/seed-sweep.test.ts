import { afterEach, describe, expect, it, vi } from 'vitest'

/* The data sweep (rollout `seedSweep`) on the Design line, and nowhere else. Each case reloads the modules with the line
   mocked, as check-rollout.test.ts does, since every flag is read once at load. */

async function load(line: 'design' | 'handoff' | 'tester' | null, sweep = true) {
  vi.resetModules()
  vi.doMock('./lines', async (o) => ({ ...(await o<typeof import('./lines')>()), LINE: line }))
  if (!sweep)
    vi.doMock('./rollout', async (o) => {
      const actual = await o<typeof import('./rollout')>()
      return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
    })
  const fixtures = await import('./fixtures')
  const resolver = await import('./screens/tenant-resolver')
  return { t: fixtures.showcaseTenant(), ...resolver }
}

afterEach(() => {
  vi.doUnmock('./lines')
  vi.doUnmock('./rollout')
  vi.resetModules()
})

describe('the data sweep', () => {
  it.each([null] as const)('leaves the %s line (signed out) with three zones and two profiles', async (line) => {
    const { t } = await load(line)
    expect(t.zones.map((z) => z.id)).toEqual(['corp-offices', 'india', 'operating-countries'])
    expect(t.fingerprints.map((p) => p.id)).toEqual(['fp-corp-devices', 'fp-compliant'])
    expect(t.policies.some((p) => p.id.startsWith('sw-'))).toBe(false)
  })

  it.each(['design', 'handoff', 'tester'] as const)('gives %s 20 zones, 10 device health and 10 trusted device profiles (every line, 9 Dec push)', async (line) => {
    const { t } = await load(line)
    expect(t.zones).toHaveLength(20)
    expect(new Set(t.zones.map((z) => z.id)).size).toBe(20)
    const health = t.fingerprints.filter((p) => p.mode === 'os')
    const trusted = t.fingerprints.filter((p) => p.mode === 'device')
    expect(health).toHaveLength(10)
    expect(trusted).toHaveLength(10)
    /* Every device health is one operating system: no profile left in the old all-platform shape. */
    for (const p of health) {
      expect(p.os, p.id).toBeDefined()
      for (const id of p.enabled) expect(id.startsWith(`${p.os}:`), `${p.id} ${id}`).toBe(true)
    }
    expect(t.fingerprints.some((p) => p.id === 'fp-compliant')).toBe(false)
  })

  it('saves every profile exactly as the New device profile wizard would', async () => {
    const { t } = await load('design')
    const { draftOf, initialWizard } = await import('./screens/device-profile-wizard-model')
    const { profileIssue } = await import('./fingerprint')
    for (const p of t.fingerprints) {
      expect(profileIssue(p, t.fingerprints.filter((x) => x.id !== p.id).map((x) => x.name)), p.id).toBeNull()
      if (p.mode !== 'os' || !p.os) continue
      const made = draftOf({ ...initialWizard(p.os), name: p.name, picked: p.enabled, config: p.config, ...(p.remediation ? { remediation: p.remediation } : {}) })
      expect({ ...made, id: p.id, usedIn: p.usedIn }, p.id).toEqual(p)
    }
  })

  it('writes only zones the zone page would save', async () => {
    const { t } = await load('design')
    const { validateZone } = await import('./screens/zone-validation')
    for (const z of t.zones) {
      const others = t.zones.filter((x) => x.id !== z.id).map((x) => x.name)
      expect(validateZone(z, others).filter((i) => i.level === 'error'), z.id).toEqual([])
      for (const k of z.deny ?? []) {
        const [kind, name] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)]
        const holds = kind === 'net' ? [...z.ip, ...z.asn].includes(name) : (z.location[`${kind === 'city' ? 'cities' : kind === 'state' ? 'states' : 'countries'}`] as string[]).includes(name)
        expect(holds, `${z.id} ${k}`).toBe(true)
      }
    }
  })

  it('names only zones and profiles that exist, and counts them where they are used', async () => {
    const { t } = await load('design')
    const { leaves } = await import('./predicate')
    const zoneIds = new Set(t.zones.map((z) => z.id))
    const profileIds = new Set(t.fingerprints.map((p) => p.id))
    const count = new Map<string, number>()
    for (const p of t.policies) {
      const rules = [...p.rules, ...(p.pendingDraft?.rules ?? [])]
      const named = new Set<string>()
      for (const c of rules.flatMap((r) => leaves(r.when))) {
        if (c.typeId === 'zone') for (const v of c.values) expect(zoneIds.has(v), `${p.id} ${v}`).toBe(true)
        if (c.typeId === 'fingerprint') {
          for (const v of c.values) expect(profileIds.has(v), `${p.id} ${v}`).toBe(true)
          expect(c.key, `${p.id} ${c.id}`).toBe(t.fingerprints.find((x) => x.id === c.values[0])?.mode === 'os' ? 'health' : 'trusted')
        }
        if (c.typeId === 'zone' || c.typeId === 'fingerprint') c.values.forEach((v) => named.add(v))
      }
      for (const v of named) count.set(v, (count.get(v) ?? 0) + 1)
      for (const r of rules) {
        expect(r.riskLadder, `${p.id} ${r.name}`).toBeUndefined()
        if (r.email) expect(r.decision, `${p.id} ${r.name}`).toBe('deny')
      }
    }
    for (const z of t.zones) expect(z.usedIn, z.id).toBe(count.get(z.id) ?? 0)
    for (const f of t.fingerprints) expect(f.usedIn, f.id).toBe(count.get(f.id) ?? 0)
    /* Every zone and profile is used by something. */
    for (const id of [...zoneIds, ...profileIds]) expect(count.get(id) ?? 0, id).toBeGreaterThan(0)
  })

  it('offers a sample device that meets every profile', async () => {
    await load('design')
    const { profileSample } = await import('./screens/sign-in-tests/condition-picks')
    const { showcaseTenant } = await import('./fixtures')
    for (const p of showcaseTenant().fingerprints) expect(profileSample(p), p.id).not.toBeNull()
  })

  it('builds templates with no Compliant devices left in them', async () => {
    const { t } = await load('design')
    const { leaves } = await import('./predicate')
    for (const s of t.scenarios)
      for (const r of s.rules) {
        const built = r.build()
        for (const c of leaves(built.when)) expect(c.values, s.id).not.toContain('fp-compliant')
        expect(built.riskLadder, s.id).toBeUndefined()
      }
  })

  it('decides every saved sign-in on Design as it did before the sweep', async () => {
    const before = await load('design', false)
    const was = before.t.savedSignIns.map((s) => `${s.id}: ${before.resolveSignIn(before.t.policies, s.facts, before.envOf(before.t)).decision}`)
    vi.doUnmock('./rollout')
    const after = await load('design')
    const now = after.t.savedSignIns.map((s) => `${s.id}: ${after.resolveSignIn(after.t.policies, s.facts, after.envOf(after.t)).decision}`)
    expect(now.slice(0, was.length)).toEqual(was)
  })

  it('passes its own saved sign-ins on load', async () => {
    const { t, resolveSignIn, envOf } = await load('design')
    const own = t.savedSignIns.filter((s) => s.id.startsWith('ssi-sw-'))
    expect(own).toHaveLength(7)
    for (const s of own) expect(`${s.id}: ${resolveSignIn(t.policies, s.facts, envOf(t)).decision}`).toBe(`${s.id}: ${s.expected}`)
  })
})
