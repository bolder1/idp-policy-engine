import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'tester' }))

import { showcaseTenant } from '../../fixtures'
import { ROLLOUT } from '../../rollout'
import { BrandProvider } from '../../store'
import { TestingSessionProvider } from '../testing/session'
import { CheckBasicPanel } from './CheckBasicPanel'
import { BUILDER_CHECK_PANEL, CHECK_ON_BOARD } from './check-basic'

/* Test sign-in on the board is Design only (rollout.ts `checkOnBoard`): on the other lines the flag is off, and Test
   sign-in keeps what those lines already have. */

const t = showcaseTenant()
const aws = t.policies.find((p) => p.id === 'sc-aws-engineering')!
const noop = () => {}

describe('Test sign-in on the board, other lines', () => {
  it('ships to Design only', () => {
    expect(ROLLOUT.checkOnBoard).toEqual(['design'])
  })

  it('is off on the Tester line', () => {
    expect(CHECK_ON_BOARD).toBe(false)
  })

  it('leaves the side panel as it was where the panel itself is on', () => {
    /* The v1 panel is Design only too, so on this line neither is on: Test sign-in keeps the line's own canvas run. */
    expect(BUILDER_CHECK_PANEL).toBe(false)
    const html = renderToStaticMarkup(
      <BrandProvider>
        <TestingSessionProvider>
          <CheckBasicPanel saved={aws} draft={aws} kept={{ current: null }} onClose={noop} />
        </TestingSessionProvider>
      </BrandProvider>,
    )
    expect(html).not.toContain('bcr')
  })
})
