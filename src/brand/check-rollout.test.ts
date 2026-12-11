import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Line } from './lines'
import { ROLLOUT } from './rollout'

/* Check access v2 shipped to Design only (spec 5 Dec, section 6): checkPhases and checkCases still resolve on for
   'design' and off for every other line, and so do the constants their modules read once at load. checkTruth went to
   every line on the owner's pick, 11 Dec 2026 (Test sign-in's platform rows need it). Each line reloads the modules. */

const ENTRIES = ['checkPhases', 'checkCases'] as const

async function onLine(line: Line | null) {
  vi.resetModules()
  vi.doMock('./lines', async (o) => ({ ...(await o<typeof import('./lines')>()), LINE: line }))
  const { shows } = await import('./rollout')
  const { CHECK_TRUTH } = await import('./check-truth')
  const { CHECK_CASES_ON } = await import('./screens/sign-in-tests/check-cases')
  const { CHECK_PHASES } = await import('./screens/sign-in-tests/check-phase')
  return { shows, constants: { CHECK_PHASES, CHECK_TRUTH, CHECK_CASES_ON } }
}

describe('check access v2 rollout', () => {
  afterEach(() => {
    vi.doUnmock('./lines')
    vi.resetModules()
  })

  it('lists each entry for Design and no other line', () => {
    for (const e of ENTRIES) expect(ROLLOUT[e]).toEqual(['design'])
  })

  it('lists checkTruth for every line', () => {
    expect(ROLLOUT.checkTruth).toEqual(['design', 'handoff', 'tester'])
  })

  it('shows every entry, and turns on every constant, on Design', async () => {
    const { shows, constants } = await onLine('design')
    for (const e of ENTRIES) expect(shows(e)).toBe(true)
    expect(constants).toEqual({ CHECK_PHASES: true, CHECK_TRUTH: true, CHECK_CASES_ON: true })
  })

  it.each(['handoff', 'tester'] as const)('shows none of them on %s', async (line) => {
    const { shows, constants } = await onLine(line)
    for (const e of ENTRIES) expect(shows(e)).toBe(false)
    expect(constants).toEqual({ CHECK_PHASES: false, CHECK_TRUTH: true, CHECK_CASES_ON: false })
  })

  it('shows none of them before sign-in (no line)', async () => {
    const { shows, constants } = await onLine(null)
    for (const e of ENTRIES) expect(shows(e)).toBe(false)
    expect(constants).toEqual({ CHECK_PHASES: false, CHECK_TRUTH: false, CHECK_CASES_ON: false })
  })
})
