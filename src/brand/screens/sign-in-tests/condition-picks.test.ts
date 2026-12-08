import { describe, expect, it } from 'vitest'

import { blankPolicy, card, cond, rule, when, zones, type Policy } from '../../data'
import { profileMatches, seedProfiles } from '../../fingerprint'
import { DEVICE_PRESETS, devicePreset } from '../testing/device-presets'
import type { RowsRead } from '../testing/rows-read'
import { factsOf, type SignInForm } from '../testing/sign-in-form'
import { rawEnv, tracePolicy, type SimEnv } from '../simulate'
import { addCondition, attrOfRow, inMenuOrder, pickedZone, profileSample, removeCondition, rulePreset, shownConditions, zonePick } from './condition-picks'
import { emptyDraft } from './sign-in-card'

/* -----------------------------------------------------------------------------
   Sign-in conditions on demand (rollout `conditionsOnDemand`): the form's
   conditions start empty, Add condition adds a row from the builder's If menu,
   and a row takes a created zone or device profile as well as a custom value.
   -------------------------------------------------------------------------- */

const rows: RowsRead = { rows: new Set(), device: new Set() }
const blank: SignInForm = { ...emptyDraft('2026-12-08', '10:30'), added: [] }
const now = { date: '2026-12-08', time: '10:30' }

describe('the rows follow the If menu', () => {
  it('sorts rows in the menu’s order, attributes last', () => {
    expect(inMenuOrder(['custom-attr:clearance', 'user-attr:email', 'schedule', 'fingerprint:trusted', 'zone'])).toEqual([
      'zone',
      'fingerprint:trusted',
      'schedule',
      'user-attr:email',
      'custom-attr:clearance',
    ])
  })

  it('reads an attribute row’s type and key, and nothing else as one', () => {
    expect(attrOfRow('user-attr:email')).toEqual({ typeId: 'user-attr', key: 'email' })
    expect(attrOfRow('custom-attr:clearance')).toEqual({ typeId: 'custom-attr', key: 'clearance' })
    expect(attrOfRow('zone')).toBeNull()
    expect(attrOfRow('fingerprint:health')).toBeNull()
  })
})

describe('a form starts with no conditions', () => {
  it('shows none until one is added', () => {
    expect(shownConditions(blank, rows)).toEqual([])
  })

  it('a form that chose none shows what it states (a saved sign-in loaded into it)', () => {
    const stated: SignInForm = { ...emptyDraft('2026-12-08', '10:30'), address: '10.0.0.5', attributes: { clearance: 'secret' } }
    delete (stated as { added?: unknown }).added
    expect(shownConditions(stated, rows)).toEqual(expect.arrayContaining(['zone', 'custom-attr:clearance']))
  })

  it('adding Sign-in time starts it on today, now; any other row states nothing', () => {
    expect(addCondition('schedule', [], now)).toEqual({ patch: { added: ['schedule'], ...now }, field: 'when' })
    expect(addCondition('zone', ['schedule'], now)).toEqual({ patch: { added: ['zone', 'schedule'] }, field: 'address' })
    expect(addCondition('user-attr:email', [], now).field).toBe('attribute')
  })

  it('removing a row takes away what it stated', () => {
    const f: SignInForm = { ...blank, added: ['zone', 'custom-attr:clearance'], address: '10.0.0.5', attributes: { clearance: 'secret', email: 'a@b.c' } }
    expect(removeCondition('zone', f.added!, f).patch).toMatchObject({ added: ['custom-attr:clearance'], address: '' })
    expect(removeCondition('custom-attr:clearance', f.added!, f).patch).toEqual({ added: ['zone'], attributes: { email: 'a@b.c' } })
  })

  it('removing one device row keeps the device while the other still shows', () => {
    const f: SignInForm = { ...blank, added: ['fingerprint:health', 'fingerprint:trusted'], device: { kind: 'preset', id: DEVICE_PRESETS[0].id } }
    expect(removeCondition('fingerprint:trusted', f.added!, f).patch).toEqual({ added: ['fingerprint:health'] })
    expect(removeCondition('fingerprint:health', ['fingerprint:health'], f).patch).toEqual({ added: [], device: { kind: 'none' }, risk: '' })
  })
})

describe('a created zone or profile is a value', () => {
  it('a zone pick states an address inside the zone, and reads back as that zone', () => {
    const z = zones.find((x) => x.ip.length > 0)!
    const p = zonePick(z)!
    expect(p).not.toBeNull()
    expect(p.said).toBeTruthy()
    const f: SignInForm = { ...blank, ...p.patch }
    expect(pickedZone(f, zones)).toBe(z.id)
  })

  it('a profile pick is a sample device that meets the profile', () => {
    const picked = seedProfiles.map((p) => [p, profileSample(p)] as const).filter(([, s]) => s)
    expect(picked.length).toBeGreaterThan(0)
    for (const [p, s] of picked) expect(profileMatches(p, devicePreset(s!).facts, { personKnown: true }).status).toBe('pass')
  })
})

/* A rule brought in as a preset: every condition it states, it meets. Checked with the evaluator itself. */
describe('a rule’s conditions, as a preset', () => {
  const env: SimEnv = { ...rawEnv, library: { zones, fingerprints: seedProfiles, people: [], groups: [], methods: [], policies: [] } as never }
  const zone = zones.find((z) => zonePick(z) !== null)!
  const profile = seedProfiles.find((p) => profileSample(p) !== null)!
  const kind = profile.mode === 'device' ? 'trusted' : 'health'
  const r = rule({
    name: 'Office, own device, ours',
    when: when(
      card(
        cond('zone', 'in zone', [zone.id]),
        cond('fingerprint', 'matches', [profile.id], undefined, { key: kind }),
        cond('schedule', 'within', ['Wednesday 09:00-17:00']),
        cond('user-attr', 'contains', ['@acme.com'], undefined, { key: 'email' }),
      ),
    ),
    decision: 'deny',
  })
  const policy: Policy = { ...blankPolicy('Preset', ['salesforce']), id: 'p-preset', status: 'active', rules: [r], fallback: rule({ name: 'Rest', decision: '1fa' }) }
  const preset = rulePreset(r, { zones, profiles: seedProfiles, today: '2026-12-08' })!

  it('brings in one row per condition, in the menu’s order', () => {
    expect(preset.patch.added).toEqual(['zone', `fingerprint:${kind}`, 'schedule', 'user-attr:email'])
  })

  it('the sign-in time lands inside the hours: the next Wednesday at the start', () => {
    expect(preset.patch).toMatchObject({ date: '2026-12-09', time: '09:00' })
  })

  it('the rule matches the sign-in the preset states', () => {
    const form: SignInForm = { ...blank, personId: 'priya', appId: 'salesforce', ...preset.patch }
    const tr = tracePolicy(policy, factsOf(form, zones).facts, env)
    expect(tr.steps[0].conditions.map((c) => c.status)).toEqual(['pass', 'pass', 'pass', 'pass'])
    expect(tr.decision).toBe('deny')
  })

  it('a condition asked the other way round comes in with nothing stated', () => {
    const not = rulePreset(rule({ name: 'Away', when: when(card(cond('zone', 'not in zone', [zone.id]))), decision: 'deny' }), { zones, profiles: seedProfiles, today: '2026-12-08' })!
    expect(not.patch.added).toEqual(['zone'])
    expect(not.patch.address).toBe('')
  })

  it('a rule with no condition the form states is no preset', () => {
    expect(rulePreset(rule({ name: 'Everyone', decision: '1fa' }), { zones, profiles: seedProfiles, today: '2026-12-08' })).toBeNull()
  })
})
