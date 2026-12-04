import { describe, expect, it } from 'vitest'
import { shows } from '../rollout'
import { fromSpecs, hasWidget, removeCell, allCells, type Row, type RowSpec } from './layout'
import { defaultPrefs, parseDash, withAttention, type Board, type DashPrefs } from './model'

/* rollout.ts attentionOnSaved: Needs attention reaches a board saved from the Overview before the strip shipped, once. */

const strip = (widget: 'migration' | 'mfa' | 'sign-ins'): RowSpec => ({ height: 112, columns: [{ span: 12, cells: [{ widget }] }] })
const board = (id: string, from: string | undefined, ...rows: RowSpec[]): Board => ({ id, name: id, rows: fromSpecs(rows), theme: 'mono', ...(from ? { from } : {}) })
const prefs = (...boards: Board[]): DashPrefs => {
  const { attention: _done, ...d } = defaultPrefs()
  return { ...d, boards, active: boards[0].id }
}
const widgets = (rows: readonly Row[]) => rows.map((r) => r.columns.flatMap((c) => c.cells.map((x) => x.widget)).join('+'))

describe('Needs attention on saved boards', () => {
  it('goes under Migration on a board made from the Overview', () => {
    const p = withAttention(prefs(board('o', 'overview', strip('migration'), strip('mfa'), strip('sign-ins'))))
    expect(widgets(p.boards[0].rows)).toEqual(['migration', 'attention', 'mfa', 'sign-ins'])
    expect(p.attention).toBe(true)
  })
  it('goes first when the board has no Migration', () => {
    const p = withAttention(prefs(board('o', 'overview', strip('mfa'), strip('sign-ins'))))
    expect(widgets(p.boards[0].rows)[0]).toBe('attention')
  })
  it('leaves boards from other layouts, and a board that already has it, as they are', () => {
    const other = board('s', 'security', strip('migration'), strip('mfa'))
    const blank = board('b', undefined, strip('mfa'))
    const has = withAttention(prefs(board('o', 'overview', strip('migration')))).boards[0]
    const p = withAttention(prefs(other, blank, has))
    expect(p.boards[0]).toBe(other)
    expect(p.boards[1]).toBe(blank)
    expect(p.boards[2]).toBe(has)
  })
  it('comes once: taken off, it stays off', () => {
    const p = withAttention(prefs(board('o', 'overview', strip('migration'), strip('mfa'))))
    const id = allCells(p.boards[0].rows).find((c) => c.widget === 'attention')!.id
    const off = { ...p, boards: [{ ...p.boards[0], rows: removeCell(p.boards[0].rows, id) }] }
    const again = withAttention(off)
    expect(again).toBe(off)
    expect(hasWidget(again.boards[0].rows, 'attention')).toBe(false)
  })
  it('is read back where the line has it, and the mark is kept', () => {
    const saved = prefs(board('o', 'overview', strip('migration'), strip('mfa')))
    const p = parseDash(JSON.stringify(saved))
    const on = shows('attentionOnSaved') && shows('dashboardAttention')
    expect(hasWidget(p.boards[0].rows, 'attention')).toBe(on)
    expect(p.attention === true).toBe(on)
    const marked = parseDash(JSON.stringify({ ...saved, attention: true }))
    expect(hasWidget(marked.boards[0].rows, 'attention')).toBe(false)
    expect(marked.attention).toBe(true)
  })
})
