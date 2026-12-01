import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  Activity,
  AlertCircle,
  AppWindow,
  BatteryFull,
  ChevronDown,
  ChevronLeft,
  Clock,
  Globe,
  Hash,
  Inbox,
  KeyRound,
  LifeBuoy,
  ListChecks,
  type LucideIcon,
  MapPin,
  Monitor,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Signal,
  Smartphone,
  UserRoundCheck,
  Wifi,
} from 'lucide-react'

import { Seg } from '../board/Section'
import { AppLogo } from '../../logos/AppLogo'
import {
  DETAIL_FIELDS,
  EMAIL_STATUS,
  buttonLabel,
  fillWords,
  plainTextOf,
  shownFields,
  wordRuns,
  type DetailField,
  type EmailLook,
  type EmailOutcome,
  type EmailSample,
  type SignInEmail,
} from '../../policy-email'
import type { EmailAudience, EmailDelivery } from '../../data'

/* -----------------------------------------------------------------------------
   What the recipient sees, in a real mail app (owner, 28 Nov 2026: "a good SaaS experience … the frame should lean
   towards how a mail should look").

   THE FRAME. Desktop is a webmail reading pane, stripped to the email (owner, 28 Nov 2026: no rail, search, toolbar,
   star or reply): the subject with its Inbox label, the sender row with "to me", and the email.
   Phone is a phone mail app: a status bar, "‹ Inbox", the subject, the sender, the email full width. The inbox list is
   one tap back in both.

   THE EMAIL, three looks (owner: "both, switchable", over the research: Notion's alert is ~100 words, no images, one
   button; Moxie puts the sign-in's details before its one action; alerts must be urgent enough to act on and calm
   enough to trust, and say we never ask for a password):
   - Quiet: a white card on a grey page, logo top-left, a big headline, two short lines, the details as a clean
     label / value list, one dark full-width button, a calm "not you?" line, an anti-phishing footer.
   - Security: an IdP account alert (Google, Okta): a status bar, a banner, the account, the details, and "Yes, it
     was me" / "No, secure my account".
   - Plain text: the words alone, as the console's own templates send them.
   -------------------------------------------------------------------------- */

const FIELD_ICON: Record<DetailField, LucideIcon> = {
  app: AppWindow,
  time: Clock,
  device: Monitor,
  location: MapPin,
  ip: Globe,
  reason: AlertCircle,
  policy: ShieldCheck,
  rule: ListChecks,
  ref: Hash,
}
const STATUS_ICON: Record<EmailOutcome, LucideIcon> = { allow: UserRoundCheck, mfa: KeyRound, deny: ShieldX }
const buttonIcon = (o: EmailOutcome, a: EmailAudience): LucideIcon => (a === 'admins' ? Activity : o === 'deny' ? LifeBuoy : ShieldAlert)
const SAMPLE_APP_ID = 'salesforce'

/* The calm line under the button, for the person only: what to do if it was not them. */
const NOT_YOU: Record<EmailOutcome, string> = {
  allow: 'Not you? Change your password now.',
  mfa: 'Not you? Change your password now.',
  deny: 'Didn’t try to sign in? You can ignore this email.',
}

/** The sender's mark: the round part of the Xecurify logo, cropped from the wordmark. */
export function SenderMark({ size = 36 }: { size?: number }) {
  return (
    <span className="pem-sender" style={{ width: size, height: size }} aria-hidden>
      <img src="/xecurify-logo.png" alt="" style={{ height: size * 0.78 }} />
    </span>
  )
}

type Width = 'desktop' | 'phone'
type Place = 'inbox' | 'open'

const ADMIN_TO = 'admin@acme.com'
const FROM = 'MO Identity'
const FROM_ADDRESS = 'no-reply@xecurify.com'

const OLDER = [
  { from: 'Acme HR', subject: 'Holiday calendar for 2027', snippet: 'The office is closed on these days next year…', time: '9:15' },
  { from: 'Salesforce', subject: 'Your weekly summary', snippet: 'Here is what changed in your accounts this week…', time: 'Yesterday' },
  { from: 'IT help desk', subject: 'Laptop refresh, December', snippet: 'Book a slot to swap your laptop before the holidays…', time: 'Tue' },
]

/* The day's events on a summary: the sample's sign-in first, two more made up. */
const DIGEST = [
  { user: 'ava.patel', app: 'Salesforce', appId: 'salesforce', time: '10:42' },
  { user: 'r.mehta', app: 'Slack', appId: 'slack', time: '13:05' },
  { user: 'j.lee', app: 'AWS Console', appId: 'aws', time: '17:51' },
]

export function MailPreview({
  email,
  sample,
  delivery = 'instant',
  look = 'quiet',
  bare = false,
}: {
  email: SignInEmail
  sample: EmailSample
  delivery?: EmailDelivery
  look?: EmailLook
  /** Only the opened mail, with no inbox and no switches: for the email opened to look at from a rule. */
  bare?: boolean
}) {
  const reduce = useReducedMotion()
  const [width, setWidth] = useState<Width>('desktop')
  const [place, setPlace] = useState<Place>('open')
  const digest = email.audience === 'admins' && delivery === 'daily'
  const status = EMAIL_STATUS[email.outcome]
  const subject = digest ? `Daily summary: ${DIGEST.length} sign-in alerts` : fillWords(email.subject, sample) || 'No subject'
  const snippet = digest ? `${status.label} · ${DIGEST.map((d) => d.user).join(', ')}` : fillWords(look === 'plain' ? plainTextOf(email) : `${email.headline} – ${email.intro}`, sample).replace(/\s+/g, ' ')
  const to = email.audience === 'user' ? sample.person.email : ADMIN_TO
  const phone = width === 'phone'
  const slide = (dir: number) =>
    reduce ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } } : { initial: { opacity: 0, x: 18 * dir }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -18 * dir } }

  const body = digest ? <Digest email={email} /> : look === 'plain' ? <PlainBody email={email} sample={sample} /> : look === 'secure' ? <SecureBody email={email} sample={sample} to={to} /> : <QuietBody email={email} sample={sample} />

  /* Only the opened mail, as a mail client shows it: the subject, who it is from and to, the time, then the email.
     No device round it and no switches (owner, 1 Dec 2026, of a desktop screen on a stand: "remove the whole desktop and
     laptop view and give me a basic one … how a user consumes a mail, it should show in that way"). */
  if (bare)
    return (
      <div className="pem-pv">
        <div className="pem-app pem-read">
          <div className="pem-app__main">
            <div className="pem-app__pane">
              <article className="pem-app__open">
                <h3 className="pem-app__subject">
                  {subject}
                  <span className="pem-app__label">Inbox</span>
                </h3>
                <div className="pem-app__sender">
                  <SenderMark size={38} />
                  <span className="pem-app__who">
                    <span>
                      <b>{FROM}</b> <span className="pem-app__addr">&lt;{FROM_ADDRESS}&gt;</span>
                    </span>
                    <span className="pem-app__addr">
                      to {email.audience === 'user' ? 'me' : to} <ChevronDown size={12} aria-hidden />
                    </span>
                  </span>
                  <span className="pem-app__time">{digest ? '18:00' : '10:42'}</span>
                </div>
                <div className={`pem-canvas is-${look}`}>{body}</div>
              </article>
            </div>
          </div>
        </div>
      </div>
    )

  return (
    <div className="pem-pv">
      <div className="pem-pv__bar">
        <Seg
          label="Preview place"
          value={place}
          onChange={setPlace}
          options={[
            { value: 'inbox', label: 'Inbox', icon: Inbox },
            { value: 'open', label: 'Email' },
          ]}
        />
        <Seg
          label="Preview width"
          value={width}
          onChange={setWidth}
          options={[
            { value: 'desktop', label: 'Desktop', icon: Monitor },
            { value: 'phone', label: 'Phone', icon: Smartphone },
          ]}
        />
      </div>

      <div className={`pem-pv__stage is-${width}`}>
        <motion.div className={`pem-app ${phone ? 'is-phone' : ''}`} layout={!reduce} transition={{ type: 'spring', stiffness: 380, damping: 36 }}>
          {/* No rail and no search bar (owner, 28 Nov 2026: "remove"): the email and its own tools only. */}
          {phone && (
            <div className="pem-app__status" aria-hidden>
              <span>9:41</span>
              <span className="pem-app__statusicons">
                <Signal size={12} />
                <Wifi size={12} />
                <BatteryFull size={14} />
              </span>
            </div>
          )}
          <div className="pem-app__main">
            <div className="pem-app__pane">
              <AnimatePresence mode="wait" initial={false}>
                {place === 'inbox' ? (
                  <motion.ul key="inbox" className="pem-app__list" aria-label="Inbox" {...slide(-1)} transition={{ duration: 0.18 }}>
                    {phone && <li className="pem-app__phonehead">Inbox</li>}
                    {/* Each message in three lines, as a modern inbox lists it: sender and time, subject, a preview. */}
                    <li>
                      <button type="button" className="pem-inrow is-new" onClick={() => setPlace('open')}>
                        <SenderMark size={36} />
                        <span className="pem-inrow__text">
                          <span className="pem-inrow__top">
                            <span className="pem-inrow__from">{FROM}</span>
                            <span className="pem-inrow__time">{digest ? '18:00' : '10:42'}</span>
                          </span>
                          <span className="pem-inrow__subject">{subject}</span>
                          <span className="pem-inrow__snippet">{snippet}</span>
                        </span>
                      </button>
                    </li>
                    {OLDER.map((m) => (
                      <li key={m.subject}>
                        <div className="pem-inrow">
                          <span className="pem-inrow__avatar" aria-hidden>
                            {m.from.slice(0, 1)}
                          </span>
                          <span className="pem-inrow__text">
                            <span className="pem-inrow__top">
                              <span className="pem-inrow__from">{m.from}</span>
                              <span className="pem-inrow__time">{m.time}</span>
                            </span>
                            <span className="pem-inrow__subject">{m.subject}</span>
                            <span className="pem-inrow__snippet">{m.snippet}</span>
                          </span>
                        </div>
                      </li>
                    ))}
                  </motion.ul>
                ) : (
                  <motion.article key="open" className="pem-app__open" {...slide(1)} transition={{ duration: 0.18 }}>
                    {/* No toolbar (owner, 28 Nov 2026: "remove all this, no need"); the phone keeps its way back. */}
                    {phone && (
                      <button type="button" className="pem-app__phoneback" onClick={() => setPlace('inbox')}>
                        <ChevronLeft size={18} aria-hidden />
                        Inbox
                      </button>
                    )}
                    <h3 className="pem-app__subject">
                      {subject}
                      {!phone && <span className="pem-app__label">Inbox</span>}
                    </h3>
                    <div className="pem-app__sender">
                      <SenderMark size={phone ? 34 : 38} />
                      <span className="pem-app__who">
                        <span>
                          <b>{FROM}</b> {!phone && <span className="pem-app__addr">&lt;{FROM_ADDRESS}&gt;</span>}
                        </span>
                        <span className="pem-app__addr">
                          to {email.audience === 'user' ? 'me' : to} <ChevronDown size={12} aria-hidden />
                        </span>
                      </span>
                      <span className="pem-app__time">{digest ? '18:00' : '10:42'}</span>
                    </div>
                    <div className={`pem-canvas is-${look}`}>{body}</div>
                  </motion.article>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

/* --- The looks ----------------------------------------------------------- */

function Facts({ email, sample, className }: { email: SignInEmail; sample: EmailSample; className: string }) {
  const fields = shownFields(email)
  if (fields.length === 0) return null
  return (
    <dl className={className}>
      {fields.map((f) => {
        const Icon = FIELD_ICON[f]
        return (
          <div key={f}>
            <dt>
              <Icon size={14} aria-hidden />
              {DETAIL_FIELDS.find((d) => d.id === f)?.label}
            </dt>
            <dd>
              {f === 'app' && <AppLogo appId={SAMPLE_APP_ID} name={sample.facts.app} size={16} />}
              {sample.facts[f]}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function Footer() {
  return (
    <div className="pem-foot">
      <p>We will never ask for your password by email.</p>
      <p>
        <SenderMark size={14} />
        Sent by MO Identity for Acme · Privacy
      </p>
    </div>
  )
}

function QuietBody({ email, sample }: { email: SignInEmail; sample: EmailSample }) {
  const Icon = STATUS_ICON[email.outcome]
  const s = EMAIL_STATUS[email.outcome]
  return (
    <>
      <div className="pem-quiet">
        <div className="pem-quiet__brand">
          <img src="/xecurify-logo.png" alt="" />
          <span>Acme</span>
        </div>
        <span className={`pem-quiet__kind is-${s.tone}`}>
          <Icon size={14} aria-hidden />
          {s.label}
        </span>
        <h4 className="pem-quiet__headline">
          <Filled text={email.headline} sample={sample} />
        </h4>
        {email.intro.trim() && (
          <p className="pem-quiet__intro">
            <Filled text={email.intro} sample={sample} />
          </p>
        )}
        <Facts email={email} sample={sample} className="pem-quiet__facts" />
        {email.button && (
          <span className="pem-quiet__btn">
            {(() => {
              const B = buttonIcon(email.outcome, email.audience)
              return <B size={15} aria-hidden />
            })()}
            {buttonLabel(email.outcome, email.audience)}
          </span>
        )}
        {email.audience === 'user' && <p className="pem-quiet__notyou">{NOT_YOU[email.outcome]}</p>}
      </div>
      <Footer />
    </>
  )
}

/* Security: an identity provider's account alert (owner, 28 Nov 2026: "a better SaaS, IdP-friendly option"), after the
   shape Google's and Okta's sign-in alerts share. A thin bar in the result's colour, the logo, a banner that names the
   kind of alert, the account it is about, what happened, the sign-in's details in a two-column card, and the question
   the person is really being asked: "Yes, it was me" or "No, secure my account". A blocked sign-in has nothing to
   confirm, so it offers help; administrators get their one button. */
function SecureBody({ email, sample, to }: { email: SignInEmail; sample: EmailSample; to: string }) {
  const s = EMAIL_STATUS[email.outcome]
  const Icon = STATUS_ICON[email.outcome]
  const B = buttonIcon(email.outcome, email.audience)
  const confirm = email.audience === 'user' && email.outcome !== 'deny'
  const initials = email.audience === 'user' ? 'AP' : 'AD'
  const name = email.audience === 'user' ? sample.person.name : 'Acme administrators'
  return (
    <>
      <div className={`pem-sec is-${s.tone}`}>
        <div className="pem-sec__brand">
          <img src="/xecurify-logo.png" alt="" />
          <span>Acme</span>
        </div>
        <div className="pem-sec__banner">
          <span className="pem-sec__icon" aria-hidden>
            <Icon size={18} />
          </span>
          <span>
            <span className="pem-sec__eyebrow">Security alert · {s.label}</span>
            <h4 className="pem-sec__headline">
              <Filled text={email.headline} sample={sample} />
            </h4>
          </span>
        </div>
        <div className="pem-sec__account">
          <span className="pem-sec__avatar" aria-hidden>
            {initials}
          </span>
          <span>
            <b>{name}</b>
            <span>{to}</span>
          </span>
        </div>
        {email.intro.trim() && (
          <p className="pem-sec__intro">
            <Filled text={email.intro} sample={sample} />
          </p>
        )}
        <Facts email={email} sample={sample} className="pem-sec__facts" />
        {email.button &&
          (confirm ? (
            <div className="pem-sec__actions">
              <span className="pem-sec__btn is-ghost">
                <UserRoundCheck size={15} aria-hidden />
                Yes, it was me
              </span>
              <span className="pem-sec__btn">
                <ShieldAlert size={15} aria-hidden />
                No, secure my account
              </span>
            </div>
          ) : (
            <div className="pem-sec__actions">
              <span className="pem-sec__btn">
                <B size={15} aria-hidden />
                {buttonLabel(email.outcome, email.audience)}
              </span>
            </div>
          ))}
      </div>
      <div className="pem-foot">
        <p>
          Sent to {to} because a sign-in policy at Acme asks for it. We will never ask for your password by email.
        </p>
        <p>
          <SenderMark size={14} />
          MO Identity by miniOrange · Privacy
        </p>
      </div>
    </>
  )
}

function PlainBody({ email, sample }: { email: SignInEmail; sample: EmailSample }) {
  return (
    <div className="pem-plain">
      {plainTextOf(email)
        .split('\n')
        .map((line, i) => (line.trim() ? <p key={i}>{fillWords(line, sample)}</p> : <br key={i} />))}
    </div>
  )
}

function Digest({ email }: { email: SignInEmail }) {
  const B = buttonIcon(email.outcome, 'admins')
  return (
    <>
      <div className="pem-quiet">
        <div className="pem-quiet__brand">
          <img src="/xecurify-logo.png" alt="" />
          <span>Acme</span>
        </div>
        <h4 className="pem-quiet__headline">Today’s sign-in alerts</h4>
        <ul className="pem-digest">
          {DIGEST.map((d) => (
            <li key={d.user}>
              <span className="pem-digest__time">{d.time}</span>
              <AppLogo appId={d.appId} name={d.app} size={18} />
              <span>
                <b>{d.user}</b> on {d.app}
              </span>
            </li>
          ))}
        </ul>
        <span className="pem-quiet__btn">
          <B size={15} aria-hidden />
          {buttonLabel(email.outcome, 'admins')}
        </span>
      </div>
      <Footer />
    </>
  )
}

/** The kind of email, read first: its icon and word on the result's colour. */
export function Status({ outcome }: { outcome: EmailOutcome }) {
  const s = EMAIL_STATUS[outcome]
  const Icon = STATUS_ICON[outcome]
  return (
    <span className={`pem-status is-${s.tone}`}>
      <Icon size={13} aria-hidden />
      {s.label}
    </span>
  )
}

/* A line with its words filled, each marked by a fine underline with the word itself on hover. An unknown word stays
   as typed, marked apart, so a typo shows. */
function Filled({ text, sample }: { text: string; sample: EmailSample }) {
  return (
    <>
      {wordRuns(text).map((r, i) =>
        r.word ? (
          <mark key={i} className={`pem-tag ${sample.words[r.word] ? '' : 'is-unknown'}`} title={r.word}>
            {sample.words[r.word] ?? r.word}
          </mark>
        ) : (
          <span key={i}>{r.text}</span>
        ),
      )}
    </>
  )
}
