import { useState, type ReactNode } from 'react'
import { DownloadMenu } from './download-menu'
import { shows } from '../rollout'
import {
  CircleCheck,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  ListFilter,
  MonitorSmartphone,
  ScrollText,
  Trash2,
  Upload,
  Users,
  type LucideIcon,
} from 'lucide-react'

import { Badge, Button, IconButton, Tabs } from '../kit'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { AdminList } from './AdminList'
import { FormRow, FormSlider } from './FormSlider'
import { useDelete } from './list-actions'
import { agentAudits, trustedDevices, userAudits, type DeviceAudit, type TrustedDevice } from './seed3-ops'
import './admin-ops.css'

/** One Download menu in place of the bare PDF and CSV icons (rollout `downloadMenu`, Design only). */
const DOWNLOAD_MENU: boolean = shows('downloadMenu')

/* -----------------------------------------------------------------------------
   Devices > Trusted devices (the live "Device Management", read 26 Nov 2026, A §4).

   Copied: the caption, the tabs (Devices, User audit, Agent audit), the four stat tiles (here they also filter the
   list), the search's words, Download agent and Upload CSV, the export pair (PDF, CSV), the audit tabs' filter and
   Created at chip, and the upload dialog's words (as a slider): drop zone, Browse files, CSV only, Download sample CSV.
   INFERRED: the table's columns, from the upload's fields (device name, user email, MAC address) plus status and the
   enrolment date, as the live tenant had no devices; and the audit columns.
   -------------------------------------------------------------------------- */

type DeviceTab = 'devices' | 'user-audit' | 'agent-audit'
type StateFilter = 'all' | 'enrolled' | 'pending'
type AgeFilter = 'any' | '1' | '7' | '30'

const AGE_OPTIONS: { value: AgeFilter; label: string }[] = [
  { value: 'any', label: 'Any time' },
  { value: '1', label: 'Last 24 hours' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
]

const MAC = /^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SAMPLE_CSV = 'device name,user email,mac address\nKAVYA-LT-0412,kavya.m@mo.com,3C:22:FB:41:9A:07\n'

export function TrustedDevicesPage() {
  const store = useBrand()
  const [tab, setTab] = useState<DeviceTab>('devices')
  const download = (what: string) => store.showToast(`${what} downloaded.`)

  const tabs = (
    <Tabs
      className="bx-tabs--line badm__tabs"
      name="Trusted devices"
      value={tab}
      onChange={setTab}
      options={[
        { value: 'devices', label: 'Devices' },
        { value: 'user-audit', label: 'User audit' },
        { value: 'agent-audit', label: 'Agent audit' },
      ]}
    />
  )
  const pageHead = (extra?: ReactNode) => (
    <>
      <PageHead title="Trusted devices" caption="Manage device registrations, monitor registration status, view device profiles, and review audit logs" />
      {tabs}
      {extra}
    </>
  )
  const exports = (what: string) =>
    DOWNLOAD_MENU ? (
      <DownloadMenu
        assets={[
          { id: 'PDF', label: `${what} as PDF`, hint: 'The rows shown, ready to print', kind: 'pdf' },
          { id: 'CSV', label: `${what} as CSV`, hint: 'Every column, for a spreadsheet', kind: 'csv' },
        ]}
        onDownload={(id) => download(`${what} ${id}`)}
      />
    ) : (
      <>
        <IconButton icon={FileText} label="Download PDF" onClick={() => download(`${what} PDF`)} />
        <IconButton icon={FileSpreadsheet} label="Download CSV" onClick={() => download(`${what} CSV`)} />
      </>
    )

  if (tab === 'devices') return <DevicesTab head={pageHead} exports={exports('Devices')} onAgent={() => download('MFA agent installer')} />
  return (
    <AuditTab
      key={tab}
      head={pageHead()}
      which={tab === 'user-audit' ? 'user' : 'agent'}
      exports={exports(tab === 'user-audit' ? 'User audits' : 'Agent audits')}
    />
  )
}

/* --- Devices ------------------------------------------------------------------------------------------------------- */

function DevicesTab({ head, exports, onAgent }: { head: (extra?: ReactNode) => ReactNode; exports: ReactNode; onAgent: () => void }) {
  const store = useBrand()
  const all = trustedDevices.use()
  const [state, setState] = useState<StateFilter>('all')
  const [uploading, setUploading] = useState(false)
  const del = useDelete(trustedDevices, (d) => d.name, 'device')
  const enrolled = all.filter((d) => d.enrolled).length
  const shown = all.filter((d) => state === 'all' || (state === 'enrolled') === d.enrolled)

  const tiles = (
    <div className="badm-ops__tiles">
      <Tile icon={Users} label="No. of users" value={new Set(all.map((d) => d.email)).size} />
      <Tile icon={MonitorSmartphone} label="Total devices" value={all.length} on={state === 'all'} onPress={() => setState('all')} />
      <Tile icon={CircleCheck} label="Enrolled" value={enrolled} on={state === 'enrolled'} onPress={() => setState(state === 'enrolled' ? 'all' : 'enrolled')} />
      <Tile icon={Clock} label="Pending" value={all.length - enrolled} on={state === 'pending'} onPress={() => setState(state === 'pending' ? 'all' : 'pending')} />
    </div>
  )

  return (
    <AdminList<TrustedDevice>
      key="devices"
      head={head(all.length > 0 ? tiles : undefined)}
      table="trusted-devices"
      title="Trusted devices"
      rows={shown}
      noun="devices"
      name={(d) => d.name}
      search={{ placeholder: 'Search devices by user email, device name, or MAC address', text: (d) => `${d.email} ${d.name} ${d.mac}` }}
      filters={{ set: state !== 'all', clear: () => setState('all'), controls: null }}
      columns={[
        { id: 'name', label: 'Device name', sort: (a, b) => a.name.localeCompare(b.name), cell: (d) => d.name },
        { id: 'email', label: 'User email', muted: true, sort: (a, b) => a.email.localeCompare(b.email), cell: (d) => d.email },
        { id: 'mac', label: 'MAC address', cell: (d) => <span className="badm__mono">{d.mac}</span> },
        { id: 'status', label: 'Status', cell: (d) => <Badge tone={d.enrolled ? 'positive' : 'notice'}>{d.enrolled ? 'Enrolled' : 'Pending'}</Badge> },
        { id: 'enrolled', label: 'Enrolled on', muted: true, cell: (d) => d.enrolledOn || '—' },
      ]}
      menu={() => [{ id: 'delete', label: 'Remove device', icon: Trash2, danger: true }]}
      onMenu={(d) => del.ask(d)}
      barRight={
        <>
          {exports}
          <Button variant="secondary" icon={Download} onClick={onAgent}>
            Download agent
          </Button>
        </>
      }
      add={{ label: 'Upload CSV', icon: Upload, run: () => setUploading(true) }}
      empty={{ icon: MonitorSmartphone, title: 'No devices found' }}
    >
      <UploadDevices
        open={uploading}
        onClose={() => setUploading(false)}
        onDone={(added, skipped) => {
          setUploading(false)
          setState('all')
          store.showToast(
            `${added} ${added === 1 ? 'device' : 'devices'} added as pending.${skipped ? ` ${skipped} ${skipped === 1 ? 'row' : 'rows'} skipped.` : ''}`,
          )
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

/** A stat tile. With `onPress` it filters the list, and its selection is the blue one, never orange. */
export function Tile({ icon: Icon, label, value, on, onPress }: { icon: LucideIcon; label: string; value: number; on?: boolean; onPress?: () => void }) {
  const body = (
    <>
      <span className="badm-ops__tileicon" aria-hidden>
        <Icon size={18} strokeWidth={1.9} />
      </span>
      <span>
        <strong>{value}</strong>
        <small>{label}</small>
      </span>
    </>
  )
  return onPress ? (
    <button type="button" className={`badm-ops__tile ${on ? 'is-on' : ''}`} aria-pressed={!!on} onClick={onPress}>
      {body}
    </button>
  ) : (
    <div className="badm-ops__tile">{body}</div>
  )
}

/* --- Upload CSV ------------------------------------------------------------------------------------------------------ */

interface Parsed {
  rows: Omit<TrustedDevice, 'id'>[]
  skipped: number
}

function parseDevices(text: string): Parsed {
  const known = new Set(trustedDevices.all().map((d) => d.mac.toUpperCase()))
  const rows: Omit<TrustedDevice, 'id'>[] = []
  let skipped = 0
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    const [name = '', email = '', mac = ''] = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
    if (/email/i.test(email) && /mac/i.test(mac)) continue // the header row
    const m = mac.toUpperCase().replace(/-/g, ':')
    if (!name || !EMAIL.test(email) || !MAC.test(m) || known.has(m)) {
      skipped++
      continue
    }
    known.add(m)
    rows.push({ name, email: email.toLowerCase(), mac: m, enrolled: false, enrolledOn: '' })
  }
  return { rows, skipped }
}

export function UploadDevices({
  open,
  onClose,
  onDone,
  add = (r) => trustedDevices.add(r),
}: {
  open: boolean
  onClose: () => void
  onDone: (added: number, skipped: number) => void
  /** Where an uploaded row goes: the 26 Nov list, or Devices as the live console reads (devices-live.tsx). */
  add?: (row: Omit<TrustedDevice, 'id'>) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [parsed, setParsed] = useState<Parsed | null>(null)
  const [tried, setTried] = useState(false)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) {
      setFile(null)
      setParsed(null)
      setTried(false)
    }
  }
  const pick = (f: File) => {
    setFile(f)
    setParsed(null)
    setTried(false)
    f.text().then(
      (t) => setParsed(parseDevices(t)),
      () => setParsed({ rows: [], skipped: 0 }),
    )
  }
  const error = !file
    ? 'Choose a CSV file.'
    : !/\.csv$/i.test(file.name)
      ? 'Choose a file that ends in .csv.'
      : parsed && parsed.rows.length === 0
        ? 'No device rows found. Each row needs a device name, user email and MAC address.'
        : null

  const save = () => {
    if (error || !parsed) {
      setTried(true)
      return false
    }
    parsed.rows.forEach(add)
    onDone(parsed.rows.length, parsed.skipped)
    return true
  }

  const sample = () => {
    const url = URL.createObjectURL(new Blob([SAMPLE_CSV], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'trusted-devices-sample.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <FormSlider
      open={open}
      title="Upload pre-approved device data"
      caption="Upload a CSV file containing device name, user email, and MAC address"
      dirty={!!file}
      onClose={onClose}
      onSave={save}
      saveLabel="Upload file"
    >
      <FormRow label="CSV file" required error={tried ? error : null}>
        <FileDrop accept=".csv,text/csv" file={file} onFile={pick} prompt="Drag and drop your CSV file here" hint="Supported format: CSV files only" invalid={tried && !!error} />
      </FormRow>
      <span>
        <Button variant="link" icon={Download} onClick={sample}>
          Download sample CSV
        </Button>
      </span>
    </FormSlider>
  )
}

/** A file drop zone: drag a file on, or browse. Shared with MDM configuration's Upload CA chain. */
export function FileDrop({
  accept,
  file,
  onFile,
  prompt,
  hint,
  invalid,
}: {
  accept: string
  file: File | null
  onFile: (f: File) => void
  prompt: string
  hint: string
  invalid?: boolean
}) {
  const [over, setOver] = useState(false)
  return (
    <div
      className={`badm-ops__drop ${over ? 'is-over' : ''} ${invalid ? 'is-invalid' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const f = e.dataTransfer.files[0]
        if (f) onFile(f)
      }}
    >
      <Upload className="badm-ops__dropicon" size={24} strokeWidth={1.8} aria-hidden />
      {file ? (
        <span className="badm-ops__file">
          <FileText size={16} strokeWidth={1.9} aria-hidden />
          {file.name}
        </span>
      ) : (
        <strong>{prompt}</strong>
      )}
      <small>or</small>
      <label className="badm-ops__browse">
        <input
          type="file"
          accept={accept}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onFile(f)
            e.target.value = ''
          }}
        />
        {file ? 'Choose another file' : 'Browse files'}
      </label>
      <small>{hint}</small>
    </div>
  )
}

/* --- User audit, Agent audit ------------------------------------------------------------------------------------------ */

function AuditTab({ head, which, exports }: { head: ReactNode; which: 'user' | 'agent'; exports: ReactNode }) {
  const rows = (which === 'user' ? userAudits : agentAudits).use()
  const [age, setAge] = useState<AgeFilter>('any')
  const shown = rows.filter((r) => age === 'any' || r.age <= Number(age))
  const user = which === 'user'
  return (
    <AdminList<DeviceAudit>
      head={head}
      table={user ? 'trusted-user-audit' : 'trusted-agent-audit'}
      title="Trusted devices"
      rows={shown}
      noun="audit logs"
      name={(r) => r.event}
      search={{ placeholder: user ? 'Filter user audits' : 'Filter agent audits', text: (r) => `${r.subject} ${r.event} ${r.detail}` }}
      filters={{
        set: age !== 'any',
        clear: () => setAge('any'),
        controls: (
          <span className={`btoolbar__filter bbar__filter ${age !== 'any' ? 'is-set' : ''}`}>
            <Picker label="Filter by created at" size="md" icon={ListFilter} prefix="Created at" value={age} options={AGE_OPTIONS} onChange={(v) => setAge(v as AgeFilter)} />
          </span>
        ),
      }}
      columns={[
        { id: 'subject', label: user ? 'User' : 'Device', sort: (a, b) => a.subject.localeCompare(b.subject), cell: (r) => r.subject },
        { id: 'event', label: 'Event', cell: (r) => r.event },
        { id: 'detail', label: user ? 'Device' : 'Detail', muted: true, cell: (r) => r.detail },
        { id: 'created', label: 'Created at', muted: true, sort: (a, b) => a.age - b.age, cell: (r) => r.created },
      ]}
      barRight={exports}
      empty={{ icon: ScrollText, title: 'No audit logs found' }}
    />
  )
}
