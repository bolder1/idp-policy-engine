import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../../lines', async (o) => ({ ...(await o<typeof import('../../../../lines')>()), LINE: 'design' }))

import { rowsRead } from '../../../testing/rows-read'
import { type SignInForm } from '../../../testing/sign-in-form'
import { designLib, designTenant } from '../../check-fixture'
import { emptyDraft, forRun, withDefaults } from '../../sign-in-card'
import { rowFacts } from './sign-in-row'

/* Design line (CHECK_TRUTH on): a typed address is said as its place or the
   deny list's word, never the raw IP (Aruna's run line, Tree's top row). */

const TODAY = '2026-10-02'
const t = designTenant()
const lib = designLib(t)

function typed(address: string) {
  const person = t.directory.people.find((p) => p.id === 'u-hr-1')!
  const rows = rowsRead(t.policies, null, 'hrms', lib)
  const base: SignInForm = { ...emptyDraft(TODAY, '09:30'), origin: null, address, personId: person.id, appId: 'hrms' }
  return { form: forRun(withDefaults(base, rows, [], TODAY, '09:30'), rows), rows }
}

describe('rowFacts under CHECK_TRUTH', () => {
  it('never says a typed IP', () => {
    const { form, rows } = typed('203.0.113.66')
    const net = rowFacts(form, rows, { zones: lib.zones }).find((f) => f.field === 'address')!
    expect(net.stated).toBe(true)
    expect(net.value).not.toMatch(/\d+\.\d+\.\d+\.\d+/)
    expect(net.value.length).toBeGreaterThan(0)
  })
})
