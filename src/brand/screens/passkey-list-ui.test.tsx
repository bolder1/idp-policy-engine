import { describe, expect, it, vi } from 'vitest'

/* The FIDO2 / Passkey card as a list on the CAC Card pattern (rollout.ts `passkeyList`, every line since 10 Dec). The flag is read
   once at load, so it is mocked before the card is imported. Static markup only: Add passkey, the wait and Add another
   are checked in the browser. */
const ON = ['passkeyList', 'passkeyTiles']
vi.mock('../rollout', async (original) => ({ ...(await original<typeof import('../rollout')>()), shows: (change: string) => ON.includes(change) }))

const { renderToStaticMarkup } = await import('react-dom/server')
const { BrandProvider } = await import('../store')
const { EnrolForm } = await import('./user-config')

const card = () =>
  renderToStaticMarkup(
    <BrandProvider>
      <EnrolForm shape={{ kind: 'passkey' } as never} draft={{}} onDraft={() => {}} questions={0} onCancel={() => {}} onSave={() => {}} methodId="fido2" />
    </BrandProvider>,
  )

describe('Passkeys as a list', () => {
  it('opens on the list, empty, with Add passkey as the one orange button', () => {
    const html = card()
    expect(html).toContain('No passkeys yet')
    expect(html).toContain('Add passkey')
    expect(html.match(/bx-btn--brand/g) ?? []).toHaveLength(1)
  })

  it('no longer opens on the authenticator tiles or the device table', () => {
    const html = card()
    expect(html).not.toContain('Platform authenticators')
    expect(html).not.toContain('bmu__pktable')
  })
})
