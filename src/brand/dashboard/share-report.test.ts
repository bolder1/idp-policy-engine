import { describe, expect, it } from 'vitest'
import { activeBoard, defaultPrefs, duplicateBoard, parseDash, withReport, withShared, type Report } from './model'
import { whenSaid } from './report-words'

/* Round 3 (rollout.ts dashboardShare, dashboardReport): whom a dashboard is shared with and its email report are kept
   on the dashboard, read back as they were saved, and stay with it. */
const weekly: Report = { every: 'week', day: 1, time: '09:00', to: ['u1'], format: 'pdf' }

describe('a dashboard shared and reported', () => {
  const base = defaultPrefs()
  const id = activeBoard(base).id
  const saved = withReport(withShared(base, [{ userId: 'u1', access: 'view' }, { userId: 'u2', access: 'edit' }], id), weekly, id)

  it('reads back as it was saved', () => {
    const back = activeBoard(parseDash(JSON.stringify(saved)))
    expect(back.shared).toEqual([
      { userId: 'u1', access: 'view' },
      { userId: 'u2', access: 'edit' },
    ])
    expect(back.report).toEqual(weekly)
  })

  it('drops what is not a share or a report', () => {
    const raw = JSON.parse(JSON.stringify(saved))
    raw.boards[0].shared.push({ userId: 'u3', access: 'owner' }, 'nobody')
    raw.boards[0].report = { ...weekly, time: '9am' }
    const back = activeBoard(parseDash(JSON.stringify(raw)))
    expect(back.shared?.map((s) => s.userId)).toEqual(['u1', 'u2'])
    expect(back.report).toBeUndefined()
  })

  it('stops sharing and stops the report when they are cleared', () => {
    const cleared = activeBoard(withReport(withShared(saved, [], id), null, id))
    expect(cleared.shared).toBeUndefined()
    expect(cleared.report).toBeUndefined()
  })

  it('does not carry either to a copy', () => {
    const copy = activeBoard(duplicateBoard(saved, id))
    expect(copy.id).not.toBe(id)
    expect(copy.shared).toBeUndefined()
    expect(copy.report).toBeUndefined()
  })

  it('says the schedule in a few words', () => {
    expect(whenSaid(weekly)).toBe('Every Monday at 09:00')
    expect(whenSaid({ every: 'month', day: 22, time: '07:00' })).toBe('On the 22nd of each month at 07:00')
    expect(whenSaid({ every: 'day', day: 1, time: '18:00' })).toBe('Every day at 18:00')
  })
})
