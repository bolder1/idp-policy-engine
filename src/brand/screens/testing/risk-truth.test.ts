import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

/* The Design tenant answers only on the Design line (spec 5.0): under vitest `LINE` is null, so it is mocked. The line
   turns CHECK_TRUTH on as well (a ['design'] entry); R2 loads the modules again with it off. */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import { CHECK_TRUTH } from '../../check-truth'
import { card, cond, rule, when, type Policy } from '../../data'
import { DEVICE_STEP_UP } from '../../device-step-up'
import type { FingerprintProfile } from '../../fingerprint'
import { showcaseProfiles } from '../../showcase-seed'
import { CHECK_CASES, caseForm } from '../sign-in-tests/check-cases'
import { designEnv, designLib, designTenant } from '../sign-in-tests/check-fixture'
import { forRun } from '../sign-in-tests/sign-in-card'
import { boundariesOf, type Band } from './boundaries'
import { deviceRowsOf, rowsRead, type RowsRead } from './rows-read'

/* Step-up keeps the score, v2 rows, step-up edges (spec 5.6: R1–R4, B1). Corporate devices is a Trusted device profile,
   so its step-up runs on the device's risk before the rule's own Then: 0–39 the rule's own (a password), 40–69 Ask for
   MFA, 70 up Deny. */

const t = designTenant()
const env = designEnv(t)
const lib = designLib(t)

const formFor = (caseId: string) => caseForm(CHECK_CASES.find((c) => c.id === caseId)!, t.savedSignIns, t.zones)!
const workspace = (): RowsRead => rowsRead(t.policies, null, 'google-workspace', lib)
const sorted = (r: RowsRead) => [...r.rows].sort()
const bands = (bs: readonly Band[] | undefined) => bs?.map((b) => `${b.from}–${b.to} ${b.decision ?? "can't tell"}`)

/* The spec's v2 fixture (5.2): Compliant devices as a v2 Android device health. */
const V2A: FingerprintProfile = {
  ...showcaseProfiles.find((p) => p.id === 'fp-compliant')!,
  os: 'android',
  enabled: ['android:min_os_version', 'android:block_root', 'android:require_screen_lock', 'android:block_debugger_attached'],
  config: { 'android:min_os_version': { op: 'gte', value: '13' } },
}

describe('on the Design line, with the truth fix', () => {
  it('has the fix and the step-up on', () => {
    expect(CHECK_TRUTH).toBe(true)
    expect(DEVICE_STEP_UP).toBe(true)
  })

  it("R1: Google Workspace's rows include the risk score, beside the device", () => {
    expect(sorted(workspace())).toEqual(['device', 'risk'])
  })

  it("R3: a run keeps Emily's score of 86", () => {
    expect(forRun(formFor('emily-86'), workspace()).risk).toBe('86')
  })

  it('asks for the score wherever a rule names Corporate devices, and nowhere else', () => {
    /* Slack's contractors rule and AWS's DevOps rule name it too; HRMS reads only the office zone. */
    expect(rowsRead(t.policies, null, 'slack', lib).rows.has('risk')).toBe(true)
    expect(rowsRead(t.policies, null, 'aws', lib).rows.has('risk')).toBe(true)
    expect(rowsRead(t.policies, null, 'hrms', lib).rows.has('risk')).toBe(false)
  })

  it('R4: a v2 device health asks for the OS version, integrity and screen lock it checks', () => {
    const rows = deviceRowsOf(V2A)
    expect(rows).toEqual(expect.arrayContaining(['os-version', 'integrity', 'screen-lock']))
    /* The OS itself is its first check; the debugger check states no fact, so it asks for no row. */
    expect(new Set(rows)).toEqual(new Set(['platform', 'os-version', 'integrity', 'screen-lock']))
  })

  it('R4: and so does a rule that names it, in form order, with no score: a device health has no step-up', () => {
    const draft: Policy = {
      ...t.policies.find((p) => p.id === 'sc-hrms-office')!,
      id: 'draft',
      appIds: [],
      rules: [rule({ name: 'Draft', when: when(card(cond('fingerprint', 'matches', ['fp-v2a']))), decision: 'deny' })],
    }
    const read = rowsRead(t.policies, draft, 'salesforce', { zones: t.zones, fingerprints: [...t.fingerprints, { ...V2A, id: 'fp-v2a' }] })
    expect([...read.device]).toEqual(['platform', 'os-version', 'integrity', 'screen-lock'])
    expect(read.rows.has('risk')).toBe(false)
  })

  it("B1: Rahul's score track prints 40 and 70, and the bands read the rule's own, Ask for MFA and Deny", () => {
    const b = boundariesOf(formFor('rahul-48'), workspace(), {}, t.policies, env, t.zones)
    expect(b.risk?.edges).toEqual(expect.arrayContaining([40, 70]))
    expect(bands(b.risk?.bands)).toEqual(['0–39 1fa', '40–69 2fa', '70–100 deny'])
  })
})

describe('on the Design line, without the truth fix (R2)', () => {
  /* The modules loaded again with CHECK_TRUTH off and the line still Design: the step-up is on, only the fix is off. */
  let off: {
    CHECK_TRUTH: boolean
    DEVICE_STEP_UP: boolean
    rowsRead: typeof rowsRead
    deviceRowsOf: typeof deviceRowsOf
    boundariesOf: typeof boundariesOf
  }

  beforeAll(async () => {
    vi.resetModules()
    vi.doMock('../../check-truth', () => ({ CHECK_TRUTH: false }))
    const truth = await import('../../check-truth')
    const stepUp = await import('../../device-step-up')
    const rows = await import('./rows-read')
    const bounds = await import('./boundaries')
    off = {
      CHECK_TRUTH: truth.CHECK_TRUTH,
      DEVICE_STEP_UP: stepUp.DEVICE_STEP_UP,
      rowsRead: rows.rowsRead,
      deviceRowsOf: rows.deviceRowsOf,
      boundariesOf: bounds.boundariesOf,
    }
  })

  afterAll(() => {
    vi.doUnmock('../../check-truth')
    vi.resetModules()
  })

  it('has the step-up on and the fix off', () => {
    expect(off.CHECK_TRUTH).toBe(false)
    expect(off.DEVICE_STEP_UP).toBe(true)
  })

  it("R2: Google Workspace's rows leave the score out, as today, and a run drops Emily's 86", () => {
    const read = off.rowsRead(t.policies, null, 'google-workspace', lib)
    expect(sorted(read)).toEqual(['device'])
    expect(forRun(formFor('emily-86'), read).risk).toBe('')
  })

  it('R2: a v2 device health asks only for the platform, as today', () => {
    expect(off.deviceRowsOf(V2A)).toEqual(['platform'])
  })

  it('R2: the score track prints no step-up edges, as today', () => {
    /* Even asked for the score, Google Workspace has no Device risk score condition to take an edge from. */
    const read: RowsRead = { ...off.rowsRead(t.policies, null, 'google-workspace', lib), rows: new Set(['device', 'risk']) }
    expect(off.boundariesOf(formFor('rahul-48'), read, {}, t.policies, env, t.zones).risk).toBeUndefined()
  })
})
