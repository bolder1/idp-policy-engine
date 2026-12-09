import { describe, expect, it, vi } from 'vitest'

/* The Design tenant answers only on the Design line: under vitest `LINE` is null, so the line is mocked (spec 5.0). */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
/* These scenes are the September showcase's (Compliant devices, the office readers, its saved sign-ins): pinned to the
   seed before the data sweep (rollout `seedSweep`), which seed-sweep.test.ts covers on its own. */
vi.mock('../../rollout', async (o) => {
  const actual = await o<typeof import('../../rollout')>()
  return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
})

import { caseDecision, caseForm, CHECK_CASES } from '../sign-in-tests/check-cases'
import { designDeps, designEnv, designLib, designTenant } from '../sign-in-tests/check-fixture'
import type { EngineRun } from '../sign-in-tests/engine-run'
import { patchKey, previewOf, variationsOf, type Variation } from '../sign-in-tests/layouts/assistant/what-if'
import { rowsRead, type RowsRead } from './rows-read'
import { typedAddressPatch, type SignInForm } from './sign-in-form'
import { runWordOf, tenantVariationsOf, whatIfReason } from './tenant-variations'

const t = designTenant()
const deps = designDeps(t)
const lib = designLib(t)
const env = designEnv(t)

const formOf = (caseId: string): SignInForm => {
  const c = CHECK_CASES.find((x) => x.id === caseId)
  const form = c ? caseForm(c, t.savedSignIns, t.zones) : null
  if (!form) throw new Error(`no case ${caseId}`)
  return form
}
const readOf = (form: SignInForm): RowsRead => rowsRead(t.policies, null, form.appId, lib)
const variationsFor = (form: SignInForm, read: RowsRead = readOf(form)) => tenantVariationsOf(form, read, t.policies, lib)
const labels = (vs: readonly Variation[]) => vs.map((v) => v.label)
const runOf = (form: SignInForm, patch: Partial<SignInForm> = {}): EngineRun => {
  const w = previewOf(form, patch, deps, null)
  if (!w) throw new Error('no run')
  return w.plan
}
const withRisk = (read: RowsRead): RowsRead => ({ ...read, rows: new Set([...read.rows, 'risk']) })

describe('tenantVariationsOf, spec 5.4', () => {
  it('TV1: Kavya in the office gets a denied address, the other networks and the range edges, and nothing else', () => {
    const vs = variationsFor(formOf('kavya-office'))
    expect(labels(vs)).toEqual(expect.arrayContaining(['From a denied address', 'From Home broadband', 'Just past the range', 'Just inside the range']))
    expect(labels(vs)).toEqual(expect.arrayContaining(['From Branch office', 'From a Tor exit']))
    /* Today's network is not a change. */
    expect(labels(vs)).not.toContain('From Office network')
    /* HRMS reads the place and nothing on the device or its risk. */
    expect(vs.some((v) => v.field === 'device' || v.field === 'risk' || v.field === 'when')).toBe(false)
    for (const v of vs) {
      expect(v.label).not.toContain('203.')
      expect(v.value).not.toContain('203.')
    }
    const denied = vs.find((v) => v.label === 'From a denied address')
    expect(denied?.value).toBe('a denied address')
    expect(denied?.field).toBe('address')
    /* A kilometre either side of the 25 km edge. */
    expect(vs.find((v) => v.label === 'Just inside the range')?.patch.place).toEqual({ kind: 'distance', zoneId: 'corp-offices', rangeIndex: 0, km: 24 })
    expect(vs.find((v) => v.label === 'Just past the range')?.patch.place).toEqual({ kind: 'distance', zoneId: 'corp-offices', rangeIndex: 0, km: 26 })
  })

  it('TV2: Devon on Android 12 gets the first phone that passes Compliant devices', () => {
    const vs = variationsFor(formOf('devon-android'))
    expect(labels(vs)).toContain('On Android 14 phone')
    /* Today's device is not a change; the first other device that fails is offered instead. */
    expect(labels(vs)).not.toContain('On Android 12 phone')
    expect(labels(vs)).toContain('On Windows 10 laptop')
  })

  it('TV3: Rahul at 48 gets the other two rungs, not his own', () => {
    const form = formOf('rahul-48')
    const vs = variationsFor(form, withRisk(readOf(form)))
    expect(labels(vs)).toEqual(expect.arrayContaining(['Score 12', 'Score 86']))
    expect(labels(vs)).not.toContain('Score 48')
    expect(vs.find((v) => v.label === 'Score 86')?.patch).toEqual({ risk: '86' })
    /* With no score stated, every rung. */
    const unstated = variationsFor({ ...form, risk: '' }, withRisk(readOf(form)))
    expect(labels(unstated)).toEqual(expect.arrayContaining(['Score 12', 'Score 48', 'Score 86']))
  })

  it('TV4: a preview is what Run gives, for every variation of every case', () => {
    let checked = 0
    for (const c of CHECK_CASES) {
      const form = caseForm(c, t.savedSignIns, t.zones)
      if (!form) continue
      for (const v of variationsFor(form, withRisk(readOf(form)))) {
        const preview = previewOf(form, v.patch, deps, null)
        const run = caseDecision({ ...form, ...v.patch }, { policies: t.policies, zones: t.zones, env })
        expect(preview, `${c.id} · ${v.label}`).not.toBeNull()
        expect(preview?.decision ?? null, `${c.id} · ${v.label}`).toBe(run === 'depends' ? null : run)
        checked++
      }
    }
    expect(checked).toBeGreaterThan(CHECK_CASES.length * 3)
  }, 180_000)

  it('TV5: the button says what it runs, never a number', () => {
    const office = variationsFor(formOf('kavya-office'))
    const by = (label: string) => {
      const v = office.find((x) => x.label === label)
      if (!v) throw new Error(`no ${label}`)
      return v
    }
    expect(runWordOf(by('From Home broadband'))).toBe('Run with Home broadband')
    expect(runWordOf(by('From a denied address'))).toBe('Run with a denied address')
    expect(runWordOf(by('Just past the range'))).toBe('Run at this distance')
    const form = formOf('rahul-48')
    const score = variationsFor(form, withRisk(readOf(form))).find((v) => v.label === 'Score 86')
    expect(score && runWordOf(score)).toBe('Run at this score')
    const phone = variationsFor(formOf('devon-android')).find((v) => v.label === 'On Android 14 phone')
    expect(phone && runWordOf(phone)).toBe('Run on this device')
    const version: Variation = { key: 'x', label: 'Android 13', value: 'Android 13', patch: { device: { kind: 'custom', facts: { source: 'stated', platform: 'android', osVersion: '13' } } }, field: 'device' }
    expect(runWordOf(version)).toBe('Run on this version')
    expect(runWordOf({ key: 'y', label: 'At 18:01', value: '18:01', patch: { time: '18:01' }, field: 'when' })).toBe('Run at this time')
    for (const v of office) expect(runWordOf(v)).not.toMatch(/\d/)
  })

  it('keeps each patch once and leaves out a patch that changes nothing', () => {
    for (const c of CHECK_CASES) {
      const form = caseForm(c, t.savedSignIns, t.zones)
      if (!form) continue
      const vs = variationsFor(form, withRisk(readOf(form)))
      const keys = vs.map((v) => patchKey(v.patch))
      expect(new Set(keys).size, c.id).toBe(keys.length)
      for (const v of vs) expect({ ...form, ...v.patch }, `${c.id} · ${v.label}`).not.toEqual(form)
    }
  })

  it('without an application there is nothing to try', () => {
    const form = formOf('kavya-office')
    expect(tenantVariationsOf({ ...form, appId: null }, readOf(form), t.policies, lib)).toEqual([])
  })

  it('from a denied address already, the denied address is not offered again', () => {
    const vs = variationsFor(formOf('kavya-denied'))
    expect(labels(vs)).not.toContain('From a denied address')
    expect(labels(vs)).toContain('From Office network')
  })
})

describe('whatIfReason', () => {
  it('says which rule the change moves the answer to, or from', () => {
    const office = formOf('kavya-office')
    const home = formOf('neha-home')
    const homePatch = variationsFor(office).find((v) => v.label === 'From Home broadband')?.patch ?? {}
    expect(whatIfReason(runOf(office), runOf(office, homePatch))).toBe('Rule 1 no longer matches')
    const officePatch = variationsFor(home).find((v) => v.label === 'From Office network')?.patch ?? {}
    expect(whatIfReason(runOf(home), runOf(home, officePatch))).toBe('Rule 1 matches')
  })

  it('names a refusal before any rule, once', () => {
    const office = formOf('kavya-office')
    const denied = variationsFor(office).find((v) => v.label === 'From a denied address')?.patch ?? {}
    const deniedRun = runOf(office, denied)
    expect(whatIfReason(runOf(office), deniedRun)).toBe('Denied before any rule')
    expect(whatIfReason(deniedRun, deniedRun)).toBeNull()
    /* Out of the refusal and into the office, rule 1 decides. */
    expect(whatIfReason(deniedRun, runOf(office))).toBe('Rule 1 matches')
  })

  it("says when the rule that decided can't be told, and nothing when nothing moved", () => {
    const office = formOf('kavya-office')
    const base = runOf(office)
    expect(whatIfReason(base, runOf(office, typedAddressPatch('')))).toBe("Can't tell if rule 1 matches")
    expect(whatIfReason(base, base)).toBeNull()
  })

  it('says the step when only the risk score moved the answer, with no score number', () => {
    const base = runOf(formOf('kavya-office'))
    /* The same rule decides both; CHECK_TRUTH puts the risk ladder's step on the outcome. */
    const at = (decision: '1fa' | '2fa' | 'deny', step: string) => ({ ...base, outcome: { ...base.outcome, decision, stepUp: { profile: 'Corporate devices', score: 48, step } } })
    const allow = at('1fa', 'Allow')
    const push = at('2fa', 'Ask for a second factor · Push')
    const email = at('2fa', 'Ask for a second factor · Email')
    expect(whatIfReason(allow, push)).toBe('Risk moved it to a second factor')
    expect(whatIfReason(push, at('deny', 'Deny'))).toBe('Risk moved it to deny')
    expect(whatIfReason(push, allow)).toBe('Risk moved it to allow')
    expect(whatIfReason(push, email)).toBe('Risk changed the second factor')
    expect(whatIfReason(push, push)).toBeNull()
    for (const r of [whatIfReason(allow, push), whatIfReason(push, allow)]) expect(r).not.toMatch(/\d/)
    /* Off CHECK_TRUTH there is no step on the outcome, so nothing is said. */
    expect(whatIfReason(base, base)).toBeNull()
  })
})

describe('variationsOf with the tenant’s own', () => {
  it('an extra with a built-in patch takes its place; the rest follow once each', () => {
    const form = formOf('rahul-48')
    const read = withRisk(readOf(form))
    const own = variationsOf(form, read)
    expect(labels(own)).toContain('Risk score 86')
    const extra = variationsFor(form, read)
    const both = variationsOf(form, read, [...extra, ...extra])
    expect(labels(both)).toContain('Score 86')
    expect(labels(both)).not.toContain('Risk score 86')
    /* In the built-in's own place. */
    expect(both.findIndex((v) => v.label === 'Score 86')).toBe(own.findIndex((v) => v.label === 'Risk score 86'))
    /* The built-in 55 the tenant does not replace says it in the same words: one list, one way to say a score. */
    expect(labels(own)).toContain('Risk score 55')
    expect(labels(both)).toContain('Score 55')
    expect(both.find((v) => v.label === 'Score 55')?.value).toBe('score 55')
    expect(both.some((v) => v.label.startsWith('Risk score'))).toBe(false)
    /* Extras that bring no score leave the built-in scores' words alone. */
    expect(labels(variationsOf(form, read, extra.filter((v) => v.field !== 'risk')))).toContain('Risk score 55')
    const keys = both.map((v) => patchKey(v.patch))
    expect(new Set(keys).size).toBe(keys.length)
    /* Nothing given, nothing changes. */
    expect(variationsOf(form, read, [])).toEqual(own)
    expect(variationsOf(form, read, undefined)).toEqual(own)
  })
})
