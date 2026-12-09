import { shows } from '../../rollout'
import { CHIP_DEVICES, type DevicePlatform, type SignInDevice } from '../sign-in-facts'

/* -----------------------------------------------------------------------------
   The devices a tester picks from, before editing any detail.

   Seven, each a device somebody in the showcase really signs in on, and each
   chosen so it fails at most one check the showcase's profiles make: the
   Android 12 phone is under the Compliant devices floor of 13 and nothing
   else, the unregistered laptop is the registered one without its
   registration. A preset that failed three things at once would teach nothing
   about which one mattered.

   Every preset is STATED. The chip table's devices carry `assumed`, because a
   chip means a device without anybody saying which; a tester who picks a
   preset has said which. The four that are chip devices spread the chip's
   facts and override only the source, so the two tables cannot drift.
   -------------------------------------------------------------------------- */

export type DevicePresetId =
  | 'android-12'
  | 'android-14'
  | 'iphone'
  | 'win11-registered'
  | 'win11-unregistered'
  | 'win11-no-agent'
  | 'win10'
  | 'android-15'
  | 'iphone-18'
  | 'mac-registered'
  | 'mac-personal'

export interface DevicePreset {
  id: DevicePresetId
  label: string
  /** For the platform mark beside the label. */
  platform: DevicePlatform
  facts: SignInDevice
}

const stated = (chip: string): SignInDevice => ({ ...CHIP_DEVICES[chip], source: 'stated' })

/* A handset with the miniOrange Authenticator, a PIN, and nothing wrong with
   it — registered to nobody yet, as a phone first seen at sign-in is. */
const android = (osVersion: string): SignInDevice => ({
  source: 'stated',
  platform: 'android',
  osVersion,
  formFactor: 'Mobile',
  browser: { family: 'chrome', version: '128' },
  integrity: { rooted: false, tampered: false, emulated: false },
  screenLock: 'pin',
  authenticatorVersion: '6.5.0',
  agentInstalled: false,
  agentVersion: null,
  registeredToPerson: false,
  registeredCount: 0,
})

/* Four more for the data sweep's profiles (rollout `seedSweep`, Design only; owner, 9 Dec 2026): a phone above the
   strict Finance Android floor of 15, an iPhone above the Executive iPhones floor of 18, and two Macs, one registered
   with the Device Agent (Engineering Macs, macOS 15) and one personal (no agent, macOS 14). Without them Test sign-in
   had no sample device that meets those profiles. */
const SWEEP_PRESETS: boolean = shows('seedSweep')

const mac = (osVersion: string, managed: boolean): SignInDevice => ({
  source: 'stated',
  platform: 'macos',
  osVersion,
  formFactor: 'Laptop',
  browser: { family: 'safari', version: '18.2' },
  integrity: null,
  screenLock: null,
  authenticatorVersion: null,
  agentInstalled: managed,
  agentVersion: managed ? '4.3' : null,
  registeredToPerson: managed,
  registeredCount: managed ? 1 : 0,
})

const SWEPT: readonly DevicePreset[] = [
  { id: 'android-15', label: 'Android 15 phone', platform: 'android', facts: android('15') },
  { id: 'iphone-18', label: 'iPhone · iOS 18.2', platform: 'ios', facts: { ...stated('Known < 90 days'), osVersion: '18.2', browser: { family: 'safari', version: '18.2' } } },
  { id: 'mac-registered', label: 'MacBook · macOS 15 · registered', platform: 'macos', facts: mac('15.2', true) },
  { id: 'mac-personal', label: 'MacBook · macOS 14 · personal', platform: 'macos', facts: mac('14.6', false) },
]

/** In picker order: the phones, then the laptops, newest first. */
const BASE_PRESETS: readonly DevicePreset[] = [
  { id: 'android-12', label: 'Android 12 phone', platform: 'android', facts: android('12') },
  { id: 'android-14', label: 'Android 14 phone', platform: 'android', facts: android('14') },
  { id: 'iphone', label: 'iPhone · iOS 17.5', platform: 'ios', facts: stated('Known < 90 days') },
  { id: 'win11-registered', label: 'Windows 11 laptop · registered', platform: 'windows', facts: stated('Managed (MDM)') },
  { id: 'win11-unregistered', label: 'Windows 11 laptop · not registered', platform: 'windows', facts: stated('Changed fingerprint') },
  {
    id: 'win11-no-agent',
    label: 'Windows 11 laptop · no Device Agent',
    platform: 'windows',
    /* A personal laptop: the handset-only signals stated absent, as on every
       Windows row, and no agent to read the hardware. */
    facts: {
      source: 'stated',
      platform: 'windows',
      osVersion: '10.0.22631',
      formFactor: 'Laptop',
      browser: { family: 'edge', version: '128' },
      integrity: null,
      screenLock: null,
      authenticatorVersion: null,
      agentInstalled: false,
      agentVersion: null,
      registeredToPerson: false,
      registeredCount: 0,
    },
  },
  { id: 'win10', label: 'Windows 10 laptop', platform: 'windows', facts: stated('Known > 90 days') },
]

/* On Design the sweep's phones join the phones and its Macs follow the Windows laptops. */
export const DEVICE_PRESETS: readonly DevicePreset[] = SWEEP_PRESETS
  ? [...BASE_PRESETS.slice(0, 3), SWEPT[0], SWEPT[1], ...BASE_PRESETS.slice(3), SWEPT[2], SWEPT[3]]
  : BASE_PRESETS

/** The preset with this id. Every `DevicePresetId` has one. */
export function devicePreset(id: DevicePresetId): DevicePreset {
  return DEVICE_PRESETS.find((p) => p.id === id)!
}

/* The preset a device IS, whatever its source says, or null for a device no
   preset describes. Compared fact by fact, so a preset with one detail edited
   is a custom device — which is what the picker then says. */
export function presetOf(device: SignInDevice): DevicePresetId | null {
  const key = factKey(device)
  return DEVICE_PRESETS.find((p) => factKey(p.facts) === key)?.id ?? null
}

/* Every fact but the source, in a fixed order, as one string. Not stated
   (`undefined`) and stated absent (`null`) stay different — the distinction
   sign-in-facts.ts insists on — and the two nested facts are spelt out, so the
   order their keys were written in cannot make one device two. */
const factKey = (d: SignInDevice): string =>
  JSON.stringify([
    d.platform,
    d.osVersion,
    d.formFactor,
    d.browser && `${d.browser.family} ${d.browser.version}`,
    d.integrity && [d.integrity.rooted, d.integrity.tampered, d.integrity.emulated],
    d.screenLock,
    d.authenticatorVersion,
    d.agentInstalled,
    d.agentVersion,
    d.registeredToPerson,
    d.registeredCount,
  ].map((v) => (v === undefined ? 'not stated' : v)))
