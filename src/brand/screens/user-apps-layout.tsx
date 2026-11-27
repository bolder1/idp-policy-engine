import { AppLogo } from '../logos/AppLogo'
import type { EndUserDashboard } from '../organisation'

/* -----------------------------------------------------------------------------
   The User Dashboard's apps as the organisation lays them out (Customization → End-user dashboard; organisation.ts,
   Design only): drawn on the User Dashboard itself (UserApps.tsx) and as its preview on the settings page.
   -------------------------------------------------------------------------- */

/** The User Dashboard as it will look under `d`: the organisation's heading, its featured apps, Recently used, then the
    rest in a grid or a list. `recent` is the apps this person opened last, newest first; `limit` caps the rest after
    they are ordered, for a preview. */
export function UserAppsLayout({ d, apps, recent, onOpen, limit }: { d: EndUserDashboard; apps: { id: string; name: string; protocol: string }[]; recent: string[]; onOpen?: (id: string, name: string) => void; limit?: number }) {
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)
  const featured = d.featured.map((id) => apps.find((a) => a.id === id)).filter((a): a is (typeof apps)[number] => !!a)
  /* A featured app is already at the top: Recently used skips it rather than show it twice. */
  const recentApps = d.recent
    ? recent
        .filter((id) => !d.featured.includes(id))
        .map((id) => apps.find((a) => a.id === id))
        .filter((a): a is (typeof apps)[number] => !!a)
        .slice(0, 4)
    : []
  const rest = apps.filter((a) => !d.featured.includes(a.id))
  const ordered = d.sort === 'az' ? [...rest].sort(byName) : rest
  const sorted = limit === undefined ? ordered : ordered.slice(0, limit)
  const grid = (list: typeof apps) => (
    <ul className={`buapps__grid${d.layout === 'list' ? ' is-list' : ''}${d.labels ? '' : ' is-bare'}`}>
      {list.map((a) => (
        <li key={a.id}>
          <button type="button" className="buapps__card" aria-label={d.labels ? undefined : a.name} title={d.labels ? undefined : a.name} onClick={() => onOpen?.(a.id, a.name)}>
            <AppLogo appId={a.id} name={a.name} size={d.layout === 'list' ? 28 : 40} />
            <span className="buapps__name">{a.name}</span>
            <span className="buapps__proto">{a.protocol}</span>
          </button>
        </li>
      ))}
    </ul>
  )
  return (
    <>
      {featured.length > 0 && (
        <section className="buapps__section" aria-label="Featured">
          <h2 className="buapps__section-title">Featured</h2>
          {grid(featured)}
        </section>
      )}
      {recentApps.length > 0 && (
        <section className="buapps__section" aria-label="Recently used">
          <h2 className="buapps__section-title">Recently used</h2>
          {grid(recentApps)}
        </section>
      )}
      <section className="buapps__section" aria-label="All apps">
        {(featured.length > 0 || recentApps.length > 0) && <h2 className="buapps__section-title">All apps</h2>}
        {grid(sorted)}
      </section>
    </>
  )
}

