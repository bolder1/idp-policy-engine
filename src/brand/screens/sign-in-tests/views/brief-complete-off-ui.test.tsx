import { afterEach, describe, expect, it, vi } from 'vitest'

/* The complete Brief view: Design only until 9 Dec 2026, then every line on the owner's word ("they want all the changes"). This file
   held the old look the other lines kept; there is no such line now, so it holds that the entry reaches them. */

async function on(line: 'handoff' | 'tester') {
  vi.resetModules()
  vi.doMock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: line }))
  const { shows, ROLLOUT } = await import('../../../rollout')
  return { on: shows('briefComplete'), lines: ROLLOUT.briefComplete }
}

afterEach(() => {
  vi.doUnmock('../../../lines')
  vi.resetModules()
})

describe('briefComplete on every line', () => {
  it.each(['handoff', 'tester'] as const)('is on for %s', async (line) => {
    const r = await on(line)
    expect(r.on).toBe(true)
    expect(r.lines).toEqual(['design', 'handoff', 'tester'])
  })
})
