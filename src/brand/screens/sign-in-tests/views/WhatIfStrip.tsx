import { ArrowRight, Play } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, type JSX } from 'react'

import type { AccessDecision } from '../../../data'
import { CantTell, DecisionBadge } from '../../../decision-badge'
import { CANT_TELL, DECISION_WORDS } from '../../../decision-words'
import { Badge, Button, Chip } from '../../../kit'
import type { Variation } from '../layouts/assistant/what-if'
import { EASE_OUT } from '../layouts/focus-shared'
import './checks.css'

/* -----------------------------------------------------------------------------
   What-ifs on the Zones and Devices views (spec 5 Dec, 4.2 and 4.3): the tenant's own changes worth trying, as the
   kit's chips, and the banner a pressed chip opens under the answer strip.

     What if  (From Home broadband) (From a denied address) (From a Tor exit) (Just past the range)

     ┌ What if  From Home broadband → [Deny] [Preview] · Rule 1 no longer matches   [▶ Run with Home broadband] [Back] ┐

   A chip previews and runs nothing; the banner's Run press is the one that runs. Press the chip again, or Back, to
   clear. The strip keeps the ran sign-in's answer while the banner shows the what-if's, so the two read as before and
   after. The banner is the preview itself, so its edge is a previewed card's: dashed, in --border-strong.
   -------------------------------------------------------------------------- */

const WHAT_IF = 'What if'
const PREVIEW = 'Preview'
const BACK = 'Back'
/** The banner slides down this far as it opens (design: 8 px over 160 ms). */
const BANNER_SLIDE_PX = 8
const BANNER_S = 0.16
/** The arrow between the change and its answer, at the banner's text size (as the answer strip's). */
const ARROW_PX = 12
const STILL = { duration: 0 } as const

/** The changes worth trying, as chips: the one on is the one previewed. No count. */
export function WhatIfChips({ list, on, onToggle }: { list: readonly Variation[]; on: string | null; onToggle: (v: Variation) => void }): JSX.Element | null {
  const id = useId()
  if (list.length === 0) return null
  return (
    <div className="chk-whatif" role="group" aria-labelledby={id}>
      <span id={id} className="chk-whatif__label">
        {WHAT_IF}
      </span>
      <div className="chk-whatif__chips">
        {list.map((v) => (
          <Chip key={v.key} active={on === v.key} pressed={on === v.key} onClick={() => onToggle(v)}>
            {v.label}
          </Chip>
        ))}
      </div>
    </div>
  )
}

/** What a pressed chip previews. */
export interface WhatIfShown {
  /** The chip's label: "From Home broadband". */
  label: string
  /** The what-if's decision (previewOf's `decision`); null is Can't tell. */
  decision: AccessDecision | null
  /** whatIfReason(run, preview): "Rule 1 no longer matches". */
  reason: string | null
  /** runWordOf(variation): "Run with Home broadband". */
  run: string
}

/* What a screen reader is told as a chip is pressed: the chip keeps focus and the banner opens out of the way, so
   nothing else says the answer (as Brief's answer is said once, brief-text-parts.tsx `TextAnnounce`). */
const announced = (w: WhatIfShown): string => `${WHAT_IF} ${w.label}: ${w.decision ? DECISION_WORDS[w.decision] : CANT_TELL}${w.reason ? `. ${w.reason}` : ''}`

/** The what-if a chip previews, under the answer strip; null lets it slide away. `onRun` absent: no Run press. */
export function WhatIfBanner({ what, onRun, onBack, reduced }: { what: WhatIfShown | null; onRun?: () => void; onBack: () => void; reduced: boolean }): JSX.Element {
  return (
    <>
      <span className="u-sr-only" aria-live="polite" aria-atomic="true">
        {what ? announced(what) : ''}
      </span>
      <AnimatePresence initial={false}>
        {what && (
          <motion.div
            key="banner"
            className="chk-banner"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -BANNER_SLIDE_PX }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0, transition: STILL } : { opacity: 0, y: -BANNER_SLIDE_PX }}
            transition={reduced ? STILL : { duration: BANNER_S, ease: EASE_OUT }}
          >
            <span className="chk-banner__what">{WHAT_IF}</span>
            <span className="chk-banner__label">{what.label}</span>
            <ArrowRight className="chk-banner__arrow" size={ARROW_PX} strokeWidth={2} aria-hidden />
            <span className="chk-banner__answer">
              {what.decision ? <DecisionBadge decision={what.decision} muted /> : <CantTell />} <Badge tone="neutral">{PREVIEW}</Badge>
            </span>
            {what.reason && <span className="chk-banner__reason">{what.reason}</span>}
            <span className="chk-banner__acts">
              {onRun && (
                <Button variant="secondary" size="sm" icon={Play} onClick={onRun}>
                  {what.run}
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={onBack}>
                {BACK}
              </Button>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
