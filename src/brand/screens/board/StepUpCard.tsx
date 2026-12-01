import { useId, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Ban, ChevronDown, KeyRound, Lock, MonitorSmartphone, ShieldCheck, type LucideIcon } from 'lucide-react'
import { Badge, TipDot } from '../../kit'
import { useBrand } from '../../store'
import type { Rule } from '../../data'
import { registrationMfaText } from '../../fingerprint'
import { AUTH_METHODS } from '../../methods'
import { STEP_UP_LABEL, openProfileNext, stepUpOf, stepUpProfile, type StepUp } from '../../device-step-up'
import './step-up-card.css'

/* -----------------------------------------------------------------------------
   The profile's step-up, read-only in a rule's Then (rollout `deviceStepUp`).

   Fifth shape (owner, 30 Nov: "a little compact … let the user know what is
   happening … an accordion where the user only sees the medium-risk part or the
   new device part by default, the rest on open"):
   · head: what it is, a tooltip on why it is here, and the source profile as a
     link (Edit is the profile, not this card);
   · one line on what happens and when: before this rule's Then;
   · New device and Medium risk shown; Low and High behind "Show all levels".
   -------------------------------------------------------------------------- */

type Tone = 'info' | 'positive' | 'notice' | 'negative'

interface Row {
  when: string
  tone: Tone
  then: string
  icon: LucideIcon
  effect: 'mfa' | 'deny' | 'continue' | 'register'
  /** Shown before the accordion opens. */
  lead?: boolean
}

const methodName = (id: string | undefined) => (id ? AUTH_METHODS.find((m) => m.id === id && m.active)?.name : undefined)

function rowsOf(s: StepUp, registration: string): Row[] {
  const stepped = (level: 'medium' | 'high', when: string, tone: Tone, lead: boolean): Row => {
    if (s[level] === 'deny') return { when, tone, then: STEP_UP_LABEL.deny, icon: Ban, effect: 'deny', lead }
    const m = methodName(level === 'medium' ? s.mediumMethod : s.highMethod)
    return { when, tone, then: m ? `${STEP_UP_LABEL.mfa} with ${m}` : STEP_UP_LABEL.mfa, icon: ShieldCheck, effect: 'mfa', lead }
  }
  return [
    { when: 'New device', tone: 'info', then: `Register with ${registration}`, icon: KeyRound, effect: 'register', lead: true },
    stepped('medium', 'Medium risk', 'notice', true),
    { when: 'Low risk', tone: 'positive', then: "No step-up, this rule's Then runs", icon: ArrowRight, effect: 'continue' },
    stepped('high', 'High risk', 'negative', false),
  ]
}

function StepRow({ r }: { r: Row }) {
  const Icon = r.icon
  return (
    <div className="bsu__tr" role="row">
      <span role="cell">
        <Badge tone={r.tone}>{r.when}</Badge>
      </span>
      <span className={`bsu__then is-${r.effect}`} role="cell">
        <Icon size={14} aria-hidden />
        {r.then}
      </span>
    </div>
  )
}

export function StepUpCard({ rule }: { rule: Rule }) {
  const store = useBrand()
  const id = useId()
  const reduced = useReducedMotion() === true
  const [open, setOpen] = useState(false)
  const profile = stepUpProfile(rule, store.fingerprints)
  if (!profile) return null
  const registration = registrationMfaText(profile)
  const rows = rowsOf(stepUpOf(profile), registration.startsWith("User's") ? `u${registration.slice(1)}` : registration)
  const own = rule.decision === 'deny' ? 'Deny' : 'Allow'
  const goProfile = () => {
    openProfileNext(profile.id)
    store.go({ name: 'fingerprint' })
  }

  return (
    <section className="bb__dpanel bsu" aria-labelledby={`${id}-title`}>
      <header className="bsu__head">
        <span className="bsu__ico" aria-hidden="true">
          <MonitorSmartphone size={15} />
        </span>
        <span className="bsu__title" id={`${id}-title`}>
          Device step-up
        </span>
        <TipDot
          label="Why device step-up is here"
          text={
            <>
              This rule checks the <b>{profile.name}</b> device profile, and that profile has its own step-up. At sign-in it
              runs first: a new device is registered, and the device&apos;s risk level decides whether to ask for MFA or deny.
              Only then does this rule&apos;s Then ({own}) apply. It is set once in the profile and every rule that uses the
              profile follows it.
            </>
          }
        />
        <button type="button" className="bsu__src" onClick={goProfile} title={`Edit in ${profile.name}`}>
          <Lock size={12} aria-hidden />
          {profile.name}
        </button>
      </header>

      {/* What happens, and when, in one line. */}
      <p className="bsu__what">
        Checks the device before this rule&apos;s Then <b>{own}</b>.
      </p>

      <div className="bsu__table" role="table" aria-label="Device step-up">
        {rows.filter((r) => r.lead).map((r) => (
          <StepRow key={r.when} r={r} />
        ))}
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="more"
              className="bsu__more"
              initial={reduced ? false : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.2, ease: 'easeOut' }}
            >
              {rows.filter((r) => !r.lead).map((r) => (
                <StepRow key={r.when} r={r} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button type="button" className="bsu__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Show less' : 'Show all levels'}
        <ChevronDown size={14} aria-hidden className={open ? 'is-open' : undefined} />
      </button>
    </section>
  )
}
