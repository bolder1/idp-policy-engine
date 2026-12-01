import { useMemo, useState } from 'react'

import type { ReviewRow } from '../kit'
import { useBrand } from '../store'
import { formatDate, zoneOf } from '../region-time'
import { CLOCKS, DATE_FORMATS, DENSITIES, OFFERED_MODES, PAGE_SIZE_CHOICES, START_PAGES, TIME_ZONES, WEEK_STARTS } from '../appearance'
import { DEFAULT_KEYS, envLabel, setOrganisation, useOrganisation, type AdminDefaults, type ConsoleIdentity, type DefaultKey, type EnvColour } from '../organisation'

/* The Admin console page's draft and its Review changes rows, shared by that page (OrganisationPages.tsx) and the
   Proposed Settings page (console/settings/ConsoleSettingsPage.tsx). No components here. */

export const COLOUR_NAMES: Record<EnvColour, string> = { crimson: 'Crimson', amber: 'Amber', teal: 'Teal', violet: 'Violet', slate: 'Slate' }

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export type ConsoleDraft = { identity: ConsoleIdentity; defaults: AdminDefaults }

/** Who a default reaches (organisation.ts AdminDefaults.apply). */
export const APPLY_NAMES = { unset: 'Admins who have not chosen', new: 'New admins only' } as const

export const DEFAULT_LABELS: Record<DefaultKey, string> = {
  mode: 'Mode',
  density: 'Density',
  start: 'Start page',
  timeZone: 'Time zone',
  dateFormat: 'Date format',
  clock: 'Clock',
  weekStart: 'First day of week',
  pageSize: 'Rows per page',
}

/** The form's other field labels (AdminConsoleForm), written once: the form draws them and search names them. */
export const IDENTITY_LABELS = { kind: 'Environment', custom: 'Label', colour: 'Colour' } as const
export const APPLY_LABEL = 'Defaults reach'

/** Each field of the form as a setting of its own, for search (Ctrl+K) on the Proposed Settings page. The key is the
    row's `data-setting`. Label and Colour are drawn only for some environments. */
export const CONSOLE_FIELDS: { key: string; label: string }[] = [
  { key: 'consoleEnvironment', label: IDENTITY_LABELS.kind },
  { key: 'consoleLabel', label: IDENTITY_LABELS.custom },
  { key: 'consoleColour', label: IDENTITY_LABELS.colour },
  { key: 'consoleDefaultsReach', label: APPLY_LABEL },
  ...DEFAULT_KEYS.map((k) => ({ key: consoleDefaultKey(k), label: DEFAULT_LABELS[k] })),
]

/** The search key of one default's row in the defaults table. */
export function consoleDefaultKey(k: DefaultKey): string {
  return `consoleDefault-${k}`
}

/** Each default's choices, as the Preferences page names them. */
export function defaultOptions(now: Date): Record<DefaultKey, { value: string; label: string }[]> {
  const modeNames = { light: 'Light', ash: 'Ash', dark: 'Dark', onyx: 'Onyx', system: 'Sync with computer' } as const
  return {
    mode: OFFERED_MODES.map((m) => ({ value: m, label: modeNames[m] })),
    density: DENSITIES.map((d) => ({ value: d, label: d.charAt(0).toUpperCase() + d.slice(1) })),
    start: START_PAGES.map((p) => ({ value: p, label: { policies: 'Policies', home: 'Dashboard', 'sign-in-activity': 'Sign-in activity', last: 'Where I left off' }[p] })),
    timeZone: [
      { value: 'tenant', label: `Tenant (${zoneOf('tenant')})` },
      { value: 'browser', label: 'Each admin’s computer' },
      ...TIME_ZONES.map((z) => ({ value: z, label: z })),
    ],
    dateFormat: DATE_FORMATS.map((f) => ({ value: f, label: formatDate(now, zoneOf('tenant'), f) })),
    clock: CLOCKS.map((c) => ({ value: c, label: `${c}-hour` })),
    weekStart: WEEK_STARTS.map((w) => ({ value: w, label: w === 'mon' ? 'Monday' : 'Sunday' })),
    pageSize: PAGE_SIZE_CHOICES.map((n) => ({ value: String(n), label: String(n) })),
  }
}

/** The Admin console page's draft, its Review changes rows, and Save / Discard: the page and the Proposed Settings share it. */
export function useConsoleDraft() {
  const org = useOrganisation()
  const { account, showToast } = useBrand()
  const saved: ConsoleDraft = { identity: org.identity, defaults: org.defaults }
  const [draft, setDraft] = useState<ConsoleDraft>(saved)
  const dirty = !same(draft, saved)
  const now = useMemo(() => new Date(), [])
  const options = useMemo(() => defaultOptions(now), [now])
  const label = envLabel(draft.identity)

  const optionLabel = (k: DefaultKey, v: unknown) => options[k].find((o) => o.value === String(v))?.label ?? 'Not set'
  const valueWords = (d: AdminDefaults, k: DefaultKey) =>
    d.values[k] === undefined ? 'Not set' : `${optionLabel(k, d.values[k])}${d.locked.includes(k) ? ' · Locked' : ''}`

  const review: ReviewRow[] = [
    ...(same(draft.identity, saved.identity)
      ? []
      : [
          {
            group: 'Console identity',
            label: 'Environment',
            before: envLabel(saved.identity) ? `${envLabel(saved.identity)} · ${COLOUR_NAMES[saved.identity.colour]}` : 'None',
            after: label ? `${label} · ${COLOUR_NAMES[draft.identity.colour]}` : 'None',
          },
        ]),
    ...(draft.defaults.apply === saved.defaults.apply
      ? []
      : [{ group: 'Defaults for admins', label: 'Defaults reach', before: APPLY_NAMES[saved.defaults.apply], after: APPLY_NAMES[draft.defaults.apply] }]),
    ...DEFAULT_KEYS.filter((k) => valueWords(draft.defaults, k) !== valueWords(saved.defaults, k)).map((k) => ({
      group: 'Defaults for admins',
      label: DEFAULT_LABELS[k],
      before: valueWords(saved.defaults, k),
      after: valueWords(draft.defaults, k),
    })),
  ]

  /* `quiet`: the Proposed Settings page saves this with its own settings and says so once, itself. */
  const save = (opts?: { quiet?: boolean }) => {
    setOrganisation({ ...org, ...draft, identity: { ...draft.identity, custom: draft.identity.custom.trim() }, saved: { ...org.saved, console: { at: new Date().toISOString(), by: account.name } } })
    if (!opts?.quiet) showToast('Admin console saved')
  }

  return { draft, setDraft, dirty, review, save, discard: () => setDraft(saved), savedMark: org.saved.console }
}
