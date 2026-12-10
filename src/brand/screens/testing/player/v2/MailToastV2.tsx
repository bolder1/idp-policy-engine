import { motion } from 'motion/react'

import { EASE_OUT, PRESS, PRESS_T, isPressing, usePlay } from '../play-state'
import type { Toast } from '../script'

/* -----------------------------------------------------------------------------
   An email arriving, drawn as the desktop's own banner (scenes page, round 3):
   the mail app's icon, the subject bold with "now" on the first row, then the
   code or the line it carries. It lands in the
   computer's top-right corner, over the browser, never over the phone or key
   held beside it. Same toast data and play state as today's.
   -------------------------------------------------------------------------- */

export function MailToastV2({ toast }: { toast: Toast }) {
  const p = usePlay()
  const pressing = isPressing(p, 'toast')
  return (
    <motion.div
      className="tpt2"
      initial={p.reduced ? false : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={p.reduced ? { opacity: 1 } : { opacity: 0, x: 24 }}
      transition={{ duration: p.reduced ? 0 : 0.34, ease: EASE_OUT }}
    >
      <span className="tpt2__icon" aria-hidden>
        <svg width="16" height="12" viewBox="0 0 16 12">
          <rect x="0.75" y="0.75" width="14.5" height="10.5" rx="1.6" className="tpt2__env" />
          <path d="M1.2 1.4 8 6.6l6.8-5.2" className="tpt2__flap" />
        </svg>
      </span>
      <span className="tpt2__text">
        {/* Two lines, as today's: the page it is for keeps its heading in view. */}
        <span className="tpt2__head">
          <b className="tpt2__from">{toast.subject}</b>
          <span className="tpt2__now">now</span>
        </span>
        {(toast.code || toast.body) && (
          <span className="tpt2__body">
            {toast.code && <b className="tpt2__code">{toast.code}</b>}
            {toast.code && toast.body && ' · '}
            {toast.body}
          </span>
        )}
      </span>
      {toast.action && (
        <motion.span
          key={pressing ? p.key : 'still'}
          className={`tpt2__action${toast.pressed || pressing ? ' is-pressed' : ''}`}
          initial={false}
          animate={pressing && !p.reduced ? PRESS : { scale: 1 }}
          transition={PRESS_T}
        >
          {toast.action}
        </motion.span>
      )}
    </motion.div>
  )
}
