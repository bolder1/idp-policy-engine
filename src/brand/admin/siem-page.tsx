import { useId, useState } from 'react'
import { Activity, Pencil, Trash2 } from 'lucide-react'

import { Drawer, Toggle } from '../kit'
import { Picker } from '../picker'
import { useBrand } from '../store'
import { Seg } from '../screens/board/Section'
import { SliderActions } from '../screens/select-rows'
import { AdminList } from './AdminList'
import { editDelete, useDelete } from './list-actions'
import { FormRow, TextRow } from './FormSlider'
import { SIEM_TOOLS, siemConfigs, type SiemAuth, type SiemConfig, type SiemTool } from './seed2'

/* -----------------------------------------------------------------------------
   Manage > SIEM management (read 26 Nov 2026). Configure is the live dialog's two steps in one slider: Select SIEM
   tool, then its configuration form. Only Splunk's form was read; Sumo Logic and Wazuh take the same fields here,
   and TCP asks for a host and a port in place of the API key and endpoint (inferred, not seen).
   -------------------------------------------------------------------------- */

const toolLabel = (t: SiemTool) => SIEM_TOOLS.find((x) => x.value === t)?.label ?? t
const AUTH: { value: SiemAuth; label: string }[] = [
  { value: 'none', label: 'No auth' },
  { value: 'basic', label: 'Basic' },
  { value: 'bearer', label: 'Bearer' },
  { value: 'custom', label: 'Custom' },
]

const blank = (tool: SiemTool): Omit<SiemConfig, 'id'> => ({
  name: '',
  tool,
  protocol: 'API',
  format: 'JSON',
  apiKey: '',
  endpoint: '',
  host: '',
  port: '',
  auth: 'none',
  active: false,
})

export function SiemPage() {
  const store = useBrand()
  const rows = siemConfigs.use()
  /** null: closed; 'new': choosing a tool; otherwise the configuration being edited. */
  const [open, setOpen] = useState<SiemConfig | 'new' | null>(null)
  const del = useDelete(siemConfigs, (s) => s.name, 'configuration')

  const flip = (s: SiemConfig, active: boolean) => {
    siemConfigs.update({ ...s, active })
    store.showToast(`${s.name} is ${active ? 'active' : 'inactive'}.`)
  }

  return (
    <AdminList
      table="siem"
      title="SIEM management"
      caption="Here's a quick look at your SIEM configurations"
      rows={rows}
      noun="SIEM configurations"
      name={(s) => s.name}
      search={{ placeholder: 'Search SIEM configurations', text: (s) => `${s.name} ${toolLabel(s.tool)}` }}
      columns={[
        {
          id: 'name',
          label: 'SIEM name',
          sort: (a, b) => a.name.localeCompare(b.name),
          cell: (s) => (
            <button type="button" className="btable__link" onClick={() => setOpen(s)}>
              {s.name}
            </button>
          ),
        },
        { id: 'tool', label: 'SIEM tool', muted: true, cell: (s) => toolLabel(s.tool) },
        { id: 'protocol', label: 'Protocol', muted: true, cell: (s) => s.protocol },
        { id: 'active', label: 'Activate', cell: (s) => <Toggle checked={s.active} onChange={(v) => flip(s, v)} label={`Activate ${s.name}`} size="sm" /> },
      ]}
      menu={() => editDelete(Pencil, Trash2)}
      onMenu={(s, id) => (id === 'edit' ? setOpen(s) : del.ask(s))}
      add={{ label: 'Configure', run: () => setOpen('new') }}
      empty={{ icon: Activity, title: 'No SIEM configurations yet' }}
    >
      <SiemSlider key={open === null ? 'closed' : open === 'new' ? 'new' : open.id} config={open} onClose={() => setOpen(null)} />
      {del.dialog}
    </AdminList>
  )
}

function SiemSlider({ config, onClose }: { config: SiemConfig | 'new' | null; onClose: () => void }) {
  const store = useBrand()
  const uid = useId()
  const editing = config && config !== 'new' ? config : null
  const [step, setStep] = useState<1 | 2>(editing ? 2 : 1)
  const [tool, setTool] = useState<SiemTool | null>(editing?.tool ?? null)
  const [draft, setDraft] = useState<Omit<SiemConfig, 'id'> & { id?: string }>(editing ?? blank('splunk'))
  const [tried, setTried] = useState(false)
  const set = (p: Partial<SiemConfig>) => setDraft((d) => ({ ...d, ...p }))
  const api = draft.protocol === 'API'
  const errors = {
    tool: !tool ? 'Choose a SIEM tool.' : null,
    name: !draft.name.trim() ? 'Enter a display name.' : null,
    apiKey: api && !draft.apiKey.trim() ? 'Enter the API key.' : null,
    endpoint: api && !/^https?:\/\/\S+$/.test(draft.endpoint.trim()) ? 'Enter a URL that starts with https://' : null,
    host: !api && !draft.host.trim() ? 'Enter the host.' : null,
    port: !api && !/^\d{1,5}$/.test(draft.port.trim()) ? 'Enter a port number.' : null,
  }
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null)

  const next = () => {
    if (!tool) {
      setTried(true)
      return
    }
    setDraft((d) => ({ ...d, tool }))
    setTried(false)
    setStep(2)
  }
  const save = () => {
    const { tool: _t, ...form } = errors
    if (Object.values(form).some(Boolean)) {
      setTried(true)
      return
    }
    const clean = { ...draft, name: draft.name.trim() }
    if (clean.id) siemConfigs.update(clean as SiemConfig)
    else siemConfigs.add(clean)
    store.showToast(`${clean.name} saved.`)
    onClose()
  }

  return (
    <Drawer
      open={config !== null}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : step === 1 ? 'Select SIEM tool' : 'Add SIEM configuration'}
      caption={step === 1 ? "Here's a quick look at your SIEM tools" : undefined}
      width={600}
      actions={
        step === 1 ? (
          <SliderActions onCancel={onClose} primary={{ label: 'Next', run: next }} another={null} />
        ) : (
          <SliderActions onCancel={onClose} primary={{ label: 'Save', run: save }} another={editing ? null : { label: 'Back', run: () => setStep(1) }} />
        )
      }
    >
      <div className="bmc__fields">
        {step === 1 ? (
          <FormRow label="SIEM tool" required error={show('tool')}>
            <div className="bmc__radios" role="radiogroup" aria-label="SIEM tool">
              {SIEM_TOOLS.map((t) => (
                <label key={t.value} className={tool === t.value ? 'is-on' : ''}>
                  <input type="radio" name={`${uid}-tool`} checked={tool === t.value} onChange={() => setTool(t.value)} />
                  <span>
                    <strong>{t.label}</strong>
                  </span>
                </label>
              ))}
            </div>
          </FormRow>
        ) : (
          <>
            <TextRow label="Display name" required value={draft.name} onChange={(name) => set({ name })} error={show('name')} />
            <TextRow label="Tool name" required readOnly value={toolLabel(draft.tool).toUpperCase()} onChange={() => {}} />
            <FormRow label="Protocol">
              <Seg label="Protocol" block value={draft.protocol} options={[{ value: 'API', label: 'API' }, { value: 'TCP', label: 'TCP' }]} onChange={(protocol) => set({ protocol })} />
            </FormRow>
            <FormRow label="Data format">
              <Seg label="Data format" block value={draft.format} options={[{ value: 'JSON', label: 'JSON' }, { value: 'SYSLOG', label: 'SYSLOG' }]} onChange={(format) => set({ format })} />
            </FormRow>
            {api ? (
              <>
                <TextRow label="API key" required type="password" value={draft.apiKey} onChange={(apiKey) => set({ apiKey })} error={show('apiKey')} />
                <TextRow label="Endpoint URL" required value={draft.endpoint} placeholder="https://" onChange={(endpoint) => set({ endpoint })} error={show('endpoint')} />
              </>
            ) : (
              <>
                <TextRow label="Host" required value={draft.host} onChange={(host) => set({ host })} error={show('host')} />
                <TextRow label="Port" required value={draft.port} placeholder="514" onChange={(port) => set({ port })} error={show('port')} />
              </>
            )}
            <FormRow label="Auth type" required>
              <Picker label="Auth type" width="fill" size="md" value={draft.auth} options={AUTH} onChange={(v) => set({ auth: v as SiemAuth })} />
            </FormRow>
          </>
        )}
      </div>
    </Drawer>
  )
}
