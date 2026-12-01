import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'

import { Badge, Button, IconButton, Note, SaveBar, Tabs, Toggle } from '../kit'
import { useLeaveGuard } from '../leave-guard'
import { Picker } from '../picker'
import { Seg } from '../screens/board/Section'
import { PageHead } from '../Shell'
import { shows } from '../rollout'
import { useBrand } from '../store'
import { useConsoleVersion } from '../console/version'
import { firstFocus, focusSetting, isNewVisit } from '../console/settings/arrive'
import { keepsProviders } from '../console/sign-in-pages/brand-arrival'
import { useDefaultSender, writeDefaultSender, type Sender } from '../console/sign-in-pages/stores'
import { FormRow, TextRow } from './FormSlider'
import { channelErrors, channelOf, draftDirty, hasError, switchGateway, type Channel, type Draft } from './providers-errors'
import {
  ADMIN_EMAIL,
  CONTENT_TYPES,
  EMAIL_AUTH,
  ENCRYPTION,
  SMS_AUTH,
  SMS_GATEWAYS,
  WHATSAPP_PLACEHOLDERS,
  WHATSAPP_PROVIDERS,
  providers,
  type EmailServer,
  type Gateway,
  type Pair,
  type Providers,
} from './seed3-custom'
import './admin-custom.css'

/* The Proposed console keeps one default sender for the tenant, set here above the gateway choice. Design only
   (rollout.ts `consoleProposed`), read once. Search finds its rows by data-setting. */
const PROPOSED_PAGES: boolean = shows('consoleProposed')
const SEARCH_TARGETS: boolean = shows('consoleProposed')

/* -----------------------------------------------------------------------------
   Customization > Custom providers (read 26 Nov 2026): the live page's Email, SMS and WhatsApp gateways, each with its
   provider options and the fields each option asks, in the live order. Switch the option and the fields follow.

   The live page's left vertical tabs are the console's line tabs here, and its two radio cards (miniOrange or custom
   gateway) a segmented control. One SaveBar saves all three channels, so an edit survives a tab switch. The secondary
   email server is a switch that adds a second server's fields (the live page's "Add secondary server" tab; its fields
   were not read, so they repeat the primary's).
   -------------------------------------------------------------------------- */

const CHANNELS: { value: Channel; label: string }[] = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'whatsapp', label: 'WhatsApp' },
]

export function CustomProvidersPage() {
  const store = useBrand()
  const root = useRef<HTMLDivElement>(null)
  const savedProviders = providers.use()
  const savedSender = useDefaultSender()
  const [consoleVersion] = useConsoleVersion()
  const proposed = PROPOSED_PAGES && consoleVersion === 'proposed'
  const saved: Draft = { providers: savedProviders, sender: savedSender }
  const [tab, setTab] = useState<Channel>('email')
  const [draft, setDraft] = useState<Draft>(saved)
  const [tried, setTried] = useState<Record<Channel, boolean>>({ email: false, sms: false, whatsapp: false })
  /* The Console switch keeps this page mounted, and a flip changes what the draft covers (the default sender is
     Proposed's), so the flip asks first (Shell.tsx, console/flip-asks.ts) and the draft starts again from what is saved. */
  const [drawnFor, setDrawnFor] = useState(proposed)
  if (drawnFor !== proposed) {
    setDrawnFor(proposed)
    setDraft(saved)
    setTried({ email: false, sms: false, whatsapp: false })
  }
  const dirty = draftDirty(draft, saved, proposed)
  /* A search result names a field (the default sender). A new one opens the tab it is drawn on (an effect below then
     focuses it), so a hit while SMS or WhatsApp shows still lands on its row. */
  const { screen } = store
  const field = screen.name === 'admin' && screen.page === 'custom-providers' ? screen.field : undefined
  const [seen, setSeen] = useState<object>(screen)
  if (isNewVisit(seen, screen)) {
    setSeen(screen)
    const at = proposed ? channelOf(field) : undefined
    if (at) setTab(at)
  }
  const errorsOf = (c: Channel) => channelErrors(draft.providers, c, proposed, draft.sender)
  const errors = errorsOf(tab)
  const show = (k: string) => (tried[tab] ? (errors[k] ?? null) : null)
  const oauth = draft.providers.email.gateway === 'custom' && (draft.providers.email.primary.auth === 'google' || draft.providers.email.primary.auth === 'office365')
  const saveLabel = tab === 'email' && oauth ? 'Save and authorize' : 'Save'
  const setProviders = (p: Partial<Providers>) => setDraft((d) => ({ ...d, providers: { ...d.providers, ...p } }))

  const save = (): boolean => {
    const bad = CHANNELS.map((c) => c.value).find((c) => hasError(errorsOf(c)))
    if (bad) {
      setTried((t) => ({ ...t, [bad]: true }))
      setTab(bad)
      return false
    }
    providers.set(draft.providers)
    if (proposed) writeDefaultSender(draft.sender)
    setTried({ email: false, sms: false, whatsapp: false })
    store.showToast(oauth ? 'Gateways saved and authorized.' : 'Gateways saved.')
    return true
  }
  /* A hit on a field of this page moves it in place and keeps the draft (brand-arrival.ts). */
  useLeaveGuard({ dirty, save, keeps: proposed ? keepsProviders : undefined })

  /* Bring the search result's row into view and focus it, once per navigation. */
  useEffect(() => {
    if (!field) return
    return firstFocus(screen, () => focusSetting(root.current, field))
  }, [field, screen, tab])

  const test = (c: Channel) => {
    if (hasError(errorsOf(c))) {
      setTried((t) => ({ ...t, [c]: true }))
      return
    }
    store.showToast(c === 'email' ? `Test email sent to ${ADMIN_EMAIL}.` : c === 'sms' ? 'Test SMS sent.' : 'Test WhatsApp message sent.')
  }

  const testButton = (c: Channel) => (
    <div className="badm-cus__actions">
      <Button variant="secondary" onClick={() => test(c)}>
        Test configuration
      </Button>
    </div>
  )

  return (
    <div className="bpage badm" ref={root}>
      <PageHead title="Custom providers" />
      <Tabs className="bx-tabs--line badm__tabs" name="Channels" value={tab} onChange={setTab} options={CHANNELS} />
      <div className="badm-cus__split">
        {/* The save bar's buttons end with this column (footer-edge.ts, 15 Oct). */}
        <div className="bmc__fields" data-footer-edge>
          {tab === 'email' && (
            <EmailForm
              draft={draft.providers.email}
              onChange={(email) => setProviders({ email })}
              onGateway={(g) => setDraft((d) => switchGateway(d, g))}
              defaultSender={proposed ? { value: draft.sender, onChange: (sender) => setDraft((d) => ({ ...d, sender })), show } : undefined}
              show={show}
              test={testButton('email')}
            />
          )}
          {tab === 'sms' && <SmsForm draft={draft.providers.sms} onChange={(sms) => setProviders({ sms })} show={show} test={testButton('sms')} />}
          {tab === 'whatsapp' && (
            <WhatsAppForm draft={draft.providers.whatsapp} onChange={(whatsapp) => setProviders({ whatsapp })} show={show} test={testButton('whatsapp')} />
          )}
        </div>
        <aside className="badm-cus__aside">
          {tab === 'email' && draft.providers.email.gateway === 'custom' && (
            <Note title="Firewall">
              If your SMTP or email servers are behind a firewall, open the right ports and allow inbound connections from our IP addresses. Contact us to get them. Use
              Test configuration to test the connection after saving.
            </Note>
          )}
          {tab === 'sms' && draft.providers.sms.gateway === 'custom' && <Note title="Test configuration">Use Test configuration to test the connection before saving.</Note>}
          {tab === 'whatsapp' &&
            (draft.providers.whatsapp.provider === 'http' ? (
              <Note title="Placeholders">
                <ul className="badm-cus__tags">
                  {WHATSAPP_PLACEHOLDERS.map((p) => (
                    <li key={p.tag}>
                      <span className="badm-cus__tag">{p.tag}</span>
                      {p.means}
                    </li>
                  ))}
                </ul>
              </Note>
            ) : (
              <Note title="Built-in providers">
                Configure a built-in WhatsApp provider for OTP delivery: Meta Cloud API, 360dialog or Interakt/BSP. An approved WhatsApp OTP template is required.
              </Note>
            ))}
        </aside>
      </div>
      <SaveBar
        open={dirty}
        onSave={() => void save()}
        saveLabel={saveLabel}
        onDiscard={() => {
          setDraft(saved)
          setTried({ email: false, sms: false, whatsapp: false })
        }}
        discardLabel="Cancel"
      />
    </div>
  )
}

/* --- Shared pieces ------------------------------------------------------------------------------------------------- */

type Show = (k: string) => string | null

function GatewayChoice({ label, value, onChange, custom, xecurify }: { label: string; value: Gateway; onChange: (g: Gateway) => void; custom: string; xecurify: string }) {
  return (
    <FormRow label={label}>
      <Seg
        label={label}
        block
        value={value}
        options={[
          { value: 'xecurify', label: xecurify },
          { value: 'custom', label: custom },
        ]}
        onChange={onChange}
      />
    </FormRow>
  )
}

function Managed({ channel }: { channel: 'email' | 'SMS' }) {
  return (
    <div className="badm-cus__managed">
      <h3>
        miniOrange managed gateway <Badge tone="positive">Active</Badge>
      </h3>
      <p>
        {channel === 'email' ? 'Your emails are' : 'Your SMS messages are'} delivered through miniOrange’s pre-configured {channel} infrastructure. No setup is
        required.
      </p>
    </div>
  )
}

function PickRow({
  label,
  value,
  options,
  onChange,
  required,
  placeholder,
  error,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
  required?: boolean
  placeholder?: string
  error?: string | null
}) {
  return (
    <FormRow label={label} required={required} error={error}>
      <Picker label={label} width="fill" size="md" placeholder={placeholder} value={value || null} options={options} invalid={!!error} onChange={onChange} />
    </FormRow>
  )
}

function Pairs({ label, rows, onChange, add, required, error }: { label: string; rows: Pair[]; onChange: (rows: Pair[]) => void; add: string; required?: boolean; error?: string | null }) {
  const set = (i: number, p: Partial<Pair>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...p } : r)))
  const noun = label.replace(/s$/, '').toLowerCase()
  return (
    <FormRow label={label} required={required} error={error}>
      <div className="badm-cus__pairs">
        {rows.map((r, i) => (
          <div key={i} className="badm-cus__pair">
            <input aria-label={`${label} ${i + 1} key`} placeholder="Key" value={r.key} onChange={(e) => set(i, { key: e.target.value })} />
            <input aria-label={`${label} ${i + 1} value`} placeholder="Value" value={r.value} onChange={(e) => set(i, { value: e.target.value })} />
            <IconButton icon={Trash2} label={`Remove ${noun} ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
          </div>
        ))}
        <span>
          <Button variant="link" icon={Plus} onClick={() => onChange([...rows, { key: '', value: '' }])}>
            {add}
          </Button>
        </span>
      </div>
    </FormRow>
  )
}

/* --- Email --------------------------------------------------------------------------------------------------------- */

/* The default sender, when the Proposed console passes one: its section goes first, above the gateway choice, and
   the primary server then draws no sender rows of its own. */
interface DefaultSenderProps {
  value: Sender
  onChange: (s: Sender) => void
  show: Show
}

function DefaultSender({ value, onChange, show }: DefaultSenderProps) {
  return (
    <section className="badm-cus__section">
      <h2 className="badm-cus__heading">Default sender</h2>
      <TextRow
        label="Sender name"
        required
        tip="Used for authentication emails from every sign-in page that does not set its own."
        dataSetting={SEARCH_TARGETS ? 'defaultSenderName' : undefined}
        value={value.name}
        onChange={(name) => onChange({ ...value, name })}
        error={show('defaultSenderName')}
      />
      <TextRow
        label="Sender email"
        required
        type="email"
        dataSetting={SEARCH_TARGETS ? 'defaultSenderEmail' : undefined}
        value={value.email}
        onChange={(email) => onChange({ ...value, email })}
        error={show('defaultSenderEmail')}
      />
    </section>
  )
}

function EmailForm({
  draft,
  onChange,
  onGateway,
  defaultSender,
  show,
  test,
}: {
  draft: Providers['email']
  onChange: (v: Providers['email']) => void
  onGateway: (g: Gateway) => void
  defaultSender?: DefaultSenderProps
  show: Show
  test: ReactNode
}) {
  const body = (
    <>
      <h2 className="badm-cus__heading">Email gateway configuration</h2>
      <GatewayChoice label="Email gateway" value={draft.gateway} onChange={onGateway} xecurify="Use miniOrange gateway" custom="Use custom gateway" />
      {draft.gateway === 'xecurify' ? (
        <Managed channel="email" />
      ) : (
        <>
          <section className="badm-cus__section">
            <h2 className="badm-cus__heading">Primary email server</h2>
            <ServerFields server={draft.primary} onChange={(primary) => onChange({ ...draft, primary })} show={(k) => show(`p.${k}`)} noSender={!!defaultSender} />
          </section>
          <section className="badm-cus__section">
            <FormRow label="Add secondary server" toggle>
              <Toggle checked={draft.secondaryOn} onChange={(secondaryOn) => onChange({ ...draft, secondaryOn })} label="Add secondary server" />
            </FormRow>
            {draft.secondaryOn && (
              <>
                <h2 className="badm-cus__heading">Secondary email server</h2>
                <ServerFields server={draft.secondary} onChange={(secondary) => onChange({ ...draft, secondary })} show={(k) => show(`s.${k}`)} />
              </>
            )}
          </section>
          {test}
        </>
      )}
    </>
  )
  /* Today's markup stays as it was: the section wraps it only when the Proposed console passes one. */
  return defaultSender ? (
    <>
      <DefaultSender {...defaultSender} />
      {body}
    </>
  ) : (
    body
  )
}

function ServerFields({ server: s, onChange, show, noSender }: { server: EmailServer; onChange: (s: EmailServer) => void; show: Show; noSender?: boolean }) {
  const set = (p: Partial<EmailServer>) => onChange({ ...s, ...p })
  const oauth = s.auth === 'google' || s.auth === 'office365'
  return (
    <>
      <PickRow label="Auth type" value={s.auth} options={EMAIL_AUTH} onChange={(v) => set({ auth: v as EmailServer['auth'] })} />
      {oauth && (
        <>
          <TextRow label="Client ID" required value={s.clientId} onChange={(clientId) => set({ clientId })} error={show('clientId')} />
          <TextRow label="Client secret" required type="password" value={s.clientSecret} onChange={(clientSecret) => set({ clientSecret })} error={show('clientSecret')} />
          {s.auth === 'google' ? (
            <>
              <TextRow label="Scope" value={s.scope} onChange={(scope) => set({ scope })} />
              <TextRow label="Redirect URL" value={s.redirectUrl} onChange={(redirectUrl) => set({ redirectUrl })} />
              <TextRow label="Auth URL" required value={s.authUrl} onChange={(authUrl) => set({ authUrl })} error={show('authUrl')} />
              <TextRow label="Token endpoint" value={s.tokenEndpoint} onChange={(tokenEndpoint) => set({ tokenEndpoint })} />
            </>
          ) : (
            <>
              <TextRow label="Token endpoint" value={s.tokenEndpoint} onChange={(tokenEndpoint) => set({ tokenEndpoint })} />
              <TextRow label="Scope" value={s.scope} onChange={(scope) => set({ scope })} />
            </>
          )}
        </>
      )}
      <TextRow label="Host name" required placeholder="Host name" tip="Hostname or IP address of your SMTP server." value={s.host} onChange={(host) => set({ host })} error={show('host')} />
      <TextRow
        label="Port number"
        required
        tip="Port used by your SMTP server. Common ports are 25, 465 and 587. Avoid port 25 if you can, since many providers limit it."
        value={s.port}
        onChange={(port) => set({ port })}
        error={show('port')}
      />
      {s.auth !== 'none' && <TextRow label="Username" required placeholder="SMTP username" value={s.username} onChange={(username) => set({ username })} error={show('username')} />}
      {s.auth === 'basic' && (
        <TextRow label="Password" required type="password" placeholder="SMTP password" value={s.password} onChange={(password) => set({ password })} error={show('password')} />
      )}
      <PickRow
        label="Encryption type"
        required
        placeholder="Select encryption type"
        value={s.encryption}
        options={ENCRYPTION}
        onChange={(encryption) => set({ encryption })}
        error={show('encryption')}
      />
      {!noSender && <TextRow label="Sender email" required type="email" value={s.senderEmail} onChange={(senderEmail) => set({ senderEmail })} error={show('senderEmail')} />}
      {!noSender && <TextRow label="Sender name" required value={s.senderName} onChange={(senderName) => set({ senderName })} error={show('senderName')} />}
    </>
  )
}

/* --- SMS ----------------------------------------------------------------------------------------------------------- */

function SmsForm({ draft: s, onChange, show, test }: { draft: Providers['sms']; onChange: (v: Providers['sms']) => void; show: Show; test: ReactNode }) {
  const set = (p: Partial<Providers['sms']>) => onChange({ ...s, ...p })
  return (
    <>
      <h2 className="badm-cus__heading">SMS gateway configuration</h2>
      <GatewayChoice label="SMS gateway" value={s.gateway} onChange={(gateway) => set({ gateway })} xecurify="Use miniOrange SMS gateway" custom="Use custom SMS gateway" />
      {s.gateway === 'xecurify' ? (
        <Managed channel="SMS" />
      ) : (
        <>
          <PickRow label="SMS gateways" required value={s.kind} options={SMS_GATEWAYS} onChange={(v) => set({ kind: v as Providers['sms']['kind'] })} />
          <TextRow
            label="Gateway URL"
            required
            tip="The URL your SMS gateway receives messages on."
            placeholder="Enter the SMS gateway URL"
            value={s.url}
            onChange={(url) => set({ url })}
            error={show('url')}
          />
          <FormRow label="Authentication type" required>
            <Seg label="Authentication type" block value={s.auth} options={SMS_AUTH} onChange={(auth) => set({ auth })} />
          </FormRow>
          {s.auth === 'basic' && (
            <>
              <TextRow label="Username" required value={s.username} onChange={(username) => set({ username })} error={show('username')} />
              <TextRow label="Password" required type="password" value={s.password} onChange={(password) => set({ password })} error={show('password')} />
            </>
          )}
          {s.auth === 'header' && (
            <>
              <TextRow label="Header key" required value={s.headerKey} onChange={(headerKey) => set({ headerKey })} error={show('headerKey')} />
              <TextRow label="Header value" required type="password" value={s.headerValue} onChange={(headerValue) => set({ headerValue })} error={show('headerValue')} />
            </>
          )}
          {s.kind === 'post' && (
            <PickRow label="Content-type" value={s.contentType} options={CONTENT_TYPES.map((c) => ({ value: c, label: c }))} onChange={(contentType) => set({ contentType })} />
          )}
          {s.kind !== 'get' && <Pairs label="Post fields" required rows={s.postFields} onChange={(postFields) => set({ postFields })} add="Add post field" error={show('postFields')} />}
          {test}
        </>
      )}
    </>
  )
}

/* --- WhatsApp ------------------------------------------------------------------------------------------------------ */

function WhatsAppForm({ draft: w, onChange, show, test }: { draft: Providers['whatsapp']; onChange: (v: Providers['whatsapp']) => void; show: Show; test: ReactNode }) {
  const set = (p: Partial<Providers['whatsapp']>) => onChange({ ...w, ...p })
  const bodyId = useId()
  return (
    <>
      <h2 className="badm-cus__heading">WhatsApp gateway configuration</h2>
      <PickRow label="WhatsApp provider" required value={w.provider} options={WHATSAPP_PROVIDERS} onChange={(v) => set({ provider: v as Providers['whatsapp']['provider'] })} />
      {w.provider === 'meta' && (
        <>
          <TextRow label="Phone number ID" required value={w.phoneNumberId} onChange={(phoneNumberId) => set({ phoneNumberId })} error={show('phoneNumberId')} />
          <TextRow label="Permanent access token" required type="password" value={w.accessToken} onChange={(accessToken) => set({ accessToken })} error={show('accessToken')} />
        </>
      )}
      {w.provider === '360dialog' && (
        <>
          <TextRow label="API key" required type="password" value={w.apiKey} onChange={(apiKey) => set({ apiKey })} error={show('apiKey')} />
          <TextRow
            label="Namespace"
            required
            tip="Required by 360dialog. Find it in your WABA template settings: the namespace used when sending templates."
            value={w.namespace}
            onChange={(namespace) => set({ namespace })}
            error={show('namespace')}
          />
        </>
      )}
      {w.provider === 'interakt' && (
        <TextRow label="BSP authorization token" required type="password" value={w.bspToken} onChange={(bspToken) => set({ bspToken })} error={show('bspToken')} />
      )}
      {w.provider !== 'http' ? (
        <>
          <TextRow label="Template name" required value={w.templateName} onChange={(templateName) => set({ templateName })} error={show('templateName')} />
          <TextRow label="Language code" required placeholder="en" value={w.languageCode} onChange={(languageCode) => set({ languageCode })} error={show('languageCode')} />
        </>
      ) : (
        <>
          <TextRow label="API endpoint URL" required value={w.endpoint} onChange={(endpoint) => set({ endpoint })} error={show('endpoint')} />
          <FormRow label="HTTP method" required>
            <Seg
              label="HTTP method"
              block
              value={w.method}
              options={[
                { value: 'GET', label: 'GET' },
                { value: 'POST', label: 'POST' },
              ]}
              onChange={(method) => set({ method })}
            />
          </FormRow>
          <PickRow label="Body content type" required value={w.bodyType} options={CONTENT_TYPES.slice(0, 2).map((c) => ({ value: c, label: c }))} onChange={(bodyType) => set({ bodyType })} />
          <Pairs label="Headers" rows={w.headers} onChange={(headers) => set({ headers })} add="Add header" />
          <FormRow label="Request body (JSON)" htmlFor={bodyId} error={show('body')}>
            <div className="badm-cus__textarea">
              <textarea id={bodyId} rows={7} value={w.body} aria-invalid={show('body') ? true : undefined} onChange={(e) => set({ body: e.target.value })} />
            </div>
          </FormRow>
        </>
      )}
      {test}
    </>
  )
}
