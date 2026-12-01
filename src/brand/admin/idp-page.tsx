import { useId, useState, type ReactNode } from 'react'
import {
  ArrowLeftRight,
  Copy,
  Fingerprint,
  KeyRound,
  LayoutGrid,
  Link2,
  ListFilter,
  Pencil,
  Plug,
  Plus,
  Star,
  Table2,
  Trash2,
  X,
} from 'lucide-react'

import { Badge, Button, CheckRow, Drawer, IconButton, Note, RowMenu, SearchBox, Tabs, Toggle, type MenuItem } from '../kit'
import { NoMatches } from '../empty'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { shows } from '../rollout'
import { useConsoleVersion } from '../console/version'
import { groupMappingNote } from './idp-notes'
import { AppLogo } from '../logos/AppLogo'
import { Seg } from '../screens/board/Section'
import { SliderActions } from '../screens/select-rows'
import { PageBar } from '../screens/page-bar'
import { ListPager } from '../screens/list-pager'
import { usePagedList } from '../screens/paged-list'
import { AdminList } from './AdminList'
import { useDelete } from './list-actions'
import { FormRow, FormSlider, TextRow } from './FormSlider'
import {
  DIRECTORY_TYPES,
  IDP_CATALOGUE,
  NAME_ID_FORMATS,
  SEARCH_FILTERS,
  blankLdap,
  blankOAuth,
  blankSaml,
  catalogueEntry,
  identityProviders,
  type IdentityProvider,
  type IdpCatalogueEntry,
  type IdpForm,
  type LdapAttribute,
  type LdapConfig,
} from './seed3-idp'
import './admin-idp.css'

/* The Proposed console moves Show IdPs based on user groups to the sign-in page's Registration tab. Design only, read once. */
const PROPOSED_PAGES: boolean = shows('consoleProposed')

/* -----------------------------------------------------------------------------
   Configure > Identity providers (live "External Identity Providers", read 26 Nov 2026, A-setup-and-devices.md §2).

   Copied: the list's columns, its type filter, the ⋯ items in their order (Edit, Test connection, Make default,
   Attribute mapping, Show SSO link, Delete; Edit and Show SSO link on the default row); Choose identity provider with
   its Featured row, the 34-card catalogue, its filter, Show custom IdPs only and Add social connection; and the SAML,
   OAuth and AD/LDAP forms, tab by tab and field by field. The live forms are pages with Next / Cancel / Save; here
   they are the console's right slider with its tabs, Cancel and Save (sliders over pages, 23 Oct).

   Inferred, not read live: the cards view (the live switch's other icons were not pressed); what Test connection,
   Attribute mapping and Show SSO link open; Import IdP metadata and View metadata information; the AD/LDAP Groups
   provisioning switches; and the form every other type opens (the fields the three read forms share).
   -------------------------------------------------------------------------- */

const nid = () => Math.random().toString(36).slice(2, 9)
const isUrl = (v: string) => /^https?:\/\/\S+$/.test(v.trim())

/* --- The list's type filter (the live select, in its order) ------------------------------------------------------ */

const LIST_TYPES: { value: string; label: string; match: (p: IdentityProvider) => boolean }[] = [
  { value: 'all', label: 'All', match: () => true },
  { value: 'ldap', label: 'AD/LDAP directories', match: (p) => p.kind === 'LDAP' },
  { value: 'saml', label: 'SAML', match: (p) => p.kind === 'SAML' },
  { value: 'oauth', label: 'OAuth', match: (p) => p.kind === 'OAuth' },
  { value: 'jwt', label: 'JWT', match: (p) => p.kind === 'JWT' },
  { value: 'api', label: 'API', match: (p) => p.kind === 'API' },
  { value: 'database', label: 'Database', match: (p) => p.kind === 'Database' },
  { value: 'social', label: 'Social connections', match: (p) => !!catalogueEntry(p.source)?.social },
  { value: 'radius', label: 'RADIUS', match: (p) => p.kind === 'RADIUS' },
  { value: 'openid', label: 'OpenID', match: (p) => p.kind === 'OpenID' },
  { value: 'cas', label: 'CAS', match: (p) => p.kind === 'CAS' },
  { value: 'web3', label: 'Web 3.0', match: (p) => p.kind === 'Web 3.0' },
]

/* The catalogue's filter (Choose identity provider's own select). */
const CHOOSE_TYPES: { value: string; label: string; match: (c: IdpCatalogueEntry) => boolean }[] = [
  { value: 'all', label: 'All', match: () => true },
  { value: 'saml', label: 'SAML', match: (c) => c.kind === 'SAML' },
  { value: 'ldap', label: 'AD/LDAP directories', match: (c) => c.kind === 'LDAP' },
  { value: 'oauth', label: 'OAuth/OpenID', match: (c) => c.kind === 'OAuth' || c.kind === 'OpenID' },
  { value: 'api', label: 'API', match: (c) => c.kind === 'API' },
  { value: 'database', label: 'Database', match: (c) => c.kind === 'Database' },
  { value: 'other', label: 'Other', match: (c) => ['CAS', 'JWT', 'RADIUS', 'Web 3.0'].includes(c.kind) },
]

const logoOf = (source: string) => (source === 'miniorange' ? 'miniorange' : (catalogueEntry(source)?.logo ?? source))
const ssoLink = (p: IdentityProvider) => `https://login.xecurify.com/moas/broker/login/${p.kind.toLowerCase().replace(/[^a-z0-9]/g, '')}/${p.id}`

/* --- The page: the list, or Choose identity provider; the form slider over either ---------------------------------- */

type FormTarget = { source: string; editing?: IdentityProvider } | null

export function IdentityProvidersPage() {
  const [choosing, setChoosing] = useState(false)
  const [form, setForm] = useState<FormTarget>(null)
  const slider = (
    <IdpFormSlider
      key={form ? (form.editing?.id ?? `new-${form.source}`) : 'form-closed'}
      target={form}
      onClose={() => setForm(null)}
      onSaved={() => {
        setForm(null)
        setChoosing(false)
      }}
    />
  )
  if (choosing)
    return (
      <ChooseIdp onBack={() => setChoosing(false)} onPick={(source) => setForm({ source })}>
        {slider}
      </ChooseIdp>
    )
  return (
    <IdpList onAdd={() => setChoosing(true)} onEdit={(p) => setForm({ source: p.source, editing: p })}>
      {slider}
    </IdpList>
  )
}

/* --- The list ------------------------------------------------------------------------------------------------------ */

const CAPTION = 'View and configure external identity providers and directories such as SAML, OAuth, LDAP, databases or APIs.'

function IdpList({ onAdd, onEdit, children }: { onAdd: () => void; onEdit: (p: IdentityProvider) => void; children: ReactNode }) {
  const store = useBrand()
  const all = identityProviders.use()
  const [type, setType] = useState('all')
  const [view, setView] = useState<'table' | 'cards'>('table')
  const [link, setLink] = useState<IdentityProvider | null>(null)
  const [mapping, setMapping] = useState<IdentityProvider | null>(null)
  const del = useDelete(identityProviders, (p) => p.name, 'identity provider')
  const match = LIST_TYPES.find((t) => t.value === type)?.match ?? (() => true)
  const rows = all.filter(match)

  const flip = (p: IdentityProvider, showOnSignIn: boolean) => {
    identityProviders.update({ ...p, showOnSignIn })
    store.showToast(`${p.name} ${showOnSignIn ? 'shows' : 'no longer shows'} on the sign-in page.`)
  }
  const makeDefault = (p: IdentityProvider) => {
    const before = identityProviders.all()
    identityProviders.restore(before.map((r) => ({ ...r, isDefault: r.id === p.id })))
    store.showToast(`${p.name} is now the default identity provider.`, { label: 'Undo', run: () => identityProviders.restore(before) })
  }
  const menu = (p: IdentityProvider): MenuItem[] => {
    const edit = { id: 'edit', label: 'Edit', icon: Pencil }
    const sso = { id: 'sso', label: 'Show SSO link', icon: Link2 }
    if (p.isDefault) return [edit, sso]
    if (p.builtIn) return [edit, { id: 'default', label: 'Make default', icon: Star }, sso]
    return [
      edit,
      { id: 'test', label: 'Test connection', icon: Plug },
      { id: 'default', label: 'Make default', icon: Star },
      { id: 'mapping', label: 'Attribute mapping', icon: ArrowLeftRight },
      sso,
      { id: 'delete', label: 'Delete', icon: Trash2, danger: true, divide: true },
    ]
  }
  const onMenu = (p: IdentityProvider, id: string) => {
    if (id === 'edit') onEdit(p)
    else if (id === 'test') store.showToast(`Connection to ${p.name} succeeded.`)
    else if (id === 'default') makeDefault(p)
    else if (id === 'mapping') setMapping(p)
    else if (id === 'sso') setLink(p)
    else if (id === 'delete') del.ask(p)
  }

  const filter = (
    <span className={`btoolbar__filter bbar__filter ${type !== 'all' ? 'is-set' : ''}`}>
      <Picker
        label="Filter by type"
        size="md"
        icon={ListFilter}
        prefix="Type"
        value={type}
        options={LIST_TYPES.map((t) => ({ value: t.value, label: t.label }))}
        onChange={setType}
      />
    </span>
  )
  const viewSwitch = (
    <Seg
      label="View"
      value={view}
      onChange={setView}
      options={[
        { value: 'table', label: 'Table', icon: Table2 },
        { value: 'cards', label: 'Cards', icon: LayoutGrid },
      ]}
    />
  )
  const extras = (
    <>
      {children}
      {del.dialog}
      <SsoLinkSlider idp={link} onClose={() => setLink(null)} />
      <MappingSlider key={mapping ? `map-${mapping.id}` : 'map-closed'} idp={mapping} onClose={() => setMapping(null)} />
    </>
  )
  const nameCell = (p: IdentityProvider) => (
    <span className="badm-idp__name">
      <AppLogo appId={logoOf(p.source)} name={p.name} size={20} />
      <button type="button" className="btable__link" onClick={() => onEdit(p)}>
        {p.name}
      </button>
      {p.isDefault && <Badge>Default</Badge>}
    </span>
  )
  const signInCell = (p: IdentityProvider) =>
    p.builtIn ? <span aria-label="Not applicable">–</span> : <Toggle size="sm" checked={p.showOnSignIn} onChange={(v) => flip(p, v)} label={`Show ${p.name} on sign-in`} />

  if (view === 'cards')
    return (
      <IdpCards rows={rows} filter={filter} filterSet={type !== 'all'} clear={() => setType('all')} viewSwitch={viewSwitch} onAdd={onAdd} menu={menu} onMenu={onMenu} nameCell={nameCell} signInCell={signInCell}>
        {extras}
      </IdpCards>
    )

  return (
    <AdminList
      table="identity-providers"
      title="External identity providers"
      caption={CAPTION}
      docs
      rows={rows}
      noun="identity providers"
      name={(p) => p.name}
      search={{ placeholder: 'Search', text: (p) => `${p.name} ${p.kind}` }}
      filters={{ controls: filter, set: type !== 'all', clear: () => setType('all') }}
      columns={[
        { id: 'name', label: 'Identity provider', sort: (a, b) => a.name.localeCompare(b.name), cell: nameCell },
        { id: 'type', label: 'Type', muted: true, sort: (a, b) => a.kind.localeCompare(b.kind), cell: (p) => p.kind },
        { id: 'signin', label: 'Show on sign-in', cell: signInCell },
      ]}
      menu={menu}
      onMenu={onMenu}
      barRight={viewSwitch}
      add={{ label: 'Add identity provider', run: onAdd }}
      empty={{ icon: Fingerprint, title: 'No identity providers yet' }}
    >
      {extras}
    </AdminList>
  )
}

/* The cards view (inferred: the live head's other view icons were not pressed). Same search, filter and ⋯. */
function IdpCards({
  rows,
  filter,
  filterSet,
  clear,
  viewSwitch,
  onAdd,
  menu,
  onMenu,
  nameCell,
  signInCell,
  children,
}: {
  rows: IdentityProvider[]
  filter: ReactNode
  filterSet: boolean
  clear: () => void
  viewSwitch: ReactNode
  onAdd: () => void
  menu: (p: IdentityProvider) => MenuItem[]
  onMenu: (p: IdentityProvider, id: string) => void
  nameCell: (p: IdentityProvider) => ReactNode
  signInCell: (p: IdentityProvider) => ReactNode
  children: ReactNode
}) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const shown = rows.filter((p) => `${p.name} ${p.kind}`.toLowerCase().includes(needle))
  return (
    <div className="bpage badm">
      <PageHead title="External identity providers" caption={CAPTION} docs />
      <PageBar
        left={
          <>
            <SearchBox value={q} onChange={setQ} placeholder="Search" label="Search identity providers" />
            {filter}
          </>
        }
        right={
          <>
            {viewSwitch}
            <Button variant="brand" icon={Plus} onClick={onAdd}>
              Add identity provider
            </Button>
          </>
        }
      />
      {shown.length === 0 ? (
        <NoMatches
          noun="identity providers"
          query={q}
          filtered={filterSet}
          onClear={() => {
            setQ('')
            clear()
          }}
        />
      ) : (
        <ul className="badm-idp__tiles">
          {shown.map((p) => (
            <li key={p.id} className="badm-idp__tile">
              <div className="badm-idp__tile-top">
                {nameCell(p)}
                <RowMenu label={`Actions for ${p.name}`} items={menu(p)} onSelect={(id) => onMenu(p, id)} />
              </div>
              <span className="badm-idp__kind">{p.kind}</span>
              <div className="badm-idp__tile-foot">
                <span>Show on sign-in</span>
                {signInCell(p)}
              </div>
            </li>
          ))}
        </ul>
      )}
      {children}
    </div>
  )
}

/* Show SSO link (inferred: the link a user opens to sign in through this IdP). */
function SsoLinkSlider({ idp, onClose }: { idp: IdentityProvider | null; onClose: () => void }) {
  const store = useBrand()
  const url = idp ? ssoLink(idp) : ''
  return (
    <Drawer open={!!idp} onClose={onClose} title="SSO link" caption={idp?.name} width={520}>
      <div className="bmc__fields">
        <CopyRow label="SSO link" value={url} onCopy={() => store.showToast('SSO link copied.')} />
      </div>
    </Drawer>
  )
}

function CopyRow({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  const id = useId()
  return (
    <FormRow label={label} htmlFor={id}>
      <span className="badm-idp__copy">
        <input id={id} type="text" readOnly value={value} />
        <IconButton
          icon={Copy}
          label={`Copy ${label}`}
          onClick={() => {
            void navigator.clipboard?.writeText(value).catch(() => {})
            onCopy()
          }}
        />
      </span>
    </FormRow>
  )
}

/* Attribute mapping from the ⋯ (inferred: the attribute the IdP sends, and the miniOrange attribute it fills). */
const MO_USER_ATTRIBUTES = ['Username', 'Email', 'First name', 'Last name', 'Phone', 'Groups', 'Department']

function MappingSlider({ idp, onClose }: { idp: IdentityProvider | null; onClose: () => void }) {
  const store = useBrand()
  const [rows, setRows] = useState<LdapAttribute[]>(idp?.mapping ?? [])
  const [tried, setTried] = useState(false)
  const bad = rows.some((r) => !r.from.trim())
  return (
    <FormSlider
      open={!!idp}
      title="Attribute mapping"
      caption={idp?.name}
      dirty={!!idp && JSON.stringify(rows) !== JSON.stringify(idp.mapping)}
      onClose={onClose}
      onSave={() => {
        if (!idp) return false
        if (bad) {
          setTried(true)
          return false
        }
        identityProviders.update({ ...idp, mapping: rows.map((r) => ({ ...r, from: r.from.trim() })) })
        store.showToast(`Attribute mapping for ${idp.name} saved.`)
        onClose()
        return true
      }}
    >
      <PairRows
        rows={rows}
        onChange={setRows}
        fromLabel="Attribute from identity provider"
        toLabel="miniOrange attribute"
        toOptions={MO_USER_ATTRIBUTES}
        addLabel="Add attribute"
        error={tried && bad ? 'Enter the attribute name on every row.' : null}
      />
    </FormSlider>
  )
}

/** Attribute rows, two columns and a remove, then the row that adds one. Shared with Provisioning. */
export function PairRows({
  rows,
  onChange,
  fromLabel,
  toLabel,
  addLabel,
  fromOptions,
  toOptions,
  error,
}: {
  rows: { id: string; from: string; to: string }[]
  onChange: (rows: { id: string; from: string; to: string }[]) => void
  fromLabel: string
  toLabel: string
  addLabel: string
  fromOptions?: readonly string[]
  toOptions?: readonly string[]
  error?: string | null
}) {
  const set = (id: string, p: Partial<{ from: string; to: string }>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...p } : r)))
  const cell = (r: { id: string; from: string; to: string }, side: 'from' | 'to', label: string, options?: readonly string[]) =>
    options ? (
      <Picker label={label} width="fill" size="md" value={r[side] || null} placeholder="Choose…" options={options.map((o) => ({ value: o, label: o }))} onChange={(v) => set(r.id, { [side]: v })} />
    ) : (
      <input type="text" aria-label={label} value={r[side]} onChange={(e) => set(r.id, { [side]: e.target.value })} />
    )
  return (
    <div className="badm-idp__pairs">
      {rows.length > 0 && (
        <div className="badm-idp__pair badm-idp__pair--head" aria-hidden>
          <span>{fromLabel}</span>
          <span>{toLabel}</span>
          <span />
        </div>
      )}
      {rows.map((r, i) => (
        <div key={r.id} className="badm-idp__pair bmc__control">
          {cell(r, 'from', `${fromLabel}, row ${i + 1}`, fromOptions)}
          {cell(r, 'to', `${toLabel}, row ${i + 1}`, toOptions)}
          <IconButton icon={X} label={`Remove row ${i + 1}`} onClick={() => onChange(rows.filter((x) => x.id !== r.id))} />
        </div>
      ))}
      {error && (
        <p className="bmc__error" role="alert">
          {error}
        </p>
      )}
      <span>
        <Button variant="secondary" size="sm" icon={Plus} onClick={() => onChange([...rows, { id: nid(), from: '', to: '' }])}>
          {addLabel}
        </Button>
      </span>
    </div>
  )
}

/* --- Choose identity provider ------------------------------------------------------------------------------------- */

function ChooseIdp({ onBack, onPick, children }: { onBack: () => void; onPick: (source: string) => void; children: ReactNode }) {
  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [custom, setCustom] = useState(false)
  const [social, setSocial] = useState(false)
  const needle = q.trim().toLowerCase()
  const match = CHOOSE_TYPES.find((t) => t.value === type)?.match ?? (() => true)
  const narrowed = needle !== '' || type !== 'all' || custom
  const shown = IDP_CATALOGUE.filter((c) => match(c) && (!custom || c.custom) && `${c.name} ${c.kind}`.toLowerCase().includes(needle))
  const paged = usePagedList([...shown], { rowHeight: 120, grid: true, resetKey: [needle, type, custom] })
  const clear = () => {
    setQ('')
    setType('all')
    setCustom(false)
  }

  return (
    <div className="bpage badm">
      <PageHead title="Choose identity provider" caption={CAPTION} crumb={{ label: 'Identity providers', onClick: onBack }} />
      <PageBar
        left={
          <>
            <SearchBox value={q} onChange={setQ} placeholder="Search" label="Search identity provider types" />
            <span className={`btoolbar__filter bbar__filter ${type !== 'all' ? 'is-set' : ''}`}>
              <Picker label="Filter by type" size="md" icon={ListFilter} prefix="Type" value={type} options={CHOOSE_TYPES.map((t) => ({ value: t.value, label: t.label }))} onChange={setType} />
            </span>
            <span className="badm-idp__barcheck">
              <CheckRow label="Show custom IdPs only" checked={custom} onChange={setCustom} />
            </span>
          </>
        }
        right={
          <Button variant="link" icon={Plus} onClick={() => setSocial(true)}>
            Add social connection
          </Button>
        }
      />
      {!narrowed && (
        <section className="badm-idp__section" aria-labelledby="idp-featured">
          <h2 id="idp-featured">Featured identity providers</h2>
          <ul className="badm-idp__catalogue">
            {IDP_CATALOGUE.filter((c) => c.featured).map((c) => (
              <CatalogueCard key={c.id} entry={c} onPick={onPick} />
            ))}
          </ul>
        </section>
      )}
      <section className="badm-idp__section" aria-labelledby="idp-all">
        <h2 id="idp-all">External identity providers</h2>
        {shown.length === 0 ? (
          <NoMatches noun="identity providers" query={q} filtered={type !== 'all' || custom} onClear={clear} />
        ) : (
          <>
            <ul className="badm-idp__catalogue" ref={paged.listRef}>
              {paged.pageRows.map((c) => (
                <CatalogueCard key={c.id} entry={c} onPick={onPick} />
              ))}
            </ul>
            <ListPager {...paged.pager} label="Identity provider pages" />
          </>
        )}
      </section>
      <SocialSlider
        open={social}
        onClose={() => setSocial(false)}
        onPick={(id) => {
          setSocial(false)
          onPick(id)
        }}
      />
      {children}
    </div>
  )
}

function CatalogueCard({ entry, onPick }: { entry: IdpCatalogueEntry; onPick: (id: string) => void }) {
  return (
    <li>
      <button type="button" className="badm-idp__card" onClick={() => onPick(entry.id)}>
        <AppLogo appId={entry.logo ?? entry.id} name={entry.name} size={28} />
        <span className="badm-idp__card-text">
          <strong>{entry.name}</strong>
          <span className="badm-idp__kind">{entry.kind}</span>
        </span>
      </button>
    </li>
  )
}

/* Add social connection (inferred: the live link was not followed). The social providers, then the OAuth form. */
function SocialSlider({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const uid = useId()
  const [pick, setPick] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Add social connection"
      width={480}
      actions={
        <SliderActions
          onCancel={onClose}
          primary={{
            label: 'Next',
            run: () => {
              if (!pick) return setTried(true)
              onPick(pick)
            },
          }}
          another={null}
        />
      }
    >
      <div className="bmc__fields">
        <FormRow label="Social provider" required error={tried && !pick ? 'Choose a social provider.' : null}>
          <div className="bmc__radios" role="radiogroup" aria-label="Social provider">
            {IDP_CATALOGUE.filter((c) => c.social).map((c) => (
              <label key={c.id} className={pick === c.id ? 'is-on' : ''}>
                <input type="radio" name={`${uid}-social`} checked={pick === c.id} onChange={() => setPick(c.id)} />
                <AppLogo appId={c.logo ?? c.id} name={c.name} size={20} />
                <span>
                  <strong>{c.name}</strong>
                </span>
              </label>
            ))}
          </div>
        </FormRow>
      </div>
    </Drawer>
  )
}

/* --- The configuration form --------------------------------------------------------------------------------------- */

type Draft = Omit<IdentityProvider, 'id'> & { id?: string }
type Tab = 'basic' | 'advanced' | 'signin' | 'attributes' | 'provisioning'

const TABS: Record<IdpForm, { value: Tab; label: string }[]> = {
  saml: [
    { value: 'basic', label: 'Basic' },
    { value: 'advanced', label: 'Advanced' },
    { value: 'signin', label: 'Sign-in options' },
  ],
  oauth: [
    { value: 'basic', label: 'Basic' },
    { value: 'advanced', label: 'Advanced' },
  ],
  ldap: [
    { value: 'basic', label: 'Basic' },
    { value: 'signin', label: 'Sign-in options' },
    { value: 'attributes', label: 'Attributes' },
    { value: 'provisioning', label: 'Provisioning' },
  ],
  generic: [],
}

const TITLE: Record<IdpForm, string> = {
  saml: 'SAML identity provider',
  oauth: 'OAuth identity provider',
  ldap: 'AD LDAP',
  generic: 'Identity provider',
}

/* Where a type the three read forms do not cover is set up (inferred, for the generic form's note). */
const CLOSEST: Record<string, string> = {
  API: 'an AD/LDAP directory: miniOrange checks the user against it at sign-in',
  Database: 'an AD/LDAP directory: miniOrange checks the user against it at sign-in',
  CAS: 'a SAML identity provider',
  JWT: 'an OAuth identity provider',
  RADIUS: 'an AD/LDAP directory: miniOrange checks the user against it at sign-in',
  'Web 3.0': 'an OAuth identity provider',
}

function freshDraft(entry: IdpCatalogueEntry): Draft {
  return {
    name: entry.form === 'saml' || entry.form === 'ldap' ? '' : entry.name,
    source: entry.id,
    kind: entry.kind,
    isDefault: false,
    showOnSignIn: false,
    endUserSignIn: false,
    promptRegistration: false,
    mapping: [],
    saml: entry.form === 'saml' ? blankSaml() : undefined,
    oauth: entry.form === 'oauth' ? blankOAuth(entry.id) : undefined,
    ldap: entry.form === 'ldap' ? blankLdap(entry.id) : undefined,
    generic: entry.form === 'generic' ? { domains: '' } : undefined,
  }
}

function IdpFormSlider({ target, onClose, onSaved }: { target: FormTarget; onClose: () => void; onSaved: () => void }) {
  const store = useBrand()
  const editing = target?.editing
  const entry: IdpCatalogueEntry =
    catalogueEntry(target?.source ?? '') ?? { id: 'miniorange', name: 'miniOrange', kind: 'miniOrange', form: 'generic' }
  const form: IdpForm = editing?.builtIn ? 'generic' : entry.form
  const [initial] = useState<Draft>(() => editing ?? freshDraft(entry))
  const [draft, setDraft] = useState<Draft>(initial)
  const [tab, setTab] = useState<Tab>('basic')
  const [tried, setTried] = useState(false)
  const set = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }))

  const errors = formErrors(form, draft)
  const show = (k: string) => (tried ? (errors[k]?.text ?? null) : null)

  const save = () => {
    const bad = Object.values(errors).find(Boolean)
    if (bad) {
      setTried(true)
      setTab(bad.tab)
      return false
    }
    const name = (draft.name.trim() || draft.saml?.idpName.trim() || entry.name).trim()
    const clean = { ...draft, name }
    if (clean.id) identityProviders.update(clean as IdentityProvider)
    else identityProviders.add(clean)
    store.showToast(`${name} saved.`)
    onSaved()
    return true
  }

  const tabs = TABS[form]
  const title = editing ? `Edit ${editing.name}` : form === 'generic' ? entry.name : TITLE[form]
  const caption = !editing && form !== 'generic' && entry.name !== 'SAML Provider' && entry.name !== 'AD/LDAP' ? entry.name : undefined

  return (
    <FormSlider open={!!target} title={title} caption={caption} width={640} dirty={JSON.stringify(draft) !== JSON.stringify(initial)} onClose={onClose} onSave={save}>
      {tabs.length > 0 && <Tabs className="bx-tabs--line badm-idp__tabs" name={title} value={tab} onChange={setTab} options={tabs} />}
      {form === 'saml' && draft.saml && <SamlForm tab={tab} draft={draft} set={set} show={show} />}
      {form === 'oauth' && draft.oauth && <OAuthForm tab={tab} draft={draft} set={set} show={show} />}
      {form === 'ldap' && draft.ldap && <LdapForm tab={tab} draft={draft} set={set} show={show} />}
      {form === 'generic' && <GenericForm entry={entry} builtIn={!!editing?.builtIn} draft={draft} set={set} show={show} />}
    </FormSlider>
  )
}

type Err = { tab: Tab; text: string } | null

function formErrors(form: IdpForm, d: Draft): Record<string, Err> {
  const need = (ok: boolean, tab: Tab, text: string): Err => (ok ? null : { tab, text })
  if (form === 'saml' && d.saml) {
    const s = d.saml
    return {
      idpName: !s.idpName.trim()
        ? { tab: 'basic', text: 'Enter the IdP name.' }
        : need(/^[a-z0-9_]+$/.test(s.idpName.trim()), 'basic', 'Use lowercase letters, digits and underscores only.'),
      entityId: need(!!s.entityId.trim(), 'basic', 'Enter the IdP entity ID.'),
      ssoUrl: need(isUrl(s.ssoUrl), 'basic', 'Enter a URL that starts with https://'),
      sloUrl: need(!s.sloUrl.trim() || isUrl(s.sloUrl), 'basic', 'Enter a URL that starts with https://'),
      cert: need(!!s.certificates[0]?.trim(), 'basic', 'Paste the X.509 certificate.'),
    }
  }
  if (form === 'oauth' && d.oauth) {
    const o = d.oauth
    return {
      name: need(!!d.name.trim(), 'basic', 'Enter a display name.'),
      clientId: need(!!o.clientId.trim(), 'basic', 'Enter the client ID.'),
      clientSecret: need(!!o.clientSecret.trim(), 'basic', 'Enter the client secret.'),
      authorizeUrl: need(isUrl(o.authorizeUrl), 'basic', 'Enter a URL that starts with https://'),
      tokenUrl: need(isUrl(o.tokenUrl), 'basic', 'Enter a URL that starts with https://'),
      userInfoUrl: need(!o.userInfoUrl.trim() || isUrl(o.userInfoUrl), 'basic', 'Enter a URL that starts with https://'),
      scopes: need(!!o.scopes.trim(), 'basic', 'Enter the scopes.'),
    }
  }
  if (form === 'ldap' && d.ldap) {
    const l = d.ldap
    return {
      name: need(!!d.name.trim(), 'basic', 'Enter a display name.'),
      identifier: need(!!l.identifier.trim(), 'basic', 'Enter an identifier.'),
      directory: need(!!l.directory, 'basic', 'Choose the directory type.'),
      server: need(!!l.server.trim(), 'basic', 'Enter the LDAP server URL.'),
      bindDn: need(!!l.bindDn.trim(), 'basic', 'Enter the bind account DN.'),
      bindPassword: need(!!l.bindPassword, 'basic', 'Enter the bind account password.'),
      searchBases: need(!!l.searchBases.trim(), 'basic', 'Enter at least one search base.'),
    }
  }
  return { name: need(!!d.name.trim(), 'basic', 'Enter a display name.') }
}

interface PartProps {
  draft: Draft
  set: (p: Partial<Draft>) => void
  show: (k: string) => string | null
}

/* --- SAML ---------------------------------------------------------------------------------------------------------- */

function SamlForm({ tab, draft, set, show }: PartProps & { tab: Tab }) {
  const s = draft.saml!
  const put = (p: Partial<typeof s>) => set({ saml: { ...s, ...p } })
  const [importing, setImporting] = useState(false)
  const [xml, setXml] = useState('')
  const [xmlErr, setXmlErr] = useState<string | null>(null)
  const [meta, setMeta] = useState(false)
  const store = useBrand()
  const [consoleVersion] = useConsoleVersion()
  const proposed = PROPOSED_PAGES && consoleVersion === 'proposed'

  if (tab === 'advanced')
    return (
      <>
        <TextRow
          label="Domain mapping"
          value={s.domains}
          placeholder="example.com,partner.org"
          tip="Limit this IdP to these email domains, comma-separated. Leave blank to allow all domains."
          onChange={(domains) => put({ domains })}
        />
        <FormRow label="SSO binding">
          <Seg
            label="SSO binding"
            block
            value={s.binding}
            options={[
              { value: 'HTTP-POST', label: 'HTTP-POST' },
              { value: 'HTTP-Redirect', label: 'HTTP-Redirect' },
            ]}
            onChange={(binding) => put({ binding })}
          />
        </FormRow>
        <FormRow label="NameID format">
          <Picker label="NameID format" width="fill" size="md" value={s.nameIdFormat} options={NAME_ID_FORMATS.map((f) => ({ value: f, label: f }))} onChange={(nameIdFormat) => put({ nameIdFormat })} />
        </FormRow>
        <div className="badm__checks">
          <CheckRow
            label="Override return URL"
            hint="Override the default return URL when SSO starts from the IdP and no RelayState is received."
            checked={s.overrideReturnUrl}
            onChange={(overrideReturnUrl) => put({ overrideReturnUrl })}
          />
          <CheckRow label="Sign SAML request" checked={s.signRequest} onChange={(signRequest) => put({ signRequest })} />
        </div>
        <Note title="Group-based IdP mapping">{groupMappingNote(proposed)}</Note>
      </>
    )

  if (tab === 'signin') return <SignInChecks draft={draft} set={set} />

  return (
    <>
      <div className="badm-idp__acts">
        <Button variant="secondary" size="sm" onClick={() => setImporting((v) => !v)} expanded={importing}>
          Import IdP metadata
        </Button>
        <Button variant="link" size="sm" onClick={() => setMeta((v) => !v)} expanded={meta}>
          View metadata information
        </Button>
      </div>
      {/* Inferred: the live button was not pressed. Pasted metadata fills the entity ID and the SSO URL. */}
      {importing && (
        <FormRow label="IdP metadata" error={xmlErr}>
          <textarea rows={4} aria-label="IdP metadata" value={xml} placeholder="<EntityDescriptor …>" onChange={(e) => setXml(e.target.value)} />
          <span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const entityId = /entityID="([^"]+)"/.exec(xml)?.[1]
                const ssoUrl = /SingleSignOnService[^>]*Location="([^"]+)"/.exec(xml)?.[1]
                if (!entityId || !ssoUrl) return setXmlErr('Paste the metadata XML your IdP gives you.')
                put({ entityId, ssoUrl })
                setXmlErr(null)
                setImporting(false)
                setXml('')
                store.showToast('IdP metadata imported.')
              }}
            >
              Import
            </Button>
          </span>
        </FormRow>
      )}
      {/* Inferred: what this service provider gives the IdP. */}
      {meta && (
        <Note title="Service provider metadata">
          <dl className="badm__facts">
            <div>
              <dt>SP entity ID</dt>
              <dd className="badm__mono">https://login.xecurify.com/moas</dd>
            </div>
            <div>
              <dt>ACS URL</dt>
              <dd className="badm__mono">https://login.xecurify.com/moas/broker/login/saml/acs</dd>
            </div>
          </dl>
        </Note>
      )}
      <TextRow
        label="IdP name"
        required
        value={s.idpName}
        placeholder="Enter your IdP name"
        tip="For example okta, salesforce or ping_federate. Lowercase letters, digits and underscores only."
        error={show('idpName')}
        onChange={(idpName) => put({ idpName })}
      />
      <TextRow
        label="IdP display name"
        value={draft.name}
        placeholder="Enter IdP display name (optional)"
        tip="Shown on the IdP selection page. Needed only when more than one IdP is configured."
        onChange={(name) => set({ name })}
      />
      <TextRow
        label="IdP entity ID"
        required
        value={s.entityId}
        placeholder="IdP entity ID (issuer)"
        tip="The same as the Issuer value your IdP provides."
        error={show('entityId')}
        onChange={(entityId) => put({ entityId })}
      />
      <TextRow label="Single sign-on (SSO) URL" required value={s.ssoUrl} placeholder="IdP SAML sign-in URL" error={show('ssoUrl')} onChange={(ssoUrl) => put({ ssoUrl })} />
      <TextRow label="Single logout (SLO) URL" value={s.sloUrl} placeholder="IdP SAML logout URL" error={show('sloUrl')} onChange={(sloUrl) => put({ sloUrl })} />
      <FormRow label="X.509 certificate" required tip="The public certificate your identity provider gives you, in PEM format." error={show('cert')}>
        <div className="badm-idp__certs">
          {s.certificates.map((c, i) => (
            <span key={i} className="badm-idp__cert">
              <textarea
                rows={4}
                aria-label={`X.509 certificate ${i + 1}`}
                value={c}
                placeholder="-----BEGIN CERTIFICATE-----"
                onChange={(e) => put({ certificates: s.certificates.map((x, j) => (j === i ? e.target.value : x)) })}
              />
              {i > 0 && <IconButton icon={X} label={`Remove certificate ${i + 1}`} onClick={() => put({ certificates: s.certificates.filter((_, j) => j !== i) })} />}
            </span>
          ))}
          <span>
            <Button variant="secondary" size="sm" icon={Plus} onClick={() => put({ certificates: [...s.certificates, ''] })}>
              Add certificate
            </Button>
          </span>
        </div>
      </FormRow>
      <Note title="Supported identity providers">
        Every SAML 2.0 compliant identity provider works, such as Okta, Entra ID, ADFS, Google Workspace and Ping.
      </Note>
    </>
  )
}

/* SAML's Sign-in options tab; OAuth's Advanced and the generic form carry the same ticks. */
function SignInChecks({ draft, set, note = true }: { draft: Draft; set: (p: Partial<Draft>) => void; note?: boolean }) {
  return (
    <>
      <div className="badm__checks">
        <CheckRow
          label="Enable for end-user sign-in"
          hint="Allow end users to sign in with this identity provider through the SSO link."
          checked={draft.endUserSignIn}
          onChange={(endUserSignIn) => set({ endUserSignIn })}
        />
        <CheckRow
          label="Show IdP to users"
          hint="Show this identity provider to users in the SSO discovery flow."
          checked={draft.showOnSignIn}
          onChange={(showOnSignIn) => set({ showOnSignIn })}
        />
        <CheckRow
          label="Prompt for user registration"
          hint="Ask users to register in miniOrange the first time they sign in with this identity provider."
          checked={draft.promptRegistration}
          onChange={(promptRegistration) => set({ promptRegistration })}
        />
      </div>
      {note && (
        <Note title="Sign-in page">
          Turn on both Enable for end-user sign-in and Show IdP to users to show this IdP on the miniOrange sign-in page. The user must already exist in
          miniOrange, unless just-in-time provisioning or Prompt for user registration is on.
        </Note>
      )}
    </>
  )
}

/* --- OAuth / OpenID ----------------------------------------------------------------------------------------------- */

function OAuthForm({ tab, draft, set, show }: PartProps & { tab: Tab }) {
  const store = useBrand()
  const o = draft.oauth!
  const put = (p: Partial<typeof o>) => set({ oauth: { ...o, ...p } })

  if (tab === 'advanced')
    return (
      <>
        <FormRow label="Grant type" tip="The OAuth grant used to get the access token.">
          <Picker
            label="Grant type"
            width="fill"
            size="md"
            value={o.grant}
            options={[
              { value: 'code', label: 'Authorization code grant' },
              { value: 'password', label: 'Password grant' },
            ]}
            onChange={(v) => put({ grant: v as typeof o.grant })}
          />
        </FormRow>
        <TextRow label="Domain mapping" value={o.domains} placeholder="example.com,partner.org" tip="The email domains that sign in with this IdP." onChange={(domains) => put({ domains })} />
        <div className="badm__checks">
          <CheckRow label="Show IdP to users" checked={draft.showOnSignIn} onChange={(showOnSignIn) => set({ showOnSignIn })} />
          <CheckRow label="Send client credentials in header" checked={o.credentialsInHeader} onChange={(credentialsInHeader) => put({ credentialsInHeader })} />
          <CheckRow label="Enable the end-user sign-in" checked={draft.endUserSignIn} onChange={(endUserSignIn) => set({ endUserSignIn })} />
          <CheckRow label="Prompt user for registration" checked={draft.promptRegistration} onChange={(promptRegistration) => set({ promptRegistration })} />
        </div>
      </>
    )

  return (
    <>
      <TextRow label="Display name" required value={draft.name} tip="Any name that identifies this identity provider." error={show('name')} onChange={(name) => set({ name })} />
      <CopyRow label="OAuth callback URL" value="https://login.xecurify.com/moas/oauth/callback" onCopy={() => store.showToast('Callback URL copied.')} />
      <TextRow label="Client ID" required value={o.clientId} error={show('clientId')} onChange={(clientId) => put({ clientId })} />
      <TextRow label="Client secret" required type="password" value={o.clientSecret} error={show('clientSecret')} onChange={(clientSecret) => put({ clientSecret })} />
      <TextRow
        label="Authorization endpoint"
        required
        value={o.authorizeUrl}
        placeholder="https://"
        tip="Where the user is sent to authorize and get the auth code."
        error={show('authorizeUrl')}
        onChange={(authorizeUrl) => put({ authorizeUrl })}
      />
      <TextRow label="Token endpoint" required value={o.tokenUrl} placeholder="https://" tip="Exchanges the auth code for an access token." error={show('tokenUrl')} onChange={(tokenUrl) => put({ tokenUrl })} />
      <TextRow
        label="User info endpoint"
        value={o.userInfoUrl}
        placeholder="https://"
        tip="Returns the user's profile for the access token."
        error={show('userInfoUrl')}
        onChange={(userInfoUrl) => put({ userInfoUrl })}
      />
      <TextRow label="Scopes" required value={o.scopes} placeholder="openid email profile" tip="The permissions requested from the user." error={show('scopes')} onChange={(scopes) => put({ scopes })} />
    </>
  )
}

/* --- AD/LDAP ------------------------------------------------------------------------------------------------------- */

const PROVISION_USERS: { key: keyof LdapConfig['provision']; label: string; tip: string }[] = [
  { key: 'createUsers', label: 'Create users', tip: 'Creates the user in Active Directory when the user is created in miniOrange.' },
  { key: 'editUsers', label: 'Edit users', tip: 'Updates the user in Active Directory when the user is updated in miniOrange.' },
  { key: 'deleteUsers', label: 'Delete users', tip: 'Deletes the user in Active Directory when the user is deleted in miniOrange.' },
  { key: 'passwordSync', label: 'Password sync', tip: 'Syncs the password to Active Directory from miniOrange.' },
  { key: 'enableSync', label: 'Account enable/disable sync', tip: 'Syncs enabling and disabling an account from miniOrange to Active Directory.' },
]
/* Inferred: the live Groups sub-tab was not opened. */
const PROVISION_GROUPS: { key: keyof LdapConfig['provision']; label: string; tip: string }[] = [
  { key: 'createGroups', label: 'Create groups', tip: 'Creates the group in Active Directory when the group is created in miniOrange.' },
  { key: 'editGroups', label: 'Edit groups', tip: 'Updates the group in Active Directory when the group is updated in miniOrange.' },
  { key: 'deleteGroups', label: 'Delete groups', tip: 'Deletes the group in Active Directory when the group is deleted in miniOrange.' },
  { key: 'memberSync', label: 'Group membership sync', tip: 'Syncs who is in each group from miniOrange to Active Directory.' },
]

function LdapForm({ tab, draft, set, show }: PartProps & { tab: Tab }) {
  const store = useBrand()
  const uid = useId()
  const l = draft.ldap!
  const put = (p: Partial<LdapConfig>) => set({ ldap: { ...l, ...p } })
  const [attrTab, setAttrTab] = useState<'sso' | 'provisioning'>('sso')
  const [provTab, setProvTab] = useState<'users' | 'groups'>('users')

  if (tab === 'signin')
    return (
      <div className="badm__checks">
        <CheckRow label="Activate LDAP" hint="Every user authentication is done with LDAP credentials." checked={l.activate} onChange={(activate) => put({ activate })} />
        <CheckRow label="Fallback authentication" hint="If the LDAP credentials fail, the user is authenticated through miniOrange." checked={l.fallback} onChange={(fallback) => put({ fallback })} />
        <CheckRow label="Enable administrator sign-in" hint="Your miniOrange administrator sign-in authenticates against your LDAP server." checked={l.adminSignIn} onChange={(adminSignIn) => put({ adminSignIn })} />
        <CheckRow label="Show IdP to users" hint="This identity provider is visible to users." checked={draft.showOnSignIn} onChange={(showOnSignIn) => set({ showOnSignIn })} />
        <CheckRow label="Sync users in miniOrange" hint="Syncs users into miniOrange while they authenticate." checked={l.syncUsers} onChange={(syncUsers) => put({ syncUsers })} />
      </div>
    )

  if (tab === 'attributes') {
    const key = attrTab === 'sso' ? 'ssoAttributes' : 'provisioningAttributes'
    return (
      <>
        <Seg
          label="Attributes"
          value={attrTab}
          onChange={setAttrTab}
          options={[
            { value: 'sso', label: 'SSO attributes' },
            { value: 'provisioning', label: 'Provisioning attributes' },
          ]}
        />
        <Note title="Example">Map email to userPrincipalName, and the value in userPrincipalName is sent to the application as the email.</Note>
        <PairRows
          rows={l[key]}
          onChange={(rows) => put({ [key]: rows })}
          fromLabel="Attribute received from Active Directory"
          toLabel="Attribute sent to application"
          addLabel={attrTab === 'sso' ? 'Add SSO attribute' : 'Add provisioning attribute'}
        />
      </>
    )
  }

  if (tab === 'provisioning') {
    const rows = provTab === 'users' ? PROVISION_USERS : PROVISION_GROUPS
    return (
      <>
        <Seg
          label="Provisioning"
          value={provTab}
          onChange={setProvTab}
          options={[
            { value: 'users', label: 'Users' },
            { value: 'groups', label: 'Groups' },
          ]}
        />
        <Note title="User provisioning">
          Any switch below provisions or deprovisions users in Active Directory automatically when a user is created, updated or deleted in miniOrange.
        </Note>
        {rows.map((r) => (
          <FormRow key={r.key} label={r.label} tip={r.tip} toggle>
            <Toggle checked={l.provision[r.key]} onChange={(v) => put({ provision: { ...l.provision, [r.key]: v } })} label={r.label} />
          </FormRow>
        ))}
      </>
    )
  }

  const test = (what: string, ok: boolean, missing: string) => store.showToast(ok ? `${what} succeeded.` : missing, undefined, { tone: ok ? 'success' : 'warning' })
  return (
    <>
      <FormRow label="Where to store the configuration">
        <div className="bmc__radios" role="radiogroup" aria-label="Where to store the configuration">
          {(
            [
              ['cloud', 'Store LDAP configuration in miniOrange'],
              ['on-premise', 'Store LDAP configuration on premise'],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className={l.store === v ? 'is-on' : ''}>
              <input type="radio" name={`${uid}-store`} checked={l.store === v} onChange={() => put({ store: v })} />
              <span>
                <strong>{label}</strong>
              </span>
            </label>
          ))}
        </div>
      </FormRow>
      <TextRow label="Display name" required value={draft.name} error={show('name')} onChange={(name) => set({ name })} />
      <TextRow label="Identifier" required value={l.identifier} tip="A unique name for this directory, used in its SSO link." error={show('identifier')} onChange={(identifier) => put({ identifier })} />
      <FormRow label="Directory type" required error={show('directory')}>
        <Picker
          label="Directory type"
          width="fill"
          size="md"
          placeholder="Select directory"
          invalid={!!show('directory')}
          value={l.directory || null}
          options={DIRECTORY_TYPES.map((d) => ({ value: d, label: d }))}
          onChange={(directory) => put({ directory })}
        />
      </FormRow>
      <FormRow label="LDAP server URL" required htmlFor={`${uid}-server`} error={show('server')}>
        <span className="badm-idp__inline">
          <Picker
            label="URL scheme"
            size="md"
            value={l.scheme}
            options={[
              { value: 'ldap://', label: 'ldap://' },
              { value: 'ldaps://', label: 'ldaps://' },
            ]}
            onChange={(v) => put({ scheme: v as LdapConfig['scheme'] })}
          />
          <input id={`${uid}-server`} type="text" value={l.server} placeholder="ldap.example.com:389" aria-invalid={show('server') ? true : undefined} onChange={(e) => put({ server: e.target.value })} />
          <Button variant="link" size="sm" onClick={() => test('Test connection', !!l.server.trim(), 'Enter the LDAP server URL first.')}>
            Test connection
          </Button>
        </span>
      </FormRow>
      <TextRow label="Bind account DN" required value={l.bindDn} placeholder="Bind account distinguished name (DN)" error={show('bindDn')} onChange={(bindDn) => put({ bindDn })} />
      <TextRow label="Bind account password" required type="password" value={l.bindPassword} error={show('bindPassword')} onChange={(bindPassword) => put({ bindPassword })} />
      <span>
        <Button variant="secondary" size="sm" icon={KeyRound} onClick={() => test('Bind account test', !!l.bindDn.trim() && !!l.bindPassword, 'Enter the bind account DN and password first.')}>
          Test bind account credentials
        </Button>
      </span>
      <TextRow label="Search bases" required value={l.searchBases} placeholder="OU=Staff,DC=example,DC=local" error={show('searchBases')} onChange={(searchBases) => put({ searchBases })} />
      <FormRow label="Search filter" required>
        <Picker label="Search filter" width="fill" size="md" value={l.searchFilter} options={SEARCH_FILTERS.map((f) => ({ value: f, label: f }))} onChange={(searchFilter) => put({ searchFilter })} />
      </FormRow>
      <TextRow label="Group search base" value={l.groupSearchBase} onChange={(groupSearchBase) => put({ groupSearchBase })} />
      <TextRow label="Group search filter" value={l.groupSearchFilter} onChange={(groupSearchFilter) => put({ groupSearchFilter })} />
      <TextRow label="Domain name" value={l.domains} placeholder="organization.com" tip="A semicolon-separated list of domains." onChange={(domains) => put({ domains })} />
      <Note title="Firewall">
        Check the server address, and that your firewall allows inbound traffic on port 389 (or 636 for LDAPS) from miniOrange's IP addresses.
      </Note>
    </>
  )
}

/* --- Every other type (inferred) ----------------------------------------------------------------------------------
   The live console routes each of these to its own form, which was not opened. Here they take the fields the SAML,
   OAuth and AD/LDAP forms share: a display name, domain mapping and the sign-in ticks, with a note naming the read
   form whose shape the type follows. */

function GenericForm({ entry, builtIn, draft, set, show }: PartProps & { entry: IdpCatalogueEntry; builtIn: boolean }) {
  const g = draft.generic ?? { domains: '' }
  return (
    <>
      <TextRow label="Display name" required value={draft.name} tip="Any name that identifies this identity provider." error={show('name')} onChange={(name) => set({ name })} />
      {!builtIn && (
        <TextRow label="Domain mapping" value={g.domains} placeholder="example.com,partner.org" tip="The email domains that sign in with this IdP." onChange={(domains) => set({ generic: { domains } })} />
      )}
      {builtIn ? (
        <div className="badm__checks">
          <CheckRow
            label="Enable for end-user sign-in"
            hint="Allow end users to sign in with their miniOrange password."
            checked={draft.endUserSignIn}
            onChange={(endUserSignIn) => set({ endUserSignIn })}
          />
        </div>
      ) : (
        <SignInChecks draft={draft} set={set} note={false} />
      )}
      {!builtIn && CLOSEST[entry.kind] && (
        <Note title={`${entry.name} setup`}>
          {entry.name} is configured like {CLOSEST[entry.kind]}.
        </Note>
      )}
    </>
  )
}
