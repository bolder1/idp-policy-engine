import { useSyncExternalStore } from 'react'
import { LayoutGrid, Rows3 } from 'lucide-react'

import { shows } from './rollout'
import type { ViewOption } from './screens/library-view-state'

/* -----------------------------------------------------------------------------
   The User Dashboard's apps, as each person keeps them (owner, 26 Nov 2026: "Add both card and list views, and
   provide good cards and lists based on need, with strong content and useful functions"; plan agreed the same day).

   What the leading launchers do, read from their own help pages on 26 Nov: Okta, Microsoft My Apps and Duo Central
   offer a grid and a list; JumpCloud stars favourites; Microsoft lets a person hide an app and bring it back. None of
   them says when you last opened an app, and Okta says it has no "new app" mark. Both are here.

   One person's choices: the view (cards or a list, starting from the organisation's End-user dashboard layout), the
   sort, favourites, hidden apps, and when each app was last opened from here. Kept in this browser
   (`idp.userApps`). Design only (rollout.ts `appLauncher`).

   Never on a card: what an app's sign-in asks for. The end user is kept opaque about policy, factor, network and
   device (5 Oct 2026, denial-reason ruling).
   -------------------------------------------------------------------------- */

export const APP_LAUNCHER: boolean = shows('appLauncher')

export const LAUNCHER_KEY = 'idp.userApps'

export type LauncherView = 'cards' | 'list'
export type LauncherSort = 'default' | 'az' | 'used' | 'added'

export const SORTS: readonly LauncherSort[] = ['default', 'az', 'used', 'added']
/** The bar's Cards / List switch (screens/library-view.tsx ViewSwitch). */
export const LAUNCHER_VIEWS: ViewOption<LauncherView>[] = [
  { id: 'cards', label: 'Card view', icon: LayoutGrid },
  { id: 'list', label: 'List view', icon: Rows3 },
]

export const SORT_NAMES: Record<LauncherSort, string> = {
  default: 'Default',
  az: 'A to Z',
  used: 'Recently used',
  added: 'Recently added',
}

/** How long an app stays New to a person after it is assigned, unless they open it first. */
export const NEW_FOR_MS = 7 * 86_400_000
/** How many apps the Recently used row holds. */
export const RECENT_MAX = 4

export interface LauncherPrefs {
  /** Cards or a list; null until the person picks, so the organisation's layout decides. */
  view: LauncherView | null
  sort: LauncherSort
  /** Starred apps, in the order they were starred. */
  favourites: string[]
  hidden: string[]
  /** When each app was last opened from the dashboard (ms). */
  opened: Record<string, number>
}

/** The app as the launcher reads it: what the console holds about it. */
export interface LauncherApp {
  id: string
  name: string
  protocol: string
  description?: string
  /** When it was added in the console (ms): an application added from the catalogue. */
  addedAt?: number
}

/* ---- Seeds ---------------------------------------------------------------------------------------------------- */

const HOUR = 3_600_000
const DAY = 24 * HOUR

/* FABRICATED, like every other fixture: the apps Priya (the end-user account) opened, as how long ago, so a first
   visit shows a dashboard in use rather than a blank one. Ids the tenant does not have are skipped. */
export const SEED_OPENED_AGO: Readonly<Record<string, number>> = {
  slack: 2 * HOUR,
  jira: 26 * HOUR,
  workday: 3 * DAY,
  'google-workspace': 5 * DAY,
  salesforce: 12 * DAY,
  box: 40 * DAY,
}

/* FABRICATED: two apps assigned to Priya in the last week, so the New mark has something to show. Every other seed app
   was assigned long ago, on a date made up from its id (`assignedAt`). */
export const SEED_ASSIGNED_AGO: Readonly<Record<string, number>> = {
  zoom: 2 * DAY,
  servicenow: 4 * DAY,
}

/* A stable number from an id, for the made-up assignment dates. */
function idHash(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return h
}

/** When the app was assigned to this person (ms): added in the console, seeded as new, or a made-up date 40 to 400
    days back. */
export function assignedAt(app: Pick<LauncherApp, 'id' | 'addedAt'>, now: number): number {
  if (app.addedAt !== undefined) return app.addedAt
  const fresh = SEED_ASSIGNED_AGO[app.id]
  if (fresh !== undefined) return now - fresh
  return now - (40 + (idHash(app.id) % 361)) * DAY
}

/** New to this person: assigned in the last seven days and not opened since. */
export function isNewToYou(app: Pick<LauncherApp, 'id' | 'addedAt'>, prefs: Pick<LauncherPrefs, 'opened'>, now: number): boolean {
  const at = assignedAt(app, now)
  const opened = prefs.opened[app.id]
  return now - at < NEW_FOR_MS && (opened === undefined || opened < at)
}

/* ---- Words ---------------------------------------------------------------------------------------------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "26 Nov 2026". */
export function dayLabel(ms: number): string {
  const d = new Date(ms)
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** When the app was last opened, as a card's footer says it: "Opened 2 hours ago", "Not opened yet". */
export function openedLabel(at: number | undefined, now: number): string {
  if (at === undefined) return 'Not opened yet'
  const ago = Math.max(0, now - at)
  if (ago < 60_000) return 'Opened just now'
  if (ago < HOUR) {
    const m = Math.floor(ago / 60_000)
    return `Opened ${m} ${m === 1 ? 'minute' : 'minutes'} ago`
  }
  if (ago < DAY) {
    const h = Math.floor(ago / HOUR)
    return `Opened ${h} ${h === 1 ? 'hour' : 'hours'} ago`
  }
  if (ago < 2 * DAY) return 'Opened yesterday'
  if (ago < 30 * DAY) return `Opened ${Math.floor(ago / DAY)} days ago`
  return `Opened on ${dayLabel(at)}`
}

/** The Last opened column: "2 hours ago", "Yesterday", "12 Mar 2026", "Not yet". */
export function lastOpenedCell(at: number | undefined, now: number): string {
  if (at === undefined) return 'Not yet'
  const words = openedLabel(at, now).replace(/^Opened (on )?/, '')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** The link a person copies to open the app straight from a bookmark. The host is the console's public one; the
    tenant segment is made up, as in app-setup.ts. */
export function appLink(id: string): string {
  return `https://login.xecurify.com/moas/launch/acme/${encodeURIComponent(id)}`
}

/* ---- Sections ------------------------------------------------------------------------------------------------- */

export interface LauncherSections<A extends LauncherApp = LauncherApp> {
  featured: A[]
  favourites: A[]
  recent: A[]
  all: A[]
  hidden: A[]
}

/** The organisation's End-user dashboard choices the launcher follows. */
export interface LauncherOrg {
  featured: readonly string[]
  /** Whether the Recently used row shows. */
  recent: boolean
  /** The organisation's order: A to Z, or as the Apps list has them. */
  sort: 'az' | 'listed'
}

const byName = (a: LauncherApp, b: LauncherApp) => a.name.localeCompare(b.name)

/** The apps in a sort. Default is the organisation's order; Recently used puts apps never opened last, A to Z. */
export function sortApps<A extends LauncherApp>(apps: readonly A[], sort: LauncherSort, org: Pick<LauncherOrg, 'sort'>, prefs: Pick<LauncherPrefs, 'opened'>, now: number): A[] {
  const list = [...apps]
  if (sort === 'az' || (sort === 'default' && org.sort === 'az')) return list.sort(byName)
  if (sort === 'used') return list.sort((a, b) => (prefs.opened[b.id] ?? -1) - (prefs.opened[a.id] ?? -1) || byName(a, b))
  if (sort === 'added') return list.sort((a, b) => assignedAt(b, now) - assignedAt(a, now) || byName(a, b))
  return list
}

/**
 * The dashboard's sections, top to bottom. Each top row skips what a row above already shows: Favourites skip
 * Featured, Recently used skips both. All apps holds every app on the dashboard, in the person's sort; Hidden apps
 * holds the rest, A to Z. A search shows its matches in All apps (and any hidden ones under Hidden apps), no top rows.
 */
export function launcherSections<A extends LauncherApp>(apps: readonly A[], prefs: LauncherPrefs, org: LauncherOrg, query: string, now: number): LauncherSections<A> {
  const needle = query.trim().toLowerCase()
  const matches = (a: A) => !needle || a.name.toLowerCase().includes(needle) || (a.description ?? '').toLowerCase().includes(needle)
  const shown = apps.filter((a) => !prefs.hidden.includes(a.id))
  const hidden = apps.filter((a) => prefs.hidden.includes(a.id) && matches(a)).sort(byName)
  const all = sortApps(shown.filter(matches), prefs.sort, org, prefs, now)
  if (needle) return { featured: [], favourites: [], recent: [], all, hidden }
  const find = (id: string) => shown.find((a) => a.id === id)
  const featured = org.featured.map(find).filter((a): a is A => !!a)
  const favourites = prefs.favourites.filter((id) => !org.featured.includes(id)).map(find).filter((a): a is A => !!a)
  const above = new Set([...featured, ...favourites].map((a) => a.id))
  const recent = org.recent
    ? shown
        .filter((a) => prefs.opened[a.id] !== undefined && !above.has(a.id))
        .sort((a, b) => prefs.opened[b.id] - prefs.opened[a.id])
        .slice(0, RECENT_MAX)
    : []
  return { featured, favourites, recent, all, hidden }
}

/* ---- Reading and storing -------------------------------------------------------------------------------------- */

const strings = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [])

/** A first visit: no view picked, the default sort, nothing starred or hidden, and the seeded opens. */
export function firstPrefs(now: number): LauncherPrefs {
  return {
    view: null,
    sort: 'default',
    favourites: [],
    hidden: [],
    opened: Object.fromEntries(Object.entries(SEED_OPENED_AGO).map(([id, ago]) => [id, now - ago])),
  }
}

/** A person's stored choices; anything missing or malformed takes the first visit's value. */
export function parsePrefs(raw: unknown, now: number): LauncherPrefs {
  let v: unknown = raw
  if (typeof raw === 'string') {
    try {
      v = JSON.parse(raw)
    } catch {
      v = null
    }
  }
  const first = firstPrefs(now)
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return first
  const o = v as Record<string, unknown>
  const opened =
    o.opened !== null && typeof o.opened === 'object' && !Array.isArray(o.opened)
      ? Object.fromEntries(Object.entries(o.opened as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1])))
      : first.opened
  return {
    view: o.view === 'cards' || o.view === 'list' ? o.view : null,
    sort: SORTS.includes(o.sort as LauncherSort) ? (o.sort as LauncherSort) : 'default',
    favourites: strings(o.favourites),
    hidden: strings(o.hidden),
    opened,
  }
}

function read(): LauncherPrefs {
  try {
    return parsePrefs(window.localStorage.getItem(LAUNCHER_KEY), Date.now())
  } catch {
    return firstPrefs(Date.now())
  }
}

let current: LauncherPrefs | null = null
const listeners = new Set<() => void>()
const prefsNow = (): LauncherPrefs => (current ??= read())

/** The person's choices replaced, remembered and announced. */
export function setPrefs(next: LauncherPrefs): void {
  current = next
  try {
    window.localStorage.setItem(LAUNCHER_KEY, JSON.stringify(next))
  } catch {
    /* Holds for this visit. */
  }
  listeners.forEach((l) => l())
}

export function updatePrefs(patch: (p: LauncherPrefs) => Partial<LauncherPrefs>): void {
  const p = prefsNow()
  setPrefs({ ...p, ...patch(p) })
}

/** Starred or not: a new star goes to the end of Favourites. */
export const toggleFavourite = (id: string): void =>
  updatePrefs((p) => ({ favourites: p.favourites.includes(id) ? p.favourites.filter((x) => x !== id) : [...p.favourites, id] }))
export const setHidden = (id: string, hide: boolean): void =>
  updatePrefs((p) => ({ hidden: hide ? [...new Set([...p.hidden, id])] : p.hidden.filter((x) => x !== id) }))
export const markOpened = (id: string): void => updatePrefs((p) => ({ opened: { ...p.opened, [id]: Date.now() } }))

export function useLauncherPrefs(): LauncherPrefs {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    prefsNow,
    prefsNow,
  )
}

/* ---- Descriptions --------------------------------------------------------------------------------------------- */

/* FABRICATED: what an admin would have written in each seed application's Description field (the console's Basic tab),
   which the seed leaves empty. Keyed by name, lower case. Read only by the launcher, and only where an app has no
   description of its own, so the console's application pages and the other lines are untouched. */
export const SEED_DESCRIPTIONS: Readonly<Record<string, string>> = {
  'admin console': 'Manage users, apps and policies',
  airtable: 'Shared bases for team trackers',
  asana: 'Projects, tasks and timelines',
  'aws console': 'Cloud infrastructure and services',
  bamboohr: 'Time off, profile and documents',
  bitbucket: 'Code repositories and pull requests',
  box: 'Company files and shared folders',
  calendly: 'Book meetings without the back-and-forth',
  canva: 'Slides, social posts and brand designs',
  clickup: 'Tasks, docs and goals',
  confluence: 'Team spaces, pages and how-tos',
  'corporate email': 'Your work mailbox',
  coupa: 'Purchase requests and invoices',
  'customer database': 'Accounts, contacts and history',
  datadog: 'Infrastructure metrics and alerts',
  'document management': 'Contracts, policies and records',
  docusign: 'Send and sign agreements',
  dropbox: 'Files you share with partners',
  'dropbox sign': 'Signature requests and templates',
  'enterprise resource planning — production environment': 'Live finance, supply and inventory',
  'erp system': 'Orders, inventory and ledgers',
  expensify: 'Receipts and expense reports',
  figma: 'Design files and prototypes',
  'finance dashboard': 'Budgets, spend and forecasts',
  freshdesk: 'Customer tickets and replies',
  'github enterprise': 'Source code and code review',
  gitlab: 'Repositories and pipelines',
  'google workspace': 'Gmail, Drive, Calendar and Docs',
  greenhouse: 'Hiring, candidates and interviews',
  'hashicorp vault': 'Secrets and keys for services',
  hrms: 'Payslips, leave and your HR record',
  hubspot: 'Marketing, leads and campaigns',
  intercom: 'Customer chat and help articles',
  'internal hr portal': 'Policies, forms and announcements',
  'internal wiki': 'How we work, written down',
  'jamf pro': 'Mac and iPhone management',
  jira: 'Issues, sprints and boards',
  lattice: 'Reviews, goals and one-on-ones',
  linear: 'Issues and product roadmaps',
  looker: 'Reports and dashboards',
  loom: 'Quick screen recordings',
  'microsoft 365': 'Word, Excel, Teams and OneDrive',
  'microsoft outlook': 'Mail and calendar',
  miro: 'Whiteboards for workshops',
  mixpanel: 'Product analytics',
  notion: 'Notes, docs and team wikis',
  'okr tracker': 'Quarterly objectives and key results',
  pagerduty: 'On-call schedules and incidents',
  'payroll system': 'Salary runs and tax documents',
  'privileged access gateway': 'Admin access to production systems',
  salesforce: 'Accounts, opportunities and forecasts',
  segment: 'Customer data pipelines',
  sentry: 'Application errors and releases',
  servicenow: 'IT requests and incidents',
  slack: 'Team chat and channels',
  smartsheet: 'Plans and project sheets',
  snowflake: 'Data warehouse and queries',
  tableau: 'Charts and data analysis',
  'trading platform': 'Orders, positions and market data',
  trello: 'Boards and cards for simple projects',
  'vpn portal': 'Connect to the company network',
  webex: 'Video meetings and webinars',
  workday: 'Pay, time off and your profile',
  workplace: 'Company news and groups',
  zendesk: 'Support tickets and help centre',
  zoom: 'Video meetings',
}

/** The app as the launcher shows it: the console's own description, or the seeded one. */
export function toLauncherApp(a: LauncherApp): LauncherApp {
  return { id: a.id, name: a.name, protocol: a.protocol, description: a.description?.trim() || SEED_DESCRIPTIONS[a.name.toLowerCase()], addedAt: a.addedAt }
}
