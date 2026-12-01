import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

/* Proposed Custom providers and email templates (spec 2026-11-28-console-round2b-sign-in-pages, 4.2): the default
   sender sits on the Email tab above the gateway choice, and a template's From reads it. Static markup, with the
   Design line and the version mocked after a module reset. */

async function load(version: 'today' | 'proposed', tips = false) {
  vi.resetModules()
  vi.doUnmock('../../kit')
  vi.doUnmock('../../lines')
  vi.doUnmock('../version')
  vi.doMock('../../lines', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../lines')>()
    return { ...actual, LINE: 'design' }
  })
  vi.doMock('../version', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../version')>()
    return { ...actual, useConsoleVersion: () => [version, () => {}] }
  })
  /* A tip's words show only on hover, so a test that reads them draws the tip as text. */
  if (tips) {
    vi.doMock('../../kit', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../../kit')>()
      return { ...actual, TipDot: ({ text, label }: { text: ReactNode; label?: string }) => <i data-tip={label}>{text}</i> }
    })
  }
  const { BrandProvider } = await import('../../store')
  const draw = (node: ReactNode) => renderToStaticMarkup(<BrandProvider>{node}</BrandProvider>)
  return { draw }
}

afterEach(() => {
  vi.doUnmock('../../kit')
  vi.doUnmock('../../lines')
  vi.doUnmock('../version')
  vi.resetModules()
})

describe('providers and templates', { timeout: 60000 }, () => {
  it("today's providers page is unchanged", async () => {
    const { draw } = await load('today')
    const { CustomProvidersPage } = await import('../../admin/providers-page')
    expect(draw(<CustomProvidersPage />)).toMatchInlineSnapshot(`"<div class="bpage badm"><header class="bpage__head"><div class="bpage__headrow"><div class="bpage__title"><h1>Custom providers</h1></div></div></header><div class="bx-tabs bx-tabs--line badm__tabs" role="tablist" aria-label="Channels"><button id="_R_2_-email" role="tab" type="button" aria-selected="true" tabindex="0" class="bx-tabs__tab is-on"><span class="bx-tabs__bg"></span><span class="bx-tabs__label">Email</span></button><button id="_R_2_-sms" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">SMS</span></button><button id="_R_2_-whatsapp" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">WhatsApp</span></button></div><div class="badm-cus__split"><div class="bmc__fields" data-footer-edge="true"><h2 class="badm-cus__heading">Email gateway configuration</h2><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Email gateway</span></div><div class="bmc__control"><div class="bb__seg bb__seg--block" role="radiogroup" aria-label="Email gateway"><button type="button" role="radio" aria-checked="true" tabindex="0" class="is-on">Use miniOrange gateway</button><button type="button" role="radio" aria-checked="false" tabindex="-1" class="">Use custom gateway</button></div></div></div><div class="badm-cus__managed"><h3>miniOrange managed gateway <span class="bx-badge bx-badge--positive"><span class="bx-badge__label">Active</span></span></h3><p>Your emails are delivered through miniOrange’s pre-configured email infrastructure. No setup is required.</p></div></div><aside class="badm-cus__aside"></aside></div></div>"`)
  })

  it("today's custom email gateway is unchanged", async () => {
    const { draw } = await load('today')
    const { providers } = await import('../../admin/seed3-custom')
    const { CustomProvidersPage } = await import('../../admin/providers-page')
    providers.set({ ...providers.get(), email: { ...providers.get().email, gateway: 'custom', secondaryOn: true } })
    expect(draw(<CustomProvidersPage />)).toMatchInlineSnapshot(`"<div class="bpage badm"><header class="bpage__head"><div class="bpage__headrow"><div class="bpage__title"><h1>Custom providers</h1></div></div></header><div class="bx-tabs bx-tabs--line badm__tabs" role="tablist" aria-label="Channels"><button id="_R_2_-email" role="tab" type="button" aria-selected="true" tabindex="0" class="bx-tabs__tab is-on"><span class="bx-tabs__bg"></span><span class="bx-tabs__label">Email</span></button><button id="_R_2_-sms" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">SMS</span></button><button id="_R_2_-whatsapp" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">WhatsApp</span></button></div><div class="badm-cus__split"><div class="bmc__fields" data-footer-edge="true"><h2 class="badm-cus__heading">Email gateway configuration</h2><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Email gateway</span></div><div class="bmc__control"><div class="bb__seg bb__seg--block" role="radiogroup" aria-label="Email gateway"><button type="button" role="radio" aria-checked="false" tabindex="-1" class="">Use miniOrange gateway</button><button type="button" role="radio" aria-checked="true" tabindex="0" class="is-on">Use custom gateway</button></div></div></div><section class="badm-cus__section"><h2 class="badm-cus__heading">Primary email server</h2><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Auth type</span></div><div class="bmc__control"><span class="bx-picker is-fill"><button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Auth type" class="bx-picker__trigger bx-picker__trigger--md   "><span class="bx-picker__value">Basic</span><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button></span></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_stb_">Host name<b aria-hidden="true">*</b></label><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Host name"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><input id="_R_stb_" type="text" placeholder="Host name" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_14tb_">Port number<b aria-hidden="true">*</b></label><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Port number"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><input id="_R_14tb_" type="text" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_1ctb_">Username<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_1ctb_" type="text" placeholder="SMTP username" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_1ktb_">Password<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_1ktb_" type="password" placeholder="SMTP password" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Encryption type<b aria-hidden="true">*</b></span></div><div class="bmc__control"><span class="bx-picker is-fill"><button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Encryption type" class="bx-picker__trigger bx-picker__trigger--md  is-empty "><span class="bx-picker__value">Select encryption type</span><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button></span></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_24tb_">Sender email<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_24tb_" type="email" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_2ctb_">Sender name<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_2ctb_" type="text" aria-required="true" value=""/></div></div></section><section class="badm-cus__section"><div class="bmc__field is-toggle"><div class="bmc__label"><span class="bdt__label">Add secondary server</span></div><div class="bmc__control"><button type="button" role="switch" aria-checked="true" aria-label="Add secondary server" class="bx-toggle bx-toggle--md is-on"><span class="bx-toggle__knob" style="transform:translateX(20px)"></span></button></div></div><h2 class="badm-cus__heading">Secondary email server</h2><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Auth type</span></div><div class="bmc__control"><span class="bx-picker is-fill"><button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Auth type" class="bx-picker__trigger bx-picker__trigger--md   "><span class="bx-picker__value">Basic</span><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button></span></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_3ldb_">Host name<b aria-hidden="true">*</b></label><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Host name"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><input id="_R_3ldb_" type="text" placeholder="Host name" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_4ldb_">Port number<b aria-hidden="true">*</b></label><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Port number"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><input id="_R_4ldb_" type="text" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_5ldb_">Username<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_5ldb_" type="text" placeholder="SMTP username" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_6ldb_">Password<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_6ldb_" type="password" placeholder="SMTP password" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Encryption type<b aria-hidden="true">*</b></span></div><div class="bmc__control"><span class="bx-picker is-fill"><button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Encryption type" class="bx-picker__trigger bx-picker__trigger--md  is-empty "><span class="bx-picker__value">Select encryption type</span><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button></span></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_8ldb_">Sender email<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_8ldb_" type="email" aria-required="true" value=""/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_9ldb_">Sender name<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_9ldb_" type="text" aria-required="true" value=""/></div></div></section><div class="badm-cus__actions"><button type="button" class="bx-btn bx-btn--neutral bx-btn--md ">Test configuration</button></div></div><aside class="badm-cus__aside"><div class="bx-note" role="note" aria-labelledby="_R_1j_-title"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info bx-note__mark" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg><div class="bx-note__main"><div class="bx-note__head"><div class="bx-note__text"><h3 id="_R_1j_-title" class="bx-note__title">Firewall</h3><div class="bx-note__body">If your SMTP or email servers are behind a firewall, open the right ports and allow inbound connections from our IP addresses. Contact us to get them. Use Test configuration to test the connection after saving.</div></div></div></div></div></aside></div></div>"`)
  })

  it('default sender sits above the gateway choice', async () => {
    const { draw } = await load('proposed')
    const { CustomProvidersPage } = await import('../../admin/providers-page')
    const html = draw(<CustomProvidersPage />)
    expect(html).toContain('Default sender')
    expect(html.indexOf('Default sender')).toBeLessThan(html.indexOf('Use miniOrange gateway'))
    expect(html).toContain('data-setting="defaultSenderName"')
    expect(html).toContain('data-setting="defaultSenderEmail"')
    expect(html).toContain('value="MO Identity"')
  })

  it('primary server draws no sender in Proposed', async () => {
    const { draw } = await load('proposed')
    const { providers } = await import('../../admin/seed3-custom')
    const { CustomProvidersPage } = await import('../../admin/providers-page')
    providers.set({ ...providers.get(), email: { ...providers.get().email, gateway: 'custom', secondaryOn: true } })
    const html = draw(<CustomProvidersPage />)
    const [before, rest] = html.split('Primary email server')
    const [primary, secondary] = rest.split('Secondary email server')
    const label = (h: string, name: string) => (h.match(new RegExp(`<label[^>]*>${name}`, 'g')) ?? []).length
    expect([label(before, 'Sender name'), label(before, 'Sender email')]).toEqual([1, 1])
    expect([label(primary, 'Sender name'), label(primary, 'Sender email')]).toEqual([0, 0])
    expect([label(secondary, 'Sender name'), label(secondary, 'Sender email')]).toEqual([1, 1])
  })

  it('default sender survives a gateway switch', async () => {
    await load('proposed')
    const { switchGateway } = await import('../../admin/providers-errors')
    const { providers } = await import('../../admin/seed3-custom')
    const sender = { name: 'Acme', email: 'no-reply@acme.com' }
    const next = switchGateway({ providers: providers.get(), sender }, 'custom')
    expect(next.sender).toEqual(sender)
    expect(next.providers.email.gateway).toBe('custom')
  })

  it('custom primary saves without sender errors', async () => {
    await load('proposed')
    const { channelErrors } = await import('../../admin/providers-errors')
    const { providers } = await import('../../admin/seed3-custom')
    const d = { ...providers.get(), email: { ...providers.get().email, gateway: 'custom' as const, secondaryOn: true } }
    const proposed = channelErrors(d, 'email', true)
    expect(Object.keys(proposed)).not.toContain('p.senderEmail')
    expect(Object.keys(proposed)).not.toContain('p.senderName')
    expect(proposed['s.senderEmail']).toBe('Enter the sender email.')
    const today = channelErrors(d, 'email', false)
    expect(today['p.senderEmail']).toBe('Enter the sender email.')
    expect(today['p.senderName']).toBe('Enter the sender name.')
  })

  /* Round 2b final review, important 1.4: after a flip mid-edit, Today's save bar never closed, since its Save does not
     write the sender. */
  it('counts the sender as unsaved in Proposed only', async () => {
    await load('today')
    const { draftDirty } = await import('../../admin/providers-errors')
    const { providers } = await import('../../admin/seed3-custom')
    const saved = { providers: providers.get(), sender: { name: 'MO Identity', email: 'no-reply@mo.com' } }
    const senderOnly = { ...saved, sender: { name: 'Edited', email: 'no-reply@mo.com' } }
    expect(draftDirty(senderOnly, saved, false)).toBe(false)
    expect(draftDirty(senderOnly, saved, true)).toBe(true)
    const gateway = { ...saved, providers: { ...saved.providers, email: { ...saved.providers.email, gateway: 'custom' as const } } }
    expect(draftDirty(gateway, saved, false)).toBe(true)
    expect(draftDirty(saved, saved, true)).toBe(false)
  })

  it('default sender asks for both values', async () => {
    await load('proposed')
    const { channelErrors } = await import('../../admin/providers-errors')
    const { providers } = await import('../../admin/seed3-custom')
    const e = channelErrors(providers.get(), 'email', true, { name: ' ', email: 'nope' })
    expect(e.defaultSenderName).toBe('Enter the sender name.')
    expect(e.defaultSenderEmail).toBe('Enter the sender email.')
    expect(Object.values(channelErrors(providers.get(), 'email', true, { name: 'A', email: 'a@b.co' })).some(Boolean)).toBe(false)
  })

  it('template From shows the default sender', async () => {
    const { draw } = await load('proposed', true)
    const { emailTemplates } = await import('../../admin/seed3-custom')
    const { EmailEditor } = await import('../../admin/templates-page')
    const welcome = emailTemplates.all().find((t) => t.id === 'welcome')!
    const html = draw(<EmailEditor template={welcome} onBack={() => {}} />).replaceAll('&#x27;', "'")
    expect(html).toContain('value="MO Identity"')
    expect(html).toMatch(/<input[^>]*readOnly=""[^>]*value="MO Identity"/)
    expect(html).toContain('<i data-tip="About From">The default sender’s name. A sign-in page with its own sender uses that page’s name.</i>')
    expect(html).toContain('From MO Identity')
    /* It follows the default sender, not a copy of today's name. */
    const { writeDefaultSender } = await import('./stores')
    writeDefaultSender({ name: 'Acme Auth', email: 'auth@acme.com' })
    const changed = draw(<EmailEditor template={welcome} onBack={() => {}} />)
    expect(changed).toMatch(/<input[^>]*readOnly=""[^>]*value="Acme Auth"/)
    expect(changed).toContain('From Acme Auth')
  })

  it("today's template From has no tip", async () => {
    const { draw } = await load('today', true)
    const { emailTemplates } = await import('../../admin/seed3-custom')
    const { EmailEditor } = await import('../../admin/templates-page')
    const welcome = emailTemplates.all().find((t) => t.id === 'welcome')!
    expect(draw(<EmailEditor template={welcome} onBack={() => {}} />)).not.toContain('data-tip="About From"')
  })

  it('a customized template keeps its own From', async () => {
    const { draw } = await load('proposed', true)
    const { emailTemplates } = await import('../../admin/seed3-custom')
    const { EmailEditor } = await import('../../admin/templates-page')
    const welcome = emailTemplates.all().find((t) => t.id === 'welcome')!
    const own = { ...welcome, mode: 'custom' as const, custom: { ...welcome.custom, from: 'Help desk' } }
    const html = draw(<EmailEditor template={own} onBack={() => {}} />).replaceAll('&#x27;', "'")
    expect(html).toMatch(/<input(?![^>]*readOnly)[^>]*value="Help desk"/)
    expect(html).toContain('<i data-tip="About From">Replaces the sender’s name for this email.</i>')
    expect(html).toContain('From Help desk')
  })
})
