import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, Clock, Filter, Laptop, Network, Plus, Users, X, type LucideIcon } from 'lucide-react'

import { Badge, Button, StatusPill } from '../kit'
import { AppLogo } from '../logos/AppLogo'
import { conditionType, type Condition, type Rule } from '../data'
import { DECISION_BADGE_TONE, DECISION_WORDS } from '../decision-words'
import { useNameLookup } from '../store'
import { conditionSentence, whoSentence } from './predicate-prose'
import { gapWords, type CellStory } from './access-cell'

/* -----------------------------------------------------------------------------
   The Access cell's peek (rollout `accessCells`): what governs one application for one group.

   Opened by a press, not by passing over: the matrix is 600-odd cells, and a panel on every one the pointer crosses on
   its way to the next is noise. One panel for the whole grid, placed against the pressed cell the way Picker and
   AppsPeek place theirs (portalled, fixed coordinates, flipped above when below has no room), so the table's own
   scroll never clips it. Escape, a press outside or a scroll that takes the cell out of view closes it.

   Reads top to bottom as the admin asks: which pair, what happens, which policy says so, which of its rules and for
   whom under what conditions, what happens when none match, then the one move that fits.
   -------------------------------------------------------------------------- */

const GAP = 6
const MARGIN = 8
/** Rules shown before the rest fold into "N more rules". */
const RULES_SHOWN = 3
/** Conditions shown per rule before the rest become a count. */
const CONDS_SHOWN = 3

const KIND_ICON: Partial<Record<string, LucideIcon>> = { zone: Network, fingerprint: Laptop, time: Clock, schedule: Clock, group: Users, user: Users }

type Pos = { left: number; top?: number; bottom?: number }

export function AccessCellPeek({
  story,
  anchor,
  onClose,
  onOpenPolicy,
  onCreate,
  focusIn = false,
}: {
  story: CellStory
  /** The pressed cell. */
  anchor: HTMLElement
  onClose: () => void
  /** Opens the policy in the builder, on a rule when one is given. */
  onOpenPolicy: (policyId: string, ruleId?: string) => void
  /** Starts a new policy for this pair; only offered where the application has no policy yet. */
  onCreate: () => void
  /** Opened from the keyboard: focus moves into the panel, onto its action (or Close). Escape returns it to the cell. */
  focusIn?: boolean
}) {
  const reduce = useReducedMotion()
  const resolve = useNameLookup()
  const pop = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState<Pos | null>(null)

  const place = useCallback(() => {
    const a = anchor.getBoundingClientRect()
    const p = pop.current?.getBoundingClientRect()
    if (!p) return
    const vh = window.innerHeight
    if (a.bottom < 0 || a.top > vh) {
      onClose()
      return
    }
    const below = vh - a.bottom - GAP - MARGIN
    const left = Math.max(MARGIN, Math.min(a.left + a.width / 2 - p.width / 2, window.innerWidth - p.width - MARGIN))
    setPos(below >= p.height || a.top < p.height ? { left, top: Math.min(a.bottom + GAP, vh - MARGIN - p.height) } : { left, bottom: vh - a.top + GAP })
  }, [anchor, onClose])

  useLayoutEffect(() => {
    place()
  }, [place, story])

  /* After placement: the panel is hidden until then, and a hidden button cannot take focus. Once per opening. */
  const focused = useRef(false)
  useEffect(() => {
    if (!focusIn || !pos || focused.current) return
    focused.current = true
    const buttons = pop.current?.querySelectorAll<HTMLButtonElement>('button')
    ;(buttons && buttons.length > 1 ? buttons[buttons.length - 1] : buttons?.[0])?.focus()
  }, [focusIn, pos])

  useEffect(() => {
    const onScroll = (e: Event) => {
      if (pop.current?.contains(e.target as Node)) return
      place()
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!anchor.contains(t) && !pop.current?.contains(t)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      anchor.focus()
      onClose()
    }
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', place)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', place)
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [anchor, place, onClose])

  const { app, group, kind, policy, rules, decision } = story
  const shown = rules.slice(0, RULES_SHOWN)
  const rest = rules.length - shown.length
  const fallback = policy && !policy.isSystem ? policy.fallback : undefined
  const strictest = rules.find((r) => r.rule.decision === decision)

  return createPortal(
    <motion.div
      ref={pop}
      role="dialog"
      aria-label={`${app.name} for ${group.name}`}
      className="bacp"
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 'auto', bottom: pos?.bottom ?? 'auto', visibility: pos ? 'visible' : 'hidden' } as CSSProperties}
      initial={{ opacity: 0, y: reduce ? 0 : -3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.12, ease: [0.2, 0, 0, 1] }}
    >
      <div className="bacp__head">
        <AppLogo appId={app.id} name={app.name} size={20} />
        <span className="bacp__pair">
          <strong>{app.name}</strong>
          <span>{group.name}</span>
        </span>
        <button type="button" className="bacp__close" aria-label="Close" onClick={onClose}>
          <X size={14} strokeWidth={2} aria-hidden />
        </button>
      </div>

      {(kind === 'covered' || kind === 'default') && policy && (
        <>
          <div className="bacp__outcome">
            {decision ? <Badge tone={DECISION_BADGE_TONE[decision]}>{DECISION_WORDS[decision]}</Badge> : null}
            {rules.length > 1 && <span className="bacp__hint">The strictest a rule can give</span>}
          </div>
          <Section label="Policy">
            <span className="bacp__policy">
              <span className="bacp__policyname">{policy.name}</span>
              <StatusPill status={policy.status} />
            </span>
          </Section>
          <Section label={rules.length === 1 ? 'Rule' : 'Rules'}>
            <ol className="bacp__rules">
              {shown.map(({ rule, n }) => (
                <RuleRow key={rule.id} rule={rule} n={n} strictest={rules.length > 1 && strictest?.rule.id === rule.id} resolve={resolve} />
              ))}
            </ol>
            {rest > 0 && <span className="bacp__more">{rest} more {rest === 1 ? 'rule' : 'rules'}</span>}
            {fallback && (
              <span className="bacp__else">
                <span>Nothing else matched</span>
                <Badge tone={DECISION_BADGE_TONE[fallback.decision]}>{DECISION_WORDS[fallback.decision]}</Badge>
              </span>
            )}
          </Section>
        </>
      )}

      {kind === 'owned-gap' && policy && story.why && (
        <>
          <div className="bacp__outcome">
            <Badge tone="neutral">Not covered</Badge>
          </div>
          <Section label="Policy on this application">
            <span className="bacp__policy">
              <span className="bacp__policyname">{policy.name}</span>
              <StatusPill status={policy.status} />
            </span>
            <span className="bacp__why">{gapWords(story.why, group.name)}</span>
          </Section>
        </>
      )}

      <div className="bacp__foot">
        {kind === 'default' && !story.owner ? (
          <Button size="sm" variant="secondary" icon={Plus} onClick={onCreate}>
            Create policy
          </Button>
        ) : (kind === 'covered' || kind === 'owned-gap' || kind === 'default') && (kind === 'default' ? story.owner : policy) ? (
          <Button
            size="sm"
            variant="secondary"
            iconRight={ArrowUpRight}
            onClick={() => {
              const target = kind === 'default' ? story.owner! : policy!
              onOpenPolicy(target.id, kind === 'covered' ? strictest?.rule.id : undefined)
            }}
          >
            Open policy
          </Button>
        ) : null}
      </div>
    </motion.div>,
    /* Inside the app root, as Picker's popup is, so the console's type, colour and theme reach it. */
    document.querySelector('.brand-root') ?? document.body,
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="bacp__section">
      <span className="bacp__label">{label}</span>
      {children}
    </div>
  )
}

function RuleRow({ rule, n, strictest, resolve }: { rule: Rule; n: number; strictest: boolean; resolve: ReturnType<typeof useNameLookup> }) {
  const who = whoSentence(rule.who, resolve)
  /* Cards are alternatives unless joined with and: the first condition of each later card reads "or". */
  const either = rule.when.cards.length > 1 && (rule.when.join ?? 'or') === 'or'
  const conds: { c: Condition; or: boolean }[] = rule.when.cards.flatMap((k, ki) => k.conditions.map((c, ci) => ({ c, or: either && ki > 0 && ci === 0 })))
  const shown = conds.slice(0, CONDS_SHOWN)
  return (
    <li className={`bacp__rule${strictest ? ' is-strictest' : ''}`}>
      <span className="bacp__rulehead">
        <span className="bacp__rulename">
          <span className="bacp__ruleno">Rule {n}</span>
          {rule.name}
        </span>
        <Badge tone={DECISION_BADGE_TONE[rule.decision]}>{DECISION_WORDS[rule.decision]}</Badge>
      </span>
      <span className="bacp__fact">
        <Users size={13} strokeWidth={2} aria-hidden />
        {who ?? 'Everyone the policy covers'}
      </span>
      {conds.length === 0 ? (
        <span className="bacp__fact is-quiet">
          <Filter size={13} strokeWidth={2} aria-hidden />
          No conditions
        </span>
      ) : (
        shown.map(({ c, or }) => {
          const Icon = KIND_ICON[conditionType(c.typeId).valueKind] ?? Filter
          return (
            <span key={c.id} className="bacp__fact">
              <Icon size={13} strokeWidth={2} aria-hidden />
              {or ? 'or ' : ''}
              {conditionSentence(c, resolve)}
            </span>
          )
        })
      )}
      {conds.length > shown.length && <span className="bacp__more">{conds.length - shown.length} more conditions</span>}
    </li>
  )
}
