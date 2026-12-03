import { useId, useState, type ReactNode } from 'react'
import { Check, Copy, Download, Eye, EyeOff, Minus } from 'lucide-react'

import { NoMatches } from '../empty'
import { Button, CheckRow, Chip, IconButton, Note, NumberStepper, SaveBar, SearchBox, Tabs, Toggle } from '../kit'
import { Picker } from '../picker'
import { Seg } from '../screens/board/Section'
import { PageBar } from '../screens/page-bar'
import { PageHead } from '../Shell'
import { shows } from '../rollout'
import { useBrand } from '../store'
import { FormRow, TextRow } from './FormSlider'
import { NOTIFY_EVENTS, tenantSettings, type NotifyRow, type SettingValue, type SettingsValues } from './seed3-ops'
import { SECTIONS, validate, type Field, type FieldCtx, type Section, type TabId } from './settings-data'
import './admin-ops.css'

/* -----------------------------------------------------------------------------
   Settings, the top bar's gear (the live `customerpreferences` page, read 26 Nov 2026, A §7).

   One page, one Save for every tab (the kit SaveBar, with Cancel, only once something changed), and a search that
   finds a setting on any tab. Copied: the tabs (Account, Users, Security, Notification), each tab's sub-sections in
   order, and every setting's words in sentence case, with "login" said as sign-in. The live helper lines are each
   setting's hint or tip. Notification is the live events table: Event, Audience, Email and a switch per row.
   INFERRED: the session length field under Enable session time out (the live page shows none until saved), and the
   second CSP reference row's description (truncated live). Edit password policy opens Old policy > Password Policy.
   -------------------------------------------------------------------------- */

/* The Notification table at the page's full width (rollout `notifyFullWidth`). */
const NOTIFY_FULL: boolean = shows('notifyFullWidth')

const TABS: { value: TabId; label: string }[] = [
  { value: 'account', label: 'Account' },
  { value: 'users', label: 'Users' },
  { value: 'security', label: 'Security' },
  { value: 'notification', label: 'Notification' },
]

/* Notification has no sub-nav: the one table. */
const NOTIFY_SECTION = { id: 'notification', tab: 'notification' as const, label: 'Notification' }

const fieldWords = (f: Field): string =>
  'label' in f ? `${f.label} ${'hint' in f ? (f.hint ?? '') : ''} ${'tip' in f ? (f.tip ?? '') : ''}` : f.kind === 'note' ? `${f.title} ${f.body}` : f.kind === 'password-policy' ? 'Edit password policy' : f.kind === 'csp-ref' ? 'Source list reference' : ''
const matches = (f: Field, q: string): boolean =>
  fieldWords(f).toLowerCase().includes(q) || (f.kind === 'check' && !!f.children?.some((c) => matches(c, q)))
const sectionOfKey = (key: string) =>
  SECTIONS.find((s) => s.fields.some(function has(f: Field): boolean {
    return ('key' in f && f.key === key) || (f.kind === 'check' && !!f.children?.some(has))
  }))

export function SettingsPage() {
  const store = useBrand()
  const saved = tenantSettings.use()
  const [draft, setDraft] = useState<SettingsValues>(saved)
  const [tab, setTab] = useState<TabId>('account')
  const [section, setSection] = useState<Record<TabId, string>>({ account: 'details', users: 'onboarding', security: 'sign-in', notification: 'notification' })
  const [q, setQ] = useState('')
  const [tried, setTried] = useState(false)
  const [revealed, setRevealed] = useState<string[]>([])
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const errors = validate(draft.values)
  const set = (key: string, value: SettingValue) => setDraft((d) => ({ ...d, values: { ...d.values, [key]: value } }))
  const setNotify = (event: string, p: Partial<NotifyRow>) =>
    setDraft((d) => {
      const row = d.notify[event]
      return row ? { ...d, notify: { ...d.notify, [event]: { ...row, ...p } } } : d
    })

  const save = () => {
    const first = Object.keys(errors)[0]
    if (first) {
      setTried(true)
      /* Show the first problem: its tab and section, with the search cleared so it is on screen. */
      const s = sectionOfKey(first)
      if (s) {
        setQ('')
        setTab(s.tab)
        setSection((x) => ({ ...x, [s.tab]: s.id }))
      }
      return
    }
    tenantSettings.set(draft)
    setTried(false)
    store.showToast('Settings saved.')
  }

  const copy = (label: string, value: string) =>
    void navigator.clipboard?.writeText(value).then(
      () => store.showToast(`${label} copied.`),
      () => store.showToast(`${label} could not be copied.`, undefined, { tone: 'warning' }),
    )

  const ctx: FieldCtx = { values: draft.values, set, errors: tried ? errors : {}, revealed, setRevealed, copy }
  const needle = q.trim().toLowerCase()

  /* Searching: every matching setting on every tab, under its tab and section. */
  const found = needle
    ? SECTIONS.map((s) => ({ s, fields: s.fields.filter((f) => matches(f, needle)) })).filter((x) => x.fields.length > 0)
    : []
  const foundEvents = needle ? NOTIFY_EVENTS.filter((e) => e.toLowerCase().includes(needle) || 'notification'.includes(needle)) : []

  const current = SECTIONS.find((s) => s.id === section[tab])
  const tabSections = SECTIONS.filter((s) => s.tab === tab)
  const tabLabel = (t: TabId) => TABS.find((x) => x.value === t)?.label ?? t

  let body: ReactNode
  if (needle) {
    body =
      found.length === 0 && foundEvents.length === 0 ? (
        <NoMatches noun="settings" query={q} onClear={() => setQ('')} />
      ) : (
        <div className="badm-ops__form" data-footer-edge>
          {found.map(({ s, fields }) => (
            <SectionView key={s.id} section={s} path={`${tabLabel(s.tab)} › ${s.label}`} fields={fields} ctx={ctx} onDownload={() => store.showToast('Customer keys downloaded.')} />
          ))}
          {foundEvents.length > 0 && (
            <section className="badm-ops__section" aria-label={NOTIFY_SECTION.label}>
              <p className="badm-ops__path">{NOTIFY_SECTION.label}</p>
              <NotifyTable events={foundEvents} draft={draft} setNotify={setNotify} setAll={(email) => foundEvents.forEach((e) => draft.notify[e]?.on && setNotify(e, { email }))} />
            </section>
          )}
        </div>
      )
  } else if (tab === 'notification') {
    body = (
      <div className={NOTIFY_FULL ? 'badm-ops__form is-full' : 'badm-ops__form'} data-footer-edge>
        <NotifyTable
          events={NOTIFY_EVENTS}
          draft={draft}
          setNotify={setNotify}
          setAll={(email) => NOTIFY_EVENTS.forEach((e) => draft.notify[e]?.on && setNotify(e, { email }))}
        />
      </div>
    )
  } else {
    body = (
      <div className="badm-ops__settings">
        <nav aria-label={`${tabLabel(tab)} sections`}>
          <ul className="badm-ops__subnav">
            {tabSections.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={s.id === current?.id ? 'is-on' : ''}
                  aria-current={s.id === current?.id ? 'true' : undefined}
                  onClick={() => setSection((x) => ({ ...x, [tab]: s.id }))}
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="badm-ops__form" data-footer-edge>
          {current && <SectionView section={current} fields={current.fields} ctx={ctx} onDownload={() => store.showToast('Customer keys downloaded.')} />}
        </div>
      </div>
    )
  }

  return (
    <div className="bpage badm">
      <PageHead title="Settings" />
      <PageBar left={<SearchBox value={q} onChange={setQ} placeholder="Search" label="Search settings" />} />
      {!needle && <Tabs className="bx-tabs--line" name="Settings" value={tab} onChange={setTab} options={TABS} />}
      {body}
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

/* --- One section, one field ------------------------------------------------------------------------------------------ */

export function SectionView({ section, fields, ctx, path, onDownload }: { section: Section; fields: Field[]; ctx: FieldCtx; path?: string; onDownload: () => void }) {
  const id = useId()
  return (
    <section className="badm-ops__section" aria-labelledby={id}>
      {path && <p className="badm-ops__path">{path}</p>}
      <div className="badm-ops__sectionhead">
        <h2 id={id}>{section.label}</h2>
        {section.download && (
          <Button variant="link" icon={Download} onClick={onDownload}>
            Download
          </Button>
        )}
      </div>
      {section.lead && <p className="badm-ops__none">{section.lead}</p>}
      <div className="bmc__fields">
        {fields.map((f, i) => (
          <FieldView key={'key' in f ? f.key : `${f.kind}-${i}`} field={f} ctx={ctx} />
        ))}
      </div>
    </section>
  )
}

export function FieldView({ field: f, ctx }: { field: Field; ctx: FieldCtx }) {
  const v = 'key' in f ? ctx.values[f.key] : undefined
  const err = 'key' in f ? (ctx.errors[f.key] ?? null) : null
  switch (f.kind) {
    case 'check':
      return (
        <>
          <CheckRow label={f.label} hint={f.hint} checked={!!v} onChange={(on) => ctx.set(f.key, on)} />
          {f.children && !!v && (
            <div className="badm-ops__children">
              {f.children.map((c, i) => (
                <FieldView key={'key' in c ? c.key : i} field={c} ctx={ctx} />
              ))}
            </div>
          )}
        </>
      )
    case 'number': {
      const max = typeof f.max === 'string' ? Number(ctx.values[f.max]) : f.max
      return (
        <div className="badm-ops__field">
          <FormRow label={f.label} tip={f.tip} error={err}>
            <NumberStepper label={f.label} width="fill" value={Number(v)} min={f.min} max={max} unit={f.unit} invalid={!!err} onChange={(n) => ctx.set(f.key, n)} />
          </FormRow>
        </div>
      )
    }
    case 'select':
      return (
        <div className="badm-ops__field">
          <FormRow label={f.label} tip={f.tip}>
            <Picker label={f.label} width="fill" size="md" value={String(v)} options={f.options} onChange={(x) => ctx.set(f.key, x)} />
          </FormRow>
        </div>
      )
    case 'seg':
      return (
        <div className="badm-ops__field">
          <FormRow label={f.label} tip={f.tip}>
            <Seg label={f.label} block value={String(v)} options={f.options} onChange={(x) => ctx.set(f.key, x)} />
          </FormRow>
        </div>
      )
    case 'text':
      return (
        <div className="badm-ops__field">
          <TextRow label={f.label} tip={f.tip} value={String(v ?? '')} placeholder={f.placeholder} error={err} onChange={(x) => ctx.set(f.key, x)} />
        </div>
      )
    case 'value':
      return (
        <div className="badm-ops__field">
          <TextRow label={f.label} value={String(v ?? '')} readOnly onChange={() => undefined} />
        </div>
      )
    case 'secret':
      return <SecretRow label={f.label} value={String(v ?? '')} shown={ctx.revealed.includes(f.key)} onShow={(on) => ctx.setRevealed(on ? [...ctx.revealed, f.key] : ctx.revealed.filter((k) => k !== f.key))} onCopy={() => ctx.copy(f.label, String(v ?? ''))} />
    case 'note':
      return <Note title={f.title}>{f.body}</Note>
    case 'heading':
      return (
        <div>
          <h3>{f.label}</h3>
          {f.body && <p className="badm-ops__none">{f.body}</p>}
        </div>
      )
    case 'csp-ref':
      return (
        <div>
          <h3>Source list reference</h3>
          <table className="badm-ops__ref">
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="badm-ops__mono">data:</td>
                <td>Allows loading via the data scheme (e.g., Base64 encoded content).</td>
              </tr>
              <tr>
                <td className="badm-ops__mono">https://domain.example.com</td>
                {/* INFERRED: the live description was cut off. */}
                <td>Allows loading from this domain only.</td>
              </tr>
            </tbody>
          </table>
        </div>
      )
    case 'password-policy':
      return <PasswordPolicyLink />
  }
}

/* The console's Password Policy page (Old policy > Password Policy, migrate/OldPolicies.tsx). */
function PasswordPolicyLink() {
  const { go } = useBrand()
  return (
    <span>
      <Button variant="link" onClick={() => go({ name: 'old-password' })}>
        Edit password policy
      </Button>
    </span>
  )
}

function SecretRow({ label, value, shown, onShow, onCopy }: { label: string; value: string; shown: boolean; onShow: (on: boolean) => void; onCopy: () => void }) {
  const id = useId()
  return (
    <div className="badm-ops__field">
      <FormRow label={label} htmlFor={id}>
        <div className="badm-ops__secret">
          <input id={id} type={shown ? 'text' : 'password'} value={value} readOnly />
          <IconButton icon={shown ? EyeOff : Eye} label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} pressed={shown} onClick={() => onShow(!shown)} />
          <IconButton icon={Copy} label={`Copy ${label.toLowerCase()}`} onClick={onCopy} />
        </div>
      </FormRow>
    </div>
  )
}

/* --- Notification ---------------------------------------------------------------------------------------------------- */

export function NotifyTable({
  events,
  draft,
  setNotify,
  setAll,
}: {
  events: readonly string[]
  draft: SettingsValues
  setNotify: (event: string, p: Partial<NotifyRow>) => void
  setAll: (email: boolean) => void
}) {
  const live = events.filter((e) => draft.notify[e]?.on)
  const ticked = live.filter((e) => draft.notify[e]?.email).length
  const all = live.length > 0 && ticked === live.length
  return (
    <div className="badm-ops__scroll">
      <table className="badm-ops__events">
        <thead>
          <tr>
            <th scope="col">Event</th>
            <th scope="col">Audience</th>
            <th scope="col">
              <Tick label="Email for every event" on={all} mixed={ticked > 0 && !all} disabled={live.length === 0} onToggle={() => setAll(!all)}>
                Email
              </Tick>
            </th>
            <th scope="col">Notify</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => {
            const row = draft.notify[e]
            if (!row) return null
            return (
              <tr key={e}>
                <td>{e}</td>
                <td>
                  <span className="badm-ops__chips">
                    <Chip active={row.on && row.admin} onClick={row.on ? () => setNotify(e, { admin: !row.admin }) : undefined}>
                      Admin
                    </Chip>
                    <Chip active={row.on && row.endUser} onClick={row.on ? () => setNotify(e, { endUser: !row.endUser }) : undefined}>
                      End user
                    </Chip>
                  </span>
                </td>
                <td>
                  <Tick label={`Email for ${e}`} on={row.on && row.email} disabled={!row.on} onToggle={() => setNotify(e, { email: !row.email })} />
                </td>
                <td>
                  <Toggle checked={row.on} onChange={(on) => setNotify(e, { on })} label={e} size="sm" />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** A bare tick, the tables' own (select-rows.tsx RowCheck), that can also be disabled or part-ticked. */
function Tick({ label, on, mixed, disabled, onToggle, children }: { label: string; on: boolean; mixed?: boolean; disabled?: boolean; onToggle: () => void; children?: ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={mixed ? 'mixed' : on}
      aria-label={children ? undefined : label}
      title={children ? label : undefined}
      disabled={disabled}
      className={`bdt__check ${on || mixed ? 'is-on' : ''}`}
      onClick={onToggle}
    >
      <span className="bx-tick" aria-hidden>
        {mixed ? <Minus size={11} strokeWidth={3.2} /> : <Check size={11} strokeWidth={3.2} />}
      </span>
      {children && <span>{children}</span>}
    </button>
  )
}
