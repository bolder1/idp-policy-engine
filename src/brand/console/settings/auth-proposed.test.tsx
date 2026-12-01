/// <reference types="vite/client" />
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import generalSrc from './ProposedGeneralSettings.tsx?raw'
import passwordSrc from './PasswordTab.tsx?raw'
import methodsSrc from '../../screens/AuthMethods.tsx?raw'
import shellSrc from '../../Shell.tsx?raw'
import { PASSWORD_FIELDS, PROPOSED_GENERAL_FIELDS } from './auth-fields'
import { PASSWORD_SEED, validatePassword } from './password-store'
import { proposedSearchPages, proposedSections, rowById } from '../proposed-nav'

/* Proposed Authentication methods: the General settings and Password tabs (spec 2026-11-28-console-round2-one-home,
   5, slice 2a). Rendered as static markup, with the Design line and the Proposed version mocked where the screen
   needs them. */

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const all = () => true

async function load(opts: { proposed: boolean; tab?: string; field?: string }) {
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
  /* One screen object, as the store holds one between navigations. */
  const screen = { name: 'methods', tab: opts.tab, field: opts.field }
  vi.doMock('../../store', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../store')>()
    return { ...actual, useBrand: () => ({ ...actual.useBrand(), screen }) }
  })
  const { BrandProvider } = await import('../../store')
  const draw = (node: ReactNode) => renderToStaticMarkup(<BrandProvider>{node}</BrandProvider>)
  return { draw, BrandProvider }
}

afterEach(() => {
  vi.doUnmock('../../lines')
  vi.doUnmock('../version')
  vi.doUnmock('../../store')
  vi.resetModules()
})

describe('Authentication methods tabs', () => {
  it('Proposed draws a Password tab, and Today does not', async () => {
    const p = await load({ proposed: true })
    const { AuthMethods } = await import('../../screens/AuthMethods')
    expect(text(p.draw(<AuthMethods />))).toContain('Password')
    expect(p.draw(<AuthMethods />)).toContain('data-tour="methods-tab-password"')
    const t = await load({ proposed: false })
    const { AuthMethods: Today } = await import('../../screens/AuthMethods')
    expect(t.draw(<Today />)).not.toContain('methods-tab-password')
    expect(t.draw(<Today />)).toContain('methods-tab-general')
  }, 30_000)

  it('opens the tab the route names', async () => {
    const p = await load({ proposed: true, tab: 'password' })
    const { AuthMethods } = await import('../../screens/AuthMethods')
    const out = p.draw(<AuthMethods />)
    expect(out).toContain('Minimum length in characters')
    expect(out).not.toContain('cauth__switch" data-setting="passkeySignIn"')
  }, 30_000)
})

describe('a method-family setting hit', () => {
  it('opens the settings page of the first family that holds the setting', async () => {
    const p = await load({ proposed: true, tab: 'methods', field: 'otp-length' })
    const { AuthMethods } = await import('../../screens/AuthMethods')
    const { channelForSetting } = await import('../../mfa-join')
    expect(channelForSetting('otp-length')).toBeTruthy()
    const out = p.draw(<AuthMethods />)
    expect(out).toContain('data-setting="otp-length"')
    expect(text(out)).toContain('OTP length')
    const t = await load({ proposed: false, field: 'otp-length' })
    const { AuthMethods: Today } = await import('../../screens/AuthMethods')
    expect(t.draw(<Today />)).not.toContain('data-setting="otp-length"')
  }, 30_000)
})

describe('ProposedGeneralSettings', () => {
  it('marks every field row for search', async () => {
    const p = await load({ proposed: true })
    const { ProposedGeneralSettings } = await import('./ProposedGeneralSettings')
    const { PROPOSED_GENERAL_FIELDS } = await import('./auth-fields')
    const out = p.draw(<ProposedGeneralSettings />)
    for (const f of PROPOSED_GENERAL_FIELDS) expect(out, f.key).toContain(`data-setting="${f.key}"`)
  }, 30_000)
})

describe('PasswordTab', () => {
  it('draws every field label in sentence case, and no login', async () => {
    const p = await load({ proposed: true })
    const { PasswordTab } = await import('./PasswordTab')
    const out = p.draw(<PasswordTab />)
    const plain = text(out).replace(/&#x27;|&amp;/g, '')
    for (const f of PASSWORD_FIELDS) expect(plain).toContain(f.label)
    /* Sentence case; an acronym (Today's "OTP") keeps its capitals. */
    for (const f of PASSWORD_FIELDS) expect(f.label.replace(/\bOTP\b/g, 'otp')).not.toMatch(/[a-z] [A-Z]/)
    expect(plain.toLowerCase()).not.toMatch(/log ?in/)
    for (const h of ['Complexity', 'Similarity', 'History and lockout', 'Password reset', 'After a reset']) expect(plain).toContain(h)
    expect(plain).toContain('Passwords do not expire when the expiry days are 0.')
    expect(plain).toContain('Applies to both password and two-step verification.')
  })

  it('says why a value cannot be saved, once Save has been tried', () => {
    const errors = validatePassword({ ...PASSWORD_SEED, minLength: 0, allowedSymbols: 'a!' })
    expect(Object.keys(errors).sort()).toEqual(['allowedSymbols', 'minLength'])
    // Nothing is shown before the first try.
    expect(passwordSrc).toContain('const shown = (k: Key) => (tried ? errors[k] : undefined)')
    expect(passwordSrc).toContain('role="alert"')
  })

  /* Final review, minor 11: the Allowed symbols hint and its error are the same sentence, so only one shows. */
  it('shows the Allowed symbols reason in place of its hint, never both', async () => {
    const hint = 'Should not contain any digits or alphabets.'
    expect(validatePassword({ ...PASSWORD_SEED, allowedSymbols: 'a' }).allowedSymbols).toBe(hint)
    expect(passwordSrc.split(hint)).toHaveLength(2)
    expect(passwordSrc).toContain('{symbolsErr ? (')
    expect(passwordSrc).toContain('{err ? (')
    const p = await load({ proposed: true })
    const { PasswordTab } = await import('./PasswordTab')
    expect(text(p.draw(<PasswordTab />)).split(hint)).toHaveLength(2)
  }, 30_000)

  /* Final review, important 5: Today's four reset options under recovery by email have this one home. */
  it('draws Today’s four reset options under recovery by email, in Today’s words and order, from Today’s seed', async () => {
    const { SECTIONS } = await import('../../admin/settings-data')
    const { tenantSettings } = await import('../../admin/seed3-ops')
    const email = SECTIONS.find((s) => s.id === 'reset-password')?.fields.find((f) => 'key' in f && f.key === 'recoverEmail')
    const today = email && email.kind === 'check' ? (email.children ?? []).flatMap((c) => ('key' in c ? [{ key: c.key, label: c.label }] : [])) : []
    expect(today.map((c) => c.key)).toEqual(['linkRegistered', 'otpRegistered', 'linkAlternate', 'otpAlternate'])
    /* The same keys and labels, in the same order, right after recovery by email. */
    const at = PASSWORD_FIELDS.findIndex((f) => f.key === 'recoverEmail')
    expect(PASSWORD_FIELDS.slice(at + 1, at + 5)).toEqual(today)
    for (const c of today) expect(PASSWORD_SEED[c.key as keyof typeof PASSWORD_SEED]).toBe(tenantSettings.get().values[c.key])
    const p = await load({ proposed: true })
    const { PasswordTab } = await import('./PasswordTab')
    const out = p.draw(<PasswordTab />)
    const plain = text(out)
    const order = ['Recover password by email', ...today.map((c) => c.label), 'Recover password by phone'].map((l) => plain.indexOf(l))
    expect(order.every((i) => i >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    for (const c of today) expect(out).toContain(`data-setting="${c.key}"`)
    expect(out).toContain('cauth__children')
  }, 30_000)
})

describe('ProposedGeneralSettings', () => {
  it('draws the two new switches and the issuer and expiry fields with the 90-day seed', async () => {
    const p = await load({ proposed: true })
    const { ProposedGeneralSettings } = await import('./ProposedGeneralSettings')
    const out = p.draw(<ProposedGeneralSettings />)
    const plain = text(out)
    for (const f of PROPOSED_GENERAL_FIELDS) expect(plain).toContain(f.label)
    expect(out).toContain('value="90"')
    expect(out).toContain('value="miniOrange"')
  })
})

describe('wiring', () => {
  it('both tabs hold their changes behind the leave guard', () => {
    expect(generalSrc).toContain('useLeaveGuard(')
    expect(passwordSrc).toContain('useLeaveGuard(')
  })

  /* Final review, important 4: flipping the Console switch on the Password tab left no tab and an empty pane, and a
     flip dropped unsaved Proposed changes without asking. */
  it('falls back to Methods when the open tab is no longer offered, and asks before a flip on this page', () => {
    expect(methodsSrc).toContain("if (!tabs.some((t) => t.id === tab)) setTab('methods')")
    const shell = shellSrc.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(shell).toContain("const flip = () => setPicked(v === 'proposed' ? 'proposed' : 'today')")
    expect(shell).toContain("if (screen.name === 'methods') requestLeave(flip)")
    /* The switch is drawn only on the line that sees Proposed. */
    expect(shell).toContain('{CONSOLE_PROPOSED && CONSOLE_PICKERS && (')
  })

  it('the Old policies Password policy tab, and its search entry, open the Password tab', () => {
    const want = { name: 'methods', tab: 'password' }
    const before = rowById(proposedSections(false, all), 'policies')
    expect(before?.tabs?.find((t) => t.label === 'Password policy')?.screen).toEqual(want)
    const after = proposedSearchPages(proposedSections(true, all), true)
    expect(after.find((e) => e.label === 'Password policy')?.screen).toEqual(want)
  })
})
