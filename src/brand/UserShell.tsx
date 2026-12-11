import { useState, type ReactNode } from 'react'
import { Languages, Moon, Sun } from 'lucide-react'

import { Tip } from './kit'
import { ProfileMenu } from './ProfileMenu'
import { Picker } from './picker'
import { useBrand } from './store'
import { useTheme } from './theme-mode'
import { SHOWCASE } from './showcase'
import { USER_DASH_PICKERS } from './user-dash/phase'
import { UserBell } from './user-dash/UserBell'
import { navFor, useUserDashVersion, USER_DASH_FIXED } from './user-dash/version'
import './user-dash/user-dash.css'

/* The proposed User Dashboard (user-dash/) reaches only the lines in its rollout entry: Design. */
const USER_DASH: boolean = proposedOnly('userDashboard')
const VERSIONS = [
  { value: 'today', label: 'Today' },
  { value: 'proposed', label: 'Proposed' },
]
import { AnnouncementBanners } from './announcement-banner'
import { APP_LAUNCHER } from './user-launcher'
import { proposedOnly } from './console/proposed-only'

/* -----------------------------------------------------------------------------
   The end-user site's chrome, which is the admin console's minus almost all of
   it.

   Measured off login.xecurify.com/moas/showenduserconfiguration. The whole
   navigation is a fixed top bar: the logo, two links, a language picker and the
   account menu. There is no rail, and the reason is not restraint — it is that
   there are two destinations. A rail exists to hold a tree; two items are a row.

     Dashboard   the apps you can sign in to
     Setup 2FA   the methods screen, in its end-user point of view

   Everything else an admin has — policies, zones, hooks, the builder — is not
   hidden from a person here, it simply is not part of their product. That is
   the difference this shell exists to show, and it is why the role lives on the
   store: a screen cannot decide it has different chrome.
   -------------------------------------------------------------------------- */

/* The places are navFor's (user-dash/version.ts): Today is the live pair, Dashboard and Setup 2FA. */

const LANGUAGES = ['English', 'Arabic', 'French', 'German', 'Italian', 'Portuguese', 'Spanish']

export function UserShell({ children }: { children: ReactNode }) {
  const { screen, go, users, account } = useBrand()
  /* The groups this person is in, for the announcements aimed at some groups only (Customization → Announcements). */
  const me = users.find((u) => u.id === account.id)
  const myGroups = me ? [me.groupId, ...(me.alsoGroupIds ?? [])] : []
  const [lang, setLang] = useState('English')
  /* The same theme as the console, so a round trip through the User Dashboard
     keeps it, and the same control to change it. */
  const [theme, setTheme] = useTheme()
  const next = theme === 'light' ? 'dark' : 'light'
  const [picked, setPicked] = useUserDashVersion()
  const version = USER_DASH ? picked : 'today'
  const NAV = navFor(version)

  return (
    /* `bus--fit`: the bar fits a phone (Design only, with the launcher; app-launcher.css). */
    <div className={`bus${APP_LAUNCHER ? ' bus--fit' : ''}`}>
      <header className="bus__top">
        <a className="bus__logo" href="#" onClick={(e) => e.preventDefault()} aria-label="Xecurify by miniOrange">
          {/* The dark wordmark as in the console's top bar (Shell.tsx): dark is Design only (rollout.ts darkSweep). */}
          <img src={theme === 'dark' ? '/xecurify-logo-dark.png' : '/xecurify-logo.png'} alt="Xecurify by miniOrange" />
        </a>

        <nav className="bus__nav" aria-label="Main">
          {NAV.map((item) => {
            const on = item.on.includes(screen.name)
            return (
              <button
                key={item.label}
                type="button"
                className={`bus__navitem ${on ? 'is-on' : ''}`}
                aria-current={on ? 'page' : undefined}
                onClick={() => go(item.screen)}
              >
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className="bus__right">
          {USER_DASH && USER_DASH_PICKERS && !USER_DASH_FIXED && (
            <span className="bud-switch">
            <Picker
              label="User Dashboard"
              prefix="User Dashboard"
              size="md"
              value={version}
              options={VERSIONS}
              onChange={(v) => {
                setPicked(v === 'proposed' ? 'proposed' : 'today')
                /* My account exists only in Proposed: leaving it lands on the apps. */
                if (v !== 'proposed' && screen.name === 'account') go({ name: 'apps' })
              }}
            />
            </span>
          )}
          {/* The live bar carries a language picker, and it is worth keeping
              rather than dropping as chrome: it is the clearest single signal
              that this site is for everyone in the tenant, not for the person
              who configured it. */}
          <label className="bus__lang">
            <Languages size={18} strokeWidth={1.7} aria-hidden />
            <span className="u-sr-only">Language</span>
            <Picker
              label="Language"
              value={lang}
              options={LANGUAGES.map((l) => ({ value: l, label: l }))}
              onChange={setLang}
            />
          </label>
          {/* Light only in the showcase build — see theme-mode.ts. */}
          {!SHOWCASE && (
            <Tip text={`Switch to ${next} theme`}>
              <button type="button" className="bshell__icon" onClick={() => setTheme(next)} aria-label={`Switch to ${next} theme`}>
                {theme === 'light' ? <Moon size={20} strokeWidth={1.7} /> : <Sun size={20} strokeWidth={1.7} />}
              </button>
            </Tip>
          )}
          {version === 'proposed' && <UserBell />}
          <ProfileMenu />
        </div>
      </header>

      <main className="bus__main">
        <AnnouncementBanners side="users" groups={myGroups} />
        {children}
      </main>
    </div>
  )
}

