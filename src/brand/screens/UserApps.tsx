import { useEffect, useMemo, useState } from 'react'
import { AppWindow, Search } from 'lucide-react'

import { shownOnDashboard } from '../app-setup'
import { EmptyState, NoMatches } from '../empty'
import { AppLogo } from '../logos/AppLogo'
import { useBrand } from '../store'
import { SHOWCASE } from '../showcase'
import { DEFAULT_ORG, ORGANISATION, useOrganisation } from '../organisation'
import { Picker } from '../picker'
import { APP_LAUNCHER, LAUNCHER_VIEWS, SORTS, SORT_NAMES, appLink, launcherSections, markOpened, setHidden, toLauncherApp, toggleFavourite, updatePrefs, useLauncherPrefs, type LauncherApp, type LauncherSort } from '../user-launcher'
import { AppDetails, LauncherBody } from './app-launcher'
import { ViewSwitch } from './library-view'
import { UserAppsLayout } from './user-apps-layout'
import { AppsArt } from '../empty-art'
import { NEW_EMPTY_ART } from '../empty-art-phase'

/* -----------------------------------------------------------------------------
   The end user's landing screen: the apps they can sign in to.

   Copied in structure from the live end-user dashboard: a heading, a search and
   the app cards. The live page's "Show hidden apps" checkbox is left out: a
   person here has no way to hide an app, so it would do nothing.

   An application whose Sign-in options say not to show it on the end user
   dashboard is left out (13 Oct 2026, spec APP-CREATE-AND-ACCESS.md §5). The
   seed applications have no setup of their own and all show (`shownOnDashboard`);
   one added from the catalogue as OAuth starts hidden, the live form's default.
   -------------------------------------------------------------------------- */

/* The apps this person opened last, for the organisation's Recently used row: kept for the visit. */
const RECENT_KEY = 'idp.recentApps'
function readRecent(): string[] {
  try {
    const v: unknown = JSON.parse(window.sessionStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/* The page as it was before the launcher: the Dev handoff and Tester lines. */
function ClassicApps() {
  const { apps: all, showToast } = useBrand()
  const [q, setQ] = useState('')
  /* Customization → End-user dashboard (Design only): its layout, words and rows. Elsewhere the page is as it was. */
  const org = useOrganisation()
  const layout = ORGANISATION ? org.dashboard : null
  const [recent, setRecent] = useState<string[]>(readRecent)
  const openApp = (id: string, name: string) => {
    const next = [id, ...recent.filter((x) => x !== id)].slice(0, 4)
    setRecent(next)
    try {
      window.sessionStorage.setItem(RECENT_KEY, JSON.stringify(next))
    } catch {
      /* Not remembered past this page. */
    }
    showToast(SHOWCASE ? `Opening ${name} is coming soon.` : `Opening ${name} is not built in this prototype.`)
  }

  const apps = useMemo(() => all.filter((a) => shownOnDashboard(a.setup)), [all])
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return apps
    return apps.filter((a) => a.name.toLowerCase().includes(needle))
  }, [apps, q])

  return (
    <div className="bpage buapps">
      <header className="buapps__head">
        <h1>{layout?.heading || 'Sign in to your apps'}</h1>
        {(layout ? layout.caption : 'Apps your administrator has given you access to.') && (
          <p>{layout ? layout.caption : 'Apps your administrator has given you access to.'}</p>
        )}
      </header>

      {apps.length === 0 ? (
        <EmptyState
          art={NEW_EMPTY_ART && <AppsArt badge="check" />} icon={AppWindow}
          title="No apps yet"
          blurb="Apps your administrator gives you access to appear here."
        />
      ) : (
        <>
          <div className="buapps__bar">
            <label className="buapps__search">
              <Search size={15} strokeWidth={1.9} aria-hidden />
              <input
                type="search"
                value={q}
                placeholder="Search apps…"
                aria-label="Search apps"
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
          </div>

          {shown.length === 0 ? (
            <NoMatches noun="apps" query={q} onClear={() => setQ('')} />
          ) : layout ? (
            /* While searching, the matches alone, in the organisation's layout: no Featured or Recently used rows. */
            <UserAppsLayout
              d={q.trim() ? { ...layout, featured: [], recent: false } : layout}
              apps={shown.map((a) => ({ id: a.id, name: a.name, protocol: a.protocol }))}
              recent={recent}
              onOpen={openApp}
            />
          ) : (
            <ul className="buapps__grid">
              {shown.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    className="buapps__card"
                    onClick={() => showToast(SHOWCASE ? `Opening ${a.name} is coming soon.` : `Opening ${a.name} is not built in this prototype.`)}
                  >
                    <AppLogo appId={a.id} name={a.name} size={40} />
                    <span className="buapps__name">{a.name}</span>
                    <span className="buapps__proto">{a.protocol}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/* The User Dashboard as each person keeps it (user-launcher.ts, screens/app-launcher.tsx; Design only). The bar:
   the search on the left; the sort and the Cards / List switch on the right. Then Featured, Favourites, Recently used,
   All apps and the folded Hidden apps. */
function LauncherApps() {
  const { apps: all, showToast } = useBrand()
  const org = useOrganisation()
  const d = ORGANISATION ? org.dashboard : DEFAULT_ORG.dashboard
  const prefs = useLauncherPrefs()
  const [q, setQ] = useState('')
  const [details, setDetails] = useState<LauncherApp | null>(null)
  /* "Opened 2 hours ago" moves on while the page stays open. */
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(t)
  }, [])

  const apps: LauncherApp[] = useMemo(
    () => all.filter((a) => shownOnDashboard(a.setup)).map(toLauncherApp),
    [all],
  )
  const view = prefs.view ?? (d.layout === 'list' ? 'list' : 'cards')
  const sections = useMemo(() => launcherSections(apps, prefs, { featured: d.featured, recent: d.recent, sort: d.sort }, q, now), [apps, prefs, d.featured, d.recent, d.sort, q, now])
  const searching = q.trim() !== ''

  const open = (app: LauncherApp) => {
    markOpened(app.id)
    setNow(Date.now())
    showToast(SHOWCASE ? `Opening ${app.name} is coming soon.` : `Opening ${app.name} is not built in this prototype.`)
  }
  const copy = (app: LauncherApp) => {
    const failed = () => showToast('The link could not be copied')
    if (!navigator.clipboard) return failed()
    navigator.clipboard.writeText(appLink(app.id)).then(() => showToast('Link copied'), failed)
  }
  const actions = {
    open,
    copy,
    favourite: (app: LauncherApp) => toggleFavourite(app.id),
    details: (app: LauncherApp) => setDetails(app),
    hide: (app: LauncherApp, hide: boolean) => {
      setHidden(app.id, hide)
      if (hide) showToast(`${app.name} hidden`, { label: 'Undo', run: () => setHidden(app.id, false) })
      else showToast(`${app.name} is back on your dashboard`)
    },
  }

  return (
    <div className="bpage buapps">
      <header className="buapps__head">
        <h1>{d.heading || DEFAULT_ORG.dashboard.heading}</h1>
        {d.caption && <p>{d.caption}</p>}
      </header>

      {apps.length === 0 ? (
        <EmptyState
          art={NEW_EMPTY_ART && <AppsArt badge="check" />} icon={AppWindow}
          title="No apps yet"
          blurb="Apps your administrator gives you access to appear here."
        />
      ) : (
        <>
          <div className="buapps__bar bul-bar">
            <label className="buapps__search">
              <Search size={15} strokeWidth={1.9} aria-hidden />
              <input type="search" value={q} placeholder="Search apps…" aria-label="Search apps" onChange={(e) => setQ(e.target.value)} />
            </label>
            <div className="bul-bar__end">
              <Picker
                label="Sort"
                size="sm"
                value={prefs.sort}
                summary={`Sort: ${SORT_NAMES[prefs.sort]}`}
                options={SORTS.map((s) => ({ value: s, label: SORT_NAMES[s] }))}
                onChange={(v) => updatePrefs(() => ({ sort: v as LauncherSort }))}
              />
              <ViewSwitch value={view} onChange={(v) => updatePrefs(() => ({ view: v }))} label="App view" views={LAUNCHER_VIEWS} />
            </div>
          </div>

          {searching && [...sections.all, ...sections.hidden].length === 0 ? (
            <NoMatches noun="apps" query={q} onClear={() => setQ('')} />
          ) : (
            <LauncherBody sections={sections} view={view} prefs={prefs} now={now} labels={d.labels} actions={actions} searching={searching} />
          )}
        </>
      )}

      <AppDetails
        app={details}
        onClose={() => setDetails(null)}
        prefs={prefs}
        now={now}
        onOpen={(app) => {
          setDetails(null)
          open(app)
        }}
        onCopy={copy}
      />
    </div>
  )
}

export function UserApps() {
  return APP_LAUNCHER ? <LauncherApps /> : <ClassicApps />
}
