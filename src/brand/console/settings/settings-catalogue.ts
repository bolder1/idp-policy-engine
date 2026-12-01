import { allSettings } from '../../mfa-settings'
import type { BrandScreen } from '../../store'
import { PASSWORD_FIELDS, PROPOSED_GENERAL_FIELDS } from './auth-fields'
import { CONSOLE_SETTINGS_PLACEMENT } from './placement'
import { CONSOLE_SETTINGS_SECTIONS } from './sections'
import { DASHBOARD_FIELDS, DEFAULT_SENDER_FIELDS, REGISTRATION_FIELDS } from '../sign-in-pages/fields'

/* Ctrl+K finds each setting (spec 2026-11-28-console-round2-one-home-design.md, 5). Built from the lists the pages
   draw from, so a setting added to a page is found without a second list. */

export interface SettingEntry {
  label: string
  keywords?: string[]
  /** The Proposed page and section or tab, shown as the hit's second line. */
  home: string
  /** Where it opens: a section or tab, and the field on it. */
  screen: BrandScreen
}

/** The method-family settings that took over Today's Settings twins: one home each, on the Methods tab. */
const METHOD_FAMILY = ['otp-length', 'otp-validity', 'kba-verify', 'kba-limit', 'kba-change']

/** Other words that find a setting, by its key. Every key here is a setting Proposed places (settings-catalogue.test.ts). */
export const KEYWORDS: Record<string, string[]> = {
  sessionTimeout: ['session timeout', 'timeout', 'idle', 'expire'],
  sessionMinutes: ['session timeout', 'timeout', 'idle', 'expire'],
  passkeySignIn: ['passkey', 'webauthn', 'signin'],
  enforceSetupOnFirstSignIn: ['2fa', 'mfa', 'two factor', 'signin'],
  forAdmins: ['2fa', 'mfa', 'two factor', 'admins'],
  changeOnFirstSignIn: ['signin', 'first login'],
  maxAttempts: ['lockout', 'failed', 'signin'],
  lockoutMinutes: ['lockout', 'timeout'],
  expiryDays: ['expiry', 'expire'],
  preventConcurrent: ['signin', 'simultaneous'],
  recover2fa: ['mfa', 'two-step', 'two step', 'two factor'],
  'otp-length': ['code', 'digits'],
  'otp-validity': ['code', 'expiry'],
  /* The Admin console form's fields: its Label and Colour belong to the environment. */
  consoleLabel: ['environment'],
  consoleColour: ['environment', 'color'],
  consoleDefaultsReach: ['admins', 'defaults'],
  /* The sign-in pages, the email sender and the end-user dashboard (round 2b). */
  allowRegister: ['sign-up', 'signup', 'self-service'],
  autoRegistration: ['onboarding'],
  defaultSenderName: ['from', 'email sender'],
  defaultSenderEmail: ['from', 'no-reply'],
  dashboardLook: ['modern', 'classic'],
  dashboardHeading: ['cloud apps', 'header'],
}

const sectionLabel = (id: string) => CONSOLE_SETTINGS_SECTIONS.find((s) => s.id === id)?.label ?? id

export const SETTINGS_CATALOGUE: SettingEntry[] = [
  ...CONSOLE_SETTINGS_SECTIONS.flatMap(({ id }) =>
    CONSOLE_SETTINGS_PLACEMENT[id].map<SettingEntry>((f) => ({
      label: f.label,
      keywords: KEYWORDS[f.key],
      home: `Settings · ${sectionLabel(id)}`,
      screen: { name: 'console-settings', section: id, field: f.key },
    })),
  ),
  ...PROPOSED_GENERAL_FIELDS.map<SettingEntry>((f) => ({
    label: f.label,
    keywords: KEYWORDS[f.key],
    home: 'Authentication methods · General settings',
    screen: { name: 'methods', tab: 'general', field: f.key },
  })),
  ...PASSWORD_FIELDS.map<SettingEntry>((f) => ({
    label: f.label,
    keywords: KEYWORDS[f.key],
    home: 'Authentication methods · Password',
    screen: { name: 'methods', tab: 'password', field: f.key },
  })),
  ...REGISTRATION_FIELDS.map<SettingEntry>((f) => ({
    label: f.label,
    keywords: KEYWORDS[f.key],
    home: 'Sign-in pages · Registration',
    /* `brand: 'default'` is the brand marked as the default. */
    screen: { name: 'admin', page: 'branding', brand: 'default', tab: 'registration', field: f.key },
  })),
  ...DEFAULT_SENDER_FIELDS.map<SettingEntry>((f) => ({
    label: f.label,
    keywords: KEYWORDS[f.key],
    home: 'Email and SMS · Providers',
    screen: { name: 'admin', page: 'custom-providers', field: f.key },
  })),
  ...DASHBOARD_FIELDS.map<SettingEntry>((f) => ({
    label: f.label,
    keywords: KEYWORDS[f.key],
    home: 'End-user dashboard',
    screen: { name: 'org-dashboard', field: f.key },
  })),
  ...METHOD_FAMILY.map<SettingEntry>((id) => {
    const s = allSettings().find((x) => x.setting.id === id)?.setting
    if (!s) throw new Error(`Unknown method setting ${id}`)
    return { label: s.label, keywords: KEYWORDS[id], home: 'Authentication methods · Methods', screen: { name: 'methods', tab: 'methods', field: id } }
  }),
]
