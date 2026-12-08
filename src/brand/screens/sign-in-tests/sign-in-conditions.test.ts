import { describe, expect, it } from 'vitest'

import { blankPolicy, card, cond, rule, when, type Policy, type Rule } from '../../data'
import { SIM_USERS, rawEnv, tracePolicy, type SignInFacts } from '../simulate'
import { pageRows, rowsRead, type RowsLibrary } from '../testing/rows-read'
import { factsOf, formOf, type SignInForm } from '../testing/sign-in-form'
import { emptyDraft, forRun } from './sign-in-card'

/* -----------------------------------------------------------------------------
   The test form's Sign-in conditions follow the builder's If menu
   (condition-trim.ts, rollout `signInConditions`): Network zone, Device health,
   Trusted device, Sign-in time, Email, Username and the one custom attribute.

   The zone, the device profiles and the sign-in time were already read by the
   run from facts the form states. New here: the attributes. A user attribute
   stated on the form is read before the person's own, and a custom attribute
   (Clearance) decides once it is stated, where it used to be Can't tell in
   every run.
   -------------------------------------------------------------------------- */

const policyOf = (rules: Rule[]): Policy => ({
  ...blankPolicy('Conditions', ['salesforce']),
  id: 'p-conditions',
  status: 'active',
  rules,
  fallback: rule({ name: 'Nothing else matched', decision: '1fa' }),
})

const clearance = (v: string) => cond('custom-attr', 'is', [v], undefined, { key: 'clearance' })
const email = (op: string, v: string) => cond('user-attr', op, [v], undefined, { key: 'email' })
const username = (v: string) => cond('user-attr', 'is', [v], undefined, { key: 'username' })

const priya = SIM_USERS.find((u) => u.id === 'priya')!
const base: SignInFacts = { personId: priya.id, appId: 'salesforce' }

describe('a run reads the attributes the form states', () => {
  const secret = policyOf([rule({ name: 'Secret only', when: when(card(clearance('secret'))), decision: 'deny' })])

  it('Clearance not stated is Can’t tell: the rule does not decide', () => {
    const tr = tracePolicy(secret, base, rawEnv)
    expect(tr.steps[0].match).toBe('unknown')
    expect(tr.decision).toBe('1fa')
  })

  it('Clearance stated decides the rule, either way', () => {
    expect(tracePolicy(secret, { ...base, attributes: { clearance: 'Secret' } }, rawEnv).decision).toBe('deny')
    expect(tracePolicy(secret, { ...base, attributes: { clearance: 'public' } }, rawEnv).steps[0].match).toBe('no')
  })

  it('an Email stated is read before the person’s own', () => {
    const ext = policyOf([rule({ name: 'Outside email', when: when(card(email('contains', '@ext.com'))), decision: 'deny' })])
    expect(tracePolicy(ext, base, rawEnv).decision).toBe('1fa')
    expect(tracePolicy(ext, { ...base, attributes: { email: 'priya@ext.com' } }, rawEnv).decision).toBe('deny')
  })

  it('an Email not stated is still the person’s, and "is not" keeps its negation', () => {
    const notMo = policyOf([rule({ name: 'Not ours', when: when(card(email('is not', 'priya@mo.com'))), decision: 'deny' })])
    expect(tracePolicy(notMo, base, rawEnv).decision).toBe('1fa')
    expect(tracePolicy(notMo, { ...base, attributes: { email: 'someone@mo.com' } }, rawEnv).decision).toBe('deny')
  })

  it('a Username stated decides; blank is the person’s own', () => {
    const arun = policyOf([rule({ name: 'Arun', when: when(card(username('arun'))), decision: 'deny' })])
    expect(tracePolicy(arun, base, rawEnv).decision).toBe('1fa')
    expect(tracePolicy(arun, { ...base, attributes: { username: 'arun' } }, rawEnv).decision).toBe('deny')
    expect(tracePolicy(arun, { ...base, attributes: { username: '  ' } }, rawEnv).decision).toBe('1fa')
  })
})

describe('Sign-in time reads the date and time the form states', () => {
  const office = policyOf([rule({ name: 'Office hours', when: when(card(cond('schedule', 'within', ['Monday 09:00-18:00', 'Saturday 10:00-12:00']))), decision: 'deny' })])
  const at = (date: string, time: string): SignInFacts => ({ ...base, when: { date, time, timeZone: 'Asia/Kolkata', source: 'stated' } })

  it('in the hours of a day it holds: matches', () => {
    expect(tracePolicy(office, at('2026-12-07', '10:00'), rawEnv).decision).toBe('deny')
  })

  it('outside them, or on another day: does not', () => {
    expect(tracePolicy(office, at('2026-12-07', '19:00'), rawEnv).decision).toBe('1fa')
    expect(tracePolicy(office, at('2026-12-08', '10:00'), rawEnv).decision).toBe('1fa')
  })
})

describe('the form carries the attributes to the run', () => {
  const lib: RowsLibrary = { zones: [], fingerprints: [] }
  const both = policyOf([
    rule({ name: 'Secret', when: when(card(clearance('secret'))), decision: 'deny' }),
    rule({ name: 'Ext', when: when(card(email('contains', '@ext.com'))), decision: '2fa' }),
  ])
  const form: SignInForm = { ...emptyDraft('2026-12-07', '10:00'), personId: priya.id, appId: 'salesforce', attributes: { clearance: ' secret ', username: 'arun', email: '' } }

  it('rows read lists the attributes a rule reads, in the If menu’s order: user attributes, then the tenant’s', () => {
    const read = rowsRead([both], null, 'salesforce', lib)
    expect(read.attrs).toEqual([
      { typeId: 'user-attr', key: 'email' },
      { typeId: 'custom-attr', key: 'clearance' },
    ])
  })

  it('a rule set that reads no attribute asks for none', () => {
    expect(rowsRead([policyOf([rule({ name: 'Any', decision: 'deny' })])], null, 'salesforce', lib).attrs).toBeUndefined()
  })

  it('a run keeps only the attributes a rule reads, trimmed, the empty ones left out', () => {
    const read = rowsRead([both], null, 'salesforce', lib)
    const { facts } = factsOf(forRun(form, read), [])
    expect(facts.attributes).toEqual({ clearance: 'secret' })
    expect(tracePolicy(both, facts, rawEnv).decision).toBe('deny')
  })

  it('a form with no attributes states none, as before', () => {
    const read = rowsRead([both], null, 'salesforce', lib)
    const plain = { ...form, attributes: undefined }
    expect(factsOf(forRun(plain, read), []).facts.attributes).toBeUndefined()
  })

  it('facts back to a form keep what was stated, so a saved run reads the same', () => {
    const facts: SignInFacts = { ...base, attributes: { clearance: 'secret' } }
    expect(factsOf(formOf(facts, []), []).facts.attributes).toEqual({ clearance: 'secret' })
  })

  it('the Sign-in simulator page states every attribute the If menu offers, and every profile kind', () => {
    const page = pageRows(rowsRead([both], null, 'salesforce', lib))
    expect(page.attrs?.map((a) => a.key)).toEqual(['email', 'username', 'clearance'])
    expect([...(page.kinds ?? [])]).toEqual(['health', 'trusted'])
  })
})
