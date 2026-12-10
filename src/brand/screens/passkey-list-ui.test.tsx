import { describe, expect, it, vi } from 'vitest'

/* The FIDO2 / Passkey card on the CAC Card pattern (rollout.ts `passkeySlider`, every line since 10 Dec). The flag is read once at
   load, so it is mocked before the card is imported. Static markup only: the Passkeys slider (its list, Add passkey,
   Save back to the list) is a portal and is checked in the browser. */
const ON = ['passkeySlider', 'passkeyTiles']
vi.mock('../rollout', async (original) => ({ ...(await original<typeof import('../rollout')>()), shows: (change: string) => ON.includes(change) }))

const { renderToStaticMarkup } = await import('react-dom/server')
const { BrandProvider } = await import('../store')
const { methodById } = await import('../methods')
const { UserMethodCard } = await import('./user-config')

const card = (open: boolean) =>
  renderToStaticMarkup(
    <BrandProvider>
      <UserMethodCard
        m={methodById('fido2')!}
        enrolled={false}
        ready={false}
        isActive={false}
        open={open}
        onOpen={() => {}}
        onCancel={() => {}}
        onActivate={() => {}}
        draft={{}}
        onDraft={() => {}}
        onSave={() => {}}
        questions={0}
      />
    </BrandProvider>,
  )

describe('Passkeys on the CAC Card pattern', () => {
  it('starts with Configure on the card', () => {
    expect(card(false)).toContain('Configure')
  })

  it('never opens a form inside the card: the slider holds it', () => {
    const html = card(true)
    expect(html).not.toContain('bmu__form')
    expect(html).not.toContain('is-open')
    expect(html).not.toContain('Platform authenticators')
  })
})
