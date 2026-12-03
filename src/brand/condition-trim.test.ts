import { describe, expect, it, vi } from 'vitest'

/* The trimmed If menu and what is checked first, on the Design line. The flags are read once at load, so they are
   mocked before the modules are imported. */
const ON = ['conditionTrim', 'checkedFirst', 'zoneBlacklist', 'deviceStepUp', 'libraryEquals', 'singleLibraryPick']
vi.mock('./rollout', async (original) => ({ ...(await original<typeof import('./rollout')>()), shows: (change: string) => ON.includes(change) }))

const { kindFrom, profileKindOf, trimKeys, trimOffers } = await import('./condition-trim')
const { checkedFirst } = await import('./checked-first')
const { valueSource } = await import('./screens/ConditionPopover')
const { conditionType, USER_ATTR_KEYS, CUSTOM_ATTR_KEYS } = await import('./data')

const fingerprints = [
  { id: 'fp-trust', name: 'Corporate laptops', mode: 'device', registrationMfa: 'active' },
  { id: 'fp-trust-2', name: 'Kiosks', mode: 'device', registrationMfa: 'active', stepUp: { medium: 'deny', high: 'deny' } },
  { id: 'fp-health', name: 'Current OS', mode: 'os' },
  { id: 'fp-health-2', name: 'Patched phones', mode: 'os', remediation: { show: true, grace: 'days', dueDate: '', days: '14' } },
]
const noPlaces = { countries: [], states: [], cities: [], ranges: [] }
const zones = [
  { id: 'office', name: 'Corporate offices', ip: ['203.0.113.0/24', '203.0.113.66'], asn: [], location: noPlaces, deny: ['net:203.0.113.66'] },
  { id: 'india', name: 'India', ip: [], asn: [], location: { ...noPlaces, countries: ['India'] } },
]
const store = { fingerprints, zones, hooks: [], go: () => {} } as never
const lib = { zones, fingerprints } as never
const modeOf = (id: string) => fingerprints.find((p) => p.id === id)?.mode as 'os' | 'device' | undefined

describe('the trimmed If menu', () => {
  it('keeps email and username, and one custom attribute', () => {
    expect(trimKeys('user-attr', USER_ATTR_KEYS)).toEqual(['email', 'username'])
    expect(trimKeys('custom-attr', CUSTOM_ATTR_KEYS)).toHaveLength(1)
  })
  it('withholds the hook and the two risk scores, and nothing else', () => {
    expect(['webhook', 'device-risk', 'ml-risk'].map(trimOffers)).toEqual([false, false, false])
    expect(['zone', 'fingerprint', 'schedule', 'user-attr', 'custom-attr'].map(trimOffers)).toEqual([true, true, true, true, true])
  })
})

describe('Device profile is two conditions over one stored type', () => {
  it('reads the kind a row was added as', () => {
    expect(profileKindOf({ typeId: 'fingerprint', key: 'trusted', values: [] }, modeOf)).toBe('trusted')
    expect(profileKindOf({ typeId: 'fingerprint', key: 'health', values: [] }, modeOf)).toBe('health')
  })
  it('reads an older rule from the first profile it names', () => {
    expect(kindFrom({ typeId: 'fingerprint', values: ['fp-trust'] }, modeOf)).toBe('trusted')
    expect(kindFrom({ typeId: 'fingerprint', values: ['gone', 'fp-health'] }, modeOf)).toBe('health')
    expect(kindFrom({ typeId: 'fingerprint', values: [] }, modeOf)).toBeUndefined()
    expect(kindFrom({ typeId: 'zone', key: 'health', values: [] }, modeOf)).toBeUndefined()
  })
  it('Device health offers health profiles only, ticked several at once', () => {
    const { options, single, profileKind } = valueSource(conditionType('fingerprint'), [], store, () => undefined, 'health')
    expect(profileKind).toBe('health')
    expect(single).toBe(false)
    expect(options.map((o) => o.value)).toEqual(['fp-health', 'fp-health-2'])
  })
  it('Trusted device offers trusted profiles only, picked alone', () => {
    const { options, single } = valueSource(conditionType('fingerprint'), [], store, () => undefined, 'trusted')
    expect(single).toBe(true)
    expect(options.map((o) => o.value)).toEqual(['fp-trust', 'fp-trust-2'])
  })
  it('keeps a profile of the other kind an older rule holds, so it can be taken off', () => {
    const { options } = valueSource(conditionType('fingerprint'), ['fp-health', 'fp-trust'], store, () => undefined)
    expect(options.map((o) => o.value)).toEqual(['fp-trust', 'fp-health', 'fp-health-2'])
  })
  it('zones stay a multi-select', () => {
    expect(valueSource(conditionType('zone'), [], store, () => undefined).single).toBe(false)
  })
})

describe('what is checked first', () => {
  it('names the blacklisted entries of the zones a condition holds', () => {
    const one = checkedFirst({ typeId: 'zone', values: ['office'] }, lib)
    expect(one?.rows).toEqual([{ name: '203.0.113.66', then: 'Denied', tone: 'deny' }])
    const two = checkedFirst({ typeId: 'zone', values: ['office', 'india'] }, lib)
    expect(two?.rows).toEqual([{ name: '203.0.113.66', then: 'Denied · Corporate offices', tone: 'deny' }])
  })
  it('says so when the zones have no blacklist, and only the rule when no zone is picked', () => {
    expect(checkedFirst({ typeId: 'zone', values: ['india'] }, lib)?.none).toBe('No entry in this zone is on the blacklist now.')
    const empty = checkedFirst({ typeId: 'zone', values: [] }, lib)
    expect(empty?.rows).toEqual([])
    expect(empty?.none).toBeUndefined()
  })
  it('reads a Trusted device profile’s step-up by level', () => {
    const d = checkedFirst({ typeId: 'fingerprint', key: 'trusted', values: ['fp-trust'] }, lib)
    expect(d?.rows.map((r) => [r.name, r.then])).toEqual([
      ['New device', 'Register with user\'s active MFA method'],
      ['Low risk', 'This rule’s Then'],
      ['Medium risk', 'Ask for MFA'],
      ['High risk', 'Deny'],
    ])
    const strict = checkedFirst({ typeId: 'fingerprint', values: ['fp-trust-2'] }, lib)
    expect(strict?.rows.find((r) => r.name === 'Medium risk')).toEqual({ name: 'Medium risk', then: 'Deny', tone: 'deny', level: 'notice' })
    /* Each level carries its own colour, for its pill. */
    expect(d?.rows.map((r) => r.level)).toEqual(['info', 'positive', 'notice', 'negative'])
    /* The one-setting peek is its own rollout (trusted-peek-setting.test.tsx); off here, the levels are the peek. */
    expect(d?.setting).toBeUndefined()
  })
  it('reads a health profile’s time to fix', () => {
    const h = checkedFirst({ typeId: 'fingerprint', key: 'health', values: ['fp-health', 'fp-health-2'] }, lib)
    expect(h?.rows.map((r) => [r.name, r.then])).toEqual([
      ['Current OS', 'No time to fix'],
      ['Patched phones', '14 days to fix'],
    ])
  })
  it('names the one blacklisted entry in the sentence, and several by their zones', () => {
    const one = checkedFirst({ typeId: 'zone', values: ['office'] }, lib)
    expect(one?.title).toBe('Zone blacklist')
    expect(one?.lead).toBe('203.0.113.66 is set to Deny (Blacklist) in Corporate offices. A sign-in from it is denied before any rule runs, whatever this rule says.')
    const wide = { ...zones[0], id: 'wide', name: 'Guest networks', deny: ['net:203.0.113.66', 'city:Pune'] }
    const many = checkedFirst({ typeId: 'zone', values: ['wide'] }, { zones: [wide], fingerprints } as never)
    expect(many?.lead).toBe('Guest networks has entries set to Deny (Blacklist). A sign-in from any of them is denied before any rule runs, whatever this rule says.')
    expect(many?.rows.map((r) => r.name)).toEqual(['203.0.113.66', 'Pune'])
  })
  it('is quiet when there is nothing of its own to read, so the rule panel shows no note', () => {
    expect(checkedFirst({ typeId: 'zone', values: ['office'] }, lib)?.quiet).toBeUndefined()
    expect(checkedFirst({ typeId: 'zone', values: ['india'] }, lib)?.quiet).toBe(true)
    expect(checkedFirst({ typeId: 'zone', values: [] }, lib)?.quiet).toBe(true)
    expect(checkedFirst({ typeId: 'fingerprint', key: 'trusted', values: [] }, lib)?.quiet).toBe(true)
    expect(checkedFirst({ typeId: 'fingerprint', key: 'trusted', values: ['fp-trust'] }, lib)?.quiet).toBeUndefined()
    expect(checkedFirst({ typeId: 'fingerprint', key: 'health', values: ['fp-health'] }, lib)?.quiet).toBe(true)
    expect(checkedFirst({ typeId: 'fingerprint', key: 'health', values: ['fp-health-2'] }, lib)?.quiet).toBeUndefined()
  })
  it('has one line for under the condition that explains itself, in general words', () => {
    expect(checkedFirst({ typeId: 'zone', values: ['office'] }, lib)?.brief).toBe('The zone’s blacklist is checked before this rule: a sign-in from a blacklisted IP or location is denied.')
    expect(checkedFirst({ typeId: 'fingerprint', values: ['fp-trust'] }, lib)?.brief).toBe('Trusted device step-up runs before this rule: a new or medium risk device is asked for MFA, and a high risk device is denied.')
    expect(checkedFirst({ typeId: 'fingerprint', key: 'health', values: ['fp-health-2'] }, lib)?.brief).toBe('Device health gives a failed check its time to fix: until then the device still matches this rule.')
  })
  it('says a profile’s step-up in one sentence', () => {
    expect(checkedFirst({ typeId: 'fingerprint', values: ['fp-trust'] }, lib)?.lead).toBe(
      'Corporate laptops has its own step-up, and it runs before this rule’s Then: a medium risk device is asked for MFA and a high risk device is denied.',
    )
    expect(checkedFirst({ typeId: 'fingerprint', values: ['fp-trust-2'] }, lib)?.lead).toBe(
      'Kiosks has its own step-up, and it runs before this rule’s Then: a medium or high risk device is denied.',
    )
  })
  it('has nothing to say for a time or attribute condition', () => {
    expect(checkedFirst({ typeId: 'schedule', values: [] }, lib)).toBeNull()
    expect(checkedFirst({ typeId: 'user-attr', key: 'email', values: ['a@b.c'] }, lib)).toBeNull()
  })
})
