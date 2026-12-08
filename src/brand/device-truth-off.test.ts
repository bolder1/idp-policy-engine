import { describe, expect, it } from 'vitest'

import { CHECK_TRUTH } from './check-truth'
import { healthMatches, profileMatches, type FingerprintProfile } from './fingerprint'
import { devicePreset, type DevicePresetId } from './screens/testing/device-presets'
import { showcaseProfiles } from './showcase-seed'

/* V7 (spec 5.2): with no mock, as Dev handoff and Tester run it. The v2 grading is off, and a v2 device health reads
   exactly as it does today: none of its ids is in the Stable catalogue, so it has no rows and passes. That reading
   stays for the other lines until the owner checks the fix (device-truth.test.ts holds the fix). */

const V2A: FingerprintProfile = {
  ...showcaseProfiles.find((p) => p.id === 'fp-compliant')!,
  os: 'android',
  enabled: ['android:min_os_version', 'android:block_root', 'android:require_screen_lock', 'android:block_debugger_attached'],
  config: { 'android:min_os_version': { op: 'gte', value: '13' } },
}

const TODAY = { status: 'pass', checks: [], missing: [] }

describe('a v2 device health without the truth fix (V7)', () => {
  it('runs with the fix off, as every line but Design does', () => {
    expect(CHECK_TRUTH).toBe(false)
  })

  it('V7: passes an Android 12 phone under a floor of 13, as today', () => {
    expect(healthMatches(V2A, devicePreset('android-12').facts)).toEqual(TODAY)
  })

  it.each<DevicePresetId>(['iphone', 'android-14', 'win10'])('passes %s with no rows, as today', (id) => {
    expect(healthMatches(V2A, devicePreset(id).facts)).toEqual(TODAY)
    expect(profileMatches(V2A, devicePreset(id).facts)).toEqual(TODAY)
  })

  it('passes a sign-in that states no device, as today', () => {
    expect(healthMatches(V2A, undefined)).toEqual(TODAY)
  })
})
