import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { REGISTRATION_FIELDS } from './fields'

/* The sign-in page editor in the Proposed console (spec 2026-11-28-console-round2b-sign-in-pages, Task 2). Static
   markup, with the Design line and the console version mocked, as auth-proposed.test.tsx does. */

/* React's generated ids depend on the tree's shape, so they are renumbered in order before comparing. */
const ids = (html: string) => {
  const seen = new Map<string, string>()
  return html.replace(/_R_[a-z0-9]+_/g, (id) => {
    if (!seen.has(id)) seen.set(id, `_R_${seen.size}_`)
    return seen.get(id)!
  })
}
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

async function load(version: 'today' | 'proposed') {
  vi.resetModules()
  vi.doUnmock('../../lines')
  vi.doUnmock('../version')
  if (version === 'proposed') {
    vi.doMock('../../lines', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../../lines')>()
      return { ...actual, LINE: 'design' }
    })
    vi.doMock('../version', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../version')>()
      return { ...actual, useConsoleVersion: () => ['proposed', () => {}] }
    })
  }
  const { BrandProvider } = await import('../../store')
  const { BrandEditor } = await import('../../admin/branding-page')
  const { proposedErrors } = await import('./page-errors')
  const { brands } = await import('../../admin/seed3-custom')
  const editor = (id: string, tab?: string) => {
    const brand = brands.all().find((b) => b.id === id)!
    const node: ReactNode = (
      <BrandProvider>
        <BrandEditor brand={brand} onBack={() => {}} initialTab={tab as never} />
      </BrandProvider>
    )
    return renderToStaticMarkup(node)
  }
  return { editor, proposedErrors, brands }
}

afterEach(() => {
  vi.doUnmock('../../lines')
  vi.doUnmock('../version')
  vi.resetModules()
})

vi.setConfig({ testTimeout: 60000 })

describe('sign-in page editor', () => {
  it("today's editor is unchanged", async () => {
    const t = await load('today')
    expect([t.editor('brand-1'), t.editor('brand-1', 'labels'), t.editor('brand-1', 'settings')].map(ids)).toMatchInlineSnapshot(`
      [
        "<div class="bpage badm"><header class="bpage__head"><nav class="bpage__crumbs" aria-label="Breadcrumb"><button type="button" class="bpage__crumb"><span class="bpage__crumb-arrow" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-left" aria-hidden="true"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg></span><span class="bpage__crumb-label">Brands</span></button></nav><div class="bpage__headrow"><div class="bpage__title"><h1>MO</h1><p>Customize the look and feel of your sign-in, sign-up and password reset pages to match your brand.</p></div></div></header><div class="bx-tabs bx-tabs--line badm__tabs" role="tablist" aria-label="Brand configuration"><button id="_R_0_-theme" role="tab" type="button" aria-selected="true" tabindex="0" class="bx-tabs__tab is-on"><span class="bx-tabs__bg"></span><span class="bx-tabs__label">Theme</span></button><button id="_R_0_-labels" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Labels</span></button><button id="_R_0_-domains" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Domains</span></button><button id="_R_0_-endpoints" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Endpoints</span></button><button id="_R_0_-settings" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Settings</span></button></div><div class="badm-cus__split"><div class="bmc__fields" data-footer-edge="true"><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Upload logo</span></div><div class="bmc__control"><div class="badm-cus__file"><input type="file" accept="image/*" aria-label="Upload logo"/><span>File: mo-logo.png</span><button type="button" class="bx-btn bx-btn--neutral bx-btn--sm "><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-trash2 lucide-trash-2" aria-hidden="true"><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path><path d="M3 6h18"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>Remove file</button></div></div></div><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Upload favicon</span></div><div class="bmc__control"><div class="badm-cus__file"><input type="file" accept="image/*,.ico" aria-label="Upload favicon"/><span>File: mo-favicon.ico</span><button type="button" class="bx-btn bx-btn--neutral bx-btn--sm "><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-trash2 lucide-trash-2" aria-hidden="true"><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path><path d="M3 6h18"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>Remove file</button></div></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_1_">Primary color<b aria-hidden="true">*</b></label><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Primary color"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><div class="badm-cus__color"><input type="color" aria-label="Primary color picker" value="#E8622C"/><input id="_R_1_" type="text" aria-required="true" value="#E8622C"/></div></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_2_">Background color<b aria-hidden="true">*</b></label><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Background color"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><div class="badm-cus__color"><input type="color" aria-label="Background color picker" value="#FFFFFF"/><input id="_R_2_" type="text" aria-required="true" value="#FFFFFF"/></div></div></div></div><aside class="badm-cus__aside"><div class="badm-cus__preview"><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Preview</span></div><div class="bmc__control"><span class="bx-picker is-fill"><button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Preview" class="bx-picker__trigger bx-picker__trigger--md   "><span class="bx-picker__value">Sign-in page</span><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button></span></div></div><div class="badm-cus__stage" aria-label="Sign-in page preview" role="img"><div class="badm-cus__card" style="--badm-cus-bg:#FFFFFF;--badm-cus-primary:#E8622C"><span class="badm-cus__logo" aria-hidden="true">MO</span><h4>Sign in with your credentials</h4><span class="badm-cus__fake">Enter your username or email here</span><span class="badm-cus__fakebtn">Sign in</span><span class="badm-cus__fakelinks"><span>Forgot password?</span><span></span></span></div></div></div></aside></div></div>",
        "<div class="bpage badm"><header class="bpage__head"><nav class="bpage__crumbs" aria-label="Breadcrumb"><button type="button" class="bpage__crumb"><span class="bpage__crumb-arrow" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-left" aria-hidden="true"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg></span><span class="bpage__crumb-label">Brands</span></button></nav><div class="bpage__headrow"><div class="bpage__title"><h1>MO</h1><p>Customize the look and feel of your sign-in, sign-up and password reset pages to match your brand.</p></div></div></header><div class="bx-tabs bx-tabs--line badm__tabs" role="tablist" aria-label="Brand configuration"><button id="_R_0_-theme" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Theme</span></button><button id="_R_0_-labels" role="tab" type="button" aria-selected="true" tabindex="0" class="bx-tabs__tab is-on"><span class="bx-tabs__bg"></span><span class="bx-tabs__label">Labels</span></button><button id="_R_0_-domains" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Domains</span></button><button id="_R_0_-endpoints" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Endpoints</span></button><button id="_R_0_-settings" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Settings</span></button></div><div class="badm-cus__split"><div class="bmc__fields" data-footer-edge="true"><div class="bmc__field"><div class="bmc__label"><label for="_R_1_">Sign-in page heading<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_1_" type="text" aria-required="true" value="Sign in with your credentials"/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_2_">Forgot password page heading<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_2_" type="text" aria-required="true" value="Forgot your password?"/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_3_">Password changed redirect URL text<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_3_" type="text" aria-required="true" value="Go back to sign-in page"/></div></div><section class="badm-cus__section"><h2 class="badm-cus__heading">Select IdP page customizations</h2><div class="bmc__field"><div class="bmc__label"><label for="_R_4_">Title heading<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_4_" type="text" aria-required="true" value="Select the organisation you are affiliated with"/></div></div></section><section class="badm-cus__section"><h2 class="badm-cus__heading">User dashboard header text</h2><div class="bmc__field"><div class="bmc__label"><label for="_R_5_">Cloud apps section header text<b aria-hidden="true">*</b></label></div><div class="bmc__control"><input id="_R_5_" type="text" aria-required="true" value="Sign in to your favourite cloud apps"/></div></div></section></div><aside class="badm-cus__aside"><div class="badm-cus__preview"><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Preview</span></div><div class="bmc__control"><span class="bx-picker is-fill"><button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Preview" class="bx-picker__trigger bx-picker__trigger--md   "><span class="bx-picker__value">Sign-in page</span><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button></span></div></div><div class="badm-cus__stage" aria-label="Sign-in page preview" role="img"><div class="badm-cus__card" style="--badm-cus-bg:#FFFFFF;--badm-cus-primary:#E8622C"><span class="badm-cus__logo" aria-hidden="true">MO</span><h4>Sign in with your credentials</h4><span class="badm-cus__fake">Enter your username or email here</span><span class="badm-cus__fakebtn">Sign in</span><span class="badm-cus__fakelinks"><span>Forgot password?</span><span></span></span></div></div></div></aside></div></div>",
        "<div class="bpage badm"><header class="bpage__head"><nav class="bpage__crumbs" aria-label="Breadcrumb"><button type="button" class="bpage__crumb"><span class="bpage__crumb-arrow" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-left" aria-hidden="true"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg></span><span class="bpage__crumb-label">Brands</span></button></nav><div class="bpage__headrow"><div class="bpage__title"><h1>MO</h1><p>Customize the look and feel of your sign-in, sign-up and password reset pages to match your brand.</p></div></div></header><div class="bx-tabs bx-tabs--line badm__tabs" role="tablist" aria-label="Brand configuration"><button id="_R_0_-theme" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Theme</span></button><button id="_R_0_-labels" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Labels</span></button><button id="_R_0_-domains" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Domains</span></button><button id="_R_0_-endpoints" role="tab" type="button" aria-selected="false" tabindex="-1" class="bx-tabs__tab "><span class="bx-tabs__label">Endpoints</span></button><button id="_R_0_-settings" role="tab" type="button" aria-selected="true" tabindex="0" class="bx-tabs__tab is-on"><span class="bx-tabs__bg"></span><span class="bx-tabs__label">Settings</span></button></div><div class="badm-cus__split"><div class="bmc__fields" data-footer-edge="true"><section class="badm-cus__section"><h2 class="badm-cus__heading">Basic options</h2><div class="bmc__field"><div class="bmc__label"><label for="_R_1_">Branding name<b aria-hidden="true">*</b></label><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Branding name"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><input id="_R_1_" type="text" maxLength="50" placeholder="Enter branding name" aria-required="true" value="MO"/><p class="badm-cus__count" aria-live="polite">2/50</p></div></div><div class="bmc__field is-toggle"><div class="bmc__label"><span class="bdt__label">Show “Forgot password” link to users</span><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Show “Forgot password” link to users"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><button type="button" role="switch" aria-checked="true" aria-label="Show “Forgot password” link to users" class="bx-toggle bx-toggle--md is-on"><span class="bx-toggle__knob" style="transform:translateX(20px)"></span></button></div></div><div class="bmc__field is-toggle"><div class="bmc__label"><span class="bdt__label">Allow users to register</span><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Allow users to register"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><button type="button" role="switch" aria-checked="false" aria-label="Allow users to register" class="bx-toggle bx-toggle--md "><span class="bx-toggle__knob" style="transform:none"></span></button></div></div></section><section class="badm-cus__section"><h2 class="badm-cus__heading">Email options</h2><div class="bmc__field"><div class="bmc__label"><label for="_R_2_">Sender name</label><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Sender name"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><input id="_R_2_" type="text" placeholder="Enter sender name" value="MO Identity"/></div></div><div class="bmc__field"><div class="bmc__label"><label for="_R_3_">Sender email</label><span class="bx-tip"><button type="button" class="bx-tipdot" aria-label="About Sender email"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></button></span></div><div class="bmc__control"><input id="_R_3_" type="email" placeholder="Enter sender email" value="no-reply@mo.com"/></div></div></section></div><aside class="badm-cus__aside"><div class="badm-cus__preview"><div class="bmc__field"><div class="bmc__label"><span class="bdt__label">Preview</span></div><div class="bmc__control"><span class="bx-picker is-fill"><button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Preview" class="bx-picker__trigger bx-picker__trigger--md   "><span class="bx-picker__value">Sign-in page</span><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button></span></div></div><div class="badm-cus__stage" aria-label="Sign-in page preview" role="img"><div class="badm-cus__card" style="--badm-cus-bg:#FFFFFF;--badm-cus-primary:#E8622C"><span class="badm-cus__logo" aria-hidden="true">MO</span><h4>Sign in with your credentials</h4><span class="badm-cus__fake">Enter your username or email here</span><span class="badm-cus__fakebtn">Sign in</span><span class="badm-cus__fakelinks"><span>Forgot password?</span><span></span></span></div></div></div></aside></div></div>",
      ]
    `)
  })

  it('shows Registration between Labels and Domains', async () => {
    const p = await load('proposed')
    const html = p.editor('brand-1')
    const labels = [...html.matchAll(/role="tab"[^>]*>(.*?)<\/button>/g)].map((m) => text(m[1]).trim())
    expect(labels).toEqual(['Theme', 'Labels', 'Registration', 'Domains', 'Endpoints', 'Settings'])
  })

  it('moves Allow users to register to Registration', async () => {
    const p = await load('proposed')
    expect(text(p.editor('brand-1', 'settings'))).not.toContain('Allow users to register')
    const reg = text(p.editor('brand-1', 'registration'))
    let at = -1
    const { readPageExtras } = await import('./stores')
    const activation = readPageExtras('brand-1').onboarding.activationEmail
    for (const f of REGISTRATION_FIELDS.filter((x) => activation || x.key !== 'activationExpiry')) {
      const i = reg.indexOf(f.label, at + 1)
      expect(i, f.label).toBeGreaterThan(at)
      at = i
    }
    expect(reg).toContain('Registration')
    expect(reg).toContain('User onboarding')
  })

  it('draws the activation expiry under its toggle only while that toggle is on', async () => {
    const p = await load('proposed')
    const { readPageExtras } = await import('./stores')
    const on = readPageExtras('brand-1').onboarding.activationEmail
    const html = p.editor('brand-1', 'registration')
    expect(html.includes('type="number"')).toBe(on)
  })

  it('default page offers no override', async () => {
    const p = await load('proposed')
    const html = p.editor('brand-1', 'settings')
    expect(html).not.toContain('Use own sender')
    const input = (value: string) => [...html.matchAll(/<input[^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`value="${value}"`))
    expect(input('MO Identity'), 'sender name input').toMatch(/readOnly/)
    expect(input('no-reply@mo.com'), 'sender email input').toMatch(/readOnly/)
    expect(text(html)).toContain('Change the default sender')
  })

  it('partner page offers the choice', async () => {
    const p = await load('proposed')
    const html = p.editor('brand-2', 'settings')
    expect(text(html)).toContain('Use the default sender')
    expect(text(html)).toContain('Use own sender')
    const radio = (label: string) => [...html.matchAll(/<button[^>]*role="radio"[^>]*>[^<]*<\/button>/g)].map((m) => m[0]).find((t) => t.includes(`>${label}<`))
    expect(radio('Use own sender'), 'own radio').toContain('aria-checked="true"')
    expect(radio('Use the default sender'), 'default radio').toContain('aria-checked="false"')
  })

  it('own sender needs a name and a valid email', async () => {
    const p = await load('proposed')
    const { readPageExtras } = await import('./stores')
    const brand = p.brands.all().find((b) => b.id === 'brand-2')!
    const extras = { ...readPageExtras('brand-2'), senderMode: 'own' as const }
    const own = p.proposedErrors({ brand: { ...brand, senderName: '', senderEmail: 'x' }, extras })
    expect(own.senderName).toBe('Enter the sender name.')
    expect(own.senderEmail).toBe('Enter a valid email address.')
    const dflt = p.proposedErrors({ brand: { ...brand, senderName: '', senderEmail: 'x' }, extras: { ...extras, senderMode: 'default' } })
    expect(dflt.senderName).toBeUndefined()
    expect(dflt.senderEmail).toBeUndefined()
  })

  it('needs an own heading only in own mode, and a 1 to 30 expiry', async () => {
    const p = await load('proposed')
    const { readPageExtras } = await import('./stores')
    const brand = p.brands.all().find((b) => b.id === 'brand-2')!
    const base = readPageExtras('brand-2')
    const blank = { ...brand, labels: { ...brand.labels, appsHeader: '' } }
    expect(p.proposedErrors({ brand: blank, extras: { ...base, headingMode: 'own' } }).appsHeader).toBe('Enter this label.')
    expect(p.proposedErrors({ brand: blank, extras: { ...base, headingMode: 'default' } }).appsHeader).toBeUndefined()
    const bad = { ...base, onboarding: { ...base.onboarding, activationEmail: true, activationExpiry: 31 } }
    expect(p.proposedErrors({ brand, extras: bad }).activationExpiry).toBe('Enter a number from 1 to 30.')
  })
})

/* Task 5: a search result opens a brand at a tab and a field. */
describe('sign-in page editor, arriving from search', () => {
  it('marks every Registration row for search in Proposed', async () => {
    const p = await load('proposed')
    const { readPageExtras } = await import('./stores')
    const activation = readPageExtras('brand-1').onboarding.activationEmail
    const html = p.editor('brand-1', 'registration')
    for (const f of REGISTRATION_FIELDS.filter((x) => activation || x.key !== 'activationExpiry')) expect(html, f.key).toContain(`data-setting="${f.key}"`)
  })

  it('carries no data-setting on Today', async () => {
    const t = await load('today')
    for (const tab of ['theme', 'labels', 'settings']) expect(t.editor('brand-1', tab), tab).not.toContain('data-setting')
  })

  it('opens the route’s brand, on its tab, and focuses its field once per navigation', async () => {
    const src = (await import('../../admin/branding-page.tsx?raw')).default
    expect(src).toContain("screen.brand === 'default'")
    expect(src).toContain('isNewVisit(seen, screen)')
    expect(src).toContain('firstFocus(screen, () => focusSetting(root.current, field))')
    expect(src).toContain('initialTab={arrivalTab}')
    /* The field is the route's, for the brand it names (round 2b final review, minor 3: no second copy of it). */
    expect(src).toContain("const field = screen.name === 'admin' && keepsBrand(brand, screen) ? screen.field : undefined")
    expect(src).not.toContain('focusField')
  })
})

/* Round 2b final review. */
describe('sign-in page editor, final review', () => {
  /* Important 1.1: a tab Today does not offer (Registration, kept across a Console flip) drew the editor empty. */
  it('draws Theme when the open tab is not offered', async () => {
    const t = await load('today')
    const html = t.editor('brand-1', 'registration')
    const selected = [...html.matchAll(/role="tab"[^>]*aria-selected="true"[^>]*>(.*?)<\/button>/g)].map((m) => text(m[1]).trim())
    expect(selected).toEqual(['Theme'])
    expect(text(html)).toContain('Upload logo')
    expect(text(html)).toContain('Primary color')
    expect(ids(html)).toBe(ids(t.editor('brand-1')))
  })

  /* Minor 4: an emptied expiry saved as NaN once activation email was turned off. */
  it('keeps the last saved expiry when activation email is off and the field is not a valid number', async () => {
    const { extrasToSave } = await import('./page-errors')
    const { readPageExtras } = await import('./stores')
    const saved = { ...readPageExtras('brand-1'), onboarding: { ...readPageExtras('brand-1').onboarding, activationExpiry: 7 } }
    const draft = (activationEmail: boolean, activationExpiry: number) => ({ ...saved, onboarding: { ...saved.onboarding, activationEmail, activationExpiry } })
    expect(extrasToSave(draft(false, Number.NaN), saved).onboarding.activationExpiry).toBe(7)
    expect(extrasToSave(draft(false, 31), saved).onboarding.activationExpiry).toBe(7)
    expect(extrasToSave(draft(false, 12), saved).onboarding.activationExpiry).toBe(12)
    expect(extrasToSave(draft(true, 12), saved).onboarding.activationExpiry).toBe(12)
    expect(extrasToSave(draft(false, Number.NaN), saved).onboarding.activationEmail).toBe(false)
    const src = (await import('../../admin/branding-page.tsx?raw')).default
    expect(src).toContain('const kept = extrasToSave(extras, stored)')
    expect(src).toContain('writePageExtras(brand.id, kept)')
  })
})
