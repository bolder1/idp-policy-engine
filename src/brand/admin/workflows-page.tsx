import { useId, useState } from 'react'
import { ArrowDown, ArrowUp, CirclePause, CirclePlay, ClipboardCheck, History, ListFilter, Pencil, Plus, Trash2, Workflow as WorkflowIcon } from 'lucide-react'

import { CharCount } from '../CharCount'
import { Badge, Button, IconButton, NumberStepper, SaveBar, Toggle } from '../kit'
import { useLeaveGuard } from '../leave-guard'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { AdminList } from './AdminList'
import { FormRow, FormSlider } from './FormSlider'
import { useDelete } from './list-actions'
import {
  EMAIL_TEMPLATES,
  EXEC_STATUS,
  STEP_KINDS,
  WORKFLOW_TRIGGERS,
  executions,
  workflows,
  type ExecStatus,
  type StepKind,
  type Workflow,
  type WorkflowStep,
  type WorkflowTrigger,
} from './seed3-ops'
import './admin-ops.css'

/* -----------------------------------------------------------------------------
   Automations > Workflows (the live `workflow` page, read 26 Nov 2026, B §6).

   Copied: the title and caption, Approvals and Execution history beside Create workflow, the create form (Workflow
   name with its 50 count, Description with its 250 count), and Execution history (back link, search by name, the
   status filter All | Success | In progress | Failed | Waiting for approval).
   INFERRED: the list's columns (the live tenant had no workflows) and the builder. The live builder is a canvas that
   opens only after a workflow is created, so it was not read; this is an honest step list instead: one trigger, then
   ordered steps (Send approval, Assign group, Send email, Wait), each with the one thing it needs.
   -------------------------------------------------------------------------- */

const NAME_MAX = 50
const DESCRIPTION_MAX = 250

const triggerLabel = (t: WorkflowTrigger) => WORKFLOW_TRIGGERS.find((o) => o.value === t)?.label ?? t
const stepLabel = (k: StepKind) => STEP_KINDS.find((o) => o.value === k)?.label ?? k
const statusLabel = (s: ExecStatus) => EXEC_STATUS.find((o) => o.value === s)?.label ?? s
const STATUS_TONE: Record<ExecStatus, 'positive' | 'info' | 'negative' | 'notice'> = { success: 'positive', running: 'info', failed: 'negative', waiting: 'notice' }

const stamp = () =>
  new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

type View = { kind: 'list' } | { kind: 'history' } | { kind: 'edit'; id: string }

export function WorkflowsPage() {
  const all = workflows.use()
  const [view, setView] = useState<View>({ kind: 'list' })
  const back = () => setView({ kind: 'list' })
  if (view.kind === 'history') return <ExecutionHistory onBack={back} />
  if (view.kind === 'edit') {
    const wf = all.find((w) => w.id === view.id)
    if (wf) return <WorkflowBuilder key={wf.id} workflow={wf} onBack={back} />
  }
  return <WorkflowList onOpen={(id) => setView({ kind: 'edit', id })} onHistory={() => setView({ kind: 'history' })} />
}

/* --- List --------------------------------------------------------------------------------------------------------- */

function WorkflowList({ onOpen, onHistory }: { onOpen: (id: string) => void; onHistory: () => void }) {
  const store = useBrand()
  const rows = workflows.use()
  const [creating, setCreating] = useState(false)
  const del = useDelete(workflows, (w) => w.name, 'workflow')

  const flip = (w: Workflow) => {
    if (!w.active && w.steps.length === 0) {
      store.showToast(`Add a step to ${w.name} before you activate it.`, undefined, { tone: 'warning' })
      return
    }
    workflows.update({ ...w, active: !w.active })
    store.showToast(`${w.name} is ${w.active ? 'inactive' : 'active'}.`)
  }

  return (
    <AdminList
      table="workflows"
      title="Workflows"
      caption="Create workflows to automate and streamline identity-related processes across the organization."
      rows={rows}
      noun="workflows"
      name={(w) => w.name}
      search={{ placeholder: 'Search workflows', text: (w) => `${w.name} ${w.description}` }}
      columns={[
        {
          id: 'name',
          label: 'Workflow name',
          sort: (a, b) => a.name.localeCompare(b.name),
          cell: (w) => (
            <button type="button" className="btable__link" onClick={() => onOpen(w.id)}>
              {w.name}
            </button>
          ),
        },
        { id: 'trigger', label: 'Trigger', muted: true, cell: (w) => triggerLabel(w.trigger) },
        { id: 'description', label: 'Description', muted: true, extra: true, cell: (w) => w.description || '—' },
        { id: 'status', label: 'Status', cell: (w) => <Badge tone={w.active ? 'positive' : 'neutral'}>{w.active ? 'Active' : 'Inactive'}</Badge> },
        { id: 'updated', label: 'Last updated', muted: true, cell: (w) => w.updated },
      ]}
      menu={(w) => [
        { id: 'edit', label: 'Edit', icon: Pencil },
        { id: 'flip', label: w.active ? 'Make inactive' : 'Activate', icon: w.active ? CirclePause : CirclePlay },
        { id: 'delete', label: 'Delete', icon: Trash2, danger: true, divide: true },
      ]}
      onMenu={(w, id) => (id === 'edit' ? onOpen(w.id) : id === 'flip' ? flip(w) : del.ask(w))}
      barRight={
        <>
          <Button variant="secondary" icon={ClipboardCheck} onClick={() => store.go({ name: 'admin', page: 'approvals' })}>
            Approvals
          </Button>
          <Button variant="secondary" icon={History} onClick={onHistory}>
            Execution history
          </Button>
        </>
      }
      add={{ label: 'Create workflow', run: () => setCreating(true) }}
      empty={{ icon: WorkflowIcon, title: 'No workflows found', blurb: 'Create your first workflow to automate your processes and save time.' }}
    >
      <CreateWorkflow
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(w) => {
          setCreating(false)
          store.showToast(`${w.name} created.`)
          onOpen(w.id)
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

/** Workflow name and Description with their counts: the create form's two fields, and the builder's. */
function NameFields({
  name,
  description,
  onName,
  onDescription,
  error,
}: {
  name: string
  description: string
  onName: (v: string) => void
  onDescription: (v: string) => void
  error: string | null
}) {
  const nameId = useId()
  const descId = useId()
  return (
    <>
      <FormRow label="Workflow name" htmlFor={nameId} required error={error}>
        <input
          id={nameId}
          value={name}
          maxLength={NAME_MAX}
          placeholder="e.g. User registration flow"
          aria-invalid={error ? true : undefined}
          aria-required
          onChange={(e) => onName(e.target.value)}
        />
        <CharCount value={name} max={NAME_MAX} />
      </FormRow>
      <FormRow label="Description" htmlFor={descId}>
        <textarea
          id={descId}
          rows={4}
          value={description}
          maxLength={DESCRIPTION_MAX}
          placeholder="Describe the purpose of this workflow..."
          onChange={(e) => onDescription(e.target.value)}
        />
        <CharCount value={description} max={DESCRIPTION_MAX} />
      </FormRow>
    </>
  )
}

function CreateWorkflow({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (w: Workflow) => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [tried, setTried] = useState(false)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) {
      setName('')
      setDescription('')
      setTried(false)
    }
  }
  const all = workflows.use()
  const n = name.trim()
  const error = !n ? 'Enter a workflow name.' : all.some((w) => w.name.toLowerCase() === n.toLowerCase()) ? 'A workflow with this name exists.' : null
  const save = () => {
    if (error) {
      setTried(true)
      return false
    }
    onCreated(workflows.add({ name: n, description: description.trim(), active: false, trigger: 'user-created', steps: [], updated: stamp() }))
    return true
  }
  return (
    <FormSlider open={open} title="Create workflow" dirty={name !== '' || description !== ''} onClose={onClose} onSave={save} saveLabel="Create workflow">
      <NameFields name={name} description={description} onName={setName} onDescription={setDescription} error={tried ? error : null} />
    </FormSlider>
  )
}

/* --- Builder (INFERRED: the live canvas was not read) ---------------------------------------------------------------- */

function WorkflowBuilder({ workflow, onBack }: { workflow: Workflow; onBack: () => void }) {
  const store = useBrand()
  const [draft, setDraft] = useState(workflow)
  const [tried, setTried] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(workflow)
  const set = (p: Partial<Workflow>) => setDraft((d) => ({ ...d, ...p }))
  const setStep = (id: string, p: Partial<WorkflowStep>) => set({ steps: draft.steps.map((s) => (s.id === id ? { ...s, ...p } : s)) })
  const move = (i: number, by: -1 | 1) => {
    const steps = [...draft.steps]
    const [s] = steps.splice(i, 1)
    if (s) steps.splice(i + by, 0, s)
    set({ steps })
  }

  const all = workflows.use()
  const n = draft.name.trim()
  const nameError = !n
    ? 'Enter a workflow name.'
    : all.some((w) => w.id !== draft.id && w.name.toLowerCase() === n.toLowerCase())
      ? 'A workflow with this name exists.'
      : null
  const activeError = draft.active && draft.steps.length === 0 ? 'Add a step before you activate the workflow.' : null
  const stepError = (s: WorkflowStep) =>
    s.kind === 'wait' ? null : s.target ? null : s.kind === 'approval' ? 'Choose an approver.' : s.kind === 'assign-group' ? 'Choose a group.' : 'Choose an email template.'

  const save = (): boolean => {
    if (nameError || activeError || draft.steps.some((s) => stepError(s))) {
      setTried(true)
      return false
    }
    const saved = { ...draft, name: n, description: draft.description.trim(), updated: stamp() }
    workflows.update(saved)
    setDraft(saved)
    setTried(false)
    store.showToast(`${n} saved.`)
    return true
  }
  const confirmLeave = useLeaveGuard({ dirty, save, saveLabel: 'Save' })

  const targets = (k: StepKind) =>
    k === 'approval'
      ? store.users.map((u) => ({ value: u.email, label: u.email, meta: u.name }))
      : k === 'assign-group'
        ? store.groups.map((g) => ({ value: g.name, label: g.name }))
        : EMAIL_TEMPLATES.map((t) => ({ value: t, label: t }))
  const targetLabel = (k: StepKind) => (k === 'approval' ? 'Approver' : k === 'assign-group' ? 'Group' : 'Email template')

  return (
    <div className="bpage badm">
      <PageHead title={workflow.name} crumb={{ label: 'Workflows', onClick: () => confirmLeave(onBack) }} />
      <div className="badm-ops__stack" data-footer-edge>
        <div className="badm-ops__cols">
          <section className="badm-ops__card" aria-labelledby="wf-details">
            <div className="badm-ops__cardhead">
              <div>
                <h2 id="wf-details">Details</h2>
              </div>
            </div>
            <div className="bmc__fields">
              <NameFields
                name={draft.name}
                description={draft.description}
                onName={(name) => set({ name })}
                onDescription={(description) => set({ description })}
                error={tried ? nameError : null}
              />
              <FormRow label="Activate workflow" toggle error={tried ? activeError : null}>
                <Toggle checked={draft.active} onChange={(active) => set({ active })} label="Activate workflow" />
              </FormRow>
            </div>
          </section>

          <section className="badm-ops__card" aria-labelledby="wf-trigger">
            <div className="badm-ops__cardhead">
              <div>
                <h2 id="wf-trigger">Trigger</h2>
              </div>
            </div>
            <div className="bmc__fields">
              <FormRow label="Starts when" required>
                <Picker
                  label="Starts when"
                  width="fill"
                  size="md"
                  value={draft.trigger}
                  options={WORKFLOW_TRIGGERS}
                  onChange={(v) => set({ trigger: v as WorkflowTrigger })}
                />
              </FormRow>
            </div>
          </section>
        </div>

        <section className="badm-ops__card" aria-labelledby="wf-steps">
          <div className="badm-ops__cardhead">
            <div>
              <h2 id="wf-steps">Steps</h2>
            </div>
            <Picker
              label="Add step"
              size="md"
              icon={Plus}
              placeholder="Add step"
              value={null}
              options={STEP_KINDS}
              onChange={(v) =>
                set({ steps: [...draft.steps, { id: `s${Date.now().toString(36)}`, kind: v as StepKind, target: '', days: 1 }] })
              }
            />
          </div>
          {draft.steps.length === 0 ? (
            <p className="badm-ops__none">No steps yet</p>
          ) : (
            <ol className="badm-ops__steps">
              {draft.steps.map((s, i) => {
                const err = tried ? stepError(s) : null
                return (
                  <li key={s.id} className="badm-ops__step">
                    <span className="badm-ops__stepno" aria-hidden>
                      {i + 1}
                    </span>
                    <span className="badm-ops__stepname">{stepLabel(s.kind)}</span>
                    {s.kind === 'wait' ? (
                      <NumberStepper label={`Wait, step ${i + 1}`} value={s.days} min={1} max={90} unit="days" onChange={(days) => setStep(s.id, { days })} />
                    ) : (
                      <Picker
                        label={`${targetLabel(s.kind)}, step ${i + 1}`}
                        width="fill"
                        size="md"
                        searchable
                        placeholder={`Choose ${targetLabel(s.kind).toLowerCase()}`}
                        value={s.target || null}
                        options={targets(s.kind)}
                        invalid={!!err}
                        onChange={(target) => setStep(s.id, { target })}
                      />
                    )}
                    <span className="badm-ops__rowend">
                      <IconButton icon={ArrowUp} label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)} />
                      <IconButton icon={ArrowDown} label={`Move step ${i + 1} down`} disabled={i === draft.steps.length - 1} onClick={() => move(i, 1)} />
                      <IconButton icon={Trash2} label={`Remove step ${i + 1}`} onClick={() => set({ steps: draft.steps.filter((x) => x.id !== s.id) })} />
                    </span>
                    {err && (
                      <p className="bmc__error badm-ops__steperr" role="alert">
                        {err}
                      </p>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      </div>

      <SaveBar
        open={dirty}
        onSave={() => void save()}
        saveLabel="Save"
        onDiscard={() => {
          setDraft(workflow)
          setTried(false)
        }}
        discardLabel="Cancel"
      />
    </div>
  )
}

/* --- Execution history ---------------------------------------------------------------------------------------------- */

function ExecutionHistory({ onBack }: { onBack: () => void }) {
  const rows = executions.use()
  const [status, setStatus] = useState<'all' | ExecStatus>('all')
  const shown = rows.filter((r) => status === 'all' || r.status === status)
  return (
    <AdminList
      head={
        <PageHead
          title="Execution history"
          caption="View the history of workflow executions, including their status and start times."
          crumb={{ label: 'Workflows', onClick: onBack }}
        />
      }
      table="workflow-executions"
      title="Execution history"
      rows={shown}
      noun="executions"
      name={(r) => r.workflow}
      search={{ placeholder: 'Search by name', text: (r) => `${r.workflow} ${r.user}` }}
      filters={{
        set: status !== 'all',
        clear: () => setStatus('all'),
        controls: (
          <span className={`btoolbar__filter bbar__filter ${status !== 'all' ? 'is-set' : ''}`}>
            <Picker
              label="Filter by status"
              size="md"
              icon={ListFilter}
              prefix="Status"
              value={status}
              options={[{ value: 'all', label: 'All' }, ...EXEC_STATUS]}
              onChange={(v) => setStatus(v as 'all' | ExecStatus)}
            />
          </span>
        ),
      }}
      columns={[
        { id: 'workflow', label: 'Workflow name', sort: (a, b) => a.workflow.localeCompare(b.workflow), cell: (r) => r.workflow },
        { id: 'user', label: 'User', muted: true, cell: (r) => r.user },
        { id: 'status', label: 'Status', cell: (r) => <Badge tone={STATUS_TONE[r.status]}>{statusLabel(r.status)}</Badge> },
        { id: 'started', label: 'Started at', muted: true, cell: (r) => r.started },
      ]}
      empty={{ icon: History, title: 'No execution history found', blurb: 'Run a workflow to see its execution history here.' }}
    />
  )
}
