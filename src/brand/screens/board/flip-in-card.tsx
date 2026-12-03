import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { ShieldCheck, ShieldX } from 'lucide-react'

import type { DefaultFlip } from './default-flip'
import { useCardFlip } from './flip-in-card-store'
import './flip-in-card.css'

/* -----------------------------------------------------------------------------
   The default's turn, inside its own card (rollout.ts `flipInCard`; owner, 3 Dec 2026, of the note docked in the
   canvas corner: "this can be done inside the card in an interactive, beautiful and animated way … part of the card
   with interaction in the whole card instead of a dedicated option").

   The card grows a strip under its head: an Allow | Deny switch whose thumb slides from the old outcome to the new
   one, and one line on why. Pressing Allow is "Allow instead". With no press it goes by itself after a few seconds, held
   while the pointer or focus is on it (owner, 3 Dec: "no need the done option … after some time it should disappear"). The builder hands the
   turn over through this store, so Board and its two card call sites need no new props.
   -------------------------------------------------------------------------- */

/** A beat for the card to take its new colour before the thumb moves. */
const SLIDE_MS = 380
/** How long the strip stays with nothing pressed, the same as the builder's Undo toasts. */
const STAY_MS = 6000

export function CardFlip() {
  const f = useCardFlip()
  const reduce = useReducedMotion() === true
  return (
    <AnimatePresence initial={false}>
      {f && (
        <motion.div
          key={f.stamp}
          className="bcf"
          role="status"
          aria-label="Nothing else matched changed"
          initial={reduce ? false : { height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.28, ease: [0.2, 0, 0, 1] }}
          onClick={(e) => e.stopPropagation()}
        >
          <Strip flip={f.flip} stamp={f.stamp} onAllow={f.onAllow} onClose={f.onClose} reduce={reduce} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Strip({ flip, stamp, onAllow, onClose, reduce }: { flip: DefaultFlip; stamp: number; onAllow: () => void; onClose: () => void; reduce: boolean }) {
  const toDeny = flip === 'to-deny'
  const now = toDeny ? 'deny' : 'allow'
  const was = toDeny ? 'allow' : 'deny'
  /* The thumb starts on the old outcome and slides to the new one, so the change is seen, not only read. */
  const [at, setAt] = useState<'allow' | 'deny'>(reduce ? now : was)
  useEffect(() => {
    if (reduce) return setAt(now)
    setAt(was)
    const t = window.setTimeout(() => setAt(now), SLIDE_MS)
    return () => window.clearTimeout(t)
  }, [stamp, reduce, now, was])
  /* Goes by itself; a hover or focus inside holds it, and leaving starts the full wait again. */
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (held) return
    const t = window.setTimeout(onClose, STAY_MS)
    return () => window.clearTimeout(t)
  }, [stamp, held, onClose])

  return (
    <div
      className={`bcf__in is-${now}`}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false)
      }}
    >
      <div className="bcf__seg" role="group" aria-label="What Nothing else matched does">
        {(['allow', 'deny'] as const).map((v) => {
          const on = at === v
          const Icon = v === 'allow' ? ShieldCheck : ShieldX
          return (
            <button
              key={v}
              type="button"
              className={`bcf__opt is-${v}${on ? ' is-on' : ''}`}
              aria-pressed={on}
              /* Allow, after a turn to Deny, is "Allow instead"; the outcome already in force just keeps it. */
              onClick={() => (toDeny && v === 'allow' ? onAllow() : onClose())}
            >
              {on && <motion.span layoutId={`bcf-thumb-${stamp}`} className="bcf__thumb" transition={{ type: 'spring', stiffness: 480, damping: 34 }} />}
              <Icon size={14} strokeWidth={2.2} aria-hidden />
              <span>{v === 'allow' ? 'Allow' : 'Deny'}</span>
            </button>
          )
        })}
      </div>
      <p className="bcf__line">
        {toDeny ? 'With a rule in place, a sign-in no rule matches is denied.' : 'With no rules, every sign-in is allowed with a password.'}
      </p>
    </div>
  )
}
