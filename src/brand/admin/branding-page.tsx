import { Fragment, useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { Copy, Palette, Pencil, Plus, Trash2, Upload } from 'lucide-react'

import { Badge, Button, IconButton, Note, SaveBar, Tabs, Toggle } from '../kit'
import { useLeaveGuard } from '../leave-guard'
import { useOrganisation } from '../organisation'
import { Picker } from '../picker'
import { shows } from '../rollout'
import { Seg } from '../screens/board/Section'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { useConsoleVersion } from '../console/version'
import { firstFocus, focusSetting, isNewVisit, spendFocus } from '../console/settings/arrive'
import { keepsBrand } from '../console/sign-in-pages/brand-arrival'
import { LABEL_ERROR, MAIL, extrasToSave, proposedErrors } from '../console/sign-in-pages/page-errors'
import { REGISTRATION_FIELDS } from '../console/sign-in-pages/fields'
import { senderFor, useDefaultSender, usePageExtras, writePageExtras, type Mode, type Onboarding, type PageExtras } from '../console/sign-in-pages/stores'
import { AdminList } from './AdminList'
import { FormRow, FormSlider, TextRow } from './FormSlider'
import { editDelete, useDelete } from './list-actions'
import { BRAND_NAME_MAX, blankBrand, brands, providers, type Brand, type BrandLabels } from './seed3-custom'
import './admin-custom.css'

/* -----------------------------------------------------------------------------
   Customization > Login and registration branding (read 26 Nov 2026): the Brands list, Create brand, and the brand
   editor's five tabs, Theme · Labels · Domains · Endpoints · Settings, in the live console's fields and order.

   The editor is a settings page: the form in the left half, the SaveBar's Cancel and Save ending with it, and a small
   sign-in page preview in the right half (the live Theme tab's own preview, here on every tab it reads from). The
   live footer's Back and Next step through the tabs; here the tabs do that, so the footer stays two buttons (23 Oct).
   The live page's first-run "New feature" dialog and tour are left out.
   -------------------------------------------------------------------------- */

const HEX = /^#[0-9a-f]{6}$/i
const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i

/* The Proposed console: Registration moves onto the sign-in page, and a page can use the tenant's email sender and
   dashboard heading or its own. Design only (rollout.ts `consoleProposed`), read once. */
const PROPOSED_PAGES: boolean = shows('consoleProposed')

/* Search (Ctrl+K) finds a row by its data-setting key; only the lines that see the Proposed console carry it. */
const SEARCH_TARGETS: boolean = shows('consoleProposed')

/** The tabs a search result can open the editor on. */
const isTab = (v: string | undefined): v is Tab => !!v && PROPOSED_TABS.some((t) => t.value === v)

export function BrandingPage() {
  const { screen } = useBrand()
  const [consoleVersion] = useConsoleVersion()
  const [open, setOpen] = useState<string | null>(null)
  /* A search result names a brand, a tab and a field (`brand: 'default'` is the default brand). The editor is keyed by
     brand, so a hit on the brand already open moves it in place (BrandEditor) and keeps its draft; a hit on another brand
     opens that one on the hit's tab, after the leave guard has asked. The field is the route's, which the editor reads. */
  const [arrivalTab, setArrivalTab] = useState<Tab>()
  const [seen, setSeen] = useState<object>()
  const rows = brands.use()
  if (isNewVisit(seen, screen)) {
    setSeen(screen)
    if (PROPOSED_PAGES && consoleVersion === 'proposed' && screen.name === 'admin' && screen.page === 'branding' && screen.brand) {
      const hit = screen.brand === 'default' ? (rows.find((b) => b.isDefault) ?? rows[0]) : rows.find((b) => b.id === screen.brand)
      if (hit) {
        setOpen(hit.id)
        setArrivalTab(isTab(screen.tab) ? screen.tab : undefined)
      }
    }
  }
  /* Back to the list, or a brand opened from it: the last hit's tab and field are spent, so the next editor starts on
     Theme with focus left alone. */
  const openFromList = (id: string) => {
    setArrivalTab(undefined)
    spendFocus(screen)
    setOpen(id)
  }
  const back = () => {
    setArrivalTab(undefined)
    spendFocus(screen)
    setOpen(null)
  }
  const brand = open ? rows.find((b) => b.id === open) : undefined
  if (brand) return <BrandEditor key={brand.id} brand={brand} onBack={back} initialTab={arrivalTab} />
  return <BrandList onOpen={openFromList} />
}

/* --- The list ------------------------------------------------------------------------------------------------------ */

function LogoTile({ brand }: { brand: Pick<Brand, 'logo' | 'name'> }) {
  return (
    <span className="badm-cus__logo" aria-hidden>
      {brand.logo?.url ? <img src={brand.logo.url} alt="" /> : brand.name.slice(0, 2).toUpperCase()}
    </span>
  )
}

function Swatch({ hex }: { hex: string }) {
  return (
    <span className="badm-cus__swatch">
      <span className="badm-cus__chip" style={{ '--badm-cus-chip': hex } as CSSProperties} aria-hidden />
      {hex.toUpperCase()}
    </span>
  )
}

function BrandList({ onOpen }: { onOpen: (id: string) => void }) {
  const store = useBrand()
  const rows = brands.use()
  const [creating, setCreating] = useState(false)
  const del = useDelete(brands, (b) => b.name, 'brand')

  return (
    <AdminList
      table="brands"
      title="Brands"
      caption="Manage your brands, colors and identities."
      rows={rows}
      noun="brands"
      name={(b) => b.name}
      search={{ placeholder: 'Search by brand name', text: (b) => b.name }}
      columns={[
        {
          id: 'name',
          label: 'Brand name',
          sort: (a, b) => a.name.localeCompare(b.name),
          cell: (b) => (
            <span className="badm-cus__name">
              <button type="button" className="btable__link" onClick={() => onOpen(b.id)}>
                {b.name}
              </button>
              {b.isDefault && <Badge tone="positive">Default</Badge>}
            </span>
          ),
        },
        {
          id: 'logo',
          label: 'Logo',
          cell: (b) => (
            <span className="badm-cus__name">
              <LogoTile brand={b} />
              <span className="u-muted">{b.logo?.file ?? '—'}</span>
            </span>
          ),
        },
        { id: 'primary', label: 'Primary color', cell: (b) => <Swatch hex={b.primary} /> },
      ]}
      menu={(b) => editDelete(Pencil, Trash2, { remove: !b.isDefault })}
      onMenu={(b, id) => (id === 'edit' ? onOpen(b.id) : del.ask(b))}
      add={{ label: 'Add brand', run: () => setCreating(true) }}
      empty={{ icon: Palette, title: 'No brands yet' }}
    >
      <CreateBrand
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(b) => {
          setCreating(false)
          store.showToast(`${b.name} created.`)
          onOpen(b.id)
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

function brandNameError(name: string, id?: string): string | null {
  const n = name.trim()
  if (!n) return 'Enter a branding name.'
  if (n.length > BRAND_NAME_MAX) return `Use ${BRAND_NAME_MAX} characters or fewer.`
  if (brands.all().some((b) => b.id !== id && b.name.trim().toLowerCase() === n.toLowerCase())) return 'A brand with this name already exists.'
  return null
}

function CreateBrand({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (b: Brand) => void }) {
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
  const error = brandNameError(name)
  const save = (): boolean => {
    if (error) {
      setTried(true)
      return false
    }
    onCreated(brands.add(blankBrand(name.trim())))
    return true
  }
  return (
    <FormSlider open={open} title="Create brand" dirty={name !== ''} onClose={onClose} onSave={save} saveLabel="Create">
      <NameRow value={name} onChange={setName} error={tried ? error : null} />
    </FormSlider>
  )
}

/** Branding name with its counter, the live field's 0/50. */
function NameRow({ value, onChange, error, tip }: { value: string; onChange: (v: string) => void; error: string | null; tip?: string }) {
  const id = useId()
  return (
    <FormRow label="Branding name" htmlFor={id} required tip={tip} error={error}>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={BRAND_NAME_MAX}
        placeholder="Enter branding name"
        aria-invalid={error ? true : undefined}
        aria-required
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="badm-cus__count" aria-live="polite">
        {value.length}/{BRAND_NAME_MAX}
      </p>
    </FormRow>
  )
}

/* --- The editor ---------------------------------------------------------------------------------------------------- */

type Tab = 'theme' | 'labels' | 'registration' | 'domains' | 'endpoints' | 'settings'
const TABS: { value: Tab; label: string }[] = [
  { value: 'theme', label: 'Theme' },
  { value: 'labels', label: 'Labels' },
  { value: 'domains', label: 'Domains' },
  { value: 'endpoints', label: 'Endpoints' },
  { value: 'settings', label: 'Settings' },
]
const PROPOSED_TABS: { value: Tab; label: string }[] = [...TABS.slice(0, 2), { value: 'registration', label: 'Registration' }, ...TABS.slice(2)]

function brandErrors(d: Brand) {
  return {
    primary: !HEX.test(d.primary) ? 'Enter a color as #RRGGBB.' : null,
    background: !HEX.test(d.background) ? 'Enter a color as #RRGGBB.' : null,
    signInHeading: !d.labels.signInHeading.trim() ? LABEL_ERROR : null,
    forgotHeading: !d.labels.forgotHeading.trim() ? LABEL_ERROR : null,
    passwordChangedText: !d.labels.passwordChangedText.trim() ? LABEL_ERROR : null,
    idpTitle: !d.labels.idpTitle.trim() ? LABEL_ERROR : null,
    appsHeader: !d.labels.appsHeader.trim() ? LABEL_ERROR : null,
    orgName: !d.orgName.trim() ? 'Enter an organization name.' : !/^[a-z0-9-]+$/i.test(d.orgName.trim()) ? 'Use letters, numbers and hyphens only.' : null,
    name: brandNameError(d.name, d.id),
    senderEmail: d.senderEmail.trim() && !MAIL.test(d.senderEmail.trim()) ? 'Enter a valid email address.' : null,
  }
}
type ErrorKey = keyof ReturnType<typeof brandErrors> | 'senderName' | 'activationExpiry'
const TAB_OF: Record<ErrorKey, Tab> = {
  senderName: 'settings',
  activationExpiry: 'registration',
  primary: 'theme',
  background: 'theme',
  signInHeading: 'labels',
  forgotHeading: 'labels',
  passwordChangedText: 'labels',
  idpTitle: 'labels',
  appsHeader: 'labels',
  orgName: 'domains',
  name: 'settings',
  senderEmail: 'settings',
}

export function BrandEditor({ brand, onBack, initialTab }: { brand: Brand; onBack: () => void; initialTab?: Tab }) {
  const store = useBrand()
  const root = useRef<HTMLDivElement>(null)
  const [consoleVersion] = useConsoleVersion()
  const proposed = PROPOSED_PAGES && consoleVersion === 'proposed'
  const tabs = proposed ? PROPOSED_TABS : TABS
  const stored = usePageExtras(brand.id)
  const defaultSender = useDefaultSender()
  const org = useOrganisation()
  const gateway = providers.use().email.gateway
  const [tab, setTab] = useState<Tab>(initialTab ?? 'theme')
  /* The tab drawn: one this console offers, else Theme (Registration is Proposed's, and the Console switch keeps the
     editor mounted). */
  const shown: Tab = tabs.some((t) => t.value === tab) ? tab : 'theme'
  /* A search hit on this brand while it is open (the guard's `keeps`): move to its tab in place, draft kept. */
  const { screen } = store
  const [seen, setSeen] = useState<object>(screen)
  if (isNewVisit(seen, screen)) {
    setSeen(screen)
    if (proposed && keepsBrand(brand, screen) && screen.name === 'admin' && isTab(screen.tab)) setTab(screen.tab)
  }
  const [draft, setDraft] = useState<Brand>(brand)
  const [extras, setExtras] = useState<PageExtras>(stored)
  const [tried, setTried] = useState(false)
  /* A flip changes what the draft covers (the page's Proposed values), so the Console switch asks first (Shell.tsx,
     console/flip-asks.ts) and the draft starts again from what is saved. */
  const [drawnFor, setDrawnFor] = useState(proposed)
  if (drawnFor !== proposed) {
    setDrawnFor(proposed)
    setDraft(brand)
    setExtras(stored)
    setTried(false)
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(brand) || (proposed && JSON.stringify(extras) !== JSON.stringify(stored))
  const errors: Record<ErrorKey, string | null> = {
    ...brandErrors(draft),
    senderName: null,
    activationExpiry: null,
    ...(proposed ? nulled(proposedErrors({ brand: draft, extras })) : {}),
  }
  const show = (k: ErrorKey) => (tried ? errors[k] : null)
  const set = (p: Partial<Brand>) => setDraft((d) => ({ ...d, ...p }))
  const setLabel = (k: keyof BrandLabels, v: string) => setDraft((d) => ({ ...d, labels: { ...d.labels, [k]: v } }))
  const setExtra = (p: Partial<PageExtras>) => setExtras((x) => ({ ...x, ...p }))
  const setOnboarding = (p: Partial<Onboarding>) => setExtras((x) => ({ ...x, onboarding: { ...x.onboarding, ...p } }))
  const sender = senderFor(draft, extras, defaultSender)

  const save = (): boolean => {
    const first = (Object.keys(errors) as ErrorKey[]).find((k) => errors[k])
    if (first) {
      setTried(true)
      setTab(TAB_OF[first])
      return false
    }
    const clean = { ...draft, name: draft.name.trim(), orgName: draft.orgName.trim(), primary: draft.primary.toUpperCase(), background: draft.background.toUpperCase() }
    brands.update(clean)
    if (proposed) {
      const kept = extrasToSave(extras, stored)
      writePageExtras(brand.id, kept)
      setExtras(kept)
    }
    setDraft(clean)
    setTried(false)
    store.showToast(`${clean.name} saved.`)
    return true
  }
  const confirmLeave = useLeaveGuard({ dirty, save, keeps: proposed ? (to) => keepsBrand(brand, to) : undefined })

  /* A search result on this brand names a field: bring its row into view and focus it, once per navigation (arrive.ts). */
  const field = screen.name === 'admin' && keepsBrand(brand, screen) ? screen.field : undefined
  useEffect(() => {
    if (!field) return
    return firstFocus(screen, () => focusSetting(root.current, field))
  }, [field, screen, shown])

  return (
    <div className="bpage badm" ref={root}>
      <PageHead
        title={brand.name}
        caption="Customize the look and feel of your sign-in, sign-up and password reset pages to match your brand."
        crumb={{ label: 'Brands', onClick: () => confirmLeave(onBack) }}
      />
      <Tabs className="bx-tabs--line badm__tabs" name="Brand configuration" value={shown} onChange={setTab} options={tabs} />
      <div className="badm-cus__split">
        {/* The save bar's buttons end with this column (footer-edge.ts, 15 Oct). */}
        <div className="bmc__fields" data-footer-edge>
          {shown === 'theme' && (
            <>
              <FileRow label="Upload logo" value={draft.logo} onChange={(logo) => set({ logo })} />
              <FileRow label="Upload favicon" value={draft.favicon} onChange={(favicon) => set({ favicon })} accept="image/*,.ico" />
              <ColorRow label="Primary color" tip="Define a color that will be applied on buttons." value={draft.primary} onChange={(primary) => set({ primary })} error={show('primary')} />
              <ColorRow
                label="Background color"
                tip="Define a color that will be applied on sign-in screen box background."
                value={draft.background}
                onChange={(background) => set({ background })}
                error={show('background')}
              />
            </>
          )}

          {shown === 'labels' && (
            <>
              <TextRow label="Sign-in page heading" required value={draft.labels.signInHeading} onChange={(v) => setLabel('signInHeading', v)} error={show('signInHeading')} />
              <TextRow label="Forgot password page heading" required value={draft.labels.forgotHeading} onChange={(v) => setLabel('forgotHeading', v)} error={show('forgotHeading')} />
              <TextRow
                label="Password changed redirect URL text"
                required
                value={draft.labels.passwordChangedText}
                onChange={(v) => setLabel('passwordChangedText', v)}
                error={show('passwordChangedText')}
              />
              <section className="badm-cus__section">
                <h2 className="badm-cus__heading">Select IdP page customizations</h2>
                <TextRow label="Title heading" required value={draft.labels.idpTitle} onChange={(v) => setLabel('idpTitle', v)} error={show('idpTitle')} />
              </section>
              <section className="badm-cus__section">
                <h2 className="badm-cus__heading">User dashboard header text</h2>
                {proposed ? (
                  <>
                    {!draft.isDefault && <ModeChoice label="Heading" noun="heading" value={extras.headingMode} onChange={(headingMode) => setExtra({ headingMode })} />}
                    {!draft.isDefault && extras.headingMode === 'own' ? (
                      <TextRow label="Cloud apps section header text" required value={draft.labels.appsHeader} onChange={(v) => setLabel('appsHeader', v)} error={show('appsHeader')} />
                    ) : (
                      <>
                        <TextRow label="Cloud apps section header text" readOnly value={org.dashboard.heading} onChange={() => {}} />
                        <Button variant="link" onClick={() => confirmLeave(() => store.go({ name: 'org-dashboard', field: 'dashboardHeading' }))}>
                          Change the default heading
                        </Button>
                      </>
                    )}
                  </>
                ) : (
                  <TextRow label="Cloud apps section header text" required value={draft.labels.appsHeader} onChange={(v) => setLabel('appsHeader', v)} error={show('appsHeader')} />
                )}
              </section>
            </>
          )}

          {shown === 'registration' && (
            <RegistrationTab
              allowRegister={draft.allowRegister}
              onAllowRegister={(allowRegister) => set({ allowRegister })}
              extras={extras}
              onIdps={(idpsByGroup) => setExtra({ idpsByGroup })}
              onOnboarding={setOnboarding}
              expiryError={show('activationExpiry')}
            />
          )}

          {shown === 'domains' && <DomainsTab draft={draft} set={set} orgError={show('orgName')} />}

          {shown === 'endpoints' && (
            <>
              <TextRow label="Sign-in URL" value={draft.endpoints.signIn} onChange={(signIn) => set({ endpoints: { ...draft.endpoints, signIn } })} />
              <TextRow label="Sign-up URL" value={draft.endpoints.signUp} onChange={(signUp) => set({ endpoints: { ...draft.endpoints, signUp } })} />
              <TextRow label="Forgot password URL" value={draft.endpoints.forgot} onChange={(forgot) => set({ endpoints: { ...draft.endpoints, forgot } })} />
              <TextRow
                label="Password changed success URL"
                value={draft.endpoints.passwordChanged}
                onChange={(passwordChanged) => set({ endpoints: { ...draft.endpoints, passwordChanged } })}
              />
            </>
          )}

          {shown === 'settings' && (
            <>
              <section className="badm-cus__section">
                <h2 className="badm-cus__heading">Basic options</h2>
                <NameRow value={draft.name} onChange={(name) => set({ name })} error={show('name')} tip="A unique name used to identify this brand." />
                <FormRow label="Show “Forgot password” link to users" toggle tip="Controls whether the forgot password option is visible on the sign-in page.">
                  <Toggle checked={draft.showForgot} onChange={(showForgot) => set({ showForgot })} label="Show “Forgot password” link to users" />
                </FormRow>
                {!proposed && (
                  <FormRow label="Allow users to register" toggle tip="Enables self-service user registration through the sign-up page.">
                    <Toggle checked={draft.allowRegister} onChange={(allowRegister) => set({ allowRegister })} label="Allow users to register" />
                  </FormRow>
                )}
              </section>
              <section className="badm-cus__section">
                <h2 className="badm-cus__heading">Email options</h2>
                {proposed ? (
                  <>
                    {!draft.isDefault && <ModeChoice label="Sender" noun="sender" value={extras.senderMode} onChange={(senderMode) => setExtra({ senderMode })} />}
                    {sender.source === 'default' ? (
                      <>
                        <TextRow label="Sender name" readOnly value={sender.name} onChange={() => {}} />
                        <TextRow label="Sender email" type="email" readOnly value={sender.email} onChange={() => {}} />
                        <Button variant="link" onClick={() => confirmLeave(() => store.go({ name: 'admin', page: 'custom-providers', field: 'defaultSenderName' }))}>
                          Change the default sender
                        </Button>
                      </>
                    ) : (
                      <>
                        <TextRow
                          label="Sender name"
                          required
                          placeholder="Enter sender name"
                          tip="The name that will appear in the “From” field of authentication emails."
                          value={draft.senderName}
                          onChange={(senderName) => set({ senderName })}
                          error={show('senderName')}
                        />
                        <TextRow
                          label="Sender email"
                          type="email"
                          required
                          placeholder="Enter sender email"
                          tip={gateway === 'custom' ? 'Your email server must be allowed to send from this address.' : 'The email address that will be used to send authentication emails.'}
                          value={draft.senderEmail}
                          onChange={(senderEmail) => set({ senderEmail })}
                          error={show('senderEmail')}
                        />
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <TextRow
                      label="Sender name"
                      placeholder="Enter sender name"
                      tip="The name that will appear in the “From” field of authentication emails."
                      value={draft.senderName}
                      onChange={(senderName) => set({ senderName })}
                    />
                    <TextRow
                      label="Sender email"
                      type="email"
                      placeholder="Enter sender email"
                      tip="The email address that will be used to send authentication emails."
                      value={draft.senderEmail}
                      onChange={(senderEmail) => set({ senderEmail })}
                      error={show('senderEmail')}
                    />
                  </>
                )}
              </section>
            </>
          )}
        </div>

        <aside className="badm-cus__aside">
          {shown === 'domains' ? (
            <Note title="DNS records">
              To enable a custom domain, update the required DNS records with your domain registrar or DNS provider. Then share your SSL certificate and private key with
              support.
            </Note>
          ) : shown === 'endpoints' ? null : (
            <BrandPreview brand={draft} />
          )}
        </aside>
      </div>
      <SaveBar
        open={dirty}
        onSave={() => void save()}
        saveLabel="Save"
        onDiscard={() => {
          setDraft(brand)
          setExtras(stored)
          setTried(false)
        }}
        discardLabel="Cancel"
      />
    </div>
  )
}

/** The Proposed errors in the editor's null-or-text shape. */
function nulled(e: ReturnType<typeof proposedErrors>) {
  return {
    senderName: e.senderName ?? null,
    senderEmail: e.senderEmail ?? null,
    appsHeader: e.appsHeader ?? null,
    activationExpiry: e.activationExpiry ?? null,
  }
}

/** The page uses the tenant's value or its own. */
function ModeChoice({ label, noun, value, onChange }: { label: string; noun: 'sender' | 'heading'; value: Mode; onChange: (m: Mode) => void }) {
  return (
    <FormRow label={label}>
      <Seg
        label={label}
        block
        value={value}
        options={[
          { value: 'default', label: `Use the default ${noun}` },
          { value: 'own', label: `Use own ${noun}` },
        ]}
        onChange={onChange}
      />
    </FormRow>
  )
}

const ONBOARDING_TIPS: Partial<Record<string, string>> = {
  autoRegistration: 'System-generated random passwords are assigned to users automatically.',
  usernameAlias: 'In beta. Lets users sign in with several usernames across applications, tied to one identity.',
}

/** Registration and user onboarding, moved here from Settings and the tenant's General settings. */
function RegistrationTab({
  allowRegister,
  onAllowRegister,
  extras,
  onIdps,
  onOnboarding,
  expiryError,
}: {
  allowRegister: boolean
  onAllowRegister: (v: boolean) => void
  extras: PageExtras
  onIdps: (v: boolean) => void
  onOnboarding: (p: Partial<Onboarding>) => void
  expiryError: string | null
}) {
  const label = (key: string) => REGISTRATION_FIELDS.find((f) => f.key === key)?.label ?? key
  const target = (key: string) => (SEARCH_TARGETS ? key : undefined)
  const onboarding = REGISTRATION_FIELDS.slice(2).filter((f) => f.key !== 'activationExpiry')
  return (
    <>
      <section className="badm-cus__section">
        <h2 className="badm-cus__heading">Registration</h2>
        <FormRow label={label('allowRegister')} toggle tip="Enables self-service user registration through the sign-up page." dataSetting={target('allowRegister')}>
          <Toggle checked={allowRegister} onChange={onAllowRegister} label={label('allowRegister')} />
        </FormRow>
        <FormRow label={label('idpsByGroup')} toggle dataSetting={target('idpsByGroup')}>
          <Toggle checked={extras.idpsByGroup} onChange={onIdps} label={label('idpsByGroup')} />
        </FormRow>
      </section>
      <section className="badm-cus__section">
        <h2 className="badm-cus__heading">User onboarding</h2>
        {onboarding.map((f) => {
          const key = f.key as keyof Onboarding
          return (
            <Fragment key={f.key}>
              <FormRow label={f.label} toggle tip={ONBOARDING_TIPS[f.key]} dataSetting={target(f.key)}>
                <Toggle checked={Boolean(extras.onboarding[key])} onChange={(v) => onOnboarding({ [key]: v })} label={f.label} />
              </FormRow>
              {key === 'activationEmail' && extras.onboarding.activationEmail && (
                <TextRow
                  label={label('activationExpiry')}
                  dataSetting={target('activationExpiry')}
                  type="number"
                  value={Number.isNaN(extras.onboarding.activationExpiry) ? '' : String(extras.onboarding.activationExpiry)}
                  onChange={(v) => onOnboarding({ activationExpiry: v.trim() === '' ? Number.NaN : Number(v) })}
                  error={expiryError}
                />
              )}
            </Fragment>
          )
        })}
      </section>
    </>
  )
}

/* --- Fields -------------------------------------------------------------------------------------------------------- */

function FileRow({ label, value, onChange, accept = 'image/*' }: { label: string; value: Brand['logo']; onChange: (v: Brand['logo']) => void; accept?: string }) {
  const input = useRef<HTMLInputElement | null>(null)
  return (
    <FormRow label={label}>
      <div className="badm-cus__file">
        <input
          ref={input}
          type="file"
          accept={accept}
          aria-label={label}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            const reader = new FileReader()
            reader.onload = () => onChange({ file: file.name, url: typeof reader.result === 'string' ? reader.result : undefined })
            reader.readAsDataURL(file)
          }}
        />
        {value ? (
          <>
            <span>File: {value.file}</span>
            <Button size="sm" icon={Trash2} onClick={() => onChange(null)}>
              Remove file
            </Button>
          </>
        ) : (
          <Button size="sm" icon={Upload} onClick={() => input.current?.click()}>
            {label}
          </Button>
        )}
      </div>
    </FormRow>
  )
}

function ColorRow({ label, tip, value, onChange, error }: { label: string; tip: string; value: string; onChange: (v: string) => void; error: string | null }) {
  const id = useId()
  return (
    <FormRow label={label} htmlFor={id} required tip={tip} error={error}>
      <div className="badm-cus__color">
        <input type="color" aria-label={`${label} picker`} value={HEX.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        <input id={id} type="text" value={value} aria-invalid={error ? true : undefined} aria-required onChange={(e) => onChange(e.target.value.trim())} />
      </div>
    </FormRow>
  )
}

function DomainsTab({ draft, set, orgError }: { draft: Brand; set: (p: Partial<Brand>) => void; orgError: string | null }) {
  const store = useBrand()
  const [domain, setDomain] = useState('')
  const [domainError, setDomainError] = useState<string | null>(null)
  const inputId = useId()
  const host = `${draft.orgName.trim() || 'org'}.xecurify.com`

  const add = () => {
    const d = domain.trim().toLowerCase()
    const problem = !DOMAIN.test(d) ? 'Enter a domain such as org.example.com.' : draft.customDomains.includes(d) ? 'This domain is already added.' : null
    setDomainError(problem)
    if (problem) return
    set({ customDomains: [...draft.customDomains, d] })
    setDomain('')
  }

  return (
    <>
      <TextRow
        label="Organization name"
        required
        placeholder="Enter organization name"
        tip="Used to generate your tenant access URL: “org” gives org.xecurify.com."
        value={draft.orgName}
        onChange={(orgName) => set({ orgName })}
        error={orgError}
      />
      <FormRow label="Default domain">
        <div className="badm-cus__copy badm-cus__readonly">
          <input type="text" readOnly value={host} aria-label="Default domain" />
          <IconButton
            icon={Copy}
            label="Copy default domain"
            onClick={() => {
              void navigator.clipboard?.writeText(host).catch(() => {})
              store.showToast('Default domain copied.')
            }}
          />
        </div>
      </FormRow>
      <FormRow label="Custom domains" htmlFor={inputId} tip="These domains work alongside the default miniOrange tenant domain." error={domainError}>
        <div className="badm-cus__pairs">
          {draft.customDomains.length > 0 && (
            <ul className="badm-cus__list">
              {draft.customDomains.map((d) => (
                <li key={d} className="badm-cus__item">
                  {d}
                  <IconButton icon={Trash2} label={`Remove ${d}`} onClick={() => set({ customDomains: draft.customDomains.filter((x) => x !== d) })} />
                </li>
              ))}
            </ul>
          )}
          <input
            id={inputId}
            type="text"
            value={domain}
            placeholder="org.example.com"
            aria-invalid={domainError ? true : undefined}
            onChange={(e) => {
              setDomain(e.target.value)
              setDomainError(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
          />
          <span>
            <Button variant="link" icon={Plus} onClick={add}>
              Add domain
            </Button>
          </span>
        </div>
      </FormRow>
    </>
  )
}

/* --- The preview --------------------------------------------------------------------------------------------------- */

type PreviewPage = 'sign-in' | 'sign-up' | 'forgot'
const PREVIEW_PAGES: { value: PreviewPage; label: string }[] = [
  { value: 'sign-in', label: 'Sign-in page' },
  { value: 'sign-up', label: 'Sign-up page' },
  { value: 'forgot', label: 'Forgot password page' },
]

function BrandPreview({ brand }: { brand: Brand }) {
  const [page, setPage] = useState<PreviewPage>('sign-in')
  const primary = HEX.test(brand.primary) ? brand.primary : 'var(--brand)'
  const bg = HEX.test(brand.background) ? brand.background : 'var(--surface-raised)'
  const heading = page === 'sign-in' ? brand.labels.signInHeading : page === 'forgot' ? brand.labels.forgotHeading : 'Create your account'
  return (
    <div className="badm-cus__preview">
      <FormRow label="Preview">
        <Picker label="Preview" width="fill" size="md" value={page} options={PREVIEW_PAGES} onChange={(v) => setPage(v as PreviewPage)} />
      </FormRow>
      <div className="badm-cus__stage" aria-label={`${PREVIEW_PAGES.find((p) => p.value === page)?.label} preview`} role="img">
        <div className="badm-cus__card" style={{ '--badm-cus-bg': bg, '--badm-cus-primary': primary } as CSSProperties}>
          <LogoTile brand={brand} />
          <h4>{heading}</h4>
          {page === 'sign-up' ? (
            <>
              <span className="badm-cus__fake">Enter your email</span>
              <span className="badm-cus__fake">Enter a password</span>
            </>
          ) : (
            <span className="badm-cus__fake">{page === 'forgot' ? 'Enter your email' : 'Enter your username or email here'}</span>
          )}
          <span className="badm-cus__fakebtn">{page === 'sign-in' ? 'Sign in' : page === 'sign-up' ? 'Sign up' : 'Send reset link'}</span>
          <span className="badm-cus__fakelinks">
            {page === 'sign-in' ? (
              <>
                <span>{brand.showForgot ? 'Forgot password?' : ''}</span>
                <span>{brand.allowRegister ? 'Sign up' : ''}</span>
              </>
            ) : (
              <span>{brand.labels.passwordChangedText}</span>
            )}
          </span>
        </div>
      </div>
    </div>
  )
}
