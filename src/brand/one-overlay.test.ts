import { describe, expect, it } from 'vitest'

import { COVERED_ATTR, ONE_OVERLAY, coverAllButTop } from './dialog-chrome'
import chromeSrc from './dialog-chrome.ts?raw'
import kitCss from './kit.css?raw'

/* One pop-up at a time (rollout.ts `oneOverlay`): only the innermost open surface is drawn. The stack itself lives in
   an effect and needs a document, so the marking is run here on stand-in nodes and the wiring is pinned on the source. */
const node = () => {
  const attrs = new Set<string>()
  return {
    attrs,
    setAttribute: (name: string) => void attrs.add(name),
    removeAttribute: (name: string) => void attrs.delete(name),
  }
}
const covered = (n: ReturnType<typeof node>) => n.attrs.has(COVERED_ATTR)

describe('one pop-up at a time', () => {
  it('draws a lone surface', () => {
    const slider = node()
    coverAllButTop([slider], true)
    expect(covered(slider)).toBe(false)
  })

  it('covers the slider while a confirm is open over it, and brings it back when the confirm closes', () => {
    const slider = node()
    const confirm = node()
    coverAllButTop([slider, confirm], true)
    expect(covered(slider)).toBe(true)
    expect(covered(confirm)).toBe(false)
    /* Keep editing: the confirm leaves the stack. */
    coverAllButTop([slider], true)
    expect(covered(slider)).toBe(false)
  })

  it('shows only the latest of three', () => {
    const [a, b, c] = [node(), node(), node()]
    coverAllButTop([a, b, c], true)
    expect([a, b, c].map(covered)).toEqual([true, true, false])
  })

  it('skips a surface that has no panel yet', () => {
    const top = node()
    expect(() => coverAllButTop([null, undefined, top], true)).not.toThrow()
    expect(covered(top)).toBe(false)
  })

  it('marks nothing off the Design line', () => {
    /* No line is open under test, so the flag is off, as it is for Dev handoff and Tester. */
    expect(ONE_OVERLAY).toBe(false)
    const slider = node()
    coverAllButTop([slider, node()])
    expect(covered(slider)).toBe(false)
  })

  it('is synced as a surface opens and, before focus goes back, as one closes', () => {
    const code = chromeSrc.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(code).toMatch(/openDialogs\.push\(me\)\s+panels\.set\(me, panel\)\s+syncCovered\(\)/)
    const close = code.slice(code.indexOf('openDialogs.splice(at, 1)'))
    expect(close.indexOf('syncCovered()')).toBeGreaterThan(-1)
    expect(close.indexOf('syncCovered()')).toBeLessThan(close.indexOf('back.focus('))
  })

  it('hides the covered surface and its own scrim, and keeps it mounted', () => {
    expect(kitCss).toContain('[data-overlay-covered] { visibility: hidden; }')
    expect(kitCss).toContain('.bx-scrim:has(+ .bx-drawer[data-overlay-covered])')
    expect(kitCss).toContain('.bx-scrim--center:has(> [data-overlay-covered])')
    expect(kitCss).not.toMatch(/\[data-overlay-covered\][^{]*\{[^}]*display:\s*none/)
  })
})
