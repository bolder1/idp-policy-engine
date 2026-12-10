import { motion } from 'motion/react'

import { initials } from '../../../../data'
import { AppLogo } from '../../../../logos/AppLogo'
import { EASE_OUT, usePlay } from '../play-state'

/* -----------------------------------------------------------------------------
   The application, once the person is in (scenes page, owner 10 Dec 2026:
   "this dashboard skeleton can be better, for all"). Any app can be the
   one signed in to, so it stays a skeleton, but the skeleton of an app:
   its top bar with nav, search and the person's face; a side menu with the
   first item open; the success line; three figure cards; a list of rows.
   The success mark lands first, then the page fills in behind it.
   -------------------------------------------------------------------------- */

const NAV = [56, 44, 50]
const MENU = [64, 52, 58, 46, 54]
const ROWS = [0, 1, 2, 3]

export function AppHomeV2({ appId, appName, person }: { appId: string; appName: string; person: { name: string; email: string } | null }) {
  const { reduced } = usePlay()
  const name = person?.name ?? ''
  /* The page's parts fade in one after another, after the success line. */
  const fill = (i: number) =>
    reduced ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.3, delay: 0.5 + i * 0.07, ease: EASE_OUT } }
  return (
    <div className="tah">
      <div className="tah__bar">
        <span className="tah__brand">
          <AppLogo appId={appId} name={appName} size={16} />
          <span className="tah__appname">{appName}</span>
        </span>
        <span className="tah__nav" aria-hidden>
          {NAV.map((w, i) => (
            <span key={i} className={`tah__navitem${i === 0 ? ' is-on' : ''}`} style={{ width: w }} />
          ))}
        </span>
        <span className="tah__search" aria-hidden />
        {name && (
          <span className="tah__avatar" aria-hidden>
            {initials(name)}
          </span>
        )}
      </div>
      <div className="tah__body">
        <motion.span className="tah__menu" aria-hidden {...fill(0)}>
          {MENU.map((w, i) => (
            <span key={i} className={`tah__menuitem${i === 0 ? ' is-on' : ''}`}>
              <span className="tah__menuicon" />
              <span className="tah__line" style={{ width: w }} />
            </span>
          ))}
        </motion.span>
        <div className="tah__main">
          <div className="tah__welcome">
            <motion.span
              className="tah__mark"
              aria-hidden
              initial={reduced ? false : { opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.12 }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <motion.path
                  d="M5 12.5l4.2 4.2L19 7"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={reduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.34, delay: 0.3, ease: EASE_OUT }}
                />
              </svg>
            </motion.span>
            <motion.div
              className="tah__hello"
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.36, ease: EASE_OUT }}
            >
              <p className="tah__h">Signed in to {appName}</p>
              {name && <p className="tah__who">{name}</p>}
            </motion.div>
          </div>
          <div className="tah__stats" aria-hidden>
            {[0, 1, 2].map((i) => (
              <motion.span key={i} className="tah__stat" {...fill(1 + i)}>
                <span className="tah__line is-faint" style={{ width: 44 }} />
                <span className="tah__line is-big" style={{ width: 30 + i * 8 }} />
              </motion.span>
            ))}
          </div>
          <motion.div className="tah__list" aria-hidden {...fill(4)}>
            <span className="tah__listhead">
              <span className="tah__line" style={{ width: 70 }} />
              <span className="tah__line is-faint" style={{ width: 36 }} />
            </span>
            {ROWS.map((i) => (
              <span key={i} className="tah__row">
                <span className="tah__dot" />
                <span className="tah__rowtext">
                  <span className="tah__line" style={{ width: 90 - i * 10 }} />
                  <span className="tah__line is-faint" style={{ width: 60 + i * 6 }} />
                </span>
                <span className="tah__line is-faint" style={{ width: 32 }} />
              </span>
            ))}
          </motion.div>
        </div>
      </div>
    </div>
  )
}
