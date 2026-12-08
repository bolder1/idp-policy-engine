import { PanelRight, Plus, TriangleAlert } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { CantTell, DecisionBadge } from '../../../decision-badge'
import { shows } from '../../../rollout'
import { CANT_TELL, DECISION_WORDS } from '../../../decision-words'
import { Badge, Button, Chip } from '../../../kit'
import { useBrand } from '../../../store'
import type { FormField } from '../../testing/sign-in-form'
import { runWordOf, tenantVariationsOf, whatIfReason } from '../../testing/tenant-variations'
import type { EngineRun } from '../engine-run'
import type { Narrator } from '../layouts/assistant/voice'
import { useWhatIfs, type Variation, type WhatIf } from '../layouts/assistant/what-if'
import { evidenceOf, howStepsOf } from '../layouts/brief-evidence'
import { alsoCoversOf } from '../layouts/brief-how'
import { useBriefRun } from '../layouts/brief-input'
import type { CiteId, Part } from '../layouts/brief-model'
import { HowPanel } from '../layouts/brief-panel'
import { plainOf, textOf, type TextModel } from '../layouts/brief-text'
import { BriefText0 } from '../layouts/brief-text-0'
import { PartWords, TextAnnounce } from '../layouts/brief-text-parts'
import { EASE_OUT } from '../layouts/focus-shared'
import { Focus2See } from '../layouts/focus2-see'
import { briefFactsOf } from './brief-facts'
import { BriefFactsList } from './brief-facts-list'
import type { PhaseViewProps } from './types'
import '../layouts/brief.css'
import '../layouts/brief-text.css'
import './brief-view.css'

/* -----------------------------------------------------------------------------
   BRIEF (spec 5 Dec, 4.1): the answer, as a headline, and what would change
   it. Phase 2's Answer view and Brief's own lens:

        Can Neha get into HRMS?                       the brief's question (textOf)
        ⛔ No, access is denied                       its reply; the colour on its mark
        What would change it
          [ From Office network ]   Allow with 2FA    at most two, each a preview
          [ From Branch office ]    Allow with 2FA
        ⚠ Rule 2 also applies to …                    only when there is a conflict
        ▢ What they see
     [ Focus | Brief | Tree | Depth | Directions ┊ ▯ How it was decided ]   the dock

   A change row is pressed to preview it: the reply blurs out and sharpens into
   the preview's answer — the rows' muted DecisionBadge, in DECISION_WORDS —
   with the badge Preview beside it; the question takes the
   change in; a line says why, and two buttons stand under it: "Run with …"
   (the only press here that runs, through the page's `onRunWith`) and Back.
   The preview is the real evaluator on a copy (what-if.ts `previewOf`): the
   page's sign-in is never touched. Can't tell: the reply is the grey Can't
   tell, and the first row adds the fact it needs (it opens the form there).

   How it was decided opens the page's one right-hand panel on the why, as
   BriefLayout opens it: `why.onOpen`, the brief's HowPanel drawn into
   `why.slot`, its props built as BriefLayout builds them, except that it has
   no What would change it: the panel is the evidence alone ("How it got
   there"), and the canvas's two rows are the view's one What would change it
   (spec 14.2 item 9, D6). More what-ifs live in Focus, Zones and Devices. The
   evidence never shows on the canvas.

   Everything said is the brief's own (textOf through useBriefRun, PartWords,
   BriefText0) and the decisions the kit's (DecisionBadge, CantTell). Reduced
   motion: each state at once (duration 0), with no blur, rise or stagger.
   -------------------------------------------------------------------------- */

/** The reply sharpening as the outcome lands, and how it waits before. */
const SHARPEN_S = 0.42
const WAIT_BLUR = 'blur(6px)'
const SHARP_BLUR = 'blur(0px)'
const WAIT_DIM = 0.5
/** A preview: the reply blurs out, then the preview's answer sharpens in. */
const PREVIEW_OUT_S = 0.16
const PREVIEW_IN_S = 0.32
/** The rows rise in after the landing, one after another. */
const ROW_S = 0.2
const ROW_STAGGER_S = 0.06
const ROW_RISE = 6
/** The also-applies line fades in a beat after the last row. */
const ALSO_S = 0.16
const ALSO_AFTER_S = 0.08
/** At most two change rows (Add place counts as one). */
const MAX_ROWS = 2
/** The kit badge beside a preview's reply, and what is heard with it. */
const PREVIEW_WORD = 'Preview'
/** The marks in the question (the application's logo), at the question's size. */
const QUESTION_MARK = 24
/* BRIEF_COMPLETE (Design only, 7 Dec): the question is the lead-in and the reply the answer, its marks sized to its type,
   and what decided it drawn under the answer (brief-facts.ts). Off: the view as it was, unchanged. */
const BRIEF_COMPLETE = shows('briefComplete')
/** The question's marks at its lead-in size (brief-view.css sets the question at --fs-2xl). */
const QUESTION_MARK_COMPLETE = 22

/* BriefText0 takes the narrator every version of the text is handed; nothing here speaks, so it gets one that never does. */
const SILENT: Narrator = {
  say: () => Promise.resolve(),
  cancel: () => {},
  muted: true,
  setMuted: () => {},
  speaking: null,
  available: false,
  readAgain: () => Promise.resolve(),
  script: () => [],
}
const NOOP = () => {}
const NO_DUR = () => 0

/* The reply as one line: "Yes, on one factor", "No, Corporate offices denies this address". textOf hands the word and
   the rest apart, and the rest carries its own comma only where it has one, so the comma goes between otherwise. Every
   part shows from the first frame: the blur, not the brief's blanks, holds the answer back while the run plays. */
function replyParts(reply: TextModel['reply']): Part[] {
  const word: Part = { ...reply.word, at: 0 }
  const rest = reply.rest.filter((p) => p.text.trim() !== '').map((p): Part => ({ ...p, at: 0 }))
  if (rest.length === 0) return [word]
  const join: Part[] = /^[,;:.]/.test(rest[0].text) ? [] : [{ key: 'chk-join', text: ', ', at: 0 }]
  return [word, ...join, ...rest]
}

/* Can't tell: the fact to add first, as the form's field that states it (the engine's own `missing`) and the outcome
   card's word for it ("Needs place", so "Add place"). */
function addOf(plan: EngineRun): { field: FormField; word: string } {
  const field =
    plan.rules
      .filter((r) => r.state === 'unknown')
      .flatMap((r) => r.checks)
      .map((c) => c.missing)
      .find((m): m is FormField => m !== null) ?? 'place'
  const need = plan.outcome.view.needs[0]
  return { field, word: `Add ${need ? lowerWord(need) : 'place'}` }
}

/** "Place" → "place", "From Office network" → "from Office network"; "IP address" stays as it is. */
const lowerWord = (w: string): string => (/^[A-Z][a-z]/.test(w) ? w.charAt(0).toLowerCase() + w.slice(1) : w)

/* A change said inside the question: "from Office network", "on Android 12 phone", "just past the range". A score or a
   time stays out of it: the row says the number, once. */
function tailOf(v: Pick<Variation, 'label' | 'value' | 'field'>): string {
  if (v.field === 'risk') return 'at this score'
  if (v.field === 'when') return 'at this time'
  if (/^(From|On|At|Just|With) /.test(v.label)) return lowerWord(v.label)
  return `with ${v.value || lowerWord(v.label)}`
}

/** What a preview's answer is heard as: the change rows' words (DECISION_WORDS), or Can't tell. */
function previewWords(w: Pick<WhatIf, 'decision'>, cantTell: boolean): string {
  return cantTell || !w.decision ? CANT_TELL : DECISION_WORDS[w.decision]
}

/** The question with the change in it, before its question mark: "Can Neha get into HRMS from Office network?". */
function withTail(question: readonly Part[], tail: string): Part[] {
  const end = question.at(-1)
  const said: Part = { key: 'chk-tail', text: ` ${tail}`, at: 0 }
  return end && end.text === '?' ? [...question.slice(0, -1), said, end] : [...question, said]
}

export default function BriefView(props: PhaseViewProps) {
  const { plan, s, reduced, jumped, runKey, rows, form, screens, onAdd, onRunWith, onOpenPolicy, onOpenRule, onReviewBreakIn, breakIn } = props
  const brand = useBrand()
  const last = s >= plan.steps.length - 1
  const landed = last || (plan.at.outcome >= 0 && s >= plan.at.outcome)

  // --- The sentence: the brief's question and reply, fed as BriefLayout feeds it ---
  const { person, app, appName, groupName, personName, first, memberGroups, via, facts, briefIn, model } = useBriefRun(props)
  const text = useMemo(() => textOf(plan, briefIn, model), [plan, briefIn, model])
  const cantTell = plan.outcome.status === 'depends'
  /* No question to ask (nothing decided, nothing to wait on): the answer itself is the heading. */
  const asked = text.question.length > 0
  const runReply = useMemo(() => replyParts(text.reply), [text])
  const said = asked ? `${plainOf(text.question)} ${cantTell ? CANT_TELL : plainOf(runReply)}` : plainOf(text.answer)

  // --- What would change it: the ranked previews (the tenant's own changes joined), whose answer differs ---
  const policies = props.policies ?? brand.policies
  const extra = useMemo(
    () => tenantVariationsOf(form, rows, policies, { zones: brand.zones, fingerprints: brand.fingerprints }),
    [form, rows, policies, brand.zones, brand.fingerprints],
  )
  const whatIfs = useWhatIfs(form, rows, plan, landed, props.policies, extra)
  const ran = plan.outcome.status === 'decided' ? plan.outcome.decision : null
  const adding = landed && cantTell
  const add = adding ? addOf(plan) : null
  const changes = useMemo(
    () => whatIfs.list.filter((w) => w.decision !== ran && (w.decision !== null || w.plan.outcome.status === 'depends')).slice(0, adding ? MAX_ROWS - 1 : MAX_ROWS),
    [whatIfs.list, ran, adding],
  )

  /* What is on show: a preview, what they see, the part lit in the panel — all let go on a new run. */
  const [pv, setPv] = useState<string | null>(null)
  const [previewed, setPreviewed] = useState(false)
  const [seeOpen, setSeeOpen] = useState(false)
  const [hot, setHot] = useState<CiteId | null>(null)
  const [pinned, setPinned] = useState<CiteId | null>(null)
  const [seen, setSeen] = useState(runKey)
  if (seen !== runKey) {
    setSeen(runKey)
    setPv(null)
    setPreviewed(false)
    setSeeOpen(false)
    setHot(null)
    setPinned(null)
  }
  const previewing = pv === null ? null : (changes.find((w) => w.key === pv) ?? null)
  const question = useMemo(() => (previewing ? withTail(text.question, tailOf(previewing)) : text.question), [text.question, previewing])
  const heading = asked ? question : text.answer
  const shownText = useMemo(() => (previewing ? textOf(previewing.plan, briefIn, { provenAt: model.provenAt, decisive: null }) : text), [previewing, briefIn, model.provenAt, text])
  const shownCantTell = (previewing ? previewing.plan : plan).outcome.status === 'depends'
  const reply = useMemo(() => (previewing ? replyParts(shownText.reply) : runReply), [previewing, shownText, runReply])
  const replyBrief = useMemo(() => ({ ...model, parts: reply, num: {} }), [model, reply])
  const reason = previewing ? whatIfReason(plan, previewing.plan) : null
  /* One voice for the reply (TextAnnounce, as the brief has one): the run's answer once it lands, a preview's while one
     is pressed. The reply is not a live region itself: it already holds a new run's answer, blurred, before it lands. */
  const heard = previewing && asked ? `${plainOf(question)} ${previewWords(previewing, shownCantTell)} ${PREVIEW_WORD}` : said

  const list = useRef<HTMLUListElement | null>(null)
  const togglePreview = (w: WhatIf) => {
    setPv((k) => (k === w.key ? null : w.key))
    setPreviewed(true)
  }
  /* Back: the preview goes, and the focus returns to the row it came from. */
  const back = () => {
    const chip = list.current?.querySelector<HTMLButtonElement>('.bx-chip.is-on .bx-chip__main') ?? null
    setPv(null)
    window.requestAnimationFrame(() => chip?.focus({ preventScroll: true }))
  }

  // --- What they see: Focus's thumbnail (its own switch picks the screen), its popover drawn into this view's root ---
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const told = plan.outcome.status === 'decided' || plan.outcome.status === 'depends'
  const see = landed && told && screens.length > 0 && !!form.appId
  /* The popover is the nearest thing: Escape shuts it first, and only it (Focus2See leaves the key to its view). */
  useEffect(() => {
    if (!seeOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      e.stopPropagation()
      setSeeOpen(false)
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [seeOpen])

  /* Another rule or policy that would answer this person otherwise: the first conflict, in its own words. */
  const finding = landed ? (plan.conflicts?.findings.find((f) => f.tone === 'conflict') ?? null) : null

  // --- How it was decided: the page's right-hand panel, as BriefLayout opens it ---
  const why = props.why ?? null
  const open = landed && !!why?.open
  const panelId = useId()
  const changeId = useId()
  const whyRef = useRef(why)
  useLayoutEffect(() => {
    whyRef.current = why
  })
  const setOpen = useCallback((o: boolean) => {
    whyRef.current?.onOpen(o)
    if (!o) setPinned(null)
  }, [])
  /* Shut from the panel (its X, Escape): the focus comes back to the button when it was left on nothing. */
  const howBtn = useRef<HTMLButtonElement | null>(null)
  const wasOpen = useRef(open)
  useEffect(() => {
    const was = wasOpen.current
    wasOpen.current = open
    if (!was || open) return
    setPinned(null)
    const id = window.requestAnimationFrame(() =>
      window.requestAnimationFrame(() => {
        const a = document.activeElement
        const lost = !a || a === document.body || !a.isConnected
        if (lost && !document.querySelector('.sit-panel:not(.sit-whypanel)')) howBtn.current?.focus({ preventScroll: true })
      }),
    )
    return () => window.cancelAnimationFrame(id)
  }, [open])

  /* The evidence and its steps, built as BriefLayout builds them. The panel takes no what-ifs: the canvas's rows are
     the view's one What would change it, so no change, and no number, is said twice. */
  const ev = useMemo(
    () => evidenceOf(plan, model, { first, asGroup: groupName, name: groupName ? '' : (person?.name ?? ''), groups: memberGroups, via, appName, screens }),
    [plan, model, first, groupName, person, memberGroups, via, appName, screens],
  )
  const steps = useMemo(() => howStepsOf(ev), [ev])
  const also = useMemo(() => alsoCoversOf(plan, ev), [plan, ev])
  const factWords = useMemo(() => facts.filter((f) => !f.unset).map((f) => f.text), [facts])
  const panel = open ? (
    <HowPanel
      ev={ev}
      steps={steps}
      first={first}
      appName={appName}
      appId={app?.id ?? null}
      who={groupName ? `Anyone in ${groupName}` : personName}
      asGroup={!!groupName}
      facts={factWords}
      tone={model.tone}
      lit={hot ?? pinned}
      pinned={pinned}
      onHot={setHot}
      onPin={(c) => setPinned((p) => (p === c ? null : c))}
      onClose={() => setOpen(false)}
      id={panelId}
      screens={told ? screens : []}
      reduced={reduced}
      also={also}
      whatIfs={[]}
      expected={props.expected}
      weaker={props.weaker}
      breakIn={breakIn && onReviewBreakIn ? { counts: breakIn.summary.counts, onReview: () => onReviewBreakIn(why ? 'why' : 'outcome') } : null}
      onOpenPolicy={onOpenPolicy}
      onOpenRule={onOpenRule}
      onAdd={onAdd}
      onAsGroup={props.onAsGroup}
      onRunWith={onRunWith}
    />
  ) : null

  // --- Motion: the reply's states, and the rows' rise ---
  const sharp = reduced ? { opacity: 1 } : { opacity: 1, filter: SHARP_BLUR }
  const waiting = reduced ? { opacity: WAIT_DIM } : { opacity: WAIT_DIM, filter: WAIT_BLUR }
  const gone = reduced ? { opacity: 0 } : { opacity: 0, filter: WAIT_BLUR }
  const inS = reduced ? 0 : previewed ? PREVIEW_IN_S : SHARPEN_S
  const rise = (i: number) =>
    reduced
      ? { initial: false, animate: { opacity: 1, y: 0 } }
      : { initial: { opacity: 0, y: ROW_RISE }, animate: { opacity: 1, y: 0 }, transition: { duration: ROW_S, delay: i * ROW_STAGGER_S, ease: EASE_OUT } }
  const rowCount = (add ? 1 : 0) + changes.length
  /* What decided it, under the answer: once landed, and not while a preview is up (that keeps its own why). */
  const shownReply = cantTell ? CANT_TELL : plainOf(runReply)
  const changeLabels = useMemo(() => changes.map((w) => w.label), [changes])
  const briefFacts = useMemo(
    () => (BRIEF_COMPLETE && landed && asked ? briefFactsOf(plan, text, ev, { shown: shownReply, avoid: changeLabels }) : []),
    [landed, asked, plan, text, ev, shownReply, changeLabels],
  )
  const showFacts = briefFacts.length > 0 && !previewing
  const lenses = props.lenses ?? null

  return (
    <div ref={setRoot} className="chk-brief">
      <div className="tj-scroll chk-brief__scroll">
        <div className={BRIEF_COMPLETE ? 'chk-brief__page is-complete' : 'chk-brief__page'}>
          <div className="chk-brief__top">
            <div className="rl-brief chk-brief__hero" data-stage="light">
              <h2 className="chk-brief__question">
                {heading.map((p) => (
                  <Fragment key={p.key}>
                    <PartWords part={p} size={BRIEF_COMPLETE ? QUESTION_MARK_COMPLETE : QUESTION_MARK} />
                  </Fragment>
                ))}
              </h2>
              {asked && (
                <div className="chk-brief__replies">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={previewing ? previewing.key : 'run'}
                      className={`chk-brief__reply${previewing ? ' is-preview' : ''}`}
                      initial={gone}
                      animate={previewing || landed ? sharp : waiting}
                      exit={{ ...gone, transition: { duration: reduced ? 0 : PREVIEW_OUT_S, ease: EASE_OUT } }}
                      /* Only the sharpening is seen; a new run blurs the reply at once, so its answer never shows early. */
                      transition={{ duration: previewing || landed ? inS : 0, ease: EASE_OUT }}
                    >
                      {shownCantTell ? (
                        <CantTell />
                      ) : previewing?.decision ? (
                        /* A preview says its decision as the change rows say it (spec 13): the kit's muted badge, its words
                           DECISION_WORDS, beside the Badge Preview — never the brief's own reply words. */
                        <DecisionBadge decision={previewing.decision} muted />
                      ) : (
                        <BriefText0
                          text={shownText}
                          brief={replyBrief}
                          s={s}
                          landed={landed}
                          animate={false}
                          reduced={reduced}
                          jumped={jumped}
                          runKey={runKey}
                          working={null}
                          lit={null}
                          pinned={null}
                          tone={previewing ? 'neutral' : model.tone}
                          durOf={NO_DUR}
                          onHot={NOOP}
                          onPin={NOOP}
                          onOpen={NOOP}
                          narrator={SILENT}
                          narrow={false}
                        />
                      )}
                      {previewing && <Badge tone="neutral">{PREVIEW_WORD}</Badge>}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}
              <TextAnnounce text={heard} landed={landed} />
            </div>
            {previewing && (
              <div className="chk-brief__preview">
                {reason && <p className="chk-brief__reason">{reason}</p>}
                <div className="chk-brief__acts">
                  {onRunWith && (
                    <Button variant="secondary" onClick={() => onRunWith(previewing.patch, previewing.field)}>
                      {runWordOf(previewing)}
                    </Button>
                  )}
                  <Button variant="ghost" onClick={back}>
                    Back
                  </Button>
                </div>
              </div>
            )}
          </div>

          {showFacts && <BriefFactsList facts={briefFacts} reduced={reduced} onOpenPolicy={onOpenPolicy} onOpenRule={onOpenRule} />}

          {/* Under the centred headline, one centred column (round 1 of 5 Dec): What would change it, the also-applies
              line and What they see share its width and its left edge. */}
          {(rowCount > 0 || finding || see) && (
            <div className="chk-brief__col">
              {rowCount > 0 && (
                <section className="chk-brief__block" aria-labelledby={changeId}>
                  <h3 id={changeId} className="chk-brief__label">
                    What would change it
                  </h3>
                  <ul ref={list} className="chk-brief__changes">
                    {add && (
                      <motion.li key="add" className="chk-brief__change" {...rise(0)}>
                        <Button variant="secondary" size="sm" icon={Plus} onClick={() => onAdd(add.field)}>
                          {add.word}
                        </Button>
                      </motion.li>
                    )}
                    {changes.map((w, i) => (
                      <motion.li key={w.key} className="chk-brief__change" {...rise(i + (add ? 1 : 0))}>
                        <Chip active={pv === w.key} pressed={pv === w.key} onClick={() => togglePreview(w)}>
                          {w.label}
                        </Chip>
                        {w.decision ? <DecisionBadge decision={w.decision} /> : <CantTell />}
                      </motion.li>
                    ))}
                  </ul>
                </section>
              )}

              {finding && (
                <motion.p
                  className="chk-brief__also"
                  initial={reduced ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={reduced ? { duration: 0 } : { duration: ALSO_S, delay: rowCount * ROW_STAGGER_S + ALSO_AFTER_S, ease: EASE_OUT }}
                >
                  <TriangleAlert size={14} strokeWidth={2.2} aria-hidden />
                  <span>{finding.title}</span>
                </motion.p>
              )}

              {see && (
                <motion.div className="chk-brief__see" {...rise(rowCount + 1)}>
                  <Focus2See screens={screens} appId={form.appId || null} open={seeOpen} reduced={reduced} portal={root} onOpen={() => setSeeOpen(true)} onClose={() => setSeeOpen(false)} />
                </motion.div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* The view's foot: the lenses, then How it was decided — the dock every canvas has, its presses `.bb__densitybtn`. */}
      {(lenses || why) && (
        <div className="bb__dock">
          <div className="bb__float bb__dockbar" role="toolbar" aria-label="View">
            {lenses}
            {lenses && why && <span className="bb__float__sep" aria-hidden />}
            {why && (
              <button
                ref={howBtn}
                type="button"
                className="bb__densitybtn"
                aria-expanded={open}
                aria-controls={open ? panelId : undefined}
                disabled={!landed}
                onClick={() => setOpen(!open)}
              >
                <PanelRight size={14} strokeWidth={2} aria-hidden />
                How it was decided
              </button>
            )}
          </div>
        </div>
      )}

      {why?.slot && panel && createPortal(panel, why.slot)}
    </div>
  )
}
