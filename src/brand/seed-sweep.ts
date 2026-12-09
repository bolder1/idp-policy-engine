import {
  audienceOf,
  card,
  cond,
  EVERYONE,
  fallbackRule,
  rule,
  when,
  type Condition,
  type Policy,
  type Rule,
  type Scenario,
  type Zone,
  type ZoneRange,
} from './data'
import { liveHealthPicks, type HealthOs } from './device-health-v2'
import {
  DEVICE_ATTRIBUTES,
  TIER_WEIGHT,
  tierOf,
  withAlwaysOn,
  type AttrConfigValue,
  type FingerprintProfile,
  type Priority,
  type Remediation,
  type Roster,
} from './fingerprint'
import { PLACES } from './places'
import { leaves } from './predicate'
import { shows } from './rollout'
import type { SavedSignIn } from './saved-sign-ins'
import { TENANT_TZ } from './screens/sign-in-facts'
import { devicePreset } from './screens/testing/device-presets'
import { WEEKDAYS, type Weekday } from './schedule'
import type { ChallengeEvent } from './step-up-alerts'

/* -----------------------------------------------------------------------------
   The showcase tenant's full data sweep (rollout `seedSweep`, Design only).

   Owner, 9 Dec 2026: "give me 20 zones, 10 device profiles for each device
   profile type, some of them device health, some trusted devices… create some
   new policies around it… some of the policies are old, those hold the old type
   of policy behaviour, same for zones and profiles, so fix those… give it a full
   data sweep based on the current scenario".

     Zones          17 more beside the three the seed has: 20 in all. Offices,
                    VPN egress, data centres, partner networks, travel regions,
                    home-worker countries, restricted countries, anonymisers.
                    Five hold blacklisted entries.
     Device health  ten, each one operating system (device health v2), saved as
                    the New device profile wizard saves one (`draftOf`). The old
                    all-platform "Compliant devices" is split into four, one per OS.
     Trusted device ten: "Corporate devices" and nine more, as the wizard saves them.
     Policies       six new ones built on the above, on ServiceNow and Zoom and
                    without an application, active, inactive and draft.
     Old rules      a rule naming Compliant devices names its four OS profiles; a
                    device condition carries its kind (Device health or Trusted
                    device); the device risk ladder and an email on an Allow
                    (neither offered by today's builder) are dropped.

   Addresses are RFC 5737 / RFC 3849 documentation blocks and ASNs the RFC 5398 /
   RFC 6996 documentation ranges, so nothing here names a real network.

   `rule()`, `card()` and `cond()` number from shared counters, so nothing here is
   minted at load: showcase-seed.ts calls `sweepPolicies()` after every rule the
   other lines see, and only on Design.
   -------------------------------------------------------------------------- */

export const SEED_SWEEP: boolean = shows('seedSweep')

/* --- Zones ------------------------------------------------------------------ */

const city = (name: string) => {
  const p = PLACES.find((x) => x.kind === 'city' && x.name === name)
  if (!p) throw new Error(`No catalogue city ${name}`)
  return p
}

/* Exactly as the zone page's `rangeAt` writes a catalogue city. */
const around = (name: string, km: number): ZoneRange => {
  const p = city(name)
  return { km, lat: p.lat, lon: p.lon, label: p.name, placeId: p.id }
}

const NOWHERE = { countries: [], states: [], cities: [], ranges: [] }

const zone = (z: Omit<Zone, 'usedIn' | 'location' | 'ip' | 'asn'> & Partial<Pick<Zone, 'ip' | 'asn' | 'location'>>): Zone => ({
  ip: [],
  asn: [],
  location: NOWHERE,
  ...z,
  usedIn: 0,
})

export function sweepZones(): Zone[] {
  return [
    zone({
      id: 'z-pune-hq',
      name: 'Pune headquarters',
      kind: 'allowed',
      ip: ['203.0.113.0/25', '203.0.113.128/26'],
      location: { ...NOWHERE, ranges: [around('Pune', 15)] },
    }),
    zone({
      id: 'z-bengaluru-campus',
      name: 'Bengaluru campus',
      kind: 'allowed',
      ip: ['198.51.100.0/25', '198.51.100.128-198.51.100.191'],
      location: { ...NOWHERE, cities: ['Bengaluru'] },
    }),
    zone({
      id: 'z-vpn-egress',
      name: 'VPN egress',
      kind: 'allowed',
      ip: [
        '203.0.113.200/29',
        '203.0.113.208/29',
        '203.0.113.250',
        '203.0.113.251',
        '198.51.100.240/28',
        '198.51.100.254',
        '2001:db8:f00::/48',
        '2001:db8:f01::/48',
        '2001:db8:f02::1',
      ],
      /* The old Mumbai exit, retired: still listed, and refused. */
      deny: ['net:203.0.113.251'],
    }),
    zone({
      id: 'z-data-centres',
      name: 'Data centres',
      kind: 'allowed',
      ip: ['198.51.100.192/27', '2001:db8:dc::/48', '2001:db8:dc1::/48'],
      asn: ['AS64496', 'AS64497', 'AS64498'],
    }),
    zone({
      id: 'z-cloud-runners',
      name: 'Cloud build runners',
      kind: 'allowed',
      asn: ['AS64505', 'AS64506', 'AS65536', 'AS65537'],
    }),
    zone({
      id: 'z-partner-networks',
      name: 'Partner networks',
      kind: 'allowed',
      ip: ['192.0.2.96-192.0.2.111', '192.0.2.112/28', '192.0.2.100'],
      asn: ['AS64507', 'AS65540'],
      /* A partner host whose contract ended. */
      deny: ['net:192.0.2.100'],
    }),
    zone({
      id: 'z-london-office',
      name: 'London office',
      kind: 'allowed',
      ip: ['192.0.2.192/27'],
      location: { ...NOWHERE, ranges: [around('London', 20)] },
    }),
    zone({
      id: 'z-us-offices',
      name: 'US offices',
      kind: 'allowed',
      ip: ['192.0.2.128/27', '2001:db8:2::/48'],
      location: { ...NOWHERE, states: ['California', 'Texas'], cities: ['New York City'] },
    }),
    zone({
      id: 'z-home-workers',
      name: 'Home-worker countries',
      kind: 'allowed',
      location: { ...NOWHERE, countries: ['India', 'United Kingdom', 'Ireland', 'Netherlands', 'Canada'] },
    }),
    zone({
      id: 'z-travel-apac',
      name: 'Travel: Asia Pacific',
      kind: 'allowed',
      location: { ...NOWHERE, countries: ['Singapore', 'Japan', 'Australia', 'United Arab Emirates', 'Philippines'] },
      /* No travel approved there this quarter. */
      deny: ['country:Philippines'],
    }),
    zone({
      id: 'z-travel-americas-europe',
      name: 'Travel: Americas and Europe',
      kind: 'allowed',
      location: { ...NOWHERE, countries: ['United States', 'Germany', 'France', 'Canada'], cities: ['São Paulo'] },
    }),
    zone({
      id: 'z-restricted-countries',
      name: 'Restricted countries',
      kind: 'blocked',
      location: { ...NOWHERE, countries: ['Brazil', 'South Africa'] },
    }),
    zone({
      id: 'z-anonymisers',
      name: 'Tor and anonymous proxies',
      kind: 'blocked',
      ip: ['192.0.2.64/28', '192.0.2.80/28'],
      asn: ['AS64510', 'AS64511'],
    }),
    zone({
      id: 'z-india-office-cities',
      name: 'India office cities',
      kind: 'allowed',
      location: {
        ...NOWHERE,
        cities: ['Hyderabad', 'Chennai', 'Gurugram', 'Noida', 'Kolkata'],
        ranges: [around('Pune', 30), around('Mumbai', 40), around('Bengaluru', 35)],
      },
    }),
    zone({
      id: 'z-engineering-lab',
      name: 'Engineering lab',
      kind: 'allowed',
      ip: [
        '198.51.100.10',
        '198.51.100.11',
        '198.51.100.12',
        '198.51.100.13',
        '198.51.100.14',
        '198.51.100.15',
        '198.51.100.32/28',
        '198.51.100.48-198.51.100.63',
        '2001:db8:e1::/64',
        '2001:db8:e1:1::10',
      ],
    }),
    zone({
      id: 'z-finance-floor',
      name: 'Finance floor network',
      kind: 'allowed',
      ip: ['203.0.113.64/27', '203.0.113.94'],
      /* The floor's shared printer: on the block, never a sign-in. */
      deny: ['net:203.0.113.94'],
    }),
    zone({
      id: 'z-contractor-sites',
      name: 'Contractor vendor sites',
      kind: 'allowed',
      ip: ['192.0.2.32/28', '192.0.2.48-192.0.2.62', '192.0.2.40'],
      asn: ['AS64508', 'AS65541'],
      location: { ...NOWHERE, cities: ['Pune', 'Nagpur', 'Nashik', 'Hyderabad'] },
      /* A vendor laptop pool flagged by the security team. */
      deny: ['net:192.0.2.40'],
    }),
  ]
}

/* --- Device health (v2: one operating system each) --------------------------- */

const NO_FIX: Remediation | undefined = undefined
const fixIn = (days: string): Remediation => ({ show: true, grace: 'days', dueDate: '', days })
const fixBy = (dueDate: string): Remediation => ({ show: true, grace: 'date', dueDate, days: '' })
const showHow: Remediation = { show: true, grace: 'none', dueDate: '', days: '' }

const floor = (value: string): AttrConfigValue => ({ op: 'gte', value })

/* As the wizard's `draftOf` writes a v2 device health: the live ticks in the form's order, values only for the ticks
   that differ from the catalogue's default, remediation only when it is shown. */
function health(
  id: string,
  name: string,
  os: HealthOs,
  checks: string[],
  config: Record<string, AttrConfigValue>,
  remediation?: Remediation,
): FingerprintProfile {
  const enabled = liveHealthPicks(
    os,
    checks.map((c) => `${os}:${c}`),
  )
  return {
    id,
    name,
    mode: 'os',
    os,
    enabled,
    config: Object.fromEntries(Object.entries(config).map(([k, v]) => [`${os}:${k}`, v])),
    weights: {},
    reach: 'agentless',
    registration: 'self',
    maxDevices: 3,
    roster: null,
    autoRegister: false,
    restrictMobile: false,
    restrictionSet: false,
    ...(remediation ? { remediation } : {}),
    usedIn: 0,
  }
}

const ANDROID_ALL = [
  'block_root',
  'block_emulator',
  'block_debugger_attached',
  'require_screen_lock',
  'require_biometrics_enrolled',
  'min_os_version',
  'require_hardware_keystore',
  'android_integrity_level',
  'require_play_recognized_app',
]
const IOS_ALL = ['block_jailbreak', 'block_simulator', 'block_debugger_attached', 'require_screen_lock', 'require_biometrics_enrolled', 'min_os_version', 'require_app_attest']

/** The four that stand for the old all-platform Compliant devices, one per OS, at its old floors. */
export const COMPLIANT_SPLIT = ['fp-compliant-windows', 'fp-compliant-macos', 'fp-compliant-ios', 'fp-compliant-android']

export function sweepHealthProfiles(): FingerprintProfile[] {
  return [
    health('fp-compliant-windows', 'Compliant Windows devices', 'windows', ['min_os_version'], { min_os_version: floor('11') }),
    health('fp-compliant-macos', 'Compliant Macs', 'macos', ['min_os_version'], {}),
    health('fp-compliant-ios', 'Compliant iPhones', 'ios', ['block_jailbreak', 'block_simulator', 'require_screen_lock', 'min_os_version'], {
      min_os_version: floor('17'),
    }),
    health(
      'fp-compliant-android',
      'Compliant Android phones',
      'android',
      ['block_root', 'block_emulator', 'require_screen_lock', 'min_os_version', 'android_integrity_level'],
      { min_os_version: floor('13') },
    ),
    health(
      'fp-finance-android',
      'Finance Android, strict',
      'android',
      ANDROID_ALL,
      {
        min_os_version: floor('15'),
        require_hardware_keystore: 'StrongBox (dedicated secure chip)',
        android_integrity_level: 'STRONG (hardware-backed)',
      },
      NO_FIX,
    ),
    health('fp-byod-ios', 'Personal iPhones', 'ios', ['block_jailbreak', 'require_screen_lock', 'min_os_version'], { min_os_version: floor('15') }, fixIn('14')),
    health('fp-exec-ios', 'Executive iPhones', 'ios', IOS_ALL, { min_os_version: floor('18') }, fixBy('2026-12-31')),
    health('fp-kiosk-windows', 'Shared Windows kiosks', 'windows', ['min_os_version'], {}, fixIn('30')),
    health('fp-engineering-macos', 'Engineering Macs', 'macos', ['min_os_version'], { min_os_version: floor('15') }, fixIn('7')),
    health(
      'fp-byod-android',
      'Personal Android phones',
      'android',
      ['block_root', 'require_screen_lock', 'min_os_version', 'android_integrity_level'],
      { min_os_version: floor('12'), android_integrity_level: 'BASIC (any device)' },
      showHow,
    ),
  ]
}

/* --- Trusted devices ----------------------------------------------------------- */

const ORDER = DEVICE_ATTRIBUTES.map((a) => a.id)

/* A weight only where the admin moved a signal to another priority, as the wizard's `withWeight` stores it. */
const weightsOf = (moved: Record<string, Priority>): Record<string, number> =>
  Object.fromEntries(
    Object.entries(moved).filter(([id, tier]) => {
      const a = DEVICE_ATTRIBUTES.find((x) => x.id === id)
      return a !== undefined && tierOf(a.weight) !== tier
    }).map(([id, tier]) => [id, TIER_WEIGHT[tier]]),
  )

interface TrustedSpec {
  id: string
  name: string
  reach: 'agent' | 'agentless'
  signals: string[]
  moved?: Record<string, Priority>
  registration?: 'self' | 'pre-approved'
  maxDevices?: number
  roster?: Roster
  autoRegister?: boolean
  restrictMobile?: boolean
  /** An AUTH_METHODS id: the admin picked one MFA to register a device (and to step up a medium risk one). */
  mfa?: string
  alerts?: ChallengeEvent[]
}

function trusted(s: TrustedSpec): FingerprintProfile {
  const picked = ORDER.filter((id) => s.signals.includes(id))
  const enabled = withAlwaysOn('device', picked)
  const weights = weightsOf(s.moved ?? {})
  const preApproved = s.registration === 'pre-approved'
  return {
    id: s.id,
    name: s.name,
    mode: 'device',
    enabled,
    config: {},
    weights: Object.fromEntries(Object.entries(weights).filter(([id]) => enabled.includes(id))),
    reach: s.reach,
    registration: s.registration ?? 'self',
    maxDevices: preApproved ? null : (s.maxDevices ?? 3),
    roster: preApproved ? (s.roster ?? null) : null,
    autoRegister: s.autoRegister ?? false,
    restrictMobile: s.restrictMobile ?? false,
    ...(s.mfa ? { registrationMfa: 'pick' as const, registrationMfaMethod: s.mfa } : {}),
    ...(s.alerts ? { stepUpAlerts: s.alerts } : {}),
    restrictionSet: true,
    usedIn: 0,
  }
}

/* The agentless phase-one signals, as a new agentless profile starts. */
const BROWSER_SIGNALS = ['user-agent', 'locale', 'canvas', 'isp', 'geo', 'vpn', 'conn']

export function sweepTrustedProfiles(): FingerprintProfile[] {
  return [
    trusted({
      id: 'fp-exec-laptops',
      name: 'Executive laptops',
      reach: 'agent',
      signals: ['manufacturer', 'mac', 'tpm', 'motherboard', 'bios', 'disk', 'vm', 'secure-boot'],
      moved: { bios: 'Medium' },
      maxDevices: 1,
      mfa: 'fido2',
    }),
    trusted({
      id: 'fp-finance-workstations',
      name: 'Finance workstations',
      reach: 'agent',
      signals: ['mac', 'os-install', 'tpm', 'machine-sid', 'domain'],
      registration: 'pre-approved',
      roster: { fileName: 'finance-workstations.csv', rows: 64, uploadedAt: '2 Dec 2026' },
      restrictMobile: true,
      alerts: ['registered', 'failed'],
    }),
    trusted({
      id: 'fp-byod-phones',
      name: 'Personal phones',
      reach: 'agentless',
      signals: BROWSER_SIGNALS,
      moved: { canvas: 'High' },
      maxDevices: 2,
      autoRegister: true,
    }),
    trusted({
      id: 'fp-contractor-laptops',
      name: 'Contractor laptops',
      reach: 'agent',
      signals: ['manufacturer', 'mac', 'motherboard', 'disk', 'vm'],
      maxDevices: 1,
      restrictMobile: true,
      mfa: 'otp-email',
      alerts: ['registered', 'failed', 'deviceLimit'],
    }),
    trusted({
      id: 'fp-shared-kiosks',
      name: 'Shared kiosks',
      reach: 'agent',
      signals: ['mac', 'bios', 'disk', 'machine-sid'],
      registration: 'pre-approved',
      roster: { fileName: 'branch-kiosks.csv', rows: 18, uploadedAt: '28 Nov 2026' },
      restrictMobile: true,
    }),
    trusted({
      id: 'fp-engineering-workstations',
      name: 'Engineering workstations',
      reach: 'agent',
      signals: ['manufacturer', 'mac', 'os-install', 'cpu', 'ram', 'secure-boot'],
      moved: { cpu: 'Low', ram: 'Low' },
      maxDevices: 3,
      autoRegister: true,
    }),
    trusted({
      id: 'fp-sales-mobile',
      name: 'Sales mobile devices',
      reach: 'agentless',
      signals: BROWSER_SIGNALS,
      moved: { geo: 'High', vpn: 'High' },
      maxDevices: 2,
      mfa: 'mo-push',
    }),
    trusted({
      id: 'fp-admin-workstations',
      name: 'IT admin workstations',
      reach: 'agent',
      signals: ['manufacturer', 'mac', 'os-install', 'tpm', 'motherboard', 'bios', 'disk', 'machine-sid', 'vm', 'secure-boot', 'domain'],
      maxDevices: 1,
      restrictMobile: true,
      mfa: 'fido2',
      alerts: ['registered', 'unregistered', 'failed', 'deviceLimit'],
    }),
    trusted({
      id: 'fp-remote-laptops',
      name: 'Remote-work laptops',
      reach: 'agentless',
      signals: BROWSER_SIGNALS,
      moved: { isp: 'Medium', vpn: 'High' },
      maxDevices: 3,
      autoRegister: true,
      restrictMobile: true,
    }),
  ]
}

/* --- Old rules, in today's builder ---------------------------------------------- */

const HEALTH_IDS = new Set([...COMPLIANT_SPLIT, 'fp-finance-android', 'fp-byod-ios', 'fp-exec-ios', 'fp-kiosk-windows', 'fp-engineering-macos', 'fp-byod-android'])

/* A device condition names its kind, as the If menu's Device health and Trusted device rows write it; Compliant
   devices becomes its four OS profiles. Ids are kept, so nothing that points at the condition moves. */
function sweepCondition(c: Condition): Condition {
  if (c.typeId !== 'fingerprint') return c
  const values = c.values.flatMap((v) => (v === 'fp-compliant' ? COMPLIANT_SPLIT : [v]))
  const key = values.some((v) => HEALTH_IDS.has(v)) ? 'health' : 'trusted'
  return { ...c, values, key }
}

/** A rule as today's builder holds it. No risk ladder (a Trusted device profile's step-up does that now), and an email
    only on a Deny (Email alerts are Deny only in phase one). */
export function sweepRule(r: Rule): Rule {
  const { riskLadder: _ladder, email, ...rest } = r
  const when = { ...r.when, cards: r.when.cards.map((k) => ({ ...k, conditions: k.conditions.map(sweepCondition) })) }
  return { ...rest, when, ...(email && r.decision === 'deny' ? { email } : {}) }
}

export function sweepPolicy(p: Policy): Policy {
  return {
    ...p,
    rules: p.rules.map(sweepRule),
    ...(p.pendingDraft ? { pendingDraft: { ...p.pendingDraft, rules: p.pendingDraft.rules.map(sweepRule) } } : {}),
  }
}

const TEMPLATE_WORDS: Record<string, { description?: string; ifText: string }> = {
  'st-compliant': {
    description: 'Deny devices that fail the device health checks for Windows, macOS, iOS or Android.',
    ifText: 'Device health is not Compliant Windows devices, Macs, iPhones or Android phones',
  },
  'st-corporate': { ifText: 'Trusted device is not Corporate devices' },
  'st-risk': { ifText: 'Trusted device is Corporate devices' },
}

/** A template whose rules build as today's builder holds them. */
export function sweepScenario(s: Scenario): Scenario {
  const words = TEMPLATE_WORDS[s.id]
  return {
    ...s,
    ...(words?.description ? { description: words.description } : {}),
    rules: s.rules.map((r) => ({ ...r, ...(words ? { ifText: words.ifText } : {}), build: () => sweepRule(r.build()) })),
  }
}

/* --- New policies ------------------------------------------------------------------ */

const zones = (...ids: string[]) => cond('zone', 'in zone', ids)
const healthy = (...ids: string[]) => cond('fingerprint', 'matches', ids, undefined, { key: 'health' })
const trustedOn = (id: string) => cond('fingerprint', 'matches', [id], undefined, { key: 'trusted' })
const hours = (days: readonly Weekday[], from?: string, to?: string) => cond('schedule', 'within', days.map((d) => (from && to ? `${d} ${from}-${to}` : d)))
const outsideHours = (days: readonly Weekday[], from: string, to: string) => cond('schedule', 'outside', days.map((d) => `${d} ${from}-${to}`))
const WORK_WEEK = WEEKDAYS.slice(0, 5)
const SIX_DAYS = WEEKDAYS.slice(0, 6)
const WEEKEND = WEEKDAYS.slice(5)
const COMPLIANT_LAPTOPS = ['fp-compliant-windows', 'fp-compliant-macos']

const denyAll = (denyMessage: string): Rule => ({ ...fallbackRule('deny'), denyMessage })
const twoFa = (...methods: string[]) => ({ decision: '2fa' as const, firstFactor: 'Password' as const, secondFactor: 'specific' as const, secondFactorMethods: methods })
const oneFa = { decision: '1fa' as const, firstFactor: 'Password' as const }
const deny = (denyMessage: string, alertAdmins = false) => ({
  decision: 'deny' as const,
  denyMessage,
  ...(alertAdmins ? { email: { user: false, admins: true } } : {}),
})
const by = { modifiedBy: 'Jaspreet Toor' }

/** The new policies, minted on call. Call once, after every other seeded rule. */
export function sweepPolicies(): Policy[] {
  return [
    /* ServiceNow: blocked networks first, then admins by where and on what they sign in, contractors from their vendor
       sites in working hours, and employees on a healthy device where we operate. */
    {
      id: 'sw-servicenow',
      name: 'ServiceNow for IT and the service desk',
      type: 'App Access',
      appIds: ['servicenow'],
      audience: audienceOf(['it-admins', 'employees', 'contractors']),
      status: 'active',
      lastModified: '1 hour ago',
      ...by,
      rules: [
        rule({
          name: 'Anonymous networks and restricted countries',
          when: when(card(zones('z-anonymisers', 'z-restricted-countries'))),
          ...deny('Sign-ins from anonymous networks or restricted countries are blocked.', true),
          matchEstimate: 6,
        }),
        rule({
          name: 'IT admins in an office on an admin workstation',
          who: { groupIds: ['it-admins'], userIds: [] },
          when: when(card(zones('corp-offices', 'z-pune-hq', 'z-bengaluru-campus'), trustedOn('fp-admin-workstations'))),
          ...twoFa('FIDO2 / Passkey'),
          matchEstimate: 7,
        }),
        rule({
          name: 'IT admins on the VPN in extended hours',
          who: { groupIds: ['it-admins'], userIds: [] },
          when: when(card(zones('z-vpn-egress'), trustedOn('fp-admin-workstations'), hours(WORK_WEEK, '07:00', '21:00'))),
          ...twoFa('FIDO2 / Passkey', 'Microsoft Authenticator'),
          matchEstimate: 3,
        }),
        rule({
          name: 'IT admins anywhere else',
          who: { groupIds: ['it-admins'], userIds: [] },
          ...deny('Admin access needs an admin workstation in an office or on the VPN.', true),
          matchEstimate: 1,
        }),
        rule({
          name: 'Contractors from vendor sites in working hours',
          who: { groupIds: ['contractors'], userIds: [] },
          when: when(card(zones('z-contractor-sites', 'z-partner-networks'), trustedOn('fp-contractor-laptops'), hours(WORK_WEEK, '09:00', '19:00'))),
          ...twoFa('OTP over Email'),
          matchEstimate: 44,
        }),
        rule({
          name: 'Employees on a healthy device where we operate',
          who: { groupIds: ['employees'], userIds: [] },
          when: when(card(zones('operating-countries'), healthy(...COMPLIANT_SPLIT))),
          ...oneFa,
          matchEstimate: 610,
        }),
      ],
      fallback: denyAll('ServiceNow needs a healthy device from the countries we work in. Contact IT.'),
    },

    /* Zoom: everyone, at home and travelling. Refusals first, then healthy personal phones and compliant laptops where
       people work from home on a password, and travel regions with a push. */
    {
      id: 'sw-zoom',
      name: 'Zoom at home and while travelling',
      type: 'App Access',
      appIds: ['zoom'],
      audience: EVERYONE,
      status: 'active',
      lastModified: '3 hours ago',
      ...by,
      rules: [
        rule({
          name: 'Anonymous networks',
          when: when(card(zones('z-anonymisers'))),
          ...deny('Zoom does not open over Tor or anonymous proxies.'),
          matchEstimate: 4,
        }),
        rule({
          name: 'Restricted countries',
          when: when(card(zones('z-restricted-countries'))),
          ...deny('Zoom is not available in this country.', true),
          matchEstimate: 2,
        }),
        rule({
          name: 'Healthy personal phone, home-worker countries',
          when: when(card(zones('z-home-workers'), healthy('fp-byod-ios', 'fp-byod-android'))),
          ...oneFa,
          matchEstimate: 420,
        }),
        rule({
          name: 'Compliant laptop, home-worker countries',
          when: when(card(zones('z-home-workers'), healthy(...COMPLIANT_LAPTOPS))),
          ...oneFa,
          matchEstimate: 610,
        }),
        rule({
          name: 'Travelling',
          when: when(card(zones('z-travel-apac', 'z-travel-americas-europe'))),
          ...twoFa('miniOrange Push'),
          matchEstimate: 75,
        }),
      ],
      fallback: denyAll('Zoom opens on a healthy device from the countries we work in, or while travelling.'),
    },

    /* Finance: a draft for the payments team. The roster workstation on the finance floor, a strict Android phone on
       weekdays, executives on an executive iPhone or laptop, and no external addresses. */
    {
      id: 'sw-finance-payments',
      name: 'Finance payments and month-end close',
      type: 'App Access',
      appIds: [],
      audience: audienceOf(['finance', 'executives']),
      status: 'draft',
      lastModified: 'Today',
      ...by,
      rules: [
        rule({
          name: 'External email addresses',
          when: when(card(cond('user-attr', 'contains', ['@ext.com'], undefined, { key: 'email' }))),
          ...deny('Payments are open to employees only.'),
          matchEstimate: 2,
        }),
        rule({
          name: 'Finance floor on a listed workstation',
          who: { groupIds: ['finance'], userIds: [] },
          when: when(card(zones('z-finance-floor'), trustedOn('fp-finance-workstations'))),
          ...oneFa,
          matchEstimate: 52,
        }),
        rule({
          name: 'Finance on a strict Android phone, weekdays',
          who: { groupIds: ['finance'], userIds: [] },
          when: when(card(zones('india'), healthy('fp-finance-android'), hours(WORK_WEEK, '08:00', '20:00'))),
          ...twoFa('Google Authenticator'),
          matchEstimate: 21,
        }),
        rule({
          name: 'Executives on an executive iPhone or laptop',
          who: { groupIds: ['executives'], userIds: [] },
          when: when(card(healthy('fp-exec-ios')), card(trustedOn('fp-exec-laptops'))),
          ...twoFa('miniOrange Push'),
          matchEstimate: 11,
        }),
        rule({
          name: 'Clearance below level 3',
          when: when(card(cond('custom-attr', 'below', ['3'], undefined, { key: 'clearance' }))),
          ...deny('Payments need clearance level 3 or higher.'),
          matchEstimate: 9,
        }),
      ],
      fallback: denyAll('Payments open from the finance floor or an approved device. Contact the finance systems team.'),
    },

    /* Engineering: switched off while the build network moves. Service accounts from the build runners, the lab on an
       engineering Mac that is also a registered workstation, engineers remote on a compliant laptop, and DevOps at the
       weekend with a security key. */
    {
      id: 'sw-engineering-build',
      name: 'Engineering on the build network',
      type: 'App Access',
      appIds: [],
      audience: audienceOf(['engineering', 'devops']),
      status: 'inactive',
      lastModified: '2 days ago',
      ...by,
      rules: [
        rule({
          name: 'Service accounts from build runners',
          who: { groupIds: ['devops'], userIds: [] },
          when: when(card(zones('z-cloud-runners', 'z-data-centres'), cond('user-attr', 'contains', ['svc-'], undefined, { key: 'username' }))),
          ...oneFa,
          matchEstimate: 14,
        }),
        rule({
          name: 'Engineering lab on an engineering Mac',
          who: { groupIds: ['engineering'], userIds: [] },
          when: when(card(zones('z-engineering-lab', 'z-bengaluru-campus'), healthy('fp-engineering-macos'), trustedOn('fp-engineering-workstations'))),
          ...oneFa,
          matchEstimate: 120,
        }),
        rule({
          name: 'Engineers remote on a compliant laptop',
          who: { groupIds: ['engineering', 'devops'], userIds: [], exceptGroupIds: ['contractors'] },
          when: when(card(zones('z-home-workers', 'z-vpn-egress'), healthy(...COMPLIANT_LAPTOPS), trustedOn('fp-remote-laptops'))),
          ...twoFa('miniOrange Push'),
          matchEstimate: 140,
        }),
        rule({
          name: 'DevOps at the weekend',
          who: { groupIds: ['devops'], userIds: [] },
          when: when(card(hours(WEEKEND))),
          ...twoFa('FIDO2 / Passkey'),
          matchEstimate: 6,
        }),
      ],
      fallback: denyAll('Build tools open from the lab, the build network or a compliant laptop at home.'),
    },

    /* Sales in the field: a draft. A sales phone in an office city, the same phone while travelling, and a healthy
       personal phone that is also registered, in working hours. */
    {
      id: 'sw-sales-field',
      name: 'Sales in the field',
      type: 'App Access',
      appIds: [],
      audience: audienceOf(['sales']),
      status: 'draft',
      lastModified: 'Yesterday',
      ...by,
      rules: [
        rule({
          name: 'Office cities on a sales phone',
          who: { groupIds: ['sales'], userIds: [] },
          when: when(card(zones('z-india-office-cities', 'z-us-offices', 'z-london-office'), trustedOn('fp-sales-mobile'))),
          ...oneFa,
          matchEstimate: 80,
        }),
        rule({
          name: 'Travelling on a sales phone',
          who: { groupIds: ['sales'], userIds: [] },
          when: when(card(zones('z-travel-apac', 'z-travel-americas-europe'), trustedOn('fp-sales-mobile'))),
          ...twoFa('OTP over Email'),
          matchEstimate: 22,
        }),
        rule({
          name: 'Personal phone in working hours',
          who: { groupIds: ['sales'], userIds: [] },
          when: when(card(healthy('fp-byod-ios', 'fp-byod-android'), trustedOn('fp-byod-phones'), hours(SIX_DAYS, '08:00', '20:00'))),
          ...twoFa('miniOrange Push'),
          matchEstimate: 35,
        }),
      ],
      fallback: denyAll('Sales apps open on a sales phone, or a registered personal phone in working hours.'),
    },

    /* Shared kiosks: switched off until the branch roll-out. A listed kiosk outside opening hours is refused first, then
       a listed kiosk on Windows 10 or newer in an office city signs in on a password. */
    {
      id: 'sw-shared-kiosks',
      name: 'Shared kiosks and front desks',
      type: 'App Access',
      appIds: [],
      audience: audienceOf(['employees', 'hr']),
      status: 'inactive',
      lastModified: '6 days ago',
      ...by,
      rules: [
        rule({
          name: 'Kiosk outside opening hours',
          when: when(card(trustedOn('fp-shared-kiosks'), outsideHours(SIX_DAYS, '08:00', '21:00'))),
          ...deny('Kiosks are open from 08:00 to 21:00, Monday to Saturday.'),
          matchEstimate: 5,
        }),
        rule({
          name: 'Listed kiosk in an office city',
          when: when(card(zones('z-india-office-cities', 'z-us-offices', 'z-london-office'), trustedOn('fp-shared-kiosks'), healthy('fp-kiosk-windows'))),
          ...oneFa,
          matchEstimate: 160,
        }),
      ],
      fallback: denyAll('Use a front desk kiosk in an office, or your own device.'),
    },
  ]
}

/* --- Used in -------------------------------------------------------------------- */

/* How many policies name it, live or in a saved draft, as the Used by panel counts (screens/usage.ts). */
export function usedInOf(typeId: 'zone' | 'fingerprint', id: string, policies: readonly Policy[]): number {
  const names = (r: Rule) => leaves(r.when).some((c) => c.typeId === typeId && c.values.includes(id))
  return policies.filter((p) => p.rules.some(names) || !!p.pendingDraft?.rules.some(names)).length
}

/* --- Saved sign-ins for the two live policies ------------------------------------- */

/* Each expects what the engine decides, so each passes on load: Monday 09:30 and Saturday 11:00 in Pune, stated. */
const MONDAY = { date: '2026-09-28', time: '09:30', timeZone: TENANT_TZ, source: 'stated' } as const
const SATURDAY = { date: '2026-10-03', time: '11:00', timeZone: TENANT_TZ, source: 'stated' } as const
const at = (address: string) => ({ address, source: 'stated' as const })
const SAVED = { savedBy: 'Jaspreet Toor', savedAt: '2026-12-09T11:00:00+05:30' }

export function sweepSavedSignIns(): SavedSignIn[] {
  const laptop = devicePreset('win11-registered').facts
  return [
    { id: 'ssi-sw-ravi-office', name: 'Ravi Menon on ServiceNow in the office', facts: { personId: 'u-it-1', appId: 'servicenow', network: at('203.0.113.24'), when: MONDAY, device: laptop }, expected: '2fa', level: 'must-pass', ...SAVED },
    { id: 'ssi-sw-ravi-home', name: 'Ravi Menon on ServiceNow from home', facts: { personId: 'u-it-1', appId: 'servicenow', network: at('192.0.2.10'), when: MONDAY, device: laptop }, expected: 'deny', level: 'must-pass', ...SAVED },
    { id: 'ssi-sw-devon-vendor', name: 'Devon Rao from a vendor site', facts: { personId: 'devon', appId: 'servicenow', network: at('192.0.2.35'), when: MONDAY, device: laptop }, expected: '2fa', level: 'protected', ...SAVED },
    { id: 'ssi-sw-devon-saturday', name: 'Devon Rao from a vendor site on Saturday', facts: { personId: 'devon', appId: 'servicenow', network: at('192.0.2.35'), when: SATURDAY, device: laptop }, expected: 'deny', level: 'note', ...SAVED },
    { id: 'ssi-sw-sanjay-iphone', name: 'Sanjay Bhatt on ServiceNow from an iPhone', facts: { personId: 'u-emp-1', appId: 'servicenow', network: at('192.0.2.10'), when: MONDAY, device: devicePreset('iphone').facts }, expected: '1fa', level: 'note', ...SAVED },
    { id: 'ssi-sw-aisha-austin', name: 'Aisha Khan on Zoom in Austin', facts: { personId: 'u-sales-1', appId: 'zoom', network: at('192.0.2.140'), when: MONDAY, device: devicePreset('win10').facts }, expected: '2fa', level: 'note', ...SAVED },
    { id: 'ssi-sw-sanjay-win10', name: 'Sanjay Bhatt on Zoom from a Windows 10 laptop', facts: { personId: 'u-emp-1', appId: 'zoom', network: at('192.0.2.10'), when: MONDAY, device: devicePreset('win10').facts }, expected: 'deny', level: 'must-pass', ...SAVED },
  ]
}
