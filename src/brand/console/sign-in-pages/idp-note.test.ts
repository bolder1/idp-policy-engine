/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'

import pageSrc from '../../admin/idp-page.tsx?raw'
import { groupMappingNote } from '../../admin/idp-notes'

/* The IdP form's group note names where the setting lives: Settings on Today, the sign-in page's Registration tab in Proposed. */

describe('the group-based IdP mapping note', () => {
  it('the group note points to the sign-in page in Proposed', () => {
    expect(groupMappingNote(true)).toContain('Turn on Show IdPs based on user groups on the sign-in page’s Registration tab first.')
    expect(groupMappingNote(true)).not.toContain('in Settings')
  })

  it('keeps Today’s copy', () => {
    expect(groupMappingNote(false)).toBe(
      'Turn on Show IdPs based on user groups in Settings first. In the discovery flow, a user in a mapped group picks the identity provider from a list, which shows this IdP only when Show IdP to users is on.',
    )
  })

  it('is drawn from that note, gated on the Proposed console', () => {
    expect(pageSrc).toContain('groupMappingNote(proposed)')
    expect(pageSrc).toMatch(/const proposed = PROPOSED_PAGES && consoleVersion === 'proposed'/)
    expect(pageSrc).not.toContain('Turn on Show IdPs')
  })
})
