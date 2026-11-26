import { useMemo, useState } from 'react'
import { AppWindow, Search } from 'lucide-react'

import { shownOnDashboard } from '../app-setup'
import { EmptyState, NoMatches } from '../empty'
import { AppLogo } from '../logos/AppLogo'
import { useBrand } from '../store'
import { SHOWCASE } from '../showcase'
import { ORGANISATION, useOrganisation } from '../organisation'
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

export function UserApps() {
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
