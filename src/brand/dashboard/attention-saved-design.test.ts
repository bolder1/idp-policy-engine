import { describe, expect, it, vi } from 'vitest'

/* The same read on the Design line, where rollout.ts attentionOnSaved shows. */
vi.mock('../lines', async (original) => ({ ...(await original<typeof import('../lines')>()), LINE: 'design' }))

const { shows } = await import('../rollout')
const { hasWidget, fromSpecs } = await import('./layout')
const { defaultPrefs, parseDash } = await import('./model')

describe('Needs attention on saved boards, on Design', () => {
  it('reaches a board saved from the Overview before the strip, under Migration', () => {
    expect(shows('attentionOnSaved')).toBe(true)
    const { attention: _done, ...d } = defaultPrefs()
    const rows = fromSpecs([
      { height: 112, columns: [{ span: 12, cells: [{ widget: 'migration' }] }] },
      { height: 160, columns: [{ span: 12, cells: [{ widget: 'mfa' }] }] },
    ])
    const p = parseDash(JSON.stringify({ ...d, boards: [{ id: 'o', name: 'Overview', from: 'overview', theme: 'mono', rows }], active: 'o' }))
    expect(p.boards[0].rows.map((r) => r.columns[0].cells[0].widget)).toEqual(['migration', 'attention', 'mfa'])
    expect(p.attention).toBe(true)
  })
  it('starts a fresh visit marked, its Overview already holding the strip', () => {
    const p = defaultPrefs()
    expect(p.attention).toBe(true)
    expect(hasWidget(p.boards[0].rows, 'attention')).toBe(true)
  })
})
