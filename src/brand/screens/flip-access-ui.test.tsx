/// <reference types="vite/client" />
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import flipSrc from './FlipAccess.tsx?raw'
import flipCss from './flip-access.css?raw'
import policiesSrc from './Policies.tsx?raw'

/* -----------------------------------------------------------------------------
   Flip access on the Design line (rollout `flipAccess`, owner 7 Dec 2026): the
   All policies head's switch reads Table · Access whatever the edition, and the
   view is its own, in the library page's words, never the simulator's.
   Static markup, so nothing is pressed.
   -------------------------------------------------------------------------- */

vi.mock('../lines', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lines')>()
  return { ...actual, LINE: 'design' }
})

const { BrandProvider } = await import('../store')
const { Policies } = await import('./Policies')
const { FlipAccess } = await import('./FlipAccess')
const { shows } = await import('../rollout')

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')

describe('flip access, Design', { timeout: 60000 }, () => {
  it('is on for Design', () => {
    expect(shows('flipAccess')).toBe(true)
  })

  it('offers Table and Access in the head, whatever the edition', () => {
    const html = renderToStaticMarkup(
      <BrandProvider>
        <Policies />
      </BrandProvider>,
    )
    expect(html).toContain('aria-label="Access view"')
    expect(html).not.toContain('aria-label="Coverage view"')
    expect(policiesSrc).toContain("const FLIP_ACCESS: boolean = shows('flipAccess')")
  })

  it('shows All applications only: the matrix, no By application, no orange button, none of the simulator words', () => {
    const html = renderToStaticMarkup(
      <BrandProvider>
        <FlipAccess onNew={() => {}} />
      </BrandProvider>,
    )
    const said = text(html)
    expect(html).toContain('bcov')
    expect(flipSrc).toContain('const BY_APPLICATION: boolean = false')
    expect(said).not.toContain('By application')
    expect(html).not.toContain('Access by')
    expect(html).not.toContain('bx-btn--brand')
    for (const banned of [/Simulat/i, /Test sign-in/i, /Run/, /Steps/, /Brief/, /AI/, /assistant/i, /log ?in/i, /gauntlet/i, /blast radius/i, /rehears/i]) {
      expect(`${banned}: ${banned.test(said)}`).toBe(`${banned}: false`)
    }
  })

  it('animates with Motion props, honours reduced motion, and puts no transform on a motion element', () => {
    expect(flipSrc).toContain('useReducedMotion()')
    expect(flipSrc).toMatch(/duration: reduce \? 0 :/)
    expect(flipSrc).not.toMatch(/transform/)
    expect(flipCss).not.toMatch(/transform/)
    /* Scoped: every rule in the sheet is a `.bfa` class. */
    const selectors = flipCss.replace(/\/\*[\s\S]*?\*\//g, '').match(/^[^{}@]+(?=\{)/gm) ?? []
    for (const s of selectors) for (const part of s.split(',')) expect(part.trim()).toMatch(/^\.bfa/)
    /* Tokens only: no raw colour or px size beyond a 1px hairline and the page bar's own 3px focus halo. */
    expect(flipCss.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/#[0-9a-f]{3,6}\b/i)
    const sizes = flipCss
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/1px solid/g, '')
      .replace(/box-shadow: 0 0 0 3px var\(--focus-halo\)/g, '')
    expect(sizes).not.toMatch(/\d+px/)
  })
})
