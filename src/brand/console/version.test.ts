import { afterEach, describe, expect, it, vi } from 'vitest'

import { ROLLOUT } from '../rollout'
import { readConsoleVersion, readFolds, writeFolds } from './version'

/* -----------------------------------------------------------------------------
   The console's Today / Proposed switch and the Proposed rail's folded sections. Design only.
   -------------------------------------------------------------------------- */

afterEach(() => vi.unstubAllGlobals())

const store = (value: string | null) => vi.stubGlobal('localStorage', { getItem: () => value })

describe('the console switch', () => {
  it('rollout is design only', () => {
    expect(ROLLOUT.consoleProposed).toEqual(['design', 'handoff', 'tester'])
  })

  it('reads Today when storage throws', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') } })
    expect(readConsoleVersion()).toBe('today')
  })

  it('reads a stored proposed pick, and anything else as Today', () => {
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'idp.console' ? 'proposed' : null) })
    expect(readConsoleVersion()).toBe('proposed')
    store('nonsense')
    expect(readConsoleVersion()).toBe('today')
  })

  it('reads no folds when storage throws or holds junk', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') } })
    expect(readFolds()).toEqual([])
    store('not json')
    expect(readFolds()).toEqual([])
    store('{"a":1}')
    expect(readFolds()).toEqual([])
  })

  it('folds Automation and Libraries when nothing is stored', () => {
    store(null)
    expect(readFolds()).toEqual(['automation', 'libraries'])
    store('[]')
    expect(readFolds()).toEqual([])
  })

  it('keeps only string ids from the stored folds', () => {
    store('["directory", 3]')
    expect(readFolds()).toEqual(['directory'])
  })

  it('writes folds as JSON, and survives blocked storage', () => {
    const setItem = vi.fn()
    vi.stubGlobal('localStorage', { setItem })
    writeFolds(['branding'])
    expect(setItem).toHaveBeenCalledWith('idp.consoleRail.folds', '["branding"]')
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('blocked') } })
    expect(() => writeFolds(['branding'])).not.toThrow()
  })
})
