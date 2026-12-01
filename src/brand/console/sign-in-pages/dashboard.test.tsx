/// <reference types="vite/client" />
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import pageSrc from '../../screens/OrganisationPages.tsx?raw'
import { previewHeading } from './dashboard-preview'
import { brands } from '../../admin/seed3-custom'

/* The End-user dashboard page in the Proposed console (spec 2026-11-28-console-round2b-sign-in-pages, task 4). */

async function load(opts: { proposed: boolean }) {
  vi.resetModules()
  vi.doUnmock('../../lines')
  vi.doUnmock('../version')
  if (opts.proposed) {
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
  const { EndUserDashboardPage } = await import('../../screens/OrganisationPages')
  const draw = (node: ReactNode) => renderToStaticMarkup(<BrandProvider>{node}</BrandProvider>)
  return { html: draw(<EndUserDashboardPage />) }
}

afterEach(() => {
  vi.doUnmock('../../lines')
  vi.doUnmock('../version')
  vi.resetModules()
})

describe('End-user dashboard page', { timeout: 60000 }, () => {
  it("today's dashboard page is unchanged", async () => {
    const { html } = await load({ proposed: false })
    expect(html).toMatchInlineSnapshot(`"<div class="bpage bap borg"><header class="bpage__head"><div class="bpage__headrow"><div class="bpage__title"><h1>End-user dashboard</h1><p>What end users see when they sign in.</p></div></div></header><div class="bap__cols"><div class="bap__form"><section class="bap__section" aria-labelledby="borg-layout"><h2 id="borg-layout">Apps</h2><div class="bap__field"><div class="bap__label"><span>Layout</span></div><div class="bap__seg" role="radiogroup" aria-label="Layout"><button type="button" role="radio" aria-checked="true" class="is-on">Grid</button><button type="button" role="radio" aria-checked="false">List</button></div></div><div class="bap__field"><div class="bap__label"><span>Order</span></div><div class="bap__seg" role="radiogroup" aria-label="Order"><button type="button" role="radio" aria-checked="true" class="is-on">As in Apps</button><button type="button" role="radio" aria-checked="false">A to Z</button></div></div><div class="bap__field"><div class="bap__label"><span>Featured apps</span></div><span class="bx-picker is-fill"><button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Featured apps" class="bx-picker__trigger bx-picker__trigger--md  is-empty "><span class="bx-picker__value">None</span><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button></span></div><div class="bap__row"><span class="bap__label">App names</span><button type="button" role="switch" aria-checked="true" aria-label="App names" class="bx-toggle bx-toggle--md is-on"><span class="bx-toggle__knob" style="transform:translateX(20px)"></span></button></div><div class="bap__row"><span class="bap__label">Recently used</span><button type="button" role="switch" aria-checked="false" aria-label="Recently used" class="bx-toggle bx-toggle--md "><span class="bx-toggle__knob" style="transform:none"></span></button></div></section><section class="bap__section" aria-labelledby="borg-words"><h2 id="borg-words">Page</h2><div class="bap__field"><div class="bap__label"><span>Heading</span></div><span class="borg__inputwrap"><input class="borg__input" maxLength="60" aria-label="Heading" value="Sign in to your apps"/></span></div><div class="bap__field"><div class="bap__label"><span>Caption</span></div><span class="borg__inputwrap"><input class="borg__input" maxLength="120" aria-label="Caption" value="Apps your administrator has given you access to."/></span></div></section></div><aside class="bap__preview" aria-label="Preview"><div class="borg__previewhead"><button type="button" class="bx-btn bx-btn--neutral bx-btn--sm "><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-eye" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"></path><circle cx="12" cy="12" r="3"></circle></svg>See as an end user</button></div><div class="borg__userview buapps" aria-hidden="true"><header class="buapps__head"><h1>Sign in to your apps</h1><p>Apps your administrator has given you access to.</p></header><section class="buapps__section" aria-label="All apps"><ul class="buapps__grid"><li><button type="button" class="buapps__card"><span class="applogo applogo--generic" style="width:40px;height:40px;border-radius:8.8px" title="HRMS" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-app-window" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="M10 4v4"></path><path d="M2 8h20"></path><path d="M6 4v4"></path></svg></span><span class="buapps__name">HRMS</span><span class="buapps__proto">SAML</span></button></li><li><button type="button" class="buapps__card"><span class="applogo applogo--img" style="width:40px;height:40px;border-radius:8.8px" title="Microsoft Outlook"><img src="/logos/m365.ico" alt="" aria-hidden="true" loading="lazy"/></span><span class="buapps__name">Microsoft Outlook</span><span class="buapps__proto">SAML</span></button></li><li><button type="button" class="buapps__card"><span class="applogo applogo--img" style="width:40px;height:40px;border-radius:8.8px" title="Dropbox"><img src="/logos/dropbox.ico" alt="" aria-hidden="true" loading="lazy"/></span><span class="buapps__name">Dropbox</span><span class="buapps__proto">SAML</span></button></li><li><button type="button" class="buapps__card"><span class="applogo applogo--img" style="width:40px;height:40px;border-radius:8.8px" title="Salesforce"><img src="/logos/salesforce.ico" alt="" aria-hidden="true" loading="lazy"/></span><span class="buapps__name">Salesforce</span><span class="buapps__proto">SAML</span></button></li><li><button type="button" class="buapps__card"><span class="applogo applogo--img" style="width:40px;height:40px;border-radius:8.8px" title="Workday"><img src="/logos/workday.ico" alt="" aria-hidden="true" loading="lazy"/></span><span class="buapps__name">Workday</span><span class="buapps__proto">SAML</span></button></li><li><button type="button" class="buapps__card"><span class="applogo applogo--img" style="width:40px;height:40px;border-radius:8.8px" title="GitHub Enterprise"><img src="/logos/github.ico" alt="" aria-hidden="true" loading="lazy"/></span><span class="buapps__name">GitHub Enterprise</span><span class="buapps__proto">OIDC</span></button></li><li><button type="button" class="buapps__card"><span class="applogo applogo--img" style="width:40px;height:40px;border-radius:8.8px" title="Jira"><img src="/logos/jira.ico" alt="" aria-hidden="true" loading="lazy"/></span><span class="buapps__name">Jira</span><span class="buapps__proto">OIDC</span></button></li><li><button type="button" class="buapps__card"><span class="applogo applogo--img" style="width:40px;height:40px;border-radius:8.8px" title="Slack"><img src="/logos/slack.png" alt="" aria-hidden="true" loading="lazy"/></span><span class="buapps__name">Slack</span><span class="buapps__proto">SAML</span></button></li><li><button type="button" class="buapps__card"><span class="applogo applogo--img" style="width:40px;height:40px;border-radius:8.8px" title="AWS Console"><img src="/logos/aws.ico" alt="" aria-hidden="true" loading="lazy"/></span><span class="buapps__name">AWS Console</span><span class="buapps__proto">SAML</span></button></li></ul></section></div></aside></div></div>"`)
  })

  it('look and feel opens the Page section', async () => {
    const { html } = await load({ proposed: true })
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    expect(text.indexOf('Look and feel')).toBeGreaterThan(-1)
    expect(text.indexOf('Look and feel')).toBeLessThan(text.indexOf('Heading'))
    expect(text).toContain('New modern look')
    expect(html).toContain('data-setting="dashboardLook"')
    expect(html).toContain('data-setting="dashboardHeading"')
  })

  it('preview picks a sign-in page', async () => {
    const { html } = await load({ proposed: true })
    expect(html).toContain('Sign-in page')
    const own = brands.all().find((b) => b.id === 'brand-2')?.labels.appsHeader
    expect(own).toBeTruthy()
    expect(previewHeading('brand-2', 'Draft heading')).toBe(own)
    expect(previewHeading('brand-1', 'Draft heading')).toBe('Draft heading')
  })

  it('guard only in Proposed', () => {
    const call = pageSrc.slice(pageSrc.indexOf('useLeaveGuard({'))
    expect(call.slice(0, call.indexOf('})'))).toContain('active: proposed')
  })

  it('Cancel resets the look as well as the fields', () => {
    expect(pageSrc).toContain('onDiscard={discard}')
    const at = pageSrc.indexOf('const discard = () => {')
    expect(at).toBeGreaterThan(-1)
    const body = pageSrc.slice(at, pageSrc.indexOf('\n  }\n', at))
    expect(body).toContain('setDraft(org.dashboard)')
    expect(body).toContain('setLook(savedLook)')
  })
})

describe('End-user dashboard page, arriving from search', () => {
  it('focuses the route’s field once per navigation', () => {
    expect(pageSrc).toContain('firstFocus(screen, () => focusSetting(root.current, field))')
  })
})
