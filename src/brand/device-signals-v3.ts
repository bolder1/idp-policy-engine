/* Trusted device signals, from the dev team's two tables (owner, 11 Dec 2026).

   Agentless reads seven risk checks and nothing else. Agent-based reads the
   device fingerprint table, 42 rows. Both replace the old 38-row catalogue on
   the Design line only (rollout `signalsV3`); fingerprint.ts swaps them in.

   Kept from the tables: the id (as the dev team stores it), the description
   (the purpose, on the row's tip), the category, the priority and, for the
   agent table, which platforms read the row. The agent table weighs High 15,
   Medium 10 and Low 5; that is the console's own ladder (TIER_WEIGHT, 30 / 20 /
   10) halved, so each row takes its priority's weight on the console's ladder
   and scores and bands read as before. The agentless table has no weight and
   takes the same ladder. The two unnamed true/false columns are not shown. */
import type { Attribute, AttrCategory, FingerprintProfile, Priority } from './fingerprint'

/* fingerprint.ts TIER_WEIGHT, restated so this module holds no value import from the file that imports it. */
const TIER_WEIGHT: Record<Priority, number> = { High: 30, Medium: 20, Low: 10 }


const risk = (id: string, name: string, purpose: string, category: AttrCategory, priority: Priority): Attribute => ({
  id,
  category,
  name,
  purpose,
  priority,
  weight: TIER_WEIGHT[priority],
  phase: 1,
})

/** Agentless: the seven risk checks a page can make with no agent installed. */
export const AGENTLESS_SIGNALS: Attribute[] = [
  risk('DEVICE_DRIFT', 'Device drift', 'Is this the same device as last time?', 'Device', 'Medium'),
  risk('DEVICE_ID_CLONED', 'Device ID reused', 'Is the device ID being reused elsewhere?', 'Device', 'High'),
  risk('NETWORK_CHANGE', 'Network provider change', 'Is the network provider different?', 'Network', 'Medium'),
  risk('LOCATION_CHANGE', 'Location change', 'Is the place different?', 'Location', 'Medium'),
  risk('TRIP_ABROAD', 'Abroad on a foreign network', 'Is the user abroad on a foreign network?', 'Location', 'High'),
  risk('TIMEZONE_MISMATCH', 'Time zone mismatch', 'Is the device hiding where it is?', 'Integrity', 'Medium'),
  risk('PRIVATE_BROWSING', 'Private browsing', 'Is the browser refusing to be remembered?', 'Integrity', 'Low'),
]

/* `noMac`: the table reads the row on Windows and Linux only. */
const agent = (
  id: string,
  name: string,
  purpose: string,
  category: AttrCategory,
  priority: Priority,
  noMac = false,
): Attribute => ({
  id,
  category,
  name,
  purpose: noMac ? `${purpose}. Windows and Linux only.` : `${purpose}.`,
  priority,
  weight: TIER_WEIGHT[priority],
  phase: 1,
  needsAgent: true,
})

/** Agent-based: the device fingerprint table, in its own order. */
export const AGENT_SIGNALS: Attribute[] = [
  agent('device.InstallationId', 'Windows installation ID', 'Unique Windows installation ID, rarely changes', 'Hardware', 'High', true),
  agent('device.BiosUUID', 'BIOS UUID', 'Unique BIOS identifier, hardware-specific', 'Hardware', 'High', true),
  agent('device.MachineSID', 'Machine SID', 'Unique Windows security identifier', 'Hardware', 'High', true),
  agent('device.MotherboardSerial', 'Motherboard serial', 'Unique hardware serial number', 'Hardware', 'High', true),
  agent('device.TPMId', 'TPM ID', 'Trusted Platform Module ID, the security chip', 'Hardware', 'High', true),
  agent('device.HardDiskSerial', 'Hard disk serial', 'Unique hard disk serial number', 'Hardware', 'High', true),
  agent('device.MACAddress', 'MAC address', 'Network adapter MAC address', 'Hardware', 'High', true),
  agent('device.SecureBoot', 'Secure Boot', 'Secure Boot status', 'Hardware', 'Medium', true),
  agent('device.Manufacturer', 'Manufacturer', 'Device manufacturer, such as Dell or HP', 'Hardware', 'Medium'),
  agent('device.Model', 'Model', 'Specific device model', 'Hardware', 'Medium'),
  agent('device.CPU', 'Processor', 'CPU model and specifications', 'Hardware', 'Medium'),
  agent('device.RAM', 'Memory', 'RAM capacity', 'Hardware', 'Medium'),
  agent('device.OS', 'Operating system', 'Operating system version', 'Software', 'Medium'),
  agent('device.RAMSerials', 'RAM serials', 'RAM serial numbers, which can change with upgrades', 'Hardware', 'Medium'),
  agent('device.ProxyOrVPN', 'Proxy or VPN', 'VPN or proxy in use', 'Network', 'Medium'),
  agent('device.ConnectionType', 'Connection type', 'Network connection type', 'Network', 'Medium'),
  agent('location.timeZone', 'System time zone', 'System time zone', 'Software', 'Low'),
  agent('location.ip', 'Public IP address', 'Public IP address', 'Network', 'Low'),
  agent('location.countryName', 'Country', 'Geographic country', 'Location', 'Low'),
  agent('location.region', 'Region', 'Geographic region or state', 'Location', 'Low'),
  agent('location.city', 'City', 'Geographic city', 'Location', 'Low'),
  agent('location.isp', 'Internet provider', 'Internet service provider', 'Network', 'Low'),
  agent('device.type', 'Device type', 'Desktop, laptop, mobile and so on', 'Hardware', 'Low'),
  agent('browser.canvasPrint', 'Canvas fingerprint', 'Canvas fingerprint data', 'Software', 'Low'),
  agent('browser.hasCookie', 'Cookies', 'Browser cookie support', 'Software', 'Low'),
  agent('browser.hasLocalStorage', 'Local storage', 'Local storage availability', 'Software', 'Low'),
  agent('browser.hasSessionStorage', 'Session storage', 'Session storage availability', 'Software', 'Low'),
  agent('browser.language', 'Browser language', 'Browser language', 'Software', 'Low'),
  agent('browser.plugins', 'Browser plugins', 'Installed browser plugins', 'Software', 'Low'),
  agent('browser.screenprint', 'Screen resolution', 'Screen resolution and size', 'Software', 'Low'),
  agent('browser.timezone', 'Browser time zone', 'Time zone the browser reports', 'Software', 'Low'),
  agent('browser.type', 'Browser type', 'Browser type', 'Software', 'Low'),
  agent('browser.useragent', 'User agent', 'Browser user agent string', 'Software', 'Low'),
  agent('device.isMobileDevice', 'Mobile device', 'Whether the device is a mobile', 'Hardware', 'Low'),
  agent('location.continent', 'Continent', 'Continent name', 'Location', 'Low'),
  agent('location.continentCode', 'Continent code', 'Continent code', 'Location', 'Low'),
  agent('location.countryCode', 'Country code', 'Country code', 'Location', 'Low'),
  agent('location.latitude', 'Latitude', 'Latitude coordinates', 'Location', 'Low'),
  agent('location.longitude', 'Longitude', 'Longitude coordinates', 'Location', 'Low'),
  agent('location.postalCode', 'Postal code', 'Postal code', 'Location', 'Low'),
  agent('location.regionCode', 'Region code', 'Region code', 'Location', 'Low'),
  agent('time.currentTime', 'Current time', 'Current system time', 'Software', 'Low'),
]

/* The old catalogue's ids, read as the new ones, so a profile written before
   the swap (the seed, a template, the guided setup) still names its signals.
   An old id with no new row is dropped. */
const AGENT_FROM_OLD: Record<string, string[]> = {
  'device-type': ['device.type'],
  manufacturer: ['device.Manufacturer', 'device.Model'],
  mac: ['device.MACAddress'],
  os: ['device.OS'],
  'os-install': ['device.InstallationId'],
  tpm: ['device.TPMId'],
  cpu: ['device.CPU'],
  screen: ['browser.screenprint'],
  ram: ['device.RAM'],
  motherboard: ['device.MotherboardSerial'],
  bios: ['device.BiosUUID'],
  disk: ['device.HardDiskSerial'],
  'ram-serial': ['device.RAMSerials'],
  'machine-sid': ['device.MachineSID'],
  browser: ['browser.type'],
  'user-agent': ['browser.useragent'],
  plugins: ['browser.plugins'],
  locale: ['browser.language'],
  canvas: ['browser.canvasPrint'],
  'secure-boot': ['device.SecureBoot'],
  ip: ['location.ip'],
  isp: ['location.isp'],
  geo: ['location.countryName', 'location.city'],
  vpn: ['device.ProxyOrVPN'],
  conn: ['device.ConnectionType'],
  time: ['time.currentTime'],
}

const AGENTLESS_FROM_OLD: Record<string, string[]> = {
  'device-type': ['DEVICE_DRIFT'],
  os: ['DEVICE_DRIFT'],
  browser: ['DEVICE_DRIFT'],
  canvas: ['DEVICE_DRIFT'],
  ip: ['NETWORK_CHANGE'],
  isp: ['NETWORK_CHANGE'],
  geo: ['LOCATION_CHANGE'],
  locale: ['TIMEZONE_MISMATCH'],
  vpn: ['TRIP_ABROAD'],
}

/** A trusted device profile's signal ids, in the new lists' words. New ids pass through. */
export const signalIdsV3 = (ids: readonly string[], agentReach: boolean): string[] => {
  const list = agentReach ? AGENT_SIGNALS : AGENTLESS_SIGNALS
  const known = new Set(list.map((a) => a.id))
  const from = agentReach ? AGENT_FROM_OLD : AGENTLESS_FROM_OLD
  const out: string[] = []
  for (const id of ids) for (const n of known.has(id) ? [id] : (from[id] ?? [])) if (!out.includes(n)) out.push(n)
  return out
}

/** One old id, read as the first new row it became, for lookups that hold only an id. */
export const signalIdV3 = (id: string): string | undefined => AGENT_FROM_OLD[id]?.[0] ?? AGENTLESS_FROM_OLD[id]?.[0]

/** A seeded Trusted device profile, in the new lists' words. Weights keyed by an old id are dropped, so the row
    falls back to its priority's weight. Other profiles pass through. */
export const profileWithSignalsV3 = (p: FingerprintProfile): FingerprintProfile =>
  p.mode !== 'device'
    ? p
    : {
        ...p,
        enabled: signalIdsV3(p.enabled, p.reach === 'agent'),
        weights: Object.fromEntries(
          Object.entries(p.weights).filter(([id]) => signalIdsV3([id], p.reach === 'agent').includes(id)),
        ),
      }
