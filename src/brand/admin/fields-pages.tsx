import { useId, useState } from 'react'
import { ListChecks, Pencil, Plus, Trash2, Users as UsersIcon } from 'lucide-react'

import { Badge, Button, CheckRow, SaveBar } from '../kit'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { AdminList } from './AdminList'
import { editDelete, useDelete } from './list-actions'
import { FormRow, FormSlider, TextRow } from './FormSlider'
import {
  GROUP_FIELD_TYPES,
  MEMBERSHIP_FIELD_LIMIT,
  PROFILE_FIELD_TYPES,
  autoAssign,
  groupFields,
  membershipFields,
  profileFields,
  type GroupField,
  type GroupFieldType,
  type ProfileField,
  type ProfileFieldType,
} from './seed'
import type { Collection } from './collection'

/* -----------------------------------------------------------------------------
   Users > User profile fields, Groups > Group custom fields, Group membership custom fields and Auto assign group
   rules: the live console's field pages (read 26 Nov 2026), in its words and order.
   -------------------------------------------------------------------------- */

const typeLabel = (types: { value: string; label: string }[], v: string) => types.find((t) => t.value === v)?.label ?? v
const yesNo = (v: boolean) => (v ? 'Yes' : 'No')
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name)

/** Choices typed one per line, for a dropdown or a radio button. */
function OptionsRow({ value, onChange, error }: { value: string[]; onChange: (v: string[]) => void; error?: string | null }) {
  const id = useId()
  const [text, setText] = useState(value.join('\n'))
  return (
    <FormRow label="Options" htmlFor={id} required tip="One choice per line." error={error}>
      <textarea
        id={id}
        rows={4}
        value={text}
        aria-invalid={error ? true : undefined}
        onChange={(e) => {
          setText(e.target.value)
          onChange(e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))
        }}
      />
    </FormRow>
  )
}

const named = (name: string, list: readonly { id: string; name: string }[], id: string | undefined): string | null => {
  const n = name.trim()
  if (!n) return 'Enter a field name.'
  if (list.some((f) => f.id !== id && f.name.trim().toLowerCase() === n.toLowerCase())) return 'A field with this name already exists.'
  return null
}

/* --- User profile fields ----------------------------------------------------------------------------------------- */

const blankProfile = (): Omit<ProfileField, 'id'> => ({
  name: '',
  type: 'text',
  builtIn: false,
  options: [],
  defaultValue: '',
  required: false,
  onSignUp: false,
  onProfile: true,
  readOnlyOnSignUp: false,
  readOnlyOnProfile: false,
})

export function ProfileFieldsPage() {
  const rows = profileFields.use()
  const store = useBrand()
  const [editing, setEditing] = useState<ProfileField | Omit<ProfileField, 'id'> | null>(null)
  const del = useDelete(profileFields, (f) => f.name, 'field')

  return (
    <AdminList
      table="profile-fields"
      title="User profile fields"
      caption="Set custom fields to add a user to this application"
      rows={rows}
      noun="profile fields"
      name={(f) => f.name}
      search={{ placeholder: 'Search by field name', text: (f) => f.name }}
      columns={[
        {
          id: 'name',
          label: 'Field name',
          sort: byName,
          cell: (f) => (
            <button type="button" className="btable__link" onClick={() => setEditing(f)}>
              {f.name}
            </button>
          ),
        },
        { id: 'kind', label: 'Default / custom', cell: (f) => <Badge tone={f.builtIn ? 'neutral' : 'info'}>{f.builtIn ? 'Default' : 'Custom'}</Badge> },
        { id: 'type', label: 'Field type', muted: true, cell: (f) => (f.secret ? 'Password' : typeLabel(PROFILE_FIELD_TYPES, f.type)) },
        { id: 'default', label: 'Default value', muted: true, cell: (f) => f.defaultValue || '—' },
        { id: 'signup', label: 'Shown on sign-up page', muted: true, cell: (f) => yesNo(f.onSignUp) },
        { id: 'required', label: 'Required', muted: true, extra: true, cell: (f) => yesNo(f.required) },
      ]}
      menu={(f) => editDelete(Pencil, Trash2, { remove: !f.builtIn })}
      onMenu={(f, id) => (id === 'edit' ? setEditing(f) : del.ask(f))}
      add={{ label: 'Add custom profile field', run: () => setEditing(blankProfile()) }}
      empty={{ icon: ListChecks, title: 'No profile fields yet' }}
    >
      <ProfileFieldForm
        field={editing}
        onClose={() => setEditing(null)}
        onSaved={(f, again) => {
          store.showToast(`${f.name} saved.`)
          setEditing(again ? blankProfile() : null)
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

function ProfileFieldForm({
  field,
  onClose,
  onSaved,
}: {
  field: ProfileField | Omit<ProfileField, 'id'> | null
  onClose: () => void
  onSaved: (f: ProfileField, again: boolean) => void
}) {
  const [seed, setSeed] = useState(field)
  const [draft, setDraft] = useState(field ?? blankProfile())
  const [tried, setTried] = useState(false)
  /* Counts each load, so the options box (which keeps its own text) starts again with the field. */
  const [round, setRound] = useState(0)
  if (field !== seed) {
    setSeed(field)
    if (field) {
      setDraft(field)
      setTried(false)
      setRound((r) => r + 1)
    }
  }
  const all = profileFields.use()
  const id = 'id' in draft ? (draft as ProfileField).id : undefined
  const set = (p: Partial<ProfileField>) => setDraft((d) => ({ ...d, ...p }))
  const choices = draft.type === 'dropdown' || draft.type === 'radio'
  const nameError = draft.builtIn ? null : named(draft.name, all, id)
  const optionsError = choices && draft.options.length < 2 ? 'Add at least two options.' : null
  const dirty = !!field && JSON.stringify(field) !== JSON.stringify(draft)

  const save = (again: boolean): boolean => {
    if (nameError || optionsError) {
      setTried(true)
      return false
    }
    const clean = { ...draft, name: draft.name.trim(), options: choices ? draft.options : [] }
    const saved = 'id' in clean ? (profileFields.update(clean as ProfileField), clean as ProfileField) : profileFields.add(clean)
    onSaved(saved, again)
    return true
  }

  return (
    <FormSlider
      open={!!field}
      title={id ? `Edit ${seed?.name ?? 'field'}` : 'Add custom profile field'}
      dirty={dirty}
      onClose={onClose}
      onSave={() => save(false)}
      another={id ? undefined : () => void save(true)}
    >
      <TextRow
        label="Field name"
        required
        value={draft.name}
        readOnly={draft.builtIn}
        placeholder="Enter field name"
        onChange={(name) => set({ name })}
        error={tried ? nameError : null}
      />
      {!draft.builtIn && (
        <FormRow label="Field type" required>
          <Picker
            label="Field type"
            width="fill"
            size="md"
            value={draft.type}
            options={PROFILE_FIELD_TYPES}
            onChange={(v) => set({ type: v as ProfileFieldType })}
          />
        </FormRow>
      )}
      {choices && <OptionsRow key={round} value={draft.options} onChange={(options) => set({ options })} error={tried ? optionsError : null} />}
      {!draft.secret && (
        <TextRow
          label="Default value"
          value={draft.defaultValue}
          placeholder="Enter default value"
          tip="Filled in for a user who leaves the field empty."
          onChange={(defaultValue) => set({ defaultValue })}
        />
      )}
      <div className="badm__checks">
        <CheckRow label="Required" checked={draft.required} onChange={(required) => set({ required })} />
        <CheckRow label="Show on sign-up page" checked={draft.onSignUp} onChange={(onSignUp) => set({ onSignUp })} />
        <CheckRow label="Show on user profile page" checked={draft.onProfile} onChange={(onProfile) => set({ onProfile })} />
        <CheckRow
          label="Read only on sign-up page"
          more="Shown with its default value; the user cannot change it."
          checked={draft.readOnlyOnSignUp}
          onChange={(readOnlyOnSignUp) => set({ readOnlyOnSignUp })}
        />
        <CheckRow label="Read only on user profile page" checked={draft.readOnlyOnProfile} onChange={(readOnlyOnProfile) => set({ readOnlyOnProfile })} />
      </div>
      <FieldPreview field={draft} />
    </FormSlider>
  )
}

/* The live dialog's Preview: the field as a user will meet it. */
function FieldPreview({ field }: { field: Omit<ProfileField, 'id'> }) {
  const label = field.name.trim() || 'Field name'
  const control = (() => {
    switch (field.type) {
      case 'dropdown':
        return (
          <select disabled value={field.defaultValue || ''} aria-label={label}>
            <option value="">Select</option>
            {field.options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        )
      case 'radio':
        return (
          <span className="badm__preview-choices">
            {(field.options.length ? field.options : ['Option 1', 'Option 2']).map((o) => (
              <label key={o}>
                <input type="radio" disabled checked={o === field.defaultValue} readOnly /> {o}
              </label>
            ))}
          </span>
        )
      case 'checkbox':
      case 'toggle':
        return (
          <label className="badm__preview-choices">
            <input type="checkbox" disabled /> {label}
          </label>
        )
      case 'date':
        return <input type="date" disabled aria-label={label} />
      default:
        return <input type={field.secret ? 'password' : 'text'} disabled value={field.defaultValue} placeholder={label} aria-label={label} readOnly />
    }
  })()
  return (
    <section className="badm__preview" aria-label="Preview">
      <span className="u-label">Preview</span>
      <div className="badm__preview-box">
        <span className="bdt__label">
          {label}
          {field.required && <b aria-hidden>*</b>}
        </span>
        {control}
      </div>
    </section>
  )
}

/* --- Group custom fields and group membership fields: the same list, a field name and a type -------------------------- */

function GroupFieldList({
  list,
  table,
  title,
  addLabel,
  formTitle,
  limit,
}: {
  list: Collection<GroupField>
  table: string
  title: string
  addLabel: string
  formTitle: string
  limit?: number
}) {
  const rows = list.use()
  const store = useBrand()
  const [editing, setEditing] = useState<GroupField | Omit<GroupField, 'id'> | null>(null)
  const del = useDelete(list, (f) => f.name, 'field')
  const blank = (): Omit<GroupField, 'id'> => ({ name: '', type: 'text', options: [] })
  const full = limit !== undefined && rows.length >= limit
  const add = () => (full ? store.showToast(`You can add up to ${limit} fields.`) : setEditing(blank()))

  return (
    <AdminList
      table={table}
      title={title}
      rows={rows}
      noun="fields"
      name={(f) => f.name}
      search={{ placeholder: 'Search fields', text: (f) => f.name }}
      columns={[
        {
          id: 'name',
          label: 'Field name',
          sort: byName,
          cell: (f) => (
            <button type="button" className="btable__link" onClick={() => setEditing(f)}>
              {f.name}
            </button>
          ),
        },
        { id: 'type', label: 'Field type', muted: true, cell: (f) => typeLabel(GROUP_FIELD_TYPES, f.type) },
        { id: 'options', label: 'Options', muted: true, cell: (f) => (f.options.length ? f.options.join(', ') : '—') },
      ]}
      menu={() => editDelete(Pencil, Trash2)}
      onMenu={(f, id) => (id === 'edit' ? setEditing(f) : del.ask(f))}
      add={{ label: addLabel, run: add }}
      /* The live page's counter, said once, beside the button it limits. */
      barRight={limit !== undefined && <span className="badm__count">{`${rows.length} of ${limit} fields added`}</span>}
      empty={{ icon: UsersIcon, title: 'No fields yet', blurb: 'Define custom fields for groups that applications can use.' }}
    >
      <GroupFieldForm
        list={list}
        field={editing}
        title={formTitle}
        onClose={() => setEditing(null)}
        onSaved={(f, again) => {
          store.showToast(`${f.name} saved.`)
          const nowFull = limit !== undefined && list.all().length >= limit
          setEditing(again && !nowFull ? blank() : null)
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

function GroupFieldForm({
  list,
  field,
  title,
  onClose,
  onSaved,
}: {
  list: Collection<GroupField>
  field: GroupField | Omit<GroupField, 'id'> | null
  title: string
  onClose: () => void
  onSaved: (f: GroupField, again: boolean) => void
}) {
  const [seed, setSeed] = useState(field)
  const [draft, setDraft] = useState<Omit<GroupField, 'id'> & { id?: string }>(field ?? { name: '', type: 'text', options: [] })
  const [tried, setTried] = useState(false)
  const [round, setRound] = useState(0)
  if (field !== seed) {
    setSeed(field)
    if (field) {
      setDraft(field)
      setTried(false)
      setRound((r) => r + 1)
    }
  }
  const all = list.use()
  const set = (p: Partial<GroupField>) => setDraft((d) => ({ ...d, ...p }))
  const nameError = named(draft.name, all, draft.id)
  const optionsError = draft.type === 'dropdown' && draft.options.length < 2 ? 'Add at least two options.' : null
  const dirty = !!field && JSON.stringify(field) !== JSON.stringify(draft)

  const save = (again: boolean): boolean => {
    if (nameError || optionsError) {
      setTried(true)
      return false
    }
    const clean = { ...draft, name: draft.name.trim(), options: draft.type === 'dropdown' ? draft.options : [] }
    const saved = clean.id ? (list.update(clean as GroupField), clean as GroupField) : list.add(clean)
    onSaved(saved, again)
    return true
  }

  return (
    <FormSlider
      open={!!field}
      title={draft.id ? `Edit ${seed?.name ?? 'field'}` : title}
      dirty={dirty}
      onClose={onClose}
      onSave={() => save(false)}
      another={draft.id ? undefined : () => void save(true)}
    >
      <TextRow label="Field name" required value={draft.name} placeholder="Enter field name" onChange={(name) => set({ name })} error={tried ? nameError : null} />
      <FormRow label="Field type" required>
        <Picker label="Field type" width="fill" size="md" value={draft.type} options={GROUP_FIELD_TYPES} onChange={(v) => set({ type: v as GroupFieldType })} />
      </FormRow>
      {draft.type === 'dropdown' && <OptionsRow key={round} value={draft.options} onChange={(options) => set({ options })} error={tried ? optionsError : null} />}
    </FormSlider>
  )
}

export function GroupFieldsPage() {
  return <GroupFieldList list={groupFields} table="group-fields" title="Group custom fields" addLabel="Add group custom field" formTitle="Add group custom field" />
}

export function MembershipFieldsPage() {
  return (
    <GroupFieldList
      list={membershipFields}
      table="membership-fields"
      title="Group membership fields"
      addLabel="Add field"
      formTitle="Add membership custom field"
      limit={MEMBERSHIP_FIELD_LIMIT}
    />
  )
}

/* --- Auto assign group rules: one profile attribute matched to one group attribute, and a Save ------------------------- */

export function AutoAssignPage() {
  const store = useBrand()
  const saved = autoAssign.use()
  const profiles = profileFields.use().filter((f) => !f.builtIn)
  const groups = groupFields.use()
  const [draft, setDraft] = useState(saved)
  const [tried, setTried] = useState(false)
  const dirty = draft.profileField !== saved.profileField || draft.groupField !== saved.groupField
  const profileError = !draft.profileField ? 'Choose a custom profile attribute.' : null
  const groupError = !draft.groupField ? 'Choose a custom group attribute.' : null

  const save = () => {
    if (profileError || groupError) {
      setTried(true)
      return
    }
    autoAssign.set(draft)
    setTried(false)
    store.showToast('Auto assign rule saved.')
  }

  return (
    <div className="bpage badm">
      <PageHead title="Auto assign group rules" caption="Users are added to a group when a profile attribute matches a group attribute." />
      {/* The save bar's buttons end with this column (footer-edge.ts, 15 Oct). */}
      <div className="badm__form bmc__fields" data-footer-edge>
        <FormRow label="Custom profile attribute" required error={tried ? profileError : null}>
          {profiles.length === 0 ? (
            <p className="badm__none">
              No custom attributes.{' '}
              <Button variant="link" icon={Plus} onClick={() => store.go({ name: 'admin', page: 'profile-fields' })}>
                Add custom profile field
              </Button>
            </p>
          ) : (
            <Picker
              label="Custom profile attribute"
              width="fill"
              size="md"
              placeholder="Select custom profile attribute"
              value={draft.profileField || null}
              options={profiles.map((f) => ({ value: f.id, label: f.name }))}
              onChange={(profileField) => setDraft((d) => ({ ...d, profileField }))}
            />
          )}
        </FormRow>
        <FormRow label="Custom group attribute" required error={tried ? groupError : null}>
          {groups.length === 0 ? (
            <p className="badm__none">
              No group custom fields.{' '}
              <Button variant="link" icon={Plus} onClick={() => store.go({ name: 'admin', page: 'group-fields' })}>
                Add group custom field
              </Button>
            </p>
          ) : (
            <Picker
              label="Custom group attribute"
              width="fill"
              size="md"
              placeholder="Select custom group attribute"
              value={draft.groupField || null}
              options={groups.map((f) => ({ value: f.id, label: f.name }))}
              onChange={(groupField) => setDraft((d) => ({ ...d, groupField }))}
            />
          )}
        </FormRow>
      </div>
      <SaveBar
        open={dirty}
        onSave={save}
        saveLabel="Save"
        onDiscard={() => {
          setDraft(saved)
          setTried(false)
        }}
        discardLabel="Cancel"
      />
    </div>
  )
}
