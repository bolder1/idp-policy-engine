import type { ReviewRow } from '../../kit'
import type { Field } from '../../admin/settings-data'
import type { NotifyRow, SettingValue, SettingsValues } from '../../admin/seed3-ops'
import { DELETION, DETAILS, LANGUAGES, REVERIFICATION, SECURITY_CONTROLS, SIGN_IN } from './placement'
import { CONSOLE_SETTINGS_SECTIONS, type ConsoleSettingsSection } from './sections'

/* The Review changes rows for the tenant's own settings (the Admin console's rows come from useConsoleDraft): one row per
   changed setting, grouped under the section that draws it, before and after as the admin reads them. */

const SECTION_FIELDS: [ConsoleSettingsSection, Field[]][] = [
  ['general', LANGUAGES.fields],
  ['sessions', [...SIGN_IN.fields, ...SECURITY_CONTROLS.fields]],
  ['lifecycle', [...REVERIFICATION.fields, ...DELETION.fields]],
  ['developer', DETAILS.fields],
]

const groupName = (id: ConsoleSettingsSection) => CONSOLE_SETTINGS_SECTIONS.find((s) => s.id === id)?.label ?? id

const words = (f: Field, v: SettingValue | undefined): string => {
  if (f.kind === 'check') return v ? 'On' : 'Off'
  if (f.kind === 'select' || f.kind === 'seg') return f.options.find((o) => o.value === String(v))?.label ?? String(v ?? 'Not set')
  if (f.kind === 'number') return `${v ?? 0}${f.unit ? ` ${f.unit}` : ''}`
  return String(v ?? '').trim() || 'Not set'
}

const notifyWords = (r: NotifyRow | undefined): string => {
  if (!r?.on) return 'Off'
  const who = [r.admin && 'Admin', r.endUser && 'End user'].filter(Boolean).join(' and ')
  return `On${who ? ` · ${who}` : ''}${r.email ? ' · Email' : ''}`
}

export function settingsReviewRows(saved: SettingsValues, draft: SettingsValues): ReviewRow[] {
  const rows: ReviewRow[] = []
  const walk = (id: ConsoleSettingsSection, fields: Field[]) => {
    for (const f of fields) {
      if (!('key' in f) || f.kind === 'secret' || f.kind === 'value') continue
      const before = saved.values[f.key]
      const after = draft.values[f.key]
      if (JSON.stringify(before) !== JSON.stringify(after)) rows.push({ group: groupName(id), label: f.label, before: words(f, before), after: words(f, after) })
      if (f.kind === 'check' && f.children) walk(id, f.children)
    }
  }
  for (const [id, fields] of SECTION_FIELDS) walk(id, fields)
  for (const event of Object.keys(draft.notify)) {
    if (JSON.stringify(saved.notify[event]) !== JSON.stringify(draft.notify[event])) {
      rows.push({ group: groupName('notifications'), label: event, before: notifyWords(saved.notify[event]), after: notifyWords(draft.notify[event]) })
    }
  }
  return rows
}
