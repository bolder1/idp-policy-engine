import { useSyncExternalStore } from 'react'

import { tenantSettings } from '../../admin/seed3-ops'

/* The password policy shown in Proposed Authentication methods → Password. Fields and defaults follow the live
   console's Password Policy page; the reset settings start where Today's Settings → Security → Reset password does.
   Kept in memory for this load; nothing is written to storage. */

export interface PasswordPolicy {
  minLength: number
  maxLength: number
  allowedSymbols: string
  expiryDays: number
  requireLower: boolean
  requireUpper: boolean
  requireNumber: boolean
  requireSymbol: boolean
  restrictEmail: boolean
  restrictUsername: boolean
  restrictFirstName: boolean
  restrictLastName: boolean
  maxSimilar: number
  history: number
  unlockByForgotPassword: boolean
  maxAttempts: number
  lockoutMinutes: number
  changeAfterAdminReset: boolean
  changeOnFirstSignIn: boolean
  recoverEmail: boolean
  /* Under recovery by email, as Today draws them: the reset link or an OTP, to the registered or the alternate email. */
  linkRegistered: boolean
  otpRegistered: boolean
  linkAlternate: boolean
  otpAlternate: boolean
  recoverPhone: boolean
  recover2fa: boolean
}

/** Today's reset-password values as its Settings seed holds them (admin/seed3-ops.ts `tenantSettings`). */
const TODAY = tenantSettings.get().values
const todayOn = (key: string): boolean => TODAY[key] === true

export const PASSWORD_SEED: PasswordPolicy = {
  minLength: 6,
  maxLength: 15,
  allowedSymbols: '!@#$%^&*',
  expiryDays: 0,
  requireLower: true,
  requireUpper: false,
  requireNumber: true,
  requireSymbol: false,
  restrictEmail: false,
  restrictUsername: false,
  restrictFirstName: false,
  restrictLastName: false,
  maxSimilar: 2,
  history: 0,
  unlockByForgotPassword: false,
  maxAttempts: 3,
  lockoutMinutes: 30,
  changeAfterAdminReset: false,
  changeOnFirstSignIn: false,
  recoverEmail: todayOn('recoverEmail'),
  linkRegistered: todayOn('linkRegistered'),
  otpRegistered: todayOn('otpRegistered'),
  linkAlternate: todayOn('linkAlternate'),
  otpAlternate: todayOn('otpAlternate'),
  recoverPhone: todayOn('recoverPhone'),
  recover2fa: todayOn('recover2fa'),
}

/* The live Account Lockout Duration options, in order. Permanent is the live console's own value. */
export const LOCKOUT_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 5, label: '5 min' },
  { minutes: 10, label: '10 min' },
  { minutes: 20, label: '20 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 hour' },
  { minutes: 240, label: '4 hours' },
  { minutes: 480, label: '8 hours' },
  { minutes: 960, label: '16 hours' },
  { minutes: 1440, label: '1 day' },
  { minutes: 2880, label: '2 days' },
  { minutes: 7200, label: '5 days' },
  { minutes: 14400, label: '10 days' },
  { minutes: 43200, label: '30 days' },
  { minutes: 129600, label: '3 months' },
  { minutes: 259200, label: '6 months' },
  { minutes: 525600, label: '1 year' },
  { minutes: 5256000, label: 'Permanent' },
]

export function validatePassword(p: PasswordPolicy): Partial<Record<keyof PasswordPolicy, string>> {
  const errors: Partial<Record<keyof PasswordPolicy, string>> = {}
  if (!Number.isFinite(p.minLength) || p.minLength < 1) errors.minLength = 'Enter a minimum length of 1 or more.'
  if (!Number.isFinite(p.maxLength) || p.maxLength < p.minLength) errors.maxLength = 'Enter a maximum length that is at least the minimum.'
  if (/[A-Za-z0-9]/.test(p.allowedSymbols)) errors.allowedSymbols = 'Should not contain any digits or alphabets.'
  if (!Number.isFinite(p.expiryDays) || p.expiryDays < 0) errors.expiryDays = 'Enter 0 or more days.'
  return errors
}

let current: PasswordPolicy = PASSWORD_SEED
const listeners = new Set<() => void>()

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const readPasswordPolicy = (): PasswordPolicy => current

export function writePasswordPolicy(next: PasswordPolicy): void {
  current = next
  listeners.forEach((l) => l())
}

export function usePasswordPolicy(): [PasswordPolicy, (next: PasswordPolicy) => void] {
  const value = useSyncExternalStore(subscribe, readPasswordPolicy, () => PASSWORD_SEED)
  return [value, writePasswordPolicy]
}
