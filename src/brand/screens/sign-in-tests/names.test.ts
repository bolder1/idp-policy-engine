import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Line } from '../../lines'

/* The testing surface's names by line (6 Dec 2026, Simulator): every signed-in line reads Simulator and the two doors
   (Design only until 9 Dec, then every line on the owner's word); the sign-in screen reads what it read before. Each line reloads names.ts, which reads its line once. */

async function namesOn(line: Line | null) {
  vi.resetModules()
  vi.doMock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: line }))
  return import('./names')
}

describe('the testing surface names', () => {
  afterEach(() => {
    vi.doUnmock('../../lines')
    vi.resetModules()
  })

  it.each(['design', 'handoff', 'tester'] as const)('calls the page Sign-in simulator on %s, with a door that carries nothing and one that carries a sign-in', async (line) => {
    /* 7 Dec 2026 (rollout `signInSimulator`): "what simulator" answered in the name; the verb is Simulate sign-in. */
    const n = await namesOn(line)
    expect(n.SIMULATOR_NAME).toBe(true)
    expect(n.SIGN_IN_SIMULATOR).toBe(true)
    expect(n.ACCESS_CHECKS).toBe('Sign-in simulator')
    expect(n.SIMULATOR_OPEN).toBe('Simulate a sign-in')
    expect(n.SIMULATOR_DOOR).toBe('Open in sign-in simulator')
    expect(n.ACCESS_CHECK).toBe('Simulate sign-in')
    expect(n.CHECK_EXIT).toBe('Exit simulation')
  })

  it.each([null] as const)('keeps Access checks and Check access on %s (the sign-in screen)', async (line) => {
    const n = await namesOn(line)
    expect(n.SIMULATOR_NAME).toBe(false)
    expect(n.ACCESS_CHECKS).toBe('Access checks')
    expect(n.SIMULATOR_OPEN).toBe('Check access')
    expect(n.SIMULATOR_DOOR).toBe('Check access')
    expect(n.ACCESS_CHECK).toBe('Check access')
    expect(n.SIMULATOR).toBe('Simulator')
  })
})
