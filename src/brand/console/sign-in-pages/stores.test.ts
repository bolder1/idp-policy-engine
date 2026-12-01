import { beforeEach, describe, expect, it, vi } from 'vitest'

async function load() {
  vi.resetModules()
  const stores = await import('./stores')
  const fields = await import('./fields')
  const { brands } = await import('../../admin/seed3-custom')
  return { ...stores, ...fields, brands }
}

beforeEach(() => vi.resetModules())

describe('sign-in page stores', () => {
  it("seeds the default page from today's tenant onboarding", async () => {
    const { readPageExtras } = await load()
    const x = readPageExtras('brand-1')
    expect(x.onboarding.welcomeEmail).toBe(true)
    expect(x.onboarding.activationExpiry).toBe(5)
    expect(x.idpsByGroup).toBe(false)
    expect([x.senderMode, x.headingMode]).toEqual(['default', 'default'])
  })
  it('seeds MO partners with its own sender and heading', async () => {
    const { readPageExtras } = await load()
    expect(readPageExtras('brand-2')).toMatchObject({ senderMode: 'own', headingMode: 'own' })
  })
  it('a new page copies the default page once', async () => {
    const { readPageExtras, writePageExtras } = await load()
    const b1 = () => readPageExtras('brand-1')
    writePageExtras('brand-1', { ...b1(), onboarding: { ...b1().onboarding, otpEmail: true } })
    const fresh = readPageExtras('brand-new')
    expect(fresh.onboarding.otpEmail).toBe(true)
    expect([fresh.senderMode, fresh.headingMode]).toEqual(['default', 'default'])
    writePageExtras('brand-1', { ...b1(), onboarding: { ...b1().onboarding, otpEmail: false } })
    expect(readPageExtras('brand-new').onboarding.otpEmail).toBe(true)
    expect(readPageExtras('brand-new')).toBe(fresh)
  })
  it('seeds the default sender from the default brand', async () => {
    const { readDefaultSender } = await load()
    expect(readDefaultSender()).toEqual({ name: 'MO Identity', email: 'no-reply@mo.com' })
  })
  it('writes the default sender', async () => {
    const { readDefaultSender, writeDefaultSender } = await load()
    writeDefaultSender({ name: 'A', email: 'a@x.com' })
    expect(readDefaultSender()).toEqual({ name: 'A', email: 'a@x.com' })
  })
  it('resolves the sender and heading a page uses', async () => {
    const { brands, readDefaultSender, readPageExtras, senderFor, headingFor } = await load()
    const [mo, partners] = brands.all()
    const def = readDefaultSender()
    expect(senderFor(mo, readPageExtras(mo.id), def)).toEqual({ ...def, source: 'default' })
    expect(senderFor(partners, readPageExtras(partners.id), def)).toEqual({
      name: 'MO Partner Desk',
      email: 'partners@mo.com',
      source: 'page',
    })
    expect(headingFor(partners, readPageExtras(partners.id), 'Sign in to your apps')).toEqual({
      text: partners.labels.appsHeader,
      source: 'page',
    })
    expect(headingFor(mo, readPageExtras(mo.id), 'Sign in to your apps')).toEqual({ text: 'Sign in to your apps', source: 'default' })
    expect(senderFor(mo, { ...readPageExtras(mo.id), senderMode: 'own' }, def).source).toBe('default')
    expect(senderFor(partners, { ...readPageExtras(partners.id), senderMode: 'default' }, def).source).toBe('default')
  })
  it("lists the Registration fields in today's order, with today's labels", async () => {
    const { REGISTRATION_FIELDS } = await load()
    expect(REGISTRATION_FIELDS.map((f) => f.key)).toEqual([
      'allowRegister',
      'idpsByGroup',
      'autoRegistration',
      'welcomeEmail',
      'activationEmail',
      'activationExpiry',
      'inlineRegistration',
      'otpEmail',
      'otpPhone',
      'skipKba',
      'redirectToApp',
      'provisionOnRegister',
      'usernameAlias',
    ])
    const label = (k: string) => REGISTRATION_FIELDS.find((f) => f.key === k)?.label
    expect(label('idpsByGroup')).toBe('Show IdPs based on user groups')
    expect(label('activationExpiry')).toBe('Activation mail expiry time (in days)')
    expect(REGISTRATION_FIELDS.every((f) => f.label !== f.key)).toBe(true)
  })
})
