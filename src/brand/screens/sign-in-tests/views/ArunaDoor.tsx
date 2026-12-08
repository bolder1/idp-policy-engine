import { CircleHelp, Play, TriangleAlert, type LucideIcon } from 'lucide-react'
import { motion, stagger, type Transition, type Variants } from 'motion/react'
import { useEffect, useId, useMemo, useState, type JSX } from 'react'

import { CantTell } from '../../../decision-badge'
import { DECISION_BADGE_TONE, DECISION_ICON } from '../../../decision-words'
import { Badge, Button, IconButton } from '../../../kit'
import { useBrand } from '../../../store'
import type { SignInFacts } from '../../sign-in-facts'
import { COPILOT_NAME } from '../jarvis-mode/copilot-name'
import { JARVIS_END_MS, jarvisEntering } from '../jarvis-mode/jarvis-timing'
import { EASE_OUT } from '../layouts/focus-shared'
import { CopilotMark, Nameplate } from '../layouts/jarvis1-presence'
import { ACCESS_CHECK } from '../names'
import type { NoticedLine } from '../noticed'
import type { WeekKind, WeekRow } from '../week'
import '../layouts/jarvis.css'
import './aruna-door.css'

/* -----------------------------------------------------------------------------
   Aruna's door (spec 5 Dec, 2.3; phase 3, All in): the host view All in lands on with no run, on her dark stage.

     ✺  her mark, greeting, then idle
        Aruna · "I'm Aruna. Run a sign-in and I'll walk you through it."      her nameplate and greeting
     [▷ Run Kavya Menon from a denied address]  [▷ Run Devon Rao on an Android 12 phone] …   each chip runs its case
     Noticed
     ⚠ Rule 2 also applies to Leo Fernandes · via Engineering                                ▷
       AWS access
     Drafts  [Sample]
     ◐ Newly allowed · Kavya Menon · Workday                                                  ▷
                                   [Leave Aruna]  [Check access]

   Her mark and nameplate are her own (jarvis1-presence.tsx), the greeting is her canvas's empty-run line
   (`arunaGreeting(true)`, handed in), and a Run chip is her question pill. There is no free-text field. Noticed is at
   most three lines and Drafts at most two rows, with the kit badge "Sample" because the week is modelled; an empty
   list hides its block. Each ▷ runs that line's sign-in against today's policies (the host's `onRunFacts`). Check
   access shows only while the form is closed. There is no orange button: the one orange is the form's Run.

   Motion (Motion props only): the mark greets for 1.2 s and idles; the chips rise in a 60 ms stagger once the
   entrance film clears; the Noticed lines and then the Drafts rows fade in at 80 ms, each block (its head and its
   bordered box) fading in with its first row, so a box is never drawn empty (round 1, J1); a draft's mark flips
   from today's tone to the draft's (rotateX, 480 ms, 600 ms after the Drafts arrive, 120 ms apart). Reduced motion
   cuts everything: no rings, rise, fade or flip, and the mark holds still.
   -------------------------------------------------------------------------- */

export interface ArunaDoorProps {
  chips: readonly { caseId: string; label: string }[]
  noticed: readonly NoticedLine[]
  /** At most two are drawn; [] hides the block. */
  drafts: readonly WeekRow[]
  /** `arunaGreeting(true)`. */
  greeting: string
  panelOpen: boolean
  reduced: boolean
  /** The chip says Run, so it runs. */
  onRunCase: (caseId: string) => void
  onRunFacts: (facts: SignInFacts) => void
  onLeave: () => void
  onOpenForm: () => void
}

const NOTICED = 'Noticed'
const DRAFTS = 'Drafts'
const SAMPLE = 'Sample'
const RUN = 'Run this sign-in'

const NOTICED_MAX = 3
const DRAFTS_MAX = 2

/* The design's motion, in its own numbers. */
/** How long the mark greets before it idles. */
const GREET_MS = 1200
/** The greeting's rings breathing out from the mark, as her presence greets (jarvis.css `jv1-pr-out`: to 2.3×, from
 *  0.75 to nothing): two breaths that fill the greeting, the second 0.4 s after the first. */
const WAVE_AT_S = [0, 0.4] as const
const WAVE_S = 0.8
const WAVE_SCALE = 2.3
const WAVE_FROM = 0.75
/** A chip's rise and a line's fade (CaseShelf's glide). */
const RISE_PX = 8
const ARRIVE_S = 0.24
const CHIP_STAGGER_S = 0.06
const LINE_STAGGER_S = 0.08
const FLIP_S = 0.48
const FLIP_AFTER_S = 0.6
const FLIP_STAGGER_S = 0.12
/** A row's mark, at the size of the row's own press (IconButton sm); a chip's lead, at her question pill's. */
const MARK_PX = 14
const CHIP_ICON_PX = 13

const GLIDE: Transition = { duration: ARRIVE_S, ease: EASE_OUT }
const RISE: Variants = {
  hidden: { opacity: 0, y: RISE_PX },
  shown: { opacity: 1, y: 0, transition: GLIDE },
}
const FADE: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: GLIDE },
}

/** A list whose items arrive one after the next, the first `startDelay` s in. */
function staggered(each: number, startDelay: number): Variants {
  return { hidden: {}, shown: { transition: { delayChildren: stagger(each, { startDelay }) } } }
}

/** A block (its head and its bordered box) arriving with its first row, `startDelay` s in, so the box is never drawn
 *  empty while its rows wait (round 1, J1); the rest of its rows follow inside it. */
function arriving(startDelay: number): Variants {
  return { hidden: { opacity: 0 }, shown: { opacity: 1, transition: { ...GLIDE, delay: startDelay } } }
}

/* Each change by the decision it moves to, as This week draws it (WeekView.tsx): the icon and tone from the one
   decision map; Can't tell is CircleHelp in grey. */
type MarkTone = (typeof DECISION_BADGE_TONE)[keyof typeof DECISION_BADGE_TONE] | 'quiet'
interface Mark {
  icon: LucideIcon
  tone: MarkTone
}
const MARKS: Record<WeekKind, Mark> = {
  'newly-blocked': { icon: DECISION_ICON.deny, tone: DECISION_BADGE_TONE.deny },
  'newly-allowed': { icon: DECISION_ICON['1fa'], tone: DECISION_BADGE_TONE['1fa'] },
  'mfa-changes': { icon: DECISION_ICON['2fa'], tone: DECISION_BADGE_TONE['2fa'] },
  'cant-tell': { icon: CircleHelp, tone: 'quiet' },
}
/* What a change flips from: the decision today, before the draft moves it. Only the two that cross between Allow and
   Deny flip; an MFA change and Can't tell keep one mark. */
const TODAY: Partial<Record<WeekKind, Mark>> = {
  'newly-blocked': { icon: DECISION_ICON['1fa'], tone: DECISION_BADGE_TONE['1fa'] },
  'newly-allowed': { icon: DECISION_ICON.deny, tone: DECISION_BADGE_TONE.deny },
}

/** A draft's mark: today's on the front, the draft's on the back, turned once `at` s in. Words carry the change, so
 *  the mark is hidden from a screen reader. */
function DraftMark({ kind, at, reduced }: { kind: WeekKind; at: number; reduced: boolean }) {
  const to = MARKS[kind]
  const from = TODAY[kind]
  const To = to.icon
  if (!from) {
    return (
      <span className={`chk-door__mark is-${to.tone}`} aria-hidden>
        <To size={MARK_PX} strokeWidth={2} />
      </span>
    )
  }
  const From = from.icon
  return (
    <span className="chk-door__flip" aria-hidden>
      <motion.span className="chk-door__faces" initial={reduced ? false : { rotateX: 0 }} animate={{ rotateX: 180 }} transition={{ duration: FLIP_S, ease: EASE_OUT, delay: at }}>
        <span className={`chk-door__mark chk-door__face is-${from.tone}`}>
          <From size={MARK_PX} strokeWidth={2} />
        </span>
        <span className={`chk-door__mark chk-door__face is-back is-${to.tone}`}>
          <To size={MARK_PX} strokeWidth={2} />
        </span>
      </motion.span>
    </span>
  )
}

export function ArunaDoor(p: ArunaDoorProps): JSX.Element {
  const { users, apps } = useBrand()
  const title = useId()
  const noticedHead = useId()
  const draftsHead = useId()
  /* When the door arrives: the host mounts it under the entrance film, which clears at JARVIS_END_MS. At once when
     no film is playing or motion is reduced. Read once, at mount. */
  const [arriveMs] = useState(() => {
    const t = p.reduced ? null : jarvisEntering()
    return t === null ? 0 : Math.max(0, JARVIS_END_MS - t)
  })
  const [greets, setGreets] = useState(true)
  useEffect(() => {
    const t = window.setTimeout(() => setGreets(false), arriveMs + GREET_MS)
    return () => window.clearTimeout(t)
  }, [arriveMs])

  const noticed = p.noticed.slice(0, NOTICED_MAX)
  const drafts = p.drafts.slice(0, DRAFTS_MAX)
  const arriveS = arriveMs / 1000
  /* One sequence down the page: the chips, then the Noticed lines, then the Drafts rows. Each block comes in with its
     first row, so a box is never drawn before what is in it. */
  const linesAt = arriveS + p.chips.length * CHIP_STAGGER_S
  const draftsAt = linesAt + noticed.length * LINE_STAGGER_S
  const lists = useMemo(
    () => ({
      chips: staggered(CHIP_STAGGER_S, arriveS),
      noticed: staggered(LINE_STAGGER_S, linesAt),
      noticedBlock: arriving(linesAt),
      drafts: staggered(LINE_STAGGER_S, draftsAt),
      draftsBlock: arriving(draftsAt),
    }),
    [arriveS, linesAt, draftsAt],
  )
  const from = p.reduced ? false : 'hidden'
  const presence = greets ? 'greeting' : 'idle'
  const nameOf = (id: string) => users.find((u) => u.id === id)?.name ?? id
  const appOf = (id: string) => apps.find((a) => a.id === id)?.name ?? id

  return (
    <section className="chk-door" aria-labelledby={title}>
      <div className="chk-door__page">
        <h2 id={title} className="u-sr-only">
          {COPILOT_NAME}
        </h2>

        <div className="chk-door__presence">
          <span className="chk-door__core">
            {greets &&
              !p.reduced &&
              WAVE_AT_S.map((at) => (
                <motion.span
                  key={at}
                  className="chk-door__wave"
                  aria-hidden
                  initial={{ opacity: 0, scale: 1 }}
                  animate={{ opacity: [WAVE_FROM, 0], scale: [1, WAVE_SCALE] }}
                  transition={{ duration: WAVE_S, ease: EASE_OUT, delay: arriveS + at }}
                />
              ))}
            <CopilotMark state={presence} />
          </span>
          <div className="chk-door__plate">
            <Nameplate state={presence} top={0} greeting={p.greeting} animate={!p.reduced} />
          </div>
        </div>

        <motion.ul className="chk-door__chips" variants={lists.chips} initial={from} animate="shown">
          {p.chips.map((c) => (
            <motion.li key={c.caseId} className="chk-door__chipitem" variants={RISE}>
              <button type="button" className="chk-door__chip" onClick={() => p.onRunCase(c.caseId)}>
                <Play size={CHIP_ICON_PX} strokeWidth={2} aria-hidden />
                <span>{c.label}</span>
              </button>
            </motion.li>
          ))}
        </motion.ul>

        {noticed.length > 0 && (
          <motion.section className="chk-door__block" aria-labelledby={noticedHead} variants={lists.noticedBlock} initial={from} animate="shown">
            <h3 id={noticedHead} className="chk-door__subhead">
              {NOTICED}
            </h3>
            <motion.ul className="chk-door__rows" variants={lists.noticed} initial={from} animate="shown">
              {noticed.map((n) => (
                <motion.li key={n.key} className="chk-door__row" variants={FADE}>
                  <span className="chk-door__mark is-notice" aria-hidden>
                    <TriangleAlert size={MARK_PX} strokeWidth={2} />
                  </span>
                  <span className="chk-door__said">
                    <span className="chk-door__title">{n.title}</span>
                    <span className="chk-door__sub">{n.policyName}</span>
                  </span>
                  <IconButton icon={Play} label={RUN} size="sm" onClick={() => p.onRunFacts(n.facts)} />
                </motion.li>
              ))}
            </motion.ul>
          </motion.section>
        )}

        {drafts.length > 0 && (
          <motion.section className="chk-door__block" aria-labelledby={draftsHead} variants={lists.draftsBlock} initial={from} animate="shown">
            <div className="chk-door__head">
              <h3 id={draftsHead} className="chk-door__subhead">
                {DRAFTS}
              </h3>
              <Badge>{SAMPLE}</Badge>
            </div>
            <motion.ul className="chk-door__rows" variants={lists.drafts} initial={from} animate="shown">
              {drafts.map((r, i) => (
                <motion.li key={r.key} className="chk-door__row" variants={FADE}>
                  <DraftMark kind={r.kind} at={draftsAt + FLIP_AFTER_S + i * FLIP_STAGGER_S} reduced={p.reduced} />
                  <span className="chk-door__said">
                    {r.kind === 'cant-tell' ? <CantTell /> : <span className="chk-door__kind">{r.word}</span>}
                    {` · ${nameOf(r.personId)} · ${appOf(r.appId)}`}
                  </span>
                  <IconButton icon={Play} label={RUN} size="sm" onClick={() => p.onRunFacts(r.facts)} />
                </motion.li>
              ))}
            </motion.ul>
          </motion.section>
        )}

        <div className="chk-door__foot">
          <Button variant="secondary" onClick={p.onLeave}>{`Leave ${COPILOT_NAME}`}</Button>
          {!p.panelOpen && (
            <Button variant="ghost" onClick={p.onOpenForm}>
              {ACCESS_CHECK}
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
