import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Eye, Info, Megaphone, Plus, Search } from 'lucide-react'

import { Badge, Button, Confirm, Drawer, RowMenu, SaveBar, Toggle, type MenuItem, type ReviewRow } from '../kit'
import { CharCount } from '../CharCount'
import { EmptyState } from '../empty'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { shownOnDashboard } from '../app-setup'
import { UserAppsLayout } from './user-apps-layout'
import { LauncherPreview } from './app-launcher'
import { APP_LAUNCHER, toLauncherApp } from '../user-launcher'
import { changeTime } from '../region-time'
import { shows } from '../rollout'
import { useLeaveGuard } from '../leave-guard'
import { useConsoleVersion } from '../console/version'
import { firstFocus, focusSetting } from '../console/settings/arrive'
import { brands } from '../admin/seed3-custom'
import { tenantSettings } from '../admin/seed3-ops'
import { DASHBOARD_LOOKS, previewHeading } from '../console/sign-in-pages/dashboard-preview'
import { keepsDashboard } from '../console/sign-in-pages/brand-arrival'
import {
  APPLY_LABEL,
  APPLY_NAMES,
  COLOUR_NAMES,
  DEFAULT_LABELS,
  IDENTITY_LABELS,
  consoleDefaultKey,
  defaultOptions,
  same,
  useConsoleDraft,
  type ConsoleDraft,
} from './console-draft'
import {
  CAPTION_MAX,
  DEFAULT_KEYS,
  ENV_COLOURS,
  ENV_DEFAULT_COLOUR,
  ENV_KINDS,
  ENV_LABEL_MAX,
  ENV_NAMES,
  HEADING_MAX,
  TEXT_MAX,
  TITLE_MAX,
  audienceLine,
  envLabel,
  setOrganisation,
  useOrganisation,
  type Announcement,
  type Audience,
  type ConsoleIdentity,
  type DefaultKey,
  type EndUserDashboard,
  type SaveMark,
} from '../organisation'

/* -----------------------------------------------------------------------------
   Organisation settings: what one admin sets for everyone in the tenant (organisation.ts; rollout.ts `organisation`,
   Design only). Three pages in the rail's Customization section, beside the live console's own:

     Admin console        the environment on every admin's top bar, and defaults for admins (soft, or locked)
     End-user dashboard   how the User Dashboard lays out its apps, with the page as end users will see it
     Announcements        banners for end users, admins or both: a draft, then published to an audience

   The two settings pages follow the console's save rule for anything that reaches other people: a draft, Cancel and
   Save in the footer, Review changes before it lands. Announcements are drafts until published, so each action saves.
   Every save says who made it and when.
   -------------------------------------------------------------------------- */

/* Search (Ctrl+K) finds a row by its data-setting key; only the lines that see the Proposed console carry it. */
const SEARCH_TARGETS: boolean = shows('consoleProposed')

/** "Last saved by Designer, 2 h ago", or nothing for a page never saved. */
export function SavedLine({ mark }: { mark?: SaveMark }) {
  if (!mark) return null
  return <p className="borg__saved">{`Last saved by ${mark.by}, ${changeTime(mark.at, new Date()).toLowerCase()}`}</p>
}

/** A question: its label over its control (the Preferences page's shape). */
/* `setting` is the key search (Ctrl+K) scrolls to: a data attribute, nothing visible, and only on the lines that see the
   Proposed console (its Settings page draws the Admin console form). */
function Field({ label, extra, setting, children }: { label: string; extra?: ReactNode; setting?: string; children: ReactNode }) {
  return (
    <div className="bap__field" data-setting={SEARCH_TARGETS ? setting : undefined}>
      <div className="bap__label">
        <span>{label}</span>
        {extra}
      </div>
      {children}
    </div>
  )
}

/** A few words side by side, one picked. */
function Segments<T extends string>({ label, options, names, value, onPick }: { label: string; options: readonly T[]; names: Record<T, string>; value: T; onPick: (v: T) => void }) {
  return (
    <div className="bap__seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={o === value} className={o === value ? 'is-on' : undefined} onClick={() => onPick(o)}>
          {names[o]}
        </button>
      ))}
    </div>
  )
}

/* =============================================================================
   Admin console
   ========================================================================== */

/** The identity and defaults sections with the preview: no head, no save bar. */
export function AdminConsoleForm({ draft, setDraft }: { draft: ConsoleDraft; setDraft: (d: ConsoleDraft | ((d: ConsoleDraft) => ConsoleDraft)) => void }) {
  const now = useMemo(() => new Date(), [])
  const options = useMemo(() => defaultOptions(now), [now])
  const label = envLabel(draft.identity)

  const setIdentity = (patch: Partial<ConsoleIdentity>) => setDraft((d) => ({ ...d, identity: { ...d.identity, ...patch } }))
  const setDefault = (k: DefaultKey, raw: string) =>
    setDraft((d) => {
      const values = { ...d.defaults.values } as Record<string, unknown>
      if (raw === '') delete values[k]
      else values[k] = k === 'pageSize' ? Number(raw) : raw
      return { ...d, defaults: { ...d.defaults, values, locked: raw === '' ? d.defaults.locked.filter((x) => x !== k) : d.defaults.locked } }
    })
  const setLock = (k: DefaultKey, on: boolean) =>
    setDraft((d) => ({ ...d, defaults: { ...d.defaults, locked: on ? [...new Set([...d.defaults.locked, k])] : d.defaults.locked.filter((x) => x !== k) } }))

  return (
    <div className="bap__cols">
      <div className="bap__form">
        <section className="bap__section" aria-labelledby="borg-identity">
          <h2 id="borg-identity">Console identity</h2>
          <Field label={IDENTITY_LABELS.kind} setting="consoleEnvironment">
            <Picker
              label={IDENTITY_LABELS.kind}
              size="md"
              width="fill"
              value={draft.identity.kind}
              options={ENV_KINDS.map((k) => ({ value: k, label: ENV_NAMES[k] }))}
              onChange={(v) => {
                const kind = ENV_KINDS.find((k) => k === v) ?? 'none'
                setIdentity({ kind, colour: ENV_DEFAULT_COLOUR[kind] })
              }}
            />
          </Field>
          {draft.identity.kind === 'custom' && (
            <Field label={IDENTITY_LABELS.custom} setting="consoleLabel">
              <span className="borg__inputwrap">
                <input
                  className="borg__input"
                  value={draft.identity.custom}
                  maxLength={ENV_LABEL_MAX}
                  aria-label={IDENTITY_LABELS.custom}
                  placeholder="Sandbox"
                  onChange={(e) => setIdentity({ custom: e.target.value })}
                />
                <CharCount value={draft.identity.custom} max={ENV_LABEL_MAX} />
              </span>
            </Field>
          )}
          {draft.identity.kind !== 'none' && (
            <Field label={IDENTITY_LABELS.colour} setting="consoleColour">
              <div className="borg__colours" role="radiogroup" aria-label={IDENTITY_LABELS.colour}>
                {ENV_COLOURS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={draft.identity.colour === c}
                    className={`borg__colour${draft.identity.colour === c ? ' is-on' : ''}`}
                    data-env-preview={c}
                    onClick={() => setIdentity({ colour: c })}
                  >
                    <span className="borg__dot" aria-hidden />
                    {COLOUR_NAMES[c]}
                  </button>
                ))}
              </div>
            </Field>
          )}
        </section>

        <section className="bap__section" aria-labelledby="borg-defaults">
          <h2 id="borg-defaults">Defaults for admins</h2>
          <Field label={APPLY_LABEL} setting="consoleDefaultsReach">
            <Segments
              label={APPLY_LABEL}
              options={['unset', 'new'] as const}
              names={APPLY_NAMES}
              value={draft.defaults.apply}
              onPick={(apply) => setDraft((d) => ({ ...d, defaults: { ...d.defaults, apply } }))}
            />
          </Field>
          <div className="borg__table" role="table" aria-label="Defaults for admins">
            <div className="borg__tr is-head" role="row">
              <span role="columnheader">Setting</span>
              <span role="columnheader">Default</span>
              <span role="columnheader">Locked</span>
            </div>
            {DEFAULT_KEYS.map((k) => {
              const value = draft.defaults.values[k]
              const set = value !== undefined
              return (
                <div className="borg__tr" role="row" key={k} data-setting={SEARCH_TARGETS ? consoleDefaultKey(k) : undefined}>
                  <span role="cell" className="borg__setting">
                    {DEFAULT_LABELS[k]}
                  </span>
                  <span role="cell">
                    <Picker
                      label={`${DEFAULT_LABELS[k]} default`}
                      size="sm"
                      width="fill"
                      value={set ? String(value) : ''}
                      placeholder="Not set"
                      options={[{ value: '', label: 'Not set' }, ...options[k]]}
                      onChange={(v) => setDefault(k, v)}
                    />
                  </span>
                  <span role="cell">
                    <Toggle checked={draft.defaults.locked.includes(k)} disabled={!set} onChange={(on) => setLock(k, on)} label={`Lock ${DEFAULT_LABELS[k].toLowerCase()}`} />
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <aside className="bap__preview" aria-label="Preview">
        <div className="borg__bar" data-env-preview={label ? draft.identity.colour : undefined} aria-hidden>
          <span className="borg__bar-logo" />
          {label && <span className="borg-env">{label}</span>}
          <span className="borg__bar-search">
            <Search size={13} strokeWidth={2} />
            Search
          </span>
          <span className="borg__bar-avatar" />
        </div>
        <p className="borg__tab" aria-hidden>
          {label ? `[${label}] Policies · xecurify IdP` : 'Policies · xecurify IdP'}
        </p>
      </aside>
    </div>
  )
}

export function AdminConsolePage() {
  const { draft, setDraft, dirty, review, save, discard, savedMark } = useConsoleDraft()

  return (
    <div className="bpage bap borg">
      <PageHead title="Admin console" caption="Every admin in this tenant gets these." />
      <SavedLine mark={savedMark} />

      <AdminConsoleForm draft={draft} setDraft={setDraft} />

      <SaveBar open={dirty} review={review} saveLabel="Save" onSave={save} onDiscard={discard} discardLabel="Cancel" />
    </div>
  )
}

/* =============================================================================
   End-user dashboard
   ========================================================================== */

export function EndUserDashboardPage() {
  const org = useOrganisation()
  const { account, apps, showToast, setRole, go, screen } = useBrand()
  const root = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<EndUserDashboard>(org.dashboard)
  /* Proposed only (rollout `consoleProposed`): the look of the dashboard, and the sign-in page the preview speaks for. */
  const [consoleVersion] = useConsoleVersion()
  const proposed = SEARCH_TARGETS && consoleVersion === 'proposed'
  const settings = tenantSettings.use()
  const savedLook = String(settings.values.dashboardLook ?? 'classic')
  const [look, setLook] = useState<string>(savedLook)
  const signInPages = brands.use()
  const [pageId, setPageId] = useState<string>(() => (brands.all().find((b) => b.isDefault) ?? brands.all()[0])?.id ?? '')
  /* The Console switch keeps this page mounted. A flip out of Proposed drops the look from the draft and the guard with
     it, so it asks first (Shell.tsx, console/flip-asks.ts) and the draft starts again from what is saved. A flip into
     Proposed asked nothing (Today has no guard here), so the draft carries over and the guard takes it on. */
  const [drawnFor, setDrawnFor] = useState(proposed)
  if (drawnFor !== proposed) {
    setDrawnFor(proposed)
    if (!proposed) {
      setDraft(org.dashboard)
      setLook(savedLook)
    }
  }
  const dirty = !same(draft, org.dashboard) || (proposed && look !== savedLook)
  const shown = useMemo(() => apps.filter((a) => shownOnDashboard(a.setup)).map((a) => ({ id: a.id, name: a.name, protocol: a.protocol })), [apps])
  /* The launcher's preview reads the description and when an app was added too (user-launcher.ts). */
  const launcherApps = useMemo(
    () => apps.filter((a) => shownOnDashboard(a.setup)).map(toLauncherApp),
    [apps],
  )
  const set = (patch: Partial<EndUserDashboard>) => setDraft((d) => ({ ...d, ...patch }))
  const appName = (id: string) => shown.find((a) => a.id === id)?.name ?? id

  const review: ReviewRow[] = (
    [
      ['Layout', (d: EndUserDashboard) => (d.layout === 'grid' ? 'Grid' : 'List')],
      ['App names', (d: EndUserDashboard) => (d.labels ? 'Shown' : 'Hidden')],
      ['Order', (d: EndUserDashboard) => (d.sort === 'az' ? 'A to Z' : 'As in Apps')],
      ['Featured apps', (d: EndUserDashboard) => (d.featured.length ? d.featured.map(appName).join(', ') : 'None')],
      ['Recently used', (d: EndUserDashboard) => (d.recent ? 'Shown' : 'Hidden')],
      ['Heading', (d: EndUserDashboard) => d.heading],
      ['Caption', (d: EndUserDashboard) => d.caption],
    ] as const
  )
    .filter(([, f]) => f(draft) !== f(org.dashboard))
    .map(([label, f]) => ({ group: label === 'Heading' || label === 'Caption' ? 'Page' : 'Apps', label, before: f(org.dashboard), after: f(draft) }))
  const lookName = (v: string) => DASHBOARD_LOOKS.find((o) => o.value === v)?.label ?? v
  if (proposed && look !== savedLook) {
    const at = review.findIndex((r) => r.group === 'Page')
    review.splice(at < 0 ? review.length : at, 0, { group: 'Page', label: 'Look and feel', before: lookName(savedLook), after: lookName(look) })
  }

  const save = () => {
    if (proposed && look !== savedLook) tenantSettings.set({ ...settings, values: { ...settings.values, dashboardLook: look } })
    setOrganisation({ ...org, dashboard: { ...draft, heading: draft.heading.trim() || org.dashboard.heading }, saved: { ...org.saved, dashboard: { at: new Date().toISOString(), by: account.name } } })
    showToast('End-user dashboard saved')
  }
  /* Cancel resets every field, the look included. Leaving the page drops the draft with the screen, so the leave guard has no discard of its own. */
  const discard = () => {
    setDraft(org.dashboard)
    setLook(savedLook)
  }
  useLeaveGuard({
    dirty,
    save: () => {
      save()
      return true
    },
    active: proposed,
    /* A hit on a field of this page moves it in place and keeps the draft (brand-arrival.ts). */
    keeps: proposed ? keepsDashboard : undefined,
  })
  /* A search result names a field (Look and feel, Heading): bring its row into view and focus it, once per navigation. */
  const field = screen.name === 'org-dashboard' ? screen.field : undefined
  useEffect(() => {
    if (!field) return
    return firstFocus(screen, () => focusSetting(root.current, field))
  }, [field, screen])
  const toggleFeatured = (id: string) => set({ featured: draft.featured.includes(id) ? draft.featured.filter((x) => x !== id) : [...draft.featured, id] })

  return (
    <div className="bpage bap borg" ref={root}>
      <PageHead title="End-user dashboard" caption="What end users see when they sign in." />
      <SavedLine mark={org.saved.dashboard} />

      <div className="bap__cols">
        <div className="bap__form">
          <section className="bap__section" aria-labelledby="borg-layout">
            <h2 id="borg-layout">Apps</h2>
            <Field label="Layout">
              <Segments label="Layout" options={['grid', 'list'] as const} names={{ grid: 'Grid', list: 'List' }} value={draft.layout} onPick={(layout) => set({ layout })} />
            </Field>
            <Field label="Order">
              <Segments label="Order" options={['listed', 'az'] as const} names={{ listed: 'As in Apps', az: 'A to Z' }} value={draft.sort} onPick={(sort) => set({ sort })} />
            </Field>
            <Field label="Featured apps">
              <Picker
                label="Featured apps"
                size="md"
                width="fill"
                multiple
                placeholder="None"
                summary={draft.featured.length ? draft.featured.map(appName).join(', ') : undefined}
                value={draft.featured}
                options={shown.map((a) => ({ value: a.id, label: a.name }))}
                onChange={toggleFeatured}
              />
            </Field>
            <div className="bap__row">
              <span className="bap__label">App names</span>
              <Toggle checked={draft.labels} onChange={(labels) => set({ labels })} label="App names" />
            </div>
            <div className="bap__row">
              <span className="bap__label">Recently used</span>
              <Toggle checked={draft.recent} onChange={(recent) => set({ recent })} label="Recently used" />
            </div>
          </section>
          <section className="bap__section" aria-labelledby="borg-words">
            <h2 id="borg-words">Page</h2>
            {proposed && (
              <Field label="Look and feel" setting="dashboardLook">
                <Segments
                  label="Look and feel"
                  options={DASHBOARD_LOOKS.map((o) => o.value)}
                  names={Object.fromEntries(DASHBOARD_LOOKS.map((o) => [o.value, o.label]))}
                  value={look}
                  onPick={setLook}
                />
              </Field>
            )}
            <Field label="Heading" setting="dashboardHeading">
              <span className="borg__inputwrap">
                <input className="borg__input" value={draft.heading} maxLength={HEADING_MAX} aria-label="Heading" onChange={(e) => set({ heading: e.target.value })} />
                <CharCount value={draft.heading} max={HEADING_MAX} />
              </span>
            </Field>
            <Field label="Caption">
              <span className="borg__inputwrap">
                <input className="borg__input" value={draft.caption} maxLength={CAPTION_MAX} aria-label="Caption" onChange={(e) => set({ caption: e.target.value })} />
                <CharCount value={draft.caption} max={CAPTION_MAX} />
              </span>
            </Field>
          </section>
        </div>

        <aside className="bap__preview" aria-label="Preview">
          <div className="borg__previewhead">
            {proposed && signInPages.length > 1 && (
              <Picker
                label="Sign-in page"
                size="md"
                value={pageId}
                options={[...signInPages].sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault)).map((b) => ({ value: b.id, label: b.name }))}
                onChange={setPageId}
              />
            )}
            <Button
              variant="neutral"
              size="sm"
              icon={Eye}
              disabled={dirty}
              title={dirty ? 'Save first to see it as end users will' : undefined}
              onClick={() => {
                setRole('user')
                go({ name: 'apps' })
              }}
            >
              See as an end user
            </Button>
          </div>
          <div className="borg__userview buapps" aria-hidden>
            <header className="buapps__head">
              <h1>{proposed ? previewHeading(pageId, draft.heading || org.dashboard.heading) : draft.heading || org.dashboard.heading}</h1>
              {draft.caption && <p>{draft.caption}</p>}
            </header>
            {APP_LAUNCHER ? (
              <LauncherPreview d={draft} apps={launcherApps} />
            ) : (
              <UserAppsLayout d={draft} apps={shown} limit={9} recent={draft.recent ? shown.slice(2, 4).map((a) => a.id) : []} />
            )}
          </div>
        </aside>
      </div>

      <SaveBar open={dirty} review={review} saveLabel="Save" onSave={save} onDiscard={discard} discardLabel="Cancel" />
    </div>
  )
}

/* =============================================================================
   Announcements
   ========================================================================== */

const AUDIENCE_NAMES: Record<Audience, string> = { users: 'End users', admins: 'Admins', both: 'Both' }
const blank = (): Announcement => ({
  id: `ann-${Date.now().toString(36)}`,
  title: '',
  text: '',
  tone: 'info',
  audience: 'users',
  groups: [],
  dismissible: true,
  status: 'draft',
  updatedAt: new Date().toISOString(),
})

export function AnnouncementsPage() {
  const org = useOrganisation()
  const { account, groups, showToast } = useBrand()
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [publishing, setPublishing] = useState<Announcement | null>(null)
  const [deleting, setDeleting] = useState<Announcement | null>(null)
  const groupName = (id: string) => groups.find((g) => g.id === id)?.name ?? id

  const commit = (list: Announcement[]) =>
    setOrganisation({ ...org, announcements: list, saved: { ...org.saved, announcements: { at: new Date().toISOString(), by: account.name } } })
  const upsert = (a: Announcement, list = org.announcements) => {
    const stamped = { ...a, title: a.title.trim(), text: a.text.trim(), updatedAt: new Date().toISOString() }
    return list.some((x) => x.id === a.id) ? list.map((x) => (x.id === a.id ? stamped : x)) : [stamped, ...list]
  }
  const publish = (a: Announcement) => {
    const before = org.announcements
    commit(upsert({ ...a, status: 'live', publishedAt: new Date().toISOString() }))
    showToast(`${a.title.trim()} is live`, { label: 'Undo', run: () => commit(before) })
    setPublishing(null)
    setEditing(null)
  }
  const unpublish = (a: Announcement) => {
    const before = org.announcements
    commit(upsert({ ...a, status: 'draft' }))
    showToast(`${a.title} is a draft again`, { label: 'Undo', run: () => commit(before) })
  }

  const menu = (a: Announcement): MenuItem[] => [
    { id: 'edit', label: 'Edit' },
    a.status === 'live' ? { id: 'unpublish', label: 'Unpublish' } : { id: 'publish', label: 'Publish', disabled: !a.title.trim() },
    { id: 'delete', label: 'Delete', danger: true },
  ]
  const onMenu = (a: Announcement, id: string) => {
    if (id === 'edit') setEditing(a)
    else if (id === 'publish') setPublishing(a)
    else if (id === 'unpublish') unpublish(a)
    else if (id === 'delete') setDeleting(a)
  }
  const newButton = (
    <Button variant="brand" icon={Plus} onClick={() => setEditing(blank())}>
      New announcement
    </Button>
  )

  return (
    <div className="bpage borg">
      <PageHead title="Announcements" caption="Banners on the User Dashboard and in the console." />
      <SavedLine mark={org.saved.announcements} />

      {org.announcements.length === 0 ? (
        <EmptyState icon={Megaphone} title="No announcements yet" action={newButton} />
      ) : (
        <>
          <div className="borg__bar-row">{newButton}</div>
          <div className="btable-wrap">
            <div className="btable__scroll">
              <table className="btable borg__anntable">
                <thead>
                  <tr>
                    <th scope="col">Announcement</th>
                    <th scope="col">Who sees it</th>
                    <th scope="col">Status</th>
                    <th scope="col">Last change</th>
                    <th scope="col">
                      <span className="u-sr">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {org.announcements.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <span className="borg__anntitle">
                          {a.tone === 'warning' ? <AlertTriangle size={14} strokeWidth={2} aria-label="Warning" /> : <Info size={14} strokeWidth={2} aria-label="Info" />}
                          <button type="button" className="borg__annlink" onClick={() => setEditing(a)}>
                            {a.title || 'Untitled'}
                          </button>
                        </span>
                      </td>
                      <td className="borg__muted">{audienceLine(a, groupName)}</td>
                      <td>{a.status === 'live' ? <Badge tone="positive">Live</Badge> : <Badge tone="neutral">Draft</Badge>}</td>
                      <td className="borg__muted">{changeTime(a.updatedAt, new Date())}</td>
                      <td className="borg__actions">
                        <RowMenu label={`Actions for ${a.title || 'Untitled'}`} items={menu(a)} onSelect={(id) => onMenu(a, id)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {editing && (
        <AnnouncementEditor
          draft={editing}
          groups={groups}
          onClose={() => setEditing(null)}
          onSaveDraft={(a) => {
            commit(upsert({ ...a, status: a.status }))
            showToast(a.status === 'live' ? `${a.title.trim()} updated` : `${a.title.trim()} saved as a draft`)
            setEditing(null)
          }}
          onPublish={(a) => setPublishing(a)}
        />
      )}

      <Confirm
        open={!!publishing}
        onClose={() => setPublishing(null)}
        title="Publish this announcement?"
        confirmLabel="Publish"
        tone="info"
        destructive={false}
        onConfirm={() => publishing && publish(publishing)}
      >
        {publishing && (
          <>
            <strong>{publishing.title.trim()}</strong>
            {` goes up for ${audienceLine(publishing, groupName).toLowerCase()}`}
            {publishing.audience === 'admins' ? ', at the top of the console.' : publishing.audience === 'both' ? ', in the console and on the User Dashboard.' : ', on the User Dashboard.'}
          </>
        )}
      </Confirm>

      <Confirm
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this announcement?"
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (!deleting) return
          const before = org.announcements
          commit(org.announcements.filter((x) => x.id !== deleting.id))
          showToast(`${deleting.title || 'Announcement'} deleted`, { label: 'Undo', run: () => commit(before) })
          setDeleting(null)
        }}
      >
        {deleting && (
          <>
            <strong>{deleting.title || 'Untitled'}</strong>
            {deleting.status === 'live' ? ' comes down for everyone who sees it now.' : ' is a draft nobody has seen.'}
          </>
        )}
      </Confirm>
    </div>
  )
}

function AnnouncementEditor({
  draft: start,
  groups,
  onClose,
  onSaveDraft,
  onPublish,
}: {
  draft: Announcement
  groups: { id: string; name: string }[]
  onClose: () => void
  onSaveDraft: (a: Announcement) => void
  onPublish: (a: Announcement) => void
}) {
  const [a, setA] = useState<Announcement>(start)
  const set = (patch: Partial<Announcement>) => setA((x) => ({ ...x, ...patch }))
  const ready = a.title.trim().length > 0
  return (
    <Drawer
      open
      onClose={onClose}
      title={start.title ? 'Edit announcement' : 'New announcement'}
      width={560}
      actions={
        <>
          <Button variant="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="neutral" disabled={!ready} onClick={() => onSaveDraft(a)}>
            {a.status === 'live' ? 'Save' : 'Save draft'}
          </Button>
          {a.status !== 'live' && (
            <Button variant="brand" disabled={!ready} onClick={() => onPublish(a)}>
              Publish
            </Button>
          )}
        </>
      }
    >
      <div className="borg__editor">
        <Field label="Title">
          <span className="borg__inputwrap">
            <input className="borg__input" value={a.title} maxLength={TITLE_MAX} aria-label="Title" placeholder="MFA for everyone from 1 December" onChange={(e) => set({ title: e.target.value })} />
            <CharCount value={a.title} max={TITLE_MAX} />
          </span>
        </Field>
        <Field label="Message">
          <span className="borg__inputwrap">
            <textarea className="borg__input borg__textarea" value={a.text} maxLength={TEXT_MAX} rows={4} aria-label="Message" onChange={(e) => set({ text: e.target.value })} />
            <CharCount value={a.text} max={TEXT_MAX} />
          </span>
        </Field>
        <Field label="Kind">
          <Segments label="Kind" options={['info', 'warning'] as const} names={{ info: 'Info', warning: 'Warning' }} value={a.tone} onPick={(tone) => set({ tone })} />
        </Field>
        <Field label="Who sees it">
          <Segments label="Who sees it" options={['users', 'admins', 'both'] as const} names={AUDIENCE_NAMES} value={a.audience} onPick={(audience) => set({ audience })} />
        </Field>
        {a.audience !== 'admins' && (
          <Field label="End users in">
            <Picker
              label="End users in"
              size="md"
              width="fill"
              multiple
              placeholder="Every group"
              value={a.groups}
              options={groups.map((g) => ({ value: g.id, label: g.name }))}
              onChange={(id) => set({ groups: a.groups.includes(id) ? a.groups.filter((x) => x !== id) : [...a.groups, id] })}
            />
          </Field>
        )}
        <div className="bap__row">
          <span className="bap__label">Can be dismissed</span>
          <Toggle checked={a.dismissible} onChange={(dismissible) => set({ dismissible })} label="Can be dismissed" />
        </div>
        {a.title.trim() && (
          <div className="borg__annpreview" aria-hidden>
            <section className={`borg-banner${a.tone === 'warning' ? ' is-warning' : ''}`}>
              {a.tone === 'warning' ? <AlertTriangle className="borg-banner__ico" size={16} strokeWidth={2} /> : <Info className="borg-banner__ico" size={16} strokeWidth={2} />}
              <div className="borg-banner__body">
                <div className="borg-banner__title">{a.title}</div>
                {a.text && <div className="borg-banner__text">{a.text}</div>}
              </div>
            </section>
          </div>
        )}
      </div>
    </Drawer>
  )
}

