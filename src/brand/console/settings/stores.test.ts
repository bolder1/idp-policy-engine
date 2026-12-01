import { describe, expect, it } from 'vitest'
import { PROPOSED_AUTH_SEED, readProposedAuth } from './auth-store'
import { LOCKOUT_OPTIONS, PASSWORD_SEED, readPasswordPolicy, validatePassword } from './password-store'
import * as authStore from './auth-store'
import * as passwordStore from './password-store'

describe('proposed auth store', () => {
  it('starts from the seed', () => {
    expect(PROPOSED_AUTH_SEED).toEqual({
      forAdmins: true,
      mobileIssuer: 'miniOrange',
      deviceExpiryDays: '90',
      enforceSetupOnFirstSignIn: false,
      passkeySignIn: false,
    })
    expect(readProposedAuth().deviceExpiryDays).toBe('90')
  })
  it('returns what was last written', () => {
    authStore.writeProposedAuth({ ...PROPOSED_AUTH_SEED, passkeySignIn: true, deviceExpiryDays: '30' })
    expect(readProposedAuth().passkeySignIn).toBe(true)
    expect(readProposedAuth().deviceExpiryDays).toBe('30')
    authStore.writeProposedAuth(PROPOSED_AUTH_SEED)
  })
})

describe('password store', () => {
  it('returns what was last written', () => {
    passwordStore.writePasswordPolicy({ ...PASSWORD_SEED, minLength: 12 })
    expect(readPasswordPolicy().minLength).toBe(12)
    passwordStore.writePasswordPolicy(PASSWORD_SEED)
    expect(readPasswordPolicy()).toEqual(PASSWORD_SEED)
  })
  it('accepts the seed', () => {
    expect(validatePassword(PASSWORD_SEED)).toEqual({})
  })
  it('flags a minimum under 1', () => {
    expect(validatePassword({ ...PASSWORD_SEED, minLength: 0 }).minLength).toBeTruthy()
  })
  it('flags a maximum under the minimum', () => {
    expect(validatePassword({ ...PASSWORD_SEED, minLength: 10, maxLength: 8 }).maxLength).toBeTruthy()
  })
  it('flags symbols that hold a letter or digit', () => {
    expect(validatePassword({ ...PASSWORD_SEED, allowedSymbols: '!a' }).allowedSymbols).toBeTruthy()
    expect(validatePassword({ ...PASSWORD_SEED, allowedSymbols: '!7' }).allowedSymbols).toBeTruthy()
    expect(validatePassword({ ...PASSWORD_SEED, allowedSymbols: '!@#' }).allowedSymbols).toBeUndefined()
  })
  it('flags a negative expiry', () => {
    expect(validatePassword({ ...PASSWORD_SEED, expiryDays: -1 }).expiryDays).toBeTruthy()
  })
  it('lists the 17 lockout options', () => {
    expect(LOCKOUT_OPTIONS).toHaveLength(17)
    expect(LOCKOUT_OPTIONS[0]).toEqual({ minutes: 5, label: '5 min' })
    expect(LOCKOUT_OPTIONS[16]).toEqual({ minutes: 5256000, label: 'Permanent' })
  })
})
