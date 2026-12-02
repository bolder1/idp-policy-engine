import { describe, expect, it } from 'vitest'

import { ROLLOUT } from '../../rollout'
import whatSrc from './WhatEditor.tsx?raw'

/* The second factor's settings in the live console's words, laid out by how they connect (rollout.ts
   `mfaConsoleWords`, `forceMfaSession`). Behind presses, so pinned on the source; read in the browser as built. */
const code = whatSrc.replace(/\/\*[\s\S]*?\*\//g, '')

describe('the second factor settings, in the console’s words', () => {
  it('are on every line (owner, 2 Dec)', () => {
    expect(ROLLOUT.mfaConsoleWords).toEqual(['design', 'handoff', 'tester'])
    expect(ROLLOUT.forceMfaSession).toEqual(['design', 'handoff', 'tester'])
  })
  it('keep the console’s four headings and its sentences', () => {
    for (const s of [
      "'Remember MFA Verification'",
      "'Force MFA'",
      'label="Allow end users to enable/disable 2-Factor Authentication (MFA)"',
      'label="Allow MDM-managed devices"',
      'Second factor settings',
      'Control how often users are asked to complete MFA when accessing this application.',
      'Grants users the ability to manage their 2FA settings.',
    ])
      expect(code).toContain(s)
  })
  it('offer Force MFA’s two options, said as sign-ins', () => {
    expect(code).toContain("{ value: 'every', label: 'On every sign-in attempt'")
    expect(code).toContain("{ value: 'session', label: 'Once per session'")
    expect(code).not.toMatch(/\blog ?in attempt\b/i)
  })
  it('make Remember and Force one or the other, and either can be cleared', () => {
    expect(code).toContain('onPatch(on ? { rememberMfa: true, forceMfaEachLogin: false } : { rememberMfa: false })')
    expect(code).toContain("onPatch(on ? { forceMfaEachLogin: true, rememberMfa: false, forceMfaScope: rule.forceMfaScope ?? 'every' } : { forceMfaEachLogin: false })")
  })
})
