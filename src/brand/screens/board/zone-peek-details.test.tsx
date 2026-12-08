import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { BrandProvider, useBrand } from '../../store'
import { CondPeek } from './card-peek-content'
import { PeekInspectCtx } from './peek-inspect'

/* Check access v3 (board-run.tsx, CHECK_PHASES, round 2 of 5 Dec): a zone's peek on the run's canvas has a Details press
   into the page's inspector. Only where the run hands the inspector down; the builder's peek is as it was. */

function ZonePeek({ count }: { count: number }) {
  const { zones } = useBrand()
  return <CondPeek c={{ id: 'c1', typeId: 'zone', operator: 'in zone', values: zones.slice(0, count).map((z) => z.id) }} />
}
const render = (count: number, inspect: ((id: string) => void) | null) =>
  renderToStaticMarkup(
    <BrandProvider>
      <PeekInspectCtx.Provider value={inspect}>
        <ZonePeek count={count} />
      </PeekInspectCtx.Provider>
    </BrandProvider>,
  )
const presses = (html: string) => [...html.matchAll(/<button[^>]*>(?:(?!<\/button>).)*<\/button>/g)].map((m) => m[0].replace(/<[^>]+>/g, '').trim())

describe('the zone peek on Check access v3', () => {
  it('has one Details press where the run hands down the inspector', () => {
    expect(presses(render(1, () => {}))).toContain('Details')
  })
  it('names each zone on its press when the condition names several', () => {
    const html = render(2, () => {})
    expect(presses(html).filter((p) => p.endsWith(' details'))).toHaveLength(2)
  })
  it('has no press without an inspector (the builder, the other lines)', () => {
    const html = render(1, null)
    expect(presses(html)).not.toContain('Details')
    expect(html).not.toContain(' details<')
  })
})
