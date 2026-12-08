import { ArrowRight, Asterisk, Ban, Check, CircleHelp, Compass, KeyRound, Layers, Minus, PenLine, Plus, ShieldCheck, TriangleAlert, Users, X, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Fragment, useEffect, useId, useMemo, useState, type ReactNode } from 'react'

import { CHECK_TRUTH } from '../../../check-truth'
import { conditionType } from '../../../data'
import { CantTell } from '../../../decision-badge'
import { CANT_TELL, DECISION_WORDS } from '../../../decision-words'
import { Face } from '../../../faces'
import { AppLogo } from '../../../logos/AppLogo'
import { Button } from '../../../kit'
import { useBrand } from '../../../store'
import { conditionIcon } from '../../board/tones'
import type { FormField } from '../../testing/sign-in-form'
import type { EngineRun } from '../engine-run'
import type { Narrator } from '../layouts/assistant/voice'
import { useBriefRun } from '../layouts/brief-input'
import type { Part } from '../layouts/brief-model'
import { plainOf, textOf, type TextModel } from '../layouts/brief-text'
import { BriefText0 } from '../layouts/brief-text-0'
import { PartWords, TextAnnounce } from '../layouts/brief-text-parts'
import { Classic2Card } from '../layouts/classic2-chain'
import { factRows, ruleHead, signInHead, type CardHead, type CardKey, type HeadMeta, type MetaMark, type OutcomeTone, type OutcomeView } from '../layouts/classic2-model'
import { useChainRun } from '../layouts/classic2-run'
import { EASE_OUT } from '../layouts/focus-shared'
import { Focus2See } from '../layouts/focus2-see'
import { rowFacts } from '../layouts/shared/sign-in-row'
import type { PhaseViewProps } from './types'
import '../layouts/classic2.css'
import '../layouts/brief.css'
import '../layouts/brief-text.css'
import './basics.css'

/* -----------------------------------------------------------------------------
   BASICS (spec 5 Dec, 2.1; redrawn after the round 2 judge, 5 Dec): Phase 1's
   view after a run, the minimum. One sign-in, read left to right as a path:

          Can Kavya get into HRMS?                   the brief's question (textOf)
          Yes, with 2FA                              its reply, sharp once it lands

     ┌ Sign-in ──────┐   ┌ Policies ─────┐   ┌ Rule 1 of 1 ──┐   ┌ They sign in with ─┐
     │ Kavya → HRMS  │───│ HRMS access … │───│ In a corporat…│───│ Password → Google  │
     │ 1 condition   │   │ ✓ Policy 1 of…│   │ ✓ Matches     │   │ Authenticator      │
     └───────────────┘   └───────────────┘   └───────────────┘   │ ▢ What they see    │
     ┌ the open step's detail, one at a time (the rule's at landing) ┐   (one card, in the  │
     └───────────────────────────────────────────────────────────────┘    decision's tone)  ┘
                              [ ◎ Explore this sign-in ]

   Round 2 of 5 Dec: Basics drew the same white column of cards as Explore's
   Focus, so it read as a cut-down copy and "Explore this sign-in" seemed to do
   nothing. Now it is its own picture: four compact steps across the stage,
   joined by one line in the outcome's tone, the steps that passed with a green
   tile. Round 3 (the judge, 5 Dec: the decision said twice, a lot of empty stage,
   the way onward a small ghost in a corner): the outcome's column is one card in
   the decision's own tone (never orange) with What they see inside it, and its
   head says what happens to the person (the factors in order, "Stopped at
   sign-in", "Needs place"), never the decision the reply already said. It opens
   nothing; at landing the deciding rule's detail is open (else the policy's).
   Can't tell's Add place sits in that card. "Explore this sign-in" is a kit
   secondary press centred under the path. The root is aria-busy while it plays.

   Nothing is drawn anew: the heads are Classic v2's (classic2-model.ts
   `signInHead`, `policyHead`, `ruleHead`, read through `useChainRun`), the detail
   is Classic v2's own card body (Classic2Card, its head left to the step that
   opened it), the sentence is the brief's (textOf, PartWords, BriefText0), the
   picture is Focus's (Focus2See). No orange: the form's Run is the one.

   Motion: the steps deal in left to right as the engine reaches them (each with
   its piece of the line), the reply sharpens as the outcome lands, What they see
   swings in, and the panel crossfades between steps. Reduced motion, or a skip to
   the answer: each state at once, with no blur, swing or movement.
   -------------------------------------------------------------------------- */

/** The reply sharpening as the outcome lands ("the blur thing"), and how it waits before. */
const SHARPEN_S = 0.42
const WAIT_BLUR = 'blur(6px)'
const SHARP_BLUR = 'blur(0px)'
const WAIT_DIM = 0.5
/** A step dealt in from the left: how far it travels, how long, and the beat between two that arrive together. */
const DEAL_X = -14
const DEAL_S = 0.32
const DEAL_GAP_S = 0.11
/** What they see swings in after the landing: turned away and to the right, on a spring. */
const SEE_DELAY_S = 0.12
const SEE_SPRING = { type: 'spring', stiffness: 260, damping: 26 } as const
const SEE_FADE_S = 0.16
const SEE_TURN = -14
const SEE_SLIDE = 16
const SEE_PERSPECTIVE = 600
/** The detail panel between two steps: out, then in, a few pixels up. */
const PANEL_S = 0.18
const PANEL_Y = 6
/** The also-applies line, a beat after the thumbnail. */
const ALSO_DELAY_S = SEE_DELAY_S + 0.08
const ALSO_S = 0.16
/** The marks in the question (the application's logo), at the question's size. */
const QUESTION_MARK = 24
/** The marks in a step: its tile's glyph, the application's logo in the sign-in's head. */
const STEP_MARK = 14
const STEP_LOGO = 16

/** The four steps, left to right: Classic v2's four cards. */
const STEPS: readonly CardKey[] = ['sign-in', 'policy', 'rule', 'outcome']
/** The step whose detail is open at landing: the first of these that opens. */
const OPEN_FIRST: readonly CardKey[] = ['rule', 'policy', 'sign-in']

/* The outcome's head says what happens to the person, never the decision again (judge round 3, 5 Dec: "Yes, with 2FA"
   above and "Allow with 2FA" on the Outcome said it twice). The reply above is the decision; the payoff is what they go
   through: the factors asked for, in order; stopped at sign-in; or, when it can't tell, what it needs. The Deny's own
   message is What they see's, in the picture under it. */
function payoffHead(view: OutcomeView): CardHead {
  if ((view.tone === 'allow' || view.tone === 'mfa') && view.factors.length > 0) return { kicker: 'They sign in with', title: view.factors.join(', then '), meta: null }
  if (view.tone === 'deny') return { kicker: 'Outcome', title: 'Stopped at sign-in', meta: null }
  if (view.tone === 'depends' && view.needs.length > 0) return { kicker: 'Outcome', title: `Needs ${view.needs.map(lowerWord).join(', ')}`, meta: null }
  return { kicker: 'Outcome', title: view.title, meta: null }
}

/** "Password → Google Authenticator": the factors in order, the arrow between them read as "then". */
function FactorWords({ factors }: { factors: readonly string[] }) {
  return (
    <>
      {factors.map((f, i) => (
        <Fragment key={f}>
          {i > 0 && (
            <>
              <ArrowRight className="chk-basics__then-to" size={18} strokeWidth={2.2} aria-hidden />
              <span className="u-sr-only"> then </span>
            </>
          )}
          <span className="chk-basics__nm">{f}</span>
        </Fragment>
      ))}
    </>
  )
}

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
  const rest = reply.rest
    .filter((p) => p.text.trim() !== '')
    .map((p): Part => ({ ...p, at: 0, ...withoutMethod(p) }))
  if (rest.length === 0) return [word]
  const join: Part[] = /^[,;:.]/.test(rest[0].text) ? [] : [{ key: 'chk-join', text: ', ', at: 0 }]
  return [word, ...join, ...rest]
}

/* The method is said by the outcome's detail and What they see (round 2 of 5 Dec: the path was said four times), so the
   reply stops at "with 2FA": "with 2FA (Google Authenticator)" loses its brackets, and its marked words with it. */
const METHOD_TAIL = /^(with 2FA) \(.+\)$/
function withoutMethod(p: Part): Partial<Part> {
  const m = METHOD_TAIL.exec(p.text)
  if (!m) return {}
  return { text: m[1], ...(p.segs ? { segs: p.segs.map((g) => ({ ...g, text: g.text.replace(METHOD_TAIL, '$1') })) } : null) }
}

/* Can't tell: the fact to add first, as the form's field that states it (the engine's own `missing`) and the outcome's
   word for it ("Needs place", so "Add place"). */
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

/** "Place" → "place"; "IP address" stays as it is. */
const lowerWord = (w: string): string => (/^[A-Z][a-z]/.test(w) ? w.charAt(0).toLowerCase() + w.slice(1) : w)

/* A rule's line in its step stops before the decision ("✓ Matches", never "✓ Matches · Then Allow with 2FA"): the
   Outcome beside it says the decision, once. A step-up's score stays: it is the rule's own fact. */
function stepMeta(meta: HeadMeta | null): HeadMeta | null {
  if (!meta?.then || meta.tone !== 'decision') return meta
  return { ...meta, then: undefined, text: meta.text.replace(/ · Then $/, '') }
}

const META_ICON: Record<Exclude<MetaMark, 'spin' | null>, LucideIcon> = { check: Check, cross: X, help: CircleHelp, dash: Minus }
const OUT_ICON: Record<OutcomeTone, LucideIcon> = { allow: ShieldCheck, mfa: KeyRound, deny: Ban, depends: CircleHelp, none: Minus }

/** A step's one detail line: its mark (✓ ✕ ? –, or the builder's spinner while the engine is on it), then its words. */
function StepLine({ meta }: { meta: HeadMeta | null }) {
  if (!meta || !meta.text) return null
  const Icon = meta.mark && meta.mark !== 'spin' ? META_ICON[meta.mark] : null
  return (
    <span className={`chk-basics__line is-${meta.tone}`}>
      {meta.mark === 'spin' && (
        <span className="chk-basics__mk" aria-hidden>
          <span className="bb__tspin" />
        </span>
      )}
      {Icon && (
        <span className="chk-basics__mk" aria-hidden>
          <Icon size={12} strokeWidth={2.6} />
        </span>
      )}
      <span className="chk-basics__lt" title={meta.tip ?? `${meta.text}${meta.then ? DECISION_WORDS[meta.then] : ''}`}>
        {meta.text}
        {meta.then && <b className="chk-basics__then">{DECISION_WORDS[meta.then]}</b>}
      </span>
    </span>
  )
}

/** The zone's mark, as the builder's condition list draws it (Classic v2's refusal card has the same). */
function ZoneMark() {
  const t = conditionType('zone')
  const Icon = conditionIcon(t.id, t.group)
  return <Icon size={STEP_MARK} strokeWidth={2.2} aria-hidden />
}

interface StepView {
  key: CardKey
  head: CardHead
  /** The head as drawn, where it is more than its words (the sign-in's arrow and logo). */
  title?: ReactNode
  tile: ReactNode
  /** The step's own class: a refusal's deny tone, the outcome's decision. */
  tone: string
  /** It has a detail to open. */
  opens: boolean
}

export default function BasicsView(props: PhaseViewProps) {
  const { plan, s, animate, reduced, jumped, runKey, screens, form, rows, extras, onAdd } = props
  const { users, zones } = useBrand()

  // --- The four steps: Classic v2's heads, read through its chain's own reading of the run ---
  const data = useChainRun(props)
  const { shown, landed, outcome: view } = data
  /* Nothing moves when the admin asked for none, or skipped to the answer. */
  const still = reduced || jumped
  /* "Changed by …" is the Try page's tag (rowState): Basics says the run, not what changed it (round 2 of 5 Dec). */
  const run = useMemo(() => ({ ...props, changed: null }), [props])
  const facts = useMemo(() => factRows(rowFacts(form, rows, { zones })), [form, rows, zones])
  const person = users.find((u) => u.id === form.personId) ?? null
  /* A zone's deny list refused the sign-in before any rule (CHECK_TRUTH): the rule step is the zone, said once by its
     head, with no rule list to open (round 2 of 5 Dec). */
  const rule = ruleHead(plan, data.shownRule, s)
  const refused = CHECK_TRUTH && !!plan.blacklist && rule.terminal

  const steps: StepView[] = STEPS.filter((k) => shown.includes(k)).map((key): StepView => {
    if (key === 'sign-in') {
      const head = signInHead(data.who, data.appName, facts.length)
      return {
        key,
        head,
        tone: '',
        opens: true,
        tile: data.group ? <Face kind="group" name={data.group} decorative /> : person ? <Face kind="user" name={person.name} decorative /> : <Users size={STEP_MARK} strokeWidth={2.2} aria-hidden />,
        title: (
          <>
            <span className="chk-basics__nm">{head.title}</span>
            {head.to && (
              <>
                <ArrowRight className="chk-basics__to" size={14} strokeWidth={2} aria-hidden />
                <span className="u-sr-only"> to </span>
                <span className="chk-basics__app">
                  {data.appId && <AppLogo appId={data.appId} name={head.to} size={STEP_LOGO} />}
                  <span className="chk-basics__nm">{head.to}</span>
                </span>
              </>
            )}
          </>
        ),
      }
    }
    if (key === 'policy') return { key, head: data.policyHead, tone: data.policyHead.meta?.mark === 'check' ? 'is-matched' : '', opens: data.policyHead.kind === 'applies' || data.policyHead.kind === 'default', tile: <Layers size={STEP_MARK} strokeWidth={2.2} aria-hidden /> }
    if (key === 'rule')
      return {
        key,
        head: { ...rule, meta: stepMeta(rule.meta) },
        tone: refused ? 'is-refusal' : rule.state === 'unknown' ? 'is-unknown' : rule.meta?.mark === 'check' ? 'is-matched' : '',
        opens: !refused && data.shownRule !== null,
        tile: refused ? <ZoneMark /> : rule.terminal ? <Asterisk size={STEP_MARK - 1} strokeWidth={2} aria-hidden /> : <span className="chk-basics__n">{rule.n ?? '–'}</span>,
      }
    const Icon = OUT_ICON[view.tone]
    const head = payoffHead(view)
    return {
      key,
      head,
      tone: `is-out is-${view.tone}`,
      opens: false,
      tile: <Icon size={STEP_MARK + 4} strokeWidth={2.2} aria-hidden />,
      title: view.factors.length > 1 && (view.tone === 'allow' || view.tone === 'mfa') ? <FactorWords factors={view.factors} /> : undefined,
    }
  })

  // --- One step's detail open at a time: the outcome's at landing; what the admin pressed stands until the next run ---
  const runId = `${runKey}:${props.identities?.find((i) => i.active)?.key ?? ''}`
  const [pick, setPick] = useState<{ run: string; step: CardKey | null | 'first' }>({ run: runId, step: 'first' })
  const picked = pick.run === runId ? pick.step : 'first'
  /* At landing the step that decided is open (the rule, else the policy, else the sign-in): the outcome beside the
     panel says what happens, and the panel says why. */
  const firstOpen = OPEN_FIRST.find((k) => steps.some((x) => x.key === k && x.opens)) ?? null
  const openStep = landed ? (picked === 'first' ? firstOpen : (steps.find((x) => x.key === picked && x.opens)?.key ?? null)) : null
  const press = (k: CardKey) => setPick({ run: runId, step: openStep === k ? null : k })
  const panelId = useId()

  /* Two steps that arrive at the same step of the run come in a beat apart, left to right; a run drawn settled (a view
     switched after it, Phase 1 picked) deals all four. While it plays, each arrives as the engine reaches it. */
  const delayOf = (k: CardKey, i: number): number =>
    animate ? shown.filter((j) => j !== k && data.at[j] === data.at[k] && shown.indexOf(j) < shown.indexOf(k)).length * DEAL_GAP_S : i * DEAL_GAP_S

  // --- The sentence: the brief's question and reply, fed as BriefLayout feeds it ---
  const { briefIn, model } = useBriefRun(props)
  const text = useMemo(() => textOf(plan, briefIn, model), [plan, briefIn, model])
  const cantTell = plan.outcome.status === 'depends'
  /* No question to ask (nothing decided, nothing to wait on): the answer itself is the heading. */
  const asked = text.question.length > 0
  const heading = asked ? text.question : text.answer
  const reply = useMemo(() => replyParts(text.reply), [text])
  const replyBrief = useMemo(() => ({ ...model, parts: reply, num: {} }), [model, reply])
  const said = asked ? `${plainOf(heading)} ${cantTell ? CANT_TELL : plainOf(reply)}` : plainOf(heading)

  // --- What they see, under the outcome: Focus's thumbnail, its popover drawn into this view's root ---
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const [seeOpen, setSeeOpen] = useState(false)
  const [seenRun, setSeenRun] = useState(runKey)
  if (seenRun !== runKey) {
    setSeenRun(runKey)
    setSeeOpen(false)
  }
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
  /* Can't tell: the dock adds the fact it needs. It opens the form there and runs nothing. */
  const add = landed && cantTell ? addOf(plan) : null

  /* Only the sharpening is seen: a new run blurs the reply at once, so its answer never shows before it lands. */
  const replyMotion = reduced
    ? { animate: { opacity: landed ? 1 : WAIT_DIM }, transition: { duration: 0 } }
    : {
        animate: landed ? { filter: SHARP_BLUR, opacity: 1 } : { filter: WAIT_BLUR, opacity: WAIT_DIM },
        transition: landed ? { duration: SHARPEN_S, ease: EASE_OUT } : { duration: 0 },
      }

  const stepBody = (x: StepView) => (
    <>
      <span className="chk-basics__tile" aria-hidden>
        {x.tile}
      </span>
      <span className="chk-basics__words">
        <span className="chk-basics__kicker">{x.head.kicker}</span>
        <strong className="chk-basics__head" title={x.head.title}>
          {x.title ?? <span className="chk-basics__nm">{x.head.title}</span>}
        </strong>
        <StepLine meta={x.head.meta} />
      </span>
    </>
  )

  const stepTile = (x: StepView) => {
    const cls = `chk-basics__step${x.tone ? ` ${x.tone}` : ''}${openStep === x.key ? ' is-open' : ''}`
    return x.opens ? (
      <button type="button" className={cls} data-step={x.key} aria-expanded={openStep === x.key} aria-controls={openStep === x.key ? panelId : undefined} onClick={() => press(x.key)}>
        {stepBody(x)}
      </button>
    ) : (
      <div className={`${cls} is-still`} data-step={x.key}>
        {stepBody(x)}
      </div>
    )
  }

  return (
    <div ref={setRoot} className="chk-basics" aria-busy={landed ? undefined : true}>
      <div className="rl-brief chk-basics__hero" data-stage="light">
        <h2 className="chk-basics__question">
          {heading.map((p) => (
            <Fragment key={p.key}>
              <PartWords part={p} size={QUESTION_MARK} />
            </Fragment>
          ))}
        </h2>
        {asked && (
          <motion.div className="chk-basics__reply" initial={false} {...replyMotion}>
            {cantTell ? (
              <CantTell />
            ) : (
              <BriefText0
                text={text}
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
                tone={model.tone}
                durOf={NO_DUR}
                onHot={NOOP}
                onPin={NOOP}
                onOpen={NOOP}
                narrator={SILENT}
                narrow={false}
              />
            )}
          </motion.div>
        )}
        <TextAnnounce text={said} landed={landed} />
      </div>

      <div className="chk-basics__stage">
        <div key={runKey} className="chk-basics__path">
          <ol className="chk-basics__steps" aria-label="How this sign-in was decided">
            {steps.map((x, i) => (
              <motion.li
                key={x.key}
                className={`chk-basics__at is-${x.key}${x.key === 'outcome' ? ` ${x.tone}` : ''}`}
                data-working={data.working === x.key ? '' : undefined}
                initial={still ? false : { opacity: 0, x: DEAL_X }}
                animate={{ opacity: 1, x: 0 }}
                transition={still ? { duration: 0 } : { duration: DEAL_S, delay: delayOf(x.key, i), ease: EASE_OUT }}
              >
                {/* The one line, its piece in the gap before this step: it draws in from the left with the step. */}
                {i > 0 && (
                  <motion.span
                    className="chk-basics__join"
                    aria-hidden
                    style={{ originX: 0 }}
                    initial={still ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={still ? { duration: 0 } : { duration: DEAL_S, delay: delayOf(x.key, i), ease: EASE_OUT }}
                  />
                )}
                {stepTile(x)}
                {/* The way back to the form, where Classic v2's sign-in card keeps it: its pencil, beside the step. */}
                {x.key === 'sign-in' && (
                  <button type="button" className="bb__act chk-basics__edit" aria-label="Edit sign-in" aria-pressed={props.editing === true} title="Edit sign-in" onClick={props.onPressPerson}>
                    <PenLine size={13} strokeWidth={2} />
                  </button>
                )}
                {/* Can't tell: the fact it needs, added where it is missing. It opens the form there and runs nothing. */}
                {x.key === 'outcome' && add && (
                  <span className="chk-basics__need">
                    <Button variant="secondary" size="sm" icon={Plus} onClick={() => onAdd(add.field)}>
                      {add.word}
                    </Button>
                  </span>
                )}
                {x.key === 'outcome' && see && (
                  <motion.div
                    className="chk-basics__see"
                    style={reduced ? undefined : { transformPerspective: SEE_PERSPECTIVE }}
                    initial={still ? false : { opacity: 0, rotateY: SEE_TURN, x: SEE_SLIDE }}
                    animate={still ? { opacity: 1 } : { opacity: 1, rotateY: 0, x: 0 }}
                    transition={still ? { duration: 0 } : { default: { ...SEE_SPRING, delay: SEE_DELAY_S }, opacity: { duration: SEE_FADE_S, delay: SEE_DELAY_S, ease: EASE_OUT } }}
                  >
                    <Focus2See screens={screens} appId={form.appId || null} open={seeOpen} reduced={reduced} portal={root} onOpen={() => setSeeOpen(true)} onClose={() => setSeeOpen(false)} />
                  </motion.div>
                )}
              </motion.li>
            ))}
          </ol>

          {/* The open step's detail: Classic v2's own card body, its head left to the step that opened it. */}
          <AnimatePresence mode="wait" initial={false}>
            {openStep && (
              <motion.section
                key={openStep}
                id={panelId}
                className={`rl-c2 chk-basics__detail is-${openStep}`}
                aria-label={steps.find((x) => x.key === openStep)?.head.kicker}
                initial={still ? false : { opacity: 0, y: PANEL_Y }}
                animate={{ opacity: 1, y: 0 }}
                exit={still ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -PANEL_Y / 2, transition: { duration: PANEL_S * 0.7 } }}
                transition={still ? { duration: 0 } : { duration: PANEL_S, ease: EASE_OUT }}
              >
                <Classic2Card card={openStep} run={run} data={data} open onFold={() => press(openStep)} snap animate={false} ruleOnce />
              </motion.section>
            )}
          </AnimatePresence>
        </div>

        {finding && (
          <motion.p
            className="chk-basics__also"
            initial={still ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={still ? { duration: 0 } : { duration: ALSO_S, delay: ALSO_DELAY_S, ease: EASE_OUT }}
          >
            <TriangleAlert size={14} strokeWidth={2.2} aria-hidden />
            <span>{finding.title}</span>
          </motion.p>
        )}
        {/* The one way onward (spec D2), centred under the path where the eye ends: a secondary press, never orange (the
            form's Run is the one). */}
        {landed && (
          <div className="chk-basics__onward">
            <Button variant="secondary" icon={Compass} onClick={extras.onExplore}>
              Explore this sign-in
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
