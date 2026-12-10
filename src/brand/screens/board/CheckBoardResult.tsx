import { ArrowRight, Ban, Check, Clock, Globe, Layers, ListChecks, ShieldCheck, Users, ChevronDown, ChevronRight, CircleCheck, CircleDot, CircleHelp, CircleMinus, CircleX, Gauge, KeyRound, Lock, Minus, MonitorSmartphone, Pencil, RotateCcw, SkipForward, UserRound, X, Info, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Face } from '../../faces'
import { Button } from '../../kit'
import { AppLogo } from '../../logos/AppLogo'
import { METHOD_ICON } from '../../method-icons'
import { conditionIcon } from './tones'
import type { EngineRun } from '../sign-in-tests/engine-run'
import { WhatTheySee } from '../testing/WhatTheySee'
import { needsWords } from './board-check-run'
import type { PanelLook } from './test-panel-look'
import { resultModel, ruleReadOf, storyCardOf, storyLines, thenOfScreens, type ReasonLine, type ResultModel, type RuleRead, type StoryKind, type StorySeg } from './check-board-result-model'
import type { BasicResult } from './check-basic'
import { LookSec, PreviewBanner } from './CheckBasicResult'
import { rememberSeeOpen, seeOpen as seeOpenNow } from './see-open'
import '../sign-in-tests/inspect.css'
import './check-basic.css'
import './check-on-board.css'
import { shows } from '../../rollout'
import { useTestPhase } from './test-phase'
import { MISSING_NOTE } from './answer-note'

/** Design only (testPanelLooks): Change sign-in comes after Run again, both secondary. */
const CHANGE_FIRST = shows('testPanelLooks')

/* -----------------------------------------------------------------------------
   THE RESULT, IN THE TEST SLIDER (rollout.ts `checkOnBoard`; owner, 7 Dec
   2026: "the result part can be highlighted the most. Then the reason part can
   be collapsible: only if the user wants does he read it"). The slider is the
   form's own (TryPanel), so these are its body and foot (`result`), swapped in
   as the run lands:

     ┌ Test sign-in ──────────────────────────── × ┐
     │ ┃ ✓ Allow with 2FA                            │  the hero: the decision large, in its tone;
     │ ┃ (AD) Anita Desai → [gh] GitHub              │  person → app; the deciding rule, one line
     │ ┃ Rule 3 · Finance, on a compliant device  ›  │  (a press rings its card)
     │ [Why this result ⌄]                           │  folded; opened, the reason builds line by
     │   2 rules above did not match                 │  line from the run's facts: the count, each
     │   ✓ Who      Finance        needs Finance     │  condition (the sign-in's value, the rule's,
     │   ✓ Device   Windows 11…    needs Compliant…  │  its mark), then the Then
     │   → Then     Password, then Authenticator     │
     │ [▭] Sign-in preview ›                         │  folded, last
     ├───────────────────────────────────────────────┤
     │ [↻ Run again]                                 │  secondary: no orange in the slider
     └───────────────────────────────────────────────┘

   Each fact once: the person, the app and the rule are the hero's; the rules
   the walk passed are the board's (one count line here). Change sign-in is the
   start pill's pencil on the board (BoardCheckRun.tsx); the foot keeps it only
   when nothing was played on the board, so there is no pill.
   -------------------------------------------------------------------------- */

const EASE: [number, number, number, number] = [0.2, 0, 0, 1]

/* The sign-in preview is not wanted for now (owner, 7 Dec 2026: "as of now no need sign-in preview, hide that"). Kept
   behind this one value, not deleted. */
/* Back in the result, open, on Design (owner, 9 Dec 2026: "add the preview part in the right panel for quick preview"). */
const SEE_PREVIEW: boolean = shows('resultSeePreview')
/* Design only (rollout `previewBanner`): Sign-in preview as a banner that opens a dialog. Read once. */
const PREVIEW_BANNER: boolean = shows('previewBanner')

type Tone = ResultModel['tone']
const TONE_ICON: Record<Tone, LucideIcon> = { positive: CircleCheck, negative: CircleX, notice: CircleHelp, neutral: CircleDot }

/** The reason's lines, built one after another as the fold opens. */
/* The result landing as a little walk (owner, 7 Dec 2026: "make it more playful"): each step rises in turn down the
   guide line, and the decision's mark springs in last. Off under reduced motion. */
const stepsV: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.16, delayChildren: 0.08 } } }
const stepV: Variants = { hidden: { opacity: 0, y: 8 }, shown: { opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.2, 0, 0, 1] } } }
const markV: Variants = { hidden: { scale: 0.3, opacity: 0 }, shown: { scale: 1, opacity: 1, transition: { type: 'spring', stiffness: 520, damping: 15, delay: 0.06 } } }
const listV: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.11, delayChildren: 0.04 } } }
const lineV: Variants = {
  hidden: { opacity: 0, y: 4 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE } },
}

export interface CheckBoardResultProps {
  result: BasicResult
  plan: EngineRun
  /** The run was played on this draft's cards: its rules can be pointed at. */
  walked: boolean
  reduced: boolean
  /** The card the rule line points at (Board's id). */
  pinned: string | null
  onPin: (id: string) => void
  /** Test sign-in's look (test-panel-look.ts): the swap keeps the hero as it was; the stacked looks drop the person and
      the application (the folded sign-in above says them) and change the hero's head. */
  look?: PanelLook
  /** A rule opened by hand on the canvas (Board's id): its own read shows under the result, until closed. */
  openRule?: string | null
  onCloseRule?: () => void
}

/** Phase 1 (answer-note.ts): details the test left out could change the answer. Generic, with the fix in the words: which
    detail is missing can't be told reliably, so nothing is named (owner, 8 Dec 2026). */
function MissingNote() {
  return (
    <div className="bcrp__note" role="note">
      <Info className="bcrp__noteicon" size={14} strokeWidth={2} aria-hidden />
      <p>{MISSING_NOTE}</p>
    </div>
  )
}

/** The slider's body once the run has landed: the hero, the reason folded, the preview folded. */
export function CheckBoardResultBody({ result, plan, walked, reduced, pinned, onPin, look = 'swap', openRule = null, onCloseRule }: CheckBoardResultProps) {
  const m = resultModel(result, plan, walked)
  /* Phase 1 (test-phase.tsx, Design only): the result alone, no How it was decided and no Why this result under it. */
  const [testPhase] = useTestPhase()
  const explain = testPhase === 2
  const missing = testPhase === 1 ? result.missing : undefined
  /* The rule opened on the canvas, said on its own (owner, 8 Dec 2026: "when I open any other rule I should see this
     particular rule's result as well… why this rule did not match"). Not for the rule that decided: the result is it. */
  const ruleRead = look === 'list' && walked && openRule && openRule !== m.rule.id ? ruleReadOf(plan, openRule, m.first, result.decision, m.thenWords, { thenOf: thenOfScreens(m.screens) }) : null
  const see = result.see
  const VerdictIcon = TONE_ICON[m.tone]
  const hero = useRef<HTMLElement | null>(null)
  /* The hero takes focus as it arrives: the verdict is what a screen reader hears first. */
  useEffect(() => {
    const id = window.setTimeout(() => hero.current?.focus({ preventScroll: true }), reduced ? 0 : 60)
    return () => window.clearTimeout(id)
  }, [result, reduced])

  /* Open on arrival, building line by line: the reason is why the panel is there (owner, 7 Dec 2026: "feels useless"). Folds on a press. */
  /* Folded by default on the list look (owner, 7 Dec 2026: "this is the default view for the result slider"). */
  const [whyOpen, setWhyOpen] = useState(look !== 'list')
  /* The hero says the rule as its number and name, and what the person was asked for; so the reason does not repeat it. */
  const cite = /^Rule (\d+) · (.*)$/.exec(m.rule.text)
  const ruleNo = cite ? cite[1] : m.rule.id === 'fallback' ? '*' : ''
  const ruleName = cite ? cite[2] : m.rule.text
  const thenLine = m.lines.find((l) => l.kind === 'then')
  const then = thenLine && thenLine.kind === 'then' ? thenLine : null
  const ThenIcon = iconOfMethod(then?.methods[0] ?? '')
  const reasons = m.lines.filter((l) => l.kind !== 'then')
  /* Folded, the Why card says its gist on one line, like the Sign-in card above it (owner, 7 Dec 2026: "a one-liner
     card like we have in sign-in… those cards can expand to explain the whole part"). */
  const whyPeek = m.gist
  /* Decided by: the rule's number and name; pressed, the board opens that rule and brings it into view. */
  const citeEl = m.rule.id ? (
    <button
      type="button"
      className={`bcrp__cite${look === 'list' ? ' is-card' : ''}${pinned === m.rule.id ? ' is-on' : ''}`}
      aria-label={ruleNo === '*' ? `Default rule, ${ruleName}` : ruleNo ? `Rule ${ruleNo}, ${ruleName}` : ruleName}
      title="Show on canvas"
      onClick={() => onPin(m.rule.id as string)}
    >
      {ruleNo && <span className="bcrp__no">{ruleNo}</span>}
      <span>{ruleName}</span>
      <ChevronRight size={14} strokeWidth={2} aria-hidden />
    </button>
  ) : (
    <span className="bcrp__rule">{m.rule.text}</span>
  )
  /* A rule or an outcome named in the story goes to its card (owner, 8 Dec 2026: "make the rules or the results clickable… highlight on card"). */
  const cardOf = walked ? storyCardOf(plan) : undefined
  const decider = walked ? m.rule.id : null
  const [seeOpen, setSeeOpen] = useState(() => SEE_PREVIEW || seeOpenNow())
  const [storyOpen, setStoryOpen] = useState(false)
  const toggleSee = () => setSeeOpen((o) => rememberSeeOpen(!o))

  return (
    <motion.div
      key={plan.steps.length + result.draftMark + result.ask}
      className={`bb__inspbody bcrp__body is-${m.tone}`}
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: EASE }}
    >
      <section
        ref={hero}
        className={`bcrp__hero is-look-${look}`}
        tabIndex={-1}
        aria-label={[m.verdict, `${m.who} to ${see.appName}`, m.rule.text].filter(Boolean).join(', ')}
      >
        {look === 'list' ? (
          <motion.ol className={`bcrp__steps${reduced ? '' : ' is-live'}`} variants={reduced ? undefined : stepsV} initial={reduced ? false : 'hidden'} animate="shown">
            {/* The result first, then what decided it and what was asked (owner, 8 Dec 2026: "first the result… based on hierarchy"). */}
            {m.verdict && (
              <motion.li className="bcrp__step is-verdict" variants={reduced ? undefined : stepV}>
                <motion.span className="bcrp__stepmk is-tone" aria-hidden variants={reduced ? undefined : markV}>
                  <VerdictIcon size={16} strokeWidth={2.2} />
                </motion.span>
                <p className="bcrp__verdict">{m.verdict}</p>
              </motion.li>
            )}
            {m.verdict && missing && (
              <motion.li className="bcrp__step is-note" variants={reduced ? undefined : stepV}>
                <MissingNote />
              </motion.li>
            )}
            {m.rule.text && (
              <motion.li className="bcrp__step" variants={reduced ? undefined : stepV}>
                {/* The rule reads as the canvas card it is (owner, 7 Dec 2026: "not evident that this is the rule name"):
                    its number tile and name in a card, under "Decided by rule"; the step's mark is a rule mark. */}
                <span className="bcrp__stepmk" aria-hidden>
                  <ListChecks size={14} strokeWidth={1.9} />
                </span>
                <span className="bcrp__steplabel">{ruleNo === '*' ? 'Decided by the default rule' : 'Decided by rule'}</span>
                <span className="bcrp__stepval">{citeEl}</span>
              </motion.li>
            )}
            {then && (
              <motion.li className="bcrp__step" variants={reduced ? undefined : stepV}>
                <span className="bcrp__stepmk" aria-hidden>
                  {then.methods.length > 0 ? <KeyRound size={14} strokeWidth={1.9} /> : <ThenIcon size={14} strokeWidth={1.9} />}
                </span>
                <span className="bcrp__steplabel">Asked for</span>
                {/* Each factor with its own mark, in the order asked (owner, 7 Dec 2026: "can add icons here"). */}
                <span className="bcrp__stepval bcrp__name bcrp__meths">
                  {then.methods.length > 0
                    ? then.methods.map((name, i) => {
                        const Icon = iconOfMethod(name)
                        return (
                          <span key={`${name}-${i}`} className="bcrp__meth">
                            {i > 0 && <ArrowRight className="bcrp__methsep" size={12} strokeWidth={2} aria-hidden />}
                            <Icon size={13} strokeWidth={2} aria-hidden />
                            {name}
                          </span>
                        )
                      })
                    : then.text}
                </span>
              </motion.li>
            )}
          </motion.ol>

        ) : (
          <>
            {m.verdict && (
              <div className="bcrp__top">
                <span className="bcrp__vtile" aria-hidden>
                  <VerdictIcon size={22} strokeWidth={2.2} />
                </span>
                <p className="bcrp__verdict">{m.verdict}</p>
              </div>
            )}
            {m.verdict && missing && <MissingNote />}
            <dl className="bcrp__facts">
              {look === 'swap' && (
                <>
                  <div className="bcrp__fact">
                    <dt>Person</dt>
                    <dd>
                      {see.who && <Face kind="user" name={see.who} size="sm" decorative />}
                      <span className="bcrp__name">{m.who}</span>
                    </dd>
                  </div>
                  <div className="bcrp__fact">
                    <dt>Application</dt>
                    <dd>
                      {see.appId && <AppLogo appId={see.appId} name={see.appName} size={18} />}
                      <span className="bcrp__name">{see.appName}</span>
                    </dd>
                  </div>
                </>
              )}
              {m.rule.text && (
                <div className="bcrp__fact is-wide">
                  <dt>Decided by</dt>
                  <dd>{citeEl}</dd>
                </div>
              )}
              {then && (
                <div className="bcrp__fact is-wide">
                  <dt>Asked for</dt>
                  <dd>
                    <ThenIcon size={16} strokeWidth={1.9} aria-hidden className="bcrp__theni" />
                    <span className="bcrp__name">{then.text}</span>
                  </dd>
                </div>
              )}
            </dl>
          </>
        )}
        {/* The run said as a short story under the verdict (owner, 8 Dec 2026: "the result should be smarter… why this
            decision was taken"): what the rules above did, which decided and what it means, or what would settle it. */}
        {/* Folded by default, behind one quiet button in the brief's own words (owner, 8 Dec 2026: "by default don't show
            this, hide it with a button… only on click"). Opened, the chunks write in. */}
        {explain && look === 'list' && m.story.length > 0 && (
          <div className={`bcrp__storyfold${storyOpen ? ' is-open' : ''}`}>
            <button type="button" className="bcrp__storybtn" aria-expanded={storyOpen} onClick={() => setStoryOpen((o) => !o)}>
              How it was decided
              <ChevronDown size={14} strokeWidth={2} aria-hidden />
            </button>
            <AnimatePresence initial={false}>
              {storyOpen && (
                <motion.div
                  key="story"
                  className="bcrp__storybody"
                  initial={reduced ? false : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { height: 0, opacity: 0, transition: { duration: 0.18, ease: EASE } }}
                  transition={{ duration: 0.24, ease: EASE }}
                >
                  <StoryChunks chunks={m.chunks} reduced={reduced} delay={0.08} className="bcrp__story" cardOf={cardOf} decider={decider} onCard={onPin} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
        {m.denyRef && <p className="bcrp__ref">{m.denyRef}</p>}
      </section>

      <AnimatePresence initial={false}>
        {explain && ruleRead && <RuleReadCard key={ruleRead.id} read={ruleRead} reduced={reduced} onClose={onCloseRule} />}
      </AnimatePresence>

      {explain && reasons.length > 0 && (
        <section className={`bcrp__why${look === 'list' ? ' is-foldcard' : ''}${whyOpen ? ' is-open' : ''}`} aria-labelledby="bcrp-why-head">
          <h3 id="bcrp-why-head" className="bcrp__whyhead">
            <button type="button" className="bcrp__fold" aria-expanded={whyOpen} aria-controls="bcrp-why-list" onClick={() => setWhyOpen((o) => !o)}>
              <span>Why this result</span>
              {look === 'list' && !whyOpen && whyPeek && (
                <span className="sit-part__peek bcrp__whypeek">
                  <span className="sit-part__peektext">{whyPeek}</span>
                </span>
              )}
              <motion.span className="bcrp__chev" aria-hidden animate={{ rotate: whyOpen ? 180 : 0 }} transition={reduced ? { duration: 0 } : { duration: 0.18, ease: EASE }}>
                <ChevronRight size={14} strokeWidth={2} className="bcrp__chevin" />
              </motion.span>
            </button>
          </h3>
          <div id="bcrp-why-list" className="bcrp__whybody" hidden={!whyOpen}>
            <AnimatePresence initial={false}>
              {whyOpen && look === 'list' && (
                <motion.dl key="whycard" className="sit-sum__rows bcrp__whyrows" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, ease: EASE }}>
                  {reasons.map((l) => (
                    <WhyRow key={l.key} line={l} />
                  ))}
                </motion.dl>
              )}
              {whyOpen && look !== 'list' && (
                <motion.ol key="why" className="bcrp__lines" variants={reduced ? undefined : listV} initial={reduced ? false : 'hidden'} animate="shown">
                  {reasons.map((l) => (
                    <ReasonItem key={l.key} line={l} reduced={reduced} appId={see.appId} appName={see.appName} />
                  ))}
                </motion.ol>
              )}
            </AnimatePresence>
          </div>
        </section>
      )}

      {SEE_PREVIEW && m.hasSee && PREVIEW_BANNER && see.appId && <PreviewBanner screens={m.screens} appId={see.appId} reduced={reduced} />}
      {SEE_PREVIEW && m.hasSee && !PREVIEW_BANNER && (
        <LookSec
          id="bcr-see"
          icon={MonitorSmartphone}
          title="Sign-in preview"
          tip="Approximation of the sign-in page"
          className={`bbchk-look__seesec bcrp__seesec${seeOpen ? '' : ' is-folded'}`}
          reduced={reduced}
          fold={{ open: seeOpen, onToggle: toggleSee }}
        >
          <div className="insp__see bbchk-look__see">
            <WhatTheySee screens={m.screens} appId={see.appId} collapsible={false} compact />
          </div>
        </LookSec>
      )}
    </motion.div>
  )
}

/* Each reason line's mark, from the builder's own set (tones.ts `conditionIcon`; method-icons.ts): the row it speaks for. */
const WORD_ICON: Record<string, LucideIcon> = {
  Who: conditionIcon('group', ''),
  Network: conditionIcon('zone', ''),
  Device: conditionIcon('fingerprint', ''),
  Time: conditionIcon('schedule', ''),
  Risk: Gauge,
}
const iconOfWord = (word: string): LucideIcon => WORD_ICON[word] ?? conditionIcon(word.toLowerCase(), 'attributes')
/* Password is not in the shared method marks (they are read on other lines); here it is a lock, as WhatEditor.tsx draws it. */
const iconOfMethod = (m: string): LucideIcon => METHOD_ICON[m] ?? (/password/i.test(m) ? Lock : KeyRound)

function LineTile({ icon: Icon, app }: { icon?: LucideIcon; app?: { id: string; name: string } }) {
  return (
    <span className={`bcrp__tile${app ? ' is-app' : ''}`} aria-hidden>
      {app ? <AppLogo appId={app.id} name={app.name} size={16} /> : Icon ? <Icon size={15} strokeWidth={1.9} /> : null}
    </span>
  )
}

/** One line of the reason: its mark (the builder's icon or the app's logo), the row, the sign-in's value with what the
    rule asks for under it, and a pass / fail tick at the end. */
function ReasonItem({ line, reduced, appId, appName }: { line: ReasonLine; reduced: boolean; appId: string; appName: string }) {
  const v = reduced ? undefined : lineV
  if (line.kind === 'above') {
    return (
      <motion.li className="bcrp__line is-above" variants={v}>
        {line.text}
      </motion.li>
    )
  }
  if (line.kind === 'then') {
    return (
      <motion.li className="bcrp__line is-then" variants={v}>
        <LineTile icon={iconOfMethod(line.methods[0] ?? '')} />
        <span className="bcrp__word">Then</span>
        <span className="bcrp__said">{line.text}</span>
        <span className="bcrp__mk is-then" aria-hidden>
          <ArrowRight size={12} strokeWidth={2.4} />
        </span>
      </motion.li>
    )
  }
  if (line.kind === 'fact') {
    return (
      <motion.li className="bcrp__line is-fact" variants={v}>
        <LineTile icon={line.key.startsWith('group-') ? conditionIcon('group', '') : CircleDot} />
        <span className="bcrp__word">{line.label}</span>
        <span className="bcrp__said">{line.text}</span>
      </motion.li>
    )
  }
  const row = line.row
  const Glyph = row.status === 'pass' ? Check : row.status === 'fail' ? X : Minus
  const isApp = row.word === 'Application' && !!appId
  return (
    <motion.li className={`bcrp__line is-cond is-${row.status}`} variants={v}>
      {isApp ? <LineTile app={{ id: appId, name: appName }} /> : <LineTile icon={iconOfWord(row.word)} />}
      <span className="bcrp__word">{row.word}</span>
      <span className="bcrp__said">
        {row.value}
        {row.requirement && <span className="bcrp__needs">needs {needsWords(row.requirement)}</span>}
      </span>
      <span className={`bcrp__mk is-${row.status}`} aria-hidden>
        <Glyph size={12} strokeWidth={2.6} />
      </span>
      <span className="u-sr-only">{row.status === 'pass' ? 'Held' : row.status === 'fail' ? 'Did not hold' : 'Can’t tell'}</span>
    </motion.li>
  )
}

/** A rule opened on the canvas, said in the Why card's grammar: its number and name, how it went, why, then each check
    (what the sign-in had, what the rule needs; a check after the first miss is not read). */
function RuleReadCard({ read, reduced, onClose }: { read: RuleRead; reduced: boolean; onClose?: () => void }) {
  /* Opened from the canvas, it may land below the panel's fold: bring it into view once, as it arrives. */
  const self = useRef<HTMLElement | null>(null)
  useEffect(() => {
    self.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }, [reduced])
  return (
    <motion.section
      ref={self}
      className={`bcrp__why is-foldcard is-open bcrp__ruleread is-${read.state}`}
      aria-label={`${read.n === '*' ? read.name : `Rule ${read.n}, ${read.name}`}: ${read.label}`}
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 6, transition: { duration: 0.14 } }}
      transition={{ duration: 0.22, ease: EASE }}
    >
      <div className="bcrp__rrhead">
        {read.n !== '*' && <span className="bcrp__no">{read.n}</span>}
        <span className="bcrp__rrname">{read.name}</span>
        <span className={`bcrp__rrstate is-${read.state}`}>{read.label}</span>
        {onClose && (
          <button type="button" className="bcrp__rrclose" aria-label="Close this rule" onClick={onClose}>
            <X size={14} strokeWidth={2} aria-hidden />
          </button>
        )}
      </div>
      <StoryChunks chunks={[read.segs]} reduced={reduced} delay={0.1} className="bcrp__whybrief" />
      {read.rows.length > 0 && (
        <dl className="sit-sum__rows bcrp__whyrows">
          {read.rows.map((row) => {
            const Icon = iconOfWord(row.word)
            const Glyph = row.status === 'pass' ? Check : row.status === 'fail' ? X : Minus
            return (
              <div key={row.key} className={`sit-sum__row bcrp__whyrow is-${row.status}`}>
                <dt>
                  <Icon size={14} strokeWidth={2} aria-hidden />
                  {row.word}
                </dt>
                <dd>
                  <span className="bcrp__whyval">
                    <span className="bcrp__whyhas">{row.status === 'skip' ? 'Not read' : row.has}</span>
                    {row.needs && <span className="bcrp__whyneeds">{`Rule needs ${row.needs}`}</span>}
                  </span>
                  {row.status !== 'skip' && (
                    <span className={`bcrp__mk is-${row.status}`} aria-hidden>
                      <Glyph size={12} strokeWidth={2.6} />
                    </span>
                  )}
                </dd>
              </div>
            )
          })}
        </dl>
      )}
    </motion.section>
  )
}

/** One row of the Why card, in the Sign-in card's grammar: what was checked on the left; on the right, what the
    sign-in had, what the rule needs under it, and whether it was met. */
function WhyRow({ line }: { line: ReasonLine }) {
  if (line.kind === 'then') return null
  if (line.kind === 'above')
    return (
      <div className="sit-sum__row bcrp__whyrow is-above">
        <dt>
          <ListChecks size={14} strokeWidth={2} aria-hidden />
          Earlier rules
        </dt>
        <dd>{line.text.replace(/could not be told/g, 'can’t tell')}</dd>
      </div>
    )
  if (line.kind === 'fact')
    return (
      <div className="sit-sum__row bcrp__whyrow is-fact">
        <dt>
          <CircleDot size={14} strokeWidth={2} aria-hidden />
          {line.label}
        </dt>
        <dd>{line.text}</dd>
      </div>
    )
  const row = line.row
  const Icon = iconOfWord(row.word)
  const Glyph = row.status === 'pass' ? Check : row.status === 'fail' ? X : Minus
  return (
    <div className={`sit-sum__row bcrp__whyrow is-${row.status}`}>
      <dt>
        <Icon size={14} strokeWidth={2} aria-hidden />
        {row.word}
      </dt>
      <dd>
        <span className="bcrp__whyval">
          <span className="bcrp__whyhas">{row.value}</span>
          {row.requirement && <span className="bcrp__whyneeds">{`Rule needs ${needsWords(row.requirement)}`}</span>}
        </span>
        <span className={`bcrp__mk is-${row.status}`} aria-hidden>
          <Glyph size={12} strokeWidth={2.6} />
        </span>
        <span className="u-sr-only">{row.status === 'pass' ? 'Met' : row.status === 'fail' ? 'Not met' : 'Can’t tell'}</span>
      </dd>
    </div>
  )
}

/** The slider's foot once landed (owner, 7 Dec 2026: "add the change button with run again… change sign-in will be
    the primary one"): Run again beside it, and Change sign-in at the end. Both secondary since 8 Dec 2026 (owner:
    "make both buttons the same, no need for an orange button here"). */
export function CheckBoardResultFoot({ onRunAgain, onChange }: { onRunAgain: () => void; onChange?: () => void }) {
  if (!CHANGE_FIRST)
    return (
      <div className="bb__inspfoot sit-panel__foot bcrp__foot">
        {onChange && (
          <Button variant="secondary" size="sm" icon={Pencil} onClick={onChange}>
            Change sign-in
          </Button>
        )}
        <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onRunAgain}>
          Run again
        </Button>
      </div>
    )
  return (
    <div className="bb__inspfoot sit-panel__foot bcrp__foot">
      <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onRunAgain}>
        Run again
      </Button>
      {onChange && (
        <Button variant="secondary" size="sm" icon={Pencil} onClick={onChange}>
          Change sign-in
        </Button>
      )}
    </div>
  )
}

/** The slider while the cards play the run (owner, 7 Dec 2026: "in the loader I don't want any text, just the
    skeleton"): the result's own shape, greyed — the hero's tile and verdict, its four facts, and one reason row per
    rule (at most four) — under one slow shimmer. Nothing is said before the run lands: the board shows each mark. */
export function CheckRunningBody({ reduced, plan, look = 'swap' }: { reduced: boolean; plan: EngineRun; see: BasicResult['see']; look?: PanelLook }) {
  const rows = Math.min(4, Math.max(2, plan.rules.length))
  return (
    <div className={`bb__inspbody bcrp__body bcrp__running bcrp__skel is-look-${look}${reduced ? '' : ' is-live'}`} aria-busy="true">
      <section className="bcrp__skhero" aria-hidden>
        <div className="bcrp__sktop">
          <span className="bcrp__sk bcrp__sk--tile" />
          <span className="bcrp__skcol">
            <span className="bcrp__sk bcrp__sk--title" />
            <span className="bcrp__sk bcrp__sk--sub" />
          </span>
        </div>
        <div className="bcrp__skfacts">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="bcrp__skfact">
              <span className="bcrp__sk bcrp__sk--label" />
              <span className="bcrp__sk bcrp__sk--value" />
            </span>
          ))}
        </div>
      </section>
      <section className="bcrp__sklines" aria-hidden>
        <span className="bcrp__sk bcrp__sk--head" />
        {Array.from({ length: rows }, (_, i) => (
          <span key={i} className="bcrp__skline">
            <span className="bcrp__sk bcrp__sk--icon" />
            <span className="bcrp__sk bcrp__sk--word" />
            <span className="bcrp__skcol">
              <span className="bcrp__sk bcrp__sk--said" style={{ inlineSize: `${[78, 62, 70, 54][i]}%` }} />
              <span className="bcrp__sk bcrp__sk--needs" />
            </span>
            <span className="bcrp__sk bcrp__sk--mark" />
          </span>
        ))}
      </section>
      <span className="u-sr-only">Running</span>
    </div>
  )
}

export function CheckRunningFoot({ onSkip, skipRef }: { onSkip: () => void; skipRef: React.Ref<HTMLSpanElement> }) {
  return (
    <div className="bb__inspfoot sit-panel__foot bcrp__foot">
      <span ref={skipRef} className="bcrp__skip">
        <Button variant="ghost" size="sm" icon={SkipForward} onClick={onSkip} title="Skip to the result (Escape)">
          Skip
        </Button>
      </span>
    </div>
  )
}

/* --- The story, brief-style (owner, 8 Dec 2026: "instead of this plain text give me things broken into chunks, and use
   the brief style animated text … with logo and all") ---------------------------------------------------------------
   One chunk per sentence. Each named thing carries its mark before its first word, as Access checks' brief draws them
   (brief-glyph.tsx): the person's face, the application's logo, a group's people, a condition's own icon, the rule's
   list, the outcome's shield or ban. The words write in one after another (blur to sharp); reduced motion, all at once. */

const MARK: Record<Exclude<StoryKind, 'person' | 'app'>, LucideIcon> = {
  group: Users,
  policy: Layers,
  rule: ListChecks,
  network: Globe,
  device: MonitorSmartphone,
  risk: Gauge,
  time: Clock,
  cond: CircleDot,
  allow: ShieldCheck,
  twofa: KeyRound,
  deny: Ban,
}

function StoryMark({ seg }: { seg: StorySeg }) {
  if (!seg.kind) return null
  /* A person is a line icon like the group beside it, not an initials bubble squeezed into the line (owner, 8 Dec 2026). */
  if (seg.kind === 'person') return <UserRound size={13} strokeWidth={2} />
  if (seg.kind === 'app') return seg.ref ? <AppLogo appId={seg.ref} name={seg.text} size={14} /> : null
  const Icon = MARK[seg.kind]
  return <Icon size={13} strokeWidth={2} />
}

function StoryChunks({
  chunks,
  reduced,
  delay = 0,
  className = '',
  cardOf,
  decider = null,
  onCard,
}: {
  chunks: readonly (readonly StorySeg[])[]
  reduced: boolean
  delay?: number
  className?: string
  /** The card a named rule points at; with onCard, the rule and the outcome after it become links to the card. */
  cardOf?: (seg: StorySeg) => string | null
  decider?: string | null
  onCard?: (id: string) => void
}) {
  /* Each chunk's sentences, the later ones marked as following on (they carry no mark of their own). */
  const lines = chunks.flatMap((c) => storyLines([c]).map((segs, i) => ({ segs, follows: i > 0 })))
  const total = lines.reduce((n, { segs: l }) => n + l.reduce((k, seg) => k + seg.text.split(/\s+/).filter(Boolean).length, 0), 0)
  /* About a second and a half for the whole story, never slower than a word every 45 ms. */
  const per = Math.min(0.045, 1.5 / Math.max(1, total))
  let w = 0
  const word = (text: string, key: string | number, lead: ReactNode = null) => {
    const at = delay + w++ * per
    const body = (
      <>
        {lead}
        {text}
      </>
    )
    return reduced ? (
      <span key={key} className={lead ? 'bcrp__lead' : undefined}>
        {body}
      </span>
    ) : (
      <motion.span key={key} className={lead ? 'bcrp__lead' : undefined} initial={{ opacity: 0, filter: 'blur(5px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 0.3, delay: at, ease: EASE }}>
        {body}
      </motion.span>
    )
  }
  return (
    <ol className={`bcrp__chunks ${className}`}>
      {lines.map(({ segs, follows }, li) => {
        /* The line's first named thing is its mark, in a gutter of its own, so every line starts at the same edge. */
        const head = segs.findIndex((seg) => !!seg.kind)
        /* A line that ends in an outcome is said (the deciding line); a rule line without one is passed over and reads
           quieter, its gutter a minus, so "didn't match" and "matched" never look alike (owner, 8 Dec 2026). */
        const outcome = segs.find((seg) => seg.kind === 'allow' || seg.kind === 'twofa' || seg.kind === 'deny')
        const tone = outcome ? 'is-said' : head >= 0 && segs[head].kind === 'rule' ? 'is-passed' : ''
        /* An outcome goes to the rule said before it on its line ("If rule 4 matches, … signs in"), else to the decider. */
        let lastCard: string | null = null
        return (
          <li key={li} className={`bcrp__chunk${tone ? ` ${tone}` : ''}`}>
            <span className={`bcrp__gut${outcome ? ` is-${outcome.kind}` : head >= 0 ? ` is-${segs[head].kind}` : ''}`} aria-hidden>
              {outcome ? (
                outcome.kind === 'deny' ? <CircleX size={14} strokeWidth={2} /> : <CircleCheck size={14} strokeWidth={2} />
              ) : tone === 'is-passed' ? (
                <CircleMinus size={14} strokeWidth={2} />
              ) : head >= 0 ? (
                <StoryMark seg={segs[head]} />
              ) : follows ? null : (
                <Pencil size={13} strokeWidth={2} />
              )}
            </span>
            <span className="bcrp__sline">
              {segs.map((seg, si) => {
                let lead = !!seg.kind && si !== head && seg.kind !== 'rule'
                const runs = seg.text.split(/(\s+)/).map((b, i) => {
                  if (b === '') return null
                  if (b.trim() === '') return b
                  const mark = lead ? (
                    <span className={`bcrp__mark is-${seg.kind}`} aria-hidden>
                      <StoryMark seg={seg} />
                    </span>
                  ) : null
                  lead = false
                  return word(b, i, mark)
                })
                if (!seg.kind) return <span key={si}>{runs}</span>
                const ruleCard = cardOf?.(seg) ?? null
                if (ruleCard) lastCard = ruleCard
                const isOutcome = seg.kind === 'allow' || seg.kind === 'twofa' || seg.kind === 'deny'
                const card = ruleCard ?? (isOutcome && cardOf ? (lastCard ?? decider) : null)
                return card && onCard ? (
                  <button key={si} type="button" className={`bcrp__ent is-${seg.kind} is-link`} title="Show on canvas" onClick={() => onCard(card)}>
                    {runs}
                  </button>
                ) : (
                  <span key={si} className={`bcrp__ent is-${seg.kind}`}>
                    {runs}
                  </span>
                )
              })}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
