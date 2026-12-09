/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Line } from './lines'
import { ROLLOUT } from './rollout'

/* Check access v1 and the Simulator ship to Design only (spec 6 Dec, section 3): the six entries resolve on for
   'design' and off for every other line, and so do the constants their modules read once at load. Each line reloads
   the modules.

   The constants live in files the other packages add (board/check-basic.ts, check-view.ts, sim-compare.ts,
   review-sim.ts). A module joins the check as soon as it exists and exports its constant; names.ts is here from the
   start. `MODULES` is found by glob so the test compiles before those files do. */

const ENTRIES = [
  'simulatorName',
  'simulatorViews',
  'simulatorCompare',
  'simulatorReview',
  'simulatorBuilder',
] as const

/** Each constant and the module that reads it once. */
const CONSTANTS = [
  ['./screens/sign-in-tests/names.ts', 'SIMULATOR_NAME'],
  ['./screens/board/check-basic.ts', 'SIMULATOR_BUILDER'],
  ['./screens/sign-in-tests/check-view.ts', 'SIMULATOR_VIEWS'],
  ['./screens/sign-in-tests/sim-compare.ts', 'SIMULATOR_COMPARE'],
  ['./screens/sign-in-tests/review-sim.ts', 'SIMULATOR_REVIEW'],
] as const

const MODULES = import.meta.glob<Record<string, unknown>>([
  './screens/sign-in-tests/names.ts',
  './screens/board/check-basic.ts',
  './screens/sign-in-tests/check-view.ts',
  './screens/sign-in-tests/sim-compare.ts',
  './screens/sign-in-tests/review-sim.ts',
])

async function onLine(line: Line | null) {
  vi.resetModules()
  vi.doMock('./lines', async (o) => ({ ...(await o<typeof import('./lines')>()), LINE: line }))
  const { shows } = await import('./rollout')
  const constants: Record<string, unknown> = {}
  for (const [path, name] of CONSTANTS) {
    const load = MODULES[path]
    if (!load) continue
    const mod = await load()
    if (name in mod) constants[name] = mod[name]
  }
  return { shows, constants }
}

describe('simulator rollout', () => {
  afterEach(() => {
    vi.doUnmock('./lines')
    vi.resetModules()
  })

  it('lists each entry for Design and no other line', () => {
    for (const e of ENTRIES) expect(ROLLOUT[e]).toEqual(['design'])
  })

  it('keeps the builder test panel on every line (owner, 9 Dec 2026 review)', () => {
    expect(ROLLOUT.builderCheckPanel).toEqual(['design', 'handoff', 'tester'])
  })

  it('reads names.ts from the start', async () => {
    const { constants } = await onLine('design')
    expect(constants).toHaveProperty('SIMULATOR_NAME')
  })

  it('shows every entry, and turns on every constant, on Design', async () => {
    const { shows, constants } = await onLine('design')
    for (const e of ENTRIES) expect(shows(e)).toBe(true)
    for (const [name, value] of Object.entries(constants)) expect([name, value]).toEqual([name, true])
  })

  it.each(['handoff', 'tester', null] as const)('shows none of them on %s', async (line) => {
    const { shows, constants } = await onLine(line)
    for (const e of ENTRIES) expect(shows(e)).toBe(false)
    for (const [name, value] of Object.entries(constants)) expect([name, value]).toEqual([name, false])
  })
})
