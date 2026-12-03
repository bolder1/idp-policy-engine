import { describe, expect, it, vi } from 'vitest'

/* Policy health tells moved policies apart from the admin's own drafts (rollout.ts healthMovedDrafts). The flag is
   read once at load, so it is mocked before the widget is imported. */
const ON = ['healthMovedDrafts']
vi.mock('../rollout', async (original) => ({ ...(await original<typeof import('../rollout')>()), shows: (change: string) => ON.includes(change) }))

const { renderToStaticMarkup } = await import('react-dom/server')
const { BrandProvider } = await import('../store')
const { Health } = await import('./widgets-activity')
const { TileContext } = await import('./tile-context')
const { WIDGETS } = await import('./catalog')
const tile = { tile: { widget: 'health' as const }, meta: WIDGETS.health, range: '7d' as never, preview: false, patch: () => {} }

describe('Policy health with moved policies', () => {
  it('counts moved policies as a check of their own', () => {
    const html = renderToStaticMarkup(
      <BrandProvider>
        <TileContext.Provider value={tile}>
          <Health />
        </TileContext.Provider>
      </BrandProvider>,
    )
    /* Five checks, not four: the moved policies are a check of their own. The seed has none until the move runs, and a
       static render draws only the rows that need a look, so the browser check reads the moved line itself. */
    expect(html).toContain('of 5 checks need a look')
  })
})
