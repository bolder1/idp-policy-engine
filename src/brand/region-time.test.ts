import { describe, expect, it } from 'vitest'

import { DEFAULT_APPEARANCE } from './appearance'
import { atDefaults, changeTime, formatClock, formatDate, hourLabel, inWeekOrder, signInTime, zoneOf, zonedInstant } from './region-time'
import { relativeTime } from './screens/sign-in-tests/runs'
import { TENANT_TZ } from './screens/sign-in-facts'
import { CUE_KIND, cueAllowed, type Cue } from './sound'

const prefs = (patch: Partial<typeof DEFAULT_APPEARANCE> = {}) => {
  const a = { ...DEFAULT_APPEARANCE, ...patch }
  return { timeZone: a.timeZone, clock: a.clock, dateFormat: a.dateFormat, weekStart: a.weekStart, times: a.times }
}

describe('a wall clock in a zone', () => {
  it('finds the instant a date and time name in the tenant’s zone', () => {
    /* India is five and a half hours ahead of UTC all year. */
    expect(zonedInstant('2026-11-24', '09:14', 'Asia/Kolkata')?.toISOString()).toBe('2026-11-24T03:44:00.000Z')
    expect(zonedInstant('2026-11-24', '09:14', 'UTC')?.toISOString()).toBe('2026-11-24T09:14:00.000Z')
  })

  it('reads a zone that keeps summer time on either side of the change', () => {
    expect(zonedInstant('2026-07-01', '12:00', 'Europe/London')?.toISOString()).toBe('2026-07-01T11:00:00.000Z')
    expect(zonedInstant('2026-12-01', '12:00', 'Europe/London')?.toISOString()).toBe('2026-12-01T12:00:00.000Z')
  })

  it('gives nothing for a date or time it cannot read', () => {
    expect(zonedInstant('24 Nov', '09:14', 'UTC')).toBeNull()
    expect(zonedInstant('2026-11-24', 'morning', 'UTC')).toBeNull()
  })

  it('names the tenant’s zone and this computer’s', () => {
    expect(zoneOf('tenant')).toBe(TENANT_TZ)
    expect(zoneOf('Asia/Tokyo')).toBe('Asia/Tokyo')
    expect(zoneOf('browser').length).toBeGreaterThan(0)
  })
})

describe('writing a time', () => {
  const at = new Date('2026-11-24T14:05:00Z')

  it('writes the clock on 24 and 12 hours', () => {
    expect(formatClock(at, 'UTC', '24')).toBe('14:05')
    expect(formatClock(at, 'UTC', '12')).toBe('2:05 pm')
    expect(formatClock(new Date('2026-11-24T00:30:00Z'), 'UTC', '12')).toBe('12:30 am')
  })

  it('writes the four date formats', () => {
    expect(formatDate(at, 'UTC', 'medium')).toBe('24 Nov 2026')
    expect(formatDate(at, 'UTC', 'dmy')).toBe('24/11/2026')
    expect(formatDate(at, 'UTC', 'mdy')).toBe('11/24/2026')
    expect(formatDate(at, 'UTC', 'iso')).toBe('2026-11-24')
  })

  it('turns the hour axis into the 12-hour clock', () => {
    expect([0, 6, 12, 18].map((h) => hourLabel(h, '24'))).toEqual(['00', '06', '12', '18'])
    expect([0, 6, 12, 18].map((h) => hourLabel(h, '12'))).toEqual(['12 am', '6 am', '12 pm', '6 pm'])
  })

  it('puts Sunday first only when the week starts on Sunday', () => {
    const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    expect(inWeekOrder(week, 'mon')).toEqual(week)
    expect(inWeekOrder(week, 'sun')).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
  })
})

describe('the screens’ own words at the defaults', () => {
  const wall = { date: '2026-11-24', time: '09:14', timeZone: 'Asia/Kolkata' }
  const now = new Date('2026-11-24T12:00:00Z')

  it('leaves a sign-in’s time as the screen writes it', () => {
    expect(atDefaults(prefs())).toBe(true)
    expect(signInTime('Tue 09:14', wall, prefs())).toBe('Tue 09:14')
  })

  it('writes a sign-in in the chosen zone and clock, and the date under Exact', () => {
    expect(signInTime('Tue 09:14', wall, prefs({ timeZone: 'UTC' }))).toBe('Tue 03:44')
    expect(signInTime('Tue 09:14', wall, prefs({ clock: '12' }))).toBe('Tue 9:14 am')
    expect(signInTime('Tue 09:14', wall, prefs({ times: 'exact', dateFormat: 'iso' }))).toBe('2026-11-24, 09:14')
  })

  it('keeps the screen’s words when the sign-in has no date or time', () => {
    expect(signInTime('Today 09:14', { timeZone: 'Asia/Kolkata' }, prefs({ clock: '12' }))).toBe('Today 09:14')
    expect(signInTime('Today 09:14', undefined, prefs({ clock: '12' }))).toBe('Today 09:14')
  })

  it('writes a change “2 h ago” as today, and the date and clock under Exact', () => {
    const at = '2026-11-24T10:00:00Z'
    expect(changeTime(at, now, prefs())).toBe(relativeTime(at, now))
    expect(changeTime(at, now, prefs({ times: 'exact', timeZone: 'UTC' }))).toBe('24 Nov 2026, 10:00')
    expect(changeTime(at, now, prefs({ times: 'exact', timeZone: 'UTC', clock: '12', dateFormat: 'mdy' }))).toBe('11/24/2026, 10:00 am')
  })
})

describe('which sounds play', () => {
  const all = { soundConfirm: true, soundSaves: true, soundChecks: true, soundSwitches: true }

  it('plays every cue with every kind on', () => {
    for (const cue of [...Object.keys(CUE_KIND), 'warning', 'error'] as Cue[]) expect(cueAllowed(cue, all), cue).toBe(true)
  })

  it('silences only the kind switched off', () => {
    const noChecks = { ...all, soundChecks: false }
    expect(cueAllowed('run-deny', noChecks)).toBe(false)
    expect(cueAllowed('run-allow', noChecks)).toBe(false)
    expect(cueAllowed('success', noChecks)).toBe(true)
  })

  it('always plays warnings and errors', () => {
    const none = { soundConfirm: false, soundSaves: false, soundChecks: false, soundSwitches: false }
    expect(cueAllowed('warning', none)).toBe(true)
    expect(cueAllowed('error', none)).toBe(true)
    expect(CUE_KIND.warning).toBeUndefined()
    expect(CUE_KIND.error).toBeUndefined()
  })
})
