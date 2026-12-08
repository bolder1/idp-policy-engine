import { ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'

import { DecisionBadge } from '../../../decision-badge'
import { Button } from '../../../kit'
import { EASE_OUT } from '../layouts/focus-shared'
import type { BriefFact, BriefFactLink } from './brief-facts'

/* -----------------------------------------------------------------------------
   BRIEF_COMPLETE (Design only): the facts under the Brief's answer
   (brief-facts.ts), as a quiet definition list — the label in tertiary ink,
   the value in ink, a deny message in quotes, an Open link at the row's end.
   No cards, no pills but the kit's muted DecisionBadge, no orange. Each row
   rises in after the answer lands (Motion props only; reduced motion: at once).
   -------------------------------------------------------------------------- */

const ROW_S = 0.2
const ROW_STAGGER_S = 0.06
const ROW_RISE = 6

export function BriefFactsList({
  facts,
  reduced,
  onOpenPolicy,
  onOpenRule,
}: {
  facts: readonly BriefFact[]
  reduced: boolean
  onOpenPolicy?: (policyId: string) => void
  onOpenRule?: (policyId: string, ruleId: string) => void
}) {
  if (facts.length === 0) return null
  const open = (l: BriefFactLink) => {
    if (l.kind === 'rule') onOpenRule?.(l.policyId, l.ruleId)
    else onOpenPolicy?.(l.policyId)
  }
  const canOpen = (l: BriefFactLink | null | undefined): l is BriefFactLink => !!l && (l.kind === 'rule' ? !!onOpenRule : !!onOpenPolicy)
  return (
    <dl className="chk-bfacts">
      {facts.map((f, i) => (
        <motion.div
          key={f.key}
          className={`chk-bfacts__row is-${f.key}`}
          initial={reduced ? false : { opacity: 0, y: ROW_RISE }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { duration: ROW_S, delay: i * ROW_STAGGER_S, ease: EASE_OUT }}
        >
          <dt className="chk-bfacts__label">{f.label}</dt>
          <dd className="chk-bfacts__value">
            {f.outcomes ? (
              <span className="chk-bfacts__could">
                {f.outcomes.map((o, j) => (
                  <span key={`${o.decision}:${j}`} className="chk-bfacts__maybe">
                    <DecisionBadge decision={o.decision} muted />
                    {o.rule && <span className="chk-bfacts__rule">{o.rule}</span>}
                  </span>
                ))}
              </span>
            ) : (
              <span className={f.quote ? 'chk-bfacts__words is-quote' : 'chk-bfacts__words'}>{f.quote ? `“${f.value}”` : f.value}</span>
            )}
            {canOpen(f.link) && (
              <span className="chk-bfacts__link">
                <Button variant="ghost" size="sm" iconRight={ArrowUpRight} onClick={() => open(f.link as BriefFactLink)}>
                  {f.link.label}
                </Button>
              </span>
            )}
          </dd>
        </motion.div>
      ))}
    </dl>
  )
}
