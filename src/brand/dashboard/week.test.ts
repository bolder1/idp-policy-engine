import { describe, expect, it } from 'vitest'
import type { ActivityRow } from '../screens/sign-in-tests/activity'
import type { SignInFacts } from '../screens/sign-in-facts'
import { ANONYMOUS, lastSignInOf, loneReasonByApp, mostRefusedFirst, refusedByApp, signalsFor, signalsOf, splitFor, weekOf, type EngineWeek, type Ranked } from './week'

const app = (key: string, count: number, blocked: number): Ranked => ({ key, label: key, count, blocked })

describe('refusedByApp (where the refusals happened)', () => {
  it('ranks apps by refused sign-ins, not by sign-ins, and leaves out apps with none refused', () => {
    const apps = [app('dropbox', 1436, 108), app('slack', 1342, 0), app('workday', 679, 679), app('hrms', 815, 325)]
    expect(refusedByApp({ apps }).map((a) => [a.key, a.count])).toEqual([
      ['workday', 679],
      ['hrms', 325],
      ['dropbox', 108],
    ])
  })
})

describe('mostRefusedFirst (Apps without a sign-in policy)', () => {
  it('puts the app behind the refusals first and keeps the others in their own order', () => {
    const gaps = [{ id: 'trello' }, { id: 'bamboohr' }, { id: 'webex' }, { id: 'workday' }, { id: 'calendly' }]
    const week = { apps: [app('workday', 679, 679), app('slack', 1342, 37)] }
    expect(mostRefusedFirst(gaps, week).map((a) => a.id)).toEqual(['workday', 'trello', 'bamboohr', 'webex', 'calendly'])
  })

  it('leaves the list as it was when nothing was refused', () => {
    const gaps = [{ id: 'b' }, { id: 'a' }]
    expect(mostRefusedFirst(gaps, { apps: [app('a', 10, 0)] })).toEqual(gaps)
  })
})

describe('loneReasonByApp (Why sign-ins were blocked, one reason)', () => {
  const apps = [app('workday', 679, 679), app('google', 839, 470), app('slack', 1342, 37)]
  const one: Pick<EngineWeek, 'reasons' | 'apps'> = { reasons: [{ reason: 'default-deny', count: 1186 }], apps }

  it('names the one reason and splits the range’s refusals by app, adding up exactly', () => {
    const lone = loneReasonByApp(one, 169)
    expect(lone?.reason).toBe('default-deny')
    expect(lone?.apps.map((a) => a.key)).toEqual(['workday', 'google', 'slack'])
    expect(lone?.apps.reduce((s, a) => s + a.count, 0)).toBe(169)
  })

  it('keeps the reasons as the breakdown when there are several', () => {
    const two = { ...one, reasons: [...one.reasons, { reason: 'zone' as const, count: 40 }] }
    expect(loneReasonByApp(two, 1226)).toBeNull()
  })

  it('says nothing when nothing was refused', () => {
    expect(loneReasonByApp({ reasons: [], apps: [] }, 0)).toBeNull()
    expect(loneReasonByApp(one, 0)).toBeNull()
  })
})

/* rollout.ts dashboardSignals: Risk signals reads the week's own facts. */
const at = (country: string | null): SignInFacts['location'] => ({ country, city: null, lat: null, lon: null, source: 'stated' })
const facts = (country: string | null, registered: boolean, time: string): SignInFacts => ({
  location: at(country),
  device: { source: 'stated', registeredToPerson: registered },
  when: { time, timeZone: 'Asia/Kolkata', source: 'stated' },
})
const row = (id: string, f: SignInFacts, weight: number, result: ActivityRow['result'] = 'allowed'): ActivityRow => ({
  id, when: 'Wed 09:30', who: id, appId: 'hrms', app: 'HRMS', from: '', facts: f, result, decision: result === 'blocked' ? 'deny' : '1fa',
  policyName: null, ruleLine: '', reason: result === 'blocked' ? 'zone' : null, policyId: null, ruleKey: null, weight, date: '2026-12-02',
})

describe('signalsOf (the risk signals one sign-in raised)', () => {
  it('raises none for the office on a registered device in the day', () => {
    expect(signalsOf({ facts: facts('India', true, '09:30') })).toEqual([])
  })

  it('names a country that is not the tenant’s, an unregistered device and the night', () => {
    expect(signalsOf({ facts: facts('United States', false, '23:10') })).toEqual(['unfamiliar-country', 'new-device', 'unusual-hours'])
  })

  it('names an anonymiser as itself, not as an unfamiliar country', () => {
    expect(signalsOf({ facts: facts(null, false, '02:00') })).toEqual(['anonymous', 'new-device', 'unusual-hours'])
  })

  it('leaves an evening at home alone: unusual hours is the night, not outside office hours', () => {
    expect(signalsOf({ facts: facts('India', true, '19:00') })).toEqual([])
    expect(signalsOf({ facts: facts('India', true, '21:59') })).toEqual([])
    expect(signalsOf({ facts: facts('India', true, '05:59') })).toEqual(['unusual-hours'])
  })
})

describe('signalsFor (Risk signals, said for a range)', () => {
  const week = weekOf([
    row('office', facts('India', true, '09:30'), 4769),
    row('london', facts('United Kingdom', true, '14:00'), 681, 'blocked'),
    row('frankfurt', facts('Germany', false, '11:00'), 217, 'blocked'),
    row('austin', facts('United States', false, '23:00'), 69, 'blocked'),
    row('tor', facts(null, false, '02:00'), 33, 'blocked'),
  ])

  it('counts each signal by weight, a sign-in in every signal it raised', () => {
    expect(week.signals.map((s) => [s.key, s.count])).toEqual([
      ['unfamiliar-country', 967],
      ['new-device', 319],
      ['unusual-hours', 102],
      ['anonymous', 33],
    ])
  })

  it('says the place signals as the places’ own split, so Where sign-ins come from never differs by one', () => {
    for (const total of [5769, 824, 9707, 1]) {
      const places = splitFor(week.places, total)
      const said = signalsFor(week, total)
      const anon = places.find((p) => p.key === ANONYMOUS)?.count ?? 0
      const abroad = places.filter((p) => p.key !== 'India' && p.key !== ANONYMOUS).reduce((n, p) => n + p.count, 0)
      expect(said.find((s) => s.key === 'anonymous')?.count ?? 0).toBe(anon)
      expect(said.find((s) => s.key === 'unfamiliar-country')?.count ?? 0).toBe(abroad)
    }
  })

  it('scales the rest as the totals scale, most first, and leaves out a signal that rounds to none', () => {
    const day = signalsFor(week, Math.round(week.totals.all / 7))
    expect(day.find((s) => s.key === 'new-device')?.count).toBe(Math.round(319 / 7))
    expect(day.map((s) => s.count)).toEqual([...day.map((s) => s.count)].sort((a, b) => b - a))
    expect(signalsFor(week, 1).every((s) => s.count > 0)).toBe(true)
  })

  it('says nothing for a week with no sign-ins', () => {
    expect(signalsFor(weekOf([]), 0)).toEqual([])
  })
})

describe('lastSignInOf (Check access: the person’s last sign-in to the app)', () => {
  const of = (id: string, personId: string, appId: string, date: string, when: string): ActivityRow => ({
    ...row(id, { ...facts('India', true, '09:30'), personId }, 50),
    appId,
    date,
    when,
  })
  const rows = [
    of('mon', 'priya', 'hrms', '2026-11-30', 'Mon 09:30'),
    of('wed-early', 'priya', 'hrms', '2026-12-02', 'Wed 08:10'),
    of('wed-late', 'priya', 'hrms', '2026-12-02', 'Wed 19:20'),
    of('other-app', 'priya', 'slack', '2026-12-03', 'Thu 09:30'),
    of('other-person', 'rohan', 'hrms', '2026-12-03', 'Thu 10:00'),
  ]

  it('picks the newest of that person’s sign-ins to that app, whatever order the rows come in', () => {
    expect(lastSignInOf(rows, 'priya', 'hrms')?.id).toBe('wed-late')
    expect(lastSignInOf([...rows].reverse(), 'priya', 'hrms')?.id).toBe('wed-late')
  })

  it('says null when they made none this week', () => {
    expect(lastSignInOf(rows, 'priya', 'workday')).toBeNull()
    expect(lastSignInOf(rows, 'nobody', 'hrms')).toBeNull()
  })
})
