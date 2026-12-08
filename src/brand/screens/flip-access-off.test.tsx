import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

/* -----------------------------------------------------------------------------
   Flip access off the Design line (rollout `flipAccess` is ['design']): Dev
   handoff's and Tester's All policies is the page it was. No Access view; in
   the full edition the head's switch is still Table · Coverage view.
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

describe('flip access, off the Design line', { timeout: 60000 }, () => {
  it('is Design only', async () => {
    const { on, lines } = await load('tester')
    expect(on).toBe(false)
    expect(lines).toEqual(['design'])
  })

  it.each(['handoff', 'tester'] as const)('draws no Access view on %s', async (line) => {
    const { html } = await load(line)
    expect(html).not.toContain('aria-label="Access view"')
    expect(html).not.toContain('class="bfa')
  })

  it('keeps the full edition Table · Coverage view switch on Dev handoff', async () => {
    const { html } = await load('handoff')
    expect(html).toMatch(/role="tablist" aria-label="Policy view">.*?aria-label="Table view".*?aria-label="Coverage view"/)
  })
})
