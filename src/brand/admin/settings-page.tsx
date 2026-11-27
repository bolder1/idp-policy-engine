import { useId, useState, type ReactNode } from 'react'
import { Check, Copy, Download, Eye, EyeOff, Minus } from 'lucide-react'

import { NoMatches } from '../empty'
import { Button, CheckRow, Chip, IconButton, Note, NumberStepper, SaveBar, SearchBox, Tabs, Toggle } from '../kit'
import { Picker } from '../picker'
import { Seg } from '../screens/board/Section'
import { PageBar } from '../screens/page-bar'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { FormRow, TextRow } from './FormSlider'
import { NOTIFY_EVENTS, tenantSettings, type NotifyRow, type SettingValue, type SettingsValues } from './seed3-ops'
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

type TabId = 'account' | 'users' | 'security' | 'notification'
const TABS: { value: TabId; label: string }[] = [
  { value: 'account', label: 'Account' },
  { value: 'users', label: 'Users' },
  { value: 'security', label: 'Security' },
  { value: 'notification', label: 'Notification' },
]

type Opt = { value: string; label: string }
type Field =
  | { kind: 'check'; key: string; label: string; hint?: string; children?: Field[] }
  | { kind: 'number'; key: string; label: string; min: number; max: number | string; unit?: string; tip?: string }
  | { kind: 'select'; key: string; label: string; options: Opt[]; tip?: string }
  | { kind: 'seg'; key: string; label: string; options: Opt[]; tip?: string }
  | { kind: 'text'; key: string; label: string; placeholder?: string; tip?: string }
  | { kind: 'secret'; key: string; label: string }
  | { kind: 'value'; key: string; label: string }
  | { kind: 'note'; title: string; body: string }
  | { kind: 'heading'; label: string; body?: string }
  | { kind: 'csp-ref' }
  | { kind: 'password-policy' }

interface Section {
  id: string
  tab: TabId
  label: string
  /** The live section's lead line, where it says what the values are for. */
  lead?: string
  download?: boolean
  fields: Field[]
}

const LANGUAGES: Opt[] = [
  { value: 'en-us', label: 'English (US)' },
  { value: 'en-gb', label: 'English (UK)' },
  { value: 'de', label: 'German' },
  { value: 'it', label: 'Italian' },
  { value: 'pt', label: 'Português' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'ar', label: 'Arabic' },
]

const SECTIONS: Section[] = [
  /* Account */
  {
    id: 'details',
    tab: 'account',
    label: 'Details',
    lead: 'You will need the following information to call our APIs',
    download: true,
    fields: [
      { kind: 'secret', key: 'customerKey', label: 'Customer key' },
      { kind: 'secret', key: 'apiKey', label: 'Customer API key' },
      { kind: 'secret', key: 'tokenKey', label: 'Customer token key' },
      { kind: 'value', key: 'version', label: 'Version number' },
    ],
  },
  {
    id: 'languages',
    tab: 'account',
    label: 'Languages',
    fields: [
      {
        kind: 'check',
        key: 'localization',
        label: 'Enable localization',
        hint: 'Users choose their language on the sign-in and sign-up pages. Email templates and custom attributes can then use other languages.',
      },
      { kind: 'select', key: 'defaultLanguage', label: 'Select default language', options: LANGUAGES },
    ],
  },
  {
    id: 'preferences',
    tab: 'account',
    label: 'Preferences',
    fields: [
      {
        kind: 'seg',
        key: 'dashboardLook',
        label: 'Look and feel of the end-user dashboard',
        options: [
          { value: 'modern', label: 'New modern look' },
          { value: 'classic', label: 'Old classic look' },
        ],
        tip: 'Switch to the new interface for a refreshed, modern experience.',
      },
    ],
  },
  /* Users */
  {
    id: 'onboarding',
    tab: 'users',
    label: 'User onboarding',
    fields: [
      { kind: 'note', title: 'Allow user to register', body: 'Set in Customization > Sign-in and registration branding > Basic settings.' },
      { kind: 'check', key: 'autoRegistration', label: 'Enable user auto registration', hint: 'System-generated random passwords will be assigned to users automatically.' },
      { kind: 'check', key: 'welcomeEmail', label: 'Enable sending welcome emails after user registration' },
      {
        kind: 'check',
        key: 'activationEmail',
        label: 'Enable sending activation email with password reset link after user registration',
        children: [{ kind: 'number', key: 'activationExpiry', label: 'Activation mail expiry time (in days)', min: 1, max: 30, unit: 'days' }],
      },
      { kind: 'check', key: 'inlineRegistration', label: 'Enable inline registration for users' },
      { kind: 'check', key: 'otpEmail', label: 'Verify user via OTP on email after registration' },
      { kind: 'check', key: 'otpPhone', label: 'Verify user via OTP on phone after registration' },
      { kind: 'check', key: 'skipKba', label: 'Skip alternate sign-in method (KBA) configuration during inline registration' },
      { kind: 'check', key: 'redirectToApp', label: 'Redirect user to SSO app after registration' },
      { kind: 'check', key: 'provisionOnRegister', label: 'Provision user to third-party app on registration' },
      {
        kind: 'check',
        key: 'usernameAlias',
        label: 'Enable username alias',
        hint: 'Allow users to sign in with multiple usernames across applications while tied to a single unique identity.',
      },
    ],
  },
  {
    id: 'reverification',
    tab: 'users',
    label: 'User reverification',
    fields: [
      {
        kind: 'check',
        key: 'reverify',
        label: 'Force user re-verification',
        hint: 'Users re-verify themselves periodically. Accounts that miss the re-verification window are disabled automatically.',
      },
    ],
  },
  {
    id: 'deletion',
    tab: 'users',
    label: 'User deletion',
    fields: [{ kind: 'check', key: 'allowDeletion', label: 'Allow users to request deletion of their accounts' }],
  },
  /* Security */
  {
    id: 'sign-in',
    tab: 'security',
    label: 'Sign-in and sign-out',
    fields: [
      { kind: 'check', key: 'preventConcurrent', label: 'Prevent concurrent sign-ins' },
      { kind: 'check', key: 'changeOnFirst', label: 'Force users to change password on first sign-in' },
      { kind: 'check', key: 'enforce2fa', label: 'Enforce users to set up their 2FA method on first sign-in' },
      {
        kind: 'check',
        key: 'sessionTimeout',
        label: 'Enable session time out',
        hint: 'Overrides the default IdP session time out of 90 minutes with a custom one.',
        /* INFERRED: the live page's session length field was not shown. */
        children: [{ kind: 'number', key: 'sessionMinutes', label: 'Session time out (in minutes)', min: 5, max: 1440, unit: 'min' }],
      },
      {
        kind: 'check',
        key: 'phoneSignIn',
        label: 'Enable sign-in with phone number',
        hint: 'Only when each user has a unique phone number. New users then need a unique phone number.',
      },
      { kind: 'check', key: 'passkey', label: 'Enable sign in with passkey', hint: 'Allow users to sign in using passkeys (FIDO2/WebAuthn).' },
      {
        kind: 'check',
        key: 'sharedSignIn',
        label: 'Enable shared user sign-in for end user dashboard',
        hint: 'Multiple users reach corporate resources and services with a single set of credentials.',
      },
      { kind: 'check', key: 'singleLogout', label: 'Enable single logout' },
      { kind: 'check', key: 'idpsByGroup', label: "Show IdPs based on user groups", hint: "Shows the configured IdPs based on the user's groups." },
      {
        kind: 'check',
        key: 'ntHash',
        label: 'Enable storing NT password hash for RADIUS applications',
        hint: 'Stores the NT password hash after a successful sign-in. Only for MSCHAPv2 or EAP-MSCHAPv2 RADIUS applications without an external RADIUS server.',
      },
      {
        kind: 'check',
        key: 'tacacs',
        label: 'Enable storing encrypted password for TACACS+ CHAP applications',
        hint: 'Stores the encrypted password after a successful sign-in. Only for CHAP authentication on TACACS+ applications.',
      },
    ],
  },
  {
    id: 'reset-password',
    tab: 'security',
    label: 'Reset password',
    fields: [
      {
        kind: 'check',
        key: 'recoverEmail',
        label: 'Enable password recovery via email',
        children: [
          { kind: 'check', key: 'linkRegistered', label: 'Send password reset link to registered email', hint: 'Sends a password reset link to the email address on the account.' },
          { kind: 'check', key: 'otpRegistered', label: 'Send OTP to registered email', hint: 'Sends a one-time passcode to the email address on the account.' },
          { kind: 'check', key: 'linkAlternate', label: 'Send password reset link to alternate email', hint: "Sends a password reset link to the user's alternate email." },
          { kind: 'check', key: 'otpAlternate', label: 'Send OTP to alternate email', hint: "Sends a one-time passcode to the user's alternate email." },
        ],
      },
      { kind: 'check', key: 'recoverPhone', label: 'Enable password recovery via phone' },
      { kind: 'check', key: 'recover2fa', label: 'Enable password recovery via 2FA' },
      { kind: 'password-policy' },
    ],
  },
  {
    id: 'mfa',
    tab: 'security',
    label: 'MFA',
    fields: [
      {
        kind: 'select',
        key: 'otpLength',
        label: 'OTP length',
        options: ['4', '5', '6', '7', '8'].map((n) => ({ value: n, label: n })),
        tip: 'The ideal OTP length is between 4 and 8.',
      },
      { kind: 'number', key: 'otpValidity', label: 'OTP validity (in mins)', min: 5, max: 60, unit: 'min', tip: 'Validity cannot be less than 5 mins.' },
      { kind: 'number', key: 'questionLimit', label: 'Security question limit', min: 3, max: 10, tip: 'Question limit cannot be less than 3.' },
      {
        kind: 'number',
        key: 'questionsToVerify',
        label: 'Number of questions to verify',
        min: 1,
        max: 'questionLimit',
        tip: 'Cannot be more than the security question limit.',
      },
      { kind: 'check', key: 'changeQuestions', label: 'Enable end users to change their questions' },
      { kind: 'check', key: 'adminMfa', label: 'Enable two factor (MFA) at sign-in for additional admin accounts' },
      { kind: 'number', key: 'deviceExpiry', label: 'Device profile expiry time (in days)', min: 1, max: 365, unit: 'days' },
      { kind: 'text', key: 'issuerName', label: 'Mobile app issuer name' },
    ],
  },
  {
    id: 'security-controls',
    tab: 'security',
    label: 'Security controls',
    fields: [
      { kind: 'check', key: 'noAutoSave', label: 'Prevent credentials auto-save', hint: 'Stops the browser from saving passwords.' },
      {
        kind: 'heading',
        label: 'Content-Security-Policy (CSP) directives',
        body: 'Each directive lists the sources the sign-in pages may load that kind of content from.',
      },
      { kind: 'text', key: 'frameAncestors', label: 'Frame ancestors', tip: 'If you set this, your organization may be open to clickjacking attacks.' },
      { kind: 'text', key: 'styleSrc', label: 'Style src' },
      { kind: 'text', key: 'imgSrc', label: 'Img src' },
      { kind: 'text', key: 'scriptSrc', label: 'Script src' },
      { kind: 'text', key: 'fontSrc', label: 'Font src' },
      { kind: 'csp-ref' },
    ],
  },
]

/* Notification has no sub-nav: the one table. */
const NOTIFY_SECTION = { id: 'notification', tab: 'notification' as const, label: 'Notification' }

const fieldWords = (f: Field): string =>
  'label' in f ? `${f.label} ${'hint' in f ? (f.hint ?? '') : ''} ${'tip' in f ? (f.tip ?? '') : ''}` : f.kind === 'note' ? `${f.title} ${f.body}` : f.kind === 'password-policy' ? 'Edit password policy' : f.kind === 'csp-ref' ? 'Source list reference' : ''
const matches = (f: Field, q: string): boolean =>
  fieldWords(f).toLowerCase().includes(q) || (f.kind === 'check' && !!f.children?.some((c) => matches(c, q)))

function validate(v: Record<string, SettingValue>) {
  const errors: Record<string, string> = {}
  if (Number(v.questionsToVerify) > Number(v.questionLimit)) errors.questionsToVerify = 'Cannot be more than the security question limit.'
  if (Number(v.otpValidity) < 5) errors.otpValidity = 'Validity cannot be less than 5 mins.'
  if (Number(v.questionLimit) < 3) errors.questionLimit = 'Question limit cannot be less than 3.'
  if (!String(v.issuerName).trim()) errors.issuerName = 'Enter the issuer name.'
  return errors
}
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
      <div className="badm-ops__form" data-footer-edge>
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

interface FieldCtx {
  values: Record<string, SettingValue>
  set: (key: string, v: SettingValue) => void
  errors: Record<string, string>
  revealed: string[]
  setRevealed: (v: string[]) => void
  copy: (label: string, value: string) => void
}

function SectionView({ section, fields, ctx, path, onDownload }: { section: Section; fields: Field[]; ctx: FieldCtx; path?: string; onDownload: () => void }) {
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

function FieldView({ field: f, ctx }: { field: Field; ctx: FieldCtx }) {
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

function NotifyTable({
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
