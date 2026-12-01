import { useState, type ReactNode } from 'react'
import { CirclePause, CirclePlay, KeyRound, Pencil, Plus, Trash2, Webhook } from 'lucide-react'

import { Badge, Button, IconButton, Toggle } from '../kit'
import { Picker } from '../picker'
import { Seg } from '../screens/board/Section'
import { useBrand } from '../store'
import { AdminList } from './AdminList'
import { useDelete } from './list-actions'
import { FormRow, FormSlider, TextRow } from './FormSlider'
import { HOOK_EVENTS, HTTP_METHODS, inlineHooks, scopes, type HookAuth, type InlineHook, type Scope } from './seed'

/* -----------------------------------------------------------------------------
   Automations > Inline hook, and Customization > Add custom scopes: the live console's pages (read 26 Nov 2026).
   Inline hook's columns are inferred from its add form, as the live tenant had none. Its add form is a page in the
   live console and a slider here, the console's own place for a form.
   -------------------------------------------------------------------------- */

const eventLabel = (v: string) => HOOK_EVENTS.find((e) => e.value === v)?.label ?? v

/* --- Inline hook ----------------------------------------------------------------------------------------------------- */

const blankHook = (): Omit<InlineHook, 'id'> => ({
  active: true,
  event: 'sso-response',
  app: '',
  name: '',
  url: '',
  method: 'POST',
  auth: 'none',
  authField: '',
  authSecret: '',
  username: '',
  password: '',
  headers: [],
})

export function InlineHookPage() {
  const store = useBrand()
  const rows = inlineHooks.use()
  const [editing, setEditing] = useState<InlineHook | Omit<InlineHook, 'id'> | null>(null)
  const del = useDelete(inlineHooks, (h) => h.name, 'hook')

  const flip = (h: InlineHook) => {
    inlineHooks.update({ ...h, active: !h.active })
    store.showToast(`${h.name} is ${h.active ? 'inactive' : 'active'}.`)
  }

  return (
    <AdminList
      table="inline-hook"
      title="Inline hook"
      caption="Manage your inline hooks and the events that trigger them."
      rows={rows}
      noun="hooks"
      name={(h) => h.name}
      search={{ placeholder: 'Search by hook name', text: (h) => h.name }}
      columns={[
        {
          id: 'name',
          label: 'Hook name',
          sort: (a, b) => a.name.localeCompare(b.name),
          cell: (h) => (
            <button type="button" className="btable__link" onClick={() => setEditing(h)}>
              {h.name}
            </button>
          ),
        },
        { id: 'event', label: 'Event name', muted: true, cell: (h) => eventLabel(h.event) },
        { id: 'app', label: 'App', muted: true, cell: (h) => h.app || '—' },
        { id: 'method', label: 'HTTP method', cell: (h) => <Badge tone="neutral">{h.method}</Badge> },
        { id: 'url', label: 'URL', muted: true, extra: true, cell: (h) => h.url },
        { id: 'status', label: 'Status', cell: (h) => <Badge tone={h.active ? 'positive' : 'neutral'}>{h.active ? 'Active' : 'Inactive'}</Badge> },
      ]}
      menu={(h) => [
        { id: 'edit', label: 'Edit', icon: Pencil },
        { id: 'flip', label: h.active ? 'Make inactive' : 'Make active', icon: h.active ? CirclePause : CirclePlay },
        { id: 'delete', label: 'Delete', icon: Trash2, danger: true, divide: true },
      ]}
      onMenu={(h, id) => (id === 'edit' ? setEditing(h) : id === 'flip' ? flip(h) : del.ask(h))}
      add={{ label: 'Add new hook', run: () => setEditing(blankHook()) }}
      empty={{ icon: Webhook, title: 'No hooks configured' }}
    >
      <HookForm
        hook={editing}
        onClose={() => setEditing(null)}
        onSaved={(h) => {
          store.showToast(`${h.name} saved.`)
          setEditing(null)
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

const AUTH: { value: HookAuth; label: string }[] = [
  { value: 'none', label: 'No auth' },
  { value: 'header', label: 'HTTP header' },
  { value: 'basic', label: 'Basic authentication' },
]

function HookForm({ hook, onClose, onSaved }: { hook: InlineHook | Omit<InlineHook, 'id'> | null; onClose: () => void; onSaved: (h: InlineHook) => void }) {
  const store = useBrand()
  const [seed, setSeed] = useState(hook)
  const [draft, setDraft] = useState<Omit<InlineHook, 'id'> & { id?: string }>(hook ?? blankHook())
  const [tried, setTried] = useState(false)
  if (hook !== seed) {
    setSeed(hook)
    if (hook) {
      setDraft(hook)
      setTried(false)
    }
  }
  const set = (p: Partial<InlineHook>) => setDraft((d) => ({ ...d, ...p }))
  const dirty = !!hook && JSON.stringify(hook) !== JSON.stringify(draft)
  const errors = {
    app: !draft.app ? 'Choose an app.' : null,
    name: !draft.name.trim() ? 'Enter the name of the hook.' : null,
    url: !/^https?:\/\/\S+$/.test(draft.url.trim()) ? 'Enter a URL that starts with https://' : null,
    authField: draft.auth === 'header' && !draft.authField.trim() ? 'Enter the authentication field.' : null,
    authSecret: draft.auth === 'header' && !draft.authSecret.trim() ? 'Enter the authentication secret.' : null,
    username: draft.auth === 'basic' && !draft.username.trim() ? 'Enter a username.' : null,
    password: draft.auth === 'basic' && !draft.password.trim() ? 'Enter a password.' : null,
  }
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null)

  const save = (): boolean => {
    if (Object.values(errors).some(Boolean)) {
      setTried(true)
      return false
    }
    const clean = { ...draft, name: draft.name.trim(), url: draft.url.trim(), headers: draft.headers.filter((h) => h.key.trim()) }
    const saved = clean.id ? (inlineHooks.update(clean as InlineHook), clean as InlineHook) : inlineHooks.add(clean)
    onSaved(saved)
    return true
  }

  const setHeader = (i: number, p: Partial<{ key: string; value: string }>) =>
    set({ headers: draft.headers.map((h, j) => (j === i ? { ...h, ...p } : h)) })

  return (
    <FormSlider open={!!hook} title={draft.id ? `Edit ${seed?.name ?? 'hook'}` : 'Add inline hook'} dirty={dirty} onClose={onClose} onSave={save} width={640}>
      <FormRow label="Hook status" toggle>
        <Toggle checked={draft.active} onChange={(active) => set({ active })} label="Hook status" />
      </FormRow>
      <FormRow label="Event name" required>
        <Picker label="Event name" width="fill" size="md" value={draft.event} options={HOOK_EVENTS} onChange={(v) => set({ event: v as InlineHook['event'] })} />
      </FormRow>
      <FormRow label="App" required error={show('app')}>
        <Picker
          label="App"
          width="fill"
          size="md"
          searchable
          placeholder="Type to search"
          value={draft.app || null}
          options={store.apps.map((a) => ({ value: a.name, label: a.name }))}
          onChange={(app) => set({ app })}
        />
      </FormRow>
      <TextRow label="Hook name" required value={draft.name} placeholder="Enter the name of hook" onChange={(name) => set({ name })} error={show('name')} />
      <TextRow label="URL" required value={draft.url} placeholder="Enter the URL" onChange={(url) => set({ url })} error={show('url')} />
      <FormRow label="HTTP method" required>
        <Picker
          label="HTTP method"
          width="fill"
          size="md"
          value={draft.method}
          options={HTTP_METHODS.map((m) => ({ value: m, label: m }))}
          onChange={(v) => set({ method: v as InlineHook['method'] })}
        />
      </FormRow>
      {/* Three answers: the segmented control (setting-field.tsx: two or three options are a segment). */}
      <FormRow label="Authentication">
        <Seg label="Authentication" block value={draft.auth} options={AUTH} onChange={(auth) => set({ auth })} />
      </FormRow>
      {draft.auth === 'header' && (
        <>
          <TextRow label="Authentication field" required value={draft.authField} onChange={(authField) => set({ authField })} error={show('authField')} />
          <TextRow label="Authentication secret" required type="password" value={draft.authSecret} onChange={(authSecret) => set({ authSecret })} error={show('authSecret')} />
        </>
      )}
      {draft.auth === 'basic' && (
        <>
          <TextRow label="Username" required value={draft.username} onChange={(username) => set({ username })} error={show('username')} />
          <TextRow label="Password" required type="password" value={draft.password} onChange={(password) => set({ password })} error={show('password')} />
        </>
      )}
      <FormRow label="Headers">
        <div className="badm__pairs">
          {draft.headers.map((h, i) => (
            <div key={i} className="badm__pair">
              <input aria-label={`Header ${i + 1} key`} placeholder="Key" value={h.key} onChange={(e) => setHeader(i, { key: e.target.value })} />
              <input aria-label={`Header ${i + 1} value`} placeholder="Value" value={h.value} onChange={(e) => setHeader(i, { value: e.target.value })} />
              <IconButton icon={Trash2} label={`Remove header ${i + 1}`} onClick={() => set({ headers: draft.headers.filter((_, j) => j !== i) })} />
            </div>
          ))}
          <span>
            <Button variant="link" icon={Plus} onClick={() => set({ headers: [...draft.headers, { key: '', value: '' }] })}>
              Add a header
            </Button>
          </span>
        </div>
      </FormRow>
    </FormSlider>
  )
}

/* --- Add custom scopes ------------------------------------------------------------------------------------------------- */

/** `embedded`: drawn inside the Proposed Settings page, which holds the one orange button and the leave guard. */
export function CustomScopesPage({ head, embedded = false }: { head?: ReactNode; embedded?: boolean } = {}) {
  const store = useBrand()
  const rows = scopes.use()
  const [editing, setEditing] = useState<Scope | Omit<Scope, 'id'> | null>(null)
  const del = useDelete(scopes, (s) => s.name, 'scope')

  return (
    <AdminList
      head={head}
      embedded={embedded}
      table="custom-scopes"
      title="Custom scopes"
      caption="These scopes authorize applications to access protected resources."
      rows={rows}
      noun="scopes"
      name={(s) => s.name}
      search={{ placeholder: 'Search scopes', text: (s) => s.name }}
      columns={[
        {
          id: 'name',
          label: 'Scope name',
          sort: (a, b) => a.name.localeCompare(b.name),
          cell: (s) => (
            <button type="button" className="btable__link badm__mono" onClick={() => setEditing(s)}>
              {s.name}
            </button>
          ),
        },
      ]}
      menu={() => [
        { id: 'edit', label: 'Edit', icon: Pencil },
        { id: 'delete', label: 'Remove scope', icon: Trash2, danger: true, divide: true },
      ]}
      onMenu={(s, id) => (id === 'edit' ? setEditing(s) : del.ask(s))}
      add={{ label: 'Add scope', run: () => setEditing({ name: '' }) }}
      empty={{ icon: KeyRound, title: 'No custom scopes yet' }}
    >
      <ScopeForm
        scope={editing}
        embedded={embedded}
        onClose={() => setEditing(null)}
        onSaved={(s, again) => {
          store.showToast(`${s.name} saved.`)
          setEditing(again ? { name: '' } : null)
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

function ScopeForm({
  scope,
  embedded,
  onClose,
  onSaved,
}: {
  scope: Scope | Omit<Scope, 'id'> | null
  embedded: boolean
  onClose: () => void
  onSaved: (s: Scope, again: boolean) => void
}) {
  const [seed, setSeed] = useState(scope)
  const [name, setName] = useState(scope?.name ?? '')
  const [tried, setTried] = useState(false)
  if (scope !== seed) {
    setSeed(scope)
    if (scope) {
      setName(scope.name)
      setTried(false)
    }
  }
  const all = scopes.use()
  const id = scope && 'id' in scope ? scope.id : undefined
  const n = name.trim()
  const error = !n
    ? 'Enter a scope name.'
    : /\s/.test(n)
      ? 'A scope name has no spaces.'
      : all.some((s) => s.id !== id && s.name === n)
        ? 'This scope already exists.'
        : null

  const save = (again: boolean): boolean => {
    if (error) {
      setTried(true)
      return false
    }
    const saved = id ? (scopes.update({ id, name: n }), { id, name: n }) : scopes.add({ name: n })
    onSaved(saved, again)
    return true
  }

  return (
    <FormSlider
      open={!!scope}
      title={id ? `Edit ${seed?.name ?? 'scope'}` : 'Add scope'}
      dirty={!!scope && name !== scope.name}
      onClose={onClose}
      onSave={() => save(false)}
      another={id ? undefined : () => void save(true)}
      embedded={embedded}
    >
      <TextRow label="Scope name" required value={name} placeholder="read:reports" onChange={setName} error={tried ? error : null} />
    </FormSlider>
  )
}
