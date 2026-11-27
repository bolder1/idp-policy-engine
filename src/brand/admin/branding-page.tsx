import { useId, useRef, useState, type CSSProperties } from 'react'
import { Copy, Palette, Pencil, Plus, Trash2, Upload } from 'lucide-react'

import { Badge, Button, IconButton, Note, SaveBar, Tabs, Toggle } from '../kit'
import { useLeaveGuard } from '../leave-guard'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { AdminList } from './AdminList'
import { FormRow, FormSlider, TextRow } from './FormSlider'
import { editDelete, useDelete } from './list-actions'
import { BRAND_NAME_MAX, blankBrand, brands, type Brand, type BrandLabels } from './seed3-custom'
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
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function BrandingPage() {
  const [open, setOpen] = useState<string | null>(null)
  const rows = brands.use()
  const brand = open ? rows.find((b) => b.id === open) : undefined
  if (brand) return <BrandEditor key={brand.id} brand={brand} onBack={() => setOpen(null)} />
  return <BrandList onOpen={setOpen} />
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

type Tab = 'theme' | 'labels' | 'domains' | 'endpoints' | 'settings'
const TABS: { value: Tab; label: string }[] = [
  { value: 'theme', label: 'Theme' },
  { value: 'labels', label: 'Labels' },
  { value: 'domains', label: 'Domains' },
  { value: 'endpoints', label: 'Endpoints' },
  { value: 'settings', label: 'Settings' },
]

const LABEL_ERROR = 'Enter this label.'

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
type ErrorKey = keyof ReturnType<typeof brandErrors>
const TAB_OF: Record<ErrorKey, Tab> = {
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

function BrandEditor({ brand, onBack }: { brand: Brand; onBack: () => void }) {
  const store = useBrand()
  const [tab, setTab] = useState<Tab>('theme')
  const [draft, setDraft] = useState<Brand>(brand)
  const [tried, setTried] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(brand)
  const errors = brandErrors(draft)
  const show = (k: ErrorKey) => (tried ? errors[k] : null)
  const set = (p: Partial<Brand>) => setDraft((d) => ({ ...d, ...p }))
  const setLabel = (k: keyof BrandLabels, v: string) => setDraft((d) => ({ ...d, labels: { ...d.labels, [k]: v } }))

  const save = (): boolean => {
    const first = (Object.keys(errors) as ErrorKey[]).find((k) => errors[k])
    if (first) {
      setTried(true)
      setTab(TAB_OF[first])
      return false
    }
    const clean = { ...draft, name: draft.name.trim(), orgName: draft.orgName.trim(), primary: draft.primary.toUpperCase(), background: draft.background.toUpperCase() }
    brands.update(clean)
    setDraft(clean)
    setTried(false)
    store.showToast(`${clean.name} saved.`)
    return true
  }
  const confirmLeave = useLeaveGuard({ dirty, save })

  return (
    <div className="bpage badm">
      <PageHead
        title={brand.name}
        caption="Customize the look and feel of your sign-in, sign-up and password reset pages to match your brand."
        crumb={{ label: 'Brands', onClick: () => confirmLeave(onBack) }}
      />
      <Tabs className="bx-tabs--line badm__tabs" name="Brand configuration" value={tab} onChange={setTab} options={TABS} />
      <div className="badm-cus__split">
        {/* The save bar's buttons end with this column (footer-edge.ts, 15 Oct). */}
        <div className="bmc__fields" data-footer-edge>
          {tab === 'theme' && (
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

          {tab === 'labels' && (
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
                <TextRow label="Cloud apps section header text" required value={draft.labels.appsHeader} onChange={(v) => setLabel('appsHeader', v)} error={show('appsHeader')} />
              </section>
            </>
          )}

          {tab === 'domains' && <DomainsTab draft={draft} set={set} orgError={show('orgName')} />}

          {tab === 'endpoints' && (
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

          {tab === 'settings' && (
            <>
              <section className="badm-cus__section">
                <h2 className="badm-cus__heading">Basic options</h2>
                <NameRow value={draft.name} onChange={(name) => set({ name })} error={show('name')} tip="A unique name used to identify this brand." />
                <FormRow label="Show “Forgot password” link to users" toggle tip="Controls whether the forgot password option is visible on the sign-in page.">
                  <Toggle checked={draft.showForgot} onChange={(showForgot) => set({ showForgot })} label="Show “Forgot password” link to users" />
                </FormRow>
                <FormRow label="Allow users to register" toggle tip="Enables self-service user registration through the sign-up page.">
                  <Toggle checked={draft.allowRegister} onChange={(allowRegister) => set({ allowRegister })} label="Allow users to register" />
                </FormRow>
              </section>
              <section className="badm-cus__section">
                <h2 className="badm-cus__heading">Email options</h2>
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
              </section>
            </>
          )}
        </div>

        <aside className="badm-cus__aside">
          {tab === 'domains' ? (
            <Note title="DNS records">
              To enable a custom domain, update the required DNS records with your domain registrar or DNS provider. Then share your SSL certificate and private key with
              support.
            </Note>
          ) : tab === 'endpoints' ? null : (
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
          setTried(false)
        }}
        discardLabel="Cancel"
      />
    </div>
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
