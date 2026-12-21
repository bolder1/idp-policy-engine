import { useState, type ReactNode } from 'react'
import {
  Ban,
  CircleCheck,
  CirclePause,
  CirclePlay,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  MonitorSmartphone,
  ScrollText,
  Search,
  Trash2,
  Upload,
  Users,
  UserSearch,
  X,
} from 'lucide-react'

import { Badge, Button, Drawer, IconButton, Tabs } from '../kit'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { AdminList, type AdminColumn } from './AdminList'
import { useDelete } from './list-actions'
import { Tile, UploadDevices } from './trusted-devices-page'
import { DownloadMenu } from './download-menu'
import { shows } from '../rollout'
import { Picker } from '../picker'
import { Face } from '../faces'
import { AuthStatus, DeviceUserList, CopyValue, DateTime, DeviceMark, DeviceStatus, LastSeen, OsCell, VersionPill } from './device-parts'
import { DevicePage } from './device-page'
import { InstallerBanner, InstallerLookPicker } from './agent-installer'
import { useInstallerLook } from './agent-installer-look'
import { AgentOsDialog } from '../screens/agent-download'
import {
  auditScope,
  DEVICE_REPORTS,
  type DeviceReportId,
  deviceFacts,
  LATEST_AGENT,
  LATEST_APP,
  seenMinutes,
  liveAgentEvents,
  liveDevices,
  liveUserAudits,
  matchRate,
  METHOD_LABEL,
  methodsOf,
  mfaAgents,
  usersOf,
  type AgentEvent,
  type Decision,
  type DeviceType,
  type LiveDevice,
  type MfaAgent,
  type Priority,
  type UserAuditRow, stateOf } from './devices-live-seed'
import './admin-ops.css'
import './devices-live.css'

/** One Download menu in place of the bare PDF and CSV icons (rollout `downloadMenu`, Design only). */
const DOWNLOAD_MENU: boolean = shows('downloadMenu')
/** The installer leaves the toolbar for a head button or a banner (rollout `mfaInstallerMove`). */
const INSTALLER_MOVE: boolean = shows('mfaInstallerMove')
/** The same installer on Devices › MFA agents (rollout `mfaInstallerOnAgents`); the pick is shared, kept per browser. */
const INSTALLER_ON_AGENTS: boolean = shows('mfaInstallerOnAgents')
const LIFECYCLE: boolean = shows('authLifecycle')
/** A count from two users up (rollout `deviceUsersReal`). */
const USERS_REAL: boolean = shows('deviceUsersReal')
/** The user icon in the Users column (rollout `deviceUserFaces`). */
const USER_FACES: boolean = shows('deviceUserFaces')
/** Row actions as icon buttons, distinct audit icons (rollout `devicesRound3`). */
const ROUND3: boolean = shows('devicesRound3')
/** The ⋯ menu back on the All devices rows (rollout `deviceRowMenuBack`). */
const ROW_MENU_BACK: boolean = shows('deviceRowMenuBack')
/** One filter per column (rollout `deviceFilters`). */
const FILTERS: boolean = shows('deviceFilters')
/** No version filter and no Users filter (rollout `deviceFiltersTrim`). */
const FILTERS_TRIM: boolean = shows('deviceFiltersTrim')
const ROUND4: boolean = shows('devicesRound4')

/** Tabs are registration methods, Agent based, Authenticator based and Agentless; a device can be in several and have
    several users, one row per device (rollout `deviceMethods`, Design only; owner, 16 Dec 2026). */
const METHODS: boolean = shows('deviceMethods')

/** The Authenticator based tab says Active, Suspended or Deactivated (rollout `authDevicePage`, Design only). */
const AUTH_PAGE: boolean = shows('authDevicePage')

/** One Device column carrying the Device ID, and a users count that opens a slider (rollout `deviceColumnMerge`). */
const MERGE: boolean = shows('deviceColumnMerge')

/* -----------------------------------------------------------------------------
   Devices, revamped (rollout `devicesLive`, Design only). Read from the live console on 14 Dec 2026, then reshaped
   the same day (team notes and owner: "they want device-based things", "Trusted devices, now we cannot call it").

   All devices (was Trusted Devices) has three tabs: Devices (agent-based), Browsers (agentless) and Mobile. Each
   list shows three columns by default, OS, user identifier and device ID, and the rest wait under Columns, as Okta's
   device list does. A row's user opens its device page, whose design is unchanged; Browsers have no Hardware card.
   User audit and Agent audit moved to Reports: a row's menu opens either report filtered to that device.

   MFA Agents ("MFA Agents Dashboard") is as the console has it: Devices with Device details (Device details, Agent
   config) and Audit with Event details (Config, Device). The console's centred dialogs are sliders here. One fix on
   the device page: Canvas print is a short hash, not the whole data URL the console prints down the page.
   -------------------------------------------------------------------------- */

/** The page's name, in the rail and its head (placeholder until the owner names it). */
const ALL_DEVICES = 'All devices'

const TYPE_TABS: { value: DeviceType; label: string }[] = METHODS
  ? (['agent', 'mobile', 'browser'] as const).map((value) => ({ value, label: METHOD_LABEL[value] }))
  : [
      { value: 'agent', label: 'Devices' },
      { value: 'browser', label: 'Browsers' },
      { value: 'mobile', label: 'Mobile' },
    ]

/** Whether a tab lists the device. */
const inTab = (d: LiveDevice, type: DeviceType) => (METHODS ? methodsOf(d).includes(type) : d.type === type)

/** A shared device's users, one a line; past two, the rest fold into "+N more" (rollout `deviceMethods`). */
function UsersCell({ device, onOpen }: { device: LiveDevice; onOpen: (d: LiveDevice) => void }) {
  const users = usersOf(device)
  if (USER_FACES && users.length === 1)
    return (
      <span className="bdx-who">
        <Face kind="user" name={device.email} size="sm" decorative />
        {device.email}
      </span>
    )
  if (USER_FACES && users.length > 1 && (USERS_REAL || users.length > 2))
    return (
      <span className="bdx-who">
        {/* No icon before a count (owner, 17 Dec 2026: "can remove icons from multiple users"); one user keeps its. */}
        {ROUND4 ? null : ROUND3 ? (
          <Face kind="user" name={users[0]} size="sm" decorative />
        ) : (
          <span className="bx-faces is-sm" aria-hidden>
            <Face kind="user" name={users[0]} size="sm" decorative />
            <Face kind="user" name={users[1]} size="sm" decorative />
          </span>
        )}
        <button type="button" className="bdev__link" onClick={() => onOpen(device)}>
          {users.length} users
        </button>
      </span>
    )
  if (users.length === 1) return <>{device.email}</>
  /* More than two: a count, and the list in a slider (owner, 17 Dec 2026). */
  if ((MERGE && users.length > 2) || (USERS_REAL && users.length > 1))
    return (
      <button type="button" className="bdev__link" onClick={() => onOpen(device)}>
        {users.length} users
      </button>
    )
  const rest = users.slice(2)
  return (
    <span className="bdx-users">
      {users.slice(0, 2).map((u) => (
        <span key={u}>{u}</span>
      ))}
      {rest.length > 0 && (
        <span className="bdx-users__more" title={rest.join(', ')}>
          +{rest.length} more
        </span>
      )}
    </span>
  )
}


const idShort = (id: string) => (id ? `${id.slice(0, 20)}…` : '—')

export function AllDevicesLive() {
  const store = useBrand()
  const [type, setType] = useState<DeviceType>('agent')
  const [profile, setProfile] = useState<string | null>(null)
  const [deactivateFirst, setDeactivateFirst] = useState(false)
  const device = liveDevices.use().find((d) => d.id === profile)
  const del = useDelete(liveDevices, (d) => d.name, 'device')

  const openAudit = (d: LiveDevice, which: 'user' | 'agent') => {
    auditScope.set(which === 'user' ? { kind: 'user', mac: d.mac, email: d.email } : { kind: 'agent', deviceId: d.deviceId, name: d.name })
    store.go({ name: 'admin', page: 'reports' })
  }
  if (device)
    return (
      <>
        <DevicePage
          device={device}
          startDeactivate={deactivateFirst}
          onBack={() => {
            setProfile(null)
            setDeactivateFirst(false)
          }}
          onAudit={(w) => openAudit(device, w)}
          onDelete={() => del.ask(device)}
        />
        {del.dialog}
      </>
    )
  /* The authenticator tab's row menu (owner, 17 Dec 2026): Suspend / Resume at once with Undo, Deactivate on the device
     page with its reason, Delete only once deactivated. */
  const lifecycle = (d: LiveDevice, id: string) => {
    if (id === 'delete') return del.ask(d)
    if (id === 'deactivate') {
      setDeactivateFirst(true)
      setProfile(d.id)
      return
    }
    const before = d
    const next = id === 'suspend' ? 'suspended' : 'active'
    liveDevices.update({ ...d, state: next, stateReason: undefined })
    store.showToast(`${d.name} ${id === 'suspend' ? 'suspended' : 'resumed'}.`, { label: 'Undo', run: () => liveDevices.update(before) })
  }
  return (
    <>
      <DeviceList key={type} type={type} onType={setType} onProfile={(d) => setProfile(d.id)} onAudit={openAudit} onLifecycle={lifecycle} />
      {del.dialog}
    </>
  )
}

/* --- One tab's list ---------------------------------------------------------------------------------------------------- */

type StateFilter = 'all' | 'enrolled' | 'pending'

/* --- Filters, one per column (rollout `deviceFilters`, 17 Dec 2026). Each is a Picker with its column's name as the
   prefix, as the audit pages have theirs; "All" clears it. --- */
const OS_LABEL: Record<string, string> = { windows: 'Windows', macos: 'macOS', ios: 'iOS', android: 'Android' }
type VersionFilter = 'all' | 'latest' | 'behind' | 'none'
type UsersFilter = 'all' | 'one' | 'shared'
const versionOf = (d: LiveDevice, type: DeviceType) => (type === 'agent' ? d.agent : (d.app ?? ''))
const versionState = (d: LiveDevice, type: DeviceType): VersionFilter => {
  const v = versionOf(d, type)
  return !v ? 'none' : v === (type === 'agent' ? LATEST_AGENT : LATEST_APP) ? 'latest' : 'behind'
}
const browserOf = (d: LiveDevice) => ((d.kind === 'browser' ? d.browser : d.agentless) ?? '').replace(/\s[\d.]+$/, '')
/** A device's status in the filter's words: the authenticator tab reads its own state. */
const statusOf = (d: LiveDevice, type: DeviceType) => (!d.enrolled ? 'pending' : type === 'mobile' ? stateOf(d) : 'enrolled')

/** A tab's columns (owner, 14 Dec 2026: "categorize … device name with an icon … device type … inside the icon"). Each
    leads with the device drawn and named (its page opens from the name), then who uses it, then what an admin looks a
    device up by, copyable. The rest wait under Columns. */
function deviceColumns(type: DeviceType, onProfile: (d: LiveDevice) => void, onType: (t: DeviceType) => void, onUsers: (d: LiveDevice) => void = () => {}): AdminColumn<LiveDevice>[] {
  const device: AdminColumn<LiveDevice> = {
    id: 'device',
    label: type === 'browser' && !METHODS ? 'Browser' : 'Device',
    sort: (a, b) => (a.name || a.deviceId).localeCompare(b.name || b.deviceId),
    cell: (d) =>
      MERGE ? (
        /* The name where the device reports one, the Device ID under it; the Device ID in its place where it does not. */
        <span className="bdx-cell">
          <DeviceMark device={d} size={32} />
          <span className="bdx-cell__stack">
            <button type="button" className={`bdev__link bdx-cell__name${d.name ? '' : ' bdx-cell__name--id'}`} onClick={() => onProfile(d)}>
              {d.name || (d.deviceId ? `${d.deviceId.slice(0, 16)}…` : 'Unnamed device')}
            </button>
            {d.name && d.deviceId && <CopyValue value={d.deviceId} label="Device ID" shown={`${d.deviceId.slice(0, 12)}…`} />}
          </span>
        </span>
      ) : (
      <span className="bdx-cell">
        <DeviceMark device={d} size={32} />
        <button type="button" className="bdev__link bdx-cell__name" onClick={() => onProfile(d)}>
          {d.kind === 'browser' && !METHODS ? (d.browser ?? d.name) : d.name}
        </button>
      </span>
      ),
  }
  const user: AdminColumn<LiveDevice> = { id: 'user', label: METHODS ? 'Users' : 'User', sort: (a, b) => a.email.localeCompare(b.email), cell: (d) => (METHODS ? <UsersCell device={d} onOpen={onUsers} /> : d.email) }
  const os: AdminColumn<LiveDevice> = { id: 'os', label: type === 'browser' && !METHODS ? 'Runs on' : 'OS', cell: (d) => <OsCell device={d} /> }
  const id: AdminColumn<LiveDevice> = {
    id: 'device-id',
    label: 'Device ID',
    cell: (d) => <CopyValue value={d.deviceId} label="Device ID" shown={d.deviceId ? `${d.deviceId.slice(0, 12)}…` : undefined} />,
  }
  const status: AdminColumn<LiveDevice> = { id: 'status', label: 'Status', cell: (d) => (AUTH_PAGE && type === 'mobile' ? <AuthStatus device={d} /> : <DeviceStatus device={d} />) }
  const seen: AdminColumn<LiveDevice> = {
    id: 'seen',
    label: 'Last seen',
    sort: (a, b) => (seenMinutes(a) ?? Infinity) - (seenMinutes(b) ?? Infinity),
    cell: (d) => <LastSeen device={d} />,
  }
  const reg: AdminColumn<LiveDevice> = { id: 'reg', label: 'Registration type', muted: true, extra: true, cell: (d) => d.reg }
  const updated: AdminColumn<LiveDevice> = { id: 'updated', label: 'Updated at', muted: true, extra: true, sort: (a, b) => a.age - b.age, cell: (d) => <DateTime value={d.updated} /> }
  /* The device's other tabs, each a link that opens it (rollout `deviceMethods`). */
  const also: AdminColumn<LiveDevice>[] = METHODS
    ? [
        {
          id: 'also',
          label: 'Also in',
          cell: (d) => {
            const others = methodsOf(d).filter((m) => m !== type)
            if (!others.length) return '—'
            return (
              <span className="bdx-also">
                {others.map((m) => (
                  <button key={m} type="button" className="bdev__link" onClick={() => onType(m)}>
                    {METHOD_LABEL[m]}
                  </button>
                ))}
              </span>
            )
          },
        },
      ]
    : []
  const browserCol: AdminColumn<LiveDevice>[] = METHODS
    ? [{ id: 'browser', label: 'Browser', cell: (d) => <span className="bdx-nowrap">{(d.kind === 'browser' ? d.browser : d.agentless) ?? '—'}</span> }]
    : []
  if (type === 'agent')
    return [
      device,
      user,
      os,
      id,
      { id: 'mac', label: 'MAC address', cell: (d) => <CopyValue value={d.mac} label="MAC address" /> },
      { id: 'agent', label: 'Agent version', cell: (d) => <VersionPill version={d.agent} latest={LATEST_AGENT} /> },
      status,
      ...also,
      seen,
      reg,
      updated,
    ]
  if (type === 'browser')
    return [device, user, os, ...browserCol, id, status, ...also, seen, { id: 'ip', label: 'IP address', extra: true, cell: (d) => <CopyValue value={deviceFacts(d).ip} label="IP address" /> }, reg, updated]
  return [
    device,
    user,
    os,
    { id: 'model', label: 'Model', muted: true, cell: (d) => d.model ?? '—' },
    { id: 'app', label: 'App version', cell: (d) => <VersionPill version={d.app ?? ''} latest={LATEST_APP} /> },
    id,
    status,
    ...also,
    seen,
    reg,
    updated,
  ]
}

/** The columns a tab shows by default (owner, 17 Dec 2026: "these are the only things we are going to showcase"):
    Device, Users, OS, Device ID, the tab's version (Agent version, App version or Browser) and Status. The rest wait
    under Columns. Rollout `deviceMethods`, Design only. */
const SHOWCASE_COLUMNS = ['device', 'user', 'os', ...(MERGE ? [] : ['device-id']), 'agent', 'app', 'browser', 'status']
const showcaseColumns = (cols: AdminColumn<LiveDevice>[]) =>
  METHODS
    ? [
        ...SHOWCASE_COLUMNS.flatMap((id) => cols.filter((c) => c.id === id)),
        ...cols.filter((c) => !SHOWCASE_COLUMNS.includes(c.id)).map((c) => ({ ...c, extra: true })),
      ]
    : cols

function DeviceList({
  type,
  onType,
  onProfile,
  onAudit,
  onLifecycle = () => {},
}: {
  type: DeviceType
  onType: (t: DeviceType) => void
  onProfile: (d: LiveDevice) => void
  onAudit: (d: LiveDevice, which: 'user' | 'agent') => void
  /** The authenticator tab's Suspend / Resume / Deactivate / Delete (rollout `authLifecycle`). */
  onLifecycle?: (d: LiveDevice, id: string) => void
}) {
  const store = useBrand()
  const all = liveDevices.use().filter((d) => inTab(d, type))
  const [state, setState] = useState<StateFilter>('all')
  const [uploading, setUploading] = useState(false)
  const [usersFor, setUsersOf] = useState<string | null>(null)
  const del = useDelete(liveDevices, (d) => d.name || 'Device', 'device')
  const download = (what: string) => store.showToast(`${what} downloaded.`)
  const enrolled = all.filter((d) => d.enrolled).length
  const [osF, setOsF] = useState('all')
  const [verF, setVerF] = useState<VersionFilter>('all')
  const [browserF, setBrowserF] = useState('all')
  const [statusF, setStatusF] = useState('all')
  const [usersF, setUsersF] = useState<UsersFilter>('all')
  const shown = all.filter(
    (d) =>
      (state === 'all' || (state === 'enrolled') === d.enrolled) &&
      (!FILTERS ||
        ((osF === 'all' || d.platform === osF) &&
          (verF === 'all' || versionState(d, type) === verF) &&
          (browserF === 'all' || browserOf(d) === browserF) &&
          (statusF === 'all' || statusOf(d, type) === statusF) &&
          (usersF === 'all' || (usersOf(d).length > 1) === (usersF === 'shared')))),
  )
  const anyFilter = FILTERS && (osF !== 'all' || verF !== 'all' || browserF !== 'all' || statusF !== 'all' || usersF !== 'all')
  const clearFilters = () => {
    setState('all')
    setOsF('all')
    setVerF('all')
    setBrowserF('all')
    setStatusF('all')
    setUsersF('all')
  }
  const filterPick = (label: string, value: string, options: { value: string; label: string }[], onChange: (v: string) => void) => (
    <span key={label} className={`btoolbar__filter bbar__filter ${value !== 'all' ? 'is-set' : ''}`}>
      <Picker label={`Filter by ${label.toLowerCase()}`} size="md" prefix={label} value={value} options={[{ value: 'all', label: 'All' }, ...options]} onChange={onChange} />
    </span>
  )
  const present = (vals: string[]) => [...new Set(vals.filter(Boolean))].sort()
  const filterControls = FILTERS ? (
    <>
      {filterPick('OS', osF, present(all.map((d) => d.platform)).map((p) => ({ value: p, label: OS_LABEL[p] ?? p })), setOsF)}
      {type === 'browser'
        ? filterPick('Browser', browserF, present(all.map(browserOf)).map((b) => ({ value: b, label: b })), setBrowserF)
        : !FILTERS_TRIM && filterPick(
            type === 'agent' ? 'Agent version' : 'App version',
            verF,
            [
              { value: 'latest', label: 'Latest' },
              { value: 'behind', label: 'Update available' },
              { value: 'none', label: 'Not installed' },
            ],
            (v) => setVerF(v as VersionFilter),
          )}
      {filterPick(
        'Status',
        statusF,
        type === 'mobile'
          ? [
              { value: 'active', label: 'Active' },
              { value: 'suspended', label: 'Suspended' },
              { value: 'deactivated', label: 'Deactivated' },
              { value: 'pending', label: 'Pending' },
            ]
          : [
              { value: 'enrolled', label: 'Enrolled' },
              { value: 'pending', label: 'Pending' },
            ],
        setStatusF,
      )}
      {!FILTERS_TRIM && filterPick(
        'Users',
        usersF,
        [
          { value: 'one', label: 'One user' },
          { value: 'shared', label: 'Shared' },
        ],
        (v) => setUsersF(v as UsersFilter),
      )}
    </>
  ) : null
  const agent = type === 'agent'
  const installer = useInstallerLook()
  const noun = METHODS || type === 'agent' ? 'devices' : type === 'browser' ? 'browsers' : 'mobile devices'

  const tiles = (
    <div className="badm-ops__tiles">
      <Tile icon={Users} label="No. of users" value={new Set(all.flatMap((d) => (METHODS ? usersOf(d) : [d.email]))).size} />
      {/* Read-only once the filters are here (owner, 17 Dec 2026: "no need to make this clickable, we have filters"). */}
      <Tile icon={MonitorSmartphone} label={type === 'browser' && !METHODS ? 'Total browsers' : 'Total devices'} value={all.length} on={!ROUND4 && state === 'all'} onPress={ROUND4 ? undefined : () => setState('all')} />
      <Tile icon={CircleCheck} label="Enrolled" value={enrolled} on={!ROUND4 && state === 'enrolled'} onPress={ROUND4 ? undefined : () => setState(state === 'enrolled' ? 'all' : 'enrolled')} />
      <Tile icon={Clock} label="Pending" value={all.length - enrolled} on={!ROUND4 && state === 'pending'} onPress={ROUND4 ? undefined : () => setState(state === 'pending' ? 'all' : 'pending')} />
    </div>
  )
  const installerHere = INSTALLER_MOVE && agent
  /* One button opens the device profile's agent pop-up (owner, 18 Dec 2026: "one button is enough; on click, the
     download agent pop-up we have in the device profile"). */
  const [agentOpen, setAgentOpen] = useState(false)
  const head = (
    <>
      <PageHead
        title={ALL_DEVICES}
        caption="Manage device registrations, monitor registration status and view device profiles"
        preview={
          installerHere ? (
            <span className="bagi-head">
              <InstallerLookPicker look={installer.look} onChange={installer.setLook} />
              {installer.look === 'button' && (
                <Button variant="secondary" icon={Download} onClick={() => setAgentOpen(true)}>
                  Download MFA agent
                </Button>
              )}
            </span>
          ) : undefined
        }
      />
      <Tabs className="bx-tabs--line badm__tabs" name={ALL_DEVICES} value={type} onChange={onType} options={TYPE_TABS} />
      {installerHere && installer.look === 'banner' && !installer.hidden && (
        <InstallerBanner onDownload={() => setAgentOpen(true)} onHide={installer.hide} />
      )}
      {installerHere && <AgentOsDialog open={agentOpen} onClose={() => setAgentOpen(false)} onPick={(os) => download(`MFA agent for ${os}`)} />}
      {all.length > 0 && tiles}
    </>
  )

  return (
    <AdminList<LiveDevice>
      head={head}
      table={METHODS ? `all-devices-v3-${type}` : `all-devices-v2-${type}`}
      title={ALL_DEVICES}
      rows={shown}
      noun={noun}
      name={(d) => d.name}
      search={{ placeholder: 'Search devices, users or IDs', text: (d) => (METHODS ? `${usersOf(d).join(' ')} ${d.deviceId} ${d.mac} ${d.name} ${d.agentless ?? ''}` : `${d.email} ${d.deviceId} ${d.mac} ${d.name}`) }}
      filters={{ set: state !== 'all' || anyFilter, clear: clearFilters, controls: filterControls }}
      columns={showcaseColumns(deviceColumns(type, onProfile, onType, (d) => setUsersOf(d.id)))}
      menu={(d) =>
        LIFECYCLE && type === 'mobile'
          ? stateOf(d) === 'deactivated'
            ? [{ id: 'delete', label: 'Delete device', icon: Trash2, danger: true }]
            : [
                stateOf(d) === 'suspended' ? { id: 'resume', label: 'Resume', icon: CirclePlay } : { id: 'suspend', label: 'Suspend', icon: CirclePause },
                { id: 'deactivate', label: 'Deactivate', icon: Ban, danger: true, divide: true },
              ]
          : [
              { id: 'user-audit', label: 'View user audit', icon: ROUND3 ? UserSearch : ScrollText },
              ...((METHODS ? methodsOf(d).includes('agent') : agent) ? [{ id: 'agent-audit', label: 'View agent audit', icon: ScrollText }] : []),
              { id: 'delete', label: 'Delete device', icon: Trash2, danger: true },
            ]
      }
      inlineMenu={ROUND3 && !ROW_MENU_BACK}
      onMenu={(d, id) =>
        id === 'suspend' || id === 'resume' || id === 'deactivate' || (LIFECYCLE && type === 'mobile' && id === 'delete')
          ? onLifecycle(d, id)
          : id === 'delete'
            ? del.ask(d)
            : onAudit(d, id === 'user-audit' ? 'user' : 'agent')
      }
      barRight={
        <>
          {DOWNLOAD_MENU ? (
            <DownloadMenu
              assets={[
                { id: 'pdf', label: `${noun[0].toUpperCase()}${noun.slice(1)} list as PDF`, hint: 'The rows on this tab, ready to print', kind: 'pdf' },
                { id: 'csv', label: `${noun[0].toUpperCase()}${noun.slice(1)} list as CSV`, hint: 'Every column, for a spreadsheet', kind: 'csv' },
                ...(agent && !INSTALLER_MOVE ? [{ id: 'agent', label: 'MFA agent installer', hint: 'For Windows and macOS', kind: 'file' as const }] : []),
              ]}
              onDownload={(id) => download(id === 'agent' ? 'MFA agent installer' : `${ALL_DEVICES} ${id.toUpperCase()}`)}
            />
          ) : (
            <>
              <IconButton icon={FileText} label="Download PDF" onClick={() => download(`${ALL_DEVICES} PDF`)} />
              <IconButton icon={FileSpreadsheet} label="Download CSV" onClick={() => download(`${ALL_DEVICES} CSV`)} />
            </>
          )}
          {agent && !DOWNLOAD_MENU && !INSTALLER_MOVE && (
            <Button variant="secondary" icon={Download} onClick={() => download('MFA agent installer')}>
              Download agent
            </Button>
          )}
        </>
      }
      add={agent ? { label: 'Upload CSV', icon: Upload, run: () => setUploading(true) } : undefined}
      empty={{ icon: MonitorSmartphone, title: `No ${noun} found` }}
    >
      {agent && (
        <UploadDevices
          open={uploading}
          onClose={() => setUploading(false)}
          add={(r) =>
            liveDevices.add({
              name: r.name,
              email: r.email,
              mac: r.mac.replace(/[:-]/g, ''),
              deviceId: '',
              os: '—',
              agent: '',
              reg: 'CSV upload',
              enrolled: false,
              updated: 'Dec 14, 2026, 10:00:00',
              age: 0,
              kind: 'laptop',
              type: 'agent',
              platform: 'windows',
            })
          }
          onDone={(added, skipped) => {
            setUploading(false)
            setState('all')
            store.showToast(`${added} ${added === 1 ? 'device' : 'devices'} added as pending.${skipped ? ` ${skipped} ${skipped === 1 ? 'row' : 'rows'} skipped.` : ''}`)
          }}
        />
      )}
      {MERGE && <DeviceUsers device={all.find((d) => d.id === usersFor) ?? null} onClose={() => setUsersOf(null)} />}
      {del.dialog}
    </AdminList>
  )
}

/* --- A device's users, in a slider (rollout `deviceColumnMerge`; owner, 17 Dec 2026: "on click open a slider with the
   list of users … the user can run action on those things"). Suspend and Resume a user's link to the device; Remove a
   user who shares it. Each with Undo. --- */

function DeviceUsers({ device, onClose }: { device: LiveDevice | null; onClose: () => void }) {
  const name = device ? device.name || 'This device' : ''
  return (
    <Drawer open={!!device} onClose={onClose} title={`Users of ${name}`} width={680}>
      {device && <DeviceUserList device={device} />}
    </Drawer>
  )
}

/* --- User audit -------------------------------------------------------------------------------------------------------- */

const DECISION_TONE: Record<Decision, 'positive' | 'notice' | 'negative'> = { Permit: 'positive', 'Challenge with register': 'notice', Deny: 'negative' }

function ScopeChips({ chips, clear }: { chips: string[]; clear: () => void }) {
  return (
    <div className="bdev__scope">
      {chips.map((c) => (
        <span key={c} className="bdev__chip">
          {c}
        </span>
      ))}
      <IconButton icon={X} label="Clear filter" onClick={clear} />
    </div>
  )
}

function UserAuditTab({ head, exports, scope, clear }: { head: ReactNode; exports: ReactNode; scope: { mac: string; email: string } | null; clear: () => void }) {
  const rows = liveUserAudits.use()
  const [open, setOpen] = useState<UserAuditRow | null>(null)
  /* A browser or a phone has no MAC address: its audit is its user's. */
  const shown = rows.filter((r) => !scope || ((!scope.mac || r.mac === scope.mac) && r.email === scope.email))
  return (
    <AdminList<UserAuditRow>
      key="user-audit"
      head={head}
      table="trusted-user-audit-live"
      title="Trusted devices"
      rows={shown}
      noun="audit logs"
      name={(r) => r.event}
      above={scope ? <ScopeChips chips={[...(scope.mac ? [`MAC address = ${scope.mac}`] : []), `User identifier = ${scope.email}`]} clear={clear} /> : undefined}
      search={{ placeholder: 'Filter user audits', text: (r) => `${r.email} ${r.app} ${r.event} ${r.mac} ${r.location}` }}
      columns={[
        { id: 'user', label: 'User identifier', sort: (a, b) => a.email.localeCompare(b.email), cell: (r) => r.email },
        { id: 'app', label: 'App name', muted: true, cell: (r) => r.app },
        { id: 'event', label: 'Event', cell: (r) => r.event },
        { id: 'mac', label: 'MAC address', muted: true, cell: (r) => <span className="badm__mono">{r.mac}</span> },
        { id: 'location', label: 'Location', muted: true, cell: (r) => <span className="bdev__loc">{r.location}</span> },
        {
          id: 'match',
          label: 'Profile match',
          cell: (r) => {
            const rate = matchRate(r)
            return rate === null ? (
              'N/A'
            ) : (
              <button type="button" className="bdev__link" onClick={() => setOpen(r)} aria-label={`${rate}%, view details`}>
                {rate}%
              </button>
            )
          },
        },
        { id: 'decision', label: 'Policy decision', cell: (r) => (r.decision ? <Badge tone={DECISION_TONE[r.decision]}>{r.decision}</Badge> : <Badge tone="neutral">N/A</Badge>) },
        { id: 'at', label: 'Timestamp', muted: true, sort: (a, b) => a.age - b.age, cell: (r) => <DateTime value={r.at} /> },
      ]}
      barRight={exports}
      empty={{ icon: ScrollText, title: 'No audit logs found' }}
    >
      <MismatchDetails row={open} onClose={() => setOpen(null)} />
    </AdminList>
  )
}

const PRIORITY_TONE: Record<Priority, 'negative' | 'notice' | 'positive'> = { High: 'negative', Medium: 'notice', Low: 'positive' }

function MismatchDetails({ row, onClose }: { row: UserAuditRow | null; onClose: () => void }) {
  const [q, setQ] = useState('')
  const rate = row ? (matchRate(row) ?? 0) : 0
  const list = row ? row.mismatches.filter((m) => m.attribute.toLowerCase().includes(q.trim().toLowerCase())) : []
  return (
    <Drawer open={!!row} onClose={onClose} title="Profile mismatch details" caption="Mismatched attributes between the current device profile and the trusted profile, with their priority" width={640}>
      {row && (
        <div className="bdev__mm">
          <div className="bdev__rate">
            <Ring value={rate} />
            <div>
              <small>Match rate</small>
              <strong>
                {row.compared - row.mismatches.length} of {row.compared} attributes match
              </strong>
            </div>
            <div>
              <small>Current profile</small>
              <strong>{row.email}</strong>
            </div>
          </div>
          {row.mismatches.length === 0 ? (
            <p className="badm-ops__none">Every attribute matches the trusted profile.</p>
          ) : (
            <>
              <label className="bdev__search">
                <Search size={16} strokeWidth={1.9} aria-hidden />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by attribute name" aria-label="Search by attribute name" />
              </label>
              <table className="bdev__table">
                <thead>
                  <tr>
                    <th>Attribute name</th>
                    <th>Priority</th>
                    <th>Trusted attribute values</th>
                    <th>Current attribute values</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((m) => (
                    <tr key={m.attribute}>
                      <td>{m.attribute}</td>
                      <td>
                        <Badge tone={PRIORITY_TONE[m.priority]}>{m.priority}</Badge>
                      </td>
                      <td className="bdev__val">{m.trusted}</td>
                      <td className="bdev__val bdev__val--off">{m.current || 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}
    </Drawer>
  )
}

/** The match rate as a ring: the share that matched, drawn in the status colour for how it reads. */
function Ring({ value }: { value: number }) {
  const r = 22
  const c = 2 * Math.PI * r
  const tone = value >= 90 ? 'positive' : value >= 70 ? 'notice' : 'negative'
  return (
    <svg className={`bdev__ring bdev__ring--${tone}`} width="56" height="56" viewBox="0 0 56 56" role="img" aria-label={`${value}% match`}>
      <circle cx="28" cy="28" r={r} className="bdev__ringbg" />
      <circle cx="28" cy="28" r={r} className="bdev__ringfg" strokeDasharray={`${(value / 100) * c} ${c}`} transform="rotate(-90 28 28)" />
      <text x="28" y="32" textAnchor="middle">
        {value}%
      </text>
    </svg>
  )
}

/* --- Agent audit ------------------------------------------------------------------------------------------------------- */

function AgentAuditTab({ head, exports, scope, clear }: { head: ReactNode; exports: ReactNode; scope: { deviceId: string; name: string } | null; clear: () => void }) {
  const rows = liveAgentEvents.use()
  const shown = rows.filter((r) => !scope || r.deviceId === scope.deviceId)
  return (
    <AdminList<AgentEvent>
      key="agent-audit"
      head={head}
      table="trusted-agent-audit-live"
      title="Trusted devices"
      rows={shown}
      noun="audit logs"
      name={(r) => r.event}
      above={scope ? <ScopeChips chips={[`Device ID = ${idShort(scope.deviceId)}`]} clear={clear} /> : undefined}
      search={{ placeholder: 'Filter agent audits', text: (r) => `${r.device} ${r.deviceId} ${r.os} ${r.event}` }}
      columns={[
        { id: 'device', label: 'Device name', sort: (a, b) => a.device.localeCompare(b.device), cell: (r) => r.device },
        { id: 'device-id', label: 'Device ID', muted: true, cell: (r) => <span className="badm__mono" title={r.deviceId}>{idShort(r.deviceId)}</span> },
        { id: 'os', label: 'OS type', muted: true, cell: (r) => `${r.os} ${r.osVersion}` },
        { id: 'event', label: 'Event', cell: (r) => r.event },
        { id: 'at', label: 'Timestamp', muted: true, sort: (a, b) => a.age - b.age, cell: (r) => <DateTime value={r.at} /> },
      ]}
      barRight={exports}
      empty={{ icon: ScrollText, title: 'No audit logs found' }}
    />
  )
}

/* --- The two audits, in Reports -------------------------------------------------------------------------------------- */


export function DeviceAuditReport({ id, onBack }: { id: DeviceReportId; onBack: () => void }) {
  const store = useBrand()
  const scope = auditScope.use()
  const card = DEVICE_REPORTS.find((r) => r.id === id)!
  const clear = () => auditScope.set(null)
  const head = (
    <PageHead
      title={card.title}
      caption={card.caption}
      crumb={{
        label: 'Reports',
        onClick: () => {
          clear()
          onBack()
        },
      }}
    />
  )
  const exports = DOWNLOAD_MENU ? (
    <DownloadMenu
      assets={[
        { id: 'PDF', label: 'Audit log as PDF', hint: 'The entries shown, ready to print', kind: 'pdf' },
        { id: 'CSV', label: 'Audit log as CSV', hint: 'Every column, for a spreadsheet', kind: 'csv' },
      ]}
      onDownload={(id) => store.showToast(`${card.title} ${id} downloaded.`)}
    />
  ) : (
    <>
      <IconButton icon={FileText} label="Download PDF" onClick={() => store.showToast(`${card.title} PDF downloaded.`)} />
      <IconButton icon={FileSpreadsheet} label="Download CSV" onClick={() => store.showToast(`${card.title} CSV downloaded.`)} />
    </>
  )
  return id === 'device-user-audit' ? (
    <UserAuditTab head={head} exports={exports} scope={scope?.kind === 'user' ? scope : null} clear={clear} />
  ) : (
    <AgentAuditTab head={head} exports={exports} scope={scope?.kind === 'agent' ? scope : null} clear={clear} />
  )
}

/* --- MFA agents -------------------------------------------------------------------------------------------------------- */

type AgentTab = 'devices' | 'audit'

export function MfaAgentsLive() {
  const store = useBrand()
  const [tab, setTab] = useState<AgentTab>('devices')
  const [details, setDetails] = useState<MfaAgent | null>(null)
  const [event, setEvent] = useState<AgentEvent | null>(null)
  const [scope, setScope] = useState<{ deviceId: string; name: string } | null>(null)
  const agents = mfaAgents.use()
  const events = liveAgentEvents.use()
  const download = (what: string) => store.showToast(`${what} downloaded as CSV.`)
  const installer = useInstallerLook()
  const [agentOpen, setAgentOpen] = useState(false)

  const head = (
    <>
      <PageHead
        title="MFA agents"
        caption="Monitor and manage your MFA agent deployments and audit logs"
        preview={
          INSTALLER_ON_AGENTS ? (
            <span className="bagi-head">
              <InstallerLookPicker look={installer.look} onChange={installer.setLook} />
              {installer.look === 'button' && (
                <Button variant="secondary" icon={Download} onClick={() => setAgentOpen(true)}>
                  Download MFA agent
                </Button>
              )}
            </span>
          ) : undefined
        }
      />
      <Tabs
        className="bx-tabs--line badm__tabs"
        name="MFA agents"
        value={tab}
        onChange={(t) => {
          setTab(t)
          setScope(null)
        }}
        options={[
          { value: 'devices', label: 'Devices' },
          { value: 'audit', label: 'Audit' },
        ]}
      />
      {INSTALLER_ON_AGENTS && installer.look === 'banner' && !installer.hidden && (
        <InstallerBanner onDownload={() => setAgentOpen(true)} onHide={installer.hide} />
      )}
      {INSTALLER_ON_AGENTS && (
        <AgentOsDialog open={agentOpen} onClose={() => setAgentOpen(false)} onPick={(os) => store.showToast(`MFA agent for ${os} downloaded.`)} />
      )}
    </>
  )
  const downloadButton = (what: string) => (
    <Button variant="secondary" icon={Download} onClick={() => download(what)}>
      Download
    </Button>
  )

  if (tab === 'audit') {
    const shown = events.filter((e) => !scope || e.deviceId === scope.deviceId)
    return (
      <AdminList<AgentEvent>
        key="audit"
        head={head}
        table="mfa-agent-audit-live"
        title="MFA agents"
        rows={shown}
        noun="events"
        name={(e) => e.event}
        above={scope ? <ScopeChips chips={[`Device name = ${scope.name}`]} clear={() => setScope(null)} /> : undefined}
        search={{ placeholder: 'Filter events', text: (e) => `${e.device} ${e.deviceId} ${e.os} ${e.event}` }}
        columns={[
          { id: 'device', label: 'Device name', sort: (a, b) => a.device.localeCompare(b.device), cell: (e) => e.device },
          { id: 'device-id', label: 'Device ID', muted: true, cell: (e) => <span className="badm__mono" title={e.deviceId}>{idShort(e.deviceId)}</span> },
          { id: 'os', label: 'OS type', muted: true, cell: (e) => `${e.os} ${e.osVersion}` },
          { id: 'event', label: 'Event', cell: (e) => e.event },
          { id: 'at', label: 'Timestamp', muted: true, sort: (a, b) => a.age - b.age, cell: (e) => <DateTime value={e.at} /> },
          { id: 'view', label: 'Action', cell: (e) => <IconButton icon={Eye} label={`View ${e.event} on ${e.device}`} onClick={() => setEvent(e)} /> },
        ]}
        barRight={downloadButton('Audit records')}
        empty={{ icon: ScrollText, title: 'No audit records found' }}
      >
        <EventDetails event={event} onClose={() => setEvent(null)} />
      </AdminList>
    )
  }

  return (
    <AdminList<MfaAgent>
      key="devices"
      head={head}
      table="mfa-agent-devices-live"
      title="MFA agents"
      rows={agents}
      noun="devices"
      name={(d) => d.name}
      search={{ placeholder: 'Filter devices', text: (d) => `${d.name} ${d.deviceId} ${d.os}` }}
      columns={[
        { id: 'name', label: 'Device name', sort: (a, b) => a.name.localeCompare(b.name), cell: (d) => d.name },
        { id: 'device-id', label: 'Device ID', muted: true, cell: (d) => <span className="badm__mono" title={d.deviceId}>{idShort(d.deviceId)}</span> },
        { id: 'os', label: 'OS type', muted: true, cell: (d) => `${d.os} ${d.osVersion}` },
        { id: 'agent', label: 'Agent version', muted: true, cell: (d) => d.agent },
        { id: 'mfa', label: 'MFA enforced', cell: (d) => <Badge tone={d.mfaEnforced ? 'positive' : 'neutral'}>{d.mfaEnforced ? 'Yes' : 'No'}</Badge> },
        { id: 'updated', label: 'Last updated', muted: true, cell: (d) => (d.updated ? <DateTime value={d.updated} /> : '—') },
      ]}
      menu={() => [
        { id: 'details', label: 'Device details', icon: Eye },
        { id: 'audit', label: 'Audit details', icon: ScrollText },
      ]}
      onMenu={(d, id) => {
        if (id === 'details') setDetails(d)
        else {
          setTab('audit')
          setScope({ deviceId: d.deviceId, name: d.name })
        }
      }}
      barRight={downloadButton('Devices')}
      empty={{ icon: MonitorSmartphone, title: 'No registered devices found' }}
    >
      <AgentDetails agent={details} onClose={() => setDetails(null)} />
    </AdminList>
  )
}

function Pairs({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="bdev__pairs">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function AgentDetails({ agent, onClose }: { agent: MfaAgent | null; onClose: () => void }) {
  const [tab, setTab] = useState<'device' | 'config'>('device')
  return (
    <Drawer open={!!agent} onClose={onClose} title={agent?.name ?? 'Device details'} width={560}>
      {agent && (
        <div className="bdev__mm">
          <Tabs
            className="bx-tabs--line"
            name="Device details"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'device', label: 'Device details' },
              { value: 'config', label: 'Agent config' },
            ]}
          />
          {tab === 'device' ? (
            <Pairs
              rows={[
                ['Device ID', agent.deviceId],
                ['Device name', agent.name],
                ['Domain', agent.domain],
                ['IP address', agent.ip],
                ['MAC address', agent.mac],
                ['Operating system', `${agent.os} ${agent.osVersion}`],
                ['Processor', agent.processor],
                ['RAM', agent.ram],
                ['Storage', agent.storage],
              ]}
            />
          ) : (
            <AgentConfig agent={agent} />
          )}
        </div>
      )}
    </Drawer>
  )
}

/** The agent's config, from its latest Config update; the console's empty words when it has sent none. */
function AgentConfig({ agent }: { agent: MfaAgent }) {
  const events = liveAgentEvents.use()
  const config = events.find((e) => e.deviceId === agent.deviceId && e.changes.some((c) => c.tab === 'config'))
  if (!config) return <p className="badm-ops__none">No configuration data available</p>
  return <Pairs rows={config.changes.filter((c) => c.tab === 'config').map((c) => [c.attribute, c.new])} />
}

function EventDetails({ event, onClose }: { event: AgentEvent | null; onClose: () => void }) {
  const [tab, setTab] = useState<'config' | 'device'>('config')
  const changes = event ? event.changes.filter((c) => c.tab === tab) : []
  return (
    <Drawer open={!!event} onClose={onClose} title="Event details" width={600}>
      {event && (
        <div className="bdev__mm">
          <Pairs
            rows={[
              ['Event', event.event],
              ['Device', event.device],
              ['Time', event.at],
              ['Operating system', event.os],
              ['OS version', event.osVersion],
              ['Agent version', event.agent],
            ]}
          />
          <div className="bdev__hist">
            <h3>Attribute change history</h3>
            <p>Attribute changes with old and new values</p>
          </div>
          <Tabs
            className="bx-tabs--line"
            name="Attribute change history"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'config', label: 'Config' },
              { value: 'device', label: 'Device' },
            ]}
          />
          {changes.length === 0 ? (
            <p className="badm-ops__none">No changes</p>
          ) : (
            <table className="bdev__table">
              <thead>
                <tr>
                  <th>Attribute</th>
                  <th>Old value</th>
                  <th>New value</th>
                </tr>
              </thead>
              <tbody>
                {changes.map((c) => (
                  <tr key={c.attribute}>
                    <td>{c.attribute}</td>
                    <td className="bdev__val">{c.old}</td>
                    <td className="bdev__val">{c.new}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Drawer>
  )
}
