import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

/* Break-in attempts at the end of the canvas bar, quiet (owner, 7 Dec 2026: "move it"; rollout.ts `breakInLast`). Off
   (no line, as in every other test): first and filled, as the 5 Oct ruling had it. */

const props = {
  view: 'vertical' as const,
  onView: () => {},
  pair: false,
  lenses: <span data-lenses="">lenses</span>,
  breakIn: { holes: true, onPress: () => {} },
  brief: false,
  onBrief: () => {},
  questions: { open: false, onToggle: () => {} },
  fold: { any: false, can: true, onPress: () => {} },
  onBack: null,
  reduced: true,
}

async function barHtml(design: boolean) {
  vi.resetModules()
  if (design) vi.doMock('../../../lines', async (o) => ({ ...((await o()) as object), LINE: 'design' }))
  else vi.doUnmock('../../../lines')
  const { Focus2CanvasBar } = await import('./focus2-canvasbar')
  return renderToStaticMarkup(<Focus2CanvasBar {...(props as unknown as Parameters<typeof Focus2CanvasBar>[0])} />)
}

describe('Break-in attempts in the canvas bar', () => {
  it('Design: beside Questions, before Expand all, as a quiet function with the warning on its mark only', async () => {
    /* 7 Dec 2026 (rollout `simulatorSlim`): Questions and Break-in attempts are the bar's two main functions, side by
       side, and Expand all comes after them. */
    const html = await barHtml(true)
    const at = html.indexOf('data-fn="break-in"')
    expect(at).toBeGreaterThan(html.indexOf('data-fn="questions"'))
    expect(at).toBeLessThan(html.indexOf('data-fn="fold"'))
    expect(at).toBeGreaterThan(html.indexOf('data-lenses'))
    expect(html.match(/data-fn="break-in"/g)).toHaveLength(1)
    expect(html).toContain('f2cb__breakq is-holes')
    expect(html).not.toMatch(/class="f2cb__btn f2cb__break[ "]/)
  }, 30_000)

  it('off: first and filled, as before', async () => {
    const html = await barHtml(false)
    expect(html.indexOf('data-fn="break-in"')).toBeLessThan(html.indexOf('data-lenses'))
    expect(html).toContain('f2cb__break is-holes')
    expect(html).not.toContain('f2cb__breakq')
  }, 30_000)
})
