import { useState, type ReactNode } from 'react'
import { Download, Pencil, RefreshCw, Trash2 } from 'lucide-react'

import { Badge, Button, Drawer, Note, Tabs, Toggle } from '../kit'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { Seg } from '../screens/board/Section'
import { SliderActions } from '../screens/select-rows'
import { AdminList } from './AdminList'
import { editDelete, useDelete } from './list-actions'
import { FormRow, TextRow } from './FormSlider'
import { PairRows } from './idp-page'
import {
  MO_ATTRIBUTES,
  PROVISION_APPS,
  importRuns,
  provisionAppLabel,
  provisionConnections,
  type ProvisionConnection,
  type ProvisionDirection,
} from './seed3-idp'
import './admin-idp.css'

/* -----------------------------------------------------------------------------
   Configure > Provisioning (live "User & Group Provisioning", read 26 Nov 2026, A-setup-and-devices.md §3).

   Copied: the three tabs (Setup provisioning, Import users, Import groups), Step 1's name and note, and the three
   application lists in their order. The live Setup tab is one select on a page; here it is the list of applications
   set up, and its add opens the slider whose first step is the live Step 1.

   Inferred, not read live: everything after the application is picked. Step 1 asks for the admin credentials each
   application would need; step 2 is the provisioning settings (direction, the create / update / deactivate switches
   and the attribute mapping rows). What Import does, and the list of past imports under it, are inferred too.
   -------------------------------------------------------------------------- */

type ProvTab = 'setup' | 'users' | 'groups'

const DIRECTIONS: { value: ProvisionDirection; label: string }[] = [
  { value: 'push', label: 'miniOrange to app' },
  { value: 'pull', label: 'App to miniOrange' },
  { value: 'both', label: 'Both ways' },
]
const directionLabel = (d: ProvisionDirection) => DIRECTIONS.find((x) => x.value === d)?.label ?? d

export function ProvisioningPage() {
  const [tab, setTab] = useState<ProvTab>('setup')
  const head = (
    <>
      <PageHead title="User and group provisioning" />
      <Tabs
        className="bx-tabs--line badm__tabs"
        name="Provisioning"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'setup', label: 'Setup provisioning' },
          { value: 'users', label: 'Import users' },
          { value: 'groups', label: 'Import groups' },
        ]}
      />
    </>
  )
  if (tab === 'setup') return <SetupTab head={head} />
  return <ImportTab key={tab} head={head} what={tab} />
}

/* --- Setup provisioning ------------------------------------------------------------------------------------------- */

function SetupTab({ head }: { head: ReactNode }) {
  const store = useBrand()
  const rows = provisionConnections.use()
  const [open, setOpen] = useState<ProvisionConnection | 'new' | null>(null)
  const del = useDelete(provisionConnections, (c) => provisionAppLabel(c.app), 'provisioning')
  const flip = (c: ProvisionConnection, active: boolean) => {
    provisionConnections.update({ ...c, active })
    store.showToast(`Provisioning to ${provisionAppLabel(c.app)} is ${active ? 'active' : 'inactive'}.`)
  }
  const actions = (c: ProvisionConnection) =>
    [c.create && 'Create', c.update && 'Update', c.deactivate && 'Deactivate'].filter(Boolean).join(', ') || 'None'

  return (
    <AdminList
      head={head}
      table="provisioning"
      title="User and group provisioning"
      rows={rows}
      noun="applications"
      name={(c) => provisionAppLabel(c.app)}
      search={{ placeholder: 'Search applications', text: (c) => provisionAppLabel(c.app) }}
      columns={[
        {
          id: 'app',
          label: 'Application',
          sort: (a, b) => provisionAppLabel(a.app).localeCompare(provisionAppLabel(b.app)),
          cell: (c) => (
            <button type="button" className="btable__link" onClick={() => setOpen(c)}>
              {provisionAppLabel(c.app)}
            </button>
          ),
        },
        { id: 'direction', label: 'Direction', muted: true, cell: (c) => directionLabel(c.direction) },
        { id: 'actions', label: 'Provisioned actions', muted: true, cell: actions },
        { id: 'active', label: 'Active', cell: (c) => <Toggle size="sm" checked={c.active} onChange={(v) => flip(c, v)} label={`Provisioning to ${provisionAppLabel(c.app)} active`} /> },
      ]}
      menu={() => editDelete(Pencil, Trash2)}
      onMenu={(c, id) => (id === 'edit' ? setOpen(c) : del.ask(c))}
      add={{ label: 'Set up provisioning', run: () => setOpen('new') }}
      empty={{ icon: RefreshCw, title: 'No provisioning set up yet' }}
    >
      <ProvisionSlider key={open === null ? 'closed' : open === 'new' ? 'new' : open.id} target={open} onClose={() => setOpen(null)} />
      {del.dialog}
    </AdminList>
  )
}

type Draft = Omit<ProvisionConnection, 'id'> & { id?: string }

const blank = (): Draft => ({
  app: '',
  credentials: {},
  direction: 'push',
  create: true,
  update: true,
  deactivate: false,
  mappings: [
    { id: 'm1', from: 'Email', to: '' },
    { id: 'm2', from: 'First name', to: '' },
    { id: 'm3', from: 'Last name', to: '' },
  ],
  active: true,
})

/* Inferred, as the header says: step 1 is the live "Step 1: Verify admin credentials", step 2 the settings. */
function ProvisionSlider({ target, onClose }: { target: ProvisionConnection | 'new' | null; onClose: () => void }) {
  const store = useBrand()
  const editing = target && target !== 'new' ? target : null
  const [step, setStep] = useState<1 | 2>(editing ? 2 : 1)
  const [draft, setDraft] = useState<Draft>(editing ?? blank())
  const [tried, setTried] = useState(false)
  const set = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }))
  const app = PROVISION_APPS.find((a) => a.value === draft.app)
  const taken = provisionConnections.all().filter((c) => c.id !== editing?.id).map((c) => c.app)

  const credErrors = app ? app.credentials.filter((f) => !draft.credentials[f.key]?.trim()).map((f) => f.key) : []
  const appError = !app ? 'Choose an application.' : null
  const mapError = draft.mappings.some((m) => !m.from || !m.to.trim()) ? 'Fill in both attributes on every row.' : null

  const next = () => {
    if (appError || credErrors.length) return setTried(true)
    setTried(false)
    setStep(2)
    store.showToast(`Admin credentials for ${app!.label} verified.`)
  }
  const save = () => {
    if (mapError) return setTried(true)
    const clean = { ...draft, mappings: draft.mappings.map((m) => ({ ...m, to: m.to.trim() })) }
    if (clean.id) provisionConnections.update(clean as ProvisionConnection)
    else provisionConnections.add(clean)
    store.showToast(`Provisioning to ${app?.label ?? 'the application'} saved.`)
    onClose()
  }

  return (
    <Drawer
      open={target !== null}
      onClose={onClose}
      title={step === 1 ? 'Verify admin credentials' : 'Provisioning settings'}
      caption={app?.label}
      width={600}
      actions={
        step === 1 ? (
          <SliderActions onCancel={onClose} primary={{ label: 'Next', run: next }} another={null} />
        ) : (
          <SliderActions onCancel={onClose} primary={{ label: 'Save', run: save }} another={{ label: 'Back', run: () => setStep(1) }} />
        )
      }
    >
      <div className="bmc__fields">
        {step === 1 ? (
          <>
            <Note title="User provisioning">
              User provisioning is the creation, management and maintenance of an end user's objects and attributes for the resources they use in one or more
              systems.
            </Note>
            <FormRow label="Select application" required error={tried ? appError : null}>
              <Picker
                label="Select application"
                width="fill"
                size="md"
                placeholder="Select application"
                disabled={!!editing}
                invalid={tried && !!appError}
                value={draft.app || null}
                options={PROVISION_APPS.map((a) => ({ value: a.value, label: a.label, disabled: taken.includes(a.value), meta: taken.includes(a.value) ? 'Set up already' : undefined }))}
                onChange={(v) => set({ app: v, credentials: {} })}
              />
            </FormRow>
            {app?.credentials.map((f) => (
              <TextRow
                key={f.key}
                label={f.label}
                required
                type={f.type ?? 'text'}
                placeholder={f.placeholder}
                value={draft.credentials[f.key] ?? ''}
                error={tried && credErrors.includes(f.key) ? `Enter the ${f.label.toLowerCase()}.` : null}
                onChange={(v) => set({ credentials: { ...draft.credentials, [f.key]: v } })}
              />
            ))}
          </>
        ) : (
          <>
            <FormRow label="Direction">
              <Seg label="Direction" block value={draft.direction} options={DIRECTIONS} onChange={(direction) => set({ direction })} />
            </FormRow>
            <FormRow label="Create users" tip="Creates the user in the application when the user is created in miniOrange." toggle>
              <Toggle checked={draft.create} onChange={(create) => set({ create })} label="Create users" />
            </FormRow>
            <FormRow label="Update users" tip="Updates the user in the application when the user is updated in miniOrange." toggle>
              <Toggle checked={draft.update} onChange={(update) => set({ update })} label="Update users" />
            </FormRow>
            <FormRow label="Deactivate users" tip="Deactivates the user in the application when the user is disabled or deleted in miniOrange." toggle>
              <Toggle checked={draft.deactivate} onChange={(deactivate) => set({ deactivate })} label="Deactivate users" />
            </FormRow>
            <FormRow label="Attribute mapping">
              <PairRows
                rows={draft.mappings}
                onChange={(mappings) => set({ mappings })}
                fromLabel="miniOrange attribute"
                toLabel="Application attribute"
                fromOptions={MO_ATTRIBUTES}
                addLabel="Add attribute"
                error={tried ? mapError : null}
              />
            </FormRow>
          </>
        )}
      </div>
    </Drawer>
  )
}

/* --- Import users / Import groups ------------------------------------------------------------------------------------ */

const ADMIN = 'kavya.m@mo.com'
const stamp = () =>
  new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

function ImportTab({ head, what }: { head: ReactNode; what: 'users' | 'groups' }) {
  const store = useBrand()
  const runs = importRuns.use().filter((r) => r.what === what)
  const [app, setApp] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const apps = PROVISION_APPS.filter((a) => (what === 'users' ? a.importUsers : a.importGroups))
  const label = `Select app to import ${what} from`

  const run = () => {
    if (!app) return setTried(true)
    importRuns.add({ app, what, by: ADMIN, at: stamp(), status: 'Completed' })
    store.showToast(`${what === 'users' ? 'Users' : 'Groups'} imported from ${provisionAppLabel(app)}.`)
    setTried(false)
  }

  const form = (
    <section className="badm-idp__import" aria-label={`Import ${what}`}>
      <FormRow label={label} error={tried && !app ? 'Choose an application.' : null}>
        <Picker label={label} width="fill" size="md" placeholder="Select application" invalid={tried && !app} value={app} options={apps.map((a) => ({ value: a.value, label: a.label }))} onChange={setApp} />
      </FormRow>
      <Button variant="brand" icon={Download} onClick={run}>
        Import
      </Button>
    </section>
  )

  return (
    <AdminList
      head={
        <>
          {head}
          {form}
        </>
      }
      table={`import-${what}`}
      title="User and group provisioning"
      rows={runs}
      noun="imports"
      name={(r) => `${provisionAppLabel(r.app)} import`}
      search={{ placeholder: 'Search imports', text: (r) => `${provisionAppLabel(r.app)} ${r.by}` }}
      columns={[
        { id: 'app', label: 'Application', sort: (a, b) => provisionAppLabel(a.app).localeCompare(provisionAppLabel(b.app)), cell: (r) => provisionAppLabel(r.app) },
        { id: 'by', label: 'Imported by', muted: true, cell: (r) => r.by },
        { id: 'at', label: 'Started', muted: true, cell: (r) => r.at },
        { id: 'status', label: 'Status', cell: (r) => <Badge tone={r.status === 'Completed' ? 'positive' : 'info'}>{r.status}</Badge> },
      ]}
      empty={{ icon: Download, title: `No ${what} imported yet` }}
    />
  )
}
