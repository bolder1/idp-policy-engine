import { AlertTriangle, Info, X } from 'lucide-react'

import { ORGANISATION, dismissAnnouncement, envLabel, liveFor, useDismissed, useOrganisation } from './organisation'

/* -----------------------------------------------------------------------------
   What the tenant's Organisation settings draw in the two shells (organisation.ts), Design only.
   -------------------------------------------------------------------------- */

/**
 * The live announcements for one side: the console's admins, or an end user in `groups`. Each is a bar above the page,
 * Info or Warning; a dismissible one goes for this reader, in this browser, when closed.
 */
export function AnnouncementBanners({ side, groups = [] }: { side: 'admins' | 'users'; groups?: readonly string[] }) {
  const org = useOrganisation()
  const gone = useDismissed()
  if (!ORGANISATION) return null
  const shown = liveFor(org.announcements, side, groups).filter((a) => !gone.includes(a.id))
  if (shown.length === 0) return null
  return (
    <div className={`borg-banners${side === 'users' ? ' is-user' : ''}`}>
      {shown.map((a) => {
        const Icon = a.tone === 'warning' ? AlertTriangle : Info
        return (
          <section key={a.id} className={`borg-banner${a.tone === 'warning' ? ' is-warning' : ''}`} role="status" aria-label={a.title}>
            <Icon className="borg-banner__ico" size={16} strokeWidth={2} aria-hidden />
            <div className="borg-banner__body">
              <div className="borg-banner__title">{a.title}</div>
              {a.text && <div className="borg-banner__text">{a.text}</div>}
            </div>
            {a.dismissible && (
              <button type="button" className="borg-banner__close" aria-label={`Dismiss ${a.title}`} onClick={() => dismissAnnouncement(a.id)}>
                <X size={14} strokeWidth={2} aria-hidden />
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}

/** The environment's name beside the console's logo, while one is set. */
export function EnvBadge() {
  const org = useOrganisation()
  const label = ORGANISATION ? envLabel(org.identity) : null
  if (!label) return null
  return (
    <span className="borg-env" title={`Environment: ${label}`}>
      {label}
    </span>
  )
}
