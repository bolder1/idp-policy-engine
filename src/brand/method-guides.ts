/* -----------------------------------------------------------------------------
   The live console's own links for each second-factor method (rollout
   `userMethodGuides`, Design only; owner, 14 Dec 2026: "wherever you can find
   an external link you can add this option ... outside").

   Read from the live Setup 2FA page (login.xecurify.com, Setup 2FA for Admin,
   14 Dec 2026), where each method carries a "Setup Guide" link to miniorange.com.
   Only the links read there are listed; a method with none (the miniOrange app,
   passkeys, Grid Pattern) shows no link rather than a guessed one.
   -------------------------------------------------------------------------- */

const DOCS = 'https://www.miniorange.com/iam/content-library/admin-docs/configure-mfa-methods-for-admins/'

export interface MethodLink {
  label: string
  href: string
}

const GUIDE: Record<string, string> = {
  'otp-sms': `${DOCS}#otp-over-sms`,
  'sms-link': `${DOCS}#sms-link-method`,
  'otp-sms-email': `${DOCS}#otp-over-sms-and-email`,
  'otp-email': `${DOCS}#otp-over-email`,
  'email-link': `${DOCS}#email-link`,
  'google-auth': `${DOCS}#google-authenticator`,
  'ms-auth': `${DOCS}#microsoft-authenticator`,
  'ms-push': 'https://www.miniorange.com/iam/integrations/configure-microsoft-push-notification',
  authy: `${DOCS}#authy-authenticator`,
  'otp-call': `${DOCS}#phone-verification`,
  /* The anchors the docs page has (read 14 Dec 2026): `#yubikey`, `#display-hardware-token` and `#step6` were
     guesses that landed at the page's top. */
  yubikey: `${DOCS}#YubiKey`,
  'display-token': `${DOCS}#hardware-token`,
  kba: `${DOCS}#security-questions`,
}

/* Beside the guide, the other outside link the live page gives a method: Phone Call's "Contact Us". */
const EXTRA: Record<string, MethodLink[]> = {
  'otp-call': [{ label: 'Contact us', href: 'https://www.miniorange.com/contact' }],
}

/* The live page's own-provider links under each method's Edit (Setup 2FA, 14 Dec 2026). They open pages the prototype
   does not build yet, so the card says "Coming soon" rather than leaving the console. */
const PROVIDERS: Record<string, string[]> = {
  'otp-sms': ['SMS provider'],
  'sms-link': ['SMS provider'],
  'otp-sms-email': ['SMS provider', 'Email provider'],
  'otp-whatsapp': ['WhatsApp provider'],
  'otp-email': ['Email provider'],
  'email-link': ['Email provider'],
  'otp-alt-email': ['Email provider'],
  'otp-call': ['SMS provider'],
}

/** The own-provider pages a method can send through, as "Set up your own …" links. */
export function methodProviders(id: string): string[] {
  return PROVIDERS[id] ?? []
}

/** The links a method's card shows, the setup guide first. Empty when the live page gives none. */
export function methodLinks(id: string): MethodLink[] {
  const guide = GUIDE[id]
  return [...(guide ? [{ label: 'Setup guide', href: guide }] : []), ...(EXTRA[id] ?? [])]
}
