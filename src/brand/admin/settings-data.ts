import type { SettingValue } from './seed3-ops'

/* Today's Settings page data, shared with the Proposed Settings page (console/settings/ConsoleSettingsPage.tsx):
   the sections and their fields, the field context and the save checks. No components here. */

export type TabId = 'account' | 'users' | 'security' | 'notification'

type Opt = { value: string; label: string }
export type Field =
  | { kind: 'check'; key: string; label: string; hint?: string; children?: Field[] }
  | { kind: 'number'; key: string; label: string; min: number; max: number | string; unit?: string; tip?: string }
  | { kind: 'select'; key: string; label: string; options: Opt[]; tip?: string }
  | { kind: 'seg'; key: string; label: string; options: Opt[]; tip?: string }
  | { kind: 'text'; key: string; label: string; placeholder?: string; tip?: string }
  | { kind: 'secret'; key: string; label: string }
  | { kind: 'value'; key: string; label: string }
  | { kind: 'note'; title: string; body: string }
  | { kind: 'heading'; label: string; body?: string }
  | { kind: 'csp-ref' }
  | { kind: 'password-policy' }

export interface Section {
  id: string
  tab: TabId
  label: string
  /** The live section's lead line, where it says what the values are for. */
  lead?: string
  download?: boolean
  fields: Field[]
}

const LANGUAGES: Opt[] = [
  { value: 'en-us', label: 'English (US)' },
  { value: 'en-gb', label: 'English (UK)' },
  { value: 'de', label: 'German' },
  { value: 'it', label: 'Italian' },
  { value: 'pt', label: 'Português' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'ar', label: 'Arabic' },
]

export const SECTIONS: Section[] = [
  /* Account */
  {
    id: 'details',
    tab: 'account',
    label: 'Details',
    lead: 'You will need the following information to call our APIs',
    download: true,
    fields: [
      { kind: 'secret', key: 'customerKey', label: 'Customer key' },
      { kind: 'secret', key: 'apiKey', label: 'Customer API key' },
      { kind: 'secret', key: 'tokenKey', label: 'Customer token key' },
      { kind: 'value', key: 'version', label: 'Version number' },
    ],
  },
  {
    id: 'languages',
    tab: 'account',
    label: 'Languages',
    fields: [
      {
        kind: 'check',
        key: 'localization',
        label: 'Enable localization',
        hint: 'Users choose their language on the sign-in and sign-up pages. Email templates and custom attributes can then use other languages.',
      },
      { kind: 'select', key: 'defaultLanguage', label: 'Select default language', options: LANGUAGES },
    ],
  },
  {
    id: 'preferences',
    tab: 'account',
    label: 'Preferences',
    fields: [
      {
        kind: 'seg',
        key: 'dashboardLook',
        label: 'Look and feel of the end-user dashboard',
        options: [
          { value: 'modern', label: 'New modern look' },
          { value: 'classic', label: 'Old classic look' },
        ],
        tip: 'Switch to the new interface for a refreshed, modern experience.',
      },
    ],
  },
  /* Users */
  {
    id: 'onboarding',
    tab: 'users',
    label: 'User onboarding',
    fields: [
      { kind: 'note', title: 'Allow user to register', body: 'Set in Customization > Sign-in and registration branding > Basic settings.' },
      { kind: 'check', key: 'autoRegistration', label: 'Enable user auto registration', hint: 'System-generated random passwords will be assigned to users automatically.' },
      { kind: 'check', key: 'welcomeEmail', label: 'Enable sending welcome emails after user registration' },
      {
        kind: 'check',
        key: 'activationEmail',
        label: 'Enable sending activation email with password reset link after user registration',
        children: [{ kind: 'number', key: 'activationExpiry', label: 'Activation mail expiry time (in days)', min: 1, max: 30, unit: 'days' }],
      },
      { kind: 'check', key: 'inlineRegistration', label: 'Enable inline registration for users' },
      { kind: 'check', key: 'otpEmail', label: 'Verify user via OTP on email after registration' },
      { kind: 'check', key: 'otpPhone', label: 'Verify user via OTP on phone after registration' },
      { kind: 'check', key: 'skipKba', label: 'Skip alternate sign-in method (KBA) configuration during inline registration' },
      { kind: 'check', key: 'redirectToApp', label: 'Redirect user to SSO app after registration' },
      { kind: 'check', key: 'provisionOnRegister', label: 'Provision user to third-party app on registration' },
      {
        kind: 'check',
        key: 'usernameAlias',
        label: 'Enable username alias',
        hint: 'Allow users to sign in with multiple usernames across applications while tied to a single unique identity.',
      },
    ],
  },
  {
    id: 'reverification',
    tab: 'users',
    label: 'User reverification',
    fields: [
      {
        kind: 'check',
        key: 'reverify',
        label: 'Force user re-verification',
        hint: 'Users re-verify themselves periodically. Accounts that miss the re-verification window are disabled automatically.',
      },
    ],
  },
  {
    id: 'deletion',
    tab: 'users',
    label: 'User deletion',
    fields: [{ kind: 'check', key: 'allowDeletion', label: 'Allow users to request deletion of their accounts' }],
  },
  /* Security */
  {
    id: 'sign-in',
    tab: 'security',
    label: 'Sign-in and sign-out',
    fields: [
      { kind: 'check', key: 'preventConcurrent', label: 'Prevent concurrent sign-ins' },
      { kind: 'check', key: 'changeOnFirst', label: 'Force users to change password on first sign-in' },
      { kind: 'check', key: 'enforce2fa', label: 'Enforce users to set up their 2FA method on first sign-in' },
      {
        kind: 'check',
        key: 'sessionTimeout',
        label: 'Enable session time out',
        hint: 'Overrides the default IdP session time out of 90 minutes with a custom one.',
        /* INFERRED: the live page's session length field was not shown. */
        children: [{ kind: 'number', key: 'sessionMinutes', label: 'Session time out (in minutes)', min: 5, max: 1440, unit: 'min' }],
      },
      {
        kind: 'check',
        key: 'phoneSignIn',
        label: 'Enable sign-in with phone number',
        hint: 'Only when each user has a unique phone number. New users then need a unique phone number.',
      },
      { kind: 'check', key: 'passkey', label: 'Enable sign in with passkey', hint: 'Allow users to sign in using passkeys (FIDO2/WebAuthn).' },
      {
        kind: 'check',
        key: 'sharedSignIn',
        label: 'Enable shared user sign-in for end user dashboard',
        hint: 'Multiple users reach corporate resources and services with a single set of credentials.',
      },
      { kind: 'check', key: 'singleLogout', label: 'Enable single logout' },
      { kind: 'check', key: 'idpsByGroup', label: "Show IdPs based on user groups", hint: "Shows the configured IdPs based on the user's groups." },
      {
        kind: 'check',
        key: 'ntHash',
        label: 'Enable storing NT password hash for RADIUS applications',
        hint: 'Stores the NT password hash after a successful sign-in. Only for MSCHAPv2 or EAP-MSCHAPv2 RADIUS applications without an external RADIUS server.',
      },
      {
        kind: 'check',
        key: 'tacacs',
        label: 'Enable storing encrypted password for TACACS+ CHAP applications',
        hint: 'Stores the encrypted password after a successful sign-in. Only for CHAP authentication on TACACS+ applications.',
      },
    ],
  },
  {
    id: 'reset-password',
    tab: 'security',
    label: 'Reset password',
    fields: [
      {
        kind: 'check',
        key: 'recoverEmail',
        label: 'Enable password recovery via email',
        children: [
          { kind: 'check', key: 'linkRegistered', label: 'Send password reset link to registered email', hint: 'Sends a password reset link to the email address on the account.' },
          { kind: 'check', key: 'otpRegistered', label: 'Send OTP to registered email', hint: 'Sends a one-time passcode to the email address on the account.' },
          { kind: 'check', key: 'linkAlternate', label: 'Send password reset link to alternate email', hint: "Sends a password reset link to the user's alternate email." },
          { kind: 'check', key: 'otpAlternate', label: 'Send OTP to alternate email', hint: "Sends a one-time passcode to the user's alternate email." },
        ],
      },
      { kind: 'check', key: 'recoverPhone', label: 'Enable password recovery via phone' },
      { kind: 'check', key: 'recover2fa', label: 'Enable password recovery via 2FA' },
      { kind: 'password-policy' },
    ],
  },
  {
    id: 'mfa',
    tab: 'security',
    label: 'MFA',
    fields: [
      {
        kind: 'select',
        key: 'otpLength',
        label: 'OTP length',
        options: ['4', '5', '6', '7', '8'].map((n) => ({ value: n, label: n })),
        tip: 'The ideal OTP length is between 4 and 8.',
      },
      { kind: 'number', key: 'otpValidity', label: 'OTP validity (in mins)', min: 5, max: 60, unit: 'min', tip: 'Validity cannot be less than 5 mins.' },
      { kind: 'number', key: 'questionLimit', label: 'Security question limit', min: 3, max: 10, tip: 'Question limit cannot be less than 3.' },
      {
        kind: 'number',
        key: 'questionsToVerify',
        label: 'Number of questions to verify',
        min: 1,
        max: 'questionLimit',
        tip: 'Cannot be more than the security question limit.',
      },
      { kind: 'check', key: 'changeQuestions', label: 'Enable end users to change their questions' },
      { kind: 'check', key: 'adminMfa', label: 'Enable two factor (MFA) at sign-in for additional admin accounts' },
      { kind: 'number', key: 'deviceExpiry', label: 'Device profile expiry time (in days)', min: 1, max: 365, unit: 'days' },
      { kind: 'text', key: 'issuerName', label: 'Mobile app issuer name' },
    ],
  },
  {
    id: 'security-controls',
    tab: 'security',
    label: 'Security controls',
    fields: [
      { kind: 'check', key: 'noAutoSave', label: 'Prevent credentials auto-save', hint: 'Stops the browser from saving passwords.' },
      {
        kind: 'heading',
        label: 'Content-Security-Policy (CSP) directives',
        body: 'Each directive lists the sources the sign-in pages may load that kind of content from.',
      },
      { kind: 'text', key: 'frameAncestors', label: 'Frame ancestors', tip: 'If you set this, your organization may be open to clickjacking attacks.' },
      { kind: 'text', key: 'styleSrc', label: 'Style src' },
      { kind: 'text', key: 'imgSrc', label: 'Img src' },
      { kind: 'text', key: 'scriptSrc', label: 'Script src' },
      { kind: 'text', key: 'fontSrc', label: 'Font src' },
      { kind: 'csp-ref' },
    ],
  },
]

export function validate(v: Record<string, SettingValue>) {
  const errors: Record<string, string> = {}
  if (Number(v.questionsToVerify) > Number(v.questionLimit)) errors.questionsToVerify = 'Cannot be more than the security question limit.'
  if (Number(v.otpValidity) < 5) errors.otpValidity = 'Validity cannot be less than 5 mins.'
  if (Number(v.questionLimit) < 3) errors.questionLimit = 'Question limit cannot be less than 3.'
  if (!String(v.issuerName).trim()) errors.issuerName = 'Enter the issuer name.'
  return errors
}

export interface FieldCtx {
  values: Record<string, SettingValue>
  set: (key: string, v: SettingValue) => void
  errors: Record<string, string>
  revealed: string[]
  setRevealed: (v: string[]) => void
  copy: (label: string, value: string) => void
}
