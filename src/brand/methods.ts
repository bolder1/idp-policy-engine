/* ---------------------------------------------------------------------------
   The authentication catalogue, read off the live console — Setup 2FA for
   Admin, 2FA Options For EndUsers, and Alternate 2FA Login Methods.

   The console spreads these 21 methods across five pages grouped three
   different ways, and gives each method FOUR independent states that no single
   screen ever shows together:

     configured — set up with a provider or credentials. Without it the rest is
                  moot, and it is the state buried behind an "Edit" link.
     active     — switched on for the tenant at all.
     allowed    — users may self-select it during enrolment.
     default    — auto-assigned to new users before they enrol in anything.

   "Why can't this user pick Google Authenticator?" currently takes two pages
   and a guess. Holding all four on the method is the point of consolidating.

   Grouping is by ASSURANCE, not by delivery channel the way the console does
   it. Channel is an implementation detail; how phishable a factor is is the
   decision the admin is actually making. The channel is kept alongside because
   admins already know the product by it.
   --------------------------------------------------------------------------- */

import { shows } from './rollout'

/* The testers' sheet, 28 Nov 2026, Authentication Methods Issues (the rollout table's `methodsSheetFixes`): the wording
   fixes below, RSA's one name, and the rest of the entry where its screens read it. Off, every word is as it was. */
export const SHEET_FIXES: boolean = shows('methodsSheetFixes')
/** OTP over WhatsApp in the SMS family, as the live console has it (rollout.ts whatsappOtp). */
export const WHATSAPP_OTP: boolean = shows('whatsappOtp')

/* Passkeys and FIDO2 / Passkey told apart (owner, 28 Nov 2026: "keep both, make it clear"; the rollout table's
   `passkeysApart`). Passkeys signs in without a password; FIDO2 / Passkey is a second step after it. */
export const PASSKEYS_APART: boolean = shows('passkeysApart')

/* RSA by one name (the sheet): the live end-user page, the family and the configure form all say "RSA Authenticator
   (SecurID)", and the catalogue said "RSA MFA (SecurID)". Rules name methods by name, so a rule saved under the old one
   still counts as using RSA (`FORMER_NAMES`). */
export const RSA_NAME: string = SHEET_FIXES ? 'RSA Authenticator (SecurID)' : 'RSA MFA (SecurID)'

/** Names a method went by before, per id: a rule that still says one of them names that method. */
export const FORMER_NAMES: Readonly<Record<string, readonly string[]>> = SHEET_FIXES ? { rsa: ['RSA MFA (SecurID)'] } : {}

export type MethodTier = 'Phishing-resistant' | 'App-based' | 'Delivery-based' | 'Knowledge & tokens'

export type MethodSetting =
  | { kind: 'toggle'; id: string; label: string; help?: string; value: boolean }
  | { kind: 'select'; id: string; label: string; help?: string; value: string; options: string[] }

/* What a method is FOR, which is the axis the screen now sorts on.

   The catalogue used to hold only second factors, and the three ways a session
   can START — password, passkeys, magic link — lived as local state in a
   component, because they were drawn as a block above the list rather than as
   part of it. That made them unsearchable, unfilterable, and absent from every
   count on the page: "21 methods" was never the number of ways into this
   tenant.

   They are catalogue entries now, marked by use. Recovery is deliberately NOT
   one of these values — a method can be a second factor AND a way back in, and
   three of them are, so it stays the separate `alsoRecovery` flag it always
   was. `use` says what a method IS; `alsoRecovery` says what it can also do. */
export type MethodUse = 'primary' | 'second'

export interface AuthMethod {
  id: string
  name: string
  use: MethodUse
  tier: MethodTier
  /** The console's own channel grouping, kept because admins know it. */
  channel: string
  description: string
  /** The row's line, where the description runs past one. The description then
      keeps the rest, on the tip beside the name — the line to scan by, the tip
      for the row a reader stops on. Absent where the description IS one line,
      and the row then carries no tip at all. */
  summary?: string
  configured: boolean
  active: boolean
  allowed: boolean
  enrolled?: number
  /** Only methods needing no prior enrolment can be a tenant-wide default. */
  canBeDefault?: boolean
  /** Shared with the Recovery configuration, so turning it off has reach. */
  alsoRecovery?: boolean
  /** Lives on the method, not in a shared "Advanced Options" list. */
  settings?: MethodSetting[]
  /** SMS, email and voice draw down a purchased balance. */
  balance?: { label: string; remaining: number }
  /* On for everyone and not the tenant's to change — password, and nothing
     else. The row says so in words rather than showing a switch it would have
     to refuse. */
  locked?: boolean
}

export const METHOD_TIERS: { name: MethodTier; blurb: string }[] = [
  {
    name: 'Phishing-resistant',
    blurb: 'Cryptographically bound to the site. Cannot be replayed, intercepted, or handed over by a user who was asked nicely.',
  },
  {
    name: 'App-based',
    blurb: 'A code or prompt on a device the user already registered. Not interceptable in transit, though a convincing prompt can still be approved.',
  },
  {
    name: 'Delivery-based',
    blurb: 'Sent over SMS, email, or voice. Familiar and effective, but the channel itself can be intercepted, redirected, or SIM-swapped.',
  },
  {
    name: 'Knowledge & tokens',
    blurb: 'Something remembered, or a code from a separate device. Useful as a fallback, weak as a primary factor.',
  },
]

export const AUTH_METHODS: AuthMethod[] = [
  /* --- How a session starts ------------------------------------------------
     Three entries that were never in this array and should always have been.

     Password is `configured` and `active` and cannot be otherwise: it is the
     one method every account has whether or not anything else is switched on,
     and a screen listing twenty-one ways to prove an identity while never
     mentioning the one everybody actually uses reads as though passwords had
     been turned off. It carries `locked` so the row states the fact instead of
     offering a switch that refuses the click.

     The other two REPLACE the password rather than following it, which is what
     makes them primary and not second factors. */
  {
    id: 'password',
    use: 'primary',
    name: 'Password',
    tier: 'Knowledge & tokens',
    channel: 'Password',
    description: 'Standard password sign-in, enabled for every user in this tenant.',
    configured: true,
    active: true,
    allowed: true,
    locked: true,
  },
  {
    id: 'passkey-primary',
    use: 'primary',
    name: 'Passkeys',
    tier: 'Phishing-resistant',
    /* Same reasoning as the magic link: the ceremony is biometric, the job is
       starting a session. FIDO2 / Passkey stays in Biometrics, because that one
       IS a second factor — the two are the same technology doing two jobs, and
       the family says which job. */
    channel: 'Password',
    description: PASSKEYS_APART
      ? 'Sign in without a password: Face ID, a fingerprint or a security key. Nothing a lookalike site can reuse.'
      : 'Sign in with the device — Face ID, a fingerprint, or a security key. No password typed, and nothing a lookalike site can reuse.',
    summary: PASSKEYS_APART
      ? 'Sign in without a password: Face ID, a fingerprint or a security key.'
      : 'Sign in with the device — Face ID, a fingerprint, or a security key.',
    configured: true,
    active: true,
    allowed: true,
  },
  {
    id: 'magic-link',
    use: 'primary',
    name: 'Magic link',
    tier: 'Delivery-based',
    /* Filed under Password rather than Email. It arrives by email, which is
       what the Email family is about — but this one REPLACES the password
       rather than following it, and filing it by delivery would put a way of
       starting a session inside a family of second factors. */
    channel: 'Password',
    description:
      'A one-click sign-in link sent to the address on the account. Convenient, and only ever as strong as the mailbox behind it.',
    summary: 'A one-click sign-in link sent to the address on the account.',
    configured: true,
    active: false,
    allowed: false,
  },

  // --- Phishing-resistant ---------------------------------------------------
  {
    id: 'fido2',
    use: 'second',
    name: 'FIDO2 / Passkey',
    tier: 'Phishing-resistant',
    channel: 'Biometrics',
    description: PASSKEYS_APART
      ? "A second step after the password: the device's PIN, Face ID, fingerprint or Touch ID. Bound to the site, so a lookalike site cannot use it."
      : 'Device password, PIN, Face ID, fingerprint, or Touch ID. Bound to the origin, so a lookalike site cannot use it.',
    summary: PASSKEYS_APART ? "After the password: the device's PIN, Face ID, fingerprint or Touch ID." : 'Device password, PIN, Face ID, fingerprint or Touch ID.',
    configured: true,
    active: true,
    allowed: true,
    enrolled: 1203,
  },
  /* The Biometrics family's second method (owner, 21 Sep 2026), and the one the
     MFA sheet always had: its Biometric family lists FIDO2 and Digital Persona,
     which is twenty-two methods to this catalogue's twenty-one until now. Off
     until an admin turns it on. The tier is the sheet's. */
  {
    id: 'digital-persona',
    use: 'second',
    name: 'DigitalPersona',
    tier: 'Phishing-resistant',
    channel: 'Biometrics',
    description: 'Fingerprint sign-in on an HID DigitalPersona reader.',
    configured: true,
    active: false,
    allowed: false,
  },
  {
    id: 'cac',
    use: 'second',
    name: 'CAC Card',
    tier: 'Phishing-resistant',
    channel: 'Smart Cards',
    /* A CAC/PIV card goes in a reader; nothing is tapped (the sheet). */
    description: SHEET_FIXES
      ? 'Insert a CAC/PIV card and pick the trusted client certificate the browser presents.'
      : 'Tap a CAC/PIV card and pick the trusted client certificate the browser presents.',
    summary: SHEET_FIXES ? 'Insert a CAC/PIV card and pick a trusted client certificate.' : 'Tap a CAC/PIV card and pick a trusted client certificate.',
    configured: true,
    active: false,
    allowed: false,
    settings: [
      {
        kind: 'toggle',
        id: 'ca-chain',
        label: 'CA chain uploaded',
        help: 'Required before a card can be validated.',
        value: false,
      },
    ],
  },

  // --- App-based ------------------------------------------------------------
  {
    id: 'mo-push',
    use: 'second',
    name: 'miniOrange Push',
    tier: 'App-based',
    channel: 'miniOrange Authenticator',
    description: 'Push notification to the miniOrange Authenticator app to accept or deny.',
    configured: true,
    active: true,
    allowed: true,
    enrolled: 1203,
    settings: [
      {
        kind: 'toggle',
        id: 'biometric',
        label: 'Require biometric to approve',
        help: 'The user unlocks with a fingerprint or face before the prompt is accepted.',
        value: true,
      },
      {
        kind: 'toggle',
        id: 'number-match',
        label: 'Number matching',
        help: 'The user types a number shown on screen rather than tapping Accept. This is what stops prompt-bombing.',
        value: true,
      },
    ],
  },
  {
    id: 'mo-otp',
    use: 'second',
    name: 'miniOrange OTP',
    tier: 'App-based',
    channel: 'miniOrange Authenticator',
    description: SHEET_FIXES ? 'A 6- to 8-digit code from the miniOrange Authenticator app.' : 'A 6 to 8 digit code from the miniOrange Authenticator app.',
    configured: true,
    active: true,
    allowed: true,
    enrolled: 1203,
  },
  {
    id: 'mo-qr',
    use: 'second',
    name: 'miniOrange QR Verify',
    tier: 'App-based',
    channel: 'miniOrange Authenticator',
    description: 'Scan a barcode on screen with the miniOrange Authenticator app.',
    configured: true,
    active: false,
    allowed: false,
  },
  {
    id: 'google-auth',
    use: 'second',
    name: 'Google Authenticator',
    tier: 'App-based',
    channel: 'Authenticator App',
    description: 'Scan a QR code once; the app then produces a 6-digit code every 30 seconds.',
    summary: 'Scan a QR code once; the app makes a code every 30 seconds.',
    configured: true,
    active: true,
    allowed: true,
    enrolled: 847,
  },
  {
    id: 'ms-auth',
    use: 'second',
    name: 'Microsoft Authenticator',
    tier: 'App-based',
    channel: 'Authenticator App',
    description: 'A 6-digit passcode generated by the Microsoft Authenticator app.',
    configured: true,
    active: true,
    allowed: true,
    enrolled: 312,
  },
  {
    id: 'ms-push',
    use: 'second',
    name: 'Microsoft Push',
    tier: 'App-based',
    channel: 'Authenticator App',
    description: 'Push notifications via Azure NPS. Needs the NPS configuration before it can send anything.',
    summary: 'Push notifications via Azure NPS.',
    configured: true,
    active: false,
    allowed: false,
  },
  {
    id: 'authy',
    use: 'second',
    name: 'Authy Authenticator',
    tier: 'App-based',
    channel: 'Authenticator App',
    description: 'A 6-digit passcode generated by the Authy app.',
    configured: true,
    active: false,
    allowed: false,
  },
  {
    id: 'rsa',
    use: 'second',
    name: RSA_NAME,
    tier: 'App-based',
    channel: 'RSA Authenticator',
    description: 'A SecurID tokencode, an RSA display token, or a push — whichever the user holds.',
    summary: 'A SecurID tokencode, a display token, or a push.',
    configured: false,
    active: false,
    allowed: false,
  },

  // --- Delivery-based -------------------------------------------------------
  {
    id: 'otp-sms',
    use: 'second',
    name: 'OTP over SMS',
    tier: 'Delivery-based',
    channel: 'SMS',
    description: SHEET_FIXES ? 'A 4- to 8-digit code sent by text message.' : 'A 4 to 8 digit code by text message.',
    configured: true,
    active: false,
    allowed: true,
    enrolled: 512,
    canBeDefault: true,
    balance: { label: 'SMS transactions', remaining: 0 },
  },
  {
    id: 'sms-link',
    use: 'second',
    name: 'SMS Link',
    tier: 'Delivery-based',
    channel: 'SMS',
    description: 'A text with a link to accept or deny the sign-in.',
    configured: true,
    active: false,
    allowed: false,
    canBeDefault: true,
    balance: { label: 'SMS transactions', remaining: 0 },
  },
  {
    id: 'otp-sms-email',
    use: 'second',
    name: 'OTP over SMS and Email',
    tier: 'Delivery-based',
    channel: 'SMS',
    description: SHEET_FIXES
      ? 'The same code by text message and email, so either one can be used.'
      : 'The same code sent by both text and email, so either one can be used.',
    configured: true,
    active: false,
    allowed: false,
    canBeDefault: true,
  },
  ...(WHATSAPP_OTP
    ? [
        {
          id: 'otp-whatsapp',
          use: 'second' as const,
          name: 'OTP over WhatsApp',
          tier: 'Delivery-based' as const,
          channel: 'SMS',
          description: 'A one-time code sent on WhatsApp, to the number the user registered with WhatsApp.',
          configured: true,
          active: false,
          allowed: false,
        },
      ]
    : []),
  {
    id: 'otp-email',
    use: 'second',
    name: 'OTP over Email',
    tier: 'Delivery-based',
    channel: 'Email',
    description: SHEET_FIXES ? 'A 4- to 8-digit code sent by email.' : 'A 4 to 8 digit code by email.',
    configured: true,
    active: true,
    allowed: true,
    enrolled: 612,
    canBeDefault: true,
    balance: { label: 'Email transactions', remaining: 10 },
  },
  {
    id: 'email-link',
    use: 'second',
    name: 'Email Link',
    tier: 'Delivery-based',
    channel: 'Email',
    description: 'An email with a link to accept or deny the sign-in.',
    configured: true,
    active: false,
    allowed: true,
    canBeDefault: true,
  },
  {
    id: 'otp-alt-email',
    use: 'second',
    name: 'OTP over Alternate Email',
    tier: 'Delivery-based',
    channel: 'Email',
    description: 'A code to the backup address on the profile. Also offered as a recovery method.',
    summary: 'A code to the backup address on the profile.',
    configured: true,
    active: false,
    allowed: false,
    canBeDefault: true,
    alsoRecovery: true,
  },
  {
    id: 'otp-call',
    use: 'second',
    name: 'OTP over Phone Call',
    tier: 'Delivery-based',
    channel: 'Call Verification',
    description: 'An automated voice call reading out a 4-digit code.',
    configured: true,
    active: false,
    allowed: false,
    balance: { label: 'Call transactions', remaining: 0 },
  },

  // --- Knowledge & tokens ---------------------------------------------------
  {
    id: 'kba',
    use: 'second',
    name: 'Security Questions',
    tier: 'Knowledge & tokens',
    channel: 'Security Questions',
    description: 'Knowledge-based answers only the user should know. Shared with the Recovery configuration.',
    summary: 'Knowledge-based answers only the user should know.',
    configured: true,
    active: true,
    allowed: true,
    enrolled: 390,
    alsoRecovery: true,
  },
  {
    id: 'grid',
    use: 'second',
    name: 'Grid Pattern',
    tier: 'Knowledge & tokens',
    channel: 'Grid Pattern',
    description: 'The user picks a sequence of squares on a grid at setup and repeats it to sign in.',
    summary: 'The user repeats a sequence of squares chosen at setup.',
    configured: true,
    active: false,
    allowed: false,
    settings: [
      {
        kind: 'select',
        id: 'grid-size',
        label: 'Grid size',
        help: 'Changing this forces everyone already enrolled to set their pattern up again.',
        value: '5x5',
        options: ['4x4', '5x5', '6x6', '7x7', '8x8'],
      },
      {
        kind: 'select',
        id: 'grid-len',
        label: 'Pattern length',
        help: 'How many squares the user selects.',
        value: '5',
        options: ['4', '5', '6', '7', '8'],
      },
      {
        kind: 'toggle',
        id: 'grid-click',
        label: 'Clickable grid',
        help: 'Off means the grid is a reference only and the values are typed.',
        value: true,
      },
    ],
  },
  {
    id: 'yubikey',
    use: 'second',
    name: 'Yubikey Token',
    tier: 'Knowledge & tokens',
    channel: 'Hardware Token',
    description:
      'A USB token that types a one-time key. In OTP mode this is still phishable — use it in FIDO2 mode for phishing resistance.',
    summary: 'A USB token that types a one-time key.',
    configured: true,
    active: false,
    allowed: false,
  },
  {
    id: 'display-token',
    use: 'second',
    name: 'Display Token',
    tier: 'Knowledge & tokens',
    channel: 'Hardware Token',
    description: 'A keyfob showing a rotating code, assigned per user by serial number.',
    configured: false,
    active: false,
    allowed: false,
    canBeDefault: true,
  },
]

/* The methods a rule can name, by the names the Authentication methods page
   gives them (AUTH_METHODS, above).

   It was seven generic names — "TOTP Authenticator", "SMS / OTP" — while every
   seeded rule and the Authentication methods page said "Google Authenticator"
   and "OTP over SMS". A stored name the picker did not offer showed as ticked
   in the card and unticked in the list, and could not be cleared (24 Sep 2026,
   for the showcase's "password, then Google Authenticator"). One vocabulary. */
export const RULE_METHODS: string[] = [
  'miniOrange Push',
  'miniOrange OTP',
  'Google Authenticator',
  'Microsoft Authenticator',
  'OTP over SMS',
  'OTP over Email',
  'FIDO2 / Passkey',
  'Yubikey Token',
  'Security Questions',
]

/** The tenant-wide default applied before a user enrols in anything. */
export const DEFAULT_METHOD_ID = 'otp-email'

export const methodById = (id: string) => AUTH_METHODS.find((m) => m.id === id)
export const methodByName = (n: string) => AUTH_METHODS.find((m) => m.name === n)

/* A method as one RULE sees it (owner, 26 Oct 2026). miniOrange Push's two options, Require biometric to approve and
   Number matching, moved from the tenant's Settings tab onto the rule, so what the rule says wins over the catalogue's
   default for that method alone. Every other method, and a rule that says nothing, is the method untouched (the same
   object), so a caller that never heard of this changes nothing. */
export function withRuleOptions(m: AuthMethod, rule: { pushBiometric?: boolean; pushNumberMatching?: boolean }): AuthMethod {
  if (m.id !== 'mo-push' || (rule.pushBiometric === undefined && rule.pushNumberMatching === undefined)) return m
  const over: Record<string, boolean | undefined> = { biometric: rule.pushBiometric, 'number-match': rule.pushNumberMatching }
  return { ...m, settings: m.settings?.map((s) => (s.kind === 'toggle' && over[s.id] !== undefined ? { ...s, value: over[s.id] as boolean } : s)) }
}

/* Why a method is not available to users, in the order the admin has to fix
   it. Configuration comes first because activating an unconfigured method
   silently does nothing. */
export function methodBlocker(m: AuthMethod): string | null {
  if (!m.configured) return 'Not configured yet'
  if (!m.active) return 'Switched off for this tenant'
  if (!m.allowed) return 'Not offered to end users'
  return null
}

/* Every method switched on in the running prototype, for testing (owner, 21 Oct 2026: "make all the toggles on, so I do not
   have to do it again and again"). The test suites keep the seed as it was. Set to false to start from the seed. */
export const ALL_METHODS_ON = true
export const allOn = (list: AuthMethod[]): AuthMethod[] => (ALL_METHODS_ON && import.meta.env.MODE !== 'test' ? list.map((m) => ({ ...m, active: true, allowed: true })) : list)
