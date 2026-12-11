import { ArrowRight, ArrowUpRight, Check, MonitorPlay, ChevronRight, CircleCheck, CircleDot, CircleHelp, CircleX, ListOrdered, LogIn, MessageSquareText, MonitorSmartphone, Pencil, Play, RotateCcw, X, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'

import { DecisionBadge } from '../../decision-badge'
import { shows } from '../../rollout'
import { Face } from '../../faces'
import { AppLogo } from '../../logos/AppLogo'
import { WhatTheySee } from '../testing/WhatTheySee'
import { stepLabel, type SignInScreens } from '../testing/screens-of'
import '../sign-in-tests/inspect.css'
import { CANT_TELL, DECISION_WORDS } from '../../decision-words'
import { Badge, Button, Modal, TipDot } from '../../kit'
import { useBrand } from '../../store'
import { SIMULATOR_DOOR } from '../sign-in-tests/names'
import { DIFFERS_WORD } from '../sign-in-tests/sim-compare'
import { useTestingSession } from '../testing/session-state'
import type { SignInForm } from '../testing/sign-in-form'
import { rememberSeeOpen, seeOpen as seeOpenNow } from './see-open'
import {
  SIMULATOR_BUILDER,
  livePill,
  liveWords,
  openInSimulator,
  rulesShown,
  unreachedWords,
  type BasicLive,
  type BasicResult,
  type BasicRule,
  type BasicWhyKind,
} from './check-basic'

/* -----------------------------------------------------------------------------
   Check access v1's result (spec 6 Dec 2026, §1.1 step 4): what Run found, in
   the same right panel the sign-in was filled in — the panel does not close
   and the canvas does not move.

     ┌ Check access ─────────────────────── × ┐
     │ Can Kavya get into HRMS?                │
     │ Yes, with 2FA          [Allow with 2FA] │
     │ Decided by HRMS access · Rule 2         │
     │ ⦿ Asked for                             │
     │ │ Password · Google Authenticator       │
     │ ≡ Rules                                 │
     │ │ ✕ 1 Contractors off network           │
     │ │   Who · Kavya Rao is not in …         │
     │ │ ✓ 2 Everyone in the office            │
     │ │   2 not reached                       │
     ├─────────────────────────────────────────┤
     │ [✎ Change sign-in]                      │
     └─────────────────────────────────────────┘

   No orange here: the badge is green, red or amber, and the foot's one press
   is secondary, so the bar's Save has its orange back. A snapshot taken at
   Run: when the draft or the sign-in has moved on, a quiet line says so with
   Run again, and nothing reruns by itself (only Run runs).
   -------------------------------------------------------------------------- */

const WHY_TITLE: Record<BasicWhyKind, string> = { reason: 'Reason', asked: 'Asked for', needs: 'Not stated' }

/** The result's look on Design (rollout.ts `checkPanelLook`, owner 7 Dec 2026): the Sign-in simulator's panel grammar — a
    neutral sign-in card, the badge its one colour, What <name> sees played, neutral rules, a quiet entrance. Read once. */
const PANEL_LOOK = shows('checkPanelLook')
/* Design only (rollout `previewBanner`; owner, 9 Dec 2026: "this can be added as a cool banner with a glow button,
   sign-in preview, which opens in a pop-up and shows them"): the fold becomes a banner, the screens open in a dialog. */
const PREVIEW_BANNER: boolean = shows('previewBanner')
/** Design only (rollout `playOwnLook`): Play sign-in in its own look, not Test sign-in's ring. */
const PLAY_OWN: boolean = shows('playOwnLook')
/** Sign-in preview in the result (rollout `resultSeePreview`): Design only since 11 Dec 2026 (owner: "hide the sign-in
    preview from dev and tester"). Without it the asked-for methods show instead. Read once. */
const SEE_PREVIEW: boolean = shows('resultSeePreview')
/* The door to the Sign-in simulator waits for the phase that launches the full simulation (owner 7 Dec 2026). */
const DOOR_LATER = shows('checkPanelNoDoor')

function Section({ id, title, icon: Icon, children }: { id: string; title: string; icon: typeof Check; children: ReactNode }) {
  return (
    <section className="bb__sec bbchk-basic__sec" aria-labelledby={`bbchk-basic-${id}`}>
      <div className="bb__sec__head">
        <h3 id={`bbchk-basic-${id}`}>
          <Icon size={15} strokeWidth={2} aria-hidden />
          {title}
        </h3>
      </div>
      <div className="bb__sec__body">{children}</div>
    </section>
  )
}

function RuleRow({ rule }: { rule: BasicRule }) {
  const decided = rule.state === 'decided'
  return (
    <li className={`bbchk-basic__rule is-${rule.state}`}>
      <span className="bbchk-basic__mark" aria-hidden>
        {decided ? <Check size={13} strokeWidth={2.4} /> : <X size={13} strokeWidth={2.4} />}
      </span>
      <span className="bbchk-basic__ruletext">
        <span className="bbchk-basic__rulename">
          {rule.n !== null && <span className="bbchk-basic__n">{rule.n}</span>}
          {rule.name}
          <span className="u-sr-only">{decided ? ', matched' : ', not matched'}</span>
        </span>
        {rule.line && <span className="bbchk-basic__ruleline">{rule.line}</span>}
      </span>
    </li>
  )
}

export interface CheckBasicResultProps {
  result: BasicResult
  /** The draft or the sign-in changed after this run: said, with Run again. */
  stale: boolean
  onRunAgain: () => void
}

/** The result's body, in the panel's scrolling body. */
export function CheckBasicResultBody(props: CheckBasicResultProps) {
  return PANEL_LOOK ? <ResultLook {...props} /> : <ResultPlain {...props} />
}

function ResultPlain({ result, stale, onRunAgain }: CheckBasicResultProps) {
  const { shown, unreached } = rulesShown(result.rules)
  return (
    <div className="bb__inspbody bbchk-basic">
      {stale && (
        <div className="bbchk-basic__stale" role="status">
          <span>Changes not run yet</span>
          <Button variant="ghost" size="sm" icon={RotateCcw} onClick={onRunAgain}>
            Run again
          </Button>
        </div>
      )}
      <div className="bbchk-basic__answer">
        <p className="bbchk-basic__ask">{result.ask}</p>
        <div className="bbchk-basic__replyrow">
          {result.reply && <p className="bbchk-basic__reply">{result.reply}</p>}
          {result.decision === 'cant-tell' ? (
            <Badge tone="notice" className="bbchk-basic__badge">
              {CANT_TELL}
            </Badge>
          ) : result.decision ? (
            <DecisionBadge decision={result.decision} className="bbchk-basic__badge" />
          ) : null}
        </div>
        {result.by && <p className="bbchk-basic__by">{result.by}</p>}
        {SIMULATOR_BUILDER && result.live && <LiveLine live={result.live} />}
        {result.note && <p className="bbchk-basic__note">{result.note}</p>}
      </div>

      {result.why.length > 0 && (
        <Section id="why" title={WHY_TITLE[result.whyKind]} icon={result.whyKind === 'reason' ? MessageSquareText : CircleDot}>
          <ul className="bbchk-basic__why">
            {result.why.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          {result.denyRef && <p className="bbchk-basic__ref">{result.denyRef}</p>}
        </Section>
      )}

      {result.rules.length > 0 && (
        <Section id="rules" title="Rules" icon={ListOrdered}>
          <ul className="bbchk-basic__rules">
            {shown.map((r) => (
              <RuleRow key={r.id} rule={r} />
            ))}
            {unreached > 0 && <li className="bbchk-basic__rule is-unreached">{unreachedWords(unreached)}</li>}
          </ul>
        </Section>
      )}
    </div>
  )
}

/* The other side of the version table, run in the same Run (spec §2.6): "Live: Allow" with Same or Differs, one pill
   family — grey for Same, blue for Differs, never orange. */
function LiveLine({ live }: { live: BasicLive }) {
  const pill = livePill(live)
  return (
    <p className="bbchk-basic__live">
      <span>{liveWords(live)}</span>
      {pill && <Badge tone={pill === DIFFERS_WORD ? 'info' : 'neutral'}>{pill}</Badge>}
    </p>
  )
}

/* Open in Simulator: the page, carrying the sign-in that ran (check-basic.ts `openInSimulator`). A ghost, so the
   result keeps no orange. Only for a stored policy: one never saved has nothing on the page to compare. */
function OpenInSimulator({ form }: { form: SignInForm }) {
  const store = useBrand()
  const session = useTestingSession()
  return (
    <Button variant="ghost" size="sm" iconRight={ArrowUpRight} onClick={() => openInSimulator(store, session, form)}>
      {SIMULATOR_DOOR}
    </Button>
  )
}

/** The result's foot: Change sign-in, secondary — Run is not here, so the result has no orange. Given the result, on
    Design (`simulatorBuilder`), Open in Simulator sits beside it. */
export function CheckBasicResultFoot({ onChange, result }: { onChange: () => void; result?: BasicResult }) {
  return (
    <div className="bb__inspfoot sit-panel__foot bbchk-basic__foot">
      <Button variant="secondary" size="sm" icon={Pencil} onClick={onChange}>
        Change sign-in
      </Button>
      {SIMULATOR_BUILDER && !DOOR_LATER && result?.openable && <OpenInSimulator form={result.form} />}
    </div>
  )
}

/* -----------------------------------------------------------------------------
   THE RESULT'S LOOK ON DESIGN (checkPanelLook). Round 3, owner 7 Dec 2026: "Can't distinguish the difference between
   the result, the preview and the rules. Make things visible; if needed use the slider we have in the rules slider,
   similar, with colours as well", then "think how we can beautify it". Round 1 was "feels very AI generic… so much
   colours".

   So the result reads in the rule panel's own grammar (Inspector.tsx `Section`, the `.bb__sec*` rules in board.css):
   a heading with its brand-coloured mark, everything that answers it set in against a guide line, an inset hairline
   between sections. The answer, then why, then what the person sees:

     ┌ Simulate sign-in ──────────────────────── × ┐
     │ [→] Result                                    │
     │ ┃ ✓ Allow with 2FA                            │  the decision first, in its tone, a tone mark on the guide
     │ │ (AD) Anita Desai → [gh] GitHub Enterprise   │
     │ │ Decided by  Finance, on a compliant device  │  the rule by name: its number is said once, in Rules
     │        ─────────── inset hairline ───────────  │
     │ [≡] Rules                                     │
     │ │ 1  In the office on a compliant device      │
     │ │ 2  Compliant device, working remotely       │  misses that share a reason share one line
     │ │    Who · not in Engineering, DevOps         │
     │ ┃ 3  Finance, on a compliant device        ✓  │  the second tone mark, where it was decided
     │ │    Then · Password, then Google Authenticator│
     │      1 not reached                            │  past the guide line: never evaluated
     │        ─────────────────────────────────────  │
     │ [▭] What Anita sees ⓘ                         │
     │ │ [ the sign-in page, played, on one plate ]  │
     │ │ Password  Google Authenticator  Signed in ↻ │
     └───────────────────────────────────────────────┘

   One decision tone, said twice and only as marks: the decision line and the deciding rule. No badge (the decision is
   said once, as words). Arrival: each section, then the rules one by one, the deciding rule's mark last. Reduced
   motion: everything is simply there.
   -------------------------------------------------------------------------- */

const EASE: [number, number, number, number] = [0.2, 0, 0, 1]
/** The gap between one section's arrival and the next's, and between rules. */
const STAGGER_S = 0.1
const RULE_S = 0.06

const sectionV: Variants = {
  hidden: { opacity: 0, y: 4 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE, when: 'beforeChildren', staggerChildren: RULE_S } },
}
const ruleV: Variants = {
  hidden: { opacity: 0, y: 3 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE } },
}
/* Opacity only: the player has no rise of its own. */
const fadeV: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: 0.24, ease: EASE } },
}
/** A tone mark on the guide line: grows down from its top, after what it marks has landed. */
const markV = (delay: number): Variants => ({
  hidden: { scaleY: 0, opacity: 0 },
  shown: { scaleY: 1, opacity: 1, transition: { duration: 0.28, ease: EASE, delay } },
})

/* A new key per Run, so Run again plays the arrival again. */
const runIds = new WeakMap<object, number>()
let runSeq = 0
function runIdOf(result: object): number {
  let id = runIds.get(result)
  if (id === undefined) {
    id = ++runSeq
    runIds.set(result, id)
  }
  return id
}

type Tone = 'positive' | 'negative' | 'notice' | 'neutral'
const toneOf = (d: BasicResult['decision']): Tone => (d === 'deny' ? 'negative' : d === 'cant-tell' ? 'notice' : d ? 'positive' : 'neutral')
const TONE_ICON: Record<Tone, LucideIcon> = { positive: CircleCheck, negative: CircleX, notice: CircleHelp, neutral: CircleDot }

/** "Decided by HRMS access · Rule 2": the label and its value. A sentence with no such start stays whole. */
const DECIDED = /^Decided by\s+/

/* A deny with no policy on the application meets the default deny page. The console's default says "log in"; the copy
   rule says sign in. An approximation, as the heading's ⓘ says. */
const NO_POLICY_DENY = 'You are not permitted to sign in. Please contact your administrator.'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The sign-in line already names the person: a rule's line keeps only what it found ("Who · not in Engineering"). */
function lineOf(line: string, who: string): string {
  if (!who) return line
  return line.replace(new RegExp(`(^|· )${escapeRe(who)} is `), '$1')
}

/** The rows in order; misses in a row that missed for the same reason share one line. */
interface RuleGroup {
  rules: BasicRule[]
  line: string
}
function groupsOf(rows: readonly BasicRule[], who: string): RuleGroup[] {
  const out: RuleGroup[] = []
  for (const r of rows) {
    const line = lineOf(r.line, who)
    const last = out.at(-1)
    if (last && line && r.state === 'missed' && last.rules.at(-1)?.state === 'missed' && last.line === line) last.rules.push(r)
    else out.push({ rules: [r], line })
  }
  return out
}

/** Sign-in preview as a banner (rollout `previewBanner`): the noun and a line beside a ringed button; the screens open
    in a dialog, at full size. Shared by both result panels. */
export function PreviewBanner({ screens, appId, reduced }: { screens: readonly SignInScreens[]; appId: string; reduced: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <motion.section className="bbchk-seebanner" aria-labelledby="bbchk-seebanner-t" variants={reduced ? undefined : sectionV}>
      <span className="bbchk-seebanner__mk" aria-hidden>
        <MonitorSmartphone size={18} strokeWidth={1.8} />
      </span>
      <span className="bbchk-seebanner__text">
        <strong id="bbchk-seebanner-t">Sign-in preview</strong>
        <span>The pages this sign-in shows</span>
      </span>
      {PLAY_OWN ? (
        /* Its own look (owner, 10 Dec 2026: "something different from the Test sign-in"): a soft blue pill led by a
           round play badge, no ring; the badge nudges forward on hover. */
        <button type="button" className="bbchk-seebanner__play" onClick={() => setOpen(true)}>
          <span className="bbchk-seebanner__badge" aria-hidden>
            <Play size={11} strokeWidth={2.4} fill="currentColor" />
          </span>
          Play sign-in
        </button>
      ) : (
      <button type="button" className="bbchk-seebanner__go" onClick={() => setOpen(true)}>
        <MonitorPlay size={14} strokeWidth={2} aria-hidden />
        Play sign-in
      </button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Sign-in preview" width={680}>
        <div className="insp__see bbchk-seemodal">
          <WhatTheySee screens={screens} appId={appId} collapsible={false} />
        </div>
      </Modal>
    </motion.section>
  )
}

/** A section in the rule panel's grammar: the mark and the noun, an optional ⓘ, the body set in against the guide
    line, and what comes after the guide line ends. */
export function LookSec({
  id,
  icon: Icon,
  title,
  tip,
  className,
  reduced,
  after,
  fold,
  children,
}: {
  id: string
  icon: LucideIcon
  title: string
  tip?: string
  className: string
  reduced: boolean
  after?: ReactNode
  /* An optional section (owner 7 Dec 2026: What they see "might not be wanted… on click expand or remove"): the
     heading is a button that opens and shuts the body. */
  fold?: { open: boolean; onToggle: () => void }
  children: ReactNode
}) {
  const bodyId = `bbchk-look-${id}-body`
  const body = <div className="bb__sec__body" id={fold ? bodyId : undefined}>{children}</div>
  return (
    <motion.section className={`bb__sec bbchk-look__sec ${className}`} aria-labelledby={`bbchk-look-${id}`} variants={reduced ? undefined : sectionV}>
      <div className="bb__sec__head">
        <h3 id={`bbchk-look-${id}`}>
          {fold ? (
            <button type="button" className="bbchk-look__fold" aria-expanded={fold.open} aria-controls={bodyId} onClick={fold.onToggle}>
              <Icon size={15} strokeWidth={2} aria-hidden />
              {title}
              <motion.span className="bbchk-look__chev" aria-hidden animate={{ rotate: fold.open ? 90 : 0 }} transition={reduced ? { duration: 0 } : { duration: 0.18 }}>
                <ChevronRight size={14} strokeWidth={2} />
              </motion.span>
            </button>
          ) : (
            <>
              <Icon size={15} strokeWidth={2} aria-hidden />
              {title}
            </>
          )}
        </h3>
        {tip && (!fold || fold.open) && <TipDot text={tip} label={`About ${title}`} />}
      </div>
      {fold ? (
        <AnimatePresence initial={false}>
          {fold.open && (
            <motion.div
              key="body"
              className="bbchk-look__foldbody"
              initial={reduced ? false : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            >
              {body}
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        body
      )}
      {after}
    </motion.section>
  )
}

function LookRule({ group, then, reduced, tickDelay }: { group: RuleGroup; then: string; reduced: boolean; tickDelay: number }) {
  const decided = group.rules[0].state === 'decided'
  const line = decided ? then : group.line
  return (
    <motion.li className={`bbchk-look__rule is-${group.rules[0].state}`} variants={reduced ? undefined : ruleV}>
      {/* The decision's tone on the guide line, where it was made. Lands last. */}
      {decided && <motion.span className="bbchk-look__tick" aria-hidden style={{ originY: 0 }} variants={reduced ? undefined : markV(tickDelay)} />}
      {group.rules.map((rule) => (
        <span key={rule.id} className="bbchk-look__row">
          <span className="bbchk-look__n" aria-hidden>
            {rule.n ?? '*'}
          </span>
          <span className="bbchk-look__rulename">
            {rule.name}
            <span className="u-sr-only">{decided ? ', matched' : ', not matched'}</span>
          </span>
          {decided && (
            <span className="bbchk-look__fate" aria-hidden>
              <Check size={14} strokeWidth={2.4} />
            </span>
          )}
        </span>
      ))}
      {line && <span className="bbchk-look__ruleline">{line}</span>}
    </motion.li>
  )
}

/* The other side of the version table as a fact of its own: its label beside its decision, with Same or Differs, the
   one pill (grey for Same, blue for Differs, never orange). */
export function LiveFact({ live }: { live: BasicLive }) {
  const words = liveWords(live)
  const at = words.indexOf(': ')
  const pill = livePill(live)
  return (
    <div className="bbchk-look__fact">
      <dt>{at < 0 ? live.label : words.slice(0, at)}</dt>
      <dd className="bbchk-look__live">
        <span>{at < 0 ? words : words.slice(at + 2)}</span>
        {pill && <Badge tone={pill === DIFFERS_WORD ? 'info' : 'neutral'}>{pill}</Badge>}
      </dd>
    </div>
  )
}

export function Fact({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className="bbchk-look__fact">
      <dt>{label}</dt>
      <dd className={className}>{children}</dd>
    </div>
  )
}

function ResultLook({ result, stale, onRunAgain }: CheckBasicResultProps) {
  const reduced = useReducedMotion() === true
  const { shown, unreached } = rulesShown(result.rules)
  const runId = useMemo(() => runIdOf(result), [result])
  const tone = toneOf(result.decision)
  const see = result.see
  const who = see.who || see.first
  const decidedBy = DECIDED.test(result.by)
  const byValue = result.by.replace(DECIDED, '')
  const live = SIMULATOR_BUILDER && result.live ? result.live : null
  const decidedRule = shown.find((r) => r.state === 'decided')

  /* No policy on the application: the sentence is the reason, said without the names the sign-in line just said. The
     engine's own reason ("No rule let this person in") would contradict it, so it is not said. */
  const noPolicy = !decidedBy && result.decision === 'deny' && !!byValue
  const reason = noPolicy ? byValue.replace(`${see.who || 'Someone'} on ${see.appName}`, 'this sign-in') : result.whyKind === 'reason' ? result.why.join(' · ') : ''

  /* What the person sees. A deny with no policy has no rule's page: it is the default deny page. */
  const screens: SignInScreens[] =
    see.screens.some((x) => x.steps.length > 0) || !noPolicy
      ? see.screens
      : [{ decision: 'deny', policyName: '', ruleName: '', steps: [{ kind: 'deny', message: NO_POLICY_DENY }] }]
  const hasSee = SEE_PREVIEW && screens.some((x) => x.steps.length > 0) && !!see.appId
  /* The player names the factors as it plays: Asked for would say them twice. */
  const asked = result.whyKind === 'asked' && !hasSee ? result.why : []
  const needs = result.whyKind === 'needs' ? result.why : []
  /* Design: "Sign-in preview" (owner 7 Dec 2026: "no need that what Maya sees, call it a sign-in preview"). */
  const seeTitle = 'Sign-in preview'
  /* Folded by default, and the pick holds across runs for the session. */
  const [seeOpen, setSeeOpen] = useState(seeOpenNow)
  const toggleSee = () => setSeeOpen((o) => rememberSeeOpen(!o))

  /* The deciding rule's Then, in the steps' own words. */
  const thenScreen = decidedRule ? (screens.find((x) => x.ruleName === decidedRule.name) ?? (screens.length === 1 ? screens[0] : undefined)) : undefined
  const then = thenScreen && thenScreen.steps.length > 0 ? `Then · ${thenScreen.steps.map(stepLabel).join(', then ')}` : ''
  const groups = groupsOf(shown, see.who)
  /* This draft did not decide: why, said where its rules would be, with the first name the preview uses. */
  const note = result.note && see.who ? result.note.replace(see.who, see.first) : result.note

  const VerdictIcon = TONE_ICON[tone]
  const verdict = result.decision === 'cant-tell' ? CANT_TELL : result.decision ? DECISION_WORDS[result.decision] : ''
  const stage = reduced ? {} : { initial: 'hidden' as const, animate: 'shown' as const, variants: { hidden: {}, shown: { transition: { staggerChildren: STAGGER_S } } } }
  const hasFacts = !!reason || asked.length > 0 || needs.length > 0 || decidedBy || !!live || !!result.denyRef

  return (
    <motion.div key={runId} className={`bb__inspbody bbchk-basic bbchk-look is-${tone}${stale ? ' is-stale' : ''}`} {...stage}>
      <LookSec id="result" icon={LogIn} title="Result" className="bbchk-look__res" reduced={reduced}>
        {verdict && (
          <p className="bbchk-look__verdict">
            <motion.span className="bbchk-look__mark" aria-hidden style={{ originY: 0 }} variants={reduced ? undefined : markV(0.16)} />
            <VerdictIcon size={18} strokeWidth={2.2} aria-hidden />
            <span>{verdict}</span>
          </p>
        )}
        <p className="bbchk-look__signin" aria-label={`${who} to ${see.appName}`}>
          <span className="bbchk-look__side">
            {see.who && <Face kind="user" name={see.who} size="sm" decorative />}
            <span className="bbchk-look__name" title={who}>
              {who}
            </span>
          </span>
          <ArrowRight size={12} strokeWidth={2.2} aria-hidden className="bbchk-look__arrow" />
          <span className="bbchk-look__side">
            {see.appId && <AppLogo appId={see.appId} name={see.appName} size={16} />}
            <span className="bbchk-look__name" title={see.appName}>
              {see.appName}
            </span>
          </span>
        </p>
        {!decidedBy && !noPolicy && byValue && <p className="bbchk-look__sentence">{byValue}</p>}
        {hasFacts && (
          <dl className="bbchk-look__facts">
            {reason && <Fact label="Reason">{reason}</Fact>}
            {needs.length > 0 && <Fact label={WHY_TITLE.needs}>{needs.join(', ')}</Fact>}
            {asked.length > 0 && <Fact label={WHY_TITLE.asked}>{asked.join(', ')}</Fact>}
            {decidedBy && (
              <Fact label="Decided by" className={decidedRule ? 'bbchk-look__cause' : undefined}>
                {decidedRule ? decidedRule.name : byValue}
              </Fact>
            )}
            {live && <LiveFact live={live} />}
            {result.denyRef && (
              <Fact label="Ref" className="bbchk-look__ref">
                {result.denyRef}
              </Fact>
            )}
          </dl>
        )}
        {stale && (
          <div className="bbchk-look__stale" role="status">
            <span>Changes not run yet</span>
            <Button variant="ghost" size="sm" icon={RotateCcw} onClick={onRunAgain}>
              Run again
            </Button>
          </div>
        )}
      </LookSec>

      {(groups.length > 0 || !!note) && (
        <LookSec
          id="rules"
          icon={ListOrdered}
          title="Rules"
          className="bbchk-look__rulesec"
          reduced={reduced}
          after={unreached > 0 && <p className="bbchk-look__unreached">{unreachedWords(unreached)}</p>}
        >
          {groups.length > 0 ? (
            <ol className="bbchk-look__rules">
              {groups.map((g, i) => (
                <LookRule key={g.rules[0].id} group={g} then={then} reduced={reduced} tickDelay={(groups.length - i) * RULE_S + 0.12} />
              ))}
            </ol>
          ) : (
            <p className="bbchk-look__note">{note}</p>
          )}
        </LookSec>
      )}

      {hasSee && PREVIEW_BANNER && <PreviewBanner screens={screens} appId={see.appId} reduced={reduced} />}
      {hasSee && !PREVIEW_BANNER && (
        <LookSec
          id="see"
          icon={MonitorSmartphone}
          title={seeTitle}
          tip="Approximation of the sign-in page"
          className={`bbchk-look__seesec${seeOpen ? '' : ' is-folded'}`}
          reduced={reduced}
          fold={{ open: seeOpen, onToggle: toggleSee }}
        >
          <motion.div className="insp__see bbchk-look__see" variants={reduced ? undefined : fadeV}>
            <WhatTheySee screens={screens} appId={see.appId} collapsible={false} compact />
          </motion.div>
        </LookSec>
      )}
    </motion.div>
  )
}
