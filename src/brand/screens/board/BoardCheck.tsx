import { FlaskConical } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'

import type { Policy } from '../../data'
import { BUILDER_CHECK } from '../sign-in-tests/names'
import { TryPanel } from '../sign-in-tests/TryPanel'
import { BoardCheckRun } from './BoardCheckRun'
import { CheckBoardResultBody, CheckBoardResultFoot, CheckRunningBody, CheckRunningFoot } from './CheckBoardResult'
import { draftMarkOf, walkable } from './check-basic'
import type { BasicKept } from './CheckBasicPanel'
import { TEST_GRAPHITE } from './test-graphite'
import { usePanelLook, type PanelLook } from './test-panel-look'
import { useBasicForm, type FormRan } from './use-basic-form'
import { RunVariants } from './RunVariants'
import { TestPhasePick } from './test-phase-pick'
import { useTestPhase } from './test-phase'
import { personPick } from '../sign-in-tests/sign-in-card'
import { useBrand } from '../../store'
import './check-on-board.css'
import { shows } from '../../rollout'

/** Design only: the landed foot always offers Change sign-in, as its primary button (CheckBoardResultFoot). */
const CHANGE_SIGN_IN_FOOT = shows('testPanelLooks')
/** Design only (rollout `changeClearsRun`; owner, 9 Dec 2026: "on click [of] Change sign-in the left side should reset
 *  and we can go back to the blue editable version, as we have while [we] click Test sign-in"): Change sign-in drops
 *  the run, so the canvas is the test canvas it opened on and the form holds the same values. */
const CHANGE_CLEARS_RUN = shows('changeClearsRun')

/* -----------------------------------------------------------------------------
   TEST SIGN-IN, PLAYED ON THE BOARD (rollout.ts `checkOnBoard`, Design only;
   owner, 7 Dec 2026: "Move it back to the slider instead of popup… it should
   open similar to how we open other forms like apps or rules").

   One slider for the whole test — the form's own panel (TryPanel), in the
   builder's right-hand track, opened as the Apps and Rules panels are — whose
   body follows the phase:

     form      the sign-in form; Run is its one orange. X: closed. Escape:
               back to the result it was opened from, or closed.
     playing   BoardCheckRun over the board's middle track plays the run on the
               policy's own cards, under the start pill; the slider holds a
               quiet running state and Skip. Skip or Escape: landed at once;
               Escape again: closed.
     landed    the board as the run left it, and the result in the slider. The
               pill's pencil (Change sign-in) turns the slider back into the
               form with the same values; Run again plays it again. X or
               Escape: closed, focus back on the bar's Test sign-in.

   While any of it is up the canvas reads as its own place (`.bcr-ground`): a
   tinted dot ground in the accent family inside an inset frame, with a quiet
   "Test sign-in" tag, fading in and out with the test. Graphite
   (`TEST_GRAPHITE`, Design only): the builder's own ground left as it is, one
   graphite hairline framing it, no tint and no tag — the start pill says it.

   The board under the run is the builder's, hidden as it was left (BoardBuilder
   `.bb.is-board-run`): the run draws its own copy, so no mark ever reaches the
   cards being edited. A change to the draft while the result shows (Discard,
   Undo, a template from the bar) closes it: the marks were of another draft.

   When the plan's cards are not this draft's — another policy decided, no
   policy covers the person, nothing ran — there is nothing to play on the
   board: the result opens at once and says why, and its foot keeps Change
   sign-in (there is no pill).
   -------------------------------------------------------------------------- */

export type BoardCheckPhase = 'form' | 'playing' | 'landed'

interface Ran extends FormRan {
  key: number
}

export interface BoardCheckProps {
  saved: Policy | undefined
  draft: Policy
  kept: MutableRefObject<BasicKept | null>
  onClose: () => void
  /** Where it is, and whether the run stands over the board: the builder hides its board under it. */
  onPhase: (phase: BoardCheckPhase, overBoard: boolean) => void
}

export function BoardCheck({ saved, draft, kept, onClose, onPhase }: BoardCheckProps) {
  const reduced = useReducedMotion() === true
  const form = useBasicForm(saved, draft, kept, reduced)
  /* The Phase pick, for Additional conditions' Phase 1 (rollout `testCondPhase1`). */
  const [testPhase] = useTestPhase()
  /* A test run as a group: the run's Who line names the group, not the member it signs in as. */
  const { users, groups } = useBrand()
  const asGroupId = personPick(form.props.identities[0] ?? '', users).asGroup
  const asGroupName = asGroupId ? (groups.find((g) => g.id === asGroupId)?.name ?? null) : null
  const [phase, setPhase] = useState<BoardCheckPhase>('form')
  const [ran, setRan] = useState<Ran | null>(null)
  const [skipped, setSkipped] = useState(false)
  const [pinned, setPinned] = useState<string | null>(null)
  /* The rule last opened by hand on the run's canvas, for this run only: the result says its own read. */
  const [opened, setOpened] = useState<{ key: number; id: string | null }>({ key: -1, id: null })
  /* A card pointed at from the result: pressed again, let go. */
  const pin = useCallback((id: string) => setPinned((was) => (was === id ? null : id)), [])
  /* Decided by, in the result (owner, 7 Dec 2026): always goes to its rule — opens it, brings it into view, flashes it. */
  const [pinTick, setPinTick] = useState(0)
  const goTo = useCallback((id: string) => {
    setPinned(id)
    setPinTick((t) => t + 1)
  }, [])
  const seq = useRef(0)
  /* Test sign-in's looks (test-panel-look.ts): after a run the form folds into the sign-in's summary; Change opens it. */
  const [look] = usePanelLook()
  const stackOn = look !== 'swap'
  const [formOpen, setFormOpen] = useState(false)
  const skipRef = useRef<HTMLSpanElement | null>(null)

  /* The run stays on the board while the form is open again after it (the pencil): the pill is what was pressed. */
  const walks = !!ran && walkable(ran.plan, ran.walked.id)
  const overBoard = walks
  useLayoutEffect(() => {
    onPhase(phase, overBoard)
  }, [phase, overBoard, onPhase])

  const start = (made: FormRan) => {
    seq.current += 1
    setRan({ ...made, key: seq.current })
    setSkipped(false)
    setPinned(null)
    setFormOpen(false)
    setPhase(walkable(made.plan, made.walked.id) && !reduced ? 'playing' : 'landed')
  }
  /* Another pairing from Each sign-in (rollout `multiNetwork`): landed on the canvas at once, no replay. */
  const pickVariant = (i: number) => {
    const all = ran?.variants
    if (!all?.[i]) return
    seq.current += 1
    setRan({ ...all[i], variants: all, key: seq.current })
    setPinned(null)
    setSkipped(true)
    setPhase('landed')
  }
  const runFromForm = () => {
    const made = form.run()
    if (made) start(made)
  }
  /* On opening: the first field still to fill, or Run when the sign-in is already stated. */
  const focusForm = () => {
    if (form.current.form.personId && form.current.form.appId) window.requestAnimationFrame(() => document.querySelector<HTMLElement>('.bcr-slider .sit-panel__foot .bx-btn--brand')?.focus({ preventScroll: true }))
    else form.focusRow(form.current.form.personId ? 'app' : 'person')
  }
  const focusRef = useRef(focusForm)
  useLayoutEffect(() => {
    focusRef.current = focusForm
  })
  useEffect(() => {
    const id = window.setTimeout(() => focusRef.current(), reduced ? 0 : 120)
    return () => window.clearTimeout(id)
  }, [reduced])

  /* The pencil (or Change sign-in): the form again, the same values; pressed again, back to the result. */
  const changeSignIn = () => {
    if (CHANGE_CLEARS_RUN && ran) {
      setRan(null)
      setPinned(null)
      setFormOpen(false)
      setSkipped(false)
      setPhase('form')
      window.setTimeout(() => focusRef.current(), reduced ? 0 : 260)
      return
    }
    if (stackOn && ran) {
      const opening = !formOpen
      setFormOpen(opening)
      if (opening) window.setTimeout(() => focusRef.current(), reduced ? 0 : 260)
      return
    }
    if (phase === 'form' && ran) {
      setPhase('landed')
      return
    }
    setPinned(null)
    /* Back from the form lands the result at once: the run is not played again. */
    setSkipped(true)
    setPhase('form')
    window.setTimeout(() => focusRef.current(), reduced ? 0 : 60)
  }
  const onLanded = useCallback(() => setPhase('landed'), [])
  const skip = () => setSkipped(true)

  /* Skip holds focus while the run plays. */
  useEffect(() => {
    if (phase !== 'playing' || skipped) return
    const id = window.setTimeout(() => skipRef.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }), 60)
    return () => window.clearTimeout(id)
  }, [phase, skipped, ran])

  /* Escape: from the form, back to the result it was opened from (or closed); while the run plays, the first skips to
     the result, the next (or the first once landed) closes. Anything open over it takes its own Escape. Ctrl+Enter (⌘
     on a Mac) presses Run while the form shows, before the builder reads it as Save. */
  const latest = useRef({ phase, skipped, onClose, ran, runFromForm, folded: stackOn && formOpen })
  useLayoutEffect(() => {
    latest.current = { phase, skipped, onClose, ran, runFromForm, folded: stackOn && formOpen }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const { phase: now, skipped: was, onClose: close, ran: had, runFromForm: runNow, folded: formUp } = latest.current
      const open = document.querySelector('.bcr-slider [aria-expanded="true"]:not(.bcrp__fold):not(.bbchk-look__fold):not(.sit-sum__toggle *), .bx-apop, [role="menu"], [role="listbox"], [role="dialog"]:not([aria-modal="false"])')
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && (now === 'form' || formUp)) {
        if (open) return
        e.preventDefault()
        e.stopPropagation()
        runNow()
        return
      }
      if (e.key !== 'Escape' || open) return
      const t = e.target
      if (t instanceof Element && !t.closest('.bcr-slider, .bcr') && t.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return
      e.preventDefault()
      e.stopPropagation()
      if (formUp && had) setFormOpen(false)
      else if (now === 'form') {
        if (had) setPhase('landed')
        else close()
      } else if (now === 'playing' && !was) setSkipped(true)
      else close()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [])

  /* The draft moved on under the result: its marks are of another draft, so the check closes. */
  const mark = draftMarkOf(draft)
  useEffect(() => {
    if (ran && ran.result.draftMark !== mark) onClose()
  }, [mark, ran, onClose])

  const runAgain = () => {
    const made = form.run()
    if (made) start(made)
    else changeSignIn()
  }
  const slot =
    phase === 'playing' && ran
      ? { body: <CheckRunningBody key="running" reduced={reduced} plan={ran.plan} see={ran.result.see} look={look} />, foot: <CheckRunningFoot onSkip={skip} skipRef={skipRef} /> }
      : phase === 'landed' && ran
        ? {
            body: (
              <>
                {ran.variants && ran.variants.length > 1 && <RunVariants variants={ran.variants} current={ran.label} onPick={pickVariant} />}
                <CheckBoardResultBody key={`result-${ran.key}`} result={ran.result} plan={ran.plan} walked={walks} reduced={reduced} pinned={pinned} onPin={goTo} look={look} openRule={(opened.key === ran.key ? opened.id : null) ?? pinned} onCloseRule={() => { setOpened({ key: ran.key, id: null }); setPinned(null) }} />
              </>
            ),
            foot: <CheckBoardResultFoot onRunAgain={runAgain} onChange={(stackOn && CHANGE_SIGN_IN_FOOT) || TEST_GRAPHITE || !walks ? changeSignIn : undefined} />,
          }
        : undefined

  const fade = reduced ? { duration: 0 } : { duration: 0.32, ease: [0.2, 0, 0, 1] as const }
  const see = ran?.result.see
  return (
    <>
      {/* The test's own ground over the canvas: under the cards, never taking a press. Graphite: a frame only. */}
      {TEST_GRAPHITE ? (
        <motion.div
          key="bcr-ground"
          className="bcr-ground is-graphite"
          aria-hidden
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: reduced ? { duration: 0 } : { duration: 0.16, ease: [0.2, 0, 0, 1] } }}
          transition={reduced ? { duration: 0 } : { duration: 0.2, ease: [0.2, 0, 0, 1] }}
        />
      ) : (
        <motion.div key="bcr-ground" className="bcr-ground" aria-hidden initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: fade }} transition={fade}>
          <span className="bcr-ground__tag">
            <FlaskConical size={13} strokeWidth={2} />
            {BUILDER_CHECK}
          </span>
        </motion.div>
      )}
      <AnimatePresence propagate>
        {overBoard && ran && see && (
          <BoardCheckRun
            key={`bcr-run-${ran.key}`}
            plan={ran.plan}
            walked={ran.walked}
            runKey={ran.key}
            reduced={reduced}
            skipped={skipped}
            pinned={pinned}
            panelOpen={phase === 'landed'}
            onLanded={onLanded}
            signIn={{ who: see.who, appId: see.appId, appName: see.appName }}
            asGroup={asGroupName}
            onChange={changeSignIn}
            editing={phase === 'form' || (stackOn && formOpen)}
            onPin={pin}
            pinTick={pinTick}
            onOpenRule={(id) => setOpened({ key: ran.key, id })}
          />
        )}
      </AnimatePresence>
      {/* The slider: the form, then the running state, then the result — one panel, never remounted between them. */}
      <div className="bcr-slider" key="bcr-slider">
        <TryPanel
          title={BUILDER_CHECK}
          {...form.props}
          rules={draft.rules}
          barExtra={<TestPhasePick />}
          condPhase={testPhase}
          appsFixed={TEST_GRAPHITE ? (draft.isSystem ? 'all' : draft.appIds.length > 0 ? draft.appIds : undefined) : undefined}
          onRun={runFromForm}
          onClose={onClose}
          result={stackOn ? undefined : slot}
          stack={stackOn && ran && slot ? { look: look as Exclude<PanelLook, 'swap'>, open: formOpen, onToggle: changeSignIn, below: slot.body, foot: slot.foot } : undefined}
        />
      </div>
    </>
  )
}
