import { useSyncExternalStore } from 'react'

import type { Appearance } from './appearance'
import { proposedOnly } from './console/proposed-only'

/* -----------------------------------------------------------------------------
   Organisation: what one admin sets for everyone in the tenant (owner, 26 Nov 2026: "the admin as well … a good
   sweep for the entire customization part"; plan agreed the same day). Kept apart from Preferences, which are one
   admin's own, as Okta, Entra and Microsoft 365 keep them apart. Three pages in the rail's Customization section
   (screens/OrganisationPages.tsx):

     Admin console        the environment label and colour on every admin's top bar (AWS's account colour), and
                          defaults for admins: soft, or locked per setting (Microsoft 365's "prevent users from
                          overriding"). A locked setting reads "Set by your organisation" in Preferences.
     End-user dashboard   how the User Dashboard lays out its apps (Okta's dashboard, Entra's collections).
     Announcements        banners for end users, admins or both: draft, then publish to an audience (JumpCloud).

   What end users may change is left to the super admin plan, whose Manage Capabilities owns it.

   In the prototype the tenant's settings are kept in this browser (`idp.organisation`), like every other store.
   Design only (rollout.ts `organisation`): elsewhere nothing is read and nothing is drawn.
   -------------------------------------------------------------------------- */

export const ORGANISATION: boolean = proposedOnly('organisation')

export const ORG_KEY = 'idp.organisation'
const DISMISSED_KEY = 'idp.announcements.dismissed'

/* ---- Console identity ------------------------------------------------------------------------------------------ */

export type EnvKind = 'none' | 'production' | 'staging' | 'test' | 'development' | 'custom'
export type EnvColour = 'crimson' | 'amber' | 'teal' | 'violet' | 'slate'

export const ENV_KINDS: readonly EnvKind[] = ['none', 'production', 'staging', 'test', 'development', 'custom']
export const ENV_COLOURS: readonly EnvColour[] = ['crimson', 'amber', 'teal', 'violet', 'slate']
export const ENV_NAMES: Record<EnvKind, string> = {
  none: 'None',
  production: 'Production',
  staging: 'Staging',
  test: 'Test',
  development: 'Development',
  custom: 'Custom',
}
/** The colour each environment starts in: red for the one that matters most, as AWS's own example has it. */
export const ENV_DEFAULT_COLOUR: Record<EnvKind, EnvColour> = {
  none: 'slate',
  production: 'crimson',
  staging: 'amber',
  test: 'teal',
  development: 'violet',
  custom: 'slate',
}
export const ENV_LABEL_MAX = 24

export interface ConsoleIdentity {
  kind: EnvKind
  /** The words for a custom environment. */
  custom: string
  colour: EnvColour
}

/** The label every admin sees, or null when no environment is set. */
export function envLabel(id: ConsoleIdentity): string | null {
  if (id.kind === 'none') return null
  if (id.kind === 'custom') return id.custom.trim().slice(0, ENV_LABEL_MAX) || null
  return ENV_NAMES[id.kind]
}

/* ---- Defaults for admins ---------------------------------------------------------------------------------------- */

/** The Preferences an organisation can set for its admins. */
export const DEFAULT_KEYS = ['mode', 'density', 'start', 'timeZone', 'dateFormat', 'clock', 'weekStart', 'pageSize'] as const
export type DefaultKey = (typeof DEFAULT_KEYS)[number]
export type DefaultValues = Partial<Pick<Appearance, DefaultKey>>

export interface AdminDefaults {
  /** Who a default reaches: every admin who has not chosen that setting, or only admins with no Preferences yet. */
  apply: 'unset' | 'new'
  values: DefaultValues
  /** Settings no admin can change: Preferences shows them as "Set by your organisation". */
  locked: DefaultKey[]
}

/* ---- End-user dashboard ----------------------------------------------------------------------------------------- */

export interface EndUserDashboard {
  layout: 'grid' | 'list'
  /** App names under the logos. */
  labels: boolean
  /** A to Z, or the order of the Apps list. */
  sort: 'az' | 'listed'
  /** Apps pinned first, in this order. */
  featured: string[]
  /** A row of the apps this person opened last. */
  recent: boolean
  heading: string
  caption: string
}

export const HEADING_MAX = 60
export const CAPTION_MAX = 120

/* ---- Announcements ---------------------------------------------------------------------------------------------- */

export type AnnouncementTone = 'info' | 'warning'
export type Audience = 'users' | 'admins' | 'both'

export interface Announcement {
  id: string
  title: string
  text: string
  tone: AnnouncementTone
  audience: Audience
  /** The groups whose end users see it; none means every end user. Admins see an admin-facing one whatever this says. */
  groups: string[]
  dismissible: boolean
  status: 'draft' | 'live'
  updatedAt: string
  publishedAt?: string
}

export const TITLE_MAX = 80
export const TEXT_MAX = 250

/* ---- The whole -------------------------------------------------------------------------------------------------- */

export type OrgPage = 'console' | 'dashboard' | 'announcements'

export interface SaveMark {
  at: string
  by: string
}

export interface Organisation {
  identity: ConsoleIdentity
  defaults: AdminDefaults
  dashboard: EndUserDashboard
  announcements: Announcement[]
  /** Who saved each page last, and when. */
  saved: Partial<Record<OrgPage, SaveMark>>
}

export const DEFAULT_ORG: Organisation = {
  identity: { kind: 'none', custom: '', colour: 'slate' },
  defaults: { apply: 'unset', values: {}, locked: [] },
  dashboard: {
    layout: 'grid',
    labels: true,
    sort: 'listed',
    featured: [],
    recent: false,
    /* The User Dashboard's own words (screens/UserApps.tsx). */
    heading: 'Sign in to your apps',
    caption: 'Apps your administrator has given you access to.',
  },
  announcements: [],
  saved: {},
}

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)
const oneOf = <T extends string>(list: readonly T[], v: unknown, d: T): T => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : d)
const text = (v: unknown, max: number, d: string): string => (typeof v === 'string' ? v.slice(0, max) : d)
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

function parseAnnouncement(v: unknown): Announcement | null {
  if (!isRecord(v) || typeof v.id !== 'string' || typeof v.title !== 'string') return null
  return {
    id: v.id,
    title: v.title.slice(0, TITLE_MAX),
    text: text(v.text, TEXT_MAX, ''),
    tone: oneOf(['info', 'warning'] as const, v.tone, 'info'),
    audience: oneOf(['users', 'admins', 'both'] as const, v.audience, 'users'),
    groups: strings(v.groups),
    dismissible: v.dismissible !== false,
    status: v.status === 'live' ? 'live' : 'draft',
    updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : new Date(0).toISOString(),
    ...(typeof v.publishedAt === 'string' ? { publishedAt: v.publishedAt } : {}),
  }
}

/**
 * The tenant's settings, from whatever storage holds: each part that is missing or malformed takes its default, so one
 * bad part never costs the others. Default values for admins are kept as given here and checked where they apply
 * (appearance.ts parses them like any stored Preference).
 */
export function parseOrganisation(raw: unknown): Organisation {
  let value: unknown = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      value = null
    }
  }
  const o = isRecord(value) ? value : {}
  const d = DEFAULT_ORG
  const id = isRecord(o.identity) ? o.identity : {}
  const def = isRecord(o.defaults) ? o.defaults : {}
  const dash = isRecord(o.dashboard) ? o.dashboard : {}
  const values = isRecord(def.values) ? def.values : {}
  const saved = isRecord(o.saved) ? o.saved : {}
  return {
    identity: {
      kind: oneOf(ENV_KINDS, id.kind, d.identity.kind),
      custom: text(id.custom, ENV_LABEL_MAX, ''),
      colour: oneOf(ENV_COLOURS, id.colour, d.identity.colour),
    },
    defaults: {
      apply: def.apply === 'new' ? 'new' : 'unset',
      values: Object.fromEntries(Object.entries(values).filter(([k]) => (DEFAULT_KEYS as readonly string[]).includes(k))) as DefaultValues,
      locked: strings(def.locked).filter((k): k is DefaultKey => (DEFAULT_KEYS as readonly string[]).includes(k)),
    },
    dashboard: {
      layout: dash.layout === 'list' ? 'list' : 'grid',
      labels: dash.labels !== false,
      sort: dash.sort === 'az' ? 'az' : 'listed',
      featured: strings(dash.featured),
      recent: dash.recent === true,
      heading: text(dash.heading, HEADING_MAX, d.dashboard.heading),
      caption: text(dash.caption, CAPTION_MAX, d.dashboard.caption),
    },
    announcements: Array.isArray(o.announcements) ? o.announcements.map(parseAnnouncement).filter((a): a is Announcement => a !== null) : [],
    saved: Object.fromEntries(
      Object.entries(saved).filter(
        ([k, v]) => (['console', 'dashboard', 'announcements'] as string[]).includes(k) && isRecord(v) && typeof v.at === 'string' && typeof v.by === 'string',
      ),
    ) as Partial<Record<OrgPage, SaveMark>>,
  }
}

export function readOrganisation(): Organisation {
  try {
    return parseOrganisation(window.localStorage.getItem(ORG_KEY))
  } catch {
    return DEFAULT_ORG
  }
}

/** The announcements a reader sees: live, for their side, and for end users only in their groups (or for everyone). */
export function liveFor(all: readonly Announcement[], side: 'admins' | 'users', groups: readonly string[] = []): Announcement[] {
  return all.filter(
    (a) =>
      a.status === 'live' &&
      (a.audience === 'both' || (side === 'admins' ? a.audience === 'admins' : a.audience === 'users')) &&
      (side === 'admins' || a.groups.length === 0 || a.groups.some((g) => groups.includes(g))),
  )
}

/** Who sees it, in a line: "End users in Finance and Engineering", "Admins and every end user". */
export function audienceLine(a: Pick<Announcement, 'audience' | 'groups'>, groupName: (id: string) => string): string {
  const names = a.groups.map(groupName)
  const users =
    names.length === 0 ? 'every end user' : `end users in ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`}`
  if (a.audience === 'admins') return 'Admins'
  if (a.audience === 'both') return `Admins and ${users}`
  return users.charAt(0).toUpperCase() + users.slice(1)
}

/* ---- The store -------------------------------------------------------------------------------------------------- */

let current: Organisation = ORGANISATION ? readOrganisation() : DEFAULT_ORG
const listeners = new Set<() => void>()
const BASE_TITLE = typeof document === 'undefined' ? '' : document.title

/* The environment on <html> (`data-env`, the colour) and in the browser tab's title. */
function paint(org: Organisation): void {
  if (typeof document === 'undefined') return
  const label = ORGANISATION ? envLabel(org.identity) : null
  if (label) document.documentElement.setAttribute('data-env', org.identity.colour)
  else document.documentElement.removeAttribute('data-env')
  document.title = label ? `[${label}] ${BASE_TITLE}` : BASE_TITLE
}

/** Saves the tenant's settings and tells everything showing them. */
export function setOrganisation(next: Organisation): void {
  current = next
  paint(next)
  try {
    window.localStorage.setItem(ORG_KEY, JSON.stringify(next))
  } catch {
    /* Holds for this visit; it just will not be remembered. */
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** Hears every save of the tenant's settings (appearance.ts re-reads its defaults and locks). */
export const onOrganisationChange = subscribe

/** The tenant's settings now. */
export function useOrganisation(): Organisation {
  return useSyncExternalStore(subscribe, () => current, () => DEFAULT_ORG)
}

/** The defaults for admins, for appearance.ts (none off Design). */
export const orgDefaultsNow = (): AdminDefaults => (ORGANISATION ? current.defaults : DEFAULT_ORG.defaults)

/** The settings no admin can change. */
export const lockedNow = (): readonly DefaultKey[] => orgDefaultsNow().locked

/* ---- Dismissed banners (each reader's own, in this browser) ------------------------------------------------------- */

let dismissed: string[] = (() => {
  try {
    return strings(JSON.parse(window.localStorage.getItem(DISMISSED_KEY) ?? '[]'))
  } catch {
    return []
  }
})()
const dismissListeners = new Set<() => void>()

export function dismissAnnouncement(id: string): void {
  dismissed = [...new Set([...dismissed, id])]
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(dismissed))
  } catch {
    /* Hidden for this visit. */
  }
  dismissListeners.forEach((l) => l())
}

export function useDismissed(): readonly string[] {
  return useSyncExternalStore(
    (l) => {
      dismissListeners.add(l)
      return () => {
        dismissListeners.delete(l)
      }
    },
    () => dismissed,
    () => [],
  )
}

if (ORGANISATION) paint(current)
