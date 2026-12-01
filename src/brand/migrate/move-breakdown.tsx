import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, Fingerprint, MapPin, RotateCcw, ShieldAlert } from 'lucide-react'
import { AppLogo } from '../logos/AppLogo'
import './move-breakdown.css'

/* -----------------------------------------------------------------------------
   HOW THE POLICIES MOVE (rollout `moveBreakdown`; owner, 30 Nov 2026: "all the old applications, the policies, and the
   adaptive are actually now breaking apart, and they are into the new policies … the new zones, device profiles, and
   other things will be created. That thing is missing in between these two transitions").

   Between the intro's last Continue and the Start migration consent, one picture in three beats:
     1. the old pages, an App Login and an Adaptive Access policy for each application;
     2. each pair folds into one new draft policy for its application (the old ones fade, they stay readable);
     3. what was typed inside them breaks out into the library: zones, device profiles, risk signals.
   It plays once, then Replay. Reduced motion draws the last frame. Motion props only, never a CSS transform on a
   motion element. No counts: the consent that follows says the numbers once.
   -------------------------------------------------------------------------- */

const EASE = [0.22, 1, 0.36, 1] as const
const SPRING = { type: 'spring', stiffness: 320, damping: 24 } as const

const APPS = [
  { id: 'salesforce', name: 'Salesforce' },
  { id: 'slack', name: 'Slack' },
] as const

const PARTS = [
  { icon: MapPin, kind: 'Zone', name: 'Corporate offices' },
  { icon: Fingerprint, kind: 'Device profile', name: 'Corporate devices' },
  { icon: ShieldAlert, kind: 'Risk signals', name: 'Sign-in risk' },
] as const

/* The beats, in seconds. */
const OLD_IN = 0.15
const FOLD = 1.5
const NEW_IN = 1.75
const PARTS_IN = 2.9

export function MoveBreakdownArt({ reduce }: { reduce: boolean }) {
  const [run, setRun] = useState(0)
  /* With reduced motion every element starts at its last frame. */
  const at = (delay: number) => (reduce ? { duration: 0 } : { duration: 0.45, ease: EASE, delay })
  const springAt = (delay: number) => (reduce ? { duration: 0 } : { ...SPRING, delay })

  return (
    <div className="bmb" key={run}>
      {/* The three headings on one line, over their columns. */}
      <div className="bmb__cols bmb__heads">
        <span className="bmb__head">Old policies</span>
        <span />
        <motion.span className="bmb__head" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={at(NEW_IN - 0.2)}>
          New policies
        </motion.span>
        <span />
        <motion.span className="bmb__head" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={at(PARTS_IN - 0.1)}>
          Library
        </motion.span>
      </div>
      <div className="bmb__cols">
        {/* 1. The old pages: two per application. */}
        <div className="bmb__col">
          {APPS.map((a, ai) => (
            <div key={a.id} className="bmb__pair">
              {(['App Login', 'Adaptive Access'] as const).map((page, pi) => (
                <motion.div
                  key={page}
                  className="bmb__old"
                  initial={reduce ? false : { opacity: 0, x: -10 }}
                  animate={{ opacity: [1, 1, 0.4], x: [0, 0, 8] }}
                  transition={
                    reduce
                      ? { duration: 0 }
                      : { duration: FOLD + 0.5, times: [0, 0.75, 1], ease: EASE, delay: OLD_IN + (ai * 2 + pi) * 0.12 }
                  }
                >
                  <AppLogo appId={a.id} name={a.name} size={16} />
                  <span>{page}</span>
                </motion.div>
              ))}
            </div>
          ))}
        </div>

        <motion.span className="bmb__arrow" aria-hidden initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={at(FOLD)}>
          <ArrowRight size={16} />
        </motion.span>

        {/* 2. One new draft policy for each application. */}
        <div className="bmb__col">
          {APPS.map((a, ai) => (
            <motion.div
              key={a.id}
              className="bmb__new"
              initial={reduce ? false : { opacity: 0, x: -28, scale: 0.92 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={springAt(NEW_IN + ai * 0.18)}
            >
              <AppLogo appId={a.id} name={a.name} size={18} />
              <span className="bmb__newtext">
                <b>{a.name}</b>
                <em>Draft</em>
              </span>
            </motion.div>
          ))}
        </div>

        <motion.span className="bmb__arrow" aria-hidden initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={at(PARTS_IN - 0.2)}>
          <ArrowRight size={16} />
        </motion.span>

        {/* 3. What was typed inside them, made once in the library. */}
        <div className="bmb__col">
          {PARTS.map((p, pi) => (
            <motion.div
              key={p.kind}
              className="bmb__part"
              initial={reduce ? false : { opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={springAt(PARTS_IN + pi * 0.16)}
            >
              <p.icon size={14} aria-hidden />
              <span className="bmb__parttext">
                <em>{p.kind}</em>
                <b>{p.name}</b>
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      {!reduce && (
        <motion.button
          type="button"
          className="bmb__replay"
          onClick={() => setRun((n) => n + 1)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: PARTS_IN + 0.9, duration: 0.3 }}
        >
          <RotateCcw size={12} aria-hidden />
          Replay
        </motion.button>
      )}
    </div>
  )
}
