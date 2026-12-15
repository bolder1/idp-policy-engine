import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

/* -----------------------------------------------------------------------------
   Flip access on every line (rollout `flipAccess`, owner's pick 15 Dec 2026; Design only before): Dev handoff's and
   Tester's All policies has the Access view, its switch reading Table · Access.
   -------------------------------------------------------------------------- */

async function load(line: 'handoff' | 'tester') {
  vi.resetModules()
  vi.doMock('../lines', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../lines')>()
    return { ...actual, LINE: line }
  })
  /* The full edition, so the Coverage switch it has always had is drawn and can be read. */
  vi.doMock('../edition', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../edition')>()
    return { ...actual, featuresOf: () => actual.featuresOf('full') }
  })
  const { BrandProvider } = await import('../store')
  const { Policies } = await import('./Policies')
  const { shows, ROLLOUT } = await import('../rollout')
  const html = renderToStaticMarkup(
    <BrandProvider>
      <Policies />
    </BrandProvider>,
  )
  return { html, on: shows('flipAccess'), lines: ROLLOUT.flipAccess }
}

afterEach(() => {
  vi.doUnmock('../lines')
  vi.doUnmock('../edition')
  vi.resetModules()
})

describe('flip access, on every line', { timeout: 60000 }, () => {
  it('is on every line', async () => {
    for (const line of ['handoff', 'tester'] as const) {
      const { on, lines } = await load(line)
      expect(on).toBe(true)
      expect(lines).toEqual(['design', 'handoff', 'tester'])
    }
  })

  it('draws the Access view switch on Dev handoff', async () => {
    const { html } = await load('handoff')
    expect(html).toMatch(/role="tablist" aria-label="Policy view">.*?aria-label="Table view".*?aria-label="Access view"/)
  })
})
