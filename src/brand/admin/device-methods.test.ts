import { describe, expect, it } from 'vitest'

import { linkStatus, liveDevices, methodsOf, mobileSignals, usersOf } from './devices-live-seed'

/* All devices' registration methods and shared devices (rollout `deviceMethods`, 16 Dec 2026). */
describe('device methods seed', () => {
  const rows = liveDevices.all()

  it('lists a device under its own type first, each method once', () => {
    for (const d of rows) {
      const m = methodsOf(d)
      expect(m[0]).toBe(d.type)
      expect(new Set(m).size).toBe(m.length)
    }
  })

  it('names the browser of every device that also signs in agentless', () => {
    for (const d of rows) if (d.kind !== 'browser' && methodsOf(d).includes('browser')) expect(d.agentless).toBeTruthy()
  })

  it('has devices in more than one tab and devices with more than one user', () => {
    expect(rows.filter((d) => methodsOf(d).length > 1).length).toBeGreaterThan(5)
    expect(rows.some((d) => usersOf(d).length > 2)).toBe(true)
  })

  it('never lists a user twice on one device', () => {
    for (const d of rows) expect(new Set(usersOf(d)).size).toBe(usersOf(d).length)
  })

  it('gives iOS and Android their own security signals', () => {
    const labels = (id: string) => mobileSignals(rows.find((d) => d.id === id)!).map((s) => s.label)
    expect(labels('ld-14')).toEqual(expect.arrayContaining(['App Attest', 'Jailbroken', 'Virtual device']))
    expect(labels('ld-16')).toEqual(expect.arrayContaining(['Hardware keystore', 'Device integrity', 'Rooted', 'Emulator']))
    expect(labels('ld-16')).not.toContain('Jailbroken')
  })

  it('deactivates every user of a deactivated device', () => {
    const d = rows.find((r) => r.id === 'ld-15')!
    expect(usersOf(d).every((u) => linkStatus(d, u) === 'Deactivated')).toBe(true)
  })
})
