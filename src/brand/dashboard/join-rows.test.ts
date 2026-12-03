import { describe, expect, it } from 'vitest'
import { COLS, allCells, fromSpecs, joinRows } from './layout'

/* Join with the row below (rollout.ts dashboardCombine): two rows made one when they can share a row. */
describe('joinRows', () => {
  const two = fromSpecs([
    { height: 368, columns: [{ span: 12, cells: [{ widget: 'sign-ins' }] }] },
    { height: 368, columns: [{ span: 12, cells: [{ widget: 'blocked' }] }] },
  ])

  it('puts the lower row beside the upper one, widths adding up to twelve', () => {
    const out = joinRows(two, two[0].id)
    expect(out).not.toBeNull()
    expect(out!).toHaveLength(1)
    expect(out![0].columns.map((c) => c.cells[0].widget)).toEqual(['sign-ins', 'blocked'])
    expect(out![0].columns.reduce((n, c) => n + c.span, 0)).toBe(COLS)
    expect(allCells(out!)).toHaveLength(2)
  })

  it('keeps every other row where it was', () => {
    const three = fromSpecs([
      { height: 176, columns: [{ span: 12, cells: [{ widget: 'sign-ins-total' }] }] },
      { height: 368, columns: [{ span: 12, cells: [{ widget: 'sign-ins' }] }] },
      { height: 368, columns: [{ span: 12, cells: [{ widget: 'blocked' }] }] },
    ])
    const out = joinRows(three, three[1].id)!
    expect(out.map((r) => r.columns.length)).toEqual([1, 2])
    expect(out[0].id).toBe(three[0].id)
  })

  it('refuses rows whose widgets need more than twelve columns between them', () => {
    const wide = fromSpecs([
      { height: 432, columns: [{ span: 12, cells: [{ widget: 'recent-sign-ins' }] }] },
      { height: 368, columns: [{ span: 6, cells: [{ widget: 'provisioning' }] }, { span: 6, cells: [{ widget: 'sign-ins' }] }] },
    ])
    expect(joinRows(wide, wide[0].id)).toBeNull()
  })

  it('has nothing to join on the last row', () => {
    expect(joinRows(two, two[1].id)).toBeNull()
  })
})
