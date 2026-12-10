import { AnimatePresence, motion } from 'motion/react'
import { Check, Grid3x3, MicOff, Phone as PhoneIcon, PhoneOff, ScanFace, Search, Volume2 } from 'lucide-react'
import type { ReactNode } from 'react'

import { EASE_OUT, PRESS, PRESS_T, isPressing, isScanning, usePlay, useTyped } from '../play-state'
import type { PhoneScreen } from '../script'

/* -----------------------------------------------------------------------------
   The phone, drawn as a phone (the scenes page's new look, owner 10 Dec 2026:
   "the mockups are very bad… generic and childish… more towards realistic").

   A real handset's parts, at a real handset's proportions: a thin dark frame,
   the camera's island, the status row (time, signal, Wi-Fi, battery) and the
   home bar. The lock screen is a wallpaper with the date over a large light
   clock and a frosted notification; a call is the full-screen incoming call
   with Decline and Accept; an authenticator is a list of accounts with the
   code in large grouped digits and its countdown; a push is the app's own
   sign-in request with Deny and Approve. Same scene data and the same play
   state as today's phone, so every film plays through it unchanged.

   Motion owns every move. phone-v2.css only places and colours.
   -------------------------------------------------------------------------- */

const CLOCK = '9:41'
const DATE = 'Wednesday, 10 December'
const SWAP = 0.18

export function PhoneV2({ screen }: { screen: PhoneScreen }) {
  const { reduced } = usePlay()
  const dark = isDark(screen)
  return (
    <div className="tpn" aria-hidden>
      <div className="tpn__glass">
        <AnimatePresence initial={false}>
          <motion.div
            key={keyOf(screen)}
            className={`tpn__screen is-${surfaceOf(screen)}`}
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? { opacity: 1 } : { opacity: 0, transition: { duration: 0.01, delay: SWAP } }}
            transition={{ duration: reduced ? 0 : SWAP }}
          >
            <StatusRow dark={dark} lock={surfaceOf(screen) === 'lock'} />
            <div className="tpn__body">
              <Body screen={screen} />
            </div>
            <span className={`tpn__home${dark ? ' is-light' : ''}`} />
          </motion.div>
        </AnimatePresence>
        <span className="tpn__island" />
      </div>
    </div>
  )
}

type Surface = 'lock' | 'call' | 'app' | 'camera'

function surfaceOf(s: PhoneScreen): Surface {
  if (s.kind === 'sms') return s.approved ? 'app' : 'lock'
  if (s.kind === 'push') return s.phase === 'notice' ? 'lock' : 'app'
  if (s.kind === 'call') return 'call'
  if (s.kind === 'scan') return s.done ? 'app' : 'camera'
  return 'app'
}

const isDark = (s: PhoneScreen) => surfaceOf(s) !== 'app'

const keyOf = (s: PhoneScreen) =>
  s.kind === 'push' ? `push:${s.phase === 'biometric' ? 'ask' : s.phase}` : s.kind === 'sms' ? `sms:${s.approved}` : s.kind === 'call' ? `call:${s.answered}` : s.kind === 'scan' ? `scan:${s.done}` : s.kind

/* --- The phone's own chrome ------------------------------------------------------------------ */

function StatusRow({ dark, lock }: { dark: boolean; lock: boolean }) {
  return (
    <div className={`tpn__status${dark ? ' is-light' : ''}`}>
      {/* A lock screen says the time large, and not again in the corner. */}
      <span className="tpn__time">{lock ? '' : CLOCK}</span>
      <span className="tpn__glyphs">
        <svg width="13" height="8" viewBox="0 0 13 8">
          <rect x="0" y="5" width="2.2" height="3" rx="0.6" />
          <rect x="3.5" y="3.5" width="2.2" height="4.5" rx="0.6" />
          <rect x="7" y="2" width="2.2" height="6" rx="0.6" />
          <rect x="10.5" y="0" width="2.2" height="8" rx="0.6" />
        </svg>
        <svg width="11" height="8" viewBox="0 0 11 8">
          <path d="M5.5 8 3.6 6a2.7 2.7 0 0 1 3.8 0Z" />
          <path d="M1.9 4.3a5.1 5.1 0 0 1 7.2 0L8.2 5.2a3.8 3.8 0 0 0-5.4 0Z" />
          <path d="M0 2.5a7.8 7.8 0 0 1 11 0l-.9.9a6.5 6.5 0 0 0-9.2 0Z" />
        </svg>
        <svg width="19" height="9" viewBox="0 0 19 9">
          <rect x="0.5" y="0.5" width="16" height="8" rx="2.4" className="tpn__batt" />
          <rect x="2" y="2" width="12" height="5" rx="1.2" />
          <rect x="17.3" y="3" width="1.4" height="3" rx="0.6" />
        </svg>
      </span>
    </div>
  )
}

function Body({ screen }: { screen: PhoneScreen }) {
  switch (screen.kind) {
    case 'sms':
      return screen.approved ? (
        <Done title="Sign-in approved" note="You can go back to your browser." />
      ) : (
        <Lock>
          <Notice app="Messages" mark="messages" title={screen.from}>
            {screen.code && <b>{screen.code}</b>} {screen.text}
            {screen.link && (
              <>
                {' '}
                <Tapped target="phone-link" className="tpn__link">
                  {screen.link}
                </Tapped>
              </>
            )}
          </Notice>
        </Lock>
      )
    case 'call':
      return <Call answered={screen.answered} code={screen.code} />
    case 'authenticator':
      return <Authenticator app={screen.app} issuer={screen.issuer} account={screen.account} code={screen.code} />
    case 'push':
      if (screen.phase === 'notice')
        return (
          <Lock>
            {/* Microsoft's words for it (Microsoft support, "Sign in using Authenticator"); the miniOrange app's, a pending request. */}
            <Notice app={screen.short} mark="push" title={screen.short === 'Microsoft' ? 'New sign-in request' : 'Sign-in request'}>
              {screen.account || 'Tap to respond.'}
            </Notice>
          </Lock>
        )
      if (screen.phase === 'approved') return <Done title="Sign-in approved" note="You can go back to your browser." />
      return <Push app={screen.app} short={screen.short} account={screen.account} number={screen.number} typed={screen.typed} biometric={screen.phase === 'biometric'} />
    case 'scan':
      return screen.done ? <Done title="Code scanned" note="Finish signing in on your computer." /> : <Scan app={screen.app} />
  }
}

/* --- Lock screen ------------------------------------------------------------------------------ */

function Lock({ children }: { children: ReactNode }) {
  return (
    <div className="tpn__lock">
      <span className="tpn__date">{DATE}</span>
      <span className="tpn__clock">{CLOCK}</span>
      <div className="tpn__stack">{children}</div>
      <span className="tpn__lockbtns">
        <span className="tpn__lockbtn" />
        <span className="tpn__lockbtn" />
      </span>
    </div>
  )
}

/** A notification landing on the lock screen, a beat after the phone does. */
function Notice({ app, mark, title, children }: { app: string; mark: 'messages' | 'push'; title: string; children: ReactNode }) {
  const { reduced } = usePlay()
  return (
    <motion.div
      className="tpn__notice"
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay: reduced ? 0 : 0.34, ease: EASE_OUT }}
    >
      <span className={`tpn__appicon is-${mark}`}>{mark === 'messages' ? <BubbleMark /> : <ShieldMark />}</span>
      <span className="tpn__ntext">
        {/* iOS: the app and "now" on the first row, the title bold under them, then the text (Apple HIG, Notifications). */}
        <span className="tpn__nhead">
          <span className="tpn__napp">{app}</span>
          <span className="tpn__nnow">now</span>
        </span>
        <b className="tpn__ntitle">{title}</b>
        <span className="tpn__nbody">{children}</span>
      </span>
    </motion.div>
  )
}

const BubbleMark = () => (
  <svg width="10" height="10" viewBox="0 0 24 24">
    <path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6L4.5 21l4.3-2.4c1 .3 2.1.4 3.2.4 5.5 0 10-3.6 10-8s-4.5-8-10-8Z" />
  </svg>
)
const ShieldMark = () => (
  <svg width="10" height="10" viewBox="0 0 24 24">
    <path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3Z" />
  </svg>
)

/* --- Tapping ------------------------------------------------------------------------------------ */

/** Something on the phone the person taps: a small press, and a touch ring where the finger lands. */
function Tapped({ target, className, children }: { target: 'phone-link' | 'phone-approve' | 'phone-answer'; className: string; children: ReactNode }) {
  const p = usePlay()
  const pressing = isPressing(p, target) && !p.reduced
  return (
    <motion.span key={pressing ? p.key : 'still'} className={`${className}${isPressing(p, target) ? ' is-pressed' : ''}`} initial={false} animate={pressing ? PRESS : { scale: 1 }} transition={PRESS_T}>
      {children}
      {pressing && (
        <motion.span className="tpn__touch" initial={{ opacity: 0.45, scale: 0.3 }} animate={{ opacity: 0, scale: 1.5 }} transition={{ duration: 0.42, ease: 'easeOut' }} />
      )}
    </motion.span>
  )
}

/* --- Done ---------------------------------------------------------------------------------------- */

function Done({ title, note }: { title: string; note: string }) {
  const { reduced } = usePlay()
  return (
    <div className="tpn__done">
      <motion.span className="tpn__donemark" initial={reduced ? false : { opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 24 }}>
        <Check size={20} strokeWidth={3} />
      </motion.span>
      <span className="tpn__h">{title}</span>
      <span className="tpn__p">{note}</span>
    </div>
  )
}

/* --- Call -------------------------------------------------------------------------------------- */

function Call({ answered, code }: { answered: boolean; code: string }) {
  return (
    <div className="tpn__call">
      <span className="tpn__caller">
        <span className="tpn__callname">miniOrange</span>
        <span className="tpn__callsub">{answered ? '0:04' : 'mobile'}</span>
      </span>
      {answered ? (
        <>
          <span className="tpn__spoken">
            <span className="tpn__spokenlabel">Your code is</span>
            <span className="tpn__spokencode">{code.split('').join(' ')}</span>
          </span>
          <span className="tpn__keys">
            <span className="tpn__key"><MicOff size={11} strokeWidth={2} /></span>
            <span className="tpn__key"><Grid3x3 size={11} strokeWidth={2} /></span>
            <span className="tpn__key"><Volume2 size={11} strokeWidth={2} /></span>
          </span>
          <span className="tpn__callrow is-end">
            <span className="tpn__round is-decline"><PhoneOff size={13} strokeWidth={2.2} /></span>
          </span>
        </>
      ) : (
        /* A locked iPhone answers by sliding, and offers no Decline (Apple, "Answer or decline incoming calls"). */
        <span className="tpn__slide">
          <Tapped target="phone-answer" className="tpn__knob">
            <PhoneIcon size={13} strokeWidth={2.2} />
          </Tapped>
          <span className="tpn__slideword">slide to answer</span>
        </span>
      )}
    </div>
  )
}

/* --- Authenticator ------------------------------------------------------------------------------ */

/* The person's accounts in the app: the tenant's, with its code live and its
   ring counting down, between two others of theirs, so it reads as the app
   they keep, not a card made for the film. */
function Authenticator({ app, issuer, account, code }: { app: string; issuer: string; account: string; code: string }) {
  return (
    <div className="tpn__app">
      <span className="tpn__appbar">
        <span className="tpn__apptitle">{app}</span>
      </span>
      <span className="tpn__search">
        <Search size={8} strokeWidth={2.4} /> Search
      </span>
      <span className="tpn__accts">
        <OtpRow issuer="GitHub" account="kmenon" code="318 604" dim />
        <OtpRow issuer={issuer} account={account} code={`${code.slice(0, 3)} ${code.slice(3)}`} live />
        <OtpRow issuer="Slack" account="kavya.m@mo.com" code="770 251" dim />
      </span>
    </div>
  )
}

function OtpRow({ issuer, account, code, live = false, dim = false }: { issuer: string; account: string; code: string; live?: boolean; dim?: boolean }) {
  const { reduced } = usePlay()
  const R = 5
  const C = 2 * Math.PI * R
  return (
    <span className={`tpn__acct${live ? ' is-live' : ''}${dim ? ' is-dim' : ''}`}>
      <span className="tpn__accttext">
        <span className="tpn__issuer">{issuer}</span>
        {account && <span className="tpn__acctname">{account}</span>}
        <span className="tpn__code">{code}</span>
      </span>
      <svg className="tpn__ring" width="14" height="14" viewBox="0 0 14 14">
        <circle cx="7" cy="7" r={R} className="tpn__ringbg" />
        <motion.circle
          cx="7"
          cy="7"
          r={R}
          className="tpn__ringfg"
          strokeDasharray={C}
          initial={{ strokeDashoffset: reduced || !live ? C * 0.4 : C * 0.12 }}
          animate={{ strokeDashoffset: C * 0.4 }}
          transition={{ duration: reduced || !live ? 0 : 3, ease: 'linear' }}
        />
      </svg>
    </span>
  )
}

/* --- Push -------------------------------------------------------------------------------------- */

function Push({ app, short, account, number, typed, biometric }: { app: string; short: string; account: string; number: string | null; typed: string; biometric: boolean }) {
  const p = usePlay()
  const { text, typing } = useTyped('number', typed)
  const scanning = isScanning(p, 'phone') && !p.reduced
  return (
    <div className="tpn__app">
      <span className="tpn__appbar is-small">
        <span className="tpn__appmark">
          <ShieldMark />
        </span>
        <span className="tpn__appname">{app || short}</span>
      </span>
      <div className="tpn__ask">
        <span className="tpn__h">Approve sign-in?</span>
        {account && <span className="tpn__p">{account}</span>}
        {number && (
          <>
            <span className="tpn__p is-ink">Enter the number shown to sign in.</span>
            <span className={`tpn__numfield${typing ? ' is-focus' : ''}`}>{text || <span className="tpn__ph">Enter number</span>}</span>
          </>
        )}
      </div>
      {biometric ? (
        <span className="tpn__faceid">
          {scanning && (
            <motion.span key={p.key} className="tpn__facering" initial={{ opacity: 0.6, scale: 0.8 }} animate={{ opacity: 0, scale: 1.7 }} transition={{ duration: 0.85, ease: 'easeOut' }} />
          )}
          <ScanFace size={22} strokeWidth={1.6} />
          <span className="tpn__facelabel">Face ID</span>
        </span>
      ) : (
        <span className="tpn__choices">
          {/* miniOrange's app: Accept and Deny (miniOrange FAQ, push troubleshooting). Number matching: "No, it's not me" and Yes. */}
          <span className="tpn__choice">{number ? 'No, it’s not me' : 'Deny'}</span>
          <Tapped target="phone-approve" className="tpn__choice is-yes">
            {number ? 'Yes' : short === 'miniOrange' ? 'Accept' : 'Approve'}
          </Tapped>
        </span>
      )}
    </div>
  )
}

/* --- Camera --------------------------------------------------------------------------------------- */

function Scan({ app }: { app: string }) {
  const p = usePlay()
  const scanning = isScanning(p, 'phone') && !p.reduced
  return (
    <div className="tpn__cam">
      <span className="tpn__camtitle">{app}</span>
      <span className="tpn__finder">
        <span className="tpn__corner is-tl" />
        <span className="tpn__corner is-tr" />
        <span className="tpn__corner is-bl" />
        <span className="tpn__corner is-br" />
        <QrArt />
        {scanning && <motion.span className="tpn__scanline" initial={{ y: 0 }} animate={{ y: [0, 56, 0] }} transition={{ duration: 0.9, ease: 'easeInOut' }} />}
      </span>
      <span className="tpn__camhint">Point at the code on your screen</span>
      <span className="tpn__camback">Cancel</span>
    </div>
  )
}

/* A QR code's look: finder squares in three corners and a fixed pattern of
   modules everywhere else, so the camera shows a code rather than an icon of one. */
const FINDERS = [
  [0, 0],
  [14, 0],
  [0, 14],
]
const inFinder = (x: number, y: number) => FINDERS.some(([fx, fy]) => x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7)
const MODULES = Array.from({ length: 21 * 21 }, (_, i) => [i % 21, Math.floor(i / 21)]).filter(([x, y]) => !inFinder(x, y) && (x * 7 + y * 13 + x * y) % 5 < 2)

function QrArt() {
  return (
    <svg className="tpn__qr" viewBox="0 0 21 21" shapeRendering="crispEdges">
      {FINDERS.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="7" height="7" />
          <rect x={x + 1} y={y + 1} width="5" height="5" className="tpn__qrgap" />
          <rect x={x + 2} y={y + 2} width="3" height="3" />
        </g>
      ))}
      {MODULES.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
      ))}
    </svg>
  )
}
