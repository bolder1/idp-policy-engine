import { useId, useState } from 'react'
import { CirclePause, CirclePlay, Pencil, Plus, Trash2, Zap } from 'lucide-react'

import { Badge, Button, Chip, IconButton, Note, SaveBar, Toggle } from '../kit'
import { useLeaveGuard } from '../leave-guard'
import { Picker } from '../picker'
import { Seg } from '../screens/board/Section'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { AdminList } from './AdminList'
import { FormRow, FormSlider, TextRow } from './FormSlider'
import { useDelete } from './list-actions'
import {
  QUERY_OPS,
  ROLES,
  RULE_ACTIONS,
  RULE_ATTRIBUTES,
  RULE_TRIGGERS,
  TRANSFORMS,
  autoRules,
  type AutoRule,
  type QueryOp,
  type QueryTerm,
  type RuleAction,
  type RuleActionKind,
  type RuleTrigger,
  type TransformOp,
} from './seed3-ops'
import './admin-ops.css'

/* -----------------------------------------------------------------------------
   Automations > Rules (the live "Automation Rules", read 26 Nov 2026, B §7): the list, Add rule, and the rule editor
   as an in-page view with a back crumb (the live `automations/<id>` page, "Rules / Edit Rule").

   Copied: the list's name, status and ⋯ (Activate, Edit, Delete, in that order), Add rule's one field, the editor's
   Rule name and Activate rule, Triggers (Create user | Update user and a trigger query that makes chips) and Actions
   (the five kinds, their items, the attribute list, the one-role note). The live dialogs are sliders here.
   INFERRED: the query's operators (seed3-ops.ts QUERY_OPS) and the transformation's fields (TRANSFORMS).
   -------------------------------------------------------------------------- */

const triggerLabel = (t: RuleTrigger) => RULE_TRIGGERS.find((o) => o.value === t)?.label ?? t
const actionLabel = (k: RuleActionKind) => RULE_ACTIONS.find((o) => o.value === k)?.label ?? k
const opMark = (op: QueryOp) => QUERY_OPS.find((o) => o.value === op)?.mark ?? op
const isRole = (k: RuleActionKind) => k === 'role-assign' || k === 'role-deassign'

/** The live editor's summary: `Username ne "value"`, joined with and. */
const querySummary = (q: QueryTerm[]) => (q.length === 0 ? 'Every user' : q.map((t) => `${t.attr} ${t.op} "${t.value}"`).join(' and '))

function actionSummary(a: RuleAction): string {
  if (a.kind !== 'transform') return a.items.join(', ')
  const how = TRANSFORMS.find((t) => t.value === a.transform)?.label ?? ''
  return `${a.attr}: ${how}${a.transform === 'set' && a.value ? ` "${a.value}"` : ''}`
}

export function RulesPage() {
  const rules = autoRules.use()
  const [open, setOpen] = useState<string | null>(null)
  const rule = open ? rules.find((r) => r.id === open) : undefined
  if (rule) return <RuleEditor key={rule.id} rule={rule} onBack={() => setOpen(null)} />
  return <RulesList onOpen={setOpen} />
}

/* --- List --------------------------------------------------------------------------------------------------------- */

function RulesList({ onOpen }: { onOpen: (id: string) => void }) {
  const store = useBrand()
  const rows = autoRules.use()
  const [adding, setAdding] = useState(false)
  const del = useDelete(autoRules, (r) => r.name, 'rule')

  const flip = (r: AutoRule) => {
    if (!r.active && r.actions.length === 0) {
      store.showToast(`Add an action to ${r.name} before you activate it.`, undefined, { tone: 'warning' })
      return
    }
    autoRules.update({ ...r, active: !r.active })
    store.showToast(`${r.name} is ${r.active ? 'inactive' : 'active'}.`)
  }

  return (
    <AdminList
      table="automation-rules"
      title="Rules"
      rows={rows}
      noun="rules"
      name={(r) => r.name}
      search={{ placeholder: 'Search rules', text: (r) => r.name }}
      columns={[
        {
          id: 'name',
          label: 'Rule name',
          sort: (a, b) => a.name.localeCompare(b.name),
          cell: (r) => (
            <button type="button" className="btable__link" onClick={() => onOpen(r.id)}>
              {r.name}
            </button>
          ),
        },
        { id: 'trigger', label: 'Trigger', muted: true, cell: (r) => triggerLabel(r.trigger) },
        { id: 'actions', label: 'Actions', muted: true, cell: (r) => r.actions.map((a) => actionLabel(a.kind)).join(', ') || '—' },
        { id: 'status', label: 'Status', cell: (r) => <Badge tone={r.active ? 'positive' : 'neutral'}>{r.active ? 'Active' : 'Inactive'}</Badge> },
      ]}
      menu={(r) => [
        { id: 'flip', label: r.active ? 'Make inactive' : 'Activate', icon: r.active ? CirclePause : CirclePlay },
        { id: 'edit', label: 'Edit', icon: Pencil },
        { id: 'delete', label: 'Delete', icon: Trash2, danger: true, divide: true },
      ]}
      onMenu={(r, id) => (id === 'flip' ? flip(r) : id === 'edit' ? onOpen(r.id) : del.ask(r))}
      add={{ label: 'Add rule', run: () => setAdding(true) }}
      above={
        <Note title="Automation rules" more={RULES_MORE}>
          Rules simplify group and role-based administration, and help you manage application access, application roles and security
          policies.
        </Note>
      }
      empty={{ icon: Zap, title: 'No rules yet' }}
    >
      <AddRule
        open={adding}
        onClose={() => setAdding(false)}
        onAdded={(r) => {
          setAdding(false)
          store.showToast(`${r.name} added.`)
          onOpen(r.id)
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

/* The live info card's other three lines, behind Read more. */
const RULES_MORE = (
  <>
    <p>Groups are commonly used for single sign-on access and to provision users to apps with specific entitlements.</p>
    <p>When you use rules to populate groups based on attributes, you achieve attribute-based access control.</p>
    <p>You can create rules using single or multiple attributes, single or multiple groups, or combinations of attributes and groups.</p>
  </>
)

function AddRule({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (r: AutoRule) => void }) {
  const [name, setName] = useState('')
  const [tried, setTried] = useState(false)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) {
      setName('')
      setTried(false)
    }
  }
  const all = autoRules.use()
  const n = name.trim()
  const error = !n ? 'Enter a rule name.' : all.some((r) => r.name.toLowerCase() === n.toLowerCase()) ? 'A rule with this name exists.' : null
  const save = () => {
    if (error) {
      setTried(true)
      return false
    }
    onAdded(autoRules.add({ name: n, active: false, trigger: 'create', query: [], actions: [] }))
    return true
  }
  return (
    <FormSlider open={open} title="Add rule" dirty={name !== ''} onClose={onClose} onSave={save}>
      <TextRow label="Rule name" required value={name} placeholder="Enter rule name" onChange={setName} error={tried ? error : null} />
    </FormSlider>
  )
}

/* --- Editor ------------------------------------------------------------------------------------------------------- */

function RuleEditor({ rule, onBack }: { rule: AutoRule; onBack: () => void }) {
  const store = useBrand()
  const [draft, setDraft] = useState(rule)
  const [tried, setTried] = useState(false)
  const [trigger, setTrigger] = useState(false)
  const [action, setAction] = useState<RuleAction | null>(null)
  const dirty = JSON.stringify(draft) !== JSON.stringify(rule)
  const set = (p: Partial<AutoRule>) => setDraft((d) => ({ ...d, ...p }))

  const errors = {
    name: !draft.name.trim() ? 'Enter a rule name.' : null,
    active: draft.active && draft.actions.length === 0 ? 'Add an action before you activate the rule.' : null,
  }
  const save = (): boolean => {
    if (errors.name || errors.active) {
      setTried(true)
      return false
    }
    const saved = { ...draft, name: draft.name.trim() }
    autoRules.update(saved)
    setDraft(saved)
    setTried(false)
    store.showToast(`${draft.name.trim()} saved.`)
    return true
  }
  const confirmLeave = useLeaveGuard({ dirty, save, saveLabel: 'Save' })

  return (
    <div className="bpage badm">
      <PageHead title="Edit rule" crumb={{ label: 'Rules', onClick: () => confirmLeave(onBack) }} />
      <div className="badm-ops__stack" data-footer-edge>
        <div className="badm-ops__head bmc__fields">
          <TextRow label="Rule name" required value={draft.name} placeholder="Enter rule name" onChange={(name) => set({ name })} error={tried ? errors.name : null} />
          <FormRow label="Activate rule" toggle error={tried ? errors.active : null}>
            <Toggle checked={draft.active} onChange={(active) => set({ active })} label="Activate rule" />
          </FormRow>
        </div>

        <div className="badm-ops__cols">
          <section className="badm-ops__card" aria-labelledby="rule-triggers">
            <div className="badm-ops__cardhead">
              <div>
                <h2 id="rule-triggers">Triggers</h2>
              </div>
            </div>
            <ul className="badm-ops__rows">
              <li className="badm-ops__row">
                <div>
                  <strong>{triggerLabel(draft.trigger)}</strong>
                  <span className="badm-ops__mono">{querySummary(draft.query)}</span>
                </div>
                <div className="badm-ops__rowend">
                  <IconButton icon={Pencil} label="Edit trigger" onClick={() => setTrigger(true)} />
                </div>
              </li>
            </ul>
          </section>

          <section className="badm-ops__card" aria-labelledby="rule-actions">
            <div className="badm-ops__cardhead">
              <div>
                <h2 id="rule-actions">Actions</h2>
              </div>
              <Button variant="secondary" size="sm" icon={Plus} onClick={() => setAction({ id: '', kind: 'group-assign', items: [] })}>
                Add action
              </Button>
            </div>
            {draft.actions.length === 0 ? (
              <p className="badm-ops__none">No actions found</p>
            ) : (
              <ul className="badm-ops__rows">
                {draft.actions.map((a) => (
                  <li key={a.id} className="badm-ops__row">
                    <div>
                      <strong>{actionLabel(a.kind)}</strong>
                      <span>{actionSummary(a)}</span>
                    </div>
                    <div className="badm-ops__rowend">
                      <IconButton icon={Pencil} label={`Edit ${actionLabel(a.kind)}`} onClick={() => setAction(a)} />
                      <IconButton
                        icon={Trash2}
                        label={`Remove ${actionLabel(a.kind)}`}
                        onClick={() => {
                          const before = draft.actions
                          set({ actions: draft.actions.filter((x) => x.id !== a.id) })
                          store.showToast(`${actionLabel(a.kind)} removed.`, { label: 'Undo', run: () => set({ actions: before }) }, { tone: 'removed' })
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <TriggerForm
        open={trigger}
        rule={draft}
        onClose={() => setTrigger(false)}
        onSave={(t, query) => {
          set({ trigger: t, query })
          setTrigger(false)
        }}
      />
      <ActionForm
        action={action}
        onClose={() => setAction(null)}
        onSave={(a) => {
          set({
            actions: a.id
              ? draft.actions.map((x) => (x.id === a.id ? a : x))
              : [...draft.actions, { ...a, id: `a${Date.now().toString(36)}` }],
          })
          setAction(null)
        }}
      />
      <SaveBar
        open={dirty}
        onSave={() => void save()}
        saveLabel="Save"
        onDiscard={() => {
          setDraft(rule)
          setTried(false)
        }}
        discardLabel="Cancel"
      />
    </div>
  )
}

/* --- Trigger ------------------------------------------------------------------------------------------------------ */

function TriggerForm({
  open,
  rule,
  onClose,
  onSave,
}: {
  open: boolean
  rule: AutoRule
  onClose: () => void
  onSave: (trigger: RuleTrigger, query: QueryTerm[]) => void
}) {
  const [trigger, setTrigger] = useState(rule.trigger)
  const [query, setQuery] = useState(rule.query)
  const [term, setTerm] = useState<QueryTerm>({ attr: 'Username', op: 'eq', value: '' })
  const [termError, setTermError] = useState<string | null>(null)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) {
      setTrigger(rule.trigger)
      setQuery(rule.query)
      setTerm({ attr: 'Username', op: 'eq', value: '' })
      setTermError(null)
    }
  }
  const valueId = useId()
  const dirty = trigger !== rule.trigger || JSON.stringify(query) !== JSON.stringify(rule.query) || term.value !== ''

  const addTerm = (): QueryTerm[] | null => {
    if (!term.value.trim()) {
      setTermError('Enter a value.')
      return null
    }
    const next = [...query, { ...term, value: term.value.trim() }]
    setQuery(next)
    setTerm({ ...term, value: '' })
    setTermError(null)
    return next
  }

  const save = () => {
    /* A value typed and not yet added is added, so Save never drops it. */
    const q = term.value.trim() ? addTerm() : query
    if (!q) return false
    onSave(trigger, q)
    return true
  }

  return (
    <FormSlider open={open} title="Edit trigger" dirty={dirty} onClose={onClose} onSave={save} width={640}>
      <FormRow label="Trigger">
        <Seg label="Trigger" block value={trigger} options={RULE_TRIGGERS} onChange={setTrigger} />
      </FormRow>
      <FormRow label="Trigger query" htmlFor={valueId} error={termError}>
        <div className="badm-ops__builder">
          <Picker
            label="Attribute"
            width="fill"
            size="md"
            value={term.attr}
            options={RULE_ATTRIBUTES.map((a) => ({ value: a, label: a }))}
            onChange={(attr) => setTerm({ ...term, attr })}
          />
          <Picker label="Operator" width="fill" size="md" value={term.op} options={QUERY_OPS} onChange={(v) => setTerm({ ...term, op: v as QueryOp })} />
          <input
            id={valueId}
            value={term.value}
            placeholder="Value"
            aria-invalid={termError ? true : undefined}
            onChange={(e) => setTerm({ ...term, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addTerm()
              }
            }}
          />
          <Button variant="secondary" icon={Plus} onClick={() => void addTerm()}>
            Add
          </Button>
        </div>
      </FormRow>
      <div className="badm-ops__chips" aria-label="Conditions">
        {query.length === 0 ? (
          <p className="badm-ops__none">Every user</p>
        ) : (
          query.map((t, i) => (
            <Chip key={`${t.attr}-${i}`} active removable onRemove={() => setQuery(query.filter((_, j) => j !== i))}>
              {`${t.attr} ${opMark(t.op)} ${t.value}`}
            </Chip>
          ))
        )}
      </div>
    </FormSlider>
  )
}

/* --- Action ------------------------------------------------------------------------------------------------------- */

function ActionForm({ action, onClose, onSave }: { action: RuleAction | null; onClose: () => void; onSave: (a: RuleAction) => void }) {
  const store = useBrand()
  const [seed, setSeed] = useState(action)
  const [draft, setDraft] = useState<RuleAction>(action ?? { id: '', kind: 'group-assign', items: [] })
  const [tried, setTried] = useState(false)
  if (action !== seed) {
    setSeed(action)
    if (action) {
      setDraft(action)
      setTried(false)
    }
  }
  const set = (p: Partial<RuleAction>) => setDraft((d) => ({ ...d, ...p }))
  const dirty = !!action && JSON.stringify(action) !== JSON.stringify(draft)
  const groupKind = draft.kind === 'group-assign' || draft.kind === 'group-deassign'
  const options = groupKind ? store.groups.map((g) => ({ value: g.name, label: g.name })) : ROLES.map((r) => ({ value: r, label: r }))
  const single = draft.kind === 'role-assign'

  const error =
    draft.kind === 'transform'
      ? !draft.attr
        ? 'Choose an attribute.'
        : draft.transform === 'set' && !draft.value?.trim()
          ? 'Enter the value.'
          : null
      : draft.items.length === 0
        ? groupKind
          ? 'Choose at least one group.'
          : single
            ? 'Choose a role.'
            : 'Choose at least one role.'
        : null

  const save = () => {
    if (error) {
      setTried(true)
      return false
    }
    onSave(
      draft.kind === 'transform'
        ? { id: draft.id, kind: draft.kind, items: [], attr: draft.attr, transform: draft.transform ?? 'lower', value: draft.transform === 'set' ? draft.value?.trim() : undefined }
        : { id: draft.id, kind: draft.kind, items: draft.items },
    )
    return true
  }

  return (
    <FormSlider open={!!action} title={draft.id ? 'Edit action' : 'Add action'} dirty={dirty} onClose={onClose} onSave={save}>
      {isRole(draft.kind) && <Note title="One role">A user can have only one role at a time; assigning multiple roles is not allowed.</Note>}
      <FormRow label="Action" required>
        <Picker
          label="Action"
          width="fill"
          size="md"
          value={draft.kind}
          options={RULE_ACTIONS}
          onChange={(v) => {
            setTried(false)
            set({ kind: v as RuleActionKind, items: [], attr: v === 'transform' ? (draft.attr ?? 'Email') : undefined, transform: v === 'transform' ? (draft.transform ?? 'lower') : undefined })
          }}
        />
      </FormRow>
      {draft.kind === 'transform' ? (
        <>
          <FormRow label="Select attribute" required error={tried && !draft.attr ? error : null}>
            <Picker
              label="Select attribute"
              width="fill"
              size="md"
              placeholder="Select attribute"
              value={draft.attr ?? null}
              options={RULE_ATTRIBUTES.map((a) => ({ value: a, label: a }))}
              onChange={(attr) => set({ attr })}
            />
          </FormRow>
          {/* INFERRED: the live transformation fields after the attribute were not read. */}
          <FormRow label="Transformation" required>
            <Picker label="Transformation" width="fill" size="md" value={draft.transform ?? 'lower'} options={TRANSFORMS} onChange={(v) => set({ transform: v as TransformOp })} />
          </FormRow>
          {draft.transform === 'set' && (
            <TextRow label="Value" required value={draft.value ?? ''} onChange={(value) => set({ value })} error={tried && draft.attr ? error : null} />
          )}
        </>
      ) : (
        <FormRow label="Action items" required error={tried ? error : null}>
          <Picker
            label="Action items"
            width="fill"
            size="md"
            searchable
            multiple={!single}
            placeholder={groupKind ? 'Choose groups' : single ? 'Choose a role' : 'Choose roles'}
            value={single ? (draft.items[0] ?? null) : draft.items}
            options={options}
            onChange={(v) => set({ items: single ? [v] : draft.items.includes(v) ? draft.items.filter((x) => x !== v) : [...draft.items, v] })}
            invalid={tried && !!error}
          />
        </FormRow>
      )}
    </FormSlider>
  )
}
