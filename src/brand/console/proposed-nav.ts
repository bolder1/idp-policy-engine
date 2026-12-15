import {
  Activity,
  AppWindow,
  ArrowLeftRight,
  FileText,
  Fingerprint,
  Gauge,
  IdCard,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  type LucideIcon,
  Mail,
  Megaphone,
  MapPin,
  MonitorSmartphone,
  PanelTop,
  Radio,
  ScrollText,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  Webhook,
  Workflow,
  Zap,
} from 'lucide-react'
import type { BrandScreen } from '../store'
import type { SearchSources } from '../global-search'
import type { ConsoleSettingsSection } from './settings/sections'
import { shows } from '../rollout'

/* -----------------------------------------------------------------------------
   The Proposed rail's tree (spec 2026-11-28-console-proposed-rail-design.md, 5.2): pure data and functions, so the
   rail, the hub-tab strip, the shell and Ctrl+K all read one model.

   Screens are literals, not `adminScreen()`, so the model does not depend on the signed-in line. What an edition
   withholds is passed in as `offered`.
   -------------------------------------------------------------------------- */

export type SectionId = 'top' | 'directory' | 'access' | 'libraries' | 'branding' | 'automation' | 'monitoring' | 'foot'

export type RowId =
  | 'home'
  | 'users'
  | 'groups'
  | 'devices'
  | 'idps'
  | 'provisioning'
  | 'applications'
  | 'policies'
  | 'methods'
  | 'requests'
  | 'zones'
  | 'device-profiles'
  | 'risk'
  | 'hooks'
  | 'sign-in-pages'
  | 'email-sms'
  | 'end-user-dashboard'
  | 'announcements'
  | 'workflows'
  | 'automation-rules'
  | 'sign-in-activity'
  | 'audit-log'
  | 'reports'
  | 'log-streaming'
  | 'settings'

export interface HubTab {
  label: string
  screen: BrandScreen
}

export interface ProposedRow {
  id: RowId
  label: string
  icon: LucideIcon
  screen: BrandScreen
  tabs?: HubTab[]
}

export interface ProposedSection {
  id: SectionId
  title?: string
  rows: ProposedRow[]
}

const admin = (page: Extract<BrandScreen, { name: 'admin' }>['page']): BrandScreen => ({ name: 'admin', page })

/* Before migration starts the row is the old console's group, under its own name (owner, 28 Nov). After it, the four
   old pages are reached through the Policies page's own Old policies tab, as in Today. */
function policiesRow(migrationStarted: boolean): ProposedRow {
  if (migrationStarted) return { id: 'policies', label: 'Policies', icon: ShieldCheck, screen: { name: 'policies' } }
  return {
    id: 'policies',
    label: 'Old policies',
    icon: ShieldCheck,
    screen: { name: 'old-login' },
    tabs: [
      { label: 'App sign-in policy', screen: { name: 'old-login' } },
      { label: 'Password policy', screen: { name: 'methods', tab: 'password' } },
      { label: 'Adaptive access policy', screen: { name: 'old-adaptive' } },
      { label: 'Migration', screen: { name: 'move-policies' } },
    ],
  }
}

function tree(migrationStarted: boolean): ProposedSection[] {
  return [
    {
      id: 'top',
      rows: [
        {
          id: 'home',
          label: 'Home',
          icon: LayoutGrid,
          screen: { name: 'home' },
          tabs: [
            { label: 'Overview', screen: { name: 'home' } },
            { label: 'Getting started', screen: admin('getting-started') },
          ],
        },
      ],
    },
    {
      id: 'directory',
      title: 'Directory',
      rows: [
        {
          id: 'users',
          label: 'Users',
          icon: UserRound,
          screen: { name: 'users' },
          tabs: [
            { label: 'User list', screen: { name: 'users' } },
            { label: 'User roles', screen: { name: 'user-roles' } },
            { label: 'User profile fields', screen: admin('profile-fields') },
            { label: 'Shared identities', screen: admin('shared-identity') },
            { label: 'Progressive profiling', screen: admin('progressive-profiling') },
          ],
        },
        {
          id: 'groups',
          label: 'Groups',
          icon: Users,
          screen: { name: 'groups' },
          tabs: [
            { label: 'Groups', screen: { name: 'groups' } },
            { label: 'Group rules', screen: admin('auto-assign') },
            { label: 'Group fields', screen: admin('group-fields') },
            { label: 'Membership fields', screen: admin('membership-fields') },
          ],
        },
        {
          id: 'devices',
          label: 'Devices',
          icon: MonitorSmartphone,
          screen: admin('trusted-devices'),
          tabs: [
            /* Renamed with its revamp (rollout `devicesLive`, Design only, 14 Dec 2026). */
            { label: shows('devicesLive') ? 'All devices' : 'Trusted devices', screen: admin('trusted-devices') },
            { label: 'MFA agents', screen: admin('mfa-agents') },
            { label: 'MDM configuration', screen: admin('mdm') },
          ],
        },
        { id: 'idps', label: 'Identity providers', icon: IdCard, screen: admin('identity-providers') },
        { id: 'provisioning', label: 'Provisioning', icon: ArrowLeftRight, screen: admin('provisioning') },
      ],
    },
    {
      id: 'access',
      title: 'Access',
      rows: [
        { id: 'applications', label: 'Applications', icon: AppWindow, screen: { name: 'applications' } },
        policiesRow(migrationStarted),
        { id: 'methods', label: 'Authentication methods', icon: KeyRound, screen: { name: 'methods' } },
        { id: 'requests', label: 'Requests', icon: Inbox, screen: admin('approvals') },
      ],
    },
    {
      id: 'libraries',
      title: 'Libraries',
      rows: [
        { id: 'zones', label: 'Zones', icon: MapPin, screen: { name: 'zones' } },
        { id: 'device-profiles', label: 'Device profiles', icon: Fingerprint, screen: { name: 'fingerprint' } },
        { id: 'risk', label: 'Risk signal profiles', icon: Gauge, screen: { name: 'risk-signals' } },
        {
          id: 'hooks',
          label: 'Hooks',
          icon: Webhook,
          screen: { name: 'hooks' },
          tabs: [
            { label: 'External hooks', screen: { name: 'hooks' } },
            { label: 'Inline hooks', screen: admin('inline-hook') },
          ],
        },
      ],
    },
    {
      id: 'branding',
      title: 'Branding',
      rows: [
        { id: 'sign-in-pages', label: 'Sign-in pages', icon: PanelTop, screen: admin('branding') },
        {
          id: 'email-sms',
          label: 'Email and SMS',
          icon: Mail,
          screen: admin('custom-providers'),
          tabs: [
            { label: 'Providers', screen: admin('custom-providers') },
            { label: 'Templates', screen: admin('templates') },
            /* The Sign-in Messages page (email on a rule's result), merged in 1 Dec 2026: its emails are Email and SMS too. */
            { label: 'Sign-in messages', screen: { name: 'email-templates' } },
          ],
        },
        { id: 'end-user-dashboard', label: 'End-user dashboard', icon: LayoutDashboard, screen: { name: 'org-dashboard' } },
        { id: 'announcements', label: 'Announcements', icon: Megaphone, screen: { name: 'org-announcements' } },
      ],
    },
    {
      id: 'automation',
      title: 'Automation',
      rows: [
        { id: 'workflows', label: 'Workflows', icon: Workflow, screen: admin('workflows') },
        { id: 'automation-rules', label: 'Automation rules', icon: Zap, screen: admin('rules') },
      ],
    },
    {
      id: 'monitoring',
      title: 'Monitoring',
      rows: [
        { id: 'sign-in-activity', label: 'Sign-in activity', icon: Activity, screen: { name: 'sign-in-activity' } },
        /* Until the Audit log page exists, the policy-changes view of Sign-in activity. */
        { id: 'audit-log', label: 'Audit log', icon: ScrollText, screen: { name: 'sign-in-activity', view: 'changes' } },
        { id: 'reports', label: 'Reports', icon: FileText, screen: admin('reports') },
        { id: 'log-streaming', label: 'Log streaming', icon: Radio, screen: admin('siem') },
      ],
    },
    {
      id: 'foot',
      rows: [
        {
          id: 'settings',
          label: 'Settings',
          icon: Settings,
          screen: { name: 'console-settings' },
        },
      ],
    },
  ]
}

/** The tree for this tenant: rows and tabs the edition does not offer are dropped, and sections left empty with them. */
export function proposedSections(migrationStarted: boolean, offered: (s: BrandScreen) => boolean): ProposedSection[] {
  return tree(migrationStarted)
    .map((section) => ({
      ...section,
      rows: section.rows
        .filter((row) => offered(row.screen))
        .map((row) => {
          if (!row.tabs) return row
          const tabs = row.tabs.filter((t) => offered(t.screen))
          return { ...row, tabs }
        }),
    }))
    .filter((section) => section.rows.length > 0)
}

/* The same page: the name, and for the admin pages (one screen keyed by page) the page too. Sign-in activity is two
   pages by view: Policy changes is the Audit log, whatever its app, search or origin. `a` is the model's screen (a row's
   or a tab's): one that names an Authentication methods tab (Old policies' Password policy) is that tab only, and the
   row's own, which names none, is every tab. */
function sameScreen(a: BrandScreen, b: BrandScreen): boolean {
  if (a.name !== b.name) return false
  if (a.name === 'admin') return b.name === 'admin' && a.page === b.page
  if (a.name === 'sign-in-activity') return b.name === 'sign-in-activity' && (a.view === 'changes') === (b.view === 'changes')
  if (a.name === 'methods') return b.name === 'methods' && (a.tab === undefined || a.tab === b.tab)
  return true
}

/* Which row lights when the page open is not a row's or a tab's own screen: a page opened from inside a row lights the
   row it was opened from (spec 5.5). After migration the old console's three pages are reached through the Policies
   page's own Old policies tab, so they light Policies too; before it, the Old policies row's tabs light them first. */
const PROPOSED_UNDER: Partial<Record<RowId, BrandScreen['name'][]>> = {
  policies: [
    'board',
    'builder',
    'policy-details',
    'templates',
    'review-moved',
    'sign-in-tests',
    'move-policies',
    'old-login',
    'old-password',
    'old-adaptive',
  ],
  methods: ['display-tokens'],
  applications: ['application', 'application-new'],
}

/* Screens that sit inside a row as sections of it, matched whole (an admin page is one screen keyed by page). Today's
   Settings, Admin console, Licenses, Saved cards and Custom scopes are all sections of the one Proposed Settings page,
   so a link to any of them lights the Settings row. */
const PROPOSED_UNDER_SCREENS: Partial<Record<RowId, BrandScreen[]>> = {
  settings: [admin('settings'), admin('licenses'), admin('manage-cards'), admin('custom-scopes'), { name: 'org-console' }],
}

/** The one row (and the one hub tab, as an index into its `tabs`) a screen lights; none for a page that belongs to no row. */
export function proposedRowFor(screen: BrandScreen, sections: ProposedSection[]): { row: RowId | null; tab: number | null } {
  const rows = sections.flatMap((s) => s.rows)
  for (const row of rows) {
    const tab = row.tabs?.findIndex((t) => sameScreen(t.screen, screen)) ?? -1
    if (tab >= 0) return { row: row.id, tab }
    if (sameScreen(row.screen, screen)) return { row: row.id, tab: null }
  }
  for (const row of rows) {
    if (PROPOSED_UNDER[row.id]?.includes(screen.name)) return { row: row.id, tab: null }
    if (PROPOSED_UNDER_SCREENS[row.id]?.some((s) => sameScreen(s, screen))) return { row: row.id, tab: null }
  }
  return { row: null, tab: null }
}

/** The rail's badges: Policies is new only while the row reads Policies (after migration starts); Old policies carries none. */
export function proposedBadges(migrating: boolean, migrationStarted: boolean, methodsNew: boolean): Partial<Record<RowId, string>> {
  return { ...(migrating && migrationStarted ? { policies: 'New' } : {}), ...(methodsNew ? { methods: 'New' } : {}) }
}

/* Words that find a page though its name doesn't hold them (E2 metrics: five searches that came back empty). Held: "usage" and
   "scim" (the pages don't show the words yet) and "policy" (needs stem matching, or the old pages gone after migration). */
export const PAGE_KEYWORDS: Partial<Record<RowId, string[]>> = {
  'sign-in-pages': ['logo', 'favicon', 'theme', 'brand', 'colour', 'color', 'background'],
  'sign-in-activity': ['denied', 'deny', 'blocked', 'refused', 'rejected', 'failed', 'reason', 'why'],
  zones: ['country', 'location', 'geo', 'region', 'city', 'network', 'ip'],
}

/* Ctrl+K's Pages group while Proposed is on: every row, and every hub tab that is a page of its own or reads differently
   from its row, under Proposed names. After migration the old console's four pages have no tab, so they are listed under
   Policies (the Policies page's Old policies tab opens none of them; Today's Ctrl+K does). */
export function proposedSearchPages(
  sections: ProposedSection[],
  migrationStarted = false,
  offered: (s: BrandScreen) => boolean = () => true,
): SearchSources['pages'] {
  const pages = sections.flatMap((section) =>
    section.rows.flatMap((row) => [
      { label: row.label, meta: section.title, screen: row.screen, ...(PAGE_KEYWORDS[row.id] ? { keywords: PAGE_KEYWORDS[row.id] } : {}) },
      ...(row.tabs ?? [])
        .filter((t) => !sameScreen(t.screen, row.screen) || t.label !== row.label)
        .map((t) => ({ label: t.label, meta: row.label, screen: t.screen })),
    ]),
  )
  /* The Settings row's old tabs are sections of its one page now. Licenses, Saved cards and Custom scopes are found as
     settings (settings-catalogue.ts), so they are not listed here too: one result per place. The Admin console is found
     field by field there, so the page itself is listed here, opening its section. */
  const settings = rowById(sections, 'settings')
  if (settings) {
    const section: ConsoleSettingsSection = 'general'
    pages.push({ label: 'Admin console', meta: settings.label, screen: { name: 'console-settings', section } })
  }
  if (!migrationStarted) return pages
  const old: { label: string; screen: BrandScreen }[] = [
    { label: 'App sign-in policy', screen: { name: 'old-login' } },
    { label: 'Password policy', screen: { name: 'methods', tab: 'password' } },
    { label: 'Adaptive access policy', screen: { name: 'old-adaptive' } },
    { label: 'Migration', screen: { name: 'move-policies' } },
  ]
  return [...pages, ...old.filter((p) => offered(p.screen)).map((p) => ({ ...p, meta: 'Policies' }))]
}

export function rowById(sections: ProposedSection[], id: RowId): ProposedRow | undefined {
  return sections.flatMap((s) => s.rows).find((r) => r.id === id)
}
