import { describe, expect, it, vi } from 'vitest'

/* The Design tenant answers only on the Design line: under vitest `LINE` is null, so the line is mocked (spec 5.0).
   The mock turns CHECK_TRUTH on too, so a v2 profile is graded check by check (spec 5.2). */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
/* These scenes are the September showcase's (Compliant devices, the office readers, its saved sign-ins): pinned to the
   seed before the data sweep (rollout `seedSweep`), which seed-sweep.test.ts covers on its own. */
vi.mock('../../rollout', async (o) => {
  const actual = await o<typeof import('../../rollout')>()
  return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
})

import type { FingerprintProfile, ProfileCheck } from '../../fingerprint'
import { designTenant } from '../sign-in-tests/check-fixture'
import type { SignInDevice } from '../sign-in-facts'
import { checkWord, deviceCheck, stepUpRungs, type DeviceReport } from './device-check'
import { DEVICE_PRESETS, devicePreset, type DevicePresetId } from './device-presets'

const t = designTenant()
const profile = (id: string): FingerprintProfile => {
  const p = t.fingerprints.find((x) => x.id === id)
  if (!p) throw new Error(`no profile ${id}`)
  return p
}
const on = (profileId: string, device: SignInDevice | undefined, opts: { personKnown?: boolean; risk?: number | null; appId?: string | null } = {}): DeviceReport => {
  const r = deviceCheck([profile(profileId)], t.policies, device, { personKnown: opts.personKnown ?? true, risk: opts.risk, appId: opts.appId })[0]
  if (!r) throw new Error('no report')
  return r
}
const preset = (id: DevicePresetId) => devicePreset(id).facts
const row = (r: DeviceReport, id: string) => r.rows.find((x) => x.id === id)

describe('deviceCheck: the words, spec 5.2', () => {
  it('D1: a Windows 10 laptop fails Compliant devices below the Windows floor', () => {
    const r = on('fp-compliant', preset('win10'))
    expect(r.word).toBe('Fails')
    expect(row(r, 'os-windows')?.word).toBe('Below the floor')
    expect(r.deciding).toBe('os-windows')
    expect(r.floor).toEqual({ platform: 'windows', required: '11', actual: '10.0.19045' })
    /* The other platforms' floors and the handset rows do not apply to a laptop, so they are not rows. */
    expect(r.rows.map((x) => x.id)).toEqual(['os-windows'])
  })

  it('D2: a registered Windows 11 laptop passes Compliant devices', () => {
    const r = on('fp-compliant', preset('win11-registered'))
    expect(r.word).toBe('Passes')
    expect(r.deciding).toBeNull()
    expect(row(r, 'os-windows')?.word).toBe('Passes')
  })

  it('D3: an Android 12 phone fails below the Android floor', () => {
    const r = on('fp-compliant', preset('android-12'))
    expect(r.word).toBe('Fails')
    expect(row(r, 'os-android')?.word).toBe('Below the floor')
    expect(r.floor).toEqual({ platform: 'android', required: '13', actual: '12' })
    /* The handset rows are asked of a phone, and this one passes them. */
    expect(row(r, 'integrity')?.word).toBe('Passes')
    expect(row(r, 'screen-lock')?.word).toBe('Passes')
    expect(row(r, 'mo-authenticator')?.word).toBe('Passes')
  })

  it('D4: an Android 14 phone passes', () => {
    expect(on('fp-compliant', preset('android-14')).word).toBe('Passes')
  })

  it('D5: an unregistered laptop fails Corporate devices on registration', () => {
    const r = on('fp-corp-devices', preset('win11-unregistered'), { personKnown: true })
    expect(r.word).toBe('Fails')
    expect(r.deciding).toBe('registration')
    expect(row(r, 'registration')?.word).toBe('Not registered')
    expect(r.floor).toBeNull()
  })

  it('D6: a laptop without the Device Agent fails Corporate devices on the agent', () => {
    const r = on('fp-corp-devices', preset('win11-no-agent'))
    expect(r.word).toBe('Fails')
    expect(r.deciding).toBe('agent')
    expect(row(r, 'agent')?.word).toBe('Not installed')
  })

  it('D7: Compliant devices is read by the device compliance policy, first for Outlook', () => {
    const r = on('fp-compliant', preset('android-14'), { appId: 'outlook' })
    expect(r.readBy[0]).toMatchObject({ policyId: 'sc-device-compliance', ruleNo: 1, ruleName: 'Compliant device' })
    expect(r.readHere).toBe(true)
    /* Without the app, the reader is still listed; it is just not "here". */
    const anywhere = on('fp-compliant', preset('android-14'))
    expect(anywhere.readBy.some((x) => x.policyId === 'sc-device-compliance' && x.ruleNo === 1)).toBe(true)
    expect(anywhere.readHere).toBe(false)
  })

  it('D8: the step-up rungs, by score, in the card words and never a level', () => {
    const corp = profile('fp-corp-devices')
    const none = stepUpRungs(corp, undefined)
    expect(none?.score).toBeNull()
    expect(none?.level).toBe('medium')
    expect(stepUpRungs(corp, null)?.level).toBe('medium')
    const levels: [number, string][] = [
      [12, 'low'],
      [39, 'low'],
      [40, 'medium'],
      [48, 'medium'],
      [69, 'medium'],
      [70, 'high'],
      [86, 'high'],
    ]
    for (const [score, level] of levels) {
      const s = stepUpRungs(corp, score)
      expect(s?.level, `score ${score}`).toBe(level)
      expect(s?.score).toBe(score)
    }
    const rungs = stepUpRungs(corp, 48)?.rungs
    expect(rungs?.map((r) => [r.from, r.to, r.level])).toEqual([
      [0, 39, 'low'],
      [40, 69, 'medium'],
      [70, 100, 'high'],
    ])
    expect(rungs?.[0].caption).toBe("Rule's own Then")
    expect(rungs?.[1].caption.startsWith('Ask for MFA')).toBe(true)
    expect(rungs?.[2].caption).toBe('Deny')
    for (const r of rungs ?? []) expect(r.caption).not.toMatch(/\b(Low|Medium|High)\b/)
    /* A device health profile has no step-up. */
    expect(stepUpRungs(profile('fp-compliant'), 48)).toBeNull()
    /* The report carries the rungs for the score it was given. */
    expect(on('fp-corp-devices', preset('win11-registered'), { risk: 86 }).stepUp?.level).toBe('high')
  })
})

describe('deviceCheck: rows, order and what is missing', () => {
  it("with no device stated, every profile is Can't tell and says what it needs", () => {
    const r = on('fp-compliant', undefined)
    expect(r.word).toBe("Can't tell")
    expect(r.missing).toContain('device.platform')
    expect(row(r, 'os-windows')?.word).toBe("Can't tell · needs the OS version")
    expect(row(r, 'integrity')?.word).toBe("Can't tell · needs integrity")
    expect(r.floor).toBeNull()
  })

  it('with nobody named, registration and the device limit wait on the person, not on a device fact', () => {
    const r = on('fp-corp-devices', preset('win11-unregistered'), { personKnown: false })
    expect(r.word).toBe("Can't tell")
    expect(r.missing).toContain('person')
    expect(row(r, 'registration')?.word).toBe("Can't tell · needs the person")
    expect(row(r, 'limit')?.word).toBe("Can't tell · needs the person")
    /* Named, the same laptop fails on its registration (D5). */
    expect(row(on('fp-corp-devices', preset('win11-unregistered')), 'registration')?.word).toBe('Not registered')
  })

  it('a check no sign-in states reads a bare Can\'t tell, never "needs the device"', () => {
    const compliant = profile('fp-compliant')
    const disk: FingerprintProfile = { ...compliant, id: 'fp-disk', enabled: [...compliant.enabled, 'disk-encryption', 'firewall'] }
    const r = deviceCheck([disk], [], preset('android-14'), { personKnown: true })[0]
    expect(r?.word).toBe("Can't tell")
    expect(r?.rows.find((x) => x.id === 'disk-encryption')?.word).toBe("Can't tell")
    expect(r?.rows.find((x) => x.id === 'firewall')?.word).toBe("Can't tell")
  })

  it("the profiles the app's policy reads come first", () => {
    const device = preset('android-14')
    const forOutlook = deviceCheck(t.fingerprints, t.policies, device, { personKnown: true, appId: 'outlook' })
    expect(forOutlook[0]?.profileId).toBe('fp-compliant')
    expect(forOutlook.map((r) => r.profileId).sort()).toEqual(t.fingerprints.map((p) => p.id).sort())
    const noApp = deviceCheck(t.fingerprints, t.policies, device, { personKnown: true })
    expect(noApp.map((r) => r.profileId)).toEqual(t.fingerprints.map((p) => p.id))
  })

  it('no row word carries a number, on any preset against any profile', () => {
    for (const p of t.fingerprints) {
      for (const d of DEVICE_PRESETS) {
        const r = deviceCheck([p], t.policies, d.facts, { personKnown: true })[0]
        for (const x of r?.rows ?? []) expect(x.word, `${p.id} on ${d.id}: ${x.id}`).not.toMatch(/\d/)
      }
    }
  })
})

describe('deviceCheck: a device health v2 profile, graded (CHECK_TRUTH)', () => {
  /* Spec 5.2's V2A: Compliant devices as one Android profile. */
  const v2a: FingerprintProfile = {
    ...profile('fp-compliant'),
    id: 'fp-v2a',
    os: 'android',
    enabled: ['android:min_os_version', 'android:block_root', 'android:require_screen_lock', 'android:block_debugger_attached'],
    config: { 'android:min_os_version': { op: 'gte', value: '13' } },
  }
  const graded = (device: SignInDevice | undefined) => {
    const r = deviceCheck([v2a], [], device, { personKnown: true })[0]
    if (!r) throw new Error('no report')
    return r
  }

  it('an iPhone is not an Android device; the Android checks are not rows, the unmodelled one is "Not checked"', () => {
    const r = graded(preset('iphone'))
    expect(r.word).toBe('Fails')
    expect(r.rows.find((x) => x.status === 'fail')?.word).toBe('Not an Android device')
    expect(row(r, 'android:min_os_version')).toBeUndefined()
    expect(row(r, 'android:block_debugger_attached')?.word).toBe('Not checked')
    expect(r.floor).toBeNull()
  })

  it('an Android 12 phone is below the floor, and the floor is drawn', () => {
    const r = graded(preset('android-12'))
    expect(r.word).toBe('Fails')
    expect(row(r, 'android:min_os_version')?.word).toBe('Below the floor')
    expect(r.floor).toEqual({ platform: 'android', required: '13', actual: '12' })
  })

  it('an Android 14 phone passes; rooted it fails "Rooted"; with no lock "No screen lock"', () => {
    expect(graded(preset('android-14')).word).toBe('Passes')
    const rooted = graded({ ...preset('android-14'), integrity: { rooted: true, tampered: false, emulated: false } })
    expect(row(rooted, 'android:block_root')?.word).toBe('Rooted')
    const open = graded({ ...preset('android-14'), screenLock: 'none' })
    expect(row(open, 'android:require_screen_lock')?.word).toBe('No screen lock')
  })

  it("with no device the gate waits on the platform", () => {
    const r = graded(undefined)
    expect(r.word).toBe("Can't tell")
    expect(r.missing).toContain('device.platform')
    expect(r.rows.some((x) => x.word === "Can't tell · needs the platform")).toBe(true)
  })
})

describe('checkWord', () => {
  const compliant = profile('fp-compliant')
  const corp = profile('fp-corp-devices')
  const c = (id: string, status: ProfileCheck['status'], actual: string, required = ''): ProfileCheck => ({ id, label: id, status, actual, required })

  it('says what the device did, in a few words', () => {
    expect(checkWord(c('integrity', 'fail', 'rooted, tampered'), compliant)).toBe('Rooted')
    expect(checkWord(c('integrity', 'fail', 'tampered'), compliant)).toBe('Tampered')
    expect(checkWord(c('integrity', 'fail', 'emulated'), compliant)).toBe('Emulator')
    expect(checkWord(c('integrity', 'fail', 'not reported'), compliant)).toBe('Not reported')
    expect(checkWord(c('screen-lock', 'fail', 'no screen lock'), compliant)).toBe('No screen lock')
    expect(checkWord(c('screen-lock', 'fail', 'a pattern'), compliant)).toBe('Only a pattern')
    expect(checkWord(c('mo-authenticator', 'fail', 'not installed'), compliant)).toBe('Not installed')
    expect(checkWord(c('mo-authenticator', 'fail', '6.1'), compliant)).toBe('Below the floor')
    expect(checkWord(c('limit', 'fail', '2 already registered'), corp)).toBe('Too many devices')
    expect(checkWord(c('mobile', 'fail', 'Mobile'), corp)).toBe('Phone or tablet')
    expect(checkWord(c('os-android', 'not applicable', 'Windows'), compliant)).toBe('Not checked')
    expect(checkWord(c('os-android', 'pass', '14'), compliant)).toBe('Passes')
  })

  it("an undecided check names the fact it waits on", () => {
    expect(checkWord(c('registration', 'unknown', 'not stated'), corp)).toBe("Can't tell · needs registration")
    expect(checkWord(c('limit', 'unknown', 'not stated'), corp)).toBe("Can't tell · needs the device count")
    expect(checkWord(c('agent', 'unknown', 'not stated'), corp)).toBe("Can't tell · needs the Device Agent")
    /* A handset row the device answered waits only on the platform. */
    expect(checkWord(c('integrity', 'unknown', 'rooted'), compliant)).toBe("Can't tell · needs the platform")
    /* A version that is not one waits on a readable one. */
    expect(checkWord(c('os-android', 'unknown', 'fourteen'), compliant)).toBe("Can't tell · needs the OS version")
    /* Nothing in a sign-in states disk encryption, so no fact is named. */
    expect(checkWord(c('disk-encryption', 'unknown', 'not stated'), compliant)).toBe("Can't tell")
  })

  it('a version row that pins or caps a version is not a floor', () => {
    const capped: FingerprintProfile = { ...compliant, config: { ...compliant.config, 'os-android': { op: 'lt', value: '15' } } }
    expect(checkWord(c('os-android', 'fail', '15'), capped)).toBe('Not an allowed version')
    expect(on('fp-compliant', preset('android-14')).floor?.required).toBe('13')
    const r = deviceCheck([capped], [], preset('android-14'), { personKnown: true })[0]
    expect(r?.floor).toBeNull()
  })
})
