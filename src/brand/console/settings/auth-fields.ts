import type { PasswordPolicy } from './password-store'
import type { ProposedAuth } from './auth-store'

/* Every field the Proposed Authentication methods tabs draw: General settings and Password. Search builds its entries
   from these lists, and the components read their labels from here, so a label is written once. */

export const PROPOSED_GENERAL_FIELDS: { key: keyof ProposedAuth; label: string }[] = [
  { key: 'forAdmins', label: 'Additional admins' },
  { key: 'mobileIssuer', label: 'Mobile issuer name' },
  { key: 'deviceExpiryDays', label: 'Device profile expiry' },
  { key: 'enforceSetupOnFirstSignIn', label: 'Require two-step setup at first sign-in' },
  { key: 'passkeySignIn', label: 'Allow sign-in with a passkey' },
]

export const PASSWORD_FIELDS: { key: keyof PasswordPolicy; label: string }[] = [
  { key: 'minLength', label: 'Minimum length in characters' },
  { key: 'maxLength', label: 'Maximum length in characters' },
  { key: 'allowedSymbols', label: 'Allowed symbols' },
  { key: 'expiryDays', label: 'Password expires after (days)' },
  { key: 'requireLower', label: 'Require lowercase letter' },
  { key: 'requireUpper', label: 'Require uppercase letter' },
  { key: 'requireNumber', label: 'Require number (0-9)' },
  { key: 'requireSymbol', label: 'Require symbol' },
  { key: 'restrictEmail', label: 'Restrict use of email in password' },
  { key: 'restrictUsername', label: 'Restrict use of username in password' },
  { key: 'restrictFirstName', label: 'Restrict use of first name in password' },
  { key: 'restrictLastName', label: 'Restrict use of last name in password' },
  { key: 'maxSimilar', label: 'Maximum similar characters allowed' },
  { key: 'history', label: 'Password history' },
  { key: 'unlockByForgotPassword', label: 'Unlock an account with the forgot password option' },
  { key: 'maxAttempts', label: 'Maximum sign-in attempts' },
  { key: 'lockoutMinutes', label: 'Account lockout duration' },
  { key: 'recoverEmail', label: 'Recover password by email' },
  /* Today's four options under recovery by email (Settings → Security → Reset password), in its words and order. */
  { key: 'linkRegistered', label: 'Send password reset link to registered email' },
  { key: 'otpRegistered', label: 'Send OTP to registered email' },
  { key: 'linkAlternate', label: 'Send password reset link to alternate email' },
  { key: 'otpAlternate', label: 'Send OTP to alternate email' },
  { key: 'recoverPhone', label: 'Recover password by phone' },
  { key: 'recover2fa', label: 'Recover password by two-step verification' },
  { key: 'changeAfterAdminReset', label: 'Require a new password at the next sign-in after an admin resets it' },
  { key: 'changeOnFirstSignIn', label: 'Require a new password at first sign-in' },
]

export const labelOf = (list: { key: string; label: string }[], key: string): string => list.find((f) => f.key === key)?.label ?? key

/** The Password tab's settings drawn only while another is on, by key: where a search hit lands while its row is hidden. */
export const PASSWORD_PARENT: Partial<Record<keyof PasswordPolicy, keyof PasswordPolicy>> = {
  linkRegistered: 'recoverEmail',
  otpRegistered: 'recoverEmail',
  linkAlternate: 'recoverEmail',
  otpAlternate: 'recoverEmail',
}
