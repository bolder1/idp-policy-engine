import { Check, Play, X } from 'lucide-react'
import { motion, stagger, type TargetAndTransition, type Transition, type Variants } from 'motion/react'
import { Fragment, useId, useLayoutEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react'

import type { Zone } from '../../../data'
import { CantTell, DecisionBadge } from '../../../decision-badge'
import { Badge, Chip, IconButton } from '../../../kit'
import type { SavedSignIn } from '../../../saved-sign-ins'
import { useBrand } from '../../../store'
import { devicePreset } from '../../testing/device-presets'
import { CUSTOM_DEVICE } from '../../testing/sign-in-fields'
import { formOf } from '../../testing/sign-in-form'
import { CASE_GROUPS, caseFactsLine, caseFactsOf, type CaseDecision, type CaseGroup, type CheckCase } from '../check-cases'
import { CHECK_VIEW_WORD, SIMULATOR_VIEWS } from '../check-view'
import { EASE_OUT } from '../layouts/focus-shared'
import { CaseGlyphIcon } from './case-glyphs'
import { CASE_LAYOUT_PREFIX } from './PillMorph'
import './cases.css'

/* -----------------------------------------------------------------------------
   THE CASES VIEW (spec 5 Dec, 2.2): Explore's landing, a shelf of example sign-ins the Design tenant answers in a
   known way, grouped by what each one shows.

     ⟨Example sign-ins⟩
     ⟨All⟩ ⟨Zones⟩ ⟨Device profiles⟩ ⟨Device risk⟩ ⟨People and groups⟩ ⟨No policy⟩
     Zones
     ┌──────────────────────┐
     │ ▢ In the office    ▷ │   the glyph, the title, ▷ "Run this case"
     │ Kavya Menon · HRMS   │   who signs in to what
     │ Office network       │   where from and on what; once run, the answer · As expected
     └──────────────────────┘

   Only Run runs: a press on the card loads the case into the form and nothing more (`onLoad`); only ▷ runs it
   (`onRun`). The answer stays hidden until the case has run this session ("guess, then see"), and is then said as
   every testing surface says one: the kit's DecisionBadge, or Can't tell's grey words, then whether it came out as
   expected. Before that, the third line names the place and the device in the form's words, never an address or a
   score.

   The topic filter is the view's own, never stored; under All each group has its heading. A card is one stretched
   press (the kit's confirm-row way, kit.css `.bx-confirm__use`): the title is the button, and its ::after covers the
   card, so the whole card loads; ▷ sits above it. The loaded card wears the selection SIT writes, the accent's edge
   on its soft fill (`.bx-chip.is-on`), never orange.

   Motion (Motion props only; cases.css carries no transform): the cards rise 8 px with the fade, 40 ms apart, on
   mount and on every filter change (the grid is keyed by the topic, so a filter draws its cards again); a card
   lifts 2 px under the pointer, and its glyph hops a little more with a tilt (the card tells it, by its hover start
   and end: the title's stretched press covers the glyph, so the glyph never sees the pointer itself; and the card's
   lift stays a target, never a variant label, so the card still rises with its grid's stagger). Every card carries
   `CASE_LAYOUT_PREFIX + id` from mount, so the one that runs becomes the ghost pill (PillMorph.tsx);
   `layout="position"` keeps a card from ever stretching when it comes back from a pill or a place it had before. The
   colour changes are CSS on the card inside and on the glyph's mark, never on what Motion moves. Reduced motion: no
   rise, stagger, lift, hop or morph.
   -------------------------------------------------------------------------- */

export interface CaseResult {
  decision: CaseDecision | null
  asExpected: boolean
}

export interface CaseShelfProps {
  cases: readonly CheckCase[]
  saved: readonly SavedSignIn[]
  zones: readonly Zone[]
  loadedId: string | null
  results: Readonly<Record<string, CaseResult>>
  reduced: boolean
  /** A press on the card body: load the case into the form. Never runs. */
  onLoad: (id: string) => void
  /** A press on ▷ "Run this case". */
  onRun: (id: string) => void
}

type Topic = 'all' | CaseGroup

/** A card rises this far as it arrives (design: 8 → 0 px). */
const RISE_PX = 8
/** …and lifts this far under the pointer (design: whileHover y −2). */
const LIFT_PX = 2
/** One card after the next (design: a 40 ms stagger). */
const STAGGER_S = 0.04
/** A card's rise, and its glide to a new place: the family's arrival (board-run.tsx `ARRIVE`, 240 ms). */
const ARRIVE_S = 0.24
/** The lift answers as fast as the hover colours (--dur-fast, 120 ms). */
const LIFT_S = 0.12
/** The glyph's own hop under the pointer, on top of the card's lift: up a little more, tipped back a little. */
const HOP_PX = 2
const HOP_DEG = -8
/** The mark beside "As expected", as Focus's sign-in pill draws its expectation (classic2-pill.tsx). */
const MARK_PX = 12

const GLIDE: Transition = { duration: ARRIVE_S, ease: EASE_OUT }
/** The hop's spring: quick, with a small overshoot, so the mark answers the pointer playfully and settles at once. */
const HOP: Transition = { type: 'spring', visualDuration: 0.2, bounce: 0.4 }
const CARD: Variants = {
  hidden: { opacity: 0, y: RISE_PX },
  shown: { opacity: 1, y: 0, transition: GLIDE },
}
/* A target, not a variant label: a label on whileHover would make the card answer only to its own labels, and it
   would stop rising with its grid's stagger (Motion's variant inheritance). */
const LIFT: TargetAndTransition = { y: -LIFT_PX, transition: { duration: LIFT_S, ease: EASE_OUT } }
/* The glyph at rest, and hopping while its card is under the pointer. */
const REST: TargetAndTransition = { y: 0, rotate: 0 }
const HOPPED: TargetAndTransition = { y: -HOP_PX, rotate: HOP_DEG }

/** The example sign-ins, by topic: a press loads one, ▷ runs it. */
export function CaseShelf(p: CaseShelfProps): JSX.Element {
  const { cases, saved, zones, loadedId, results, reduced, onLoad, onRun } = p
  const { users, apps } = useBrand()
  const head = useId()
  const [picked, setPicked] = useState<Topic>('all')

  /* The topics the cases cover, in the shelf's order; a topic no case is under any more falls back to All. */
  const groups = useMemo(() => CASE_GROUPS.filter((g) => cases.some((c) => c.group === g.id)), [cases])
  const topic: Topic = picked !== 'all' && groups.some((g) => g.id === picked) ? picked : 'all'

  /* Who signs in to what, and where from: read once per case, not on every render of the stage. */
  const lines = useMemo(() => {
    const out = new Map<string, { who: string; facts: readonly string[] }>()
    for (const c of cases) {
      const f = caseFactsOf(c, saved)
      const person = users.find((u) => u.id === f?.personId)?.name
      const app = apps.find((a) => a.id === f?.appId)?.name
      out.set(c.id, { who: [person, app].filter(Boolean).join(' · '), facts: aboutFacts(c, caseFactsLine(c, saved, zones), deviceWordOf(c, saved, zones)) })
    }
    return out
  }, [cases, saved, zones, users, apps])

  /* The groups drawn, each with the number of cards drawn before it, so one stagger runs down the whole shelf. */
  const blocks = useMemo(() => {
    let before = 0
    return groups
      .filter((g) => topic === 'all' || g.id === topic)
      .map((g) => {
        const list = cases.filter((c) => c.group === g.id)
        const block = { group: g, list, before }
        before += list.length
        return block
      })
  }, [groups, cases, topic])

  return (
    <section className="chk-shelf" aria-labelledby={head}>
      <div className="chk-shelf__head">
        {/* The caption under the bar says what the shelf holds (Simulator, spec 6 Dec 2.3), so the badge that said it
            again goes; the heading stays, for a screen reader, named as the view. */}
        {SIMULATOR_VIEWS ? (
          <h2 id={head} className="u-sr-only">
            {CHECK_VIEW_WORD.cases}
          </h2>
        ) : (
          <h2 id={head} className="chk-shelf__title">
            <Badge tone="neutral">Example sign-ins</Badge>
          </h2>
        )}
        <div className="chk-shelf__topics" role="group" aria-label="Filter by topic">
          <Chip active={topic === 'all'} pressed={topic === 'all'} onClick={() => setPicked('all')}>
            All
          </Chip>
          {groups.map((g) => (
            <Chip key={g.id} active={topic === g.id} pressed={topic === g.id} onClick={() => setPicked(g.id)}>
              {g.word}
            </Chip>
          ))}
        </div>
      </div>
      {blocks.map(({ group, list, before }) => (
        <CaseGroupBlock key={group.id} word={group.word} headed={topic === 'all'} topic={topic} before={before} reduced={reduced}>
          {list.map((c) => {
            const line = lines.get(c.id)
            return (
              <CaseCard
                key={c.id}
                c={c}
                who={line?.who ?? ''}
                facts={line?.facts ?? NO_FACTS}
                loaded={c.id === loadedId}
                result={results[c.id] ?? null}
                reduced={reduced}
                onLoad={onLoad}
                onRun={onRun}
              />
            )
          })}
        </CaseGroupBlock>
      ))}
    </section>
  )
}

const NO_FACTS: readonly string[] = []

/* The third line's facts, one by one, so a wrap falls between two of them and never inside one ("no Device Agent"
   stays whole). It says only what tells the card from its neighbours (round 1, J1):
     - a fact that repeats the title goes. Devon's saved sign-in states no network, so his facts line is his device
       alone, "Android 12 phone", which is the card's title; the card said it twice, the 12 with it;
     - outside Device profiles the device goes. Those cards are about a place, a score, a group or no policy, and the
       same few laptops on each read as a difference that is not there; the device is what a Device profiles card is
       about, so there it stays. */
function aboutFacts(c: CheckCase, line: string, device: string | null): readonly string[] {
  const title = c.title.toLowerCase()
  const said = c.group !== 'devices' && device ? withoutDevice(line, device) : line
  return said.split(' · ').filter((w) => w !== '' && w.toLowerCase() !== title)
}

/* The device a case's sign-in states, in the facts line's words (check-cases.ts `caseFactsLine`): a preset's label, or
   the form's word for one set by hand. Null when it states none. */
function deviceWordOf(c: CheckCase, saved: readonly SavedSignIn[], zones: readonly Zone[]): string | null {
  const facts = caseFactsOf(c, saved)
  if (!facts) return null
  const d = formOf(facts, zones).device
  return d.kind === 'preset' ? devicePreset(d.id).label : d.kind === 'custom' ? CUSTOM_DEVICE : null
}

/* The facts line without its device. The line says the device last ("Office network · Windows 11 laptop ·
   registered"), and a preset's label may hold a dot of its own, so it goes whole, never fact by fact. */
function withoutDevice(line: string, device: string): string {
  if (line === device) return ''
  const tail = ` · ${device}`
  return line.endsWith(tail) ? line.slice(0, -tail.length) : line
}

/* One topic: its heading under All, then its cards. The list is keyed by the topic, so each filter draws the cards
   again and they rise again, starting where the cards above them left off. */
function CaseGroupBlock({
  word,
  headed,
  topic,
  before,
  reduced,
  children,
}: {
  word: string
  headed: boolean
  topic: Topic
  before: number
  reduced: boolean
  children: ReactNode
}) {
  const head = useId()
  const variants = useMemo<Variants>(
    () => ({ hidden: {}, shown: { transition: { delayChildren: stagger(STAGGER_S, { startDelay: before * STAGGER_S }) } } }),
    [before],
  )
  return (
    <div className="chk-shelf__group">
      {headed && (
        <h3 id={head} className="chk-shelf__grouphead">
          {word}
        </h3>
      )}
      <motion.ul
        key={topic}
        className="chk-shelf__grid"
        aria-labelledby={headed ? head : undefined}
        aria-label={headed ? undefined : word}
        initial={reduced ? false : 'hidden'}
        animate="shown"
        variants={variants}
      >
        {children}
      </motion.ul>
    </div>
  )
}

function CaseCard({
  c,
  who,
  facts,
  loaded,
  result,
  reduced,
  onLoad,
  onRun,
}: {
  c: CheckCase
  who: string
  facts: readonly string[]
  loaded: boolean
  result: CaseResult | null
  reduced: boolean
  onLoad: (id: string) => void
  onRun: (id: string) => void
}) {
  const id = useId()
  const whoId = `${id}-who`
  const aboutId = `${id}-about`
  /* The pointer is over the card: its glyph hops. */
  const [hop, setHop] = useState(false)
  /* The card's corner (`--radius-lg`) as a number on the box Motion carries, so the ghost pill's flight starts from the
     card's own corners and Motion corrects them while the box scales (PillMorph.tsx). The box draws nothing itself. */
  const box = useRef<HTMLLIElement | null>(null)
  const [corner, setCorner] = useState<number | null>(null)
  useLayoutEffect(() => {
    if (reduced || !box.current) return
    const px = Number.parseFloat(getComputedStyle(box.current).getPropertyValue('--radius-lg'))
    if (Number.isFinite(px)) setCorner(px)
  }, [reduced])
  return (
    <motion.li
      ref={box}
      style={corner === null ? undefined : { borderRadius: corner }}
      className={`chk-case${loaded ? ' is-loaded' : ''}`}
      data-case={c.id}
      layoutId={reduced ? undefined : CASE_LAYOUT_PREFIX + c.id}
      layout={reduced ? undefined : 'position'}
      transition={reduced ? undefined : { layout: GLIDE }}
      variants={CARD}
      whileHover={reduced ? undefined : LIFT}
      onHoverStart={reduced ? undefined : () => setHop(true)}
      onHoverEnd={reduced ? undefined : () => setHop(false)}
    >
      <div className="chk-case__card">
        <div className="chk-case__top">
          {reduced ? (
            <span className="chk-case__glyph">
              <CaseGlyphIcon glyph={c.glyph} />
            </span>
          ) : (
            <motion.span className="chk-case__glyph" initial={false} animate={hop ? HOPPED : REST} transition={HOP}>
              <CaseGlyphIcon glyph={c.glyph} />
            </motion.span>
          )}
          <button type="button" className="chk-case__load" aria-current={loaded || undefined} aria-describedby={`${whoId} ${aboutId}`} onClick={() => onLoad(c.id)}>
            {c.title}
          </button>
          <span className="chk-case__run">
            <IconButton icon={Play} label="Run this case" size="sm" tone="ghost" onClick={() => onRun(c.id)} />
          </span>
        </div>
        <p id={whoId} className="chk-case__who">
          {who}
        </p>
        <p id={aboutId} className={`chk-case__about${result ? ' is-answer' : ''}`}>
          {result ? <CaseAnswer result={result} /> : <CaseFacts facts={facts} />}
        </p>
      </div>
    </motion.li>
  )
}

/* "Office network · Windows 11 laptop · registered". The dots are the text's, so anything that reads the line reads
   it whole; each fact is one unbroken run (cases.css `.chk-case__fact`). */
function CaseFacts({ facts }: { facts: readonly string[] }) {
  return (
    <>
      {facts.map((w, i) => (
        <Fragment key={`${i}-${w}`}>
          {i > 0 && ' · '}
          <span className="chk-case__fact">{w}</span>
        </Fragment>
      ))}
    </>
  )
}

/* "Allow with 2FA · ✓ As expected", "Can't tell · ✓ As expected", "Deny · ✕ Not as expected". The spaces around the
   dot are for anything that reads the text; the row's gap draws the room. */
function CaseAnswer({ result }: { result: CaseResult }) {
  const { decision, asExpected } = result
  return (
    <>
      {decision && decision !== 'depends' ? <DecisionBadge decision={decision} /> : <CantTell />}
      {' · '}
      <span className={`chk-case__expect ${asExpected ? 'is-met' : 'is-missed'}`}>
        {asExpected ? <Check size={MARK_PX} strokeWidth={2.6} aria-hidden /> : <X size={MARK_PX} strokeWidth={2.6} aria-hidden />}
        {asExpected ? 'As expected' : 'Not as expected'}
      </span>
    </>
  )
}
