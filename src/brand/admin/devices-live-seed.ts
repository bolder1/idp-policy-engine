import type { Platform } from '../risk-signals'
import { collection, record } from './collection'
import { shows } from '../rollout'

/* -----------------------------------------------------------------------------
   Seed for Devices as the live console reads on 14 Dec 2026 (rollout `devicesLive`, Design only): Trusted Devices,
   its Device profile page and audits, and MFA Agents. Field names and words are the console's; every value is invented
   for the showcase tenant (its people, its apps), never the live tenant's.
   -------------------------------------------------------------------------- */

/* --- Trusted devices ------------------------------------------------------------------------------------------------ */

export type RegType = 'Self' | 'Admin' | 'CSV upload'

/** The three tabs of All devices (owner and team, 14 Dec 2026): agent-based devices, agentless browsers, mobile. */
export type DeviceType = 'agent' | 'browser' | 'mobile'

export interface LiveDevice {
  id: string
  /** The device's name, "Kavya's Device" on its profile page. */
  name: string
  email: string
  mac: string
  deviceId: string
  os: string
  /** Empty while pending: no agent has reported yet. */
  agent: string
  reg: RegType
  enrolled: boolean
  updated: string
  /** Days before today, for sorting. */
  age: number
  /** Which hardware the profile page shows; a browser has none to show. */
  kind: 'laptop' | 'desktop' | 'mac' | 'browser' | 'phone'
  type: DeviceType
  platform: Platform
  /** Browsers: the browser and its version. */
  browser?: string
  /** Mobile: the handset model and the authenticator app's version. */
  model?: string
  app?: string
  /** Generated rows: minutes since last seen (null: never). Hand rows read `SEEN`. */
  seenMin?: number | null
  /** Every way the device is registered, `type` first (rollout `deviceMethods`, 16 Dec 2026): a laptop with the agent
   *  that also signs in from a browser is in Agent based and Agentless. Absent: `type` alone. */
  methods?: DeviceType[]
  /** A device that also signs in agentless from a browser on it: that browser (rollout `deviceMethods`). */
  agentless?: string
  /** The other users who share the device, after `email` (rollout `deviceMethods`). */
  sharedWith?: string[]
  /** An authenticator device's own state, set from its page (rollout `authDevicePage`). Absent: active. */
  state?: DeviceState
  /** Why it was deactivated. */
  stateReason?: string
  /** A user's link to the device, where it is not Active (rollout `authDevicePage`). */
  userStatus?: Record<string, LinkStatus>
}

/** An authenticator device's state (their Device details mockup, 16 Dec 2026). */
export type DeviceState = 'active' | 'suspended' | 'deactivated'
export type LinkStatus = 'Active' | 'Suspended' | 'Deactivated'
export const DEACTIVATE_REASONS = ['Lost device', 'Stolen device', 'Replaced by a new device', 'User left the organisation'] as const

/** The ways a device is registered, its own `type` first. */
export const methodsOf = (d: LiveDevice): DeviceType[] => d.methods ?? [d.type]
/** Everyone who uses the device, its own user first. */
export const usersOf = (d: LiveDevice): string[] => [d.email, ...(d.sharedWith ?? [])]

/** The three registration methods by their tab names (owner and team, 16 Dec 2026). */
export const METHOD_LABEL: Record<DeviceType, string> = { agent: 'Agent based', mobile: 'Authenticator based', browser: 'Agentless' }

const HAND_DEVICES: LiveDevice[] = [
  { id: 'ld-1', name: 'Kavya’s Device', email: 'kavya.m@mo.com', mac: '3C22FB419A07', deviceId: '7d41c2a98e0b54f3a6c19e2d8b07f5a1c3e9d264', os: 'Microsoft Windows 11 Pro', agent: '2.2.0', reg: 'Self', enrolled: true, updated: 'Dec 13, 2026, 18:42:10', age: 1, kind: 'laptop', type: 'agent', platform: 'windows' },
  { id: 'ld-2', name: 'Maya’s Device', email: 'maya.i@mo.com', mac: 'A483E70C521D', deviceId: 'c0e85b27f1a94d6e2b3f78c05d1e9a4b6f2c8d31', os: 'macOS 15.2 Sequoia', agent: '2.2.0', reg: 'Self', enrolled: true, updated: 'Dec 12, 2026, 09:15:44', age: 2, kind: 'mac', type: 'agent', platform: 'macos' },
  { id: 'ld-3', name: 'Tanmay’s Device', email: 'tanmay.j@mo.com', mac: '001B638445E6', deviceId: '4fa9e07c3d1b628e5a0c94f7b2d36e18a5c7f0b9', os: 'Microsoft Windows 11 Enterprise', agent: '2.1.0', reg: 'Admin', enrolled: true, updated: 'Dec 10, 2026, 16:02:37', age: 4, kind: 'desktop', type: 'agent', platform: 'windows' },
  { id: 'ld-4', name: 'Kavya’s Device', email: 'kavya.m@mo.com', mac: '5CF938A2104B', deviceId: '9b2e6d0f4a8c17e3b5d92a0c6f41e8d7b3a5c02e', os: 'Microsoft Windows 10 Pro', agent: '2.2.0', reg: 'Self', enrolled: true, updated: 'Dec 08, 2026, 11:20:05', age: 6, kind: 'laptop', type: 'agent', platform: 'windows' },
  { id: 'ld-5', name: 'Rohan’s Device', email: 'rohan.d@mo.com', mac: 'B827EB6F03C9', deviceId: 'e14c8a73b0d29f6e5c1a47b8d03f92e6a5b7c1d4', os: 'Microsoft Windows 11 Pro', agent: '2.2.0', reg: 'Self', enrolled: true, updated: 'Dec 07, 2026, 15:13:28', age: 7, kind: 'laptop', type: 'agent', platform: 'windows' },
  { id: 'ld-6', name: 'Aisha’s Device', email: 'aisha.k@mo.com', mac: 'F018983A6BC2', deviceId: '2a7f0c95e3d14b8a6c2e90f7d5b13a8e4c6f9d02', os: 'Microsoft Windows 11 Pro', agent: '', reg: 'CSV upload', enrolled: false, updated: 'Dec 05, 2026, 10:00:00', age: 9, kind: 'laptop', type: 'agent', platform: 'windows' },
  { id: 'ld-7', name: 'Leo’s Device', email: 'leo.f@ext.com', mac: '8C859011D47F', deviceId: 'd6b03e91a7c25f84e0b6d2a9c17f3e5b8a04d6c1', os: 'Microsoft Windows 11 Pro', agent: '', reg: 'CSV upload', enrolled: false, updated: 'Dec 05, 2026, 10:00:00', age: 9, kind: 'laptop', type: 'agent', platform: 'windows' },
  { id: 'ld-8', name: 'Maya’s Device', email: 'maya.i@mo.com', mac: '6C4008B29E1F', deviceId: '58e2a0d7c4b91f63e8a5d0c27b4f9e1a3d6c8b05', os: 'Microsoft Windows 11 Pro', agent: '2.0.4', reg: 'Self', enrolled: true, updated: 'Nov 28, 2026, 08:47:51', age: 16, kind: 'desktop', type: 'agent', platform: 'windows' },
  /* Browsers: trusted on a sign-in with no agent, from what the browser sends. */
  { id: 'ld-9', name: 'Chrome on Windows', email: 'kavya.m@mo.com', mac: '', deviceId: 'b7e2c04f9a1d36e8c5b0a72f4d9e1c63a8b5f0d7', os: 'Microsoft Windows 11', agent: '', reg: 'Self', enrolled: true, updated: 'Dec 13, 2026, 09:02:44', age: 1, kind: 'browser', type: 'browser', platform: 'windows', browser: 'Chrome 131' },
  { id: 'ld-10', name: 'Safari on macOS', email: 'maya.i@mo.com', mac: '', deviceId: '0c9f5e2a7b4d18c3e6a0f95b2d7c4e1a6b3f8d20', os: 'macOS 15.2', agent: '', reg: 'Self', enrolled: true, updated: 'Dec 12, 2026, 19:41:07', age: 2, kind: 'browser', type: 'browser', platform: 'macos', browser: 'Safari 18.2' },
  { id: 'ld-11', name: 'Edge on Windows', email: 'rohan.d@mo.com', mac: '', deviceId: '93a1d6f0c8e2b57a4d0f69c3e1b8a25d7f4c0e96', os: 'Microsoft Windows 10', agent: '', reg: 'Self', enrolled: true, updated: 'Dec 11, 2026, 14:17:30', age: 3, kind: 'browser', type: 'browser', platform: 'windows', browser: 'Edge 131' },
  { id: 'ld-12', name: 'Firefox on Windows', email: 'leo.f@ext.com', mac: '', deviceId: '5d8b0e3f7a2c94e1b6d0a83f5c2e7b9d1a4f6c08', os: 'Microsoft Windows 11', agent: '', reg: 'Self', enrolled: false, updated: 'Dec 09, 2026, 22:40:12', age: 5, kind: 'browser', type: 'browser', platform: 'windows', browser: 'Firefox 133' },
  { id: 'ld-13', name: 'Chrome on macOS', email: 'tanmay.j@mo.com', mac: '', deviceId: 'e6c3a9f2d0b85e7c1a4f96d3b0e2c8a5f7d1b049', os: 'macOS 14.7', agent: '', reg: 'Self', enrolled: true, updated: 'Dec 06, 2026, 11:05:58', age: 8, kind: 'browser', type: 'browser', platform: 'macos', browser: 'Chrome 131' },
  /* Mobile: phones registered through the authenticator app. */
  { id: 'ld-14', name: 'Kavya’s iPhone', email: 'kavya.m@mo.com', mac: '', deviceId: '1f7a4c9e2b0d63f8a5c1e94b7d2f0a6c3e8b5d17', os: 'iOS 18.2', agent: '', reg: 'Self', enrolled: true, updated: 'Dec 13, 2026, 08:12:36', age: 1, kind: 'phone', type: 'mobile', platform: 'ios', model: 'iPhone 15', app: '4.6.0' },
  { id: 'ld-15', name: 'Maya’s Pixel', email: 'maya.i@mo.com', mac: '', deviceId: 'a8d2f5c0e7b14a96d3f0c8e5b2a7d4f1c9e6b308', os: 'Android 15', agent: '', reg: 'Self', enrolled: true, updated: 'Dec 12, 2026, 07:55:19', age: 2, kind: 'phone', type: 'mobile', platform: 'android', model: 'Pixel 8', app: '4.6.0' },
  { id: 'ld-16', name: 'Rohan’s Galaxy', email: 'rohan.d@mo.com', mac: '', deviceId: '6e0b3d9f4a7c25e8b1d6f0a3c9e4b7d2a5f8c013', os: 'Android 14', agent: '', reg: 'Admin', enrolled: true, updated: 'Dec 10, 2026, 12:30:44', age: 4, kind: 'phone', type: 'mobile', platform: 'android', model: 'Galaxy S23', app: '4.5.2' },
  { id: 'ld-17', name: 'Aisha’s iPhone', email: 'aisha.k@mo.com', mac: '', deviceId: 'c4f1a7d0e3b96c2f8a5d1e7b0c4a9f3d6e2b8a51', os: 'iOS 17.6', agent: '', reg: 'Self', enrolled: false, updated: 'Dec 05, 2026, 16:21:03', age: 9, kind: 'phone', type: 'mobile', platform: 'ios', model: 'iPhone 13', app: '' },
]

/* --- Volume for a stretch test (owner, 14 Dec 2026: "add 5 pages for each, at least 3, for a stretch test"). Each tab
   is filled to 45 rows, five pages at 10 a page, from a fixed seed so every load reads the same. Invented people. --- */

const PER_TAB = 45

const PEOPLE = [
  'arjun.s', 'neha.r', 'vikram.p', 'sara.l', 'omar.h', 'priya.n', 'dev.k', 'isha.b', 'karan.v', 'meera.t',
  'nikhil.g', 'ananya.c', 'rahul.m', 'zoya.f', 'aditya.w', 'tara.d', 'sameer.q', 'lina.o', 'farhan.e', 'ritu.y',
  'jonas.a', 'elena.u', 'marco.z', 'hana.i', 'tom.x',
]
const CAP = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** A small fixed pseudo-random sequence (mulberry32), so the generated rows never change between loads. */
function rng(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const two = (n: number) => String(n).padStart(2, '0')
/** "Dec 13, 2026, 18:42:10" for a time this many minutes before 14 Dec 2026, 10:00. */
function stamp(min: number): string {
  const t = new Date(Date.UTC(2026, 11, 14, 10) - min * 60_000)
  return `${MONTHS[t.getUTCMonth()]} ${two(t.getUTCDate())}, ${t.getUTCFullYear()}, ${two(t.getUTCHours())}:${two(t.getUTCMinutes())}:${two(t.getUTCSeconds())}`
}

function generated(hand: readonly LiveDevice[]): LiveDevice[] {
  const r = rng(1412)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(r() * 16).toString(16)).join('')
  /* Minutes since last seen: mostly recent, a long tail of stale ones. */
  const seen = () => Math.round(r() < 0.35 ? r() * 60 * 6 : r() < 0.7 ? 60 * 6 + r() * 60 * 24 * 7 : 60 * 24 * 7 + r() * 60 * 24 * 80)
  const out: LiveDevice[] = []
  let n = 0
  const add = (type: DeviceType, make: (who: string, i: number) => Omit<LiveDevice, 'id' | 'email' | 'type' | 'deviceId' | 'updated' | 'age' | 'seenMin'>) => {
    const have = hand.filter((d) => d.type === type).length
    for (let i = 0; i < PER_TAB - have; i++) {
      const who = pick(PEOPLE)
      const base = make(who, i)
      const min = base.enrolled ? seen() : Math.round(60 * 24 * (2 + r() * 20))
      out.push({
        ...base,
        id: `ld-g${++n}`,
        email: `${who}@${r() < 0.12 ? 'ext' : 'mo'}.com`,
        type,
        deviceId: hex(40),
        updated: stamp(min),
        age: Math.round(min / (60 * 24)),
        seenMin: base.enrolled ? min : null,
      })
    }
  }
  const first = (who: string) => CAP(who.split('.')[0])
  add('agent', (who) => {
    const platform = r() < 0.75 ? 'windows' : 'macos'
    const kind = platform === 'macos' ? 'mac' : r() < 0.7 ? 'laptop' : 'desktop'
    const enrolled = r() > 0.15
    const reg = enrolled ? pick(['Self', 'Self', 'Self', 'Admin'] as const) : 'CSV upload'
    return {
      name: `${first(who)}’s ${kind === 'desktop' ? 'Desktop' : kind === 'mac' ? 'MacBook' : 'Laptop'}`,
      mac: hex(12).toUpperCase(),
      os: platform === 'macos' ? pick(['macOS 15.2 Sequoia', 'macOS 14.7 Sonoma']) : pick(['Microsoft Windows 11 Pro', 'Microsoft Windows 11 Pro', 'Microsoft Windows 11 Enterprise', 'Microsoft Windows 10 Pro']),
      agent: enrolled ? pick(['2.2.0', '2.2.0', '2.2.0', '2.1.0', '2.0.4']) : '',
      reg,
      enrolled,
      kind,
      platform,
    }
  })
  add('browser', () => {
    const platform = r() < 0.65 ? 'windows' : 'macos'
    const browser = platform === 'macos' ? pick(['Safari 18.2', 'Chrome 131', 'Firefox 133']) : pick(['Chrome 131', 'Chrome 131', 'Edge 131', 'Firefox 133'])
    return {
      name: `${browser.split(' ')[0]} on ${platform === 'macos' ? 'macOS' : 'Windows'}`,
      mac: '',
      os: platform === 'macos' ? pick(['macOS 15.2', 'macOS 14.7']) : pick(['Microsoft Windows 11', 'Microsoft Windows 10']),
      agent: '',
      reg: 'Self',
      enrolled: r() > 0.12,
      kind: 'browser',
      platform,
      browser,
    }
  })
  add('mobile', (who) => {
    const platform = r() < 0.5 ? 'ios' : 'android'
    const model = platform === 'ios' ? pick(['iPhone 15', 'iPhone 15 Pro', 'iPhone 14', 'iPhone 13']) : pick(['Pixel 8', 'Pixel 7a', 'Galaxy S23', 'Galaxy A54', 'OnePlus 12'])
    const enrolled = r() > 0.12
    return {
      name: `${first(who)}’s ${model.split(' ')[0]}`,
      mac: '',
      os: platform === 'ios' ? pick(['iOS 18.2', 'iOS 18.1', 'iOS 17.6']) : pick(['Android 15', 'Android 14', 'Android 13']),
      agent: '',
      reg: pick(['Self', 'Self', 'Admin'] as const),
      enrolled,
      kind: 'phone',
      platform,
      model,
      app: enrolled ? pick(['4.6.0', '4.6.0', '4.5.2', '4.4.1']) : '',
    }
  })
  return out
}

/* --- Several ways in, several users (rollout `deviceMethods`, 16 Dec 2026). A device can be registered by the agent,
   the authenticator app and a browser at once, and can be shared. Laid over the rows above with its own sequence, so
   the rows themselves read the same on every line; only the Design line reads these fields. --- */

const MULTI: Record<string, Pick<LiveDevice, 'methods' | 'sharedWith' | 'agentless' | 'state' | 'stateReason' | 'userStatus'>> = {
  'ld-1': { methods: ['agent', 'browser'], agentless: 'Chrome 131' },
  'ld-2': { methods: ['agent', 'browser'], agentless: 'Safari 18.2' },
  'ld-3': { methods: ['agent', 'browser'], agentless: 'Edge 131', sharedWith: ['aisha.k@mo.com', 'leo.f@ext.com'] },
  'ld-5': { sharedWith: ['meera.t@mo.com'] },
  'ld-14': { methods: ['mobile', 'browser'], agentless: 'Safari 18.2' },
  'ld-15': { state: 'deactivated', stateReason: 'Lost device' },
  'ld-16': { methods: ['mobile', 'browser'], agentless: 'Chrome 131', sharedWith: ['nikhil.g@mo.com'], userStatus: { 'nikhil.g@mo.com': 'Suspended' } },
}

function overlay(rows: LiveDevice[]): LiveDevice[] {
  const r = rng(1612)
  return rows.map((d) => {
    if (MULTI[d.id]) return { ...d, ...MULTI[d.id] }
    if (!d.id.startsWith('ld-g') || !d.enrolled) return d
    const roll = r()
    const other = r() < 0.08 ? `${PEOPLE[Math.floor(r() * PEOPLE.length)]}@mo.com` : ''
    const extra = other && other !== d.email ? { sharedWith: [other] } : {}
    if (d.type === 'agent' && roll < 0.3) return { ...d, ...extra, methods: ['agent', 'browser'], agentless: d.platform === 'macos' ? 'Safari 18.2' : 'Chrome 131' }
    if (d.type === 'mobile' && roll < 0.2) return { ...d, ...extra, methods: ['mobile', 'browser'], agentless: d.platform === 'ios' ? 'Safari 18.2' : 'Chrome 131' }
    return { ...d, ...extra }
  })
}

/* Devices that report no name, and devices shared by more than two people (rollout `deviceColumnMerge`, Design only,
   17 Dec 2026): the Device column falls back to the Device ID, and a long list of users folds into a count. */
const MERGE_SEED: Record<string, Partial<LiveDevice>> = {
  'ld-7': { name: '' },
  'ld-12': { name: '' },
  'ld-17': { name: '' },
  'ld-1': { sharedWith: ['arjun.s@mo.com', 'neha.r@mo.com', 'priya.n@mo.com'], userStatus: { 'neha.r@mo.com': 'Suspended' } },
  'ld-16': { sharedWith: ['nikhil.g@mo.com', 'tara.d@mo.com', 'omar.h@mo.com'], userStatus: { 'nikhil.g@mo.com': 'Suspended' } },
}
/* A stretch test for shared devices (owner, 17 Dec 2026: "some owned by one, some 2 3 4, and some … 10 to 40"). Each
   generated, enrolled device gets 0 to 3 more users, and every eighth one a crowd of 10 to 40 (a kiosk, a lab machine).
   Its own fixed sequence, so every load reads the same. */
function crowd(rows: LiveDevice[]): LiveDevice[] {
  const r = rng(1712)
  let n = 0
  return rows.map((d) => {
    if (!d.id.startsWith('ld-g') || !d.enrolled) return d
    const roll = r()
    const big = ++n % 8 === 0
    const extra = big ? 9 + Math.floor(r() * 31) : roll < 0.5 ? 0 : roll < 0.7 ? 1 : roll < 0.85 ? 2 : 3
    if (!extra) return { ...d, sharedWith: undefined, userStatus: undefined }
    const users: string[] = []
    for (let i = 0; users.length < extra; i++) {
      const who = `${PEOPLE[Math.floor(r() * PEOPLE.length)]}${i >= PEOPLE.length ? i : ''}@mo.com`
      if (who !== d.email && !users.includes(who)) users.push(who)
    }
    const suspended = users.filter(() => r() < 0.1)
    return { ...d, sharedWith: users, userStatus: Object.fromEntries(suspended.map((u) => [u, 'Suspended' as const])) }
  })
}
const merged = (rows: LiveDevice[]): LiveDevice[] =>
  shows('deviceColumnMerge') ? crowd(rows).map((d) => (MERGE_SEED[d.id] ? { ...d, ...MERGE_SEED[d.id] } : d)) : rows

/* --- Devices as they really are (rollout `deviceUsersReal`, owner, 17 Dec 2026). Every device reports a name, so a
   nameless row gets its user's ("Leo’s Device"). An agent or agentless device has one or two users; an authenticator
   device is the one that is shared widely (a ward's phone, a shop's tablet), up to about twelve. --- */
const nameFor = (d: LiveDevice) => {
  const first = d.email.split(/[.@]/)[0]
  const who = first ? `${first[0].toUpperCase()}${first.slice(1)}’s` : 'Shared'
  return `${who} ${d.kind === 'phone' ? (d.platform === 'ios' ? 'iPhone' : 'Phone') : 'Device'}`
}
function real(rows: LiveDevice[]): LiveDevice[] {
  const r = rng(1713)
  return rows.map((d) => {
    const named = d.name ? d : { ...d, name: nameFor(d) }
    if (d.type !== 'mobile') {
      const keep = (named.sharedWith ?? []).slice(0, 1)
      return { ...named, sharedWith: keep.length ? keep : undefined }
    }
    if (!d.id.startsWith('ld-g') || !d.enrolled) return named
    const roll = r()
    const extra = roll < 0.45 ? 0 : roll < 0.7 ? 1 + Math.floor(r() * 3) : 4 + Math.floor(r() * 8)
    if (!extra) return { ...named, sharedWith: undefined, userStatus: undefined }
    const users: string[] = []
    for (let i = 0; users.length < extra; i++) {
      const who = `${PEOPLE[Math.floor(r() * PEOPLE.length)]}${i >= PEOPLE.length ? i : ''}@mo.com`
      if (who !== d.email && !users.includes(who)) users.push(who)
    }
    const suspended = users.filter(() => r() < 0.1)
    return { ...named, sharedWith: users, userStatus: Object.fromEntries(suspended.map((u) => [u, 'Suspended' as const])) }
  })
}
const shaped = (rows: LiveDevice[]): LiveDevice[] => (shows('deviceUsersReal') ? real(merged(rows)) : merged(rows))

/** A user's designation, shown beside them on a device's users list (rollout `deviceUsersReal`). Seed: picked from
 *  the address, so a person reads the same on every device. */
const DESIGNATIONS = ['Nurse', 'Front desk', 'Pharmacist', 'Shift lead', 'Field engineer', 'Sales associate', 'Store manager', 'Support agent', 'Finance analyst', 'Lab technician']
export const designationOf = (email: string): string => {
  let h = 0
  for (const c of email) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return DESIGNATIONS[h % DESIGNATIONS.length]
}

export const liveDevices = collection<LiveDevice>('ld', shaped(overlay([...HAND_DEVICES, ...generated(HAND_DEVICES)])))

/* --- A device's profile (the live "Device Profile" page) ------------------------------------------------------------ */

export interface ProfileField {
  label: string
  value: string
  /** The live page's (i) beside every label. */
  tip: string
}

export interface ProfileSection {
  id: 'hardware' | 'software' | 'network' | 'location'
  title: string
  fields: ProfileField[]
}

const HW: Record<Exclude<LiveDevice['kind'], 'browser'>, { maker: string; model: string; cpu: string; ram: string; type: string }> = {
  laptop: { maker: 'LENOVO', model: '21K9S0AB00', cpu: 'Intel(R) Core(TM) Ultra 7 155H', ram: '32 GB', type: 'Laptop' },
  desktop: { maker: 'DELL', model: 'OptiPlex 7010', cpu: 'Intel(R) Core(TM) i7-13700', ram: '16 GB', type: 'Desktop' },
  mac: { maker: 'Apple', model: 'MacBook Pro 14 (M3)', cpu: 'Apple M3 Pro', ram: '18 GB', type: 'Laptop' },
  phone: { maker: '', model: '', cpu: '', ram: '8 GB', type: 'Mobile' },
}

/** A short stand-in for a long value the agent sends (the live page prints a canvas print's whole data URL). */
const short = (seed: string, n: number) => seed.slice(0, n).toUpperCase()

/** A device's profile, built from the device so every device has one. Values are invented. */
export function deviceProfile(d: LiveDevice): ProfileSection[] {
  const sections = allSections(d)
  /* No agent, no hardware: a browser's profile is what the browser sends. */
  if (d.kind === 'browser') return sections.filter((s) => s.id !== 'hardware')
  if (d.kind === 'phone') {
    const maker = d.platform === 'ios' ? 'Apple' : (d.model ?? '').startsWith('Pixel') ? 'Google' : (d.model ?? '').startsWith('OnePlus') ? 'OnePlus' : 'Samsung'
    const keep: Record<string, string> = { Manufacturer: maker, Model: d.model ?? '—', RAM: '8 GB', 'Device type': 'Mobile', 'Is mobile device': 'true' }
    return sections.map((s) => (s.id === 'hardware' ? { ...s, fields: s.fields.filter((f) => f.label in keep).map((f) => ({ ...f, value: keep[f.label] })) } : s))
  }
  return sections
}

function allSections(d: LiveDevice): ProfileSection[] {
  const hw = d.kind === 'browser' ? HW.laptop : HW[d.kind]
  const mac = d.kind === 'mac' || d.platform === 'macos' || d.platform === 'ios'
  const ext = d.email.endsWith('@ext.com')
  return [
    {
      id: 'hardware',
      title: 'Hardware profile',
      fields: [
        { label: 'Hard disk serial', value: `${short(d.deviceId, 4)}_${short(d.deviceId.slice(4), 4)}_${short(d.deviceId.slice(8), 4)}.`, tip: 'The serial of the device’s main disk' },
        { label: 'Manufacturer', value: hw.maker, tip: 'Who made the device' },
        { label: 'RAM serials', value: `${short(d.deviceId.slice(12), 8)}, ${short(d.deviceId.slice(20), 8)}`, tip: 'The serials of the memory modules' },
        { label: 'TPM ID', value: mac ? 'Secure Enclave' : `NTC_7.2.3.1_${d.deviceId.slice(0, 10).replace(/\D/g, '1')}`, tip: 'The device’s trusted platform module' },
        { label: 'MAC address', value: d.mac || '—', tip: 'The network adapter’s hardware address' },
        { label: 'CPU', value: hw.cpu, tip: 'The processor' },
        { label: 'BIOS UUID', value: `${short(d.deviceId, 8)}-${short(d.deviceId.slice(8), 4)}-${short(d.deviceId.slice(12), 4)}-${short(d.deviceId.slice(16), 4)}-${short(d.deviceId.slice(20), 12)}`, tip: 'The firmware’s unique ID' },
        { label: 'Motherboard serial', value: short(d.deviceId.slice(24), 11), tip: 'The main board’s serial' },
        { label: 'Installation ID', value: `${d.deviceId.slice(0, 8)}-${d.deviceId.slice(8, 12)}-${d.deviceId.slice(12, 16)}-${d.deviceId.slice(16, 20)}-${d.deviceId.slice(20, 32)}`, tip: 'The agent install’s own ID' },
        { label: 'Model', value: hw.model, tip: 'The device model' },
        { label: 'Machine SID', value: mac ? '—' : 'S-1-5-21', tip: 'The Windows security identifier' },
        { label: 'RAM', value: hw.ram, tip: 'Installed memory' },
        { label: 'Device type', value: hw.type, tip: 'Laptop, desktop or mobile' },
        { label: 'Is mobile device', value: 'false', tip: 'Whether the device reports itself as mobile' },
      ],
    },
    {
      id: 'software',
      title: 'Software profile',
      fields: [
        { label: 'Operating system', value: d.os, tip: 'The OS and its edition' },
        { label: 'Browser type', value: d.browser ?? (d.kind === 'phone' ? 'Authenticator app' : mac ? 'Safari' : 'Chrome'), tip: 'The browser used to sign in' },
        { label: 'Has session storage', value: 'true', tip: 'Whether the browser allows session storage' },
        { label: 'Time zone', value: ext ? 'Europe/London' : 'Asia/Kolkata', tip: 'The device’s time zone' },
        {
          label: 'User agent',
          value: mac
            ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_2) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15'
            : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          tip: 'The browser’s user agent string',
        },
        { label: 'Browser timezone', value: ext ? 'Greenwich Mean Time' : 'India Standard Time', tip: 'The time zone the browser reports' },
        { label: 'Screen print', value: mac ? 'Current resolution: 3024x1964, available resolution: 3024x1890, colour depth: 30' : 'Current resolution: 1920x1200, available resolution: 1920x1152, colour depth: 24', tip: 'The screen’s resolution and colour depth' },
        { label: 'Canvas print', value: `Captured · ${short(d.deviceId.slice(6), 12)}`, tip: 'A hash of how the browser draws a test image' },
        { label: 'Browser language', value: ext ? 'en-GB' : 'en-IN', tip: 'The browser’s language' },
        { label: 'Browser plugins', value: 'PDF Viewer, Chrome PDF Viewer, Chromium PDF Viewer', tip: 'Plugins the browser reports' },
        { label: 'Has local storage', value: 'true', tip: 'Whether the browser allows local storage' },
        { label: 'Has cookie', value: 'true', tip: 'Whether the browser allows cookies' },
        { label: 'Current day', value: `${d.updated.slice(0, 12)} (GMT)`, tip: 'The day the profile was read' },
      ],
    },
    {
      id: 'network',
      title: 'Network profile',
      fields: [
        { label: 'Proxy or VPN', value: ext ? 'Detected' : 'Unavailable', tip: 'Whether the connection goes through a proxy or VPN' },
        { label: 'Connection type', value: d.kind === 'desktop' ? 'Ethernet' : 'Wi-Fi', tip: 'How the device is connected' },
        { label: 'IP address', value: ext ? '198.51.100.24' : '203.0.113.47', tip: 'The public IP the sign-in came from' },
        { label: 'ISP', value: ext ? 'Example Broadband Ltd' : 'Example Telecom Ltd', tip: 'The internet provider' },
      ],
    },
    {
      id: 'location',
      title: 'Location profile',
      fields: ext
        ? [
            { label: 'Region', value: 'England', tip: 'The region the IP is in' },
            { label: 'Continent', value: 'Europe', tip: 'The continent' },
            { label: 'Region code', value: 'ENG', tip: 'The region’s code' },
            { label: 'Longitude', value: '-0.1276', tip: 'The IP’s longitude' },
            { label: 'Continent code', value: 'EU', tip: 'The continent’s code' },
            { label: 'Postal code', value: 'EC1A', tip: 'The postal code' },
            { label: 'Country', value: 'United Kingdom', tip: 'The country' },
            { label: 'City', value: 'London', tip: 'The city' },
            { label: 'Latitude', value: '51.5072', tip: 'The IP’s latitude' },
            { label: 'Country code', value: 'GB', tip: 'The country’s code' },
          ]
        : [
            { label: 'Region', value: 'Karnataka', tip: 'The region the IP is in' },
            { label: 'Continent', value: 'Asia', tip: 'The continent' },
            { label: 'Region code', value: 'KA', tip: 'The region’s code' },
            { label: 'Longitude', value: '77.5946', tip: 'The IP’s longitude' },
            { label: 'Continent code', value: 'AS', tip: 'The continent’s code' },
            { label: 'Postal code', value: '560001', tip: 'The postal code' },
            { label: 'Country', value: 'India', tip: 'The country' },
            { label: 'City', value: 'Bengaluru', tip: 'The city' },
            { label: 'Latitude', value: '12.9716', tip: 'The IP’s latitude' },
            { label: 'Country code', value: 'IN', tip: 'The country’s code' },
          ],
    },
  ]
}

/* --- User audit ------------------------------------------------------------------------------------------------------- */

export type Priority = 'High' | 'Medium' | 'Low'
export type Decision = 'Permit' | 'Challenge with register' | 'Deny'

export interface Mismatch {
  attribute: string
  priority: Priority
  trusted: string
  /** Empty: the device did not send it ("N/A" on the live page). */
  current: string
}

export interface UserAuditRow {
  id: string
  email: string
  app: string
  event: 'Device registration' | 'Device sign-in'
  mac: string
  location: string
  /** Attributes compared on a login; none on a registration. */
  compared: number
  mismatches: Mismatch[]
  decision: Decision | null
  at: string
  age: number
}

const login = (id: string, email: string, app: string, mac: string, location: string, compared: number, mismatches: Mismatch[], decision: Decision, at: string, age: number): UserAuditRow => ({
  id, email, app, event: 'Device sign-in', mac, location, compared, mismatches, decision, at, age,
})
const registration = (id: string, email: string, mac: string, location: string, at: string, age: number): UserAuditRow => ({
  id, email, app: 'Self Service Console', event: 'Device registration', mac, location, compared: 0, mismatches: [], decision: null, at, age,
})

export const liveUserAudits = collection<UserAuditRow>('lua', [
  registration('lua-1', 'kavya.m@mo.com', '3C22FB419A07', 'Bengaluru, India\n203.0.113.47', 'Dec 13, 2026, 18:40:02', 1),
  login('lua-2', 'kavya.m@mo.com', 'AWS Console', '3C22FB419A07', 'Bengaluru, India\n203.0.113.47', 10, [], 'Permit', 'Dec 13, 2026, 18:44:51', 1),
  login('lua-3', 'maya.i@mo.com', 'Salesforce', 'A483E70C521D', 'Mumbai, India\n203.0.113.91', 10, [
    { attribute: 'Time zone', priority: 'Low', trusted: 'Asia/Kolkata', current: 'Asia/Dubai' },
  ], 'Permit', 'Dec 12, 2026, 09:20:13', 2),
  login('lua-4', 'tanmay.j@mo.com', 'Self Service Console', '001B638445E6', 'Pune, India\n203.0.113.12', 10, [
    { attribute: 'Browser type', priority: 'High', trusted: 'Chrome', current: '' },
    { attribute: 'Latitude', priority: 'Medium', trusted: '18.5204', current: '' },
    { attribute: 'Canvas print', priority: 'Low', trusted: 'Captured · 3D1B628E5A0C', current: '' },
  ], 'Challenge with register', 'Dec 10, 2026, 16:05:40', 4),
  login('lua-5', 'leo.f@ext.com', 'Jira', '8C859011D47F', 'London, United Kingdom\n198.51.100.24', 10, [
    { attribute: 'MAC address', priority: 'High', trusted: '8C859011D47F', current: '8C859011D480' },
    { attribute: 'Hard disk serial', priority: 'High', trusted: 'D6B0_3E91_A7C2.', current: 'F21A_0B7C_9E44.' },
    { attribute: 'Proxy or VPN', priority: 'Medium', trusted: 'Unavailable', current: 'Detected' },
    { attribute: 'IP address', priority: 'Low', trusted: '198.51.100.24', current: '192.0.2.150' },
    { attribute: 'City', priority: 'Low', trusted: 'London', current: 'Amsterdam' },
  ], 'Deny', 'Dec 09, 2026, 22:46:10', 5),
  registration('lua-6', 'rohan.d@mo.com', 'B827EB6F03C9', 'Hyderabad, India\n203.0.113.66', 'Dec 07, 2026, 15:10:09', 7),
  login('lua-7', 'rohan.d@mo.com', 'Slack', 'B827EB6F03C9', 'Hyderabad, India\n203.0.113.66', 10, [
    { attribute: 'Browser language', priority: 'Low', trusted: 'en-IN', current: 'en-US' },
  ], 'Permit', 'Dec 07, 2026, 15:13:28', 7),
  login('lua-8', 'kavya.m@mo.com', 'AWS Console', '5CF938A2104B', 'Bengaluru, India\n203.0.113.47', 10, [], 'Permit', 'Dec 08, 2026, 11:22:31', 6),
])

/** How many of the compared attributes matched, as a whole percent. */
export const matchRate = (r: UserAuditRow) => (r.compared ? Math.round(((r.compared - r.mismatches.length) / r.compared) * 100) : null)

/* --- Agent audit (Trusted Devices) and MFA agents --------------------------------------------------------------------- */

export interface AttrChange {
  /** The Event details' two tabs: the agent's config, or what it reads off the device. */
  tab: 'config' | 'device'
  attribute: string
  old: string
  new: string
}

export interface AgentEvent {
  id: string
  device: string
  deviceId: string
  os: string
  osVersion: string
  agent: string
  event: 'Installation success' | 'Uninstallation success' | 'Config update'
  at: string
  age: number
  changes: AttrChange[]
}

export const liveAgentEvents = collection<AgentEvent>('lae', [
  { id: 'lae-1', device: 'MO-LT-0412', deviceId: '7d41c2a98e0b54f3a6c19e2d8b07f5a1c3e9d264', os: 'Microsoft Windows NT', osVersion: '10.0.26100', agent: '2.2.0', event: 'Installation success', at: 'Dec 13, 2026, 18:38:50', age: 1, changes: [] },
  { id: 'lae-2', device: 'MO-LT-0412', deviceId: '7d41c2a98e0b54f3a6c19e2d8b07f5a1c3e9d264', os: 'Microsoft Windows NT', osVersion: '10.0.26100', agent: '2.2.0', event: 'Config update', at: 'Dec 13, 2026, 18:52:07', age: 1, changes: [
    { tab: 'config', attribute: 'Application name', old: 'mo-agent-staging', new: 'mo-agent' },
    { tab: 'config', attribute: 'MFA enforced', old: 'false', new: 'true' },
  ] },
  { id: 'lae-3', device: 'ENG-WS-118', deviceId: '4fa9e07c3d1b628e5a0c94f7b2d36e18a5c7f0b9', os: 'Microsoft Windows NT', osVersion: '10.0.22631', agent: '2.1.0', event: 'Config update', at: 'Dec 10, 2026, 16:01:12', age: 4, changes: [
    { tab: 'device', attribute: 'IP address', old: '10.20.4.18', new: '10.20.4.31' },
  ] },
  { id: 'lae-4', device: 'MO-LT-0207', deviceId: '9b2e6d0f4a8c17e3b5d92a0c6f41e8d7b3a5c02e', os: 'Microsoft Windows NT', osVersion: '10.0.19045', agent: '2.2.0', event: 'Uninstallation success', at: 'Dec 09, 2026, 10:54:46', age: 5, changes: [] },
  { id: 'lae-5', device: 'MO-LT-0207', deviceId: '9b2e6d0f4a8c17e3b5d92a0c6f41e8d7b3a5c02e', os: 'Microsoft Windows NT', osVersion: '10.0.19045', agent: '2.2.0', event: 'Installation success', at: 'Dec 08, 2026, 11:19:12', age: 6, changes: [] },
  { id: 'lae-6', device: 'MO-LT-0331', deviceId: 'e14c8a73b0d29f6e5c1a47b8d03f92e6a5b7c1d4', os: 'Microsoft Windows NT', osVersion: '10.0.26100', agent: '2.2.0', event: 'Installation success', at: 'Dec 07, 2026, 15:05:31', age: 7, changes: [] },
])

export interface MfaAgent {
  id: string
  name: string
  deviceId: string
  os: string
  osVersion: string
  agent: string
  mfaEnforced: boolean
  /** Empty when the agent has not reported since it was installed. */
  updated: string
  domain: string
  ip: string
  mac: string
  processor: string
  ram: string
  storage: string
}

export const mfaAgents = collection<MfaAgent>('ma', [
  { id: 'ma-1', name: 'MO-LT-0412', deviceId: '7d41c2a98e0b54f3a6c19e2d8b07f5a1c3e9d264', os: 'Microsoft Windows NT', osVersion: '10.0.26100', agent: '2.2.0', mfaEnforced: true, updated: 'Dec 13, 2026, 18:52:07', domain: 'corp.mo.com', ip: '10.20.4.12', mac: '3C22FB419A07', processor: 'Intel(R) Core(TM) Ultra 7 155H', ram: '32 GB', storage: '954 GB' },
  { id: 'ma-2', name: 'ENG-WS-118', deviceId: '4fa9e07c3d1b628e5a0c94f7b2d36e18a5c7f0b9', os: 'Microsoft Windows NT', osVersion: '10.0.22631', agent: '2.1.0', mfaEnforced: true, updated: 'Dec 10, 2026, 16:01:12', domain: 'corp.mo.com', ip: '10.20.4.31', mac: '001B638445E6', processor: 'Intel(R) Core(TM) i7-13700', ram: '16 GB', storage: '477 GB' },
  { id: 'ma-3', name: 'MO-LT-0331', deviceId: 'e14c8a73b0d29f6e5c1a47b8d03f92e6a5b7c1d4', os: 'Microsoft Windows NT', osVersion: '10.0.26100', agent: '2.2.0', mfaEnforced: false, updated: '', domain: 'corp.mo.com', ip: '10.20.6.7', mac: 'B827EB6F03C9', processor: 'Unknown', ram: 'Unknown', storage: '377 GB' },
  { id: 'ma-4', name: 'MO-LT-0118', deviceId: '58e2a0d7c4b91f63e8a5d0c27b4f9e1a3d6c8b05', os: 'Microsoft Windows NT', osVersion: '10.0.22631', agent: '2.0.4', mfaEnforced: false, updated: 'Nov 28, 2026, 08:47:51', domain: 'corp.mo.com', ip: '10.20.2.44', mac: '6C4008B29E1F', processor: 'Intel(R) Core(TM) i5-1345U', ram: '16 GB', storage: '238 GB' },
])

/* --- An audit opened from a device ------------------------------------------------------------------------------------ */

/** User audit and Agent audit live in Reports (team, 14 Dec 2026). A device's menu sets this before it goes there, so
 *  the report opens filtered to that device until the filter is cleared. */
export type AuditScope = { kind: 'user'; mac: string; email: string } | { kind: 'agent'; deviceId: string; name: string } | null
export const auditScope = record<AuditScope>(null)

/** The audits All devices used to carry as tabs, as two Reports cards (team, 14 Dec 2026: "User Audit and Agent Audit
 *  move out to Reports"). */
export const DEVICE_REPORTS = [
  { id: 'device-user-audit', title: 'Device user audit', caption: 'Device registrations and sign-ins, with how closely each matched the trusted profile and the policy decision.' },
  { id: 'device-agent-audit', title: 'Device agent audit', caption: 'Agent installs, removals and config updates on each device.' },
] as const

export type DeviceReportId = (typeof DEVICE_REPORTS)[number]['id']

/* --- What the revamped list and device page read (owner, 14 Dec 2026: "categorize … device name with an icon … MAC
   address can be easily copied … agent version can have some pills"). Invented, like the rest. ------------------- */

/** The newest agent and authenticator app the showcase tenant offers: an older one reads "Update available". */
export const LATEST_AGENT = '2.2.0'
export const LATEST_APP = '4.6.0'

/** Minutes since each device was last seen; null while pending (it has never reported). */
const SEEN: Record<string, number | null> = {
  'ld-1': 12, 'ld-2': 95, 'ld-3': 60 * 27, 'ld-4': 60 * 24 * 6, 'ld-5': 60 * 24 * 7, 'ld-6': null, 'ld-7': null, 'ld-8': 60 * 24 * 16,
  'ld-9': 38, 'ld-10': 60 * 5, 'ld-11': 60 * 24 * 3, 'ld-12': null, 'ld-13': 60 * 24 * 8,
  'ld-14': 4, 'ld-15': 60 * 3, 'ld-16': 60 * 24 * 4, 'ld-17': null,
}

/** Minutes since last seen; null for a device that has never reported. New rows (a CSV upload) count as never. */
export const seenMinutes = (d: LiveDevice): number | null => (d.seenMin !== undefined ? d.seenMin : d.id in SEEN ? SEEN[d.id] : null)

/** "12 min ago", "5 h ago", "3 days ago", "Never". */
export function seenText(min: number | null): string {
  if (min === null) return 'Never'
  if (min < 1) return 'Just now'
  if (min < 60) return `${min} min ago`
  if (min < 60 * 24) return `${Math.round(min / 60)} h ago`
  const days = Math.round(min / (60 * 24))
  return days === 1 ? 'Yesterday' : `${days} days ago`
}

export type DeviceKindLabel = 'Laptop' | 'Desktop' | 'Browser' | 'Phone'

export interface DeviceFacts {
  kind: DeviceKindLabel
  maker: string
  model: string
  serial: string
  ip: string
  city: string
  /** The security state the agent or app reports; null on a browser or before enrolment. */
  posture: { encrypted: boolean; secureHardware: string; screenLock: boolean; jailbroken: boolean } | null
}

/** One profile field by its label, or "—". */
export function profileValue(d: LiveDevice, label: string): string {
  for (const s of deviceProfile(d)) {
    const f = s.fields.find((x) => x.label === label)
    if (f) return f.value
  }
  return '—'
}

/** The facts the list and the device page lead with, read from the device and its profile. */
export function deviceFacts(d: LiveDevice): DeviceFacts {
  const kind: DeviceKindLabel = d.kind === 'browser' ? 'Browser' : d.kind === 'phone' ? 'Phone' : d.kind === 'desktop' ? 'Desktop' : 'Laptop'
  const phoneMaker = d.platform === 'ios' ? 'Apple' : (d.model ?? '').startsWith('Pixel') ? 'Google' : (d.model ?? '').startsWith('OnePlus') ? 'OnePlus' : 'Samsung'
  const hw = d.kind === 'phone' ? { maker: phoneMaker, model: d.model ?? '—' } : d.kind === 'browser' ? { maker: '—', model: '—' } : HW[d.kind]
  const apple = d.platform === 'macos' || d.platform === 'ios'
  const posture =
    d.kind === 'browser' || !d.enrolled
      ? null
      : {
          /* One enrolled laptop runs unencrypted, so the page has something to flag. */
          encrypted: d.id !== 'ld-4',
          secureHardware: apple ? 'Secure Enclave' : d.platform === 'android' ? 'StrongBox' : 'TPM 2.0',
          screenLock: d.id !== 'ld-16',
          jailbroken: false,
        }
  return {
    kind,
    maker: hw.maker,
    model: hw.model,
    serial: d.deviceId ? short(d.deviceId.slice(4), 10) : '—',
    ip: d.enrolled ? profileValue(d, 'IP address') : '—',
    city: d.enrolled ? profileValue(d, 'City') : '—',
    posture,
  }
}

/* --- An authenticator device's details (rollout `authDevicePage`; their Device details mockup, 16 Dec 2026): its
   security signals by platform, and each user's link to it. Values are invented and fixed per device. ------------ */

export type SignalTone = 'positive' | 'negative' | 'neutral' | 'notice' | null
export interface Signal {
  label: string
  value: string
  tone: SignalTone
  tip: string
}

/** A device's state, active unless set. */
export const stateOf = (d: LiveDevice): DeviceState => d.state ?? 'active'

/** When each user enrolled the device: the first user a while before it was last updated, the rest after. */
export function enrolledAt(d: LiveDevice, i: number): string {
  /* Always in the past, however long the list: the first user 30 days before the last update, the rest after them. */
  return stamp(((d.age + (i === 0 ? 30 : 29 - ((i * 7) % 23))) * 24 + 3) * 60)
}

/** A user's link to the device: a deactivated device deactivates every link. */
export const linkStatus = (d: LiveDevice, email: string): LinkStatus => (stateOf(d) === 'deactivated' ? 'Deactivated' : (d.userStatus?.[email] ?? 'Active'))

const yesNo = (bad: boolean): Pick<Signal, 'value' | 'tone'> => (bad ? { value: 'Yes', tone: 'negative' } : { value: 'No', tone: 'positive' })

/** The device's security signals, iOS or Android, as its app last reported them. */
export function mobileSignals(d: LiveDevice): Signal[] {
  const seed = [...d.id].reduce((a, c) => a + c.charCodeAt(0), 0)
  const risky = d.id === 'ld-16' || seed % 11 === 0
  const at = stamp((seenMinutes(d) ?? 0) + 2)
  const health = stamp((seenMinutes(d) ?? 0) + 1)
  const lock = risky ? { value: 'Disabled', tone: 'negative' as const } : { value: 'Enabled', tone: 'positive' as const }
  const bio = seed % 4 === 0 ? { value: 'Not reported', tone: 'neutral' as const } : { value: 'Yes', tone: 'positive' as const }
  const head: Signal[] = [
    { label: 'Attestation status', ...(risky ? { value: 'Compromised', tone: 'negative' as const } : { value: 'Trusted', tone: 'positive' as const }), tip: 'Trusted, Compromised or Unknown' },
    { label: 'Last attested', value: at, tone: null, tip: 'When the platform last vouched for the device' },
  ]
  const tail: Signal[] = [
    { label: 'Debugger attached', ...yesNo(false), tip: 'Yes, No or Not reported' },
    { label: 'Screen lock', ...lock, tip: 'Enabled, Disabled or Not reported' },
    { label: 'Biometrics enrolled', ...bio, tip: 'Yes, No or Not reported' },
    { label: 'Last health report', value: health, tone: null, tip: 'When the app last sent these signals, or Never' },
  ]
  if (d.platform === 'ios')
    return [
      ...head,
      { label: 'App Attest', value: 'Valid', tone: 'positive', tip: 'Valid, Invalid, Not registered, Unavailable or Expired' },
      { label: 'Jailbroken', ...yesNo(risky), tip: 'Yes, No or Not reported' },
      { label: 'Virtual device', ...yesNo(false), tip: 'Yes when it runs on a computer, not a phone. Yes, No or Not reported' },
      ...tail,
    ]
  return [
    ...head,
    { label: 'Hardware keystore', value: seed % 3 === 0 ? 'StrongBox' : 'TEE', tone: 'positive', tip: 'StrongBox, TEE, Software only or Unavailable' },
    { label: 'Device integrity', ...(risky ? { value: 'Basic', tone: 'notice' as const } : { value: 'Strong', tone: 'positive' as const }), tip: 'Strong, Device, Basic, None, Virtual device, Unavailable or Expired' },
    { label: 'App recognition', value: 'Recognized', tone: 'positive', tip: 'Recognized, Unrecognized version, Not evaluated, Unavailable or Expired' },
    { label: 'Rooted', ...yesNo(risky), tip: 'Yes, No or Not reported' },
    { label: 'Emulator', ...yesNo(false), tip: 'Yes, No or Not reported' },
    ...tail,
  ]
}
