import { describe, expect, it, vi } from 'vitest'

/* Device health v2, graded (spec 5.2, V1–V6). The grading is the truth fix's, so the flag is switched on here; the
   profile and the devices are built in the file, so no line is needed. device-truth-off.test.ts holds today's reading. */
vi.mock('./check-truth', () => ({ CHECK_TRUTH: true }))

import { cond } from './data'
import { HEALTH_V2_ATTRIBUTES, healthChecksFor } from './device-health-v2'
import { V2_NOT_MODELLED, decidingCheck, healthMatches, profileMatches, type FingerprintProfile, type ProfileMatch } from './fingerprint'
import { showcaseTenant } from './fixtures'
import type { SignInDevice } from './screens/sign-in-facts'
import { evalCondition } from './screens/simulate'
import { envOf } from './screens/tenant-resolver'
import { checkWord } from './screens/testing/device-check'
import { devicePreset, type DevicePresetId } from './screens/testing/device-presets'
import { showcaseProfiles } from './showcase-seed'

const compliant = showcaseProfiles.find((p) => p.id === 'fp-compliant')!

/* The spec's fixture: Compliant devices as a v2 Android device health, its floor 13, one check no sign-in states. */
const V2A: FingerprintProfile = {
  ...compliant,
  os: 'android',
  enabled: ['android:min_os_version', 'android:block_root', 'android:require_screen_lock', 'android:block_debugger_attached'],
  config: { 'android:min_os_version': { op: 'gte', value: '13' } },
}

/* A v2 profile with every check of one OS ticked and the catalogue's own values. */
const everyCheck = (os: NonNullable<FingerprintProfile['os']>, over: Partial<FingerprintProfile> = {}): FingerprintProfile => ({
  ...compliant,
  id: `fp-v2-${os}`,
  name: `${os} health`,
  os,
  enabled: healthChecksFor(os).map((a) => a.id),
  config: {},
  ...over,
})

const preset = (id: DevicePresetId, over: Partial<SignInDevice> = {}): SignInDevice => ({ ...devicePreset(id).facts, ...over })
const row = (m: ProfileMatch, id: string) => m.checks.find((c) => c.id === id)

describe('a v2 device health, graded (V1–V6)', () => {
  it('V1: an iPhone fails an Android device health at the gate, "Not an Android device"', () => {
    const m = healthMatches(V2A, preset('iphone'))
    expect(m.status).toBe('fail')
    const gate = decidingCheck(V2A, m)
    expect(gate).toEqual({ id: 'android:platform', label: 'Operating system', status: 'fail', actual: 'iOS', required: 'an Android device' })
    /* The word an admin reads for the row (device-check.ts `checkWord`, which the Devices view prints). */
    expect(checkWord(gate!, V2A)).toBe('Not an Android device')
    /* The Android checks say nothing about an iPhone. */
    for (const id of ['android:min_os_version', 'android:block_root', 'android:require_screen_lock']) expect(row(m, id)?.status).toBe('not applicable')
  })

  it('V2: an Android 12 phone fails on the minimum version', () => {
    const m = healthMatches(V2A, preset('android-12'))
    expect(m.status).toBe('fail')
    expect(decidingCheck(V2A, m)).toEqual({ id: 'android:min_os_version', label: 'Minimum Android version', status: 'fail', actual: '12', required: '≥ 13' })
    expect(row(m, 'android:platform')?.status).toBe('pass')
  })

  it("V3: an Android 14 phone passes, and the debugger check is said not to be checked", () => {
    const m = healthMatches(V2A, preset('android-14'))
    expect(m).toMatchObject({ status: 'pass', missing: [] })
    expect(row(m, 'android:block_debugger_attached')).toMatchObject({ status: 'not applicable', actual: 'not checked' })
    expect(V2_NOT_MODELLED.has('android:block_debugger_attached')).toBe(true)
    /* Every ticked check has its row, after the gate, in the form's order. */
    expect(m.checks.map((c) => [c.id, c.status])).toEqual([
      ['android:platform', 'pass'],
      ['android:block_root', 'pass'],
      ['android:block_debugger_attached', 'not applicable'],
      ['android:require_screen_lock', 'pass'],
      ['android:min_os_version', 'pass'],
    ])
  })

  it('V4: no screen lock fails the screen lock check', () => {
    const m = healthMatches(V2A, preset('android-14', { screenLock: 'none' }))
    expect(m.status).toBe('fail')
    expect(decidingCheck(V2A, m)).toMatchObject({ id: 'android:require_screen_lock', status: 'fail', actual: 'no screen lock' })
  })

  it('V5: a rooted phone fails the root check', () => {
    const m = healthMatches(V2A, preset('android-14', { integrity: { rooted: true, tampered: false, emulated: false } }))
    expect(m.status).toBe('fail')
    expect(decidingCheck(V2A, m)).toMatchObject({ id: 'android:block_root', label: 'Not rooted', status: 'fail', actual: 'rooted' })
  })

  it('V6: no device stated is undecided, waiting first on the platform', () => {
    const m = healthMatches(V2A, undefined)
    expect(m.status).toBe('unknown')
    expect(m.missing).toContain('device.platform')
    expect(m.missing).toEqual(['device.platform', 'device.integrity', 'device.screenLock', 'device.osVersion'])
    expect(decidingCheck(V2A, m)?.id).toBe('android:platform')
  })
})

describe('the v2 checks no sign-in states', () => {
  it('are the catalogue’s debugger, biometrics, key attestation, Play Integrity, Play recognition and App Attest', () => {
    expect([...V2_NOT_MODELLED].sort()).toEqual(
      [
        'android:android_integrity_level',
        'android:block_debugger_attached',
        'android:require_biometrics_enrolled',
        'android:require_hardware_keystore',
        'android:require_play_recognized_app',
        'ios:block_debugger_attached',
        'ios:require_app_attest',
        'ios:require_biometrics_enrolled',
      ].sort(),
    )
  })

  it.each(['android', 'ios', 'windows', 'macos'] as const)('leave every %s check either graded or not checked, never passed by default', (os) => {
    /* A device on that OS with nothing stated about it: a graded check waits on its fact, a check nobody states is
       not checked, and neither passes. */
    const m = healthMatches(everyCheck(os), { source: 'stated', platform: os })
    for (const a of healthChecksFor(os)) {
      const c = row(m, a.id)!
      if (V2_NOT_MODELLED.has(a.id)) expect(c).toMatchObject({ status: 'not applicable', actual: 'not checked' })
      else expect(c.status).toBe('unknown')
    }
    expect(m.status).toBe('unknown')
  })

  it('name only catalogue ids', () => {
    const ids = new Set(HEALTH_V2_ATTRIBUTES.map((a) => a.id))
    for (const id of V2_NOT_MODELLED) expect(ids.has(id)).toBe(true)
  })
})

describe('the gate and the facts, on every OS', () => {
  it('fails an Android phone on an iOS device health, "Not an iPhone", and passes the iPhone', () => {
    const ios = everyCheck('ios')
    const android = healthMatches(ios, preset('android-14'))
    expect(decidingCheck(ios, android)).toMatchObject({ id: 'ios:platform', status: 'fail', actual: 'Android', required: 'an iPhone' })
    /* iOS 17.5 against the catalogue's floor of 16; not jailbroken, not emulated, a PIN. */
    expect(healthMatches(ios, preset('iphone')).status).toBe('pass')
  })

  it('reads Windows and macOS alike: a Windows laptop is "Not a Mac"', () => {
    const mac = everyCheck('macos')
    expect(decidingCheck(mac, healthMatches(mac, preset('win10')))).toMatchObject({ status: 'fail', actual: 'Windows', required: 'a Mac' })
    const windows = everyCheck('windows')
    expect(row(healthMatches(windows, preset('iphone')), 'windows:platform')).toMatchObject({ status: 'fail', required: 'a Windows device' })
  })

  it('grades the floor the profile stores, else the catalogue’s', () => {
    /* Windows 10 (build 19045) clears the catalogue's 10 and not a stored 11; build 22631 clears both. */
    const loose = everyCheck('windows')
    const strict = everyCheck('windows', { config: { 'windows:min_os_version': { op: 'gte', value: '11' } } })
    expect(healthMatches(loose, preset('win10')).status).toBe('pass')
    expect(decidingCheck(strict, healthMatches(strict, preset('win10')))).toMatchObject({ actual: '10.0.19045', required: '≥ 11' })
    expect(healthMatches(strict, preset('win11-registered')).status).toBe('pass')
  })

  it('fails an emulator on either OS, in the sign-in form’s word', () => {
    const android = everyCheck('android')
    const m = healthMatches(android, preset('android-14', { integrity: { rooted: false, tampered: false, emulated: true } }))
    expect(row(m, 'android:block_emulator')).toMatchObject({ status: 'fail', actual: 'an emulator', required: 'a real phone' })
    const ios = everyCheck('ios')
    const sim = healthMatches(ios, preset('iphone', { integrity: { rooted: false, tampered: false, emulated: true } }))
    expect(row(sim, 'ios:block_simulator')).toMatchObject({ status: 'fail', actual: 'an emulator', required: 'a real iPhone' })
    /* The device's side and the ask never say "simulator" (copy rule); the check's own name is the catalogue's. */
    for (const c of sim.checks) expect(`${c.actual} ${c.required}`).not.toMatch(/simulator/i)
  })

  it('leaves a device that reports no integrity or no screen lock undecided, not failed', () => {
    const m = healthMatches(V2A, preset('android-14', { integrity: null, screenLock: null }))
    expect(m.status).toBe('unknown')
    expect(row(m, 'android:block_root')).toMatchObject({ status: 'unknown', actual: 'not reported' })
    expect(row(m, 'android:require_screen_lock')).toMatchObject({ status: 'unknown', actual: 'not reported' })
    expect(m.missing).toEqual(['device.integrity', 'device.screenLock'])
  })

  it('fails a rooted device whose platform nobody stated: the gate would fail the rest', () => {
    const m = healthMatches(V2A, preset('android-14', { platform: undefined, integrity: { rooted: true, tampered: false, emulated: false } }))
    expect(m.status).toBe('fail')
    expect(row(m, 'android:platform')?.status).toBe('unknown')
  })

  it('carries the profile’s remediation on a fail, as every device health does', () => {
    const shown = { ...V2A, remediation: { show: true, grace: 'days' as const, dueDate: '', days: '14' } }
    expect(healthMatches(shown, preset('android-12')).remediation).toBe('Shown, 14 days to fix')
    expect(healthMatches(shown, preset('android-14')).remediation).toBeUndefined()
  })

  it('is what profileMatches reads for a v2 profile', () => {
    for (const id of ['iphone', 'android-12', 'android-14'] as const) expect(profileMatches(V2A, preset(id))).toEqual(healthMatches(V2A, preset(id)))
  })
})

describe('what the run says', () => {
  it('names the gate in the condition’s words', () => {
    const t = showcaseTenant()
    const env = envOf({ ...t, fingerprints: t.fingerprints.map((p) => (p.id === V2A.id ? V2A : p)) })
    const r = evalCondition(cond('fingerprint', 'matches', [V2A.id]), { device: preset('iphone') }, env)
    expect(r.status).toBe('fail')
    expect(r.detail).toBe('Compliant devices: Operating system is iOS, and it needs an Android device')
  })
})

describe('a Stable device health, with the fix on', () => {
  /* No `os`: the catalogue walk, exactly as before. */
  it('grades Compliant devices as it always has', () => {
    const twelve = healthMatches(compliant, preset('android-12'))
    expect(twelve.status).toBe('fail')
    expect(decidingCheck(compliant, twelve)).toMatchObject({ id: 'os-android', actual: '12', required: '≥ 13' })
    expect(healthMatches(compliant, preset('android-14')).status).toBe('pass')
    expect(healthMatches(compliant, preset('iphone')).status).toBe('pass')
    expect(healthMatches(compliant, preset('win10')).status).toBe('fail')
  })
})
