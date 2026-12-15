import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useContext, useEffect, useId, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Asterisk,
  Braces,
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  CircleAlert,
  GripVertical,
  Lock,
  Minus,
  Split,
  Users,
  X,
} from 'lucide-react'

import { type Rule } from '../../data'
import { FaceStack, type FaceItem } from '../../faces'
import { Badge, Callout, RowMenu, Toggle } from '../../kit'
import { shows } from '../../rollout'
import { ruleMenu } from './rule-menu'
import { cardJoin, cardLetter, leafCount, leaves, topJoin } from '../../predicate'
import { CheckedFirstFoot, CheckedFirstHeadMark, CheckedFirstOnRule } from '../checked-first-mark'
import { hasWho, normaliseWho, whoSummary } from '../../rule-who'
import type { NameLookup } from '../predicate-prose'
import type { RuleState } from '../rule-form'
import type { CardState } from '../testing/evidence'
import type { CardTone } from '../testing/trace-pills'
import { useCardHighlighted, type CardHighlight } from './card-highlight'
import { DECISION_NAME, TONE, type Part } from './model'
import { ActionRow, CondReadout, IfBlock, IfChip, IfKw } from './IfBlock'
import { CondTagsContext, condTokens } from './cond-tags'
import { isPristine, stateLabel } from './parts'
import { postActionLabel } from '../../post-sign-in'
import { postTone, usePostBoard } from './post-board'
import { RULE_ON_OFF } from './bar-tools'
import { CARD_GAP_NOTE, GAPS_LOUD, GAP_LINE_TEXT, GAP_NOTE_MS, cardGapNote, gapsOf, useRefusedSaves, useRuleGaps } from './rule-gaps'

/* "Nothing else matched" says what it decides on its head, folded or open (rollout `terminalOutcome`; owner, 1 Dec
   2026: "if nothing is matched, add the deny in this state anyway"). */
const TERMINAL_OUTCOME: boolean = shows('terminalOutcome')
const TERMINAL_CHIP_FOLDED: boolean = shows('terminalChipFolded')
import { useShows } from './builder-version'
import { CardFlip } from './flip-in-card'
import { FLIP_IN_CARD } from './flip-in-card-store'

/* -----------------------------------------------------------------------------
   A card on the chain — one rule, read whole, or read short.

   Zapier's card shows an app mark, a number and a name, and hides what the
   step does behind a click. A rule cannot afford that by default: what it
   checks and what it decides ARE the rule, and a chain of five names says
   nothing about which sign-in falls where. So the card reads its WHEN as
   brackets and its THEN as the journey the person will walk, at a size you can
   scan at 70% zoom.

   But "read whole" stops paying at about six rules. A policy of eight, each
   with four conditions, is a column taller than any screen — and the question
   you have at that point is usually the ORDER, not the contents: which rule
   catches this before that one. Reading the order should not mean scrolling
   past everything you are not asking about.

   So the body folds. Collapsed, the card keeps its number, its name and its
   state, and trades the brackets for one line saying how many
   conditions there are and what they decide — enough to keep the chain
   readable as a chain. Expanded, it is the card it always was.

   The fold is CSS, not Motion, and that is deliberate: `grid-template-rows`
   from `0fr` to `1fr` animates height without measuring anything, so the
   siblings below simply reflow — no projection, no snapshot, nothing for the
   chain's own `layout` animation to fight. See the note on `.bb__fold`. */


/* The card in one line, for when the body is folded away.

   It says the two things the brackets would have said and the head does not:
   how much test there is, and what the test decides. A count rather than the
   conditions themselves, because the point of folding is to stop reading them
   — and "3 conditions" is still enough to tell a broad rule from a narrow one
   while you are scanning for order.

   Two kinds of card fold, and only one of them can be empty by accident. An
   ordinary rule with no who and no conditions is a rule nobody has finished
   writing, and the line says so. The default's predicate is empty because the
   default's test was never written in a predicate at all — so the same silence
   means the opposite thing there, and the two are told apart before anything
   is counted. */
function CardSummary({ rule, resolve, terminal }: { rule: Rule; resolve?: NameLookup; terminal?: boolean }) {
  /* A post sign-in policy's last row says its action, or that none is chosen
     yet (post-board.ts). */
  const post = usePostBoard().on
  if (terminal && post)
    return (
      <div className="bb__cardsum">
        <span className="bb__ifbranch" aria-hidden>
          <Split size={11} strokeWidth={2} />
        </span>
        <IfKw>always</IfKw>
        <ArrowRight size={11} strokeWidth={2} aria-hidden />
        {rule.action ? <IfChip tone={postTone(rule.action)}>{postActionLabel(rule.action)}</IfChip> : <IfChip unset>Not set</IfChip>}
      </div>
    )
  /* The default, which has no conditions and never will.

     `fallbackRule` builds it on the always-true predicate and the builder never
     offers to edit it — "everything above missed" is a position in the list,
     not something anybody could write in a condition card. So the reading
     below found no who and no conditions, concluded the rule was unconfigured,
     and printed "Nothing set yet" on the one row whose outcome is always set.
     Folded, the default read "Nothing else matched / Nothing set yet" under a
     head saying "Always on" and "Locked", and over a body saying "always". One
     card, three parts, one of them denying the other two.

     What it says now is what the body says, in the shape every folded card
     uses: the branch mark, what is tested, an arrow, what is decided. `always`
     takes the count's place because that IS the test here, and the decision
     chip is the one of the three facts the head has not already given you.

     `terminal` rather than a check for "no conditions", and it is the same prop
     `IfBlock` takes for the same reason: this is not a rule that happens to be
     empty, it is the rule whose condition is where it sits. */
  if (terminal)
    return (
      <div className="bb__cardsum">
        <span className="bb__ifbranch" aria-hidden>
          <Split size={11} strokeWidth={2} />
        </span>
        <IfKw>always</IfKw>
        <ArrowRight size={11} strokeWidth={2} aria-hidden />
        <IfChip tone={TONE[rule.decision]}>{DECISION_NAME[rule.decision]}</IfChip>
      </div>
    )

  /* Every condition in the WHEN. People and groups are the rule's `who`, not
     conditions, so they are never in this count. */
  const n = leafCount(rule.when)
  /* From `rule.who`, whatever shape the cards have, and nothing for everyone. */
  const who = hasWho(rule.who) ? whoSummary(rule.who, (kind, id) => resolve?.(kind, id), 2) : ''
  /* The same rule the expanded body follows: nothing is reported until it has
     been answered.

     This line said "everyone · any sign-in → Let in, then verify" on a rule
     somebody had just added — three defaults read back as decisions, and the
     folded card contradicting its own body, which said "Nothing set yet" two
     pixels below. Whichever of the two you believed, the card was wrong. */
  const configured = who !== '' || n > 0

  /* Untouched: nothing to report. Answered with no who and no conditions — an
     outcome chosen on a new rule, say — it catches every sign-in that reaches
     it, and the line says that rather than "Nothing set yet". */
  if (!configured && isPristine(rule)) {
    return (
      <div className="bb__cardsum">
        <span className="bb__ifkw is-blank">Nothing set yet</span>
      </div>
    )
  }
  if (!configured) {
    return (
      <div className="bb__cardsum">
        <span className="bb__ifbranch" aria-hidden>
          <Split size={11} strokeWidth={2} />
        </span>
        <span className="bb__cardsum__n">Every sign-in</span>
        <ArrowRight size={11} strokeWidth={2} aria-hidden />
        {rule.outcomeOpen ? <span className="bb__ifkw is-blank">Outcome not chosen yet</span> : <IfChip tone={TONE[rule.decision]}>{DECISION_NAME[rule.decision]}</IfChip>}
      </div>
    )
  }

  return (
    <div className="bb__cardsum">
      {/* Who first, because it is the subject — and only when there is one.
          A folded card said how much test there was and what it decided, and
          never who it was about, which is the one of the three you cannot
          infer from the others. */}
      {who !== '' && (
        <>
          <Users size={11} strokeWidth={2} aria-hidden />
          <span className="bb__cardsum__n">{who}</span>
        </>
      )}
      {n > 0 && (
        <>
          <span className="bb__ifbranch" aria-hidden>
            <Split size={11} strokeWidth={2} />
          </span>
          <span className="bb__cardsum__n">{`${n} condition${n === 1 ? '' : 's'}`}</span>
        </>
      )}
      <ArrowRight size={11} strokeWidth={2} aria-hidden />
      {rule.outcomeOpen ? <span className="bb__ifkw is-blank">Outcome not chosen yet</span> : <IfChip tone={TONE[rule.decision]}>{DECISION_NAME[rule.decision]}</IfChip>}
    </div>
  )
}

/* Try a sign-in's reading of one card (try-sign-in.ts builds it, Board draws
   it, Policy testing V4 §2.3): a row of check pills under the head, the
   rule's outcome and its standing word on the head's right, the marker when
   it stands here, and the card's tone — lit where the sign-in matched, missed
   where it was asked and did not, dim where it never came. The card's body
   stays folded in test mode — the pills are what is being read. */
export interface CardRoute {
  state: CardState
  /** Null while the marker has not reached the card on a run that travels. */
  tone: CardTone | null
  /** The check pills, one per condition. */
  checks: ReactNode
  /** The outcome pill and the grey standing word, on the head's right. */
  head: ReactNode
  /** The marker, when it stands on this card. */
  marker?: ReactNode
}

/* Blue edge where the marker stands; the tone's class for trace.css. A rule
   that is switched off is already drawn as one (`is-off`). */
const routeClass = (route: CardRoute | undefined): string =>
  !route ? '' : `is-routed${route.marker ? ' is-marked' : ''}${route.tone ? ` is-${route.tone}` : ''}`

/* CHECK ACCESS V3 (20 Oct 2026; owner: "the v3 is mainly based on how we have it in the builder's edit part … the same
   policy rule cards in the whole canvas"): the very same card, read by a run (Board `run`, board-run.tsx). The head
   says what the sign-in made of the rule on a second line under its name (20 Oct 2026, evening: "What if the rules get
   bigger? … put it under it" — the state pill's place beside the name is empty under a run, and no rule card carries
   its outcome any more); the body is the builder's own IfBlock with each row's mark; the trail is the fold alone.
   Nothing here keeps time or moves anything: the host hands the words and the marks for the step it draws, and the
   card wears its standing as classes (`is-run is-r-{state}`, `is-r-lock` while the deciding card's lock plays,
   board-run.css). Absent, the card is the builder's, byte for byte (board-markup.test.tsx). */
export interface RunCard {
  /** Its standing in the run: `is-r-{state}` (board-run-model.ts `RunState`). */
  state: string
  /** What the sign-in made of it, its second line under the name; null while the run has not reached it. */
  word: ReactNode
  /** Each row's mark at its right end (IfBlock `mark`). */
  mark?: (row: string) => ReactNode
  /** The engine's own id for the rule: what an answer or the brief finds it by (`data-rule-row`). */
  row: string
  /** The camera follows it (`data-follow`). */
  follow: boolean
  /** The deciding card's lock is playing. */
  lock: boolean
  /** It is the card that decided: its body's decision chip keeps its tone. */
  decided: boolean
  /** Its run words for a screen reader, said after its name (the title's `aria-describedby`). */
  describe: string
  /** Drawn as the card's own first child, over its edge (Test sign-in's graphite look: the deciding card's edge bar, a
      not-reached card's quiet word). Absent on every other run, so their markup is unchanged. */
  edge?: ReactNode
  /** Drawn right after the rule's name in its title row (Test sign-in's graphite look, Design only: Not matched / Not
      reached beside the name, so the fold keeps the row's end). Absent on every other run. */
  badge?: ReactNode
}

/* The run's classes on a card (never `is-trace`, `is-off`, `is-shadowed`, `is-selected` or a route's). */
const runClass = (tone: string, run: RunCard, open: boolean, ringed: boolean, terminal = false): string =>
  `bb__card${terminal ? ' is-terminal' : ''} is-${tone} is-run is-r-${run.state}${open ? ' is-open' : ''}${run.lock ? ' is-r-lock' : ''}${run.decided ? ' is-r-decided' : ''}${ringed ? ' is-traced' : ''}`

export function RuleCard({
  rule,
  index,
  openPart,
  state,
  stateNote,
  unsaved,
  unreachable = false,
  route,
  shadowed,
  dragging,
  expanded,
  resolve,
  canUp,
  canDown,
  locked = false,
  onOpen,
  onToggleExpand,
  onToggle,
  onMove,
  onDuplicate,
  onDelete,
  onGrip,
  onHover,
  cardRef,
  flash = false,
  fresh = false,
  source,
  traced = false,
  highlight,
  head,
  foldOnPress = false,
  run,
  idPrefix = '',
}: {
  rule: Rule
  index: number
  /* Which part of this rule the panel is showing, or null when this card does
     not own the panel. One prop rather than a boolean and a part: `selected`
     is derived from it below, so nothing in the render path can claim the card
     is selected while naming no part. */
  openPart: Part | null
  state: RuleState
  /** Why the pill says what it does — the first finding's title. Shown on hover. */
  stateNote?: string
  /** Not stored by Save rule yet, or being stored now (tester.ts RULE_SAVE): said in place of Complete. */
  unsaved?: 'unsaved' | 'saving'
  /** Another rule always matches first, so this one never runs. */
  unreachable?: boolean
  /** Try a sign-in's reading of this card, while the board is in test mode. */
  route?: CardRoute
  shadowed: boolean
  dragging: boolean
  /** Whether the WHEN/THEN body is unfolded. Owned by the host, not the card. */
  expanded: boolean
  resolve: NameLookup
  canUp: boolean
  canDown: boolean
  /** Read-only: the reorder handle leaves the tab order. */
  locked?: boolean
  onOpen: (part: Part) => void
  onToggleExpand: () => void
  onToggle: (on: boolean) => void
  onMove: (dir: -1 | 1) => void
  onDuplicate: () => void
  onDelete: () => void
  onGrip: (e: ReactPointerEvent<HTMLElement>) => void
  onHover: (on: boolean) => void
  cardRef: (el: HTMLDivElement | null) => void
  /** Shown from a guard page: an outline that fades. CSS only — this is a motion element. */
  flash?: boolean
  /** Added by a fix from Access checks (conflict-fix.ts): a New tag beside its state, so the change is found at a glance. */
  fresh?: boolean
  /* The words this card was written from, by Describe it — shown under the
     title until the policy is next saved (describe spec, §3.8). */
  source?: string
  /** An answer in Describe it that wrote this card is under the pointer: a 1px ring, border only. */
  traced?: boolean
  /** Test mode: the card a hovered row in the test panel lands on (card-highlight.ts). */
  highlight?: CardHighlight
  /* What the head says in place of the state pill, beside the name: an application's Policies tab gives each card
     its outcome (ReadOnlyCanvas `cardHead`, 20 Oct 2026). Absent, the pill — the builder's and the slider's. */
  head?: ReactNode
  /* A press folds the card (a read-only canvas, ReadOnlyCanvas `framed`): the title is then the card's one keyboard
     stop and says what it opens, and the fold mark is for the pointer only. The press itself is the host's. */
  foldOnPress?: boolean
  /** Check access v3: the card read by a run (`RunCard`). Absent, the builder's card. */
  run?: RunCard
  /** Before every id the card draws, so a run's copy never collides with the edit board mounted under it. */
  idPrefix?: string
}) {
  const arrange = useShows('arrange')
  /* On a post sign-in policy the card wears its action's tone, none until one
     is chosen, and is marked while a refused Turn on is about it (post-board.ts). */
  const postBoard = usePostBoard()
  const tone = postBoard.on ? postTone(rule.action) : TONE[rule.decision]
  /* And while a refused save has a part of this rule left empty (rule-gaps.ts). */
  const gapsShown = useRuleGaps()
  const refused = postBoard.refusal?.at === rule.id || gapsShown.some((g) => g.at === rule.id)
  /* Why it cannot be saved, in words (rule-gaps.ts `cardGapNote`), and only once a save or an activate has been
     refused over it: a new rule is not told it is unfinished. The full note shows at the open card's foot for a few
     seconds after each refusal and then folds away; the head's pill stays until the rule is fixed. Not on a run's card. */
  const ownGaps = CARD_GAP_NOTE && !run && !postBoard.on && refused ? gapsOf(rule) : []
  const gapNote = refused ? cardGapNote(ownGaps, isPristine(rule)) : null
  const refusedSaves = useRefusedSaves()
  const reduceMotion = useReducedMotion() === true
  const [noteUp, setNoteUp] = useState(false)
  useEffect(() => {
    if (!refused || refusedSaves === 0) {
      setNoteUp(false)
      return
    }
    setNoteUp(true)
    const t = window.setTimeout(() => setNoteUp(false), GAP_NOTE_MS)
    return () => window.clearTimeout(t)
  }, [refused, refusedSaves])
  const titleId = `${idPrefix}bb-rule-${rule.id}-title`
  const bodyId = `${idPrefix}bb-rule-${rule.id}-body`
  const saidId = `${idPrefix}bb-rule-${rule.id}-said`
  const ringed = useCardHighlighted(highlight, rule.id) || traced
  const selected = openPart !== null
  /* The ⋯ menu is open: holds the trail out while the pointer is in the menu. */
  const [menuOpen, setMenuOpen] = useState(false)
  const kindClass = routeClass(route)

  return (
    <motion.div
      ref={cardRef}
      /* No `layout` here any more. The wrapper in Board owns this card's place
         in the chain and animates it; a second projection on the child fought
         the first — each measured a position the other was mid-way through
         changing, which is the small shiver a reorder used to end on. One
         element animates the move, and it is the one that moves. */
      className={run ? runClass(tone, run, expanded, ringed) : `bb__card is-${tone} ${expanded ? 'is-open' : ''} ${selected ? 'is-selected' : ''} ${rule.enabled ? '' : 'is-off'} ${shadowed ? 'is-shadowed' : ''} ${dragging ? 'is-dragging' : ''} ${menuOpen ? 'is-menu' : ''} ${flash ? 'is-flash' : ''} ${ringed ? 'is-traced' : ''} ${refused ? 'is-refused' : ''} ${kindClass}`}
      /* No style prop while dragging, deliberately. Board writes this element's
         transform directly on every pointer move; a `style` React manages would
         be reset to a stale offset on the next re-render, which is the classic
         "card snaps back mid-drag". `layout` is off for the same reason —
         Motion must not own this transform while the pointer does. */
      /* Not a button, and not focusable.

         It was `role="button" tabIndex={0}` with an Enter/Space handler, which
         cost more than it bought. A role of button makes every descendant
         presentational, so the six real controls inside — move up, move down,
         duplicate, delete, the on/off switch and the grip — were announced as
         nothing at all; and the Enter/Space handler ran on events that had
         bubbled up from those controls, so pressing Delete with the keyboard
         selected the card instead of deleting the rule. Six controls were
         unreachable to make one gesture reachable.

         The clickable surface stays — a pointer can still select a rule by
         hitting anywhere on it — but the keyboard path is the title button in
         the head, which is a real button, in the tab order, and announces the
         rule it opens. `aria-labelledby` keeps the group named for anyone
         arrowing through the region. */
      role="group"
      aria-labelledby={titleId}
      /* Clicking the card opens Who. It is what was asked for, and it is what
         the panel already argues for itself: writing a rule starts with a
         person, and the form used to open on the second clause. */
      onClick={() => onOpen('who')}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      data-index={index}
      data-rule-row={run?.row}
      data-follow={run?.follow ? '' : undefined}
    >
      {route?.marker}
      {run?.edge}
      <div className="bb__cardhead">
        {/* The index is the grip. It is the one thing on the card that says
            "this is a position", so it is the thing you drag to change it.

            The two are drawn in two places. The number stays in the head, where
            it is the rule's position and is worth reading at rest; the grip
            appears OUTSIDE the card's left edge on hover, where a handle
            belongs and where it is not covering the thing it moves. They are
            one button, so there is one drag handler, one accessible name and
            one keyboard target — the arrow keys still reorder from either.

            A card that only folds (`foldOnPress`: the read-only canvas on an
            application's Policies tab) moves nothing, so its number is the
            number alone: no Reorder for a screen reader, no grab for a pointer,
            and a swipe that starts on it scrolls. */}
        {foldOnPress || !arrange ? (
          <span className="bb__idx is-still" aria-hidden>
            <span className="bb__idx__n">{index + 1}</span>
          </span>
        ) : (
        <button
          type="button"
          className="bb__idx"
          tabIndex={locked ? -1 : undefined}
          aria-label={`Reorder rule ${index + 1} — drag, or use the arrow keys`}
          onPointerDown={(e) => {
            e.stopPropagation()
            onGrip(e)
          }}
          onClick={(e) => e.stopPropagation()}
          /* `window` owns the arrows on this board, so a control that handles
             one has to stop it as well as prevent it. Without the stop this
             fired `onMove` AND the board's own `pick` on a single keypress —
             the rule moved and the selection walked to the rule it had just
             swapped with. */
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && canUp) {
              e.preventDefault()
              e.stopPropagation()
              onMove(-1)
            } else if (e.key === 'ArrowDown' && canDown) {
              e.preventDefault()
              e.stopPropagation()
              onMove(1)
            }
          }}
        >
          <span className="bb__idx__n">{index + 1}</span>
          {arrange && <span className="bb__idx__grip" aria-hidden>
            <GripVertical size={14} strokeWidth={2} />
          </span>}
        </button>
        )}

        {/* The fold is not here any more. It is the first mark in the hover
            trail above the card — see `.bb__acts` below (owner, 18 Sep 2026:
            "remove the expand button from the card and move it to the small
            icon button trail").

            It stood at the leading edge beside the index, on the argument that
            the two structural controls — where a rule sits, and how much of it
            you can see — belong together at the start of the row. What that
            missed is that only ONE of them is read at rest. The index is a
            fact about the rule and is worth a permanent slot; the fold is
            something you DO to it, like duplicating or moving it, and every
            other thing you do to a card already lives in one trail that
            arrives when you reach for the card. A seventh action drawn
            permanently inside the head was the only one of the seven charging
            the resting card for its existence. */}

        {/* The title is the keyboard path to the rule.

            One real button, in the tab order, whose accessible name is the rule
            it opens — replacing the whole-card `role="button"` that hid every
            other control on the card. `aria-expanded` because pressing it opens
            the panel that edits this rule. */}
        <div className="bb__title">
          <span className="bb__titlerow">
            <button
              type="button"
              id={titleId}
              className="bb__titlebtn"
              aria-expanded={foldOnPress ? expanded : selected}
              aria-controls={foldOnPress ? bodyId : undefined}
              aria-describedby={run ? saidId : undefined}
              title={foldOnPress ? rule.name.trim() || 'Untitled rule' : undefined}
              /* The same place the body click goes. This is the keyboard path
                 to the rule, and a keyboard path landing somewhere different
                 from the pointer path is a second model to learn. */
              onClick={(e) => {
                e.stopPropagation()
                onOpen('who')
              }}
            >
              <strong>{rule.name.trim() || 'Untitled rule'}</strong>
            </button>
            {/* The state belongs to the rule, so it sits with the rule's name.

                It was the first item in the meta cluster on the right, which
                put a read-only INDICATOR at the head of a row of controls —
                between the title and the buttons, reading as the first of them.
                People pressed it. Beside the name it is what it is: a fact
                about this rule, next to the thing it is a fact about. */}
            {/* In test mode the head says what the rule decides instead: the
                sign-in is being read against it, and Ready is not news. */}
            {route ? (
              <span className="bb__tout">{route.head}</span>
            ) : run ? (run.badge ?? null) : head != null ? (
              <span className="bb__said">{head}</span>
            ) : (
              /* An untouched rule is not Complete: it says so in grey (19 Oct 2026), beside its "Nothing set yet". */
              rule.enabled && state === 'ready' && isPristine(rule) ? (
                <span className="bb__state is-off">Not set up</span>
              ) : unsaved ? (
                <span className="bb__state is-setup">{unsaved === 'saving' ? 'Saving…' : 'Unsaved'}</span>
              ) : (
                <span className={`bb__state ${rule.enabled ? `is-${state}` : 'is-off'}`} title={rule.enabled ? stateNote : undefined}>
                  {stateLabel(state, rule.enabled, unreachable, stateNote)}
                </span>
              )
            )}
            {/* The reason as one small pill in the head, with the whole of it on hover: on the folded card, and on the
                open one once its note has folded away. */}
            {gapNote && !GAPS_LOUD && (!expanded || !noteUp) && (
              <span className="bb__state is-gap" title={`${gapNote.title} ${gapNote.need}`}>
                {gapNote.short}
              </span>
            )}
            {fresh && (
              <Badge tone="info" className="bb__fresh">
                New
              </Badge>
            )}
            {!expanded && !run && !route && rule.enabled && <CheckedFirstHeadMark conditions={leaves(rule.when)} />}
          </span>
          {/* Check access v3: what the sign-in made of the rule, on a line of its own under the name (owner, 20 Oct
              2026, evening: "What if the rules get bigger? … put it under it"); nothing before the run reaches it. */}
          {run?.word}
          {!run && !route && rule.enabled && <CheckedFirstOnRule conditions={leaves(rule.when)} />}
          {source && (
            <p className="bb__card__from" title={`From your text: “${source}”`}>
              From your text: “{source}”
            </p>
          )}
          {run && (
            <span id={saidId} className="u-sr-only">
              {run.describe}
            </span>
          )}
        </div>

        <div className="bb__cardmeta" onClick={(e) => e.stopPropagation()}>
          <span className="bb__acts">
            {/* How much of the card you can see — first, because it is the one
                action in this trail that changes nothing about the rule. */}
            <button
              type="button"
              className={`bb__act bb__fold__btn ${expanded ? 'is-open' : ''}`}
              tabIndex={foldOnPress ? -1 : undefined}
              aria-expanded={expanded}
              aria-controls={bodyId}
              aria-label={expanded ? `Hide what rule ${index + 1} checks` : `Show what rule ${index + 1} checks`}
              title={expanded ? 'Fold this rule' : 'Show what it checks'}
              onClick={(e) => {
                e.stopPropagation()
                onToggleExpand()
              }}
            >
              {expanded ? <ChevronsDownUp size={13} strokeWidth={2.2} /> : <ChevronsUpDown size={13} strokeWidth={2.2} />}
            </button>
            {/* Two actions out, the rest behind one ⋯ (owner, 21 Sep 2026:
                "only keep these two as a primary action and move all the other
                into 3 dot, and add a real toggle as we have").

                On/off is the kit's switch — the one the panel's rule head
                carries — rather than the toggle GLYPH that stood here, so the
                card and the panel show the same control for the same fact. */}
            {!run && RULE_ON_OFF && (
            <Toggle
              size="sm"
              checked={rule.enabled}
              onChange={onToggle}
              label={`Rule ${index + 1} ${rule.enabled ? 'on' : 'off'}`}
            />
            )}
            {/* Move, duplicate and delete: the things done to a rule less
                often, in the kit's row menu. It portals, so the trail is held
                open by `is-menu` on the card while it is up — the pointer
                leaving the card for the menu would otherwise fold the trail
                away under it. */}
            {!run && (
            <RowMenu
              label={`Actions for rule ${index + 1}`}
              items={ruleMenu(canUp, canDown).filter((i) => arrange || (i.id !== 'up' && i.id !== 'down'))}
              onOpenChange={setMenuOpen}
              onSelect={(id) => {
                if (id === 'up') onMove(-1)
                else if (id === 'down') onMove(1)
                else if (id === 'dup') onDuplicate()
                else if (id === 'del') onDelete()
              }}
            />
            )}
          </span>
        </div>
      </div>

      {/* The summary line is back, and the parts row has gone to the panel.

          That row was three facts and two doors in one control, on every card
          on the canvas. The doors are tabs on the form now — where the editing
          happens, and where they cost the chain nothing — so what belongs here
          is what belonged here before: a reading of the rule, which is all a
          folded card ever needed to be. */}
      {/* One fold, and no summary line above it.

          A folded card carried "Finance +4 · 1 condition → Deny" — a
          compressed restatement of the body directly beneath it, which the
          chevron reveals in full and in the shape a rule is actually written
          in. It answered no question the head does not: the name says which
          rule this is, the state pip says whether it is ready, and anybody who
          wants to know what it checks is one press away from the thing itself.
          A second, worse reading of the same rule is not a summary, it is
          duplication that has to be kept in step.

          So the counterweight goes with it and one disclosure is left. Still
          continuous, still nothing measured; the card simply grows, which is
          what a disclosure does.

          It stays MOUNTED at zero height rather than being conditionally
          rendered. `grid-template-rows` has nothing to animate from if the
          content arrives in the same frame as the class, so unmounting it
          would make the first press of the chevron jump and every press after
          it glide.

          `inert={!expanded}` — a real boolean. Written as `inert: ''` first,
          which React 19 reports as "an empty string for a boolean attribute"
          and treats as FALSE, so the folded half kept every one of its buttons
          in the tab order: Tab walked into a zero-height region and focus went
          somewhere invisible. */}
      <div className="bb__fold bb__fold--body" id={bodyId} inert={!expanded}>
        <div>
          {/* Not in test mode: every card is folded there and cannot be
              unfolded (the chevron is hidden), so a rule's body is drawn for
              nobody — and it was most of what a marker's hop redrew. It is
              back, still at zero height, the moment test mode closes, so the
              first press of the chevron after it still glides. */}
          <div className="bb__cardbody">{!route && <IfBlock rule={rule} resolve={resolve} mark={run?.mark} />}</div>
          {!run && !route && rule.enabled && <CheckedFirstFoot conditions={leaves(rule.when)} />}
          {/* At the open card's foot, inside its fold, for a few seconds after a refused save: a red edge alone does
              not say why. It folds away by itself; the head's pill keeps saying it in a few words. */}
          <AnimatePresence initial={false}>
            {gapNote && noteUp && (
              <motion.div
                key="gapnote"
                className="bb__gapnote"
                initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
              >
                <Callout tone="negative" title={gapNote.title}>
                  {gapNote.need}
                </Callout>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* After a refused save the open card shows the whole note, heading and what is needed, for a few seconds; then it
          folds to its heading alone, one red line at the card's foot, for as long as something is missing (rollout.ts
          `gapsLoud`; owner, 2 Dec 2026: "first the user can see the whole text and subtext, and then … it should cover
          into a heading only … a generic message"). No head pill. The whole reason is its tip. */}
      {gapNote && GAPS_LOUD && !(noteUp && expanded) && (
        <p className="bb__gapline" title={`${gapNote.title} ${gapNote.need}`}>
          <CircleAlert size={14} strokeWidth={2.2} aria-hidden />
          {/* The why, said generally (owner, 2 Dec 2026: "change the content with why, a generic one"). */}
          {GAP_LINE_TEXT}
        </p>
      )}

      {/* What the sign-in being tried made of this rule: one pill per check. */}
      {route?.checks}
    </motion.div>
  )
}

/* The pinned default. It is a rule — it decides sign-ins and has an outcome —
   whose condition is "everything above missed". Three things stay fixed: its
   name, its place, and the fact that it exists. */
export function TerminalCard({
  rule,
  resolve,
  selected,
  route,
  expanded,
  onSelect,
  onToggleExpand,
  cardRef,
  flash = false,
  traced = false,
  highlight,
  onHover,
  head,
  foldOnPress = false,
  run,
  idPrefix = '',
}: {
  rule: Rule
  resolve: NameLookup
  selected: boolean
  /** Try a sign-in's reading of the last row, while the board is in test mode. */
  route?: CardRoute
  expanded: boolean
  onSelect: () => void
  onToggleExpand: () => void
  cardRef: (el: HTMLDivElement | null) => void
  /** Shown from a guard page: an outline that fades. CSS only — this is a motion element. */
  flash?: boolean
  /** Describe it: the answer under the pointer wrote this row. A border colour, never a transform. */
  traced?: boolean
  /** Describe it: the pointer is over this row. */
  onHover?: (on: boolean) => void
  /** Test mode: the card a hovered row in the test panel lands on. */
  highlight?: CardHighlight
  /** In place of `Always on`: what this row decides (RuleCard's `head`). */
  head?: ReactNode
  /** A press folds the card, and the title is its one keyboard stop (RuleCard's `foldOnPress`). */
  foldOnPress?: boolean
  /** Check access v3: the last row read by a run (RuleCard's `run`). */
  run?: RunCard
  /** Before every id the card draws (RuleCard's `idPrefix`). */
  idPrefix?: string
}) {
  const postBoard = usePostBoard()
  const tone = postBoard.on ? postTone(rule.action) : TONE[rule.decision]
  const gapsShown = useRuleGaps()
  const refused = postBoard.refusal?.at === 'fallback' || gapsShown.some((g) => g.at === 'fallback')
  const ringed = useCardHighlighted(highlight, 'fallback') || traced
  const titleId = `${idPrefix}bb-terminal-title`
  const bodyId = `${idPrefix}bb-terminal-body`
  const saidId = `${idPrefix}bb-terminal-said`
  return (
    <motion.div
      ref={cardRef}
      /* Position only while a route is read: the evidence under the head
         changes the card's height, and a size animation stretches its text.
         None under a run (Check access v3): it opens and folds in the flow, by
         the body's own CSS, and a projection measured mid-fold would fight it. */
      layout={run ? false : route ? 'position' : true}
      transition={{ type: 'spring', stiffness: 520, damping: 40 }}
      className={run ? runClass(tone, run, expanded, ringed, true) : `bb__card is-terminal is-${tone} ${expanded ? 'is-open' : ''} ${selected ? 'is-selected' : ''} ${flash ? 'is-flash' : ''} ${ringed ? 'is-traced' : ''} ${refused ? 'is-refused' : ''} ${routeClass(route)}`}
      /* The same shape as every other card: a group named by its title
         button. It has no inner controls to hide, so the old whole-card button
         cost nothing here — but `aria-pressed` is a toggle's attribute and
         this is not a toggle, and two kinds of card that behave differently
         under the keyboard is one kind too many. */
      role="group"
      aria-labelledby={titleId}
      onClick={onSelect}
      onMouseEnter={onHover && (() => onHover(true))}
      onMouseLeave={onHover && (() => onHover(false))}
      data-rule-row={run?.row}
      data-follow={run?.follow ? '' : undefined}
    >
      {route?.marker}
      {run?.edge}
      <div className="bb__cardhead">
        <span className="bb__idx is-home" aria-hidden>
          <span>
            <Asterisk size={13} strokeWidth={2} />
          </span>
        </span>

        {/* The fold moved into the hover trail with every other card's, and
            this card grew a trail to hold it (18 Sep 2026).

            The argument for this card carrying no buttons is about the POLICY:
            move, duplicate, delete and the switch would each promise a change
            the default cannot make. Folding promises nothing — it changes how
            much of the card is drawn and not one thing about the rule — so a
            trail of exactly one mark is honest, and it keeps this card's
            disclosure at the same x as every other card's. */}
        <div className="bb__title">
          {/* The state and the padlock ride beside the heading, where every
              other card in the chain carries its state pill — not at the far
              edge of the row, where they read as belonging to a different card. */}
          <div className="bb__titlerow">
            <button
              type="button"
              id={titleId}
              className="bb__titlebtn"
              aria-expanded={foldOnPress ? expanded : selected}
              aria-controls={foldOnPress ? bodyId : undefined}
              aria-describedby={run ? saidId : undefined}
              title={foldOnPress ? 'Nothing else matched' : undefined}
              onClick={(e) => {
                e.stopPropagation()
                onSelect()
              }}
            >
              <strong>Nothing else matched</strong>
            </button>
            {run?.badge}
            {!run && (
            <div className="bb__cardmeta">
              {/* Says the two things that are true of this row and of no other:
                  it always runs, and it cannot be removed. The rest of the card's
                  controls — move, duplicate, delete, the on/off switch — are absent
                  rather than disabled, because a row of greyed-out buttons invites
                  somebody to work out why. */}
              {route ? (
                <span className="bb__tout">{route.head}</span>
              ) : head != null ? (
                <span className="bb__said">{head}</span>
              ) : (
                <span className="bb__state">Always on</span>
              )}
              {/* What it decides, on the head, so the folded card says it too. */}
              {TERMINAL_OUTCOME && !route && head == null && !postBoard.on && !(TERMINAL_CHIP_FOLDED && expanded) && <IfChip tone={tone}>{DECISION_NAME[rule.decision]}</IfChip>}
              {/* A mark, not a pill with a word in it.

                  The row read `Always on` · `Locked` · fold: two labelled pills and a
                  button, three things wide, on the one card in the chain that has
                  nothing you can do to it. `Locked` was the least useful of the
                  three — it explains why the buttons this card does NOT have are
                  missing, which is a footnote, not a status. A padlock says it at a
                  glance and the sentence is still there on hover and in the
                  accessible name.

                  `role="img"` with an `aria-label`, because a bare `title` is
                  unreachable by keyboard and this is not a control that can take
                  focus. Absent under a run (Check access v3), with the rest of this
                  cluster: the run's words are the card's second line. */}
              <span
                className="bb__lockmark"
                role="img"
                aria-label="Locked. This rule cannot be deleted, reordered or switched off — but what it does is yours."
                title="This rule cannot be deleted, reordered or switched off — but what it does is yours"
              >
                <Lock size={11} strokeWidth={2.2} aria-hidden />
              </span>
            </div>
            )}
          </div>
          {/* Check access v3: what the sign-in made of the last row, on a line of its own under the name (RuleCard's). */}
          {run?.word}
          {run && (
            <span id={saidId} className="u-sr-only">
              {run.describe}
            </span>
          )}
        </div>

        {/* One mark, in the same trail and at the same x as every other card's.
            See the note where the fold used to stand. */}
        <div className="bb__cardmeta" onClick={(e) => e.stopPropagation()}>
          <span className="bb__acts">
            <button
              type="button"
              className={`bb__act bb__fold__btn ${expanded ? 'is-open' : ''}`}
              tabIndex={foldOnPress ? -1 : undefined}
              aria-expanded={expanded}
              aria-controls={bodyId}
              aria-label={expanded ? 'Hide what the default does' : 'Show what the default does'}
              title={expanded ? 'Fold this rule' : 'Show what it does'}
              onClick={(e) => {
                e.stopPropagation()
                onToggleExpand()
              }}
            >
              {expanded ? <ChevronsDownUp size={13} strokeWidth={2.2} /> : <ChevronsUpDown size={13} strokeWidth={2.2} />}
            </button>
          </span>
        </div>
      </div>
      {/* The default's turn, in the card itself (flip-in-card.tsx, rollout `flipInCard`). */}
      {FLIP_IN_CARD && !run && <CardFlip />}
      <div className="bb__fold bb__fold--body" id={bodyId} inert={!expanded}>
        <div>
          <div className="bb__cardbody">{!route && <IfBlock terminal rule={rule} resolve={resolve} mark={run?.mark} />}</div>
        </div>
      </div>
      {route?.checks}
    </motion.div>
  )
}

/* --- The trace: a card read by a sign-in test --------------------------------

   The same card, read-only (TESTING-V4 §13.2, §14.3): Sign-in tests draws the
   deciding policy's rules with it, so a run reads in the builder's own
   grammar — number, title, who / if / then with the same chips, faces, zone
   chips and then-flow — and each card says what the sign-in made of it.

     reading      the body open, a spinner on the row being read, the rows
                  read so far marked ✓ ✕
     matched      the green ring, ✓ on every row that held
     missed       the rows read, the failing one ✕ — for a beat, before it folds
     folded       ONE line under the title naming the failing row, in red
     not-reached  its title, quiet
     off          its title, quiet, "Switched off"

   Colour says what happened (owner, 30 Sep): blue only for the engine at
   work — the row being read, its spinner; green for what matched or held;
   red for what failed; amber for what cannot be told, and for a rule that
   would also apply (a conflict). Not reached is grey.

   Nothing on it edits: no grip, no switch, no ⋯. It folds, as the builder's
   card does (owner, 30 Sep: "make the cards collapsible like we have in the
   policy builder"): given `onFold`, the head carries the builder's fold
   control — the same button, glyph and tooltip — and a folded card opens on
   a press anywhere on it; its title is the disclosure, and Open rule beside
   the fold opens the rule in its policy's builder. Without `onFold` a press
   opens the rule, as before. The body shows what its state shows unless
   `open` says otherwise. The foot is a slot for a notice — "Also applies to
   …" — that a conflicting rule carries; a card with one is drawn whole
   (`full`), and its notice stays even when the card is folded.

   The rows are the builder's, one line each — the keyword, then what it
   answers, then the mark — so an open card reads at the folded card's
   density rather than as a block of sections.

   Motion owns the body's height (`.bb__tbody`) and a mark's pop
   (`.bb__tmark`); board.css gives neither a transform nor a transition. The
   card itself is a plain element, so its ring eases in CSS. */

export type TraceState = 'waiting' | 'reading' | 'matched' | 'missed' | 'folded' | 'unknown' | 'possible' | 'off' | 'not-reached'

export interface TraceRowMark {
  status: 'pass' | 'fail' | 'unknown'
  /** Being read: a spinner where the mark will land. */
  working: boolean
}

export interface TraceMarks {
  who: TraceRowMark | null
  /** By condition id; absent while a row is not read. */
  conds: Record<string, TraceRowMark>
  /** Never read: an earlier row ended the rule. `who` for the who row. */
  skipped: readonly string[]
}

const TRACE_WORD: Record<TraceState, string> = {
  waiting: '',
  reading: 'Checking',
  matched: 'Matched',
  missed: 'No match',
  folded: 'No match',
  unknown: 'Can’t tell',
  possible: 'If not',
  off: 'Switched off',
  'not-reached': 'Not reached',
}

/** A later rule that would also apply to this person, differently: its pill. */
const CONFLICT_WORD = 'Also applies'

const NO_TRACE_MARKS: TraceMarks = { who: null, conds: {}, skipped: [] }

/** Decelerating: what arrives. */
const TRACE_OUT = [0.2, 0, 0, 1] as const
/** A drawer opening. */
const TRACE_OPEN = [0.32, 0.72, 0, 1] as const
const TRACE_IN_OUT = [0.4, 0, 0.2, 1] as const

/* A row's answer, at the row's right end: the spinner while it is read, then
   the mark with the least overshoot; "Not checked" for a row never read. */
function TraceMarkView({ mark, skipped = false, pop }: { mark: TraceRowMark | null | undefined; skipped?: boolean; pop: boolean }) {
  if (skipped) return <span className="bb__tskip">Not checked</span>
  if (!mark) return null
  if (mark.working)
    return (
      <span className="bb__tmark is-working" aria-hidden>
        <span className="bb__tspin" />
      </span>
    )
  const glyph = mark.status === 'pass' ? <Check size={12} strokeWidth={2.6} /> : mark.status === 'fail' ? <X size={12} strokeWidth={2.6} /> : <Minus size={12} strokeWidth={2.4} />
  const said = mark.status === 'pass' ? 'Held' : mark.status === 'fail' ? 'Did not hold' : 'Can’t tell'
  return (
    <>
      <motion.span
        className={`bb__tmark is-${mark.status}`}
        aria-hidden
        initial={pop ? { scale: 0.55, opacity: 0 } : false}
        animate={{ scale: 1, opacity: 1 }}
        transition={pop ? { scale: { type: 'spring', stiffness: 620, damping: 26 }, opacity: { duration: 0.1 } } : { duration: 0 }}
      >
        {glyph}
      </motion.span>
      <span className="u-sr-only">{said}</span>
    </>
  )
}

/* The rule's who / if / then, one row each: the keyword, what answers it
   (the builder's faces, chips and then-flow), and the row's mark at its right
   end — `who` saying which of the person's groups let them in ("via
   Engineering"), the first condition opening with `if` and the rest with
   their join. */
function TraceIf({ rule, resolve, marks, pop, via }: { rule: Rule; resolve: NameLookup; marks: TraceMarks; pop: boolean; via: string }) {
  const tagged = useContext(CondTagsContext)
  const cards = rule.when.cards
  const top = topJoin(rule.when)
  const whoName = (kind: 'group' | 'user', id: string) => resolve(kind, id)
  const w = normaliseWho(rule.who)
  const faces: FaceItem[] = w
    ? [
        ...w.groupIds.map((id) => ({ kind: 'group' as const, key: `g:${id}`, name: whoName('group', id) ?? id })),
        ...w.userIds.map((id) => ({ kind: 'user' as const, key: `u:${id}`, name: whoName('user', id) ?? id })),
      ]
    : []
  const except = w ? [...(w.exceptGroupIds ?? []).map((id) => whoName('group', id) ?? id), ...(w.exceptUserIds ?? []).map((id) => whoName('user', id) ?? id)] : []
  const skipped = new Set(marks.skipped)
  const showWho = hasWho(rule.who)
  return (
    <div className="bb__if is-trace">
      {showWho && (
        <div className={`bb__trow is-who${skipped.has('who') ? ' is-skipped' : ''}`}>
          <span className="bb__trow__kw">
            <IfKw>who</IfKw>
          </span>
          <span className="bb__trow__body">
            {faces.length > 0 ? <FaceStack faces={faces} max={6} /> : <span className="bb__ifwho__text">Everyone</span>}
            {except.length > 0 && (
              <span className="bb__ifwho__text" title={whoSummary(rule.who, whoName, Infinity)}>
                except {except.join(', ')}
              </span>
            )}
            {via && <span className="bb__tvia">{via}</span>}
          </span>
          <TraceMarkView mark={marks.who} skipped={skipped.has('who')} pop={pop} />
        </div>
      )}
      {cards.map((k, i) => {
        const join = cardJoin(k)
        return (
          <div key={k.id} className={k.grouped ? 'bb__ifgroup bb__tgroup' : 'bb__tplain'}>
            {k.grouped && (
              <div className="bb__ifgrouptag">
                <Braces size={10} strokeWidth={2.2} aria-hidden />
                <b>{k.label?.trim() || `Group ${cardLetter(i)}`}</b>
              </div>
            )}
            {k.conditions.map((c, j) => (
              <div key={c.id} className={`bb__trow is-cond${skipped.has(c.id) ? ' is-skipped' : ''}`} data-ct={tagged ? condTokens(c) : undefined}>
                <span className="bb__trow__kw">{i === 0 && j === 0 ? <IfKw>if</IfKw> : j === 0 ? <IfKw tone={top}>{top}</IfKw> : <IfKw tone={join}>{join}</IfKw>}</span>
                <span className="bb__trow__body">
                  <CondReadout c={c} resolve={resolve} />
                </span>
                <TraceMarkView mark={marks.conds[c.id]} skipped={skipped.has(c.id)} pop={pop} />
              </div>
            ))}
          </div>
        )
      })}
      {!showWho && cards.length === 0 && (
        <div className="bb__trow">
          <span className="bb__trow__kw">
            <IfKw>if</IfKw>
          </span>
          <span className="bb__trow__body">
            <span className="bb__ifjourney">Every sign-in</span>
          </span>
        </div>
      )}
      <div className="bb__trow is-then">
        <ActionRow rule={rule} />
      </div>
    </div>
  )
}

export function RuleTraceCard({
  rule,
  index,
  state,
  marks = NO_TRACE_MARKS,
  miss = '',
  resolve,
  full = false,
  notice,
  active = false,
  animate = false,
  onOpen,
  open: openProp,
  onFold,
  via = '',
  conflict = false,
}: {
  rule: Rule
  /** 0-based; null for the last row, "Nothing else matched". */
  index: number | null
  state: TraceState
  marks?: TraceMarks
  /** The folded line: the failing row, said — "Network · Home broadband is not in Corporate offices". */
  miss?: string
  resolve: NameLookup
  /** Drawn whole whatever its state: a card carrying a notice is never folded by its state. */
  full?: boolean
  /** The slot at the card's foot: "Also applies to … · via Finance — not used, rule 2 matched first". */
  notice?: ReactNode
  /** The engine is reading it. */
  active?: boolean
  /** A run is playing and motion is allowed: the body opens, the marks pop. */
  animate?: boolean
  /** Opens the rule in its policy's builder. */
  onOpen?: () => void
  /** The body shown or folded away, whatever its state would show. Absent, its state's own. */
  open?: boolean
  /** The builder's fold control on its head: folds or opens it. A folded card opens on a press anywhere on it. */
  onFold?: () => void
  /** Which of the person's groups its who let them in by: "via Engineering". */
  via?: string
  /** It would also apply to this person, with another answer: "Also applies", in the notice tone. */
  conflict?: boolean
}) {
  const titleId = useId()
  const bodyId = useId()
  const terminal = index === null
  const tone = TONE[rule.decision]
  const word = conflict ? CONFLICT_WORD : TRACE_WORD[state]
  const own = full || state === 'reading' || state === 'matched' || state === 'missed' || state === 'unknown' || state === 'possible'
  const open = openProp ?? own
  const n = terminal ? null : index + 1
  const name = terminal ? 'Nothing else matched' : rule.name.trim() || 'Untitled rule'
  const onCard = onFold ? () => !open && onFold() : onOpen
  return (
    <div
      className={`bb__card is-trace is-${tone} is-t-${state}${terminal ? ' is-terminal' : ''}${active ? ' is-active' : ''}${open ? ' is-open' : ''}${onFold ? ' is-foldable' : ''}${conflict ? ' is-conflict' : ''}`}
      role="group"
      aria-labelledby={titleId}
      onClick={onCard}
    >
      <div className="bb__cardhead">
        {terminal ? (
          <span className="bb__idx is-home" aria-hidden>
            <span>
              <Asterisk size={13} strokeWidth={2} />
            </span>
          </span>
        ) : (
          <span className="bb__idx" aria-hidden>
            <span className="bb__idx__n">{n}</span>
          </span>
        )}
        <div className="bb__title">
          <span className="bb__titlerow">
            {/* A button only when a press does something: drawn with neither
                a fold nor an Open (the why's card, whose Open rule is in its
                notice), the title is words, and out of the Tab order. */}
            {onFold || onOpen ? (
              <button
                type="button"
                id={titleId}
                className="bb__titlebtn"
                {...(onFold && !terminal ? { 'aria-expanded': open, 'aria-controls': open ? bodyId : undefined } : null)}
                onClick={(e) => {
                  e.stopPropagation()
                  if (onFold) onFold()
                  else onOpen?.()
                }}
              >
                {n !== null && <span className="u-sr-only">Rule {n}: </span>}
                <strong>{name}</strong>
              </button>
            ) : (
              <span id={titleId} className="bb__titlebtn is-static">
                {n !== null && <span className="u-sr-only">Rule {n}: </span>}
                <strong>{name}</strong>
              </span>
            )}
            {/* The last row folded still says what it decides. */}
            {terminal && !open && (
              <span className="bb__tthen">
                <ArrowRight size={11} strokeWidth={2} aria-hidden />
                <IfChip tone={tone}>{DECISION_NAME[rule.decision]}</IfChip>
              </span>
            )}
            {word && <span className={`bb__state bb__tstate is-${conflict ? 'conflict' : state}`}>{word}</span>}
          </span>
          {state === 'folded' && miss && !open ? (
            <em className="bb__tmiss">
              <X size={12} strokeWidth={2.6} aria-hidden />
              <span>{miss}</span>
            </em>
          ) : terminal && open ? (
            <em>Every sign-in that no rule above caught</em>
          ) : null}
        </div>
        {onFold && (
          <div className="bb__cardmeta" onClick={(e) => e.stopPropagation()}>
            <span className="bb__acts">
              <button
                type="button"
                className={`bb__act bb__fold__btn ${open ? 'is-open' : ''}`}
                aria-expanded={open}
                aria-controls={open && !terminal ? bodyId : undefined}
                aria-label={terminal ? (open ? 'Hide what the default does' : 'Show what the default does') : open ? `Hide what rule ${n} checks` : `Show what rule ${n} checks`}
                title={open ? 'Fold this rule' : terminal ? 'Show what it does' : 'Show what it checks'}
                onClick={onFold}
              >
                {open ? <ChevronsDownUp size={13} strokeWidth={2.2} /> : <ChevronsUpDown size={13} strokeWidth={2.2} />}
              </button>
              {onOpen && (
                <button type="button" className="bb__act bb__topen" aria-label={terminal ? 'Open the default in its policy' : `Open rule ${n} in its policy`} title="Open in its policy" onClick={onOpen}>
                  <ArrowUpRight size={13} strokeWidth={2.2} />
                </button>
              )}
            </span>
          </div>
        )}
      </div>
      {terminal ? (
        open && <CardSummary terminal rule={rule} />
      ) : (
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="body"
              id={bodyId}
              className="bb__tbody"
              initial={animate ? { height: 0, opacity: 0 } : false}
              animate={{ height: 'auto', opacity: 1, transition: animate ? { height: { duration: 0.26, ease: TRACE_OPEN }, opacity: { duration: 0.18, delay: 0.04, ease: TRACE_OUT } } : { duration: 0 } }}
              exit={{ height: 0, opacity: 0, transition: animate ? { height: { duration: 0.24, ease: TRACE_IN_OUT }, opacity: { duration: 0.12 } } : { duration: 0 } }}
            >
              <div className="bb__cardbody">
                <TraceIf rule={rule} resolve={resolve} marks={marks} pop={animate} via={via} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
      {notice && (
        <div className="bb__tnotice" onClick={(e) => e.stopPropagation()}>
          {notice}
        </div>
      )}
    </div>
  )
}
