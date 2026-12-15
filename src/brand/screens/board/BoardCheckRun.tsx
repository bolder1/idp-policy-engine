import { Check, ChevronsDownUp, FlaskConical, ChevronsUpDown, CircleCheck, CircleHelp, CircleX, Minus, Pencil, X } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react'
import { BUILDER_CHECK } from '../sign-in-tests/names'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import type { Policy } from '../../data'
import { Face } from '../../faces'
import { IconButton } from '../../kit'
import { useNameLookup } from '../../store'
import { NOT_STATED_WORD, type EngineRun } from '../sign-in-tests/engine-run'
import { NOT_IN_TEST, missingBadgeWords, whoClearLine } from './board-check-run-words'
import { shows } from '../../rollout'
import { RUN_NOT_MATCHED, RUN_NOT_REACHED, runCards, runLink, type RunCardModel, type RunLinkKind, type RunMark, type RunWord } from '../sign-in-tests/layouts/board-run-model'
import { Mark } from '../sign-in-tests/layouts/classic2-chain'
import { rowEvidence } from '../sign-in-tests/layouts/classic2-model'
import { leaves } from '../../predicate'
import { Board, type BoardRunView } from './Board'
import { boardTimeline, negatedMiss, openOf, pillFactsOf, progressOf, skimsOf, statusOf, stepAt, targetOf, whoValueOf, type BandTarget, type BoardTimeline } from './board-check-run'
import type { RunCard } from './RuleCard'
import { TEST_GRAPHITE } from './test-graphite'
import { setRunLine } from './run-line'
import './board-run.css'
import './check-on-board.css'

/* -----------------------------------------------------------------------------
   THE RUN ON THE BOARD'S OWN CARDS (rollout.ts `checkOnBoard`, Design only;
   owner, 7 Dec 2026). The popup has gone; the board the admin was editing is
   hidden under this, as it was left, and the same cards — Board's run mode,
   RuleCard's `is-run is-r-*`, IfBlock's row marks, board-run.css — play the
   sign-in top to bottom:

     ( (PS) A sign-in from Priya Sharma arrives at Google Workspace ✎ )   the start pill, sticky
             · Windows 11 laptop · Office network                           (Board.tsx's grammar)
     ┌ 1  Office staff                                              ┐
     │    ✕ Not matched · Home broadband is not in Corporate offices│   a miss, folded back
     ┌ 2  Remote with a managed laptop                              ┐   the card being read
     │ ▌who   Everyone                              Everyone     ✓ │   the band, on the row
     │ ▌if    Device · Managed laptop               ◌               │   being checked
     └                                                              ┘

   One thing moves: the slate reading band (`.bcr__band`), from the card's head
   to each row in turn, the row's mark landing under it with the sign-in's value
   beside it. A miss holds on the row that failed, then folds; the card that
   decides keeps its rows, which take its tone together, and locks once. Only
   the card being read, the one that decided and one that could not be told are
   open — so the column moves by at most one card, and the scroll follows it.

   The words and the pace are board-check-run.ts's; the cards' words are
   board-run-model.ts's. Reduced motion: the landed picture at once, no band.
   -------------------------------------------------------------------------- */

const noop = () => {}
const NO_SELECTION = { kind: 'none' } as const
/* The band's glide: quick and never past its mark. */
const GLIDE = { type: 'spring', stiffness: 520, damping: 44, mass: 1 } as const
const EASE_OUT = [0.2, 0, 0, 1] as const
/* Graphite heads (Design only, with TEST_GRAPHITE): the run's cards keep the builder's one-line head. */
const GRAPHITE_HEADS: boolean = TEST_GRAPHITE
/* Graphite's pace (Design only, with TEST_GRAPHITE): every beat half as long again, so each rule's checks can be read as
   they are scanned (owner, 7 Dec 2026: "make the animation a little bit slower… the user sees what you scan"). */
/* Design only (rollout `runGlow`; owner, 9 Dec 2026: "during the run the run should be pleasing, smooth, and the user
   should watch… and understand slowly what happens inside the simulator"): slower again, so each step lands on its own. */
const RUN_SLOW: boolean = shows('runGlow')
/* Design only (rollout `runPillsSaid`; owner, 9 Dec 2026: "add better colourful pills with good content"): each value
   pill is tinted by what the check found, amber when the test can't tell, and says it after the value. */
const PILLS_SAID: boolean = shows('runPillsSaid')
const PILL_SAID = { pass: 'Matches', fail: 'No match', unknown: "Can't tell" } as const
/* Then "the pace can be simple": with runGlow every rule keeps one pace to the end (boardTimeline `even`). */
const PACE = TEST_GRAPHITE ? (RUN_SLOW ? 1.8 : 1.5) : 1
const pacedTimeline = (plan: EngineRun): BoardTimeline => {
  const tl = boardTimeline(plan, { even: RUN_SLOW })
  return PACE === 1 ? tl : { ...tl, starts: tl.starts.map((s) => Math.round(s * PACE)), end: Math.round(tl.end * PACE) }
}

/* A rule that matched in part but checks something the test left out (rollout.ts `runMissingBadge`, Design only; owner,
   8 Dec 2026: "partially matching but some conditions are missing in test sign-in… add a badge"): a head badge in the
   Not matched pill's family, and the row's "Not stated" said as what the test left out. */
const MISSING_BADGE: boolean = shows('runMissingBadge')
/* The Who part says by name that the tested person is (or isn't) in the rule's audience (rollout.ts `runWhoClear`,
   Design only; owner, 8 Dec 2026: "it should be easily visible and readable… that this particular person… is part of
   our Who"): "Maya Iyer is in Engineering", "Maya Iyer is not in Contractors". The rule's own "2 groups" stays, quieter. */
const WHO_CLEAR: boolean = shows('runWhoClear')
/* The who line with the names stressed, so a person never reads as a group (owner, 8 Dec 2026: "no need for icons…
   make the user and the group name bolder than the rest"): the words "group" and "audience" say which is which, the
   names carry the weight. Anything else is said as it stands. */
const WHO_SAID = /^(?:The (.+) group|(.+?)) (is in|isn't in) the audience(?:, through the (.+) group)?$/
function WhoSaid({ text }: { text: string }) {
  const m = WHO_SAID.exec(text)
  if (!m) return <>{text}</>
  const [, groupSubject, person, verb, via] = m
  return (
    <>
      {groupSubject ? (
        <>
          The <span className="bcr__whoname">{groupSubject}</span> group
        </>
      ) : (
        <span className="bcr__whoname">{person}</span>
      )}{' '}
      {verb} the audience
      {via && (
        <>
          , through the <span className="bcr__whoname">{via}</span> group
        </>
      )}
    </>
  )
}

/* Graphite (`TEST_GRAPHITE`): a row's mark lands on a spring; the sign-in's value slides in beside it. */
const MARK_SPRING = { type: 'spring', stiffness: 500, damping: 32 } as const

/* Design only (rollout `runVeinFlow`; owner, 14 Dec 2026): Test mode's turning ring flows from the head down each line
   the walk takes into the card being read; grey once landed. check-on-board.css `.bcr.is-vein`. */
const VEIN_FLOW: boolean = shows('runVeinFlow')
/* Design only (rollout `runMissGrey`; owner, 14 Dec 2026): a rule that did not match goes grey but for what did not
   match. check-on-board.css `.bcr.is-miss-grey`. */
const MISS_GREY: boolean = shows('runMissGrey')

/** Design only (rollout `runInTestFlag`): the run's line goes to the Test mode tag; the head is the sign-in, static. */
const RUN_IN_FLAG: boolean = shows('runInTestFlag')

/** Hands the run's line to the Test mode tag while the run is on the canvas, and takes it back when it goes. Between
    two cards no rule is being read, and the line would fall back to Starting; once a rule has been read it holds that
    rule's line until the next. Keyed by the run, so each Run starts at Starting. */
function RunLineOut({ line }: { line: string }) {
  const begun = useRef(false)
  const [me] = useState(() => Symbol('run-line'))
  useEffect(() => {
    if (line !== 'Starting') begun.current = true
    else if (begun.current) return
    setRunLine(line, me)
  }, [line, me])
  useEffect(() => () => setRunLine('', me), [me])
  return null
}

export interface BoardCheckRunProps {
  plan: EngineRun
  /** A card opened (its id) or folded (null) by hand once landed: the result panel says that rule's own read. */
  onOpenRule?: (id: string | null) => void
  /** Bumped each time the result's Decided by is pressed: the pinned rule is brought into view and flashed. */
  pinTick?: number
  /** The policy the plan walked (the draft, as edited). */
  walked: Policy
  /** A new one per Run: the run plays again from the lead-in. */
  runKey: number
  reduced: boolean
  /** Skip, or Escape: draw the landed picture now. */
  skipped: boolean
  /** A card the result panel points at (Board's id): ringed, and scrolled to. */
  pinned: string | null
  /** The panel is open beside it: the decider is centred again once it has its room. */
  panelOpen: boolean
  onLanded: () => void
  /** The sign-in the pill says: who, where, and the facts the rules compare. */
  signIn: { who: string; appId: string; appName: string }
  /** The pill's pencil: the form again in the slider, with the same values. */
  onChange: () => void
  /** The form is open in the slider (the pencil was pressed): the pill says so. */
  editing: boolean
  /** A card pressed once the run has landed (Board's id). */
  onPin: (id: string) => void
  /** Draw this step of the plan and hold it, with no clock: a still of the run (the static tests draw mid-run frames). */
  hold?: number
  /** The group's name when the test was run as a group ("Anyone in Engineering"): the Who part says the group (`runWhoClear`). */
  asGroup?: string | null
}

/* --- Graphite: the run stands where the builder's board stood ------------------------------------------------------- */

/* The builder's own board is under the run, hidden as it was left (`.bb.is-board-run`), so its start pill and its first
   card still have their boxes. The run's pill and first card are moved onto them — the same centre, the same top — so
   pressing Run moves nothing (owner's direction, 7 Dec 2026: "the pill and card x stay within 1px"). Measured with the
   run at its top; written as three custom properties on the run (`--bcr-pt`, `--bcr-gap`, `--bcr-dx`). */
function alignToBuilder(hostEl: HTMLElement | null, headEl: HTMLElement | null, colEl: HTMLElement | null) {
  if (!hostEl || !headEl || !colEl || hostEl.scrollTop > 1) return
  const board = hostEl.parentElement
  const pill = board?.querySelector<HTMLElement>(':scope > .bb__stage #bb-start')
  const first = board?.querySelector<HTMLElement>(':scope > .bb__stage .bb__card')
  const runFirst = colEl.querySelector<HTMLElement>('.bb__card')
  if (!pill || !first || !runFirst) return
  const num = (v: string) => Number.parseFloat(hostEl.style.getPropertyValue(v)) || 0
  const H = hostEl.getBoundingClientRect()
  const bp = pill.getBoundingClientRect()
  const bc = first.getBoundingClientRect()
  const rh = headEl.getBoundingClientRect()
  const rc = runFirst.getBoundingClientRect()
  if (bp.height === 0 || rh.height === 0) return
  const pt = num('--bcr-pt')
  const gap = num('--bcr-gap')
  const dx = num('--bcr-dx')
  const nextPt = Math.max(0, pt + (bp.top + bp.height / 2) - (rh.top + rh.height / 2))
  const moved = nextPt - pt
  const nextGap = gap + (bc.top - H.top) - (rc.top - H.top + moved)
  const nextDx = dx + (bp.left + bp.width / 2) - (rh.left + rh.width / 2)
  hostEl.style.setProperty('--bcr-pt', `${Math.round(nextPt)}px`)
  hostEl.style.setProperty('--bcr-gap', `${Math.round(nextGap)}px`)
  hostEl.style.setProperty('--bcr-dx', `${Math.round(nextDx)}px`)
}

/** The run's clock: the step presented now (`hold`: one step, held, with no clock). */
function useRunStep(plan: EngineRun, runKey: number, settled: boolean, hold: number | undefined): { p: number; done: boolean } {
  const tl = useMemo(() => pacedTimeline(plan), [plan])
  const [p, setP] = useState(() => (hold !== undefined ? hold : settled ? tl.to : tl.from - 1))
  const [done, setDone] = useState(settled && hold === undefined)
  useEffect(() => {
    if (hold !== undefined) return
    if (settled) {
      setP(tl.to)
      setDone(true)
      return
    }
    setP(tl.from - 1)
    setDone(false)
    const t0 = performance.now()
    let raf = 0
    let last = tl.from - 1
    const tick = () => {
      const ms = performance.now() - t0
      const now = stepAt(tl, ms)
      if (now !== last) {
        last = now
        setP(now)
      }
      if (ms >= tl.end) {
        setDone(true)
        return
      }
      raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [tl, runKey, settled, hold])
  return { p: hold ?? p, done }
}

export function BoardCheckRun({ plan, walked, runKey, reduced, skipped, pinned, panelOpen, onLanded, signIn, onChange, editing, onPin, hold, pinTick = 0, onOpenRule, asGroup = null }: BoardCheckRunProps) {
  const resolve = useNameLookup()
  const settled = (reduced || skipped) && hold === undefined
  const { p, done } = useRunStep(plan, runKey, settled, hold)
  const play = !settled && !done
  const host = useRef<HTMLDivElement | null>(null)
  const col = useRef<HTMLDivElement | null>(null)
  const head = useRef<HTMLDivElement | null>(null)
  const tl = useMemo(() => pacedTimeline(plan), [plan])
  /* Graphite: the run's pill and cards onto the builder's, before the first paint and again when the canvas resizes. */
  useLayoutEffect(() => {
    if (!TEST_GRAPHITE) return
    alignToBuilder(host.current, head.current, col.current)
    const el = host.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => alignToBuilder(host.current, head.current, col.current))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  /* Graphite: the pill opens with the builder's words and turns into the test's, the cards still (reduced motion, a
     settled run or a still: the test's words at once). */
  const [said, setSaid] = useState<'builder' | 'test'>(() => (TEST_GRAPHITE && !settled && hold === undefined ? 'builder' : 'test'))
  useEffect(() => {
    if (said === 'test') return
    const id = window.requestAnimationFrame(() => setSaid('test'))
    return () => window.cancelAnimationFrame(id)
  }, [said])

  const cards = useMemo(() => runCards(plan, walked, p, { asGroup: false, lock: play }), [plan, walked, p, play])
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards])
  const skims = useMemo(() => skimsOf(plan), [plan])
  /* Graphite: a rule the walk read and missed stays open on its failing row (direction §9), so the board reads at a glance. */
  const autoOpen = useMemo(() => {
    const open = openOf(cards, skims)
    if (!TEST_GRAPHITE) return open
    /* Landed (owner, 7 Dec 2026): only the rule that decided stays open; the rest fold. */
    if (!play) return new Set(cards.filter((c) => c.decided).map((c) => c.id))
    /* Playing (owner, 7 Dec 2026: "close the cards that are not matched and focus on the card that opens and matches"):
       a rule is open while it is read, folds once it misses (its head keeps the reason), and the one that matches stays open. */
    const out = new Set(open)
    for (const c of cards) if (c.decided) out.add(c.id)
    return out
  }, [cards, skims, play])
  /* Once landed, a press opens or folds a card, and stands until the next run. */
  const [hand, setHand] = useState<{ key: number; open: Record<string, boolean> }>({ key: runKey, open: {} })
  const handOpen = hand.key === runKey ? hand.open : {}
  /* The card the result points at (Decided by) is always open, even when folded by hand. */
  const expandedOf = (id: string) => id === pinned || (handOpen[id] ?? autoOpen.has(id))
  const toggle = (id: string) => {
    if (play) return
    const open = !expandedOf(id)
    setHand({ key: runKey, open: { ...handOpen, [id]: open } })
    onOpenRule?.(open ? id : null)
  }
  /* Expand all / Collapse all, as on the builder: one labelled button saying what it will do. */
  const allOpen = cards.length > 0 && cards.every((c) => expandedOf(c.id))
  const setAll = (open: boolean) => {
    if (play) return
    setHand({ key: runKey, open: Object.fromEntries(cards.map((c) => [c.id, open])) })
  }
  const press = (id: string) => {
    if (play) return
    onPin(id)
  }

  /* Landed: said once, the outcome's beat after it lands. */
  const told = useRef(-1)
  useEffect(() => {
    if (!done || told.current === runKey) return
    told.current = runKey
    onLanded()
  }, [done, runKey, onLanded])

  // --- The cards -------------------------------------------------------------------------------------------------

  const ink = (kind: RunLinkKind): string => (kind === 'taken' ? 'is-taken' : kind === 'skip' ? 'is-skip' : kind === 'possible' ? 'is-possible' : kind === 'hidden' ? 'is-hidden' : 'is-ahead')

  const card = (m: RunCardModel): RunCard => {
    const r = plan.rules[m.at]
    const rule = r.index !== null ? walked.rules.find((x) => x.id === r.id) : undefined
    const ids = rule ? leaves(rule.when).map((k) => k.id) : []
    const seen = rule ? rowEvidence(r, ids, p) : { who: null, conds: {} as Record<string, string> }
    /* The open card says it in its rows: no second line while it is read, nor on the rule that decided (its ticks say
       it). A skim never opens, so its line keeps the tokens; the last row keeps "Matches · no rule above matched". */
    const quiet = (m.state === 'reading' && !skims.has(m.at)) || (m.decided && r.index !== null)
    /* A negated condition that failed says what the rule wanted: "Office network · needs outside Corporate offices". */
    const neg = m.state === 'miss' && r.failing !== null ? negatedMiss(r.checks[r.failing]) : null
    const word = m.word && neg ? { ...m.word, why: neg } : m.word
    /* The who row shows what the rule compares: the group, never the person's name. */
    const whoSaid = seen.who ? whoValueOf(plan, r) || seen.who : null
    if (TEST_GRAPHITE) {
      /* runWhoClear: the who row's pill says the finding by name. runMissingBadge: "Not stated" as "Not in this test". */
      const whoLine = WHO_CLEAR && seen.who ? whoClearLine(r, asGroup) : null
      const said = (v: string | null | undefined): string | null => (v && MISSING_BADGE && v === NOT_STATED_WORD ? NOT_IN_TEST : (v ?? null))
      /* Graphite: an open miss says it in its rows (its failing row tinted), and "Not reached" stands at the head's end. */
      const nrPill =
        GRAPHITE_HEADS && m.state === 'miss' ? (
            <motion.span
              className="bcr__nr is-pill is-miss"
              title={word?.why ?? word?.name ?? undefined}
              initial={play ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
            >
              <X size={12} strokeWidth={2.4} aria-hidden />
              {RUN_NOT_MATCHED}
            </motion.span>
          ) : MISSING_BADGE && GRAPHITE_HEADS && m.state === 'unknown' ? (
            /* Both (owner, 8 Dec 2026): the rule did not apply, and why — the test left something it checks out. */
            <>
              <motion.span
                className="bcr__nr is-pill is-miss"
                title={word?.why ?? undefined}
                initial={play ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
              >
                <X size={12} strokeWidth={2.4} aria-hidden />
                {RUN_NOT_MATCHED}
              </motion.span>
              <motion.span
                className="bcr__nr is-pill is-missing"
                title={word?.why ?? undefined}
                initial={play ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.16, ease: EASE_OUT, delay: play ? 0.06 : 0 }}
              >
                <CircleHelp size={12} strokeWidth={2.4} aria-hidden />
                {missingBadgeWords(r)}
              </motion.span>
            </>
          ) : m.state === 'not-reached' ? (
            <motion.span className={`bcr__nr${GRAPHITE_HEADS ? ' is-pill' : ''}`} aria-hidden initial={play ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.16, ease: EASE_OUT, delay: play ? 0.12 + nrIndex(m.id) * 0.04 : 0 }}>
              {RUN_NOT_REACHED}
            </motion.span>
          ) : undefined
      const gQuiet = quiet || (m.state === 'miss' && expandedOf(m.id)) || (m.state === 'not-reached' && word?.lead === RUN_NOT_REACHED)
      return {
        state: m.state,
        /* The builder's own head (owner, 7 Dec 2026: "nothing compares to the one inside the policy"): one line, the
           standing as a pill at its end; the reason is in its tooltip, the rows and the result. */
        word: GRAPHITE_HEADS ? null : word && !gQuiet ? <BcrLine word={word} play={play} /> : null,
        mark: (row: string) => {
          if (row === 'always') return <GraphiteMark row={row} mark={m.always} value={null} pop={play} i={0} />
          if (m.marks?.skipped.includes(row)) return <GraphiteMark row={row} mark={null} value={null} pop={false} i={0} unread />
          const mark = !m.marks ? null : row === 'who' ? m.marks.who : m.marks.conds[row]
          const value = row === 'who' ? (whoLine ?? said(whoSaid)) : said(seen.conds[row])
          const i = row === 'who' ? 0 : ids.indexOf(row) + 1
          return <GraphiteMark row={row} mark={mark ?? null} value={value ?? null} pop={play && !m.settled} i={i} whoClear={row === 'who' && whoLine !== null} />
        },
        row: r.id,
        follow: m.follow,
        lock: m.lock,
        decided: m.decided,
        describe: m.describe,
        /* No edge bar on the card that decided (owner, 7 Dec 2026: "looks awful"): its tone border and head say it. */
        edge: GRAPHITE_HEADS ? undefined : nrPill,
        /* Beside the name, so the fold keeps the row's end (owner, 7 Dec 2026: "move Not reached after the rule name
           and move the collapse"). */
        badge: GRAPHITE_HEADS ? nrPill : undefined,
      }
    }
    return {
      state: m.state,
      word: word && !quiet ? <BcrLine word={word} play={play} /> : null,
      mark: (row: string) => {
        if (row === 'always') return <BcrMark row={row} mark={m.always} value={null} pop={play} i={0} />
        if (m.marks?.skipped.includes(row)) {
          return (
            <span className="bcr__mk" data-bcr-at={row} data-bcr-mark="skipped">
              <span className="bbr__notchecked">Not checked</span>
            </span>
          )
        }
        const mark = !m.marks ? null : row === 'who' ? m.marks.who : m.marks.conds[row]
        const value = row === 'who' ? whoSaid : seen.conds[row]
        const i = row === 'who' ? 0 : ids.indexOf(row) + 1
        return <BcrMark row={row} mark={mark ?? null} value={value ?? null} pop={play && !m.settled} i={i} />
      },
      row: r.id,
      follow: m.follow,
      lock: m.lock,
      decided: m.decided,
      describe: m.describe,
    }
  }
  /* The not-reached cards settle one after another, 40 ms apart, in board order. */
  const nrIds = cards.filter((c) => c.state === 'not-reached').map((c) => c.id)
  const nrIndex = (id: string) => Math.max(0, nrIds.indexOf(id))
  const view: BoardRunView = {
    idPrefix: 'bcr-',
    card: (id) => {
      const m = byId.get(id)
      return m ? card(m) : undefined
    },
    link: (slot) => ({ cls: ink(runLink(plan, slot, p, true)), i: slot + 2 }),
    lane: () => null,
  }

  // --- The band ---------------------------------------------------------------------------------------------------

  const target = play ? targetOf(plan, walked, p) : null
  const targetKey = target ? `${target.card}:${target.row}` : ''
  const tCard = target?.card ?? null
  const tRow = target?.row ?? null
  const bx = useMotionValue(0)
  const by = useMotionValue(0)
  const bw = useMotionValue(0)
  const bh = useMotionValue(0)
  const bo = useMotionValue(0)
  const lastCard = useRef<string | null>(null)
  useLayoutEffect(() => {
    const c = col.current
    if (!c) return
    const running: { stop: () => void }[] = []
    if (tCard === null || tRow === null) {
      running.push(animate(bo, 0, { duration: 0.12 }))
      lastCard.current = null
      return () => running.forEach((a) => a.stop())
    }
    const at: BandTarget = { card: tCard, row: tRow }
    const moveCard = lastCard.current !== tCard
    lastCard.current = tCard
    /* A new card: the band leaves the last one at once and waits until this card's body has opened (two frames alike,
       or 480 ms), so it never stands over a body still growing. The same card: it glides from row to row, a new glide
       only when the row has moved. */
    if (moveCard) running.push(animate(bo, 0, { duration: 0.08 }))
    let shown = !moveCard
    let prev: BandRect | null = null
    let goalY = Number.NaN
    let goalH = Number.NaN
    const t0 = performance.now()
    let raf = 0
    const tick = () => {
      const rect = bandRect(c, at)
      const late = performance.now() - t0 > 480
      if (rect) {
        bx.set(rect.x)
        bw.set(rect.w)
        if (!shown) {
          const still = !!prev && Math.abs(prev.y - rect.y) < 0.5 && Math.abs(prev.h - rect.h) < 0.5 && Math.abs(prev.ch - rect.ch) < 0.5
          if (still || late) {
            shown = true
            goalY = rect.y
            goalH = rect.h
            by.set(rect.y)
            bh.set(rect.h)
            running.push(animate(bo, 1, { duration: 0.12, ease: EASE_OUT }))
          }
        } else {
          if (!(Math.abs(goalY - rect.y) <= 1)) {
            goalY = rect.y
            running.push(animate(by, rect.y, GLIDE))
          }
          if (!(Math.abs(goalH - rect.h) <= 1)) {
            goalH = rect.h
            running.push(animate(bh, rect.h, GLIDE))
          }
          if (bo.get() < 1 && !moveCard && prev === null) running.push(animate(bo, 1, { duration: 0.12, ease: EASE_OUT }))
        }
        prev = rect
      }
      /* The card's body opens over 260 ms: the row moves under the band, so it is measured again each frame. */
      if (!late) raf = window.requestAnimationFrame(tick)
    }
    tick()
    return () => {
      window.cancelAnimationFrame(raf)
      running.forEach((a) => a.stop())
    }
  }, [tCard, tRow, bx, by, bw, bh, bo])

  // --- The scroll follows -----------------------------------------------------------------------------------------

  const followed = cards.find((c) => c.follow)?.id ?? null
  useEffect(() => {
    /* Graphite has its camera (below) instead. */
    if (!followed || !play || TEST_GRAPHITE) return
    scrollTo(host.current, followed, 'smooth')
  }, [followed, play])
  /* Landed and the panel open: the column is narrower now, so the card that decided is found again. */
  const decider = cards.find((c) => c.decided)?.id ?? null
  useEffect(() => {
    if (!panelOpen || TEST_GRAPHITE) return
    const id = window.setTimeout(() => scrollTo(host.current, pinned ?? decider, reduced ? 'auto' : 'smooth'), 280)
    return () => window.clearTimeout(id)
  }, [panelOpen, pinned, decider, reduced])
  /* Decided by pressed: the rule into view, then one soft flash in its tone (none under reduced motion). */
  useEffect(() => {
    if (!pinTick || !pinned) return
    const id = window.setTimeout(() => {
      const hostEl = host.current
      if (!TEST_GRAPHITE) scrollIfNeeded(hostEl, pinned, reduced ? 'auto' : 'smooth')
      const el = hostEl?.querySelector<HTMLElement>(`[data-rule-row="${cssEscape(pinned)}"]`)
      if (!el || reduced || typeof el.animate !== 'function') return
      const ring = getComputedStyle(el).getPropertyValue('--bbr-hit').trim() || 'currentColor'
      el.animate(
        [{ outline: `0 solid ${ring}`, outlineOffset: '0px' }, { outline: `3px solid ${ring}`, outlineOffset: '4px', offset: 0.35 }, { outline: `0 solid ${ring}`, outlineOffset: '8px' }],
        { duration: 700, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      )
    }, 60)
    return () => window.clearTimeout(id)
  }, [pinTick, pinned, reduced])

  // --- The start pill ---------------------------------------------------------------------------------------------

  const status = statusOf(plan, p)
  const landedNow = status.landed
  /* Graphite's camera (owner, 7-8 Dec 2026: "the card should be in view while it scans that rule… it should land
     properly, focus on the decided rule… the whole simulator is not smooth"). One follower for the whole run: each frame
     it eases the canvas toward the rule being read, centred, and once landed toward the rule that decided. Cards open
     and fold under it as it goes, so the target is measured every frame rather than once, and the canvas glides instead
     of restarting a scroll on every change. A policy that fits never moves; a wheel or a touch hands the canvas back. */
  const shot = play ? followed : landedNow ? (pinned ?? decider) : null
  useEffect(() => {
    const hostEl = host.current
    if (!TEST_GRAPHITE || !hostEl || !shot) return
    let raf = 0
    let last = performance.now()
    let calm = 0
    const born = last
    const frame = (now: number) => {
      const dt = Math.min(64, now - last)
      last = now
      const want = cameraTop(hostEl, shot)
      if (want === null) return
      const diff = want - hostEl.scrollTop
      if (Math.abs(diff) < 1) {
        if (diff !== 0) hostEl.scrollTop = want
        calm += 1
      } else {
        calm = 0
        /* Eased by time, not by frame, and never a step under a pixel (the browser would round it back). */
        const step = diff * (1 - Math.exp(-dt / 160))
        hostEl.scrollTop = reduced ? want : hostEl.scrollTop + (Math.abs(step) < 1 ? Math.sign(diff) : step)
      }
      /* Landed, it rests once the card has held still for a moment (folds included), or after a few seconds at most. */
      if (!play && (calm > 24 || now - born > 4000)) return
      raf = window.requestAnimationFrame(frame)
    }
    raf = window.requestAnimationFrame(frame)
    const handBack = () => window.cancelAnimationFrame(raf)
    hostEl.addEventListener('wheel', handBack, { passive: true })
    hostEl.addEventListener('touchstart', handBack, { passive: true })
    return () => {
      window.cancelAnimationFrame(raf)
      hostEl.removeEventListener('wheel', handBack)
      hostEl.removeEventListener('touchstart', handBack)
    }
  }, [shot, play, reduced, pinTick])
  /* Said aloud once per rule, and once landed: never each row. */
  const spoken = landedNow ? status.words : status.words.split(' · ')[0]
  const facts = useMemo(() => pillFactsOf(plan), [plan])
  const tone = plan.outcome.status === 'depends' ? 'notice' : plan.outcome.decision === 'deny' ? 'negative' : plan.outcome.decision ? 'positive' : 'neutral'
  const ToneMark = tone === 'negative' ? CircleX : tone === 'notice' ? CircleHelp : CircleCheck

  const board = (
    <div ref={col} className="bbr bcr__col">
      <Board
        policy={walked}
        destination={null}
        selection={NO_SELECTION}
        diagnostics={[]}
        shadowed={[]}
        traced={pinned ? [pinned] : []}
        resolve={resolve}
        onSelect={(sel) => {
          if (sel.kind === 'rule') press(sel.id)
          else if (sel.kind === 'fallback') press('fallback')
        }}
        onInsert={noop}
        onMove={noop}
        onToggle={noop}
        onDuplicate={noop}
        onDelete={noop}
        onHover={noop}
        expandedOf={expandedOf}
        onToggleExpand={toggle}
        run={view}
      />
      {!settled && (
        <motion.div className="bcr__band" aria-hidden style={{ x: bx, y: by, width: bw, height: bh, opacity: bo }}>
          {target && target.row !== 'head' && <span key={targetKey} className="bcr__sweep" />}
        </motion.div>
      )}
    </div>
  )

  if (TEST_GRAPHITE) {
    /* The run's start, as a card head in the cards' own column (owner, 7 Dec 2026: "everything we have is already on
       the [panel], and this is broken from the rest of the cards"): the flask in the number's tile, the surface's name,
       and one status pill in the cards' own pill family. Who, where and the facts are the panel's, said once there. A
       neutral line fills along its foot while the run plays. The screen reader hears each rule as it is read, never
       the verdict (the hero announces it). */
    const ruleNoOf = (c: { at: number }) => {
      const ix = plan.rules[c.at]?.index
      return ix === null || ix === undefined ? '*' : String(ix + 1)
    }
    const readingCard = cards.find((c) => c.state === 'reading')
    const decidedCard = cards.find((c) => c.decided)
    const headLine = play
      ? readingCard
        ? ruleNoOf(readingCard) === '*' ? 'Reading the last row' : `Reading rule ${ruleNoOf(readingCard)}`
        : 'Starting'
      : decidedCard
        ? ruleNoOf(decidedCard) === '*' ? 'No rule matched' : `Rule ${ruleNoOf(decidedCard)} decided`
        : 'Ready'
    return (
      <>
      {RUN_IN_FLAG && <RunLineOut key={runKey} line={headLine} />}
      <motion.div
        ref={host}
        className={`bcr is-graphite${play ? ' is-play' : ''}${landedNow ? ' is-landed' : ''}${VEIN_FLOW ? ' is-vein' : ''}${MISS_GREY ? ' is-miss-grey' : ''}`}
        initial={false}
        animate={{ opacity: 1 }}
        exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } }}
      >
        <div ref={head} className="bcr__head">
          {/* The run's heading, generic and live (owner, 7 Dec 2026: "change this content to a generic one with an
              animated heading, make this interactive and useful"): Test sign-in, then what the run is doing, rule by rule,
              each line sliding in over the last; landed, the rule that decided, pressed to show that card. The sign-in
              itself is the panel's, said once there. */}
          {/* Static (owner, 7 Dec 2026: "make it static"): a heading, not a control and not animated. On Design the
              heading is the sign-in, one line and unchanging, and what the run is doing is said in the Test mode tag
              (rollout `runInTestFlag`, run-line.ts). */}
          {RUN_IN_FLAG ? (
            <div className={`bb__start bcr__startpill bcr__start bcr__testhead is-static${editing ? ' is-editing' : ''}`}>
              <span className="bcr__startwords" title={`A sign-in from ${signIn.who || 'nobody chosen'} arrives at ${signIn.appName}`}>
                A sign-in from <b className="bb__start__at">{signIn.who || 'nobody chosen'}</b> arrives at{' '}
                <b className="bb__start__at">{signIn.appName}</b>
              </span>
            </div>
          ) : (
          <div className={`bb__start bcr__startpill bcr__start bcr__testhead${editing ? ' is-editing' : ''}`}>
            <FlaskConical className="bcr__testhead__mk" size={14} strokeWidth={2} aria-hidden />
            <span className="bcr__testhead__k">{BUILDER_CHECK}</span>
            <span className="bcr__testhead__sep" aria-hidden />
            <span className="bcr__testhead__now">{headLine}</span>
            {/* The pencil moved to the slider's foot (owner, 7 Dec 2026: "move the edit button back here"). */}
            <AnimatePresence initial={false}>
              {play && !reduced && (
                <motion.span key="progress" className="bcr__progress" aria-hidden initial={false} exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } }}>
                  <motion.span
                    className="bcr__progressin"
                    style={{ originX: 0 }}
                    initial={hold !== undefined ? false : { scaleX: 0 }}
                    animate={{ scaleX: hold !== undefined ? progressOf(plan, p) : 1 }}
                    transition={hold !== undefined ? { duration: 0 } : { duration: Math.max(0.2, tl.end / 1000), ease: 'linear' }}
                  />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          )}
        </div>
        <span className="u-sr-only" role="status" aria-live="polite">
          {landedNow ? '' : spoken}
        </span>
        {board}
      </motion.div>
      {/* The builder's own dock, bottom right of the canvas, with its Expand all / Collapse all (owner, 7 Dec 2026:
          "use the same canvas, the same cards… along with the toolbar"). Outside the scrolling run, so it stays put. */}
      {!play && cards.length > 1 && (
        <div className="bcr__dock">
          <div className="bb__float bb__dockbar" role="toolbar" aria-label="View">
            <button type="button" className="bb__densitybtn" onClick={() => setAll(!allOpen)}>
              {allOpen ? <ChevronsDownUp size={14} strokeWidth={2} aria-hidden /> : <ChevronsUpDown size={14} strokeWidth={2} aria-hidden />}
              {allOpen ? 'Collapse all' : 'Expand all'}
            </button>
          </div>
        </div>
      )}
      </>
    )
  }

  return (
    <motion.div
      ref={host}
      className={`bcr${play ? ' is-play' : ''}${landedNow ? ' is-landed' : ''}`}
      aria-busy={play ? true : undefined}
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, transition: { duration: 0.12 } }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
    >
      {/* The builder's start pill (Board.tsx `bb__start`), read as the test's sign-in: who, where, the facts the rules
          compare. The pencil is Change sign-in. While the run plays it carries a quiet progress line; once landed it
          settles with a small tone mark — the decision itself is the slider's. */}
      <div className="bcr__head">
        <motion.div
          className={`bb__start bcr__start is-${landedNow ? tone : 'run'}${editing ? ' is-editing' : ''}`}
          initial={reduced ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: EASE_OUT, delay: reduced ? 0 : 0.06 }}
        >
          {signIn.who ? <Face kind="user" name={signIn.who} size="sm" decorative /> : null}
          <span className="bcr__startwords" title={[`A sign-in from ${signIn.who || 'nobody chosen'} arrives at ${signIn.appName}`, ...facts].join(' · ')}>
            A sign-in from <b className="bb__start__at">{signIn.who || 'nobody chosen'}</b> arrives at <b className="bb__start__at">{signIn.appName}</b>
            {facts.length > 0 && <span className="bcr__startfacts">{` · ${facts.join(' · ')}`}</span>}
          </span>
          {landedNow && plan.outcome.decision && (
            <span className={`bcr__tone is-${tone}`} aria-hidden>
              <ToneMark size={15} strokeWidth={2.2} />
            </span>
          )}
          <span className="bcr__pencil">
            <IconButton icon={Pencil} size="sm" tone="ghost" label="Change sign-in" pressed={editing} onClick={onChange} />
          </span>
          {!landedNow && !settled && (
            <span className="bcr__progress" aria-hidden>
              <motion.span className="bcr__progressin" style={{ originX: 0 }} initial={false} animate={{ scaleX: progressOf(plan, p) }} transition={{ duration: 0.24, ease: EASE_OUT }} />
            </span>
          )}
        </motion.div>
        <span className="u-sr-only" role="status" aria-live="polite">
          {spoken}
        </span>
      </div>
      <div ref={col} className="bbr bcr__col">
        <Board
          policy={walked}
          destination={null}
          selection={NO_SELECTION}
          diagnostics={[]}
          shadowed={[]}
          traced={pinned ? [pinned] : []}
          resolve={resolve}
          onSelect={(sel) => {
            if (sel.kind === 'rule') press(sel.id)
            else if (sel.kind === 'fallback') press('fallback')
          }}
          onInsert={noop}
          onMove={noop}
          onToggle={noop}
          onDuplicate={noop}
          onDelete={noop}
          onHover={noop}
          expandedOf={expandedOf}
          onToggleExpand={toggle}
          run={view}
        />
        {!settled && (
          <motion.div className="bcr__band" aria-hidden style={{ x: bx, y: by, width: bw, height: bh, opacity: bo }}>
            {target && target.row !== 'head' && <span key={targetKey} className="bcr__sweep" />}
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}

/* Where the band stands for a target, in the column's own box: the card's width, the head's or the row's height. */
interface BandRect {
  x: number
  y: number
  w: number
  h: number
  /** The card's own height: still while its body is not opening. */
  ch: number
}

function bandRect(colEl: HTMLElement, t: BandTarget): BandRect | null {
  const cardEl = colEl.querySelector<HTMLElement>(`[data-rule-row="${cssEscape(t.card)}"]`)
  if (!cardEl) return null
  const head = cardEl.querySelector<HTMLElement>(':scope > .bb__cardhead')
  let rowEl: HTMLElement | null = head
  if (t.row !== 'head') {
    const at = cardEl.querySelector<HTMLElement>(`[data-bcr-at="${cssEscape(t.row)}"]`)
    rowEl = at?.closest<HTMLElement>('.bb__ifrow, .bb__ifwho') ?? head
  }
  if (!rowEl) return null
  const base = colEl.getBoundingClientRect()
  const c = cardEl.getBoundingClientRect()
  const r = rowEl.getBoundingClientRect()
  if (r.height === 0) return null
  /* runGlow (owner, 9 Dec 2026: "the grey scan can be a little better… fix the height… check the padding for the
     cards"): a row's band hugs the row inside the card's body, a little air round it, never out to the card's edge. */
  if (RUN_SLOW && t.row !== 'head') {
    const pad = 6
    const left = Math.max(c.left + 4, r.left - pad)
    const right = Math.min(c.right - 4, r.right + pad)
    return { x: left - base.left, w: Math.max(0, right - left), y: r.top - base.top - 3, h: r.height + 6, ch: c.height }
  }
  const inset = t.row === 'head' ? 3 : 6
  return { x: c.left - base.left + inset, w: Math.max(0, c.width - inset * 2), y: r.top - base.top - 2, h: r.height + 4, ch: c.height }
}

const cssEscape = (s: string): string => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/["\\]/g, '\\$&'))

/* The card at about a third down the canvas, so the body it opens has room below it. */
function scrollTo(hostEl: HTMLElement | null, id: string | null, behavior: ScrollBehavior) {
  if (!hostEl || !id) return
  const el = hostEl.querySelector<HTMLElement>(`[data-rule-row="${cssEscape(id)}"]`)
  if (!el) return
  const h = hostEl.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  const top = hostEl.scrollTop + (r.top - h.top) - hostEl.clientHeight * 0.28
  hostEl.scrollTo({ top: Math.max(0, top), behavior })
}

/* Where the canvas should stand for card `id`: the card centred in what shows above the dock, or, taller than that,
   just under the top so its head is never cut; held inside what the canvas can scroll. Null when it is not drawn. */
function cameraTop(hostEl: HTMLElement, id: string): number | null {
  const el = hostEl.querySelector<HTMLElement>(`[data-rule-row="${cssEscape(id)}"]`)
  if (!el) return null
  const h = hostEl.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  const dock = hostEl.parentElement?.querySelector<HTMLElement>(':scope > .bcr__dock')
  const bottom = dock ? Math.min(h.bottom, dock.getBoundingClientRect().top) : h.bottom
  const view = Math.max(0, bottom - h.top)
  const margin = 24
  const at = hostEl.scrollTop + (r.top - h.top)
  const top = r.height + margin * 2 > view ? at - margin : at - (view - r.height) / 2
  const max = Math.max(0, hostEl.scrollHeight - hostEl.clientHeight)
  return Math.min(max, Math.max(0, top))
}

/* --- A row's mark, with what the sign-in showed beside it ----------------------------------------------------------- */

function BcrMark({ row, mark, value, pop, i }: { row: string; mark: { status: 'pass' | 'fail' | 'unknown'; working: boolean } | null; value: string | null; pop: boolean; i: number }) {
  const state = !mark ? 'wait' : mark.working ? 'working' : mark.status
  const shown = !!mark && !mark.working && !!value
  return (
    <span className="bcr__mk" data-bcr-at={row} data-bcr-mark={state} style={{ '--bcr-i': i } as CSSProperties}>
      {shown && (
        <motion.span className="bcr__val" title={value ?? undefined} initial={pop ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.12, ease: EASE_OUT }}>
          {value}
        </motion.span>
      )}
      <Mark mark={mark} pop={pop} />
    </span>
  )
}

/* --- A card's second line ------------------------------------------------------------------------------------------- */

/* What the sign-in made of the card, under its name (board-run.tsx's RunLine, in its classes; plain words, no decode):
   "Reading" with a token per row while it is read, then "Not matched · Home broadband is not in Corporate offices", or
   "Matches · via Sales" on the card that decided. aria-hidden: the title's description says it once. */
function BcrLine({ word, play }: { word: RunWord; play: boolean }) {
  const after = word.why ?? word.name
  /* The cross has landed on a row while the card still reads: it is no longer "Reading". */
  const lead = word.tokens?.some((t) => t.hit) ? RUN_NOT_MATCHED : word.lead
  return (
    <span className={`bbr__statewrap${play ? ' is-play' : ''}`}>
      <span className="bbr__statein">
        <span className={`bbr__state is-${word.tone}`} aria-hidden>
          <span className="bbr__mk">{word.mark && <LineMark mark={word.mark} pop={play} />}</span>
          {word.tokens ? (
            <span className="bbr__strip">
              <span className="bbr__lead">{lead}</span>
              {word.tokens.map((t) => (
                <span key={t.key} className={`bbr__tok${t.hit ? ' is-hit' : ''}`}>
                  {t.word}
                  <Mark mark={{ status: t.mark === 'working' ? 'pass' : t.mark, working: t.mark === 'working' }} pop={play} />
                </span>
              ))}
            </span>
          ) : (
            <span className="bbr__txt">
              <span className="bbr__lead">{word.lead}</span>
              {after && (
                <span className="bbr__why">
                  {' · '}
                  {after}
                </span>
              )}
            </span>
          )}
        </span>
      </span>
    </span>
  )
}

function LineMark({ mark, pop }: { mark: RunMark; pop: boolean }) {
  if (mark === 'possible') return <span className="bb__tmark is-possible" aria-hidden />
  if (mark === 'off')
    return (
      <span className="bb__tmark is-off" aria-hidden>
        <Minus size={12} strokeWidth={2.4} />
      </span>
    )
  return <Mark mark={{ status: mark === 'working' ? 'pass' : mark, working: mark === 'working' }} pop={pop} />
}


/* --- Graphite: a row's reading — the sign-in's value against the rule's, and one mark ------------------------------- */

/* Drawn at the row's right end, after the rule's own chips: a hairline, what the sign-in showed (wrapping, never cut),
   and a 16 px track that holds the mark, so every row's mark stands in one column. A row never read says "—" and keeps
   its track empty; a row not reached yet keeps only the track. */
function GraphiteMark({
  row,
  mark,
  value,
  pop,
  i,
  unread = false,
  whoClear = false,
}: {
  row: string
  mark: { status: 'pass' | 'fail' | 'unknown'; working: boolean } | null
  value: string | null
  pop: boolean
  i: number
  unread?: boolean
  /** runWhoClear: the value is the who finding by name; the row's own audience summary goes quiet (board-run.css). */
  whoClear?: boolean
}) {
  const state = unread ? 'skipped' : !mark ? 'wait' : mark.working ? 'working' : mark.status
  const shown = !!mark && !mark.working && !!value
  let glyph: ReactNode = null
  if (mark && !mark.working) glyph = mark.status === 'pass' ? <Check size={12} strokeWidth={2.6} /> : mark.status === 'fail' ? <X size={12} strokeWidth={2.6} /> : <Minus size={12} strokeWidth={2.4} />
  return (
    <span className={`bcr__mk is-g${whoClear ? ' is-whoclear' : ''}${PILLS_SAID ? ' is-said' : ''}`} data-bcr-at={row} data-bcr-mark={state} style={{ '--bcr-i': i } as CSSProperties}>
      {/* The sign-in's own value, under the condition it answers, as one pill: the mark first, then the value
          (owner, 7 Dec 2026: "show the match… better hierarchy and alignment"). Tinted by the mark. */}
      <span className="bcr__pill">
        <span className="bcr__track" aria-hidden>
          {mark?.working && (
            <span className="bb__tmark is-working">
              <span className="bb__tspin" />
            </span>
          )}
          {glyph && (
            <motion.span
              className={`bb__tmark is-${mark?.status}`}
              initial={pop ? { opacity: 0, scale: 0.6 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={pop ? MARK_SPRING : { duration: 0 }}
            >
              {glyph}
            </motion.span>
          )}
        </span>
        {shown && (
          <motion.span className="bcr__val" initial={pop ? { opacity: 0, x: -4 } : false} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.14, ease: EASE_OUT }}>
            {whoClear && value ? <WhoSaid text={value} /> : value}
          </motion.span>
        )}
        {PILLS_SAID && shown && !whoClear && mark && (
          <motion.span className="bcr__said" aria-hidden initial={pop ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.18, delay: pop ? 0.1 : 0 }}>
            {PILL_SAID[mark.status]}
          </motion.span>
        )}
        {unread && <span className="bcr__val is-none">Not checked</span>}
      </span>
      {mark && !mark.working && <span className="u-sr-only">{mark.status === 'pass' ? 'Held' : mark.status === 'fail' ? 'Did not hold' : 'Can’t tell'}</span>}
      {unread && <span className="u-sr-only">Not checked</span>}
    </span>
  )
}

/* The card in view, or left where it is: scrolled only when it starts above the pill or too low to open below. */
function scrollIfNeeded(hostEl: HTMLElement | null, id: string | null, behavior: ScrollBehavior) {
  if (!hostEl || !id) return
  const el = hostEl.querySelector<HTMLElement>(`[data-rule-row="${cssEscape(id)}"]`)
  if (!el) return
  const h = hostEl.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  const headBottom = hostEl.querySelector<HTMLElement>('.bcr__head')?.getBoundingClientRect().bottom ?? h.top
  /* Room for the body the card opens as it is read. */
  const room = Math.min(h.height * 0.45, Math.max(r.height, 240))
  if (r.top >= headBottom + 8 && r.top + room <= h.bottom) return
  scrollTo(hostEl, id, behavior)
}
