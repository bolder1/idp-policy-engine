import { describe, expect, it } from 'vitest'
import { healthChecksFor, liveHealthPicks, savedRows } from './device-health-v2'
import { chosenAttributes, profileIssue } from './fingerprint'
import { draftOf, initialWizard, withConfig, withMode, withOs, wizardStarted } from './screens/device-profile-wizard-model'

describe('Device health v2 catalogue', () => {
  it('Android has every check from the dev form, iOS too, Windows and macOS the version only', () => {
    expect(healthChecksFor('android').map((a) => a.dbName)).toEqual([
      'block_root',
      'block_emulator',
      'block_debugger_attached',
      'require_screen_lock',
      'require_biometrics_enrolled',
      'min_os_version',
      'require_hardware_keystore',
      'android_integrity_level',
      'require_play_recognized_app',
    ])
    expect(healthChecksFor('ios').map((a) => a.dbName)).toEqual([
      'block_jailbreak',
      'block_simulator',
      'block_debugger_attached',
      'require_screen_lock',
      'require_biometrics_enrolled',
      'min_os_version',
      'require_app_attest',
    ])
    expect(healthChecksFor('windows').map((a) => a.dbName)).toEqual(['min_os_version'])
    expect(healthChecksFor('macos').map((a) => a.dbName)).toEqual(['min_os_version'])
  })

  it('drops the Play recognition check while Play Integrity is unticked', () => {
    const all = healthChecksFor('android').map((a) => a.id)
    const without = all.filter((id) => id !== 'android:android_integrity_level')
    expect(liveHealthPicks('android', without)).not.toContain('android:require_play_recognized_app')
  })

  it('saves one row per ticked check, with the dev values', () => {
    const rows = savedRows('android', ['android:block_root', 'android:min_os_version', 'android:android_integrity_level'], {})
    expect(rows).toEqual([
      { attribute_name: 'block_root', attribute_value_type: 'BOOLEAN', allowed_values: 'true' },
      { attribute_name: 'min_os_version', attribute_value_type: 'VARCHAR', allowed_values: '10' },
      { attribute_name: 'android_integrity_level', attribute_value_type: 'ENUM', allowed_values: 'DEVICE,STRONG' },
    ])
  })
})

describe('Device health v2 in the wizard', () => {
  it('opens on Android with every check ticked, and that is not yet an answer', () => {
    const s = initialWizard('android')
    expect(s.picked).toHaveLength(9)
    expect(wizardStarted(s)).toBe(false)
  })

  it('a new OS starts its own checks again', () => {
    const s = withOs(withConfig(initialWizard('android'), 'android:min_os_version', { op: 'gte', value: '14' }), 'ios')
    expect(s.picked).toHaveLength(7)
    expect(s.config).toEqual({})
  })

  it('the draft stores the OS and only that OS’s ticks, and passes', () => {
    const d = draftOf({ ...initialWizard('windows'), name: 'Office PCs' })
    expect(d.os).toBe('windows')
    expect(d.enabled).toEqual(['windows:min_os_version'])
    expect(chosenAttributes(d).map((a) => a.name)).toEqual(['Minimum Windows version'])
    expect(profileIssue(d, [])).toBeNull()
  })

  it('a trusted device made from a v2 start stores no OS', () => {
    expect(draftOf({ ...withMode(initialWizard('android'), 'device'), name: 'x' }).os).toBeUndefined()
  })

  it('Stable never stores an OS', () => {
    expect(draftOf({ ...initialWizard(), name: 'x' }).os).toBeUndefined()
  })
})
