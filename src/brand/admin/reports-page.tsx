import { useMemo, useState, type ReactNode } from 'react'
import {
  Activity,
  BarChart3,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  FileText,
  KeyRound,
  Mail,
  MessageSquare,
  MonitorSmartphone,
  Plus,
  RefreshCw,
  Router,
  ShieldCheck,
  Trash2,
  UserRound,
  Users as UsersIcon,
  type LucideIcon,
} from 'lucide-react'

import { Badge, Button, Drawer, IconButton, SearchBox, Tabs, Toggle } from '../kit'
import { EmptyState, NoMatches } from '../empty'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import type { App, Group, User } from '../data'
import { ListPager } from '../screens/list-pager'
import { PageBar } from '../screens/page-bar'
import { usePagedList } from '../screens/paged-list'
import { PAGINATION } from '../pager-state'
import { FormRow, FormSlider, TextRow } from './FormSlider'
import { shows } from '../rollout'
import { DeviceAuditReport } from './devices-live'
import { auditScope, DEVICE_REPORTS, type DeviceReportId } from './devices-live-seed'
import {
  AUDIT_EVENTS,
  AUTH_TYPES,
  REPORTS,
  REPORT_SIGN_INS,
  USER_DATA_REPORTS,
  personalReports,
  type AuditEvent,
  type ReportCard,
  type ReportSignIn,
} from './seed2'

/* -----------------------------------------------------------------------------
   Manage > Reports (read 26 Nov 2026): the live page's nineteen report cards, each opening its report.

   Read in the live console: the card list; User data report (pre-configured and personalized reports, the report
   configuration); the Detailed authentication, SSO usage and Admin activity audit filters, and the audit's columns.
   The other reports' results were not reached ("multiple tabs" banner), so they share one sign-in table: a modelled
   sample, as Sign-in activity is, said so in the hand-off.
   -------------------------------------------------------------------------- */

type View = { at: 'home' } | { at: 'report'; id: string } | { at: 'user-data'; id: string } | { at: 'device'; id: DeviceReportId }

/* All devices' User audit and Agent audit, as two report cards (rollout `devicesLive`, Design only). */
const DEVICES_LIVE = shows('devicesLive')
const isDeviceReport = (id: string): id is DeviceReportId => DEVICES_LIVE && DEVICE_REPORTS.some((r) => r.id === id)

const ICON: Record<string, LucideIcon> = {
  'user-data': UsersIcon,
  mfa: KeyRound,
  'active-usage': Activity,
  'sso-usage': ShieldCheck,
  'user-login': UserRound,
  'detailed-auth': FileText,
  radius: Router,
  'tacacs-auth': Router,
  'tacacs-authz': Router,
  'tacacs-acct': Router,
  provisioning: RefreshCw,
  adaptive: ShieldCheck,
  devices: MonitorSmartphone,
  registration: UserRound,
  'admin-audit': ClipboardList,
  bulk: BarChart3,
  sms: MessageSquare,
  scheduler: Activity,
  'email-audit': Mail,
}

export function ReportsPage() {
  /* A device's menu opens its audit here, already filtered (devices-live-seed.ts `auditScope`). */
  const [view, setView] = useState<View>(() => {
    const scope = DEVICES_LIVE ? auditScope.get() : null
    return scope ? { at: 'device', id: scope.kind === 'user' ? 'device-user-audit' : 'device-agent-audit' } : { at: 'home' }
  })
  const home = () => setView({ at: 'home' })
  if (view.at === 'device') return <DeviceAuditReport key={view.id} id={view.id} onBack={home} />
  if (view.at === 'user-data') return <UserDataReport key={view.id} id={view.id} onBack={() => setView({ at: 'report', id: 'user-data' })} onHome={home} />
  if (view.at === 'report') {
    const card = REPORTS.find((r) => r.id === view.id)!
    if (card.kind === 'user-data') return <UserDataList onBack={home} onOpen={(id) => setView({ at: 'user-data', id })} />
    return <ReportPage key={card.id} card={card} onBack={home} />
  }
  return <ReportsHome onOpen={(id) => setView(isDeviceReport(id) ? { at: 'device', id } : { at: 'report', id })} />
}

/* --- The cards --------------------------------------------------------------------------------------------------------- */

function ReportsHome({ onOpen }: { onOpen: (id: string) => void }) {
  const [q, setQ] = useState('')
  const cards = DEVICES_LIVE ? [...REPORTS, ...DEVICE_REPORTS] : REPORTS
  const shown = cards.filter((r) => `${r.title} ${r.caption}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div className="bpage badm">
      <PageHead title="Reports" caption="Monitor access and usage across your applications, users and admins." />
      <PageBar left={<SearchBox value={q} onChange={setQ} placeholder="Search report" label="Search reports" />} />
      {shown.length === 0 ? (
        <NoMatches noun="reports" query={q} onClear={() => setQ('')} />
      ) : (
        <ReportGrid items={shown.map((r) => ({ id: r.id, title: r.title, caption: r.caption, icon: ICON[r.id] ?? FileText, isNew: 'isNew' in r ? r.isNew : undefined }))} link="Detailed report" onOpen={onOpen} />
      )}
    </div>
  )
}

function ReportGrid({
  items,
  link,
  onOpen,
}: {
  items: { id: string; title: string; caption: string; icon: LucideIcon; isNew?: boolean }[]
  link: string
  onOpen: (id: string) => void
}) {
  return (
    <ul className="badm__reports">
      {items.map((r) => {
        const Icon = r.icon
        return (
          <li key={r.id} className="badm__report">
            <span className="badm__report-icon" aria-hidden>
              <Icon size={18} strokeWidth={1.8} />
            </span>
            <h3>
              {r.title}
              {r.isNew && <Badge tone="info">New</Badge>}
            </h3>
            <p>{r.caption}</p>
            <span>
              <Button variant="link" onClick={() => onOpen(r.id)}>
                {link}
              </Button>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/* --- One report: its filters, then its results ---------------------------------------------------------------------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "Nov 26, 2026, 09:02:11" → "2026-11-26", for comparing with a date field. */
const dayOf = (stamp: string): string => {
  const m = /^(\w{3}) (\d+), (\d{4})/.exec(stamp)
  if (!m) return ''
  return `${m[3]}-${String(MONTHS.indexOf(m[1]) + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`
}
const inRange = (stamp: string, from: string, to: string) => {
  const d = dayOf(stamp)
  return (!from || d >= from) && (!to || d <= to)
}

interface SignInFilters {
  email: string
  app: string
  from: string
  to: string
  method: string
  result: string
  extra: boolean
}
const NO_FILTERS: SignInFilters = { email: '', app: '', from: '', to: '', method: 'all', result: 'all', extra: false }

function ReportPage({ card, onBack }: { card: ReportCard; onBack: () => void }) {
  const store = useBrand()
  const head = <PageHead title={card.title} caption={card.caption} crumb={{ label: 'Reports', onClick: onBack }} />
  const exportIt = () => store.showToast(`${card.title} exported as CSV.`)
  if (card.kind === 'audit') return <AuditReport head={head} onExport={exportIt} />
  return <SignInReport card={card} head={head} onExport={exportIt} />
}

/* Search runs the filters; until then the report shows every row, as a report with no filters set does. */
function SignInReport({ card, head, onExport }: { card: ReportCard; head: ReactNode; onExport: () => void }) {
  const [draft, setDraft] = useState<SignInFilters>(NO_FILTERS)
  const [run, setRun] = useState<SignInFilters>(NO_FILTERS)
  const set = (p: Partial<SignInFilters>) => setDraft((d) => ({ ...d, ...p }))
  const auth = card.kind === 'auth'
  const sso = card.kind === 'sso'

  const rows = useMemo(
    () =>
      REPORT_SIGN_INS.filter(
        (r) =>
          (!run.email || r.email.includes(run.email.trim().toLowerCase())) &&
          (!run.app || r.app.toLowerCase().includes(run.app.trim().toLowerCase())) &&
          inRange(r.time, run.from, run.to) &&
          (run.method === 'all' || r.method === run.method) &&
          (run.result === 'all' || (run.result === 'ok') === r.ok),
      ),
    [run],
  )

  const columns: { label: string; cell: (r: ReportSignIn) => ReactNode; muted?: boolean }[] = [
    { label: 'User', cell: (r) => r.email },
    { label: 'Application', cell: (r) => r.app, muted: true },
    ...(sso ? [] : [{ label: 'Authentication type', cell: (r: ReportSignIn) => r.method, muted: true }]),
    ...(run.extra || sso ? [{ label: 'IP address', cell: (r: ReportSignIn) => r.ip, muted: true }] : []),
    { label: sso ? 'Sign-in time' : 'Request time', cell: (r) => r.time, muted: true },
    ...(sso ? [] : [{ label: 'Result', cell: (r: ReportSignIn) => <Badge tone={r.ok ? 'positive' : 'negative'}>{r.ok ? 'Successful' : 'Failed'}</Badge> }]),
  ]

  return (
    <div className="bpage badm">
      {head}
      <section className="badm__filters" aria-label="Filters">
        <div className="badm__filtergrid">
          <TextRow label="Enduser email" value={draft.email} placeholder="Search by email address" onChange={(email) => set({ email })} />
          {sso && <TextRow label="Application name" value={draft.app} placeholder="Search by application name" onChange={(app) => set({ app })} />}
          <DateRow label="From" value={draft.from} onChange={(from) => set({ from })} />
          <DateRow label="To" value={draft.to} onChange={(to) => set({ to })} />
          {auth && (
            <FormRow label="Authentication type">
              <Picker
                label="Authentication type"
                width="fill"
                size="md"
                searchable
                value={draft.method}
                options={[{ value: 'all', label: 'All' }, ...AUTH_TYPES.map((t) => ({ value: t, label: t }))]}
                onChange={(method) => set({ method })}
              />
            </FormRow>
          )}
          {auth && (
            <FormRow label="OTP">
              <Picker
                label="OTP"
                width="fill"
                size="md"
                value={draft.result}
                options={[
                  { value: 'all', label: 'Any' },
                  { value: 'ok', label: 'Successful' },
                  { value: 'failed', label: 'Failed' },
                ]}
                onChange={(result) => set({ result })}
              />
            </FormRow>
          )}
          {/* A cell of the grid like the other filters, so the switch sits by its label. */}
          {auth && (
            <FormRow label="Show extra fields">
              <span>
                <Toggle checked={draft.extra} onChange={(extra) => set({ extra })} label="Show extra fields" />
              </span>
            </FormRow>
          )}
        </div>
        <div className="badm__filteract">
          <Button variant="brand" onClick={() => setRun(draft)}>
            Search
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setDraft(NO_FILTERS)
              setRun(NO_FILTERS)
            }}
          >
            Clear
          </Button>
        </div>
      </section>
      <Results label={card.title} rows={rows} columns={columns} onExport={onExport} empty="No sign-ins match these filters" />
    </div>
  )
}

const EVENT_TYPES = [...new Set(AUDIT_EVENTS.map((e) => e.event))]

/* Admin activity audit: its filters apply as they change (no Search in the live page), and a row opens its details. */
function AuditReport({ head, onExport }: { head: ReactNode; onExport: () => void }) {
  const blank = { actor: '', target: '', event: 'all', status: 'all', from: '', to: '' }
  const [f, setF] = useState(blank)
  const [open, setOpen] = useState<AuditEvent | null>(null)
  const set = (p: Partial<typeof blank>) => setF((d) => ({ ...d, ...p }))
  const rows = AUDIT_EVENTS.filter(
    (e) =>
      (!f.actor || e.actor.includes(f.actor.trim().toLowerCase())) &&
      (!f.target || e.target.toLowerCase().includes(f.target.trim().toLowerCase())) &&
      (f.event === 'all' || e.event === f.event) &&
      (f.status === 'all' || (f.status === 'ok') === e.ok) &&
      inRange(e.created, f.from, f.to),
  )
  return (
    <div className="bpage badm">
      {head}
      <section className="badm__filters" aria-label="Filters">
        <div className="badm__filtergrid">
          <TextRow label="Actor" value={f.actor} placeholder="Search by actor identifier" onChange={(actor) => set({ actor })} />
          <TextRow label="Target" value={f.target} placeholder="Search by target identifier" onChange={(target) => set({ target })} />
          <FormRow label="Event type">
            <Picker
              label="Event type"
              width="fill"
              size="md"
              value={f.event}
              options={[{ value: 'all', label: 'All' }, ...EVENT_TYPES.map((e) => ({ value: e, label: e }))]}
              onChange={(event) => set({ event })}
            />
          </FormRow>
          <FormRow label="Status">
            <Picker
              label="Status"
              width="fill"
              size="md"
              value={f.status}
              options={[
                { value: 'all', label: 'All' },
                { value: 'ok', label: 'Success' },
                { value: 'failed', label: 'Failed' },
              ]}
              onChange={(status) => set({ status })}
            />
          </FormRow>
          <DateRow label="From date" value={f.from} onChange={(from) => set({ from })} />
          <DateRow label="To date" value={f.to} onChange={(to) => set({ to })} />
        </div>
        <div className="badm__filteract">
          <Button variant="ghost" onClick={() => setF(blank)}>
            Clear filter
          </Button>
        </div>
      </section>
      <Results
        label="Admin activity"
        rows={rows}
        onExport={onExport}
        exportLabel="Download"
        empty="No admin activity matches these filters"
        columns={[
          {
            label: 'Actor',
            cell: (e) => (
              <span className="badm__who">
                <span>{e.actor}</span>
                <span className="badm__sub">{e.ip}</span>
              </span>
            ),
          },
          { label: 'Target', cell: (e) => e.target, muted: true },
          { label: 'Event type', cell: (e) => e.event, muted: true },
          { label: 'Display message', cell: (e) => e.message, muted: true },
          { label: 'Status', cell: (e) => <Badge tone={e.ok ? 'positive' : 'negative'}>{e.ok ? 'Success' : 'Failed'}</Badge> },
          { label: 'Created', cell: (e) => e.created, muted: true },
          {
            label: 'Action',
            cell: (e) => (
              <Button variant="link" onClick={() => setOpen(e)}>
                Details
              </Button>
            ),
          },
        ]}
      />
      <Drawer open={!!open} onClose={() => setOpen(null)} title="Event details" caption={open?.event} width={480}>
        {open && (
          <dl className="badm__facts">
            {(
              [
                ['Actor', open.actor],
                ['IP address', open.ip],
                ['Target', open.target],
                ['Event type', open.event],
                ['Display message', open.message],
                ['Status', open.ok ? 'Success' : 'Failed'],
                ['Created', open.created],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </Drawer>
    </div>
  )
}

function DateRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <FormRow label={label}>
      <input type="date" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </FormRow>
  )
}

/* The results under a report: the btable, its pager, and Export above it. */
function Results<T extends { id: string }>({
  label,
  rows,
  columns,
  onExport,
  exportLabel = 'Export',
  empty,
}: {
  label: string
  rows: readonly T[]
  columns: { label: string; cell: (r: T) => ReactNode; muted?: boolean }[]
  onExport: () => void
  exportLabel?: string
  empty: string
}) {
  const paged = usePagedList([...rows], { rowHeight: 52, resetKey: rows })
  return (
    <section className="badm__results" aria-label="Results">
      <div className="badm__resultshead">
        <h2>Results</h2>
        <Button variant="secondary" icon={Download} onClick={onExport}>
          {exportLabel}
        </Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState compact icon={FileText} title={empty} />
      ) : (
        <div className="btable-wrap">
          <div className="btable__scroll">
            <table className="btable">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.label} scope="col">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody ref={paged.listRef}>
                {paged.pageRows.map((r) => (
                  <tr key={r.id}>
                    {columns.map((c) => (
                      <td key={c.label} className={c.muted ? 'u-muted' : undefined}>
                        {c.cell(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {PAGINATION && <ListPager {...paged.pager} label={`${label} pages`} alone={false} />}
        </div>
      )}
      {!PAGINATION && rows.length > 0 && <ListPager {...paged.pager} label={`${label} pages`} />}
    </section>
  )
}

/* --- User data report --------------------------------------------------------------------------------------------------- */

type DataTab = 'pre' | 'personal'

function UserDataList({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string) => void }) {
  const [tab, setTab] = useState<DataTab>('pre')
  const [q, setQ] = useState('')
  const mine = personalReports.use()
  const needle = q.trim().toLowerCase()
  const items =
    tab === 'pre'
      ? USER_DATA_REPORTS.filter((r) => r.title.toLowerCase().includes(needle)).map((r) => ({ id: r.id, title: r.title, caption: r.caption, icon: UsersIcon }))
      : mine
          .filter((r) => r.name.toLowerCase().includes(needle))
          .map((r) => ({ id: r.id, title: r.name, caption: `Based on ${USER_DATA_REPORTS.find((b) => b.id === r.base)?.title ?? 'a report'}`, icon: UsersIcon }))
  const card = REPORTS[0]
  return (
    <div className="bpage badm">
      <PageHead title={card.title} caption={card.caption} crumb={{ label: 'Reports', onClick: onBack }} />
      <Tabs
        className="bx-tabs--line badm__tabs"
        name="User data reports"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pre', label: 'Pre-configured reports' },
          { value: 'personal', label: 'Personalized reports' },
        ]}
      />
      <PageBar left={<SearchBox value={q} onChange={setQ} placeholder="Search reports" label="Search reports" />} />
      {items.length === 0 ? (
        needle ? (
          <NoMatches noun="reports" query={q} onClear={() => setQ('')} />
        ) : (
          <EmptyState icon={ClipboardList} title="No reports found" blurb="Save a report's configuration as a personalized report." />
        )
      ) : (
        <ReportGrid items={items} link="View report" onOpen={onOpen} />
      )}
    </div>
  )
}

const ATTRIBUTES = ['Primary email', 'Username', 'First name', 'Last name', 'Groups', 'Apps', 'Active MFA method', 'Enrolled MFA methods', 'Created', 'Last sign-in', '2FA method', 'Disabled on']
const LOCKED = ['Primary email']
const OPERATORS = ['Contains', 'Equals', 'Starts with', 'Does not contain']
interface Filter {
  attribute: string
  operator: string
  value: string
}

/* Each person's value for an attribute, from the tenant's own users; the MFA facts are a modelled sample. */
function cellOf(u: User, a: string, i: number, groups: readonly Group[], apps: readonly App[]): string {
  const methods = ['miniOrange push', 'Google Authenticator', 'OTP over SMS', 'FIDO2 (biometric)']
  switch (a) {
    case 'Primary email':
      return u.email
    case 'Username':
      return u.email.split('@')[0]
    case 'First name':
      return u.name.split(' ')[0]
    case 'Last name':
      return u.name.split(' ').slice(1).join(' ')
    case 'Groups':
      return [u.groupId, ...(u.alsoGroupIds ?? [])].map((g) => groups.find((x) => x.id === g)?.name ?? g).join(', ')
    case 'Apps':
      return apps
        .slice(0, 1 + (i % 3))
        .map((x) => x.name)
        .join(', ')
    case 'Active MFA method':
    case '2FA method':
      return methods[i % methods.length]
    case 'Enrolled MFA methods':
      return methods.slice(0, 1 + (i % 3)).join(', ')
    case 'Created':
      return `Oct ${1 + (i % 28)}, 2026`
    case 'Last sign-in':
      return `Nov ${26 - (i % 20)}, 2026`
    case 'Disabled on':
      return i % 4 === 0 ? `Nov ${10 + (i % 15)}, 2026` : '—'
    default:
      return '—'
  }
}

function UserDataReport({ id, onBack, onHome }: { id: string; onBack: () => void; onHome: () => void }) {
  const store = useBrand()
  const mine = personalReports.use().find((r) => r.id === id)
  const base = USER_DATA_REPORTS.find((r) => r.id === (mine?.base ?? id)) ?? USER_DATA_REPORTS[0]
  const defaults = { attributes: base.columns, filters: [] as Filter[], sortBy: 'Primary email', order: 'asc' }
  const [open, setOpen] = useState(true)
  const [draft, setDraft] = useState(defaults)
  const [run, setRun] = useState(defaults)
  const [naming, setNaming] = useState(false)
  const set = (p: Partial<typeof defaults>) => setDraft((d) => ({ ...d, ...p }))
  const setFilter = (i: number, p: Partial<Filter>) => set({ filters: draft.filters.map((f, j) => (j === i ? { ...f, ...p } : f)) })

  const rows = useMemo(() => {
    const all = store.users.map((u, i) => ({
      id: u.id,
      cells: Object.fromEntries(ATTRIBUTES.map((a) => [a, cellOf(u, a, i, store.groups, store.apps)])) as Record<string, string>,
    }))
    const kept = all.filter((r) =>
      run.filters.every((f) => {
        if (!f.attribute || !f.value.trim()) return true
        const v = (r.cells[f.attribute] ?? '').toLowerCase()
        const w = f.value.trim().toLowerCase()
        return f.operator === 'Equals' ? v === w : f.operator === 'Starts with' ? v.startsWith(w) : f.operator === 'Does not contain' ? !v.includes(w) : v.includes(w)
      }),
    )
    const dir = run.order === 'asc' ? 1 : -1
    return kept.sort((a, b) => (a.cells[run.sortBy] ?? '').localeCompare(b.cells[run.sortBy] ?? '') * dir)
  }, [run, store.users, store.groups, store.apps])

  const title = mine?.name ?? base.title
  const crumb = (
    <nav className="bpage__crumbs badm__crumbs" aria-label="Breadcrumb">
      <Button variant="link" onClick={onHome}>
        Reports
      </Button>
      <span aria-hidden>/</span>
      <Button variant="link" onClick={onBack}>
        User data reports
      </Button>
    </nav>
  )

  return (
    <div className="bpage badm">
      {crumb}
      <PageHead title={title} caption={base.caption} />
      <section className="badm__config">
        <div className="badm__confighead">
          <button type="button" className="badm__fold" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            Report configuration
            {open ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
          </button>
          <Button variant="secondary" onClick={() => setNaming(true)}>
            Save as personalized report
          </Button>
        </div>
        {open && (
          <div className="bmc__fields">
            <FormRow label="Select attributes" required>
              <Picker
                label="Select attributes"
                width="fill"
                size="md"
                multiple
                noun="attributes"
                summary={draft.attributes.join(', ')}
                value={draft.attributes}
                options={ATTRIBUTES.map((a) => ({ value: a, label: a, ...(LOCKED.includes(a) ? { meta: 'Always shown' } : {}) }))}
                onChange={(a) =>
                  LOCKED.includes(a) ? undefined : set({ attributes: draft.attributes.includes(a) ? draft.attributes.filter((x) => x !== a) : [...draft.attributes, a] })
                }
              />
            </FormRow>
            <FormRow label="Filters">
              <div className="badm__pairs">
                {draft.filters.map((f, i) => (
                  <div key={i} className="badm__filterrow">
                    <Picker
                      label={`Filter ${i + 1} attribute`}
                      width="fill"
                      size="md"
                      placeholder="Select attribute"
                      value={f.attribute || null}
                      options={ATTRIBUTES.map((a) => ({ value: a, label: a }))}
                      onChange={(attribute) => setFilter(i, { attribute })}
                    />
                    <Picker
                      label={`Filter ${i + 1} operator`}
                      width="fill"
                      size="md"
                      value={f.operator}
                      options={OPERATORS.map((o) => ({ value: o, label: o }))}
                      onChange={(operator) => setFilter(i, { operator })}
                    />
                    <input aria-label={`Filter ${i + 1} value`} placeholder="Enter value" value={f.value} onChange={(e) => setFilter(i, { value: e.target.value })} />
                    <IconButton icon={Trash2} label={`Remove filter ${i + 1}`} onClick={() => set({ filters: draft.filters.filter((_, j) => j !== i) })} />
                  </div>
                ))}
                <span>
                  <Button variant="link" icon={Plus} onClick={() => set({ filters: [...draft.filters, { attribute: '', operator: 'Contains', value: '' }] })}>
                    Add filter
                  </Button>
                </span>
              </div>
            </FormRow>
            <div className="badm__filtergrid">
              <FormRow label="Sort by">
                <Picker label="Sort by" width="fill" size="md" value={draft.sortBy} options={draft.attributes.map((a) => ({ value: a, label: a }))} onChange={(sortBy) => set({ sortBy })} />
              </FormRow>
              <FormRow label="Order">
                <Picker
                  label="Order"
                  width="fill"
                  size="md"
                  value={draft.order}
                  options={[
                    { value: 'asc', label: 'Ascending' },
                    { value: 'desc', label: 'Descending' },
                  ]}
                  onChange={(order) => set({ order })}
                />
              </FormRow>
            </div>
            <div className="badm__filteract">
              <Button variant="brand" onClick={() => setRun(draft)}>
                Apply
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setDraft(defaults)
                  setRun(defaults)
                }}
              >
                Reset to default
              </Button>
            </div>
          </div>
        )}
      </section>
      <Results
        label={title}
        rows={rows}
        onExport={() => store.showToast(`${title} exported as CSV.`)}
        empty="No users match these filters"
        columns={run.attributes.map((a) => ({ label: a, cell: (r: (typeof rows)[number]) => r.cells[a], muted: a !== 'Primary email' }))}
      />
      <SaveReportForm
        open={naming}
        onClose={() => setNaming(false)}
        onSave={(name) => {
          personalReports.add({ name, base: base.id })
          store.showToast(`${name} saved to personalized reports.`)
          setNaming(false)
        }}
      />
    </div>
  )
}

function SaveReportForm({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState('')
  const [tried, setTried] = useState(false)
  const error = !name.trim() ? 'Enter a report name.' : null
  return (
    <FormSlider
      open={open}
      title="Save as personalized report"
      dirty={name !== ''}
      onClose={() => {
        setName('')
        setTried(false)
        onClose()
      }}
      onSave={() => {
        if (error) {
          setTried(true)
          return false
        }
        onSave(name.trim())
        setName('')
        setTried(false)
        return true
      }}
    >
      <TextRow label="Report name" required value={name} onChange={setName} error={tried ? error : null} />
    </FormSlider>
  )
}
