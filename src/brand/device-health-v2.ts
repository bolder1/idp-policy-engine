/* -----------------------------------------------------------------------------
   Device health v2: one device health per operating system (owner, 4 Dec 2026).

   The dev team's sample form (`dap-device-health-ui.html`, Ashutosh and Abhishek):
   the OS is picked beside the name and can't change after saving, each check says
   who reports it (the app, or Google / Apple), and every ticked check is saved as
   one row in `device_assurance_posture_config`. Unticked checks have no row.

   Android and iOS carry every check from that form. Windows and macOS carry the
   minimum version only for now; their other checks come later (owner, 4 Dec).

   Shown beside today's form (Stable) by a dropdown on the Device profiles head,
   Design only (rollout.ts `deviceHealthV2`). Types only from fingerprint.ts:
   fingerprint.ts reads this catalogue, so a value import back would be a cycle.
   -------------------------------------------------------------------------- */
import type { AttrConfigValue, AttrRuleValue, Attribute } from './fingerprint'
import { shows } from './rollout'

export type HealthOs = 'android' | 'ios' | 'windows' | 'macos'

export const HEALTH_OSES: { id: HealthOs; label: string }[] = [
  { id: 'android', label: 'Android' },
  { id: 'ios', label: 'iOS' },
  { id: 'windows', label: 'Windows' },
  { id: 'macos', label: 'macOS' },
]

export const healthOsLabel = (os: HealthOs): string => HEALTH_OSES.find((o) => o.id === os)?.label ?? os

/** Who reports a check: the app on the device, or the platform vendor that verifies it. */
export type HealthSource = 'App' | 'Google' | 'Apple' | 'App / Google'

export type HealthDbType = 'BOOLEAN' | 'VARCHAR' | 'ENUM'

export interface HealthAttr extends Attribute {
  os: HealthOs
  /** The dev's `attribute_name`, exactly. */
  dbName: string
  dbType: HealthDbType
  source: HealthSource
  /** A check shown under another, and only while that one is ticked. */
  parent?: string
  /** A choice's stored `allowed_values`, by the option's label. */
  dbValues?: Record<string, string>
}

const base = { priority: 'High' as const, weight: 20, phase: 1 as const }

const flag = (os: HealthOs, dbName: string, name: string, purpose: string, source: HealthSource = 'App', parent?: string): HealthAttr => ({
  ...base,
  id: `${os}:${dbName}`,
  os,
  dbName,
  dbType: 'BOOLEAN',
  source,
  name,
  purpose,
  ...(parent ? { parent } : {}),
})

const version = (
  os: HealthOs,
  platform: string,
  floor: string,
  versions: { value: string; label: string }[],
  source: HealthSource,
  purpose: string,
): HealthAttr => ({
  ...base,
  id: `${os}:min_os_version`,
  os,
  dbName: 'min_os_version',
  dbType: 'VARCHAR',
  source,
  name: `Minimum ${platform} version`,
  purpose,
  config: {
    kind: 'version',
    platform,
    label: `${platform} version`,
    value: { op: 'gte', value: floor },
    versions,
    hint: 'The floor, not the exact release. A device at or above this passes.',
  },
})

const choice = (
  os: HealthOs,
  dbName: string,
  name: string,
  purpose: string,
  source: HealthSource,
  label: string,
  options: [string, string][],
  value: string,
): HealthAttr => ({
  ...base,
  id: `${os}:${dbName}`,
  os,
  dbName,
  dbType: 'ENUM',
  source,
  name,
  purpose,
  dbValues: Object.fromEntries(options),
  config: { kind: 'choice', label, value, options: options.map(([l]) => l) },
})

const INTEGRITY = 'android:android_integrity_level'

const CATALOGUE: HealthAttr[] = [
  /* --- Android ---------------------------------------------------------------- */
  flag('android', 'block_root', 'Not rooted', 'Fails if the app detects that the phone is rooted.'),
  flag('android', 'block_emulator', 'Not an emulator', 'Fails if the app is running on an emulator instead of a real phone.'),
  flag('android', 'block_debugger_attached', 'No debugger attached', 'Fails if a debugger is attached to the app, as with developer builds.'),
  flag('android', 'require_screen_lock', 'Screen lock enabled', 'Fails if the phone has no PIN, pattern or password.'),
  flag('android', 'require_biometrics_enrolled', 'Biometrics enrolled', 'Fails if no fingerprint or face is enrolled on the phone.'),
  version(
    'android',
    'Android',
    '10',
    [16, 15, 14, 13, 12, 11, 10].map((v) => ({ value: String(v), label: `Android ${v}` })),
    'App / Google',
    'Fails if Android is older than this version. Uses the version verified by Google when available.',
  ),
  choice(
    'android',
    'require_hardware_keystore',
    'Key attestation',
    'Fails unless Google confirms the key that signs approvals is held in secure hardware at this level or higher.',
    'Google',
    'Minimum key security level',
    [
      ['TEE (any secure hardware)', 'TEE,STRONGBOX'],
      ['StrongBox (dedicated secure chip)', 'STRONGBOX'],
    ],
    'TEE (any secure hardware)',
  ),
  choice(
    'android',
    'android_integrity_level',
    'Play Integrity',
    'Fails unless Google Play Integrity says the phone meets this level or higher. Emulators always fail.',
    'Google',
    'Required device verdict',
    [
      ['BASIC (any device)', 'BASIC,DEVICE,STRONG'],
      ['DEVICE (certified device)', 'DEVICE,STRONG'],
      ['STRONG (hardware-backed)', 'STRONG'],
    ],
    'DEVICE (certified device)',
  ),
  flag(
    'android',
    'require_play_recognized_app',
    'App recognized by Google Play',
    'Fails unless Google Play recognizes this copy of the app as the one it distributed.',
    'Google',
    INTEGRITY,
  ),

  /* --- iOS -------------------------------------------------------------------- */
  flag('ios', 'block_jailbreak', 'Not jailbroken', 'Fails if the app detects that the iPhone is jailbroken.'),
  flag('ios', 'block_simulator', 'Not a simulator', 'Fails if the app is running on the iOS simulator instead of a real iPhone.'),
  flag('ios', 'block_debugger_attached', 'No debugger attached', 'Fails if a debugger is attached to the app, as with developer builds.'),
  flag('ios', 'require_screen_lock', 'Screen lock enabled', 'Fails if the iPhone has no passcode.'),
  flag('ios', 'require_biometrics_enrolled', 'Biometrics enrolled', 'Fails if Face ID or Touch ID has nothing enrolled.'),
  version(
    'ios',
    'iOS',
    '16',
    [26, 18, 17, 16, 15].map((v) => ({ value: String(v), label: `iOS ${v}` })),
    'App',
    'Fails if iOS is older than this version, as reported by the app.',
  ),
  flag('ios', 'require_app_attest', 'App Attest', 'Fails unless Apple App Attest confirms a genuine, unmodified copy of the app on a genuine Apple device.', 'Apple'),

  /* --- Windows and macOS: the version only, for now ---------------------------- */
  version(
    'windows',
    'Windows',
    '10',
    [
      { value: '11', label: 'Windows 11' },
      { value: '10', label: 'Windows 10' },
    ],
    'App',
    'Fails if Windows is older than this version.',
  ),
  version(
    'macos',
    'macOS',
    '14',
    [
      { value: '26', label: 'macOS 26 · Tahoe' },
      { value: '15', label: 'macOS 15 · Sequoia' },
      { value: '14', label: 'macOS 14 · Sonoma' },
      { value: '13', label: 'macOS 13 · Ventura' },
      { value: '12', label: 'macOS 12 · Monterey' },
    ],
    'App',
    'Fails if macOS is older than this version.',
  ),
]

/** The checks one OS offers, in the form's order. */
/* Okta's words (owner, 8 Dec 2026: "Rename the attributes with context, check Okta how they did",
   then "go through Okta, find all the attribute names here and add inside ours, replace the attributes").
   Read from Okta's own Admin Console (Security > Device Assurance Policies, the Android policy's
   edit form, 8 Dec): each setting is a tick whose label says the requirement in a sentence:
   "Device must not be rooted", "Screen lock must be enabled", "Biometrics must be enabled",
   "Device supports hardware-backed keys", "OS version" with "Must be at least …". Okta's policy list
   shows the same sentences. Ours are the same sentences; a check Okta has no row for (emulator,
   simulator, debugger, app recognition, App Attest) is written the same way. iOS words are from
   Okta's help page (Jailbreak; Lock screen). The `?` says when access is denied.
   Design only (rollout.ts `deviceHealthOkta`). */
export const HEALTH_OKTA_WORDS = shows('deviceHealthOkta')

const OS_AT_LEAST = 'OS version must be at least'
const NO_DEBUGGER = 'App must not have a debugger attached'

const OKTA: Record<string, [name: string, purpose: string]> = {
  'android:block_root': ['Device must not be rooted', 'Denies access on rooted devices.'],
  'android:block_emulator': ['Device must not be an emulator', 'Denies access when the app runs on an emulator, not a real device.'],
  'android:block_debugger_attached': [NO_DEBUGGER, 'Denies access while a debugger is attached to the app.'],
  'android:require_screen_lock': ['Screen lock must be enabled', 'Denies access unless the device has a PIN, pattern or password.'],
  'android:require_biometrics_enrolled': ['Biometrics must be enabled', 'Denies access unless a fingerprint or face is enrolled.'],
  'android:min_os_version': [OS_AT_LEAST, 'Denies access below this Android version. Uses the version Google verifies when available.'],
  'android:require_hardware_keystore': ['Device supports hardware-backed keys', 'Denies access unless the device keeps its keys in secure hardware at this level or higher.'],
  'android:android_integrity_level': ['Device integrity level must be at least', 'Denies access unless Google Play Integrity rates the device at this level or higher. Emulators never pass.'],
  'android:require_play_recognized_app': ['App must be recognized by Google Play', 'Denies access unless Google Play recognizes this copy of the app as the one it distributed.'],
  'ios:block_jailbreak': ['Device must not be jailbroken', 'Denies access on jailbroken devices.'],
  'ios:block_simulator': ['Device must not be a simulator', 'Denies access when the app runs on the iOS simulator, not a real device.'],
  'ios:block_debugger_attached': [NO_DEBUGGER, 'Denies access while a debugger is attached to the app.'],
  'ios:require_screen_lock': ['Screen lock must be enabled', 'Denies access unless the device has a passcode.'],
  'ios:require_biometrics_enrolled': ['Biometrics must be enabled', 'Denies access unless Face ID or Touch ID is set up.'],
  'ios:min_os_version': [OS_AT_LEAST, 'Denies access below this iOS version.'],
  'ios:require_app_attest': ['App must pass Apple App Attest', 'Denies access unless Apple App Attest confirms a genuine copy of the app on a genuine Apple device.'],
  'windows:min_os_version': [OS_AT_LEAST, 'Denies access below this Windows version.'],
  'macos:min_os_version': [OS_AT_LEAST, 'Denies access below this macOS version.'],
}

export const HEALTH_V2_ATTRIBUTES: HealthAttr[] = HEALTH_OKTA_WORDS
  ? CATALOGUE.map((a) => (OKTA[a.id] ? { ...a, name: OKTA[a.id][0], purpose: OKTA[a.id][1] } : a))
  : CATALOGUE

/** A check's name as a noun ("Minimum Android version"), for a sentence that states it: Okta's sentence names
   ("OS version must be at least") read wrong inside "… is 12, and it needs ≥ 13". */
export const healthNounName = (id: string): string | undefined => CATALOGUE.find((a) => a.id === id)?.name

export const healthChecksFor = (os: HealthOs): HealthAttr[] => HEALTH_V2_ATTRIBUTES.filter((a) => a.os === os)

export const healthAttr = (id: string): HealthAttr | undefined => HEALTH_V2_ATTRIBUTES.find((a) => a.id === id)

/** A new v2 device health starts with every check ticked, as the dev's form does. */
export const defaultHealthPicks = (os: HealthOs): string[] => healthChecksFor(os).map((a) => a.id)

/** The ticks that count: a nested check only while its parent is ticked. */
export function liveHealthPicks(os: HealthOs, picked: string[]): string[] {
  return healthChecksFor(os)
    .filter((a) => picked.includes(a.id) && (!a.parent || picked.includes(a.parent)))
    .map((a) => a.id)
}

export interface SavedRow {
  attribute_name: string
  attribute_value_type: HealthDbType
  allowed_values: string
}

/** The rows `device_assurance_posture_config` gets: one per ticked check, none for the rest. */
export function savedRows(os: HealthOs, enabled: string[], config: Record<string, AttrConfigValue>): SavedRow[] {
  return healthChecksFor(os)
    .filter((a) => enabled.includes(a.id))
    .map((a) => ({ attribute_name: a.dbName, attribute_value_type: a.dbType, allowed_values: storedValue(a, config[a.id]) }))
}

function storedValue(a: HealthAttr, v: AttrConfigValue | undefined): string {
  const c = a.config
  if (!c) return 'true'
  if (c.kind === 'version') return ((v as AttrRuleValue | undefined) ?? c.value).value
  if (c.kind === 'choice') {
    const label = typeof v === 'string' ? v : c.value
    return a.dbValues?.[label] ?? label
  }
  return String(v ?? '')
}

/* --- Which form the page shows: Stable or v2 ---------------------------------- */

export type HealthVersion = 'stable' | 'v2'

export const HEALTH_VERSIONS: { id: HealthVersion; label: string; meta: string }[] = [
  { id: 'stable', label: 'Stable', meta: 'Today’s device health: every platform in one profile.' },
  { id: 'v2', label: 'v2', meta: 'One operating system per device health, with the app and Google or Apple checks.' },
]

export const HEALTH_VERSION_KEY = 'idp.deviceHealthVersion'

export function readHealthVersion(): HealthVersion {
  try {
    return window.localStorage.getItem(HEALTH_VERSION_KEY) === 'v2' ? 'v2' : 'stable'
  } catch {
    return 'stable'
  }
}

export function writeHealthVersion(v: HealthVersion): void {
  try {
    window.localStorage.setItem(HEALTH_VERSION_KEY, v)
  } catch {
    /* Kept for this session only. */
  }
}
