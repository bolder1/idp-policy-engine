import { useId, useMemo, useState } from 'react'
import { ChevronRight, Eye, EyeOff, ExternalLink, Info, Link2, Star, StarOff } from 'lucide-react'

import { TENANT_DENY_CONTACT } from '../data'
import { Badge, Button, Drawer, RowMenu, Tip, type MenuItem } from '../kit'
import { AppLogo } from '../logos/AppLogo'
import type { EndUserDashboard } from '../organisation'
import {
  assignedAt,
  dayLabel,
  firstPrefs,
  isNewToYou,
  lastOpenedCell,
  launcherSections,
  openedLabel,
  type LauncherApp,
  type LauncherPrefs,
  type LauncherSections,
  type LauncherView,
} from '../user-launcher'

/* -----------------------------------------------------------------------------
   The User Dashboard's apps as cards or a list (user-launcher.ts; Design only, rollout.ts `appLauncher`).

   A card: the logo, the name and a New mark; the admin's description on one line; when you last opened it and the
   sign-in type. A row says the same in columns. Both carry a star and a ⋯ menu (Open, favourites, Copy link, Details,
   Hide). The whole card opens the app; the star and the menu sit beside it, never inside the button.

   Drawn read-only too, as the End-user dashboard page's preview: no `actions`, so no menu and a star that only shows.
   -------------------------------------------------------------------------- */

export interface LauncherActions {
  open: (app: LauncherApp) => void
  favourite: (app: LauncherApp) => void
  hide: (app: LauncherApp, hide: boolean) => void
  copy: (app: LauncherApp) => void
  details: (app: LauncherApp) => void
}

interface Ctx {
  prefs: Pick<LauncherPrefs, 'favourites' | 'hidden' | 'opened'>
  now: number
  /** App names on cards (the organisation's App names switch). */
  labels: boolean
  actions?: LauncherActions
}

function StarToggle({ app, ctx }: { app: LauncherApp; ctx: Ctx }) {
  const on = ctx.prefs.favourites.includes(app.id)
  if (!ctx.actions) return on ? <Star className="bul-star is-on is-still" size={16} strokeWidth={1.9} aria-label="Favourite" /> : null
  const label = on ? `Remove ${app.name} from favourites` : `Add ${app.name} to favourites`
  return (
    <Tip text={on ? 'Remove from favourites' : 'Add to favourites'}>
      <button type="button" className={`bul-star${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={label} onClick={() => ctx.actions?.favourite(app)}>
        <Star size={16} strokeWidth={1.9} aria-hidden />
      </button>
    </Tip>
  )
}

function AppMenu({ app, ctx }: { app: LauncherApp; ctx: Ctx }) {
  const actions = ctx.actions
  if (!actions) return null
  const fav = ctx.prefs.favourites.includes(app.id)
  const hidden = ctx.prefs.hidden.includes(app.id)
  const items = (
    [
    { id: 'open', label: 'Open', icon: ExternalLink },
    hidden ? null : { id: 'fav', label: fav ? 'Remove from favourites' : 'Add to favourites', icon: fav ? StarOff : Star },
    { id: 'copy', label: 'Copy link', icon: Link2 },
    { id: 'details', label: 'Details', icon: Info },
    hidden ? { id: 'show', label: 'Show on my dashboard', icon: Eye, divide: true } : { id: 'hide', label: 'Hide from my dashboard', icon: EyeOff, divide: true },
    ] as (MenuItem | null)[]
  ).filter((x): x is MenuItem => x !== null)
  return (
    <RowMenu
      label={`Actions for ${app.name}`}
      items={items}
      onSelect={(id) => {
        if (id === 'open') actions.open(app)
        else if (id === 'fav') actions.favourite(app)
        else if (id === 'copy') actions.copy(app)
        else if (id === 'details') actions.details(app)
        else if (id === 'hide') actions.hide(app, true)
        else if (id === 'show') actions.hide(app, false)
      }}
    />
  )
}

function NewMark() {
  return <Badge tone="info">New</Badge>
}

function AppCard({ app, ctx }: { app: LauncherApp; ctx: Ctx }) {
  const fresh = isNewToYou(app, ctx.prefs, ctx.now)
  const body = ctx.labels ? (
    <>
      <span className="bul-card__top">
        <AppLogo appId={app.id} name={app.name} size={36} />
        {fresh && <NewMark />}
      </span>
      <span className="bul-card__name">{app.name}</span>
      <span className="bul-card__desc" title={app.description || undefined}>
        {app.description || ' '}
      </span>
      <span className="bul-card__foot">
        <span>{openedLabel(ctx.prefs.opened[app.id], ctx.now)}</span>
        <span className="bul-card__proto">{app.protocol}</span>
      </span>
    </>
  ) : (
    <span className="bul-card__top">
      <AppLogo appId={app.id} name={app.name} size={36} />
      {fresh && <NewMark />}
    </span>
  )
  return (
    <li className={`bul-card${ctx.labels ? '' : ' is-bare'}`}>
      {ctx.actions ? (
        <button type="button" className="bul-card__open" aria-label={ctx.labels ? undefined : app.name} title={ctx.labels ? undefined : app.name} onClick={() => ctx.actions?.open(app)}>
          {body}
        </button>
      ) : (
        <div className="bul-card__open">{body}</div>
      )}
      <span className="bul-card__tools">
        <StarToggle app={app} ctx={ctx} />
        <AppMenu app={app} ctx={ctx} />
      </span>
    </li>
  )
}

/* Every section's table shares one set of column widths (on the cells, so a column dropped at a narrow width never
   shifts the rest), and the columns line up down the page; only the first shows its header row (the rest keep theirs
   for screen readers). Read-only, the empty tools column goes. */
function AppTable({ apps, ctx, caption, continued }: { apps: readonly LauncherApp[]; ctx: Ctx; caption: string; continued: boolean }) {
  /* A later table's header row stays in the layout (fixed tables take their widths from it) at no height. */
  const head = (words: string) => <span className={continued ? 'u-sr-only' : undefined}>{words}</span>
  return (
    <table className={`bul-table${continued ? ' is-continued' : ''}${ctx.actions ? '' : ' is-still'}`}>
      <caption className="u-sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className="bul-c-app">
            {head('App')}
          </th>
          <th scope="col" className="bul-c-desc">
            {head('Description')}
          </th>
          <th scope="col" className="bul-c-sign">
            {head('Sign-in')}
          </th>
          <th scope="col" className="bul-c-last">
            {head('Last opened')}
          </th>
          <th scope="col" className="bul-c-tools">
            <span className="u-sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {apps.map((app) => {
          const name = (
            <>
              <AppLogo appId={app.id} name={app.name} size={28} />
              <span className="bul-table__text">
                <span className="bul-table__name" title={app.name}>
                  {app.name}
                </span>
                {/* The Last opened column, folded under the name where the list is too narrow for it. */}
                <span className="bul-table__sub">{openedLabel(ctx.prefs.opened[app.id], ctx.now)}</span>
              </span>
              {isNewToYou(app, ctx.prefs, ctx.now) && <NewMark />}
            </>
          )
          return (
            <tr key={app.id}>
              <td className="bul-c-app">
                {ctx.actions ? (
                  <button type="button" className="bul-table__open" onClick={() => ctx.actions?.open(app)}>
                    {name}
                  </button>
                ) : (
                  <span className="bul-table__open">{name}</span>
                )}
              </td>
              <td className="bul-c-desc bul-table__desc">{app.description ? <span title={app.description}>{app.description}</span> : <span className="bul-muted">No description</span>}</td>
              <td className="bul-c-sign bul-muted">{app.protocol}</td>
              <td className="bul-c-last">{lastOpenedCell(ctx.prefs.opened[app.id], ctx.now)}</td>
              <td className="bul-c-tools bul-table__tools">
                <StarToggle app={app} ctx={ctx} />
                <AppMenu app={app} ctx={ctx} />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function Apps({ apps, view, ctx, caption, continued = false }: { apps: readonly LauncherApp[]; view: LauncherView; ctx: Ctx; caption: string; continued?: boolean }) {
  return view === 'list' ? (
    <AppTable apps={apps} ctx={ctx} caption={caption} continued={continued} />
  ) : (
    <ul className={`bul-cards${ctx.labels ? '' : ' is-bare'}`} aria-label={caption}>
      {apps.map((a) => (
        <AppCard key={a.id} app={a} ctx={ctx} />
      ))}
    </ul>
  )
}

function Section({ title, apps, view, ctx, titled = true, continued = false }: { title: string; apps: readonly LauncherApp[]; view: LauncherView; ctx: Ctx; titled?: boolean; continued?: boolean }) {
  if (apps.length === 0) return null
  return (
    <section className="bul-section" aria-label={title}>
      {titled && <h2 className="bul-section__title">{title}</h2>}
      <Apps apps={apps} view={view} ctx={ctx} caption={title} continued={continued} />
    </section>
  )
}

/** Hidden apps: folded shut, at the bottom. Open while a search finds one. */
function HiddenFold({ apps, view, ctx, searching, continued }: { apps: readonly LauncherApp[]; view: LauncherView; ctx: Ctx; searching: boolean; continued: boolean }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  if (apps.length === 0) return null
  const shown = open || searching
  return (
    <section className="bul-section bul-hidden" aria-label="Hidden apps">
      <button type="button" className="bul-hidden__toggle" aria-expanded={shown} aria-controls={id} onClick={() => setOpen((o) => !o)} disabled={searching}>
        <ChevronRight size={16} strokeWidth={1.9} className={shown ? 'is-open' : ''} aria-hidden />
        Hidden apps
      </button>
      <div id={id} hidden={!shown}>
        <Apps apps={apps} view={view} ctx={ctx} caption="Hidden apps" continued={continued} />
      </div>
    </section>
  )
}

/** Every section, top to bottom. All apps carries its title only when a row above it shows. */
export function LauncherBody({ sections, view, prefs, now, labels, actions, searching = false }: { sections: LauncherSections; view: LauncherView; searching?: boolean } & Ctx) {
  const ctx: Ctx = { prefs, now, labels, actions }
  const above = sections.featured.length + sections.favourites.length + sections.recent.length > 0
  return (
    <div className="bul">
      <Section title="Featured" apps={sections.featured} view={view} ctx={ctx} />
      <Section title="Favourites" apps={sections.favourites} view={view} ctx={ctx} continued={sections.featured.length > 0} />
      <Section title="Recently used" apps={sections.recent} view={view} ctx={ctx} continued={sections.featured.length + sections.favourites.length > 0} />
      <Section title="All apps" apps={sections.all} view={view} ctx={ctx} titled={above} continued={above} />
      {actions && <HiddenFold apps={sections.hidden} view={view} ctx={ctx} searching={searching} continued={sections.all.length > 0} />}
    </div>
  )
}

/** One app's details: what the admin wrote about it, when you last opened it, when it was added, and who helps. */
export function AppDetails({ app, onClose, prefs, now, onOpen, onCopy }: { app: LauncherApp | null; onClose: () => void; prefs: Pick<LauncherPrefs, 'opened'>; now: number; onOpen: (app: LauncherApp) => void; onCopy: (app: LauncherApp) => void }) {
  return (
    <Drawer
      open={!!app}
      onClose={onClose}
      title={app?.name ?? 'App'}
      width={440}
      head={
        app && (
          <div className="bul-details__head">
            <AppLogo appId={app.id} name={app.name} size={40} />
            <h2>{app.name}</h2>
          </div>
        )
      }
      actions={
        app && (
          <>
            <Button variant="neutral" icon={Link2} onClick={() => onCopy(app)}>
              Copy link
            </Button>
            <Button variant="brand" icon={ExternalLink} onClick={() => onOpen(app)}>
              Open app
            </Button>
          </>
        )
      }
    >
      {app && (
        <div className="bul-details">
          <p className={app.description ? 'bul-details__desc' : 'bul-details__desc bul-muted'}>{app.description || 'No description'}</p>
          <dl className="bul-details__facts">
            <dt>Sign-in</dt>
            <dd>{app.protocol}</dd>
            <dt>Last opened</dt>
            <dd>{lastOpenedCell(prefs.opened[app.id], now)}</dd>
            <dt>Added</dt>
            <dd>{dayLabel(assignedAt(app, now))}</dd>
            <dt>Help</dt>
            <dd>{TENANT_DENY_CONTACT}</dd>
          </dl>
        </div>
      )}
    </Drawer>
  )
}

/** The End-user dashboard page's preview: the organisation's layout over the seeded person, the first `limit` apps. */
export function LauncherPreview({ d, apps, limit = 9 }: { d: EndUserDashboard; apps: readonly LauncherApp[]; limit?: number }) {
  const [now] = useState(Date.now)
  const prefs = useMemo(() => firstPrefs(now), [now])
  const s = launcherSections(apps, prefs, { featured: d.featured, recent: d.recent, sort: d.sort }, '', now)
  return <LauncherBody sections={{ ...s, all: s.all.slice(0, limit), hidden: [] }} view={d.layout === 'list' ? 'list' : 'cards'} prefs={prefs} now={now} labels={d.labels} />
}
