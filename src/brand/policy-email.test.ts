import { describe, expect, it } from 'vitest'

import { rule, type Policy } from './data'
import {
  DEFAULT_SETUP,
  OUTCOMES,
  applyTo,
  asDefault,
  effectiveEmail,
  emailFor,
  emailPatch,
  fillWords,
  followDefault,
  outcomeOf,
  ruleEmailOf,
  rulesFollowing,
  rulesSending,
  sampleFor,
  shownFields,
  signInEmails,
  splitAddresses,
  standardId,
  withSetup,
  wordRuns,
} from './policy-email'

const all = () => signInEmails.all()

describe('sign-in emails', () => {
  it('ships a finished email per result and recipient, every word filled and no admin fact on the user’s', () => {
    for (const o of OUTCOMES)
      for (const a of ['user', 'admins'] as const) {
        const e = emailFor(undefined, o, a, all())
        expect(e.id).toBe(standardId(o, a))
        const s = sampleFor(o)
        expect(fillWords(`${e.subject}${e.headline}${e.intro}`, s)).not.toMatch(/\{[a-z]+\}/)
        if (a === 'user') expect(shownFields(e).some((f) => ['reason', 'policy', 'rule', 'ref'].includes(f))).toBe(false)
      }
  })

  it('never shows an admin fact on the user’s email, whatever is stored', () => {
    expect(shownFields({ audience: 'user', fields: ['app', 'reason', 'ref'] })).toEqual(['app'])
  })

  it('a rule that only switched Email on follows the default setup', () => {
    const r = rule({ name: 'Block', decision: 'deny', email: {} })
    const e = effectiveEmail(r, DEFAULT_SETUP, all())!
    expect(e).toMatchObject({ user: true, admins: false, events: ['refused'], delivery: 'instant', custom: false })
    expect(e.userEmail.id).toBe('se-deny-user')
  })

  it('a change equal to the default is dropped, so the rule follows it again', () => {
    const own = withSetup({}, { admins: true }, DEFAULT_SETUP, 'deny')
    expect(own).toEqual({ admins: true })
    expect(withSetup(own, { admins: false }, DEFAULT_SETUP, 'deny')).toEqual({})
    expect(followDefault({ admins: true, userEmail: 'se-7' })).toEqual({ userEmail: 'se-7' })
  })

  it('reads the 23 Nov Deny alert fields across', () => {
    const r = rule({ name: 'Block', decision: 'deny', denyAlertAdmins: true, denyAlertEmail: 'sec@acme.com', denyAlertOn: ['failed', 'deviceLimit'] })
    expect(ruleEmailOf(r)).toEqual({ user: false, admins: true, adminTo: ['sec@acme.com'], events: ['refused', 'deviceLimit'] })
    expect(emailPatch({})).toMatchObject({ email: {}, denyAlertAdmins: undefined, denyAlertOn: undefined })
  })

  it('keeps only the events of the current result', () => {
    const r = rule({ name: 'Was deny', decision: '1fa', email: { events: ['refused'] } })
    expect(effectiveEmail(r, DEFAULT_SETUP, all())!.events).toEqual(['newDevice'])
    expect(outcomeOf('2fa')).toBe('mfa')
  })

  it('makes a rule’s setup the default, and applies it to another rule (events only to the same result)', () => {
    const r = rule({ name: 'A', decision: 'deny', email: { admins: true, delivery: 'daily', events: ['refused', 'deviceLimit'] } })
    const eff = effectiveEmail(r, DEFAULT_SETUP, all())!
    expect(asDefault(eff, 'deny', DEFAULT_SETUP)).toMatchObject({ admins: true, delivery: 'daily', events: { deny: ['refused', 'deviceLimit'], allow: ['newDevice'] } })
    const allowRule = applyTo(rule({ name: 'B', decision: '1fa' }), { admins: true, events: ['refused'] }, 'deny')
    expect(allowRule.email).toEqual({ admins: true })
  })

  it('counts the rules that send an email and the rules that follow the default', () => {
    const policy = {
      id: 'p',
      name: 'Sales apps',
      type: 'Sign-on',
      rules: [rule({ name: 'A', decision: 'deny', email: {} }), rule({ name: 'B', decision: 'deny', email: { admins: true } }), rule({ name: 'C', decision: 'deny' })],
    } as unknown as Policy
    expect(rulesSending('se-deny-user', [policy], DEFAULT_SETUP, all()).map((u) => u.rule.name)).toEqual(['A', 'B'])
    expect(rulesSending('se-deny-admins', [policy], DEFAULT_SETUP, all()).map((u) => u.rule.name)).toEqual(['B'])
    expect(rulesFollowing([policy], DEFAULT_SETUP, all()).map((u) => u.rule.name)).toEqual(['A'])
  })

  it('splits words and addresses', () => {
    expect(wordRuns('Hi {name}!')).toEqual([{ text: 'Hi ' }, { text: '{name}', word: '{name}' }, { text: '!' }])
    expect(splitAddresses(' a@x.com, b@y.com;c@z.com ')).toEqual(['a@x.com', 'b@y.com', 'c@z.com'])
  })
})
