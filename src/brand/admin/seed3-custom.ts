import { collection, record } from './collection'

/* -----------------------------------------------------------------------------
   Seed data for Customization > Login and registration branding, Custom providers, and Email and SMS templates, the
   live console's pages (read 26 Nov 2026, docs/research/admin-pages-26-nov/B-customization-and-automations.md §1–3).

   Fields, order and defaults are the live console's, in sentence case and "sign-in" for its "login". No real secrets:
   every key and token is empty or a placeholder. The template list is the live page's; each template's description,
   tags, subject and body beyond Welcome email and OTP over SMS are inferred from its name.
   -------------------------------------------------------------------------- */

/* --- Login and registration branding ------------------------------------------------------------------------------- */

export interface BrandLabels {
  signInHeading: string
  forgotHeading: string
  passwordChangedText: string
  idpTitle: string
  appsHeader: string
}

export interface Brand {
  id: string
  name: string
  isDefault: boolean
  /** The uploaded file's name, and its picture once uploaded in this session (seeded brands have only a name). */
  logo: { file: string; url?: string } | null
  favicon: { file: string; url?: string } | null
  primary: string
  background: string
  labels: BrandLabels
  orgName: string
  customDomains: string[]
  endpoints: { signIn: string; signUp: string; forgot: string; passwordChanged: string }
  showForgot: boolean
  allowRegister: boolean
  senderName: string
  senderEmail: string
}

export const BRAND_NAME_MAX = 50

/** The live console's defaults for a new brand's labels. */
export const DEFAULT_LABELS: BrandLabels = {
  signInHeading: 'Sign in with your credentials',
  forgotHeading: 'Forgot your password?',
  passwordChangedText: 'Go back to sign-in page',
  idpTitle: 'Select the organisation you are affiliated with',
  appsHeader: 'Sign in to your favourite cloud apps',
}

export const blankBrand = (name: string): Omit<Brand, 'id'> => ({
  name,
  isDefault: false,
  logo: null,
  favicon: null,
  primary: '#E8622C',
  background: '#FFFFFF',
  labels: { ...DEFAULT_LABELS },
  orgName: '',
  customDomains: [],
  endpoints: { signIn: '', signUp: '', forgot: '', passwordChanged: '' },
  showForgot: true,
  allowRegister: false,
  senderName: '',
  senderEmail: '',
})

export const brands = collection<Brand>('brand', [
  {
    ...blankBrand('MO'),
    id: 'brand-1',
    isDefault: true,
    logo: { file: 'mo-logo.png' },
    favicon: { file: 'mo-favicon.ico' },
    orgName: 'mo',
    customDomains: ['sso.mo.com'],
    senderName: 'MO Identity',
    senderEmail: 'no-reply@mo.com',
  },
  {
    ...blankBrand('MO partners'),
    id: 'brand-2',
    primary: '#2F6FB0',
    background: '#F5F7FA',
    labels: { ...DEFAULT_LABELS, signInHeading: 'Partner sign-in' },
    orgName: 'mo-partners',
    allowRegister: true,
    senderName: 'MO Partner Desk',
    senderEmail: 'partners@mo.com',
  },
])

/* --- Custom providers ---------------------------------------------------------------------------------------------- */

export type Gateway = 'xecurify' | 'custom'
export type EmailAuth = 'basic' | 'none' | 'google' | 'office365'
export const EMAIL_AUTH: { value: EmailAuth; label: string }[] = [
  { value: 'basic', label: 'Basic' },
  { value: 'none', label: 'No auth' },
  { value: 'google', label: 'Google (OAuth 2.0)' },
  { value: 'office365', label: 'Office 365 (OAuth 2.0)' },
]
export const ENCRYPTION = [
  { value: 'SSL', label: 'SSL' },
  { value: 'TLS', label: 'TLS' },
  { value: 'NONE', label: 'None' },
]

export interface EmailServer {
  auth: EmailAuth
  clientId: string
  clientSecret: string
  scope: string
  redirectUrl: string
  authUrl: string
  tokenEndpoint: string
  host: string
  port: string
  username: string
  password: string
  encryption: string
  senderEmail: string
  senderName: string
}

export const blankServer = (): EmailServer => ({
  auth: 'basic',
  clientId: '',
  clientSecret: '',
  scope: '',
  redirectUrl: '',
  authUrl: '',
  tokenEndpoint: '',
  host: '',
  port: '',
  username: '',
  password: '',
  encryption: '',
  senderEmail: '',
  senderName: '',
})

export type SmsGatewayKind = 'get' | 'post' | 'twilio' | 'smscountry'
export const SMS_GATEWAYS: { value: SmsGatewayKind; label: string }[] = [
  { value: 'get', label: 'Custom gateway (GET method)' },
  { value: 'post', label: 'Custom gateway (POST method)' },
  { value: 'twilio', label: 'Twilio gateway' },
  { value: 'smscountry', label: 'SMSCountry gateway' },
]
export type SmsAuth = 'none' | 'basic' | 'header'
export const SMS_AUTH: { value: SmsAuth; label: string }[] = [
  { value: 'none', label: 'No auth' },
  { value: 'basic', label: 'Basic auth' },
  { value: 'header', label: 'Custom header' },
]
export const CONTENT_TYPES = ['application/json', 'application/x-www-form-urlencoded', 'text/plain']

export interface Pair {
  key: string
  value: string
}

export type WhatsAppProvider = 'meta' | '360dialog' | 'interakt' | 'http'
export const WHATSAPP_PROVIDERS: { value: WhatsAppProvider; label: string }[] = [
  { value: 'meta', label: 'Meta (WhatsApp Cloud API)' },
  { value: '360dialog', label: '360dialog' },
  { value: 'interakt', label: 'Interakt / BSP' },
  { value: 'http', label: 'Custom HTTP provider' },
]
/** The placeholders a custom HTTP provider's request body can use (the live list is cut off after these). */
export const WHATSAPP_PLACEHOLDERS: { tag: string; means: string }[] = [
  { tag: '##otp##', means: 'The one-time passcode' },
  { tag: '##phone##', means: 'Full number, E.164' },
  { tag: '##nationalPhone##', means: 'Number without the country code' },
  { tag: '##countryCode##', means: 'Country code' },
  { tag: '##customerId##', means: 'Customer ID' },
  { tag: '##userId##', means: 'User ID' },
]

export interface Providers {
  email: { gateway: Gateway; primary: EmailServer; secondaryOn: boolean; secondary: EmailServer }
  sms: { gateway: Gateway; kind: SmsGatewayKind; url: string; auth: SmsAuth; username: string; password: string; headerKey: string; headerValue: string; contentType: string; postFields: Pair[] }
  whatsapp: {
    provider: WhatsAppProvider
    phoneNumberId: string
    accessToken: string
    apiKey: string
    namespace: string
    bspToken: string
    templateName: string
    languageCode: string
    endpoint: string
    method: 'GET' | 'POST'
    bodyType: string
    headers: Pair[]
    body: string
  }
}

export const providers = record<Providers>({
  email: { gateway: 'xecurify', primary: blankServer(), secondaryOn: false, secondary: blankServer() },
  sms: { gateway: 'xecurify', kind: 'get', url: '', auth: 'none', username: '', password: '', headerKey: '', headerValue: '', contentType: 'application/json', postFields: [] },
  whatsapp: {
    provider: 'meta',
    phoneNumberId: '',
    accessToken: '',
    apiKey: '',
    namespace: '',
    bspToken: '',
    templateName: '',
    languageCode: 'en',
    endpoint: '',
    method: 'POST',
    bodyType: 'application/json',
    headers: [],
    body: '{\n  "to": "##phone##",\n  "otp": "##otp##"\n}',
  },
})

/* --- Email and SMS templates --------------------------------------------------------------------------------------- */

export interface Tag {
  tag: string
  means: string
}

const T = {
  fname: { tag: '##fname##', means: "User's first name" },
  lname: { tag: '##lname##', means: "User's last name" },
  username: { tag: '##username##', means: "User's username" },
  email: { tag: '##email##', means: "User's email" },
  link: { tag: '##link##', means: 'The link the email carries' },
  otp: { tag: '##otp##', means: 'The generated one-time passcode' },
  app: { tag: '##appname##', means: 'The application' },
  method: { tag: '##mfamethod##', means: 'The MFA method' },
  days: { tag: '##days##', means: 'Days left' },
  report: { tag: '##reportlink##', means: 'Link to the report' },
  device: { tag: '##device##', means: 'The device' },
} satisfies Record<string, Tag>

const PERSON = [T.fname, T.lname, T.username, T.email]

export type EmailGroup = 'onboarding' | 'password' | 'workflow' | 'others'
export const EMAIL_GROUPS: { value: EmailGroup; label: string }[] = [
  { value: 'onboarding', label: 'User onboarding' },
  { value: 'password', label: 'Password updates' },
  { value: 'workflow', label: 'Workflow' },
  { value: 'others', label: 'Others' },
]

export type TemplateMode = 'default' | 'custom'

export interface EmailTemplate {
  id: string
  group: EmailGroup
  title: string
  description: string
  isNew?: boolean
  tags: Tag[]
  /** The system default, shown greyed until the template is customized. */
  defaults: { from: string; subject: string; body: string }
  mode: TemplateMode
  /** The admin's own version, kept while the default is in use. */
  custom: { from: string; subject: string; body: string }
}

const FROM = 'MO Identity'

const email = (
  id: string,
  group: EmailGroup,
  title: string,
  description: string,
  subject: string,
  message: string,
  extra: Tag[] = [],
  isNew = false,
): EmailTemplate => {
  const defaults = { from: FROM, subject, body: `Hello ##fname##,\n\n${message}\n\nThank you,\nMO Identity team` }
  return { id, group, title, description, isNew, tags: [...PERSON, ...extra], defaults, mode: 'default', custom: { ...defaults } }
}

export const emailTemplates = collection<EmailTemplate>('email-template', [
  /* User onboarding */
  email('welcome', 'onboarding', 'Welcome email', 'Sent when an account is created for a user.', 'A new security system has been enabled for you', 'Your organisation now signs you in with MO Identity. Your username is ##username##.'),
  email('reset-link', 'onboarding', 'With password reset link', 'Welcome email with a link to set a password.', 'Set your password', 'An account has been created for you. Set your password with this link:\n##link##', [T.link]),
  email('registration-link', 'onboarding', 'With registration link', 'Welcome email with a link to finish registration.', 'Finish your registration', 'Finish setting up your account with this link:\n##link##', [T.link]),
  email('mfa-activation', 'onboarding', 'MFA activation', 'Asks the user to set up multi-factor authentication.', 'Set up multi-factor authentication', 'Set up a second sign-in step for your account the next time you sign in.', [T.method]),
  email('authenticator', 'onboarding', 'miniOrange Authenticator registration', 'Sends the steps to register the authenticator app.', 'Register the miniOrange Authenticator', 'Install the miniOrange Authenticator and register it with this link:\n##link##', [T.link]),
  email('profile-by-admin', 'onboarding', 'User profile updated by admin', 'Tells the user an admin changed their profile.', 'Your profile was updated', 'An administrator updated your profile. Contact your administrator if this was not expected.', [], true),
  /* Password updates */
  email('forgot', 'password', 'Forgot password email', 'Sends a one-time passcode to reset a password.', 'Reset your password', 'Use this code to reset your password: ##otp##', [T.otp]),
  email('reset-password-link', 'password', 'Reset password link email', 'Sends a link to reset a password.', 'Reset your password', 'Reset your password with this link:\n##link##', [T.link]),
  email('change-success', 'password', 'Password change success', 'Confirms a password was changed.', 'Your password was changed', 'Your password was changed. Contact your administrator if this was not you.'),
  email('changed-by-user', 'password', 'Password changed by user', 'Confirms the user changed their own password.', 'You changed your password', 'You changed your password. Contact your administrator if this was not you.', [], true),
  email('changed-via-link', 'password', 'Password changed via link', 'Confirms a password was reset from a link.', 'Your password was reset', 'Your password was reset from a link. Contact your administrator if this was not you.', [], true),
  /* Workflow */
  email('disable-dormant', 'workflow', 'Disable dormant users report', 'Lists users disabled for no recent sign-in.', 'Dormant users disabled', 'The dormant users below were disabled. View the report:\n##reportlink##', [T.report], true),
  email('delete-dormant', 'workflow', 'Delete dormant users report', 'Lists users deleted for no recent sign-in.', 'Dormant users deleted', 'The dormant users below were deleted. View the report:\n##reportlink##', [T.report]),
  email('dormant', 'workflow', 'Dormant users report', 'Lists users with no recent sign-in.', 'Dormant users report', 'These users have not signed in recently. View the report:\n##reportlink##', [T.report]),
  email('expiry-alert', 'workflow', 'Password expiry alert', 'Warns the user before their password expires.', 'Your password expires soon', 'Your password expires in ##days## days. Change it before then.', [T.days]),
  email('expired', 'workflow', 'Password expired notification', 'Tells the user their password has expired.', 'Your password has expired', 'Your password has expired. Change it the next time you sign in.'),
  email('about-to-expire', 'workflow', 'About to expire password report', 'Lists users whose password expires soon.', 'Passwords about to expire', 'These users have passwords that expire soon. View the report:\n##reportlink##', [T.report]),
  email('expired-report', 'workflow', 'Expired password report', 'Lists users whose password has expired.', 'Expired passwords report', 'These users have expired passwords. View the report:\n##reportlink##', [T.report]),
  /* Others */
  email('magic-link', 'others', 'Magic link email', 'Sends a link that signs the user in.', 'Your sign-in link', 'Sign in with this link:\n##link##', [T.link], true),
  email('request-access', 'others', 'Request access email', 'Tells approvers a user asked for an app.', 'Access request for ##appname##', '##username## asked for access to ##appname##.', [T.app]),
  email('request-resolved', 'others', 'Request resolved email', 'Tells the user their access request was answered.', 'Your access request was answered', 'Your request for ##appname## has been answered.', [T.app]),
  email('otp-email', 'others', 'OTP over email', 'Sends a one-time passcode to sign in.', 'Your one-time passcode', 'Your one-time passcode is ##otp##.', [T.otp]),
  email('out-of-band', 'others', 'Out of band email', 'Sends Accept and Deny links for a sign-in.', 'Approve your sign-in', 'Approve or deny this sign-in:\n##link##', [T.link]),
  email('device-limit', 'others', 'Device limit exceeded', 'Tells the user they reached their device limit.', 'Device limit reached', 'You have reached the number of devices you can sign in from. ##device## was not added.', [T.device]),
  email('reverify-started', 'others', 'Re-verification period started', 'Tells the user to verify their account again.', 'Verify your account again', 'Verify your account again within ##days## days.', [T.days]),
  email('reverify-will-start', 'others', 'Re-verification period will start email', 'Warns the user re-verification starts soon.', 'Account verification starts soon', 'You will be asked to verify your account again in ##days## days.', [T.days]),
  email('custom-notification', 'others', 'Custom email notification', 'A message you write, sent from a workflow.', 'A message from your administrator', 'Write your message here.', [], true),
  email('account-locked', 'others', 'Account locked notification', 'Tells the user their account is locked.', 'Your account is locked', 'Your account was locked after too many failed sign-ins.', [], true),
  email('account-unlock', 'others', 'Account unlock', 'Tells the user their account is unlocked.', 'Your account is unlocked', 'Your account is unlocked. You can sign in again.', [], true),
  email('mfa-by-admin', 'others', 'MFA method changed by admin', 'Tells the user an admin changed their MFA method.', 'Your MFA method was changed', 'An administrator changed your MFA method to ##mfamethod##.', [T.method], true),
  email('mfa-by-user', 'others', 'MFA method changed by user', 'Confirms the user changed their MFA method.', 'You changed your MFA method', 'You changed your MFA method to ##mfamethod##.', [T.method]),
])

export interface SmsTemplate {
  id: string
  title: string
  description: string
  isNew?: boolean
  tags: Tag[]
  /** A tag the message cannot be saved without (##otp## on a passcode SMS). */
  requires?: string
  defaultText: string
  mode: TemplateMode
  custom: string
}

const sms = (id: string, title: string, description: string, text: string, tags: Tag[], requires?: string, isNew = false): SmsTemplate => ({
  id,
  title,
  description,
  isNew,
  tags,
  requires,
  defaultText: text,
  mode: 'default',
  custom: text,
})

export const smsTemplates = collection<SmsTemplate>('sms-template', [
  sms('reset-link-sms', 'Reset password link SMS', 'Sends a link to reset a password.', 'Dear Customer, reset your password with this link: ##link## -miniorange', [T.link], '##link##'),
  sms(
    'otp-sms',
    'OTP over SMS',
    'Sends an SMS with a one-time password (OTP) for user identity verification.',
    'Dear Customer, Your OTP is ##otp##. Use this Passcode to complete your transaction. Thank you. -miniorange',
    [T.otp],
    '##otp##',
  ),
  sms('oob-sms', 'Out of band SMS', 'Sends Accept and Deny links for a sign-in.', 'Dear Customer, approve or deny your sign-in: ##link## -miniorange', [T.link], '##link##'),
  sms('authenticator-sms', 'miniOrange Authenticator registration SMS', 'Sends the link to register the authenticator app.', 'Register the miniOrange Authenticator: ##link## -miniorange', [T.link], '##link##'),
  sms('locked-sms', 'Account locked', 'Tells the user their account is locked.', 'Dear ##fname##, your account was locked after too many failed sign-ins. -miniorange', [T.fname, T.username], undefined, true),
  sms('unlock-sms', 'Account unlock', 'Tells the user their account is unlocked.', 'Dear ##fname##, your account is unlocked. -miniorange', [T.fname, T.username], undefined, true),
  sms('mfa-admin-sms', 'MFA method changed by admin', 'Tells the user an admin changed their MFA method.', 'Dear ##fname##, an administrator changed your MFA method to ##mfamethod##. -miniorange', [T.fname, T.method], undefined, true),
  sms('mfa-user-sms', 'MFA method changed by user', 'Confirms the user changed their MFA method.', 'Dear ##fname##, you changed your MFA method to ##mfamethod##. -miniorange', [T.fname, T.method], undefined, true),
])

/** What a tag reads as in a preview. */
export const SAMPLE: Record<string, string> = {
  '##fname##': 'Kavya',
  '##lname##': 'M',
  '##username##': 'kavya.m',
  '##email##': 'kavya.m@mo.com',
  '##link##': 'https://mo.xecurify.com/l/8f2c',
  '##otp##': '482913',
  '##appname##': 'Dropbox',
  '##mfamethod##': 'Push notification',
  '##days##': '7',
  '##reportlink##': 'https://mo.xecurify.com/r/41',
  '##device##': 'FIN-LT-0142',
}

export const fillSample = (text: string) => text.replace(/##[A-Za-z]+##/g, (t) => SAMPLE[t] ?? t)

/** The admin who signs in to this console: the test email's and test SMS's own address. */
export const ADMIN_EMAIL = 'kavya.m@mo.com'

export const COUNTRY_CODES = [
  { value: '+1', label: '+1 United States' },
  { value: '+44', label: '+44 United Kingdom' },
  { value: '+61', label: '+61 Australia' },
  { value: '+91', label: '+91 India' },
  { value: '+971', label: '+971 United Arab Emirates' },
]
