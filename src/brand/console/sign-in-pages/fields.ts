import { SECTIONS, type Field } from '../../admin/settings-data'

/* Every field the Proposed sign-in pages draw for registration, the email sender and the dashboard. Search builds its
   entries from these lists and the components read their labels from here, so a label is written once. Labels that
   exist on Today's Settings page come from there. */

function labels(): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (fs: Field[]) => {
    for (const f of fs) {
      if ('key' in f && 'label' in f) out.set(f.key, f.label)
      if (f.kind === 'check' && f.children) walk(f.children)
    }
  }
  SECTIONS.forEach((s) => walk(s.fields))
  return out
}

const TODAY = labels()
const todays = (key: string): { key: string; label: string } => ({ key, label: TODAY.get(key) ?? key })

const ONBOARDING_KEYS = [
  'autoRegistration',
  'welcomeEmail',
  'activationEmail',
  'activationExpiry',
  'inlineRegistration',
  'otpEmail',
  'otpPhone',
  'skipKba',
  'redirectToApp',
  'provisionOnRegister',
  'usernameAlias',
]

export const REGISTRATION_FIELDS: { key: string; label: string }[] = [
  { key: 'allowRegister', label: 'Allow users to register' },
  todays('idpsByGroup'),
  ...ONBOARDING_KEYS.map(todays),
]

export const DEFAULT_SENDER_FIELDS = [
  { key: 'defaultSenderName', label: 'Default sender name' },
  { key: 'defaultSenderEmail', label: 'Default sender email' },
]

export const DASHBOARD_FIELDS = [
  { key: 'dashboardLook', label: 'Look and feel' },
  { key: 'dashboardHeading', label: 'Heading' },
]
