import { SECTIONS, type Field, type Section } from '../../admin/settings-data'
import { CONSOLE_FIELDS } from '../../screens/console-draft'
import type { ConsoleSettingsSection } from './sections'

/* Which of Today's settings each Proposed Settings section draws. Data only: the page draws from it and search (Ctrl+K)
   reads CONSOLE_SETTINGS_PLACEMENT. Onboarding, Show IdPs based on user groups and the dashboard look are not here: they
   moved to the sign-in pages and the End-user dashboard (sign-in-pages/fields.ts). */

/** Today's section, less the fields that moved to Authentication methods. */
const sectionOf = (id: string, skip: string[] = []): Section => {
  const s = SECTIONS.find((x) => x.id === id)
  if (!s) throw new Error(`Unknown settings section ${id}`)
  return { ...s, fields: s.fields.filter((f) => !('key' in f && skip.includes(f.key))) }
}

export const LANGUAGES = sectionOf('languages')
export const DETAILS = sectionOf('details')
/* Authentication methods took the first three (Proposed: General settings and Password); the sign-in page took the last. */
export const SIGN_IN = sectionOf('sign-in', ['changeOnFirst', 'enforce2fa', 'passkey', 'idpsByGroup'])
export const SECURITY_CONTROLS = sectionOf('security-controls')
export const REVERIFICATION = sectionOf('reverification')
export const DELETION = sectionOf('deletion')

export const ADMIN_CONSOLE = 'adminConsole'
export const NOTIFICATIONS = 'notifications'
export const CUSTOM_SCOPES = 'customScopes'
export const LICENSES = 'licenses'
export const SAVED_CARDS = 'savedCards'

/** The keys a field draws, itself first and then its dependent fields. */
const keysOf = (f: Field): { key: string; label: string }[] =>
  'key' in f ? [{ key: f.key, label: f.label }, ...(f.kind === 'check' ? (f.children ?? []).flatMap(keysOf) : [])] : []

const placed = (...sections: Section[]) => sections.flatMap((s) => s.fields.flatMap(keysOf))

/** Every setting each section draws, in order, so search (Ctrl+K) and the page read one list. The Admin console form's
    fields are settings one by one, under the form's own labels. */
export const CONSOLE_SETTINGS_PLACEMENT: Record<ConsoleSettingsSection, { key: string; label: string }[]> = {
  general: [...placed(LANGUAGES), ...CONSOLE_FIELDS],
  sessions: placed(SIGN_IN, SECURITY_CONTROLS),
  lifecycle: placed(REVERIFICATION, DELETION),
  notifications: [{ key: NOTIFICATIONS, label: 'Notification events' }],
  developer: [...placed(DETAILS), { key: CUSTOM_SCOPES, label: 'Custom scopes' }],
  billing: [
    { key: LICENSES, label: 'Licenses' },
    { key: SAVED_CARDS, label: 'Saved cards' },
  ],
}

/** The key of the row a setting is drawn in: a dependent field sits inside its parent's row. */
export function topLevelKey(key: string): string {
  const hit = [LANGUAGES, DETAILS, SIGN_IN, SECURITY_CONTROLS, REVERIFICATION, DELETION]
    .flatMap((s) => s.fields)
    .find((f) => keysOf(f).some((k) => k.key === key))
  return hit && 'key' in hit ? hit.key : key
}

/** Where search lands when a setting's own row is not drawn: the Admin console's Label and Colour show only for some
    environments, so their hit lands on the Admin console block. */
export function blockKey(key: string): string | undefined {
  return CONSOLE_FIELDS.some((f) => f.key === key) ? ADMIN_CONSOLE : undefined
}
