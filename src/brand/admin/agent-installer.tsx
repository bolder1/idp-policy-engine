import { motion, useReducedMotion } from 'motion/react'
import { Download, ExternalLink, X } from 'lucide-react'

import { Button } from '../kit'
import { Picker } from '../picker'
import { NewBuilderButton } from '../migrate/new-builder-button'
import { BUTTON_ONLY, type InstallerLook } from './agent-installer-look'
/* The migration banner's blue button (.bnbb) is styled there. */
import '../migrate/old-policies.css'
import './agent-installer.css'

/* -----------------------------------------------------------------------------
   The MFA agent installer, off the All devices toolbar (rollout `mfaInstallerMove`; owner, 18 Dec 2026: "move the
   MFA agent installer button from the top … one version that adds only a button, one that adds a banner").
   The banner keeps its first layout, the words and the download on the left and the agent in rings on the right, in
   the migration banner's light colours (owner, 18 Dec 2026: "too highlighted … I like the old [layout]"). One button:
   it opens the device profile's Download the Device Agent pop-up, which lists the platforms (owner, 18 Dec 2026).
   Button is the default version.
   -------------------------------------------------------------------------- */

export function InstallerLookPicker({ look, onChange }: { look: InstallerLook; onChange: (v: string) => void }) {
  /* The button only (rollout `mfaInstallerButtonOnly`): no pick to make. */
  if (BUTTON_ONLY) return null
  return (
    <Picker
      label="Installer version"
      size="sm"
      prefix="Installer"
      value={look}
      options={[
        { value: 'button', label: 'Button' },
        { value: 'banner', label: 'Banner' },
      ]}
      onChange={onChange}
    />
  )
}

export function InstallerBanner({ onDownload, onHide }: { onDownload: () => void; onHide: () => void }) {
  const reduce = useReducedMotion() === true
  return (
    <section className="bagi" aria-labelledby="bagi-title">
      <div className="bagi__text">
        <h2 id="bagi-title" className="bagi__title">Add MFA to every computer sign-in</h2>
        <p>Install the agent on Windows, macOS and Linux. Each computer is listed here once it checks in.</p>
        <div className="bagi__acts">
          <NewBuilderButton label="Download MFA agent" icon={Download} door={false} onOpen={onDownload} />
          <Button variant="link" size="sm" iconRight={ExternalLink} onClick={() => window.open('https://www.miniorange.com/', '_blank', 'noopener')}>
            Setup guide
          </Button>
        </div>
      </div>
      <span className="bagi__art" aria-hidden>
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className={`bagi__ring bagi__ring--${i}`}
            initial={false}
            animate={reduce ? undefined : { opacity: [0.9, 0.4, 0.9] }}
            transition={reduce ? undefined : { duration: 5, delay: i * 0.7, repeat: Infinity, ease: 'easeInOut' }}
          />
        ))}
        <AgentArt reduce={reduce} />
      </span>
      <button type="button" className="bagi__hide" aria-label="Hide the installer banner" onClick={onHide}>
        <X size={14} strokeWidth={2} />
      </button>
    </section>
  )
}

/* The agent, drawn like the migration banner's mark (move-banner.tsx BannerMark): a computer with a sign-in on its
   screen, and a shield with a tick at its corner, the agent standing guard. The screen's code dots take turns lighting, as a second factor waits. Reduced motion holds it still. Colours are the console's
   blues, through classes in agent-installer.css. */
function AgentArt({ reduce }: { reduce: boolean }) {
  return (
    <svg className="bagi__agent" viewBox="0 0 120 96" aria-hidden focusable="false">
      <defs>
        <linearGradient id="bagi-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="bagi__stop-a" />
          <stop offset="1" className="bagi__stop-b" />
        </linearGradient>
        <linearGradient id="bagi-shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="bagi__stop-c" />
          <stop offset="1" className="bagi__stop-d" />
        </linearGradient>
      </defs>
      {/* The computer */}
      <rect className="bagi__lid" x="12" y="14" width="76" height="52" rx="7" fill="url(#bagi-screen)" />
      <rect className="bagi__glass" x="19" y="21" width="62" height="38" rx="3" />
      <path className="bagi__base" d="M4 70 H96 L91 78 H9 Z" />
      {/* The sign-in on its screen: a face, a field, a row of code dots */}
      <circle className="bagi__ink" cx="50" cy="32" r="5" />
      <rect className="bagi__ink bagi__ink--soft" x="33" y="41" width="34" height="5" rx="2.5" />
      {[0, 1, 2, 3].map((i) => (
        <motion.circle
          key={i}
          className="bagi__dot"
          cx={38 + i * 8}
          cy="52"
          r="2.2"
          initial={false}
          animate={reduce ? undefined : { opacity: [0.35, 1, 0.35] }}
          transition={reduce ? undefined : { duration: 1.6, delay: i * 0.25, repeat: Infinity, repeatDelay: 1.2 }}
        />
      ))}
      {/* The agent's shield */}
      <g>
        <path className="bagi__shield" d="M96 40 L114 47 V61 C114 72 106 80 96 85 C86 80 78 72 78 61 V47 Z" fill="url(#bagi-shield)" />
        <path className="bagi__tick" d="M88 62 L94 68 L105 56" />
      </g>
    </svg>
  )
}
