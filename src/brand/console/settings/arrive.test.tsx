import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SettingField } from '../../setting-field'
import { FAMILIES } from '../../mfa-settings'
import { FAMILY_OF_CHANNEL, channelForSetting } from '../../mfa-join'
import { controlOf, firstFocus, isNewVisit, spendFocus, staysOnSettingsPage } from './arrive'
import type { BrandScreen } from '../../store'
import pageSrc from './ConsoleSettingsPage.tsx?raw'
import passwordSrc from './PasswordTab.tsx?raw'
import generalSrc from './ProposedGeneralSettings.tsx?raw'
import methodsSrc from '../../screens/AuthMethods.tsx?raw'

describe('the visit gate', () => {
  it('counts each new screen object, a repeat of the same hit included, and not a re-render', () => {
    const a = { name: 'methods', tab: 'methods', field: 'otp-length' }
    const again = { ...a }
    expect(isNewVisit(undefined, a)).toBe(true)
    expect(isNewVisit(a, a)).toBe(false)
    expect(isNewVisit(a, again)).toBe(true)
  })
})

/* Final review, minor 9: a searched field took focus again whenever its section or tab was drawn again. */
describe('the focus gate', () => {
  it('lets a navigation focus its field once, and a repeat of the same hit once more', () => {
    const a = { name: 'console-settings', section: 'sessions', field: 'sessionTimeout' }
    const found = () => true
    expect(firstFocus(a, found)).toBeTypeOf('function')
    expect(firstFocus(a, found)).toBeUndefined()
    expect(firstFocus(a, found)).toBeUndefined()
    expect(firstFocus({ ...a }, found)).toBeTypeOf('function')
  })

  /* Browser check after the fix wave: the "OTP length" hit draws two family panes for one navigation, and the pane
     without the row spent it, so the drawer's dropdown never took focus. */
  it('stays unspent while the row is not drawn, and stops asking once it is spent', () => {
    const b = { name: 'methods', tab: 'methods', field: 'otp-length' }
    expect(firstFocus(b, () => false)).toBeUndefined()
    expect(firstFocus(b, () => true)).toBeTypeOf('function')
    let asked = false
    expect(firstFocus(b, () => (asked = true))).toBeUndefined()
    expect(asked).toBe(false)
  })

  /* Browser check after the fix wave: StrictMode's rehearsal tore the SMS drawer down after the pane had focused, the
     drawer took focus back, and the second run found the navigation spent. */
  it('gives the turn back to a teardown in the same commit (StrictMode), not to a later one', async () => {
    const c = { name: 'methods', tab: 'methods', field: 'otp-length' }
    const found = () => true
    firstFocus(c, found)!()
    const again = firstFocus(c, found)
    expect(again).toBeTypeOf('function')
    await Promise.resolve()
    again!()
    expect(firstFocus(c, found)).toBeUndefined()
  })

  /* Round 2b final review, important 1.2: a brand opened from the list after Back took the last hit's field. */
  it('can be spent without focusing, and then never focuses', () => {
    const d = { name: 'admin', page: 'branding', brand: 'default', field: 'idpsByGroup' }
    spendFocus(d)
    let asked = false
    expect(firstFocus(d, () => (asked = true))).toBeUndefined()
    expect(asked).toBe(false)
    expect(firstFocus({ ...d }, () => true)).toBeTypeOf('function')
  })

  it('is what every page that opens at a field asks', () => {
    for (const [name, src] of [
      ['ConsoleSettingsPage', pageSrc],
      ['PasswordTab', passwordSrc],
      ['ProposedGeneralSettings', generalSrc],
      ['AuthMethods', methodsSrc],
    ] as const)
      expect(`${name}: ${src.includes('firstFocus(')}`).toBe(`${name}: true`)
    /* The Settings page no longer focuses again when its section changes. */
    expect(pageSrc).not.toContain('[field, active, screen]')
  })
})

/* Final review, important 7: moving between sections of the one Settings page never asks. */
describe('a move within the Settings page', () => {
  const settings = (s: Partial<Extract<BrandScreen, { name: 'console-settings' }>> = {}): BrandScreen => ({ name: 'console-settings', ...s })

  it('is a search result for a section or a field of the page open now', () => {
    expect(staysOnSettingsPage(settings({ section: 'general' }), settings({ section: 'billing', field: 'licenses' }))).toBe(true)
    expect(staysOnSettingsPage(settings(), settings({ section: 'sessions' }))).toBe(true)
    expect(staysOnSettingsPage(settings({ section: 'sessions', field: 'x' }), settings({ section: 'sessions', field: 'x' }))).toBe(true)
  })

  it('is not opening the page afresh, nor any move to or from another page', () => {
    /* The rail row and the gear reopen the page (revisit.ts), which drops the draft: that still asks. */
    expect(staysOnSettingsPage(settings({ section: 'general' }), settings())).toBe(false)
    expect(staysOnSettingsPage({ name: 'methods' }, settings({ section: 'general' }))).toBe(false)
    expect(staysOnSettingsPage(settings({ section: 'general' }), { name: 'methods', tab: 'password' })).toBe(false)
    /* Authentication methods' tabs keep asking: that is by design. */
    expect(staysOnSettingsPage({ name: 'methods', tab: 'general' }, { name: 'methods', tab: 'password' })).toBe(false)
  })
})

describe('the control a hit focuses', () => {
  it('is looked for inside the control area and never matches the help tip', () => {
    const input = { id: 'input' } as unknown as HTMLElement
    const tip = { id: 'tip' } as unknown as HTMLElement
    const ctl = { matches: () => false, querySelector: (sel: string) => (sel.includes('button:not(.bx-tipdot)') ? input : tip) } as unknown as HTMLElement
    const row = { querySelector: (sel: string) => (sel === '.bsf__ctl' ? ctl : tip) } as unknown as HTMLElement
    expect(controlOf(row)).toBe(input)
  })

  it('a rendered row keeps its tip outside the control area', () => {
    for (const field of [
      { kind: 'number' as const, value: 5, min: 1, max: 9, options: [1, 5, 9] },
      { kind: 'toggle' as const, value: true },
    ]) {
      const html = renderToStaticMarkup(
        <SettingField setting={{ id: 's', label: 'A setting', help: 'Why.', source: 'prod', field }} value={field.value} onChange={() => {}} />,
      )
      expect(html).toContain('bx-tipdot')
      const ctl = html.slice(html.indexOf('bsf__ctl'))
      expect(html.indexOf('bx-tipdot')).toBeLessThan(html.indexOf('bsf__ctl'))
      expect(ctl).toContain('<')
    }
  })
})

describe('the family a setting opens', () => {
  it('is the first family in FAMILIES order that holds it', () => {
    const first = FAMILIES.find((f) => [...(f.settings ?? []), ...f.methods.flatMap((m) => m.settings ?? [])].some((s) => s.id === 'otp-length'))
    const channel = channelForSetting('otp-length')
    expect(first).toBeTruthy()
    expect(FAMILY_OF_CHANNEL[channel as string]).toBe(first?.id)
  })
})
