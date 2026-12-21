import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, FlaskConical, ChevronsDownUp, ChevronsUpDown, CircleCheck, CirclePause, CopyPlus, Eye, History as PastIcon, Keyboard, ListChecks, ListOrdered, LogIn, PanelRightClose, PenLine, Plus, Radar, Redo2, ShieldAlert, Trash2, Undo2, Users, Wrench, type LucideIcon } from 'lucide-react'

import { Confirm, Modal, Tip, type MenuItem } from '../../kit'
import { appsOf, enforces, fallbackRule, reidRule, blankRule, type Policy, type Rule, type Scenario } from '../../data'
import { dictionaryOf, type AnswerKey, type DescribeTenant, type RuleIds } from '../../create/describe-model'
import { checksView, withChecks, type CheckContext } from '../../create/describe-checks'
import { guardSignIns } from '../../draft-checks'
import { NO_RULES_REASON, SAVE_MAKES_ACTIVE, UNNAMED_REASON, commitToast, committed, differsFromLive, hasNoRules, hasUnsavedChanges, isUntitled, openForEditing, refusesEmpty, type CommitIntent, type RuleSet } from '../../policy-draft'
import { useBrand, useNameLookup } from '../../store'
import { playCue } from '../../sound'
import { TemplateSheet } from '../../create/TemplateSheet'
import { ReviewDialog } from '../builder-dialogs'
import { CommandBar, type Cmd } from '../command-bar'
import { BoardBar, BoardBarActions } from './BoardBar'
import { SHOWCASE } from '../../showcase'
import { RULE_SAVE, RULE_SAVE_MS } from '../../tester'
import { BoardEmpty } from './BoardEmpty'
import { buildTemplate, productNamed, templateBlocker, templateGaps, templateName } from './apply-template'
import { arrivalKey, firstArrival, landFix, type ArriveFix } from './arrive-fix'
import { diagnose, shadowedBy } from '../diagnostics'
import { afterPaint, guardOpens, isStale, overridePatch, patchSignIns, tryRunGuard, type GuardInput, type GuardResult, type GuardStamp, type ReadyFix, type SignInCheck } from '../guard'
import { GuardDrawer } from '../guard-page'
import { canSaveAsTemplate, templateHold, offersMonitorAfterSave, offersMonitoringView, offersTurnOnAfterSave, portalRoot, statusOptions, statusToast, monitorOffered, type StatusTarget } from '../status-options'
import { useStatusChange } from '../use-status-change'
import { toastDuration } from '../../toast-tone'
import { useSaveAsTemplate } from '../save-template'
import { canRedo, canUndo, commit, historyKey, historyOf, redo, revertTo, undo, type History } from '../history'
import { useSimEnv } from '../sim-env'
import { boardPagesAllowed } from '../testing/board-views'
import { useTestingSession } from '../testing/session-state'
import { formOf, todayIn } from '../testing/sign-in-form'
import { DOCK_TAB_LABEL } from '../testing/test-dock'
import { BUILDER_CHECK } from '../sign-in-tests/names'
import type { SignInFacts } from '../sign-in-facts'
import { Board } from './Board'
import { BAR_COPY_RULES, BAR_DEMO, BAR_TEMPLATE, BAR_TOUR, COPY_RULES, INHERIT_START, PICKER_LOOK, RULE_ON_OFF, TEMPLATE_PICKER } from './bar-tools'
import { copiedRules, copyableRules, copySources, rulesSaid } from './copy-rules'
import { RulePickerSlider } from './RulePicker'
import type { PickFrom } from './use-rule-picker'
import { useShows } from './builder-version'
import { PolicyNotice } from './PolicyNotice'
import { DescribePanel } from './DescribePanel'
import { DESCRIBE_BAR, DESCRIBE_CARD, GUIDED_SETUP } from './describe-stage'
import { DescribeDoor, type DescribeContext } from './DescribeMagic'
import { GuidedSetup } from './GuidedSetup'
import { guidedOffered, planGuided, readGuidedSide, ruleLabel, sameSet, writeGuidedSide, type GuidedAct, type GuidedEntry, type GuidedSide } from './guided-setup'
import { useAppsGuard } from './apps-guard'
import { ownerOf } from '../app-policies'
import {
  RULES_ADDED,
  bodyOf,
  changedCards,
  describeOffered,
  describeSession,
  describedDraft,
  doneFacts,
  emptyDescribe,
  factsBack,
  factsOf,
  revertDescribed,
  sameFacts,
  sendTurn,
  undoDescribed,
  undoTurn,
  withDraftApps,
  writeDescribed,
  type DescribeSession,
  type DescribeState,
  type PolicyFacts,
  type ThreadMark,
} from './describe-session'
import { Inspector } from './Inspector'
import { CheckBarViews, PolicyCheck, type CheckKept, type CheckPanel } from './PolicyCheck'
import { BUILDER_CHECK_PANEL, CHECK_ON_BOARD } from './check-basic'
import { CheckBasicPanel, type BasicKept } from './CheckBasicPanel'
import { BoardCheck, type BoardCheckPhase } from './BoardCheck'
import { ReadAsTextPanel } from './ReadAsTextPanel'
import { FixesPanel } from './FixesPanel'
import { applyConflictFixes, type FixItem } from '../sign-in-tests/conflict-fix'
import { CHECK_PANEL_NARROW, CHECK_PANEL_WIDE, PEOPLE_AND_BREAK_IN, checkViews, type BoardOpen, type CheckView } from './test-mode'
import { nextPart, patchRule as patchOne, ruleAt, type Part, type Selection } from './model'
import { copyName } from './parts'
import { isPostSignIn } from '../../post-sign-in'
import { PostBoardContext, committedPost, issueTarget, linkedAppsOf, postFindings, saveRefused, type PostBoard, type Refusal } from './post-board'
import { boardShortcuts, chord, isMacPlatform } from './shortcuts'

import { boardTourSeen } from '../../tour/board-tour'

import { ChangeState, DraftTag, useLeaveGuard } from '../../leave-guard'
import { DRAFT_TAG } from '../../draft-tag'
import { shows } from '../../rollout'
import { TEST_CARD_ON_CANVAS } from './test-card-phase'
import { useRunLine } from './run-line'
import { EMAIL_ALERTS_START, asPolicy, type EmailAlerts } from '../../email-alerts'
import { EmailAlertsPopup } from './email-alerts-card'
import type { EmailAlertsScope } from './email-alerts-scope'
/* A refused save's reason in the rule panel as a small card (rollout.ts `gapCards`, Design only; owner, 2 Dec 2026). */
const GAP_CARDS: boolean = shows('gapCards')
/* Opened from an application's page, the application is fixed: the start pill is locked (rollout `appFlowLock`). */
const APP_FLOW_LOCK: boolean = shows('appFlowLock')
/** Design only: in Test sign-in the canvas reads only, and the bar is a test-mode bar (rollout `testModeCanvas`). */
const TEST_MODE_CANVAS: boolean = shows('testModeCanvas')
/** Design only (rollout `testModeLoud`): test mode framed on the whole canvas and said in a banner at its top. */
const TEST_MODE_LOUD: boolean = shows('testModeLoud')
/** Design only (rollout `runInTestFlag`): the Test mode tag says what the run is doing. */
const RUN_IN_FLAG: boolean = shows('runInTestFlag')
/** Off (test-card-phase.ts): Test sign-in is a card on the canvas, not a button in the bar. */
const TEST_CARD: boolean = TEST_CARD_ON_CANVAS
/** Design only (rollout `testFlagBlue`): the Test mode tag is one blue face, not blue fading to white. */
const TEST_FLAG_BLUE: boolean = shows('testFlagBlue')
/** Design only (rollout `testInStart`): test mode said in the start pill; no banner, no blue wash on the canvas. */
const TEST_IN_START: boolean = shows('testInStart')
/** Rollout `runGlow`: the run's softer reading band (check-on-board.css); its gradient ring was removed 15 Dec 2026. */
const RUN_GLOW: boolean = shows('runGlow')
/** Every line (rollout `scratchStartsDeny`): a scratch policy opens on its first rule, the default already Deny. */
const SCRATCH_DENY: boolean = shows('scratchStartsDeny')
/* The v1 test panel's roomier width on Design (owner 7 Dec 2026), tied to its three-section look. */
const CHECK_PANEL_ROOMY: boolean = shows('checkPanelLook')

/* Leaving a canvas that holds no rule asks first (owner, 20 Nov 2026). rollout.ts `noRuleAlert`. */
const NO_RULE_ALERT: boolean = shows('noRuleAlert')
/* Discard stays in the bar under "View and edit" too (rollout.ts `discardInEdit`; owner, 1 Dec 2026). */
const DISCARD_IN_EDIT: boolean = shows('discardInEdit')
/* The start chooser's bar: Back and the name, no Save draft, Save policy or ⋯ (owner, 20 Nov 2026). rollout.ts
   `emptyStartBar`. */
const EMPTY_START_BAR: boolean = shows('emptyStartBar')
/* The ⋯ marks and unmarks a template (rollout.ts `builderTemplateToggle`). */
const TEMPLATE_TOGGLE: boolean = shows('builderTemplateToggle')
/* A new policy is unsaved until a save from the builder (rollout.ts `newPolicyUnsaved`). */
const NEW_POLICY_UNSAVED: boolean = shows('newPolicyUnsaved')
/* A policy save marks its rules saved, so a card's Unsaved goes with it (rollout.ts `rulesSaveWithPolicy`). */
const RULES_SAVE_WITH_POLICY: boolean = shows('rulesSaveWithPolicy')
/* Save draft and the main save end on the list the board came from, with their toast (rollout.ts `backAfterSave`). */
const BACK_AFTER_SAVE: boolean = shows('backAfterSave')
/* "Nothing else matched"'s Save rule saves that row only, not the policy (rollout.ts `fallbackSavesRule`). */
const FALLBACK_SAVES_RULE: boolean = shows('fallbackSavesRule')
/* A rule with unsaved changes open in the panel quiets the bar's primary; Save rule closes the panel (rollout.ts
   `ruleSaveFocus`). */
const RULE_SAVE_FOCUS: boolean = shows('ruleSaveFocus')
/* Simple's Save rule keeps the rule on the board and stores no draft: Save draft is the one way to store one (rollout.ts
   `ruleSaveOnly`; owner, 26 Nov 2026: "just save the rule and then let it be"). */
const RULE_SAVE_ONLY: boolean = shows('ruleSaveOnly')
/* Nothing being said: one array, so the context does not change identity on every render. */
const NO_GAPS: readonly RuleGap[] = []
const NO_TRIED: ReadonlySet<string> = new Set()
/* The status is switched from the ⋯; the pill beside the name is plain (rollout.ts `statusInMenu`). */
const STATUS_IN_MENU: boolean = shows('statusInMenu')
/* Show published policy opens in the board's left track, so the rule editor keeps the right and both stay in use
   (rollout.ts `publishedLeft`; owner, 25 Nov 2026: "the user can edit while checking the previous policy"). */
const PUBLISHED_LEFT: boolean = shows('publishedLeft')
/* While the open rule has unsaved changes, Save draft and Activate policy are off, with the reason on hover (rollout.ts
   `ruleFirst`; owner, 28 Nov 2026: "deactivate this until the user saves the rule"). */
const RULE_FIRST: boolean = shows('ruleFirst')
/* Email alerts for the whole policy, from the ⋯ and each rule's card (rollout `emailAlerts`, email-alerts.ts). */
const EMAIL_ALERTS: boolean = shows('emailAlerts')
const RULE_FIRST_REASON = 'Save the rule first, then save a draft or activate the policy'
/* Simple's Show active version opens a pop-up, or that same panel when the bar's "Open in" says Panel (who-place.ts,
   rollout.ts `liveInPanel`; owner, 28 Nov 2026: "in popup mode move all to popups"). */
const STATUS_ICON: Record<StatusTarget, LucideIcon> = { active: CircleCheck, inactive: CirclePause, monitor: Radar }
/* Verbs in a menu (the pill's menu listed the statuses themselves): active / inactive, never turn on (5 Nov 2026). */
const STATUS_VERB: Record<StatusTarget, string> = { active: 'Make active', inactive: 'Make inactive', monitor: 'Monitor' }
import './board.css'
import { SAVED_SIGN_INS } from '../sign-in-tests/phase'
import { MovedPanel, MovedWalk, PublishMoved } from '../../migrate/moved-panel'
import { CondTagsContext } from './cond-tags'
import { markRolledBack, useExperience, useMovedState } from '../../migrate/experience'
import { RolledBackNote } from '../../migrate/moved-status'
import { useWalkPublished } from '../../migrate/walk-published'
import { useLiveInPanel } from './who-place'
import { DRAFT_LOOK, FIX_SAVE_AND_PUBLISH, FIX_VERSION_BAR, FIX_VIEW_ON_CANVAS, LIVE_PANEL, NOTHING_LIVE, NO_APP_ASK, NO_APP_BODY, NO_APP_REASON, NO_CHANGE_YET, PUBLISH_ASK, SAVE_AND_ACTIVATE, SAVE_AND_PUBLISH, SAVE_ASK, SIMPLE_DRAFT_TOAST, draftAppsOf, isPublished, liveConfirmBody, offersLiveView, opensInDraftMode, publishToast, reachesSignIns, simpleSaveToast, useDraftModel } from './draft-model'
import { DraftModeChip, LiveVersionPopup, PublishedPanel, ViewEditActions } from './view-edit'
import { DEFAULT_FLIPS, adminFallback, defaultFlip, withFlip, type DefaultFlip } from './default-flip'
import { DefaultFlipNote } from './default-flip-note'
import { FLIP_IN_CARD, setCardFlip } from './flip-in-card-store'
import { CanvasViewPick, FirstPublishAsk, FixChip, LiveDraftSwitch, LiveViewTag, type CanvasView, type FirstStatus } from './draft-fix'
import { useDraftV3, type V3Calls } from './draft-v3'
import { GAPS_BY_PANEL, GAPS_LOUD, RULE_GAPS, RuleGapsContext, WHO_STARTS_EMPTY, gapForPanel, gapPart, gapsForCards, noteRefusedSave, policyGaps, type RuleGap } from './rule-gaps'
import { TEST_RULES_ONLY, TEST_SIGN_IN_GATE, testAvailability } from './test-availability'

/* Lazy, the way the trail loads its own.

   The walkthrough carries five animated figures and six thumbnails, and the
   overwhelming majority of arrivals at this screen are somebody who has taken
   it already — `boardTourSeen` short-circuits before any of it is fetched. */
const BoardTour = lazy(() => import('../../tour/BoardTour').then((m) => ({ default: m.BoardTour })))
/* The player is lazy for a stronger reason than the tour is: it exists to load
   a two-minute video, and the code that does it should not be in the bundle of
   somebody who never presses play. `DemoButton` is NOT lazy — it is a 28px
   control on the top row of every visit, and suspending that would flash. */
const DemoPlayer = lazy(() => import('../../tour/DemoPlayer').then((m) => ({ default: m.DemoPlayer })))

/* -----------------------------------------------------------------------------
   The board's host — state, and the two regions it feeds.

   Owns the draft (a history, so undo is one keystroke), the selection, the
   inspector's width and the rehearsal in flight. Everything the stage and the
   inspector do comes back here as a patch to the draft, which is the only way
   either of them changes anything.
   -------------------------------------------------------------------------- */

/* The bindings the sheet lists live in shortcuts.ts, filtered by edition and
   spelt for the platform. If a binding changes in the handler below and not
   there, the sheet lies — and a lying shortcut sheet is worse than none. */
const MAC = isMacPlatform()

/* Focus a control that is about to exist, or already does.

   Several edits here remove the control that had focus — deleting a card,
   closing the panel, the empty board giving way to the chain — and focus fell
   to <body>, where Backspace and the arrow keys act on the board. One frame
   for React to draw the new control, and a second try in case an animation
   or a closing dialog put focus somewhere else first. */
/* `force` retries even when focus is on something else — for a control that
   is still mounted and still focused after it did its job (the `+` that added
   the first rule), where waiting for <body> would wait forever. */
function focusSoon(find: () => HTMLElement | null, force = false) {
  const go = () => {
    const el = find()
    if (el && el.isConnected) el.focus({ preventScroll: false })
  }
  window.requestAnimationFrame(go)
  window.setTimeout(() => {
    const active = document.activeElement
    if (force || !active || active === document.body) go()
  }, 150)
}
const byId = (id: string) => () => document.getElementById(id)

/* Controls that take keys of their own. A rule shortcut never fires from inside
   one — Backspace in a picker is not "delete this rule". */
const OWNS_KEYS = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="combobox"], [role="listbox"], [role="menu"], [role="dialog"]'
/* Surfaces that are not the chain: the inspector, Check access's panels
   (which wear the inspector's chrome: the sign-in, a view), and their
   popovers (portalled, so not inside them). A rule shortcut pressed in any of
   them acts on a rule nobody there is looking at. */
const TEST_SURFACES = '.bb__insp, .sit-panel, .bx-apop'
/* Check access's panels: T, pressed in one of them, still closes Check
   access, as it did from the old test panel. */
const CHECK_PANELS = '.sit-panel'
/* Each Check access view's mark in the palette, as on its bar button. */
const VIEW_ICON: Record<CheckView, LucideIcon> = { past: PastIcon, people: Users, 'break-in': ShieldAlert }
/* Describe it's thread (V4 §4.1): its own track on the left, not the
   inspector's, and a surface a rule shortcut never reaches either — nor
   Guided setup's panel, wherever it stands. */
const DESCRIBE_SURFACE = '.bdsc, .bgs'
/* Guided setup's width, on the right (the inspector's track) as on the left. */
const GUIDED_W = 400

/* Before saving, as it last ran: what the checks said, what they read, and
   the rules they read — by reference, so an Undo pressed behind the page is
   noticed ("Changed since you opened this"). `turn-on` is a draft turned on
   from the walkthrough's review: Before turning on, on the board's draft. */
interface SaveGuard {
  kind: 'save' | 'turn-on'
  result: GuardResult | 'error'
  stamp: GuardStamp
  run: number
  intent: CommitIntent
  rules: Rule[]
  fallback: Rule | undefined
}

export function BoardBuilder({
  policyId,
  openTest,
  openPage,
  rule,
  arriveFix,
}: {
  policyId: string
  /** Arrive in Check access: the Policies row menu's, the page's Open policy. */
  openTest?: boolean
  /* What the route named (V4 §2.4-bis): the sign-in (`try`), People, Saved
     sign-ins or the Break-in test. Check access opens on the sign-in for
     every one while People and the Break-in test are hidden (test-mode.ts
     `PEOPLE_AND_BREAK_IN`); back, the two open their own view. */
  openPage?: BoardOpen
  /** Arrive with this rule selected, or the last row ('fallback'). */
  rule?: string
  /** Access checks' "Fix in policy ↗": a break-in card and its application, fixed in the draft on arrival (arrive-fix.ts). */
  arriveFix?: ArriveFix
}) {
  const guideMe = useShows('guideMe')
  /* The keys and the palette are doors too (builder-version.ts: "every piece is hidden where its door is"): ⌥↑ / ⌥↓
     move a rule only where the grip does, ⌘Z / ⇧⌘Z step only where the dock has Undo and Redo, and T opens Check
     access only where the bar has its button. `arrange` also keeps the Applications panel small (`appsSmall`). */
  const arrange = useShows('arrange')
  const showHistory = useShows('history')
  const showTesting = useShows('testing')
  const store = useBrand()
  /* The edition, which this surface ignored entirely.

     The trail gates eleven things on it; the board gated none, so Lite showed
     the palette, the publish gate and the whole Check/Impact apparatus that
     Lite exists to withhold — a demo of the paid tier, reachable from the Lite
     tenant by pressing one button on the policy bar. */
  const features = store.features
  const saved = store.policyById(policyId)
  const resolve = useNameLookup()

  /* Opens on the saved draft when there is one, not on the live rules. */
  const [hist, setHist] = useState<History>(() => historyOf(saved ? openForEditing(saved) : ({} as Policy)))
  const [selection, setSelection] = useState<Selection>(() =>
    rule === 'fallback' ? { kind: 'fallback' } : rule ? { kind: 'rule', id: rule, part: 'when' } : { kind: 'none' },
  )
  /* "Start from scratch" was pressed on the empty board.

     It used to insert a blank "New rule" and open it, so the first thing a
     scratch policy showed was a rule nobody had written, already Ready (owner,
     21 Sep 2026: "don't add the first rule — let the user add it; show the first
     and last node and make the hover state active so they know how"). It now
     only swaps the chooser for the canvas: the start node, the default card,
     and the one connector between them drawn in its hover state. The first rule
     is added from that `+`, like every rule after it.

     Sticky for the visit, so deleting or undoing back to no rules keeps the
     canvas rather than throwing the chooser back up mid-edit. */
  /* A new policy has answered this already, in the New policy slider, so it starts on the canvas. One opened with no
     form (`choose`) asks here instead, on the three cards: Use template, Use existing policy, Start from scratch. */
  const [scratch, setScratch] = useState(() => !!saved?.provisional && !saved.provisional.choose)
  /* Describe it (describe spec, §3): the panel is open in the inspector's
     slot. What it holds — the box, the reading, the answers and the choices —
     lives here for the visit, so the Describe it card reopens on them after
     an Undo takes the draft back to no rules. `session` is one opening of the
     panel: its writes are one history entry (describe-session.ts). The card
     ids are kept by what wrote them, so recomposing after an answer keeps each
     card and the board does not remount it. */
  const [describing, setDescribing] = useState(false)
  const [describeState, setDescribeState] = useState<DescribeState>(emptyDescribe)
  const describeIds = useRef<RuleIds>(new Map())
  /* The audience Describe it last wrote, so a Who saved from the start node's pane since is kept (factsToSave). */
  const threadAudience = useRef<Policy['audience'] | null>(null)
  const session = useRef<DescribeSession | null>(null)
  /* The thread as this opening found it: what the toast's Undo gives back
     with the board, so the two never disagree about what was written. */
  const openedWith = useRef<DescribeState | null>(null)
  /* The name Done gave in place of the product's "Untitled policy", and the
     one it replaced: taken back with the rules when an Undo returns the
     board to the chooser — only while the policy still carries it, so a
     name the admin typed since is theirs. */
  const describedName = useRef<{ from: string; to: string } | null>(null)
  const nameBack = (current: string) => {
    const n = describedName.current
    describedName.current = null
    return n && current === n.to ? n.from : current
  }
  /* The same for a template (29 Oct 2026): the names templates gave on this visit, and the name each history entry
     either side of an apply stands for, so Undo past a template gives "Untitled policy" back and Redo the template's
     again — only while the policy still carries a name the product gave (`productNamed`), so one typed since stays. */
  const templateGiven = useRef(new Set<string>())
  const templateNames = useRef(new WeakMap<Policy, string>())
  /* Every card id a reading has written on this visit (`describedDraft`). A
     rule not in it was added by hand, and a panel write never takes it away. */
  const describeWritten = useRef(new Set<string>())
  /* The thread each history entry stands for, with the policy's facts beside
     it (describe-session.ts, "Moving through the board's history"): the
     board's own Undo, Redo and Discard bring the thread along with the rules,
     so it never describes rules that are gone. */
  const threadMarks = useRef(new WeakMap<Policy, ThreadMark>())
  /* The facts as Describe it last left them: a move hands back only a fact
     the admin has not changed since. */
  const leftFacts = useRef<PolicyFacts | null>(saved ? factsOf(saved) : null)
  /* The thread and the facts as the policy was last saved: what Discard puts
     back with the rules — the name and applications a reading gave since go
     too, as the thread that gave them does. */
  const savedMark = useRef<ThreadMark>({ thread: emptyDescribe(), facts: saved ? factsOf(saved) : undefined })
  /* The thread as last drawn, and whether it is open, for a toast's Undo
     that runs seconds after the render that made it. */
  const describeNow = useRef(describeState)
  describeNow.current = describeState
  const describingNow = useRef(describing)
  describingNow.current = describing
  /* The cards the panel's last write added or changed, edged for 2 s (V4 §4.1). */
  const [fresh, setFresh] = useState<{ ids: string[]; n: number } | null>(null)
  useEffect(() => {
    if (!fresh) return
    const t = window.setTimeout(() => setFresh(null), 2000)
    return () => window.clearTimeout(t)
  }, [fresh])
  /* The words each card was written from, by rule id, until the next save. */
  const [sources, setSources] = useState<Record<string, string>>({})
  /* Read as text (describe spec, §7.2): open in the inspector's slot, and the
     rule whose sentence is under the pointer, ringed on the chain. */
  const [reading, setReading] = useState(false)
  const [readHover, setReadHover] = useState<string | null>(null)
  const readButton = useRef<HTMLSpanElement | null>(null)
  /* A card clicked while the panel is open, and the answer under the pointer. */
  const [describeFocus, setDescribeFocus] = useState<{ key: AnswerKey; n: number } | null>(null)
  const [tracing, setTracing] = useState<AnswerKey | null>(null)
  /* Describe it's held turn (sendDescribe), and the canvas cue while it plays. */
  const heldDescribe = useRef<DescribeState | null>(null)
  const [cooking, setCooking] = useState(false)
  /* Guided setup (GUIDED_SETUP; GuidedSetup.tsx, guided-setup.ts): where its panel stands — remembered per viewer —
     every action of this visit (its log, oldest first), and the action held from its plan until the panel's canvas
     beat writes it, as one history entry. `guidedApps` carries an Add rule on past the start node's checks before
     saving applications, when they open their page. */
  const [guidedSide, setGuidedSideNow] = useState<GuidedSide>(readGuidedSide)
  const setGuidedSide = (s: GuidedSide) => {
    setGuidedSideNow(s)
    writeGuidedSide(s)
  }
  const [guidedLog, setGuidedLog] = useState<GuidedEntry[]>([])
  /* The applications an Add rule chose ride on the board, unsaved until Save policy, like its rules: each history
     entry they hold is marked here with them and with the stored list they were chosen over (`over`). Undo, Redo
     and Discard move between entries, so the list moves with the rules and nothing is written to the stored policy
     before a save. A mark goes stale — and the stored list stands — once the stored list changes under it (a save,
     the start node's own Save applications). */
  const [pendingApps] = useState(() => new WeakMap<Policy, { apps: string[]; over: string[] }>())
  /* The entries Discard left as the present: the edits under one are no longer on the board. */
  const [discards] = useState(() => new WeakSet<Policy>())
  const guidedHeld = useRef<GuidedEntry | null>(null)
  const guidedSeq = useRef(0)
  const guidedApps = useRef<((ids: string[]) => void) | null>(null)
  const appsGuard = useAppsGuard()
  /* The last policy handed to the history, and the history as last rendered —
     both for Undo on a removal toast, which acts seconds after the removal. */
  const lastCommitted = useRef<Policy | null>(null)
  const histNow = useRef(hist)
  useEffect(() => {
    histNow.current = hist
  }, [hist])
  /* Whether this builder is still on screen. The toast outlives it by up to six
     seconds, and an Undo pressed from another page has nothing to restore. */
  const alive = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  /* Check access — test mode, the Sign-in tests page's experience inside the
     policy (owner, 1 Oct 2026; PolicyCheck.tsx). Seeded from the route: the
     row menu's and the page's Open policy land here with it on. */
  const [testing, setTesting] = useState(!!openTest && !BUILDER_CHECK_PANEL)
  /* Check access v1 (check-basic.ts `BUILDER_CHECK_PANEL`, Design only; spec 6 Dec 2026, §1): the bar's Check access
     opens a form in the one right panel, and Run shows the result in it. The canvas run above is never set then (no
     `testOn`); a route that arrives in Check access opens this panel instead. Its form is kept for the life of the
     builder (`basicKept`), and which body it shows quiets the bar's Save while Run is the orange. */
  const [basicOpen, setBasicOpen] = useState(!!openTest && BUILDER_CHECK_PANEL)
  const basicKept = useRef<BasicKept | null>(null)
  const [basicView, setBasicView] = useState<'form' | 'result'>('form')
  /* Test sign-in on the board (check-basic.ts `CHECK_ON_BOARD`, Design only, 7 Dec 2026): where BoardCheck is — the
     popup, the run over the board, the result on the right — and whether its run stands over the board. */
  const [boardCheck, setBoardCheck] = useState<{ phase: BoardCheckPhase; over: boolean }>({ phase: 'form', over: false })
  const onBoardPhase = useCallback((phase: BoardCheckPhase, over: boolean) => {
    setBoardCheck((was) => (was.phase === phase && was.over === over ? was : { phase, over }))
    setBasicView(phase === 'form' ? 'form' : 'result')
  }, [])
  const testButton = useRef<HTMLSpanElement | null>(null)
  /* Which panel it has open beside its canvas — the sign-in, or a view from
     the bar — and at which of its two widths. Here, not in PolicyCheck: the
     region's right-hand track and the bar's buttons follow them. Shut on
     arrival, as the page's is; a route that names a view opens it, while
     that view is offered. */
  const [checkPanel, setCheckPanel] = useState<CheckPanel | null>(() => {
    if (!openTest) return null
    /* The page's link to Saved sign-ins, inside a policy: its saved ones, in the panel. */
    if (SAVED_SIGN_INS && openPage === 'saved') return 'saved'
    if (PEOPLE_AND_BREAK_IN && (openPage === 'person' || openPage === 'break-in')) return openPage === 'person' ? 'people' : 'break-in'
    return null
  })
  const [checkWide, setCheckWide] = useState(true)
  /* What Check access would lose as it shuts — its run, its sign-in, its
     zoom — kept for the life of the builder, so opening it again shows the
     run where it was. */
  const checkKept = useRef<CheckKept | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  /* The last row under the pointer — Describe it bolds its answer, as a rule card's. */
  const [hoverLast, setHoverLast] = useState(false)
  /* A moved policy's old-policies panel lights the rules each old policy became (owner, 6 Nov 2026): on hover, and
     while one is selected, whose rules also open. */
  const [movedHover, setMovedHover] = useState<string[] | null>(null)
  /* The attribute under the pointer in the opened old policy (owner, 12 Nov 2026): the conditions it became light up. */
  const [condLink, setCondLink] = useState<string | null>(null)
  const [movedPicked, setMovedPicked] = useState<string[] | null>(null)
  const [review, setReview] = useState(false)
  /* The checks before saving (guard.ts): running, and the page they opened. */
  const [checking, setChecking] = useState(false)
  const [guard, setGuard] = useState<SaveGuard | null>(null)
  const [guardOpen, setGuardOpen] = useState(false)
  /* A rule shown on the chain from that page, behind it. */
  const [flash, setFlash] = useState<{ id: string; key: number } | null>(null)
  /* The rules a fix from Access checks added this visit: their cards say New (conflict-fix.ts, 6 Oct 2026). */
  const [fixedNew, setFixedNew] = useState<string[]>([])
  /* Every fix of that run, in the Fixes panel (FixesPanel.tsx, 7 Oct 2026): the list for this visit, and whether it is open. */
  const [fixList, setFixList] = useState<FixItem[] | null>(null)
  const [fixesOpen, setFixesOpen] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  /* The Draft model switch (draft-model.ts, Design only). Fix: which copy the canvas shows, Compare, and the ask before
     a save reaches live sign-ins. */
  /* V3 is Fix plus publishing as numbered versions, review and roll back (draft-v3.tsx, policy-versions.ts). */
  const draftModel = useDraftModel()
  const v3 = draftModel === 'v3'
  /* "View and edit" (view-edit.tsx, rollout.ts `viewEdit`): Fix with a mode. It keeps Fix's saves and its read-only
     published canvas, and puts Edit in front of them. */
  /* "Simple" (rollout.ts `simpleDraft`) is View and edit with two saves: Save draft, and Save policy, which makes the
     policy active (inactive while it has no application). Everything View and edit does, Simple does, but its words. */
  const simple = draftModel === 'simple'
  const LIVE_IN_PANEL = useLiveInPanel()
  const viewEdit = draftModel === 'view' || simple
  const fix = draftModel === 'fix' || v3 || viewEdit
  /* Fix's Live / Draft on the canvas, not the bar, and no change pill beside the status (rollout.ts `fixViewOnCanvas`).
     Fix only: V3 keeps its bar switch and its version chip. */
  const viewOnCanvas = FIX_VIEW_ON_CANVAS && draftModel === 'fix'
  /* Fix's save by its name, everywhere it is named (rollout.ts `saveAndPublish`); undefined keeps each place's own word.
     Simple's is "Save and activate" (owner, 25 Nov 2026), in the bar, ⌘↵, the shortcuts, the checks page and the ask. */
  const fixSaveLabel = simple ? SAVE_AND_ACTIVATE : FIX_SAVE_AND_PUBLISH && (draftModel === 'fix' || draftModel === 'view') ? SAVE_AND_PUBLISH : undefined
  /* What the main save asks the store for: Simple's ends active where it can (policy-draft.ts `committed`). */
  const saveIntent: CommitIntent = simple ? 'activate' : 'keep-off'
  /* Draft mode, entered by Edit only (owner, 24 Nov 2026: "Only the Edit button"). Every door opens the view; a new
     policy, with nothing to view, starts in draft mode (`inEdit`, below). On Design a draft never published opens in
     draft mode too, and Active and the other published policies in the view (draft-model.ts `opensInDraftMode`). */
  const [editMode, setEditMode] = useState(() => opensInDraftMode(saved) || (store.screen.name === 'board' && !!store.screen.edit))
  /* Show published policy, in draft mode: the live version in the right-hand panel. */
  const [pubOpen, setPubOpen] = useState(false)
  /* "Nothing else matched" just turned with the first rule or the last (default-flip.ts): its note, until put away. */
  const [flipNote, setFlipNote] = useState<{ flip: DefaultFlip; stamp: number } | null>(null)
  /* In the default's own card, not a note in the corner (rollout `flipInCard`): handed over through flip-in-card's
     store. Allow instead reads the draft of the moment, so it goes through a ref. */
  const allowRef = useRef<() => void>(() => {})
  useEffect(() => {
    if (!FLIP_IN_CARD) return
    setCardFlip(flipNote ? { ...flipNote, onAllow: () => allowRef.current(), onClose: () => setFlipNote(null) } : null)
    return () => setCardFlip(null)
  }, [flipNote])
  /* Fix's bar follows the version on screen (rollout.ts `versionBar`). It reads the canvas chip, so it comes with it. */
  const byVersion = FIX_VERSION_BAR && viewOnCanvas
  const [canvasView, setCanvasView] = useState<CanvasView>('draft')
  const [liveAsk, setLiveAsk] = useState(false)
  /* Simple: Activate policy with no application asks once, then saves it inactive. */
  const [noAppAsk, setNoAppAsk] = useState(false)
  /* A save that is done takes the admin back to the list it came from, its toast with it (rollout.ts `backAfterSave`;
     owner, 25 Nov 2026: "don't let the user stay in the details page, redirect to its main page with a toast"). Set by
     Save draft and the main save; acted on once the board reads saved, so the leave guard has nothing to ask. */
  const [leaveSaved, setLeaveSaved] = useState(false)
  /* A first publish asks the status it starts with (draft-fix.tsx `FirstPublishAsk`). */
  const [firstAsk, setFirstAsk] = useState(false)
  const [firstAs, setFirstAs] = useState<FirstStatus>('active')
  const [cmd, setCmd] = useState(false)
  const [keys, setKeys] = useState(false)
  /* The template catalogue, offered from the empty board.

     It used to be a page you met BEFORE the policy existed — you browsed
     templates, chose one, and only then were asked what the policy was called.
     Here the policy is already real, so taking a template is an ordinary edit:
     it goes through `commitDraft` like every other one, undo puts it back, and
     nothing is saved until you publish. */
  const [picking, setPicking] = useState(false)
  /* The other direction: this policy saved as a template (the bar's ⋯). */
  const saveTemplate = useSaveAsTemplate()
  /* Copy from a policy or Use a template, open as a slider (RulePicker.tsx). It writes through `commitDraft` too. */
  const [pickFrom, setPickFrom] = useState<PickFrom | null>(null)
  /* The store's cards, centred or in a slider, or the list (bar-tools.ts `PICKER_LOOK`). */
  const cardLook = PICKER_LOOK !== 'list'
  /* The gallery's own door: open as Use existing policy, or as templates. */
  const [galleryPolicies, setGalleryPolicies] = useState(false)
  const openPicker = (from: PickFrom) => {
    if (!cardLook) return setPickFrom(from)
    setGalleryPolicies(from === 'policy')
    setPicking(true)
  }
  /* Turn on, on the toast after a first save (29 Oct 2026): pressed, it counts up and the status pill asks for the
     switch (`turnOnAsk` to StatusControl). `turnOnOffered` is when that toast went up; leaving the board inside its life
     takes the toast with it, because its button asks through the pill and the pill is gone with the board. */
  const [turnOnAsk, setTurnOnAsk] = useState(0)
  const turnOnOffered = useRef(0)
  const dismissToast = store.dismissToast
  useEffect(
    () => () => {
      if (Date.now() - turnOnOffered.current < toastDuration(true)) dismissToast()
    },
    [dismissToast],
  )
  /* The guided demo — see src/brand/tour/board-tour.ts. */
  const [tour, setTour] = useState(false)
  /* And the recording, which is NOT inside the tour.

     It is reachable from the bar whether or not a walkthrough is running, and
     it has to outlive one — closing the player must put you back on the step
     you were reading, not end the tour. Owning it here is what makes both
     true. */
  const [demo, setDemo] = useState(false)
  const [inspOpen, setInspOpen] = useState(true)
  /* The inspector's width, dragged rather than fixed.

     400px was chosen for the condition rows and it is right for them and wrong
     for everything else — a long rule name, a chain of four methods, a group of
     six conditions all want more, and a stage you are arranging wants less.
     The number was never going to suit both regions at once, so it stops being
     a constant and becomes a handle. */
  /* 560, and the number follows the row rather than the other way round.

     A condition is a joiner, an attribute, an operator, a value and a delete on
     ONE line. Measured, that wants about 510px INSIDE the block — the container
     query is on the content box, so the block's own 12px padding comes off
     first — which makes a 560px panel. At 480 the attribute picker elides to
     "Group M…" and the operator to "not in z…", which is a row nobody can read
     and therefore not a row worth keeping on one line.

     The old 400 was chosen when a condition was a run of chips that wrapped
     anyway, so no width had ever been right. Below the breakpoint the row folds
     to two deliberate lines instead of crushing — that is what the named grid
     areas at the foot of board.css are for. The grip moves it 320 to 720, and
     closing the panel gives the canvas the whole region. */
  const [inspW, setInspW] = useState(600)
  /* How much of itself every card shows, and the per-card exceptions.

     Two pieces of state rather than one, because they answer different
     questions. `density` is the chain-wide default — "show me the order" or
     "show me the rules" — and it is what the toolbar switch sets. `folds` holds
     the cards somebody has since opened or closed by hand, keyed by rule id so
     an override survives a reorder, a rename and an undo.

     Flipping the switch CLEARS the overrides, deliberately. The alternative is
     a chain where "Detailed" leaves three rules folded because of clicks made
     several minutes ago, and no way to say "all of them" except by finding and
     unfolding each one. A chain-wide control that cannot actually reach the
     whole chain is not worth having. */
  /* Outline, not detailed.

     The first question a policy answers is what order it decides in, and the
     chain is the only surface that shows it. Opening every card fully meant a
     four-rule policy did not fit on a screen — so the thing the canvas exists
     to show was the thing you had to scroll to see, and the conditions, which
     the panel edits properly anyway, were what filled the space.

     Unfolding is one click on a card, or one on the toolbar for all of them. */
  /* A migrated draft opens with every card open (owner, 9 Nov 2026: "make things open"): it is there to be read and compared. */
  const [density, setDensity] = useState<'outline' | 'detailed'>(() => (saved?.movedFrom?.length ? 'detailed' : 'outline'))
  const [folds, setFolds] = useState<Record<string, boolean>>({})
  /* Hovering an old policy opens the rules it became, so they can be read and used at once (owner, 10 Nov 2026). */
  const expandedOf = (ruleId: string) => !!movedHover?.includes(ruleId) || (folds[ruleId] ?? density === 'detailed')
  /* `openOnly` and `toggleExpand` are below, where `draft` exists: closing the
     others means naming them. */
  const setChainDensity = (d: 'outline' | 'detailed') => {
    setDensity(d)
    setFolds({})
  }
  /* On only while the grip is held.

     The panel's width is written straight to the DOM during a drag, and the
     things that offset by it — both right-hand toolbars — are transitioned so they glide when the panel opens. That transition is
     wrong mid-drag: it makes them trail the edge you are dragging by a quarter
     of a second. The class turns it off for exactly as long as the drag lasts. */
  const [gripping, setGripping] = useState(false)
  const shell = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ x: number; w: number; at: number } | null>(null)

  /* Written to the DOM during the drag, committed to state on release.

     `setInspW` per pointermove re-rendered this component, the board and every
     card on it, sixty times a second, to change one width — the same trap the
     pan was in before it moved to a ref. The custom property is all the layout
     needs, so the drag writes that and React hears about it once, at the end. */
  /* The inspector's alone: Check access's panels have the page's two widths
     and their own button between them, and no grip. */
  const setW = useCallback((w: number) => {
    const next = Math.max(480, Math.min(600, w))
    shell.current?.style.setProperty('--bb-insp', `${next}px`)
    return next
  }, [])

  /* The two ends the panel's own button steps between, and the test that says
     which end you are at.

     600 is the widest the panel goes ("this size looks good as a max"). The
     narrow end is 480, the least `setW` allows: it was 380, under the 430px
     container query, but `setW` has clamped to 480–600 since 23 Oct 2026, so a
     press toward 380 landed on 480, `wide` was always true and the button could
     only ever say Narrow. The button is hidden (bar-tools.ts
     `PANEL_WIDTH_BUTTON`); this keeps it working for the day it comes back.

     `> NARROW` rather than `=== WIDE`, because the grip can leave the width
     anywhere in 480–600 and the button still has to know which way to go. */
  const NARROW = 480
  const wide = inspW > NARROW

  const onGrab = useCallback(
    (e: React.PointerEvent) => {
      drag.current = { x: e.clientX, w: inspW, at: inspW }
      setGripping(true)
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    [inspW],
  )

  const onDrag = useCallback(
    (e: React.PointerEvent) => {
      const d = drag.current
      if (!d) return
      /* Dragging left widens: the handle is on the panel's left edge, so the
         panel grows as the pointer moves away from it. Clamped rather than
         free — under 320 the condition rows stack and stop being rows, and over
         720 the stage is no longer the thing you are working on. */
      d.at = setW(d.w + (d.x - e.clientX))
    },
    [setW],
  )

  const onDrop = useCallback((e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    setGripping(false)
    e.currentTarget.releasePointerCapture(e.pointerId)
    if (d) setInspW(d.at)
  }, [])

  /* A new history only for ANOTHER policy than the one it was opened on — a
     route from one board to the next, which keeps this builder mounted.

     It ran on mount as well, rebuilding the history `useState` had just built,
     which did nothing until something was committed in the same pass: a fix
     brought from Access checks (`arriveFix`, below) is, and StrictMode's
     second run of this effect put the clean draft back over it — the toast
     said "Rule added" over a board with no rule added. The id the history
     was opened for is kept, so the mount and StrictMode's rerun both leave it
     alone. */
  const histFor = useRef(saved?.id)
  useEffect(() => {
    if (histFor.current === saved?.id) return
    histFor.current = saved?.id
    if (saved) setHist(historyOf(openForEditing(saved)))
    /* "View and edit": another policy opens in its view, as every door does, or in draft mode if it is a draft. */
    setEditMode(opensInDraftMode(saved))
    setPubOpen(false)
  }, [saved?.id])


  /* The rules come from the draft; the policy's standing facts — its name and
     applications — come from the store. The bar renames in place and the start
     node's pane assigns applications, and both save straight to the policy, so
     the draft's own copies go stale the moment either is used. Overlaid here,
     every reader of `draft` (the bar, the start node, Review, and `committed`
     when it spreads the draft into the store) sees the saved facts, and
     publishing can never write an old name or app list back over a new one. */
  const present = hist.present
  /* Who is a rule's question only (owner, 14 Oct 2026): a new rule starts empty, which reads as Everyone. */
  /* Its Then starts unanswered where `ruleGaps` is on: the Allow a blank holds is a default, not a choice (rule-gaps.ts). */
  /* And its Who, where `whoStartsEmpty` shows: no group is assumed, the admin says who it is for. */
  const newRule = (): Rule => (RULE_GAPS ? { ...blankRule(), outcomeOpen: true, ...(WHO_STARTS_EMPTY ? { whoOpen: true as const } : null) } : blankRule())
  /* A post sign-in policy's links are a standing fact too: they are made from
     the applications' pages while the board may be open, so the stored ones
     are read here and a save never writes old links back. */
  /* A copy's mark is one of them (23 Oct 2026): a rename takes it off the stored policy (store.tsx `keepsCopyMark`),
     and the bar's highlight and the canvas's copy note read the draft, so it is overlaid even when it is gone. */
  /* "View and edit": the applications join the draft (owner, 24 Nov 2026), so the draft's own list stands and is
     never overlaid. The view draws the stored one (`viewShown`, below). A published policy's name joins it the same
     way; a policy never published has nothing live to keep apart, and its name is saved as it always was. */
  const draftHoldsName = viewEdit && !!saved && !isPostSignIn(saved) && saved.status !== 'draft' && !saved.provisional
  const facts = useMemo(
    () =>
      saved
        ? {
            ...(draftHoldsName ? null : { name: saved.name }),
            ...(viewEdit && !isPostSignIn(saved) ? null : { appIds: saved.appIds }),
            audience: saved.audience,
            copiedFrom: saved.copiedFrom,
            ...(saved.session ? { session: saved.session } : null),
          }
        : null,
    [saved, viewEdit, draftHoldsName],
  )
  /* Guided setup's applications, while a history entry holds a list the stored policy does not (`pendingApps`). */
  const pendingOn = (p: Policy, stored: Policy | undefined): string[] | null => {
    /* Not in "View and edit", where the draft holds its applications itself (`present.appIds`). */
    if (!GUIDED_SETUP || !stored || viewEdit) return null
    const m = pendingApps.get(p)
    return m && sameSet(m.over, stored.appIds) && !sameSet(m.apps, stored.appIds) ? m.apps : null
  }
  const pending = pendingOn(present, saved)
  const draft = useMemo(() => (facts ? { ...present, ...facts, ...(pending ? { appIds: pending } : null) } : present), [present, facts, pending])
  /* The same board builds a post sign-in policy (owner, 13 Oct 2026: "use the
     same sign-in builder for post sign-in as well"; post-board.ts). It has no
     sign-in to read, so Check access, Past sign-ins, Describe it, the
     template chooser and the checks before saving stay off for it. */
  const post = isPostSignIn(draft)
  /* Came from an application's page (`from`), outside a post sign-in policy, whose applications are linked from each
     application's page anyway: the application is that one, and the top of the chain is locked (`APP_FLOW_LOCK`). */
  const appLocked = APP_FLOW_LOCK && !post && store.screen.name === 'board' && !!store.screen.from?.appId
  /* Save as template, from the bar's ⋯ (owner, 27 Oct 2026). The template is what the canvas holds, so the policy it is
     made from carries the rules on screen — edits not yet saved included — and no saved draft under them. Offered for a
     sign-in policy with a rule on the canvas (`canSaveAsTemplate`). */
  const onCanvas: Policy = { ...draft, pendingDraft: undefined }
  const templateFromCanvas = BAR_TEMPLATE && canSaveAsTemplate(onCanvas)
  /* Marked already: the ⋯ takes it off, as the Policies row does (rollout.ts `builderTemplateToggle`). */
  const templateMarked = BAR_TEMPLATE && TEMPLATE_TOGGLE && saveTemplate.marked(draft.id)
  /* Nothing on the canvas to hand on yet, no rule or a rule not finished: the ⋯ row is greyed with why
     (status-options.ts `templateHold`, rollout.ts `templateNeedsRules`). */
  const templateWait = templateFromCanvas && !templateMarked ? templateHold(onCanvas, post) : null
  /* The note goes once what it describes is gone: an Undo took the turn back, or the admin changed the default by hand. */
  const flipHolds = !flipNote || (flipNote.flip === 'to-deny' ? draft.fallback?.setBy === 'auto' : draft.fallback?.decision !== 'deny')
  useEffect(() => {
    if (!flipHolds) setFlipNote(null)
  }, [flipHolds])
  /* Not for a post sign-in policy, like the template doors beside it. */
  /* Only once the tenant has a policy of its own to reuse (owner, 2 Nov 2026: "if no policy exists or only Global is
     present, hide this … let the user add their first policy, then add this option"). The Global Default alone does not
     count; it is still offered, last, once the card is there. */
  const copyOffered = COPY_RULES && !post && copySources(store.policies, draft).some((p) => !p.isSystem)
  /* A save or a Turn on refused for a rule or the last row with no action:
     the reason stands under that card's Then until it is answered, and moves
     to the next one left (post-board.ts `issueTarget`). */
  const [attempted, setAttempted] = useState(false)
  /* Save rule (owner, 18 Nov 2026, phase 1 tester build: "keep the rules unsaved until I press Save rule, that will
     call the API and then call the rule complete"). Each rule as last saved, by id; a rule with no entry, or one that
     differs from it, is Unsaved on its card. The rules the builder opens with count as saved. */
  const [savedRules, setSavedRules] = useState<Record<string, string>>(() => Object.fromEntries(draft.rules.map((r) => [r.id, JSON.stringify(r)])))
  const [savingRule, setSavingRule] = useState<string | null>(null)
  const unsavedIds = useMemo(
    () => (RULE_SAVE ? draft.rules.filter((r) => savedRules[r.id] !== JSON.stringify(r)).map((r) => r.id) : []),
    [draft.rules, savedRules],
  )
  /* A policy save stores its rules too, so their cards stop reading Unsaved (rollout.ts `rulesSaveWithPolicy`; noticed
     25 Nov 2026: the tag stayed on every card after Save and publish). Publish clears them all, since it refuses while
     any rule has an empty part; Save draft clears only the rules with none, so an unfinished rule still reads Unsaved. */
  const markRulesSaved = (rules: readonly Rule[]) => {
    /* The last row goes with them, when it has no empty part. */
    if (RULES_SAVE_WITH_POLICY && FALLBACK_SAVES_RULE && !gaps.some((g) => g.at === 'fallback')) setSavedFallback(JSON.stringify(draft.fallback ?? null))
    if (!RULES_SAVE_WITH_POLICY || rules.length === 0) return
    setSavedRules((all) => ({ ...all, ...Object.fromEntries(rules.map((r) => [r.id, JSON.stringify(r)])) }))
  }
  /* "Nothing else matched" saves as a rule too (rollout.ts `fallbackSavesRule`; owner, 25 Nov 2026: pressing its Save
     rule opened the make-active ask, because it saved the whole policy). As last saved, keyed 'fallback' as rule-gaps
     names it; unsaved when the board's differs. */
  const [savedFallback, setSavedFallback] = useState<string>(() => JSON.stringify(draft.fallback ?? null))
  const fallbackUnsaved = !!draft.fallback && savedFallback !== JSON.stringify(draft.fallback)
  const saveFallbackRule = () => {
    const f = draft.fallback
    if (!f || savingRule) return
    const left = gaps.filter((g) => g.at === 'fallback')
    if (left.length > 0) return refuseGaps(left)
    setSavingRule('fallback')
    window.setTimeout(() => {
      setSavedFallback(JSON.stringify(f))
      setSavingRule(null)
      store.showToast(`${f.name.trim() || 'Nothing else matched'} saved`)
      if (RULE_SAVE_FOCUS && !RULE_SAVE_ONLY && simple && !post) saveRuleToPolicy()
      if (RULE_SAVE_FOCUS) closeAfterRuleSave(byId('bb-terminal-title'))
    }, RULE_SAVE_MS)
  }
  const saveRule = (id: string) => {
    const r = draft.rules.find((x) => x.id === id)
    if (!r || savingRule) return
    /* A rule with an empty part is not saved: the reasons go under its fields (rule-gaps.ts). */
    const left = gaps.filter((g) => g.at === id)
    if (left.length > 0) return refuseGaps(left)
    setSavingRule(id)
    /* The call to the API: a short wait the admin can see, then the rule is stored as it is now. */
    window.setTimeout(() => {
      setSavedRules((all) => ({ ...all, [id]: JSON.stringify(r) }))
      setSavingRule(null)
      store.showToast(`${r.name.trim() || 'Rule'} saved`)
      if (RULE_SAVE_FOCUS && !RULE_SAVE_ONLY && simple && !post) saveRuleToPolicy()
      if (RULE_SAVE_FOCUS) closeAfterRuleSave(byId(`bb-rule-${id}-title`))
    }, RULE_SAVE_MS)
  }
  /* Simple, after Save rule (rollout.ts `ruleSaveFocus`): an Inactive policy has one version, so the rules go onto the
     policy itself; any other policy keeps them as its draft, the head says Draft and Activate policy puts it live. */
  const saveRuleToPolicy = () => saveDraft({ stay: true })
  /* Save rule ends the edit: the panel slides away and focus lands on the card it saved, as its close button does. */
  const closeAfterRuleSave = (card: () => HTMLElement | null) => {
    setInspOpen(false)
    focusSoon(card)
  }
  /* What the rules still leave empty (rule-gaps.ts, every line): a post sign-in rule's name, who and conditions too,
     its missing action having a refusal of its own, below. Said under their fields only for the rules a refused save
     was about (`gapsTried`, by rule): Save rule tries one rule, Save policy every rule left at that press, and a rule
     added afterwards is not said until a save includes it (23 Nov 2026 audit). A rule leaves the set once answered. */
  const gaps = useMemo(() => (RULE_GAPS ? policyGaps(draft, post) : []), [draft, post])
  const [gapsTried, setGapsTried] = useState<ReadonlySet<string>>(NO_TRIED)
  useEffect(() => {
    if (gapsTried.size === 0) return
    const still = new Set([...gapsTried].filter((at) => gaps.some((g) => g.at === at)))
    if (still.size !== gapsTried.size) setGapsTried(still.size === 0 ? NO_TRIED : still)
  }, [gapsTried, gaps])
  const shownGaps = useMemo(() => (gapsTried.size === 0 ? NO_GAPS : gaps.filter((g) => gapsTried.has(g.at))), [gapsTried, gaps])
  const issue = useMemo(() => (post ? issueTarget(draft) : null), [post, draft])
  const refusal: Refusal | null = attempted ? issue : null
  useEffect(() => {
    if (attempted && !issue) setAttempted(false)
  }, [attempted, issue])
  /* A route to another policy's board keeps this builder mounted: it starts
     with no reason standing. */
  const boardOf = saved?.id
  useEffect(() => {
    setAttempted(false)
    setGapsTried(NO_TRIED)
  }, [boardOf])
  const refusalAt = refusal?.at
  const refusalText = refusal?.text
  const postBoard = useMemo<PostBoard>(
    () => ({ on: post, refusal: refusalAt && refusalText ? { at: refusalAt, text: refusalText } : null }),
    [post, refusalAt, refusalText],
  )
  /* ONE CARD OPEN AT A TIME, and selecting a card opens it (owner, 23 Sep 2026:
     "when I select any rule card it should expand, and one card can expand at a
     time — so if I want to expand another card, the current expanded one should
     collapse. Expand all and collapse all is perfect, no need to change
     anything").

     Two things follow from the chain being a chain. Reading a policy is reading
     an ORDER, and a card open at its full height is most of a screen — three of
     them open at once and the order is something you scroll for. And the card
     you are editing is the one the panel is already showing, so a second card
     standing open is a rule nobody is looking at taking the room.

     `openOnly` writes an explicit entry for EVERY card, not just the one it
     opens, because `expandedOf` falls back to the chain-wide density — after
     "Expand all" an absent entry still means open, so the others have to be
     told. Which is also why "Expand all" and "Collapse all" are untouched: they
     set the density and clear the overrides, so they still reach the whole
     chain in one press. The accordion is what a card's OWN click does.

     The fallback at the foot of the chain is a card like any other here. */
  const cardIds = () => [...draft.rules.map((r) => r.id), 'fallback']
  /* `[id]: true` LAST, and outside the sweep. A rule that was just inserted is
     selected in the same tick it is committed (see `insert`), so `draft` here
     is still the list without it: sweeping `cardIds()` alone would close every
     card and never open the new one, which is how a rule you had just added
     arrived folded (owner, 23 Sep 2026: "when I add a new rule, or add my
     first, the card is still collapsed — fix that"). Written this way the id
     asked for is opened whether or not the chain has caught up with it. */
  const openOnly = (id: string) =>
    setFolds({ ...Object.fromEntries(cardIds().map((k) => [k, false])), [id]: true })
  /* Closing is only ever about the card you pressed; opening closes the rest. */
  const pickMoved = (ids: string[] | null) => {
    setMovedPicked(ids)
    if (!ids?.length) return
    setFolds({ ...Object.fromEntries(cardIds().map((k) => [k, false])), ...Object.fromEntries(ids.map((k) => [k, true])) })
    const first = ids.find((k) => k !== 'fallback')
    const at = first ? draft.rules.findIndex((r) => r.id === first) : -1
    if (at >= 0) requestAnimationFrame(() => document.querySelector<HTMLElement>(`.bb__card[data-index="${at}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }
  /* ...and the first of them slides into view. */
  useEffect(() => {
    const first = movedHover?.find((k) => k !== 'fallback')
    if (!first) return
    const at = draft.rules.findIndex((r) => r.id === first)
    if (at >= 0) requestAnimationFrame(() => document.querySelector<HTMLElement>(`.bb__card[data-index="${at}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movedHover])
  const toggleExpand = (ruleId: string) =>
    expandedOf(ruleId) ? setFolds((f) => ({ ...f, [ruleId]: false })) : openOnly(ruleId)
  /* "Start from scratch" is a step Undo can take back (review, 21 Sep 2026). It
     commits nothing — the chain is simply empty — so with no history to walk
     the toolbar Undo used to sit disabled and the template catalogue was gone
     for the rest of the visit. The old scratch inserted a rule, and one Undo
     brought the chooser back; this keeps that way home. */
  const backToChooser = scratch && !saved?.provisional && present.rules.length === 0 && !canUndo(hist)
  /* Through `moveHistory` (below), which brings Describe it's thread along. */
  const undoStep = () => (backToChooser ? setScratch(false) : moveHistory(undo(histNow.current)))
  const redoStep = () => moveHistory(redo(histNow.current))

  /* The store's one env (sim-env.ts), shared with every other surface that
     evaluates, so the board and the gauntlet name things the same way. */
  const env = useSimEnv()

  /* Only an app access policy decides sign-ins, so only one can be tried. And only from the version that shows
     Check access (V3): before it, T, the palette and a route that arrives in Check access (the Policies row menu,
     Access checks' Open policy) all open the builder on its chain, as the bar has no button to close it with. */
  /* Check access v1 (`BUILDER_CHECK_PANEL`) shows the button at every version, and never the canvas run. */
  const canTest = features.trySignIn && draft.type === 'App Access' && (showTesting || BUILDER_CHECK_PANEL)
  const testOn = testing && canTest && !!saved && !BUILDER_CHECK_PANEL
  /* When Test sign-in may run (test-availability.ts, rollout `testSignInGate`, Design only): every rule whole and saved
     first. The reason, or null when it may run: the bar's button is disabled with it as its title, T does nothing, and
     an open test closes the moment it stops holding (a rule being edited). */
  const testOff = useMemo(() => {
    if (!TEST_SIGN_IN_GATE) return null
    const numsOf = (ids: readonly string[]) => [...new Set(ids)].map((id) => draft.rules.findIndex((r) => r.id === id) + 1).filter((n) => n > 0)
    const found = policyGaps(draft, post)
    const a = testAvailability({
      canTest,
      ruleCount: draft.rules.length,
      gapRules: numsOf(found.map((g) => g.at).filter((at) => at !== 'fallback')),
      fallbackGap: found.some((g) => g.at === 'fallback'),
      unsavedRules: numsOf(unsavedIds),
      fallbackUnsaved: FALLBACK_SAVES_RULE && fallbackUnsaved && !TEST_RULES_ONLY,
    })
    return a.on ? null : a.reason
  }, [draft, post, canTest, unsavedIds, fallbackUnsaved])
  /* The commit that opens or closes test mode switches the grid's columns
     without their transition (`.bb.is-snap`), so the canvas that takes the
     middle track has its final width at once — and the board hidden under
     Check access is never seen to move (review, 29 Sep 2026: three moves and
     a sliding marker). Dropped two frames later, when nothing is changing
     width any more. */
  /* Describe it's left track switches the same way (V4 §4.1): the panel's
     own slide-in is the motion, and the canvas refits once beside it. */
  const describeOpen = describing && !testOn
  /* Check access v1's panel, in the right-hand column: it gives the column up to Describe it, which closes it. */
  const basicOn = BUILDER_CHECK_PANEL && basicOpen && canTest && !describeOpen
  /* Test sign-in on the board, Design only: the canvas reads, and the bar is the test's (TEST_MODE_CANVAS). */
  const testRead = TEST_MODE_CANVAS && basicOn
  const runLine = useRunLine()
  /* On the board (Design only): the run stands over the middle track, the board hidden under it as it was left. No right
     panel with the popup up; the right track is kept from the run's first frame, so the cards never shift sideways when
     the result slides into it. */
  const boardRun = CHECK_ON_BOARD && basicOn && boardCheck.over
  /* The test's slider is up from the first press: the form, the running state and the result are one panel. */
  const basicPanel = basicOn
  useEffect(() => {
    if (!basicOn) setBoardCheck((was) => (was.phase === 'form' && !was.over ? was : { phase: 'form', over: false }))
  }, [basicOn])
  /* Guided setup stands left, right, or left beside the rule panel. Left or right, the canvas is its output and the
     rule panel is closed; beside, the rule panel is open and the canvas can be edited as ever (guided-setup.css). */
  const guidedOpen = GUIDED_SETUP && describeOpen
  /* A moved policy (owner, 6 Nov 2026): its old policies docked left, unless Guided setup or Check access has the room; Publish in the bar while it is a draft. */
  const [oldShut, setOldShut] = useState(false)
  const walkPublished = useWalkPublished()
  /* The old policies panel is the Migrated policies' (owner, 10 Nov 2026): once published, a policy is a new one and the panel goes,
     except while the review walk still has it open. */
  const movedOpen = !guidedOpen && !testOn && !!saved?.movedFrom?.length && (saved.status === 'draft' || walkPublished.has(saved.id)) && !oldShut
  /* A draft just published stays in view, read-only, until the admin leaves (migrate/walk-published.ts). */
  const movedDraft = !!saved?.movedFrom?.length && (saved.status === 'draft' || walkPublished.has(saved.id)) && saved.appIds.length > 0
  /* Change it before it goes active (owner, 9 Nov 2026): Edit unlocks a migrated draft, with the normal Save draft and
     Discard; Done editing returns to the review view. Each draft opens locked. */
  const [movedEditing, setMovedEditing] = useState(false)
  useEffect(() => setMovedEditing(false), [saved?.id])
  const movedLocked = movedDraft && !movedEditing
  const guidedBeside = guidedOpen && guidedSide === 'beside'
  const guidedRight = guidedOpen && guidedSide === 'right'
  /* A moved draft is for reading (owner, 6 Nov 2026: "where we have Approve and publish we don't need Save and Save as
     draft; nothing is edited here, only the old and the new policy are seen"): the canvas is locked like Guided setup's. */
  const canvasLocked = (describeOpen && !guidedBeside) || movedLocked
  /* Beside the rule panel, the canvas is refitted as that panel opens and closes too (`fitKey`, below). */
  const besideInsp =
    guidedBeside && inspOpen && (selection.kind === 'fallback' || selection.kind === 'apps' || (selection.kind === 'rule' && present.rules.some((r) => r.id === selection.id)))
  const layout = testOn ? 'test' : describeOpen ? `describe-${GUIDED_SETUP ? guidedSide : 'left'}${besideInsp ? '-insp' : ''}` : 'edit'
  const [snapFor, setSnapFor] = useState(layout)
  const snapping = snapFor !== layout
  useEffect(() => {
    if (!snapping) return
    let second = 0
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => setSnapFor(layout))
    })
    return () => {
      window.cancelAnimationFrame(first)
      window.cancelAnimationFrame(second)
    }
  }, [snapping, layout])
  /* The right-hand column's width: Check access's panel's while it is on —
     the page's two widths — the inspector's otherwise. */
  /* The Applications panel is a short list and a Save, so in the first build it is a small panel of its own that does
     not resize (owner, 23 Oct 2026: "remove the drag function from here and make the slider smaller, why such a big
     one for applications"). The rule panel's size, 600, is the largest the panel goes ("this size looks good as a max"). */
  const appsSmall = !arrange && selection.kind === 'apps'
  const colW = testOn ? (checkWide ? CHECK_PANEL_WIDE : CHECK_PANEL_NARROW) : appsSmall ? 400 : inspW
  /* Check access v1's panel is always the narrow width, with no >< (spec 6 Dec 2026, §1.1 step 8). */
  /* Design (checkPanelLook, owner 7 Dec 2026: "increase the width, this view feels very congested"): the three-section
     result takes the rule panel's narrow end, 480, so its preview and rule names breathe. Other lines keep 380. */
  /* On the board (Design only): the test's slider is the rule panel's width, with its grip (owner, 7 Dec 2026: "it
     should open similar to how we open other forms like apps or rules"). */
  const trackW = basicOn ? (CHECK_ON_BOARD ? inspW : CHECK_PANEL_ROOMY ? 480 : CHECK_PANEL_NARROW) : colW
  /* Check access takes the board first: `T` closes the panel as × does (`describeOpen`, above). */
  /* Read as text gives the column up to either of them. */
  const readOpen = reading && !testOn && !describeOpen
  /* The Fixes panel takes the column as Read as text does; Check access and Describe it take it back while they are open. */
  const fixesShown = fixesOpen && !!fixList && !testOn && !describeOpen && !readOpen
  /* What the reader matches against: this tenant's own names. */
  const describeTenant = useMemo<DescribeTenant>(
    () => ({ apps: store.apps, groups: store.groups, users: store.users, zones: store.zones, fingerprints: store.fingerprints, methods: store.methods, policies: store.policies, scenarios: store.scenarios }),
    [store.apps, store.groups, store.users, store.zones, store.fingerprints, store.methods, store.policies, store.scenarios],
  )
  /* The tenant's own risk bands, for Guided setup's Deny at high risk: read when asked for, once per tenant. */
  const guidedCut = useRef<{ tenant: DescribeTenant; cut: { mediumFrom: number; highAbove: number } } | null>(null)
  /* The checks under the answers (describe-checks.ts): a handful of sign-ins
     built from them, tried through the whole tenant with the draft on. On
     today's date where the tenant is, as Check access starts. */
  const today = useMemo(() => todayIn(), [])
  const checkCtx: Omit<CheckContext, 'draft' | 'sources'> = { tenant: describeTenant, env, adminId: store.account.id, today }
  const describeReading = describeState.reading
  const describeChecks = useMemo(
    () =>
      /* Guided setup has no checks row: it says what changed in plain lines. */
      describeOpen && !GUIDED_SETUP && features.draftChecks
        ? checksView(describeReading.answers, { draft, sources, tenant: describeTenant, env, adminId: store.account.id, today })
        : undefined,
    /* Not the box: typing leaves the reading as it was, so nothing here runs while the admin types. */
    [describeOpen, features.draftChecks, describeReading, draft, sources, describeTenant, env, store.account.id, today],
  )
  /* The board as it stands, for the latest turn's change line. */
  /* Less the rules the admin added by hand since the latest turn — a card no
     reading wrote and the turn did not find there — so its change line never
     claims one ("Added 2 rules" for a card from the canvas's +). */
  const latestTurnRules = describeState.turns.at(-1)?.board.rules
  const describeBoard = useMemo(
    () => ({
      rules: draft.rules.filter((r) => describeWritten.current.has(r.id) || !!latestTurnRules?.some((x) => x.id === r.id)),
      fallback: draft.fallback,
      checks: draft.checks,
    }),
    [draft.rules, draft.fallback, draft.checks, latestTurnRules],
  )
  const testingSession = useTestingSession()

  /* Check access's views beside the sign-in (test-mode.ts `checkViews`):
     Past sign-ins where the edition has Policy testing; People and the
     Break-in test only while they are back — the Break-in test on a policy
     it runs on. */
  const pagesAllowed = boardPagesAllowed(features.policyTesting, features.breakInTest, draft)
  const experience = useExperience()
  const [rollAsk, setRollAsk] = useState(false)
  /* The policy's Email alerts pop-up, opened from the bar's ⋯ (rollout `emailAlerts`). */
  const [alertsOpen, setAlertsOpen] = useState(false)
  const contactSupport = () => store.showToast('Contact support: this flow is planned next')
  /* A migrated draft has never decided a sign-in, so it has no past sign-ins to show (owner, 17 Nov 2026). */
  const views = checkViews({ policyTesting: features.policyTesting, breakIn: pagesAllowed.breakIn }).filter((v) => !(movedDraft && experience !== 'yesterday' && v === 'past'))
  /* A post sign-in policy keeps the structural findings only: the rest read a
     rule as a sign-in (post-board.ts `postFindings`). Nor is a rule shadowed
     on hover there — that is worked out from what each rule decides. */
  const diagnostics = useMemo(() => {
    if (!saved) return []
    const all = diagnose(draft, store.groups, store.hooks, store.users, { zones: store.zones, fingerprints: store.fingerprints })
    return post ? postFindings(all) : all
  }, [draft, store.groups, store.hooks, store.users, store.zones, store.fingerprints, saved, post])
  const shadowed = useMemo(() => (hover === null || post ? [] : shadowedBy(draft, hover)), [draft, hover, post])
  /* Draft mode — see policy-draft.ts.

     `unsaved` is measured against the last save or draft: it drives the leave
     guard, Save draft and the pill. `live` is measured against the rules that
     decide sign-ins: it drives the readings and, with a never-published policy,
     the publish gate. */
  /* Applications Guided setup chose and nothing has saved yet count as an edit, as its rules do. */
  /* "View and edit": the draft's applications are an edit like its rules, against the saved draft's list (or the
     policy's) for "unsaved", against the published list for "differs from live". */
  const appsUnsaved = viewEdit && !!saved && (!sameSet(draft.appIds, draftAppsOf(saved)) || (draftHoldsName && draft.name !== (saved.pendingDraft?.name ?? saved.name)))
  const appsDiffer = viewEdit && !!saved && (!sameSet(draft.appIds, saved.appIds) || (draftHoldsName && draft.name !== saved.name))
  const edited = !!saved && (hasUnsavedChanges(saved, draft) || !!pending || appsUnsaved)
  /* A new policy is stored only by a save from in here (owner, 23 Nov 2026: "only when the user saves the policy from
     inside, not on Create policy"), so until then it is unsaved as a whole: Save draft is ready, the pill says so and
     leaving asks. Not on the start chooser, where nothing has been picked yet. rollout.ts `newPolicyUnsaved`. */
  const neverSaved = NEW_POLICY_UNSAVED && !!saved?.provisional && (draft.rules.length > 0 || !!scratch)
  const unsaved = edited || neverSaved
  /* Back to where the board was opened from once a save has landed (`leaveSaved`): the bar's own way back
     (BoardBar.tsx `back`), an application's page when it carried one, Policies otherwise. */
  useEffect(() => {
    if (!leaveSaved || unsaved || !saved) return
    setLeaveSaved(false)
    const fromId = store.screen.name === 'board' ? store.screen.from?.appId : undefined
    const fromApp = fromId ? store.apps.find((a) => a.id === fromId) : undefined
    store.go(fromApp ? { name: 'application', appId: fromApp.id, tab: post ? 'post-sign-in' : 'policies', flash: saved.id } : { name: 'policies' })
  }, [leaveSaved, unsaved, saved, store, post])
  /* A policy needs a rule to be saved at all (owner, 2 Nov 2026: no empty policies), and a new one opened with no form
     needs a name of its own too. The reason is on the buttons and in the leave dialog. */
  const noRules = hasNoRules(draft)
  /* Design: a policy with no rule of its own is never made live or saved as a policy, only as a draft (`noEmptyLive`). */
  const emptyRefused = !post && refusesEmpty(draft)
  const unnamed = !!saved?.provisional && isUntitled((store.policyById(saved.id) ?? saved).name)
  const stop = noRules ? NO_RULES_REASON : unnamed ? UNNAMED_REASON : null
  /* A new policy with no rule has nothing to lose: going back just drops it, with nothing asked. */
  const toLose = unsaved && !(saved?.provisional && noRules)
  const live = !!saved && (differsFromLive(saved, draft) || !!pending || appsDiffer)
  const toPublish = live || saved?.status === 'draft'
  const hasDraft = !!saved?.pendingDraft
  /* Simple's Inactive policy has one version (owner, 26 Nov 2026: "there will be a single version because only one
     exists for inactive"): Save rule stores onto the policy itself, with no Draft tag and no Show live version
     (rollout.ts `ruleSaveFocus`). */
  const oneVersion = RULE_SAVE_FOCUS && simple && !post && saved?.status === 'inactive'
  /* Simple's draft mode, by look (rollout.ts `draftLook`; owner, 26 Nov 2026: "whatever you can see is in draft mode …
     distinguish it by the top bar", then "change the color of the canvas" instead): the board is not what people sign
     in with — a saved draft, edits not saved, or a policy never active. The canvas takes the draft tint (board.css
     `.bb.is-draft-look`), the bar a Draft tag in place of the status pill, and Show active version stands. Otherwise the board IS the active version: the pill, and no version button. An Inactive policy has
     one version (`oneVersion`), so it never wears the draft look. */
  const draftLook = DRAFT_LOOK && simple && !post && !!saved && !oneVersion && (hasDraft || live || !isPublished(saved))
  /* "View and edit": draft mode once Edit is pressed, or from the start on a new policy; the view otherwise. The view
     is read only and carries the status; draft mode has no status at all. */
  /* A post sign-in policy is outside the mode: its board is as in Today. */
  /* Simple has no view: the builder always edits, with no Edit policy or Exit edit mode (owner, 25 Nov 2026: "no edit
     and exit edit mode … remove that"). The Policy details drawer is where a policy is read. */
  const inEdit = viewEdit && !post && (simple || editMode || !!saved?.provisional)
  /* Not for a post sign-in policy, whose board has no Edit to leave the view by (its links are made from the apps). */
  const viewShown = viewEdit && !!saved && !inEdit && !post
  /* Fix: a published policy whose copy differs from live offers Live / Draft; Live is the stored rules, read only.
     Not in "View and edit", whose view is the stored policy and whose Show published policy is a panel. */
  const liveOffered = fix && !viewEdit && !post && offersLiveView(saved, live)
  /* V3 (draft-v3.tsx): versions, publish and review on top of Fix. What only the builder can do comes back through
     `v3Calls`, set further down before the bar renders. */
  const v3Calls = useRef<V3Calls | null>(null)
  const v3s = useDraftV3({
    on: v3 && !post && !!saved,
    saved,
    draft,
    differs: live,
    unsaved,
    you: store.account.name,
    apps: store.apps,
    groups: store.groups,
    users: store.users,
    calls: v3Calls,
    showToast: (t) => store.showToast(t),
  })
  /* Fix's Live view; V3 locks the canvas the same way in review and while a version is viewed. */
  const fixLive = liveOffered && canvasView === 'live' && !v3s.historyOpen
  /* Check access v1's panel gives the right-hand column up to whatever is opened there after it: the Fixes panel, the
     published policy beside the draft, Version history. (Read as text, Describe it and the gaps close it at their own
     doors, as they close the canvas run.) */
  useEffect(() => {
    if (fixesOpen || (pubOpen && !PUBLISHED_LEFT) || v3s.historyOpen) setBasicOpen(false)
  }, [fixesOpen, pubOpen, v3s.historyOpen])
  const liveView = fixLive || v3s.readOnly || viewShown
  /* Option A (owner, 24 Nov 2026: "draft can't be active inactive but published can"; status always from Published).
     The status is the published version's alone: shown with Published, never with the draft. Published on screen reads
     only, so it has the status and no saves; the draft on screen, or a policy never published, has no status at all.
     Before any change the policy and its published version are one, and the bar is as it was. */
  const publishedOnScreen = (byVersion && fixLive) || viewShown
  /* "View and edit": status only outside draft mode (owner, 24 Nov 2026: "activate and deactivate should be outside"). */
  /* Simple keeps the plain pill: it has no view to carry it, and nothing to switch it with (`statusItems`). */
  const statusHidden = (byVersion && ((liveOffered && canvasView === 'draft') || !isPublished(saved))) || (inEdit && !simple)
  /* What Published shows, as a policy to make a template from (the bar's ⋯). */
  const fromPublished: Policy | null = publishedOnScreen && saved ? { ...draft, rules: saved.rules, fallback: saved.fallback, appIds: saved.appIds, pendingDraft: undefined } : null
  useEffect(() => {
    if (!liveOffered) setCanvasView('draft')
  }, [liveOffered])
  /* Live is a view: nothing stays selected on it, so no card wears the editing ring. */
  useEffect(() => {
    /* And the Fixes panel shuts: its Apply would edit the draft the view hides (23 Nov 2026 audit). */
    if (liveView) {
      setSelection({ kind: 'none' })
      setFixesOpen(false)
    }
  }, [liveView])
  /* The edits themselves, for the bar's status control; undefined when there
     are none. Kept by identity so the bar does not see new edits on every render. */
  const boardEdits = useMemo<RuleSet | undefined>(
    () => (unsaved ? { rules: draft.rules, fallback: draft.fallback } : undefined),
    [unsaved, draft.rules, draft.fallback],
  )

  /* The leave guard's Save as draft too: the name and audience the thread
     gives go on the policy first (`factsToSave`), or a draft described and
     saved before Done kept the rules and lost who they are for. */
  /* `stay`: Save rule's own save in Simple (rollout.ts `ruleSaveFocus`): the draft is stored, the board stays open and
     the rule's toast is the only one. */
  const saveDraft = ({ stay = false }: { stay?: boolean } = {}) => {
    if (!saved) return false
    if (stop) {
      store.showToast(stop)
      return false
    }
    const latest = store.policyById(saved.id) ?? saved
    const facts = saveFacts(latest)
    /* Applications Guided setup chose are a standing fact, not a rule: a saved draft holds rules only, so they are
       saved to the policy itself, past the checks the Add rule already ran. */
    if (pending && !oneVersion) store.savePolicy({ ...latest, ...facts, appIds: [...pending] })
    const changes = {
      rules: draft.rules,
      fallback: draft.fallback,
      checks: draft.checks,
      ...(viewEdit ? { appIds: [...draft.appIds] } : oneVersion && pending ? { appIds: [...pending] } : null),
      ...(draftHoldsName ? { name: draft.name } : null),
    }
    /* Simple, Inactive (rollout.ts `ruleSaveFocus`): one version, so Save draft and Save rule save onto the policy. */
    if (oneVersion) store.savePolicy({ ...latest, ...facts, ...changes, pendingDraft: undefined })
    /* "View and edit": the draft's applications are saved with it (policy-draft.ts `withSavedDraft`). */
    else store.saveDraft(saved.id, changes)
    /* A new policy loses its "new" mark with this save; it stays in draft mode all the same. */
    if (viewEdit && !post) setEditMode(true)
    markRulesSaved(draft.rules.filter((r) => !gaps.some((g) => g.at === r.id)))
    afterSave({ ...latest, ...facts })
    /* New marks a fix not saved yet. */
    setFixedNew([])
    if (stay) return true
    /* Fix: a draft beside a live policy says that live did not move (draft-model.ts). */
    store.showToast(
      oneVersion
        ? 'Policy saved'
        : fix && isPublished(latest)
          ? simple
            ? SIMPLE_DRAFT_TOAST
            : byVersion || viewEdit
              ? 'Draft saved. The published version is unchanged.'
              : 'Draft saved. Live is unchanged.'
          : 'Draft saved',
    )
    if (BACK_AFTER_SAVE) setLeaveSaved(true)
    return true
  }

  /* First arrival only, and never on top of something else.

     Arriving in Check access — the row menu's, the Sign-in tests page's
     Open policy — is somebody who knows what they came for, and
     interrupting them with a walkthrough would be the product talking over a
     question it was just asked. The settle delay is so the spotlight measures a
     laid-out screen rather than a mounting one.

     Its own key, not the trail's: the two teach different surfaces, and
     somebody who took the trail's tour has not been shown this one.

     Not at all while the walkthrough is hidden with its bar button (owner,
     1 Oct 2026: "Hide this 3 as of now"; bar-tools.ts): a tour that opens by
     itself, with no way back to it, would be the one door left.

     Nor over a fix brought from Access checks: that is somebody arriving to
     read one change on the chain. */
  const arriving = arriveFix !== undefined
  useEffect(() => {
    if (!BAR_TOUR || openTest || arriving || boardTourSeen()) return
    const t = window.setTimeout(() => setTour(true), 600)
    return () => window.clearTimeout(t)
  }, [openTest, arriving])

  /* The region's ground — its dots — follows whoever is drawn on it: the
     board writes its pan and zoom there (`varsOnParent`), and Check access's
     canvas its own scroll and zoom while it is on. What the board had written
     is put back as Check access shuts, after the canvas has let go of it, so
     the dots stand under the chain as they did. */
  const groundBefore = useRef<Record<string, string> | null>(null)
  useEffect(() => {
    const el = shell.current
    if (!el) return
    const VARS = ['--bb-x', '--bb-y', '--bb-z']
    if (testOn) {
      groundBefore.current = Object.fromEntries(VARS.map((v) => [v, el.style.getPropertyValue(v)]))
      el.style.setProperty('--bb-x', '0px')
      el.style.setProperty('--bb-y', '0px')
      el.style.setProperty('--bb-z', String(checkKept.current?.zoom ?? 1))
      return
    }
    const before = groundBefore.current
    groundBefore.current = null
    if (!before) return
    for (const v of VARS) {
      if (before[v]) el.style.setProperty(v, before[v])
      else el.style.removeProperty(v)
    }
  }, [testOn])

  /* The draft lives in this component, so leaving the board would destroy it.
     Every way out asks first, and Save as draft keeps the work without
     publishing it. */
  /* With no rule on the canvas, every way out asks No rule added, Discard or Continue (rollout.ts `noRuleAlert`). */
  const noRuleLeave = NO_RULE_ALERT && noRules
  const confirmLeave = useLeaveGuard({ dirty: toLose || noRuleLeave, save: saveDraft, saveLabel: 'Save as draft', blocked: stop, noRule: noRuleLeave })

  /* "View and edit": Done goes back to the view. With edits not saved it asks first, in the one leave dialog (Keep
     editing, Discard, Save as draft): Discard drops only the unsaved edits, so there is still no Discard draft (owner,
     24 Nov 2026). The board's copy is rebuilt from the stored policy once the view is back (the effect below), so a
     draft saved on the way out is what Edit opens next time. */
  const leaveEdit = () => {
    /* What writes into the draft closes with draft mode: Guide me (an action still playing is written first), the
       Fixes panel, and Read as text, whose sentences select cards to edit. */
    if (describing) closeGuided()
    setFixesOpen(false)
    setReading(false)
    setEditMode(false)
    setPubOpen(false)
  }
  const doneEditing = () => (unsaved ? confirmLeave(leaveEdit) : leaveEdit())
  /* The published panel and the editor share one slot: picking a card to edit gives it back to the editor. */
  useEffect(() => {
    /* On the left it has a track of its own, so a card picked opens its editor beside it (`PUBLISHED_LEFT`). */
    if (selection.kind !== 'none' && !PUBLISHED_LEFT) setPubOpen(false)
  }, [selection])
  const wasEditing = useRef(inEdit)
  useEffect(() => {
    const was = wasEditing.current
    wasEditing.current = inEdit
    if (was && !inEdit && saved) setHist(historyOf(openForEditing(saved)))
  }, [inEdit, saved])

  /* The rehearsal that was re-walked here on every draft is Check access's
     run now, which reads the draft directly (TryJourney `policy`). */

  /* --- Keys -------------------------------------------------------------------

     The board had two bindings — undo/redo and Escape — and the trail next to
     it had a command palette. Everything else was a round trip to the mouse:
     selecting the next rule, moving one, duplicating, deleting, publishing.

     Every binding here acts on the SELECTED rule, so each one needs the
     selection resolved from its id first; `at` is -1 when nothing is selected
     or the selected rule has gone, and every branch bails on that rather than
     acting on rule 0 by accident.

     Nothing fires while a dialog is open or a field has focus. `typing` covers
     the fields; the dialog check is the same one Escape uses, and it matters
     most for the single-letter bindings — `e` and `?` would otherwise be
     unusable characters anywhere on the board.

     The rule bindings also stand down inside a control that takes keys of its
     own (`OWNS_KEYS`), inside the panel, and when something already handled
     the key. `typing` alone missed selects and pickers: Backspace in one
     deleted the rule being edited. */
  /* The handler in a ref, and one listener for the life of the board.

     The dependency array here was `[trace]` while the handler read two keys'
     worth of state. That was survivable when it did undo/redo and Escape;
     with eleven bindings acting on the selected rule it is not — the closure
     froze `draft`, `selection` and every mutator at the render `trace` last
     changed on, so ⌘D would duplicate against a stale rule list and the
     arrow keys saw a selection that had moved on.

     Listing every dependency would re-register the listener on each render,
     because the mutators are rebuilt each time. A ref rewritten during render
     is the usual way out: the listener is stable, and what it calls is always
     the current closure. */
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {})
  keyHandler.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null
    /* An empty search box in the test panel lets Escape through: the first
       Escape in one with text clears it (the panel stops that one), and the
       next closes test mode, as it would anywhere else in the panel. Every
       other key there is still typing. */
    const emptySearch = e.key === 'Escape' && t instanceof HTMLInputElement && t.type === 'search' && t.value === '' && !!t.closest(CHECK_PANELS)
    const typing = !emptySearch && t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    const modal = !!document.querySelector('[role="dialog"], .bx-scrim')
    const action = historyKey(e)
    /* Not behind a dialog: undo would change the draft where nobody can see it.
       The walkthrough card is a non-modal dialog beside the board, and the
       edits it makes are meant to be undone, so it does not block undo. Not
       under Check access either, for the same reason: the chain is hidden
       under its canvas. Nor before the version with the dock's Undo and Redo
       (V1, `showHistory`): a toast's own Undo still takes a removal back. */
    const blocking = !!document.querySelector('[role="dialog"]:not([aria-modal="false"]), .bx-scrim')
    /* Nor under Test sign-in's run on the board: the board is hidden under it. */
    if (action && boardRun && !typing) return
    if (action && showHistory && !typing && !blocking && !testOn && !liveView) {
      e.preventDefault()
      if (action === 'redo') redoStep()
      else undoStep()
      return
    }

    if (typing || modal) return

    const inControl = !emptySearch && t instanceof Element && !!t.closest(OWNS_KEYS)
    /* Rule bindings only: not in a control, not in the panel, not handled. */
    const owned = e.defaultPrevented || inControl || (t instanceof Element && (!!t.closest(TEST_SURFACES) || !!t.closest(DESCRIBE_SURFACE)))

    /* Unmodified T, beside E and for the same reason: a toggle reached for
       again and again while a rule is being worked out. Not in a field or a
       control, not behind a dialog — the guards above — not in the rule
       editor, and not on a policy that decides no sign-in. Tested before the
       rule bindings stand down in the test panel: T is test mode's own
       toggle, so it closes it from the panels it opened. It opens only where
       the bar offers the button: from V3 (`canTest`), on a policy with a rule
       (`offerTest`, owner 19 Oct 2026). */
    if (e.key.toLowerCase() === 't' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.defaultPrevented && !inControl) {
      if (!canTest || (!testOn && !basicOn && draft.rules.length === 0)) return
      /* Not while the policy cannot be tested (a rule unsaved or unfinished): the bar's button says why. */
      if (testOff && !testOn && !basicOn) return
      if (t instanceof Element && !t.closest(CHECK_PANELS) && !!t.closest(`.bb__insp, ${DESCRIBE_SURFACE}`)) return
      e.preventDefault()
      toggleTest()
      return
    }

    const cmd = e.metaKey || e.ctrlKey
    const rules = draft.rules
    const at = selection.kind === 'rule' ? rules.findIndex((r) => r.id === selection.id) : -1
    /* Arrowing down the chain KEEPS the part: rule 3's Condition steps to rule
       4's Condition. The panel becomes a lens you slide down the chain — "what
       does each of these check?" — which is the reading that makes a
       column-wise arrow model worth having. From nothing selected there is no
       part to keep, and `ruleAt` supplies Who.

       Through `select`, not `setSelection` plus its own `setInspOpen`. That
       was this function open-coding the one door, and it now has a default to
       apply as well — doing that in two places is how the two disagree. */
    const partNow: Part = selection.kind === 'rule' ? selection.part : 'who'
    const pick = (i: number) => {
      const r = rules[i]
      if (r) select(ruleAt(r.id, partNow))
    }

    /* ⌘K — the palette the trail has had all along. */
    if (features.commands && cmd && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      setCmd((v) => !v)
      return
    }
    /* ⌘↵ — saves, the same as the button it stands in for. */
    if (cmd && e.key === 'Enter') {
      e.preventDefault()
      /* Published reads only and has no save on its bar, so the key does not publish a draft nobody is looking at. */
      if (publishedOnScreen) store.showToast(viewShown ? 'Press Edit to change this policy' : 'Switch to Draft to publish')
      else if (!toPublish) store.showToast('Nothing to save')
      else if (saveBlocked) store.showToast(`${blockers} error${blockers === 1 ? '' : 's'} to fix first`)
      else saveNow()
      return
    }
    /* ⌘ — the panel is a lot of the screen, and reading the chain is a
       thing people do between edits.

       Only while something is selected. With nothing selected there is no
       panel, so an unguarded toggle would flip a piece of state nothing on
       screen reflects — and then the NEXT card you clicked would open to a
       collapsed panel for no reason you could trace back to a keystroke. */
    if (cmd && e.key === '\\') {
      e.preventDefault()
      /* Not in test mode: the column always holds something there — the test
         panel, or the rule editor in its place — and neither reads this flag,
         so the flip would only surface once test mode closed. */
      if (testOn) return
      if (at >= 0 || selection.kind === 'fallback' || selection.kind === 'apps') setInspOpen((v) => !v)
      return
    }
    /* Under Check access the chain is hidden under its canvas, so nothing
       below — each acts on the selected rule — reaches it: only the
       shortcut sheet, and Escape, which closes Check access. */
    if (testOn && e.key !== 'Escape' && e.key !== '?') return
    /* Test sign-in on the board: the board is hidden under its run, so nothing below reaches it either. */
    if (boardRun && e.key !== 'Escape' && e.key !== '?') return
    /* Everything below acts on the selected rule, or is a single key. Escape
       still reaches the board from the panel; it has its own test at the end. */
    if (owned && e.key !== 'Escape') return
    /* A locked canvas (Guided setup on the left or the right) is the panel's output: the keys that edit a rule — ⌘D,
       ⌥↑ / ⌥↓, [ and ], Delete, E — stand down as its buttons do. Bare ↑ / ↓ still move the selection, which is the
       panel's context; undo, redo and Escape are above and below. */
    const lockedKey = (canvasLocked || liveView) && (((cmd && e.key.toLowerCase() === 'd') || ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.altKey)) || e.key === '[' || e.key === ']' || e.key === 'Delete' || (e.key.toLowerCase() === 'e' && !cmd && !e.altKey))
    if (lockedKey) return

    if (cmd && e.key.toLowerCase() === 'd') {
      if (at < 0) return
      e.preventDefault()
      duplicate(at)
      return
    }

    /* ⌥↑ / ⌥↓ move the rule; bare ↑ / ↓ move the selection. Same axis, and
       the modifier is the difference between reading the chain and editing
       it — which is the distinction every list editor draws this way. The move
       comes with the grip, Move up and Move down (V1, `arrange`). */
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      /* Live is a view: nothing on it is picked for editing. */
      if (liveView) return
      const dir = e.key === 'ArrowUp' ? -1 : 1
      if (e.altKey) {
        if (at < 0 || !arrange) return
        e.preventDefault()
        move(at, at + dir)
      } else {
        e.preventDefault()
        /* From nothing, ↓ takes the first rule and ↑ the last, so the
           keyboard has a way in that does not require a click first. */
        pick(at < 0 ? (dir === 1 ? 0 : rules.length - 1) : Math.min(Math.max(at + dir, 0), rules.length - 1))
      }
      return
    }

    /* [ and ] — the previous or next part of the selected rule.

       Not ← / →, and the reason is mechanical rather than aesthetic. Two
       focused controls on this surface already handle the horizontal arrows
       and neither calls `stopPropagation`, so this window listener would fire
       as well: the resize grip below, and — worse — any `Seg` in the panel.
       Pressing ← there would change the segment AND switch the part,
       unmounting the form mid-edit.

       `[` and `]` are the standard previous/next-pane idiom, are unbound here,
       and ⌘[ / ⌘] (browser back and forward) are excluded by `!cmd`. */
    if ((e.key === '[' || e.key === ']') && !cmd && selection.kind === 'rule' && at >= 0) {
      e.preventDefault()
      select({ ...selection, part: nextPart(selection.part, e.key === ']' ? 1 : -1) })
      return
    }

    /* Delete only. Backspace is the key focus lands on by accident after a
       click on the canvas, and it deleted the selected rule silently. */
    if (e.key === 'Delete' && at >= 0) {
      e.preventDefault()
      remove(at)
      return
    }
    /* Unmodified `e`, because it is a toggle you reach for repeatedly while
       narrowing down which rule is doing something. It says what it did,
       because nothing near the keyboard shows it. Only while the rule on/off
       switch is shown (bar-tools.ts `RULE_ON_OFF`, hidden 23 Oct 2026): with no
       switch on screen, a stray E turned a rule off with no way back but E. */
    if (RULE_ON_OFF && e.key.toLowerCase() === 'e' && at >= 0 && !cmd && !e.altKey) {
      e.preventDefault()
      const on = !rules[at].enabled
      patchRule(at, { enabled: on })
      store.showToast(`Rule ${at + 1} switched ${on ? 'on' : 'off'}`)
      return
    }
    if (e.key === '?') {
      e.preventDefault()
      setKeys((v) => !v)
      return
    }
    /* Not past a dialog.

       This is a window listener, so it saw the Escape that closed the
       condition picker as well — the picker shut AND the rule deselected, so
       backing out of choosing an attribute threw away the whole panel you
       were working in. Anything modal owns Escape while it is open; the
       board only gets it when nothing is over the board. */
    if (e.key === 'Escape' && !typing && !e.defaultPrevented && !inControl && !document.querySelector('[role="dialog"], .bx-scrim')) {
      /* Under Check access, its open panel takes the first Escape
         (PolicyCheck.tsx); this one closes Check access. Outside it, the
         selection clears. */
      if (testOn) closeTest()
      /* Describe it closes as × does, wherever focus fell — a click on the
         canvas leaves it on <body>, out of the panel's own Escape. */
      else if (describeOpen) finishDescribe()
      else setSelection({ kind: 'none' })
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /* The deck and the before/after sweep stood here, dealt on every edit to feed
     the bar's Check and What changes pips. The pips went with Try a sign-in
     (final spec, A.8) and the sheets they opened with M4: the Break-in test
     counts in Saved sign-ins, and What changes is a row of the checks before
     saving (guard.ts), each computed where it is read. */
  const blockers = diagnostics.filter((d) => d.severity === 'error' && (d.ruleIndex === -1 || draft.rules[d.ruleIndex]?.enabled)).length
  /* The gate the review dialog's footer used to hold, now that the bar saves
     without it. A policy with no applications saves as a draft whatever else is
     true (`committed`), and an unfinished draft is allowed its errors.

     NOT IN THE SHOWCASE. The dialog could block on an error because the dialog
     LISTED the errors — you could read what was wrong and go and fix it. This
     build shows them nowhere: the panel's findings banner is behind `!SHOWCASE`
     (owner, 22 Sep 2026: "remove all the missing or broken or conflict
     messages") and the Check sheet is gone from every edition, so a blocked
     button here was a dead end — "1 error to fix first" on a screen with no
     errors on it (owner, 23 Sep 2026: "why is this save always disabled?").
     It happens easily: take the one condition off a rule and the rule can
     never run.

     A gate whose fault cannot be seen is worse than no gate, so the rule is
     "block only where the reason is readable". Put the findings back and this
     goes back with them. */
  const saveBlocked = !SHOWCASE && blockers > 0 && (draft.appIds.length > 0 || draft.isSystem === true)
  /* Straight to the store. The read-back dialog is still mounted below and is
     still what the walkthrough opens; the bar no longer goes through it.
     `keep-off` because turning a draft on was the dialog's other button, and
     that lives on the status pill beside the name. */
  const saveNow = () => commitSave(false)
  /* Can decide a sign-in once published: an application, the system policy, or a post sign-in policy (which links its
     applications on its own terms, post-board.ts). Otherwise a first publish can only be inactive. */
  const canBeActive = post || draft.isSystem === true || draft.appIds.length > 0
  /* The first publish's answer. Active is a turn on, so it runs the checks every turn on runs (Before turning on);
     Inactive and Monitoring store it inactive, and Monitoring then switches it, as the toast's Monitor did. */
  const publishFirst = () => {
    setFirstAsk(false)
    if (!canBeActive || firstAs === 'inactive') return publish('keep-off')
    if (firstAs === 'monitor') return publish('keep-off', 'monitor')
    checkThenPublish('turn-on')
  }
  const commitSave = (asked: boolean) => {
    if (stop) return store.showToast(stop)
    if (!toPublish || saveBlocked) return
    /* No empty policy goes live or is saved as a policy (policy-draft.ts `refusesEmpty`); Save draft does not come here. */
    if (emptyRefused) return store.showToast(NO_RULES_REASON, undefined, { tone: 'warning' })
    /* A live post sign-in policy is never saved back to draft for a rule left
       without an action: the save is refused and the reason said under it
       (post-board.ts `saveRefused`). A draft saves as a draft. */
    const refused = post && saved ? saveRefused(saved, draft) : null
    if (refused) return refuse(refused)
    /* A rule with an empty part is never saved, in either draft model (rule-gaps.ts). Save draft does not come here. */
    if (gaps.length > 0) return refuseGaps(gaps)
    /* "View and edit": a policy with no application can only be saved as a draft (owner, 24 Nov 2026), so Save and
       publish refuses and opens the Applications panel, where the reason stands under the field. Make inactive is
       not offered here: status lives outside draft mode, in the view. */
    /* Not in Simple, where Save policy stores such a policy inactive (owner, 25 Nov 2026) and the toast says why. */
    if (viewEdit && !simple && !post && !draft.isSystem && draft.appIds.length === 0) {
      setSelection({ kind: 'apps' })
      return store.showToast(NO_APP_REASON, undefined, { tone: 'warning' })
    }
    /* An application the draft took may have gone to another policy since: one application, one policy (14 Oct 2026). */
    const taken = viewEdit ? draft.appIds.map((id) => ({ id, by: ownerOf(id, store.policies, draft.id) })).find((x) => x.by) : undefined
    if (taken?.by) return store.showToast(`${store.appById(taken.id).name} is on ${taken.by.name}`, undefined, { tone: 'warning' })
    /* V3 (draft-v3.tsx): Publish or Request review, after the same checks; their clean result opens its ask. */
    if (v3s.on) {
      if (v3s.inReview) return store.showToast('This draft is in review')
      return checkThenPublish('keep-off', v3s.ask)
    }
    /* Fix (draft-model.ts): a save that changes what people sign in with asks once — the checks run first, and their
       page is the ask when it opens; otherwise "Update live policy?" is, and its yes saves with the checks already done.
       Saving never changes the status: a draft is stored inactive and the toast offers Make active. */
    /* Simple, no application: nothing to check, since it decides no sign-in; say it saves inactive and how it becomes
       active, then save (owner, 25 Nov 2026: "the user can save a policy without apps as well … let the user know"). */
    if (simple && !asked && !post && !draft.isSystem && draft.appIds.length === 0) return setNoAppAsk(true)
    /* Simple goes the same way with its own intent: the checks, "Save this policy?" where live sign-ins change, and a
       policy that becomes active runs Before making it active (`guardsTurnOn`). */
    if (fix) {
      if (asked) return publish(saveIntent)
      /* A first publish asks the status it starts with (owner, 24 Nov 2026: "the confirm ask Active or Inactive"),
         Active where it can be had. */
      if (byVersion && !isPublished(saved)) {
        setFirstAs(canBeActive ? 'active' : 'inactive')
        return setFirstAsk(true)
      }
      if (live && reachesSignIns(saved)) return checkThenPublish(saveIntent, () => setLiveAsk(true))
      return checkThenPublish(saveIntent)
    }
    /* Save policy makes a draft active where `saveMakesActive` is on (policy-draft.ts `committed`), through Before
       turning on, as the status pill's own turn on goes. */
    checkThenPublish(SAVE_MAKES_ACTIVE ? 'turn-on' : 'keep-off')
  }

  /* --- Before saving (final spec, D.5) ------------------------------------------

     An enforcing policy — Active, or the Always-on system policy — runs the
     checks first, whichever door the save came through: the bar, ⌘↵, the
     palette, the panel's Save rule, the walkthrough's review. A clean result
     saves in the same press; the page opens only when a Must pass or
     Protected sign-in newly fails, or somebody is newly let in. A draft, an
     inactive or a monitoring policy saves as it always did: it decides
     nobody's sign-in, so there is nothing to check before it.

     Except when the save turns it on. A draft leaves draft only by being
     saved, so the walkthrough's review offers "Save and turn on" — and that is
     a turn on like the pill's (final spec D §1: every path that makes a policy
     decide real sign-ins runs the same checks). It opens Before turning on,
     always, on the draft as the board holds it. */
  const guardsSave = features.beforeTurningOn && !!saved && enforces(saved) && saved.type === 'App Access'
  /* Simple's Save policy turns an Inactive policy on as well, so that is a turn on too. */
  const guardsTurnOn = features.beforeTurningOn && !!saved && (saved.status === 'draft' || (simple && saved.status === 'inactive')) && saved.type === 'App Access' && !saved.isSystem
  /* The intent a turn on is measured with: Simple's own, which switches an Inactive policy on where `turn-on` does not. */
  const turnIntent: CommitIntent = simple ? 'activate' : 'turn-on'
  const stampNow = (): GuardStamp => ({ policies: store.policies, zones: store.zones, fingerprints: store.fingerprints, riskScale: store.riskScale })
  /* The policy's own checks join the saved sign-ins (describe spec, §5.5):
     those of the version being saved, which are the stored ones unless
     Describe it wrote this draft's on this visit — a described draft turned on
     from the walkthrough's review has not been stored yet. */
  const guardInput = (kind: SaveGuard['kind'], d: Policy, signIns = store.savedSignIns): GuardInput => {
    const after = committed(saved ?? d, withDescribed(d), kind === 'save' ? 'keep-off' : turnIntent)
    return {
      kind,
      before: kind === 'save' ? (saved ?? null) : null,
      after,
      changedFrom: saved ?? null,
      policies: store.policies,
      env,
      apps: store.apps,
      savedSignIns: guardSignIns(signIns, after, store.users, store.apps, features.draftChecks),
      adminId: store.account.id,
      breakIn: features.breakInTest ? (store.breakInAccepted[d.id] ?? {}) : null,
      resolve,
    }
  }
  const holdGuard = (kind: SaveGuard['kind'], d: Policy, result: GuardResult | 'error', run: number, intent: CommitIntent) =>
    setGuard({ kind, result, stamp: stampNow(), run, intent, rules: d.rules, fallback: d.fallback })
  const checkThenPublish = (intent: CommitIntent, onClean?: () => void) => {
    /* Fix: a clean result asks "Update live policy?" (`onClean`) rather than saving; the checks page, when it opens, is the ask. */
    const go = () => (onClean ? onClean() : publish(intent))
    const turnsOn = (intent === 'turn-on' || intent === 'activate') && guardsTurnOn && !!saved && committed(saved, withDescribed(draft), intent).status === 'active'
    const kind: SaveGuard['kind'] | null = guardsSave ? 'save' : turnsOn ? 'turn-on' : null
    if (!kind) return go()
    if (checking) return
    setChecking(true)
    const d = draft
    afterPaint(() => {
      const result = tryRunGuard(guardInput(kind, d))
      setChecking(false)
      /* Turning on always opens its page (`guardOpens`); a save only when something interrupts. */
      if (result !== 'error' && !guardOpens(result)) return go()
      setReview(false)
      holdGuard(kind, d, result, 0, intent)
      setGuardOpen(true)
    })
  }
  /* The walkthrough's review, as an element that keeps its identity until
     it opens or the draft changes: closed, it still read the whole policy's
     findings on every render — every hop of a run's marker among them. */
  const commitRef = useRef(checkThenPublish)
  commitRef.current = checkThenPublish
  const onReviewCommit = useCallback((intent: CommitIntent) => commitRef.current(intent), [])
  const closeReview = useCallback(() => setReview(false), [])
  const reviewDialog = useMemo(
    () => <ReviewDialog open={review} policy={draft} from="board" onClose={closeReview} onCommit={onReviewCommit} />,
    [review, draft, closeReview, onReviewCommit],
  )

  const selAt = selection.kind === 'rule' ? draft.rules.findIndex((r) => r.id === selection.id) : -1
  const selName = selAt >= 0 ? draft.rules[selAt].name : ''

  /* Whether there is anything for the panel to be about.

     Not `selection.kind !== 'none'`, and the difference is a real state rather
     than a nicety: a selection names a rule by id, and the rule it names can
     stop existing while the selection still holds the id — undo shortens the
     list, a delete lands, a discard rolls the draft back. `selAt` is -1 for all
     of those, and the panel has nothing to draw.

     The panel used to answer that case with the rule library, which is why it
     could always be open. The library has moved out, so the honest answer is
     now the empty one: no subject, no panel. */
  const hasSubject = selection.kind === 'fallback' || selection.kind === 'apps' || selAt >= 0

  /* One way in, for both doors.

     Board's own handler has forced the panel open on any selection since the
     day a click behind a collapsed panel selected something nobody could then
     edit. The palette and the tour select rules too — "Go to rule 3" — and a
     caller handed `setSelection` bare would light the card and open nothing.
     Harmless while the panel was always up; now that it is not, it is a dead
     end with nothing on screen to explain it. Every caller, one handler. */
  const select = (s: Selection) => {
    /* The application is fixed when the board came from its page: nothing opens the Applications pane. */
    if (appLocked && s.kind === 'apps') return
    /* While Describe it is open a card opens the answer it came from, not the
       rule editor: the panel is what writes the cards (describe spec, §3.8).
       Guided setup's panel takes the card as its context instead — the
       selection itself, so beside the rule panel that panel opens on it too. */
    if (describeOpen && !GUIDED_SETUP) {
      const key: AnswerKey | null = s.kind === 'rule' ? 'signIn' : s.kind === 'fallback' ? 'fallback' : s.kind === 'apps' ? 'apps' : null
      if (key) setDescribeFocus({ key, n: Date.now() })
      return
    }
    /* A card chosen on the chain — clicked, arrowed to, named in the palette —
       is a card to edit, so Read as text gives the column to its editor. A
       click on the background chose nothing, and the text stays. Its own
       sentences select without closing it (`pickFromText`). */
    if (readOpen && s.kind !== 'none') {
      setReading(false)
      setReadHover(null)
    }
    /* Check access v1's panel the same way: a card chosen opens its editor in the column (one right panel). */
    if (basicOpen && s.kind !== 'none') setBasicOpen(false)
    setSelection(s)
    if (s.kind !== 'none') setInspOpen(true)
    /* Selecting a card unfolds it, and folds whatever was unfolded. The start
       node and a click on the background select no card, so they leave the
       chain as it is — nothing was chosen over the open card. */
    if (s.kind === 'rule') openOnly(s.id)
    else if (s.kind === 'fallback') openOnly('fallback')
  }
  /* A post sign-in policy's refused save or Turn on (post-board.ts): the
     card it is about is chosen, opened in the panel and shown on the chain,
     marked while it stands, and focus lands on its Then — where the reason
     is said, under the question it is about. Never a disabled button. */
  /* A save refused for an empty part (rule-gaps.ts): the first rule left is chosen, opened in the panel, shown on the
     chain and marked, and focus lands on the first reason, under the field it is about. Every gap stays said until
     answered. Never a disabled button. */
  const refuseGaps = (left: readonly RuleGap[]) => {
    /* One place, by whether the panel is open (rule-gaps.ts `GAPS_BY_PANEL`). Open: the panel speaks, to the rule it
       already shows if that one has something missing. Closed: the cards speak and the panel stays shut. */
    const inPanel = GAPS_BY_PANEL && panelShown
    const onCards = GAPS_BY_PANEL && !panelShown
    const showing = selection.kind === 'rule' ? selection.id : selection.kind === 'fallback' ? 'fallback' : null
    const first = inPanel ? gapForPanel(left, showing) : left[0]
    if (!first) return
    setGapsTried((t) => new Set([...t, ...left.map((g) => g.at)]))
    /* The cards say why for a few seconds after each refusal (rule-gaps.ts `noteRefusedSave`); not while the panel
       is the place it is said. */
    if (!inPanel) noteRefusedSave()
    /* Out of whatever keeps the rule panel shut, so the reason can be said where it belongs: Check access, Fix's Live
       view, the Fixes panel (23 Nov 2026 audit). Where something still covers it (Describe it, Guided setup beside the
       canvas), the first reason is said in a toast as well. */
    if (testOn || basicOn) leaveTest()
    setCanvasView('draft')
    setFixesOpen(false)
    if (describeOpen && !guidedBeside) store.showToast(first.text, undefined, { tone: 'warning' })
    if (onCards) {
      /* Nothing is opened for the admin: every unfinished card says its own, and focus goes to the first of them. */
      setFlash({ id: first.at, key: Date.now() })
      focusSoon(() => document.querySelector<HTMLElement>('.bb__card.is-refused .bb__titlebtn'), true)
      return
    }
    select(first.at === 'fallback' ? { kind: 'fallback' } : ruleAt(first.at, gapPart(first)))
    setFlash({ id: first.at, key: Date.now() })
    focusSoon(() => document.querySelector<HTMLElement>('.bb__insp .bb__gap'), true)
  }
  const refuse = (r: Refusal) => {
    setAttempted(true)
    select(r.at === 'fallback' ? { kind: 'fallback' } : ruleAt(r.at, 'when'))
    setFlash({ id: r.at, key: Date.now() })
    focusSoon(() => document.querySelector<HTMLElement>('.bb__insp [role="radiogroup"] [role="radio"]'), true)
  }
  /* The status pill's Turn on, refused for the stored policy
     (use-status-change.tsx), asks the board to show the rule: on this type
     that is the card left without an action, as the draft holds it. */
  const revealIssue = () => {
    const r = issueTarget(draft)
    if (r) refuse(r)
  }
  /* The panel is on screen only when it has something to say AND has not been
     collapsed. One class for both, because the layout must not be able to tell
     them apart: either way the stage has the width back.

     What reads the class has shrunk to one thing — `.bb`'s own
     `grid-template-columns`. It used to be four: two floating toolbars and a
     sheet each subtracting the panel's width by hand, and Fit measuring it out
     of the DOM. The panel is a track now, so collapsing the track is the whole
     of the adjustment and everything drawn inside the stage follows for
     free. */
  /* Describe it closes the rule panel while it is open; Guided setup does too, except beside it. */
  /* "View and edit": Show published policy holds the slot while it is open in draft mode (`pubPanel`, below). */
  const inspBlocked = (describeOpen && !guidedBeside) || movedLocked || liveView || (inEdit && pubOpen && !PUBLISHED_LEFT) || basicOn
  const panelShown = hasSubject && inspOpen && !inspBlocked

  /* The panel outlives its own close by one animation.

     It is UNMOUNTED when it closes, on purpose — an editor for a rule nobody
     is looking at is a form holding state about something that may since have
     been deleted. That is still true, and this does not change it: the panel is
     kept alive for the length of the slide and then dropped.

     Deliberately NOT an `AnimatePresence`. board.css records what happened last
     time: an exit interrupted by a fast click on a second card could strand the
     old panel at 2% opacity and never mount the next one, and that click is the
     common gesture. A timer has no such state — re-opening clears it and
     removes the class, and the worst an interruption can do is cancel a
     240ms animation. */
  const [panelAlive, setPanelAlive] = useState(panelShown)
  useEffect(() => {
    if (panelShown) {
      setPanelAlive(true)
      return
    }
    const t = setTimeout(() => setPanelAlive(false), 200)
    return () => clearTimeout(t)
  }, [panelShown])
  const panelLeaving = panelAlive && !panelShown
  /* The panel's Save rule is lit (its rule has unsaved changes), so the bar's primary steps back to secondary: one
     filled button at a time (rollout.ts `ruleSaveFocus`). Same tests as the panel's own `canSave` below. */
  const ruleSaveLeads =
    RULE_SAVE_FOCUS &&
    RULE_SAVE &&
    panelShown &&
    !testOn &&
    ((selection.kind === 'rule' && unsavedIds.includes(selection.id)) ||
      (FALLBACK_SAVES_RULE && selection.kind === 'fallback' && fallbackUnsaved))

  /* --- Check access (test mode) ------------------------------------------------

     Every door does the same housekeeping: Describe it and Read as text give
     the column up (closed, not left latent behind the canvas to come back
     when it shuts), and the panel opens as the door says — none for the bar's
     button and T, the canvas alone, as the page arrives; a view for a door
     that names one. The selection, the folds and the zoom are left as they
     are, under the canvas (`.bb.is-checking`), for the way back: closing
     gives the chain back exactly as it was, and hands focus to the bar's
     button. */
  const enterTest = (panel: CheckPanel | null = null) => {
    /* Without the "Rules added" toast: it would stand over the canvas. ⌘Z
       still takes it all back, once Check access shuts. */
    if (describing) finishDescribe(true)
    setReading(false)
    setReadHover(null)
    /* Check access v1: its panel, on its form, in the right-hand column it takes from Fixes and the published policy. */
    if (BUILDER_CHECK_PANEL) {
      setFixesOpen(false)
      if (!PUBLISHED_LEFT) setPubOpen(false)
      setBasicOpen(true)
      return
    }
    setTesting(true)
    setCheckPanel(panel)
  }
  const startTest = () => enterTest()
  /* The Break-in test, from a guard page's "Open": its view in Check access —
     only while it is offered (hidden, test-mode.ts `PEOPLE_AND_BREAK_IN`);
     otherwise the guard page offers no Open. */
  const openBreakInPage = views.includes('break-in') && canTest ? () => enterTest('break-in') : undefined
  const leaveTest = () => {
    setTesting(false)
    setCheckPanel(null)
    setBasicOpen(false)
  }
  const closeTest = () => {
    leaveTest()
    focusSoon(() => testButton.current?.querySelector<HTMLElement>('button') ?? null)
  }
  const toggleTest = () => (testOn || basicOn ? closeTest() : startTest())
  /* The policy stopped holding while the test was open (a rule edited, unsaved or unfinished): the test closes cleanly,
     focus back on the bar's button, which now says why (test-availability.ts). */
  const closeRef = useRef(closeTest)
  useLayoutEffect(() => {
    closeRef.current = closeTest
  })
  useEffect(() => {
    if (testOff && basicOn) closeRef.current()
  }, [testOff, basicOn])
  /* A view's button on the bar (Past sign-ins), a thing of its own (owner, 19 Oct 2026): from anywhere it opens its
     view; pressed again it closes the whole check, since it was what opened it. */
  const toggleView = (v: CheckView) => {
    if (!testOn) enterTest(v)
    else if (checkPanel === v) closeTest()
    else setCheckPanel(v)
  }
  /* Check access while a view has the panel: back to Check access itself, not closed. */
  const viewOn = testOn && checkPanel !== null && (views as readonly string[]).includes(checkPanel)
  const pressTest = () => (viewOn ? setCheckPanel(null) : toggleTest())
  /* Read as text (describe spec, §7.2). It takes the column from whatever
     holds it — the rule editor, Describe it (closed as Done closes it), or
     Check access — and gives it back on close: a card that is selected gets
     its editor again. Focus returns to the bar's button. */
  const closeRead = () => {
    setReading(false)
    setReadHover(null)
    focusSoon(() => readButton.current?.querySelector<HTMLElement>('button') ?? null)
  }
  const openRead = () => {
    if (describing) finishDescribe(true)
    if (testOn || basicOn) leaveTest()
    setFixesOpen(false)
    setReading(true)
  }
  const toggleRead = () => (readOpen ? closeRead() : openRead())
  /* A sentence pressed: its card is selected, unfolded and brought into view,
     and the text stays open beside it. A rule only the live version still
     has is not on the board to select. */
  const pickFromText = (id: string) => {
    if (id !== 'fallback' && !draft.rules.some((r) => r.id === id)) return
    setSelection(id === 'fallback' ? { kind: 'fallback' } : ruleAt(id))
    openOnly(id)
    setFlash({ id, key: Date.now() })
  }
  /* Back to the builder from Check access: Open policy on this policy, or
     Open rule on one of its rules (a card, the answer's why). The chain as it
     was left — and, for a rule, that card selected, opened in the panel and
     shown on the chain. */
  const backFromCheck = (rule?: string) => {
    if (!rule) return closeTest()
    leaveTest()
    const r = rule === 'fallback' ? null : draft.rules.find((x) => x.id === rule)
    if (rule !== 'fallback' && !r) return
    select(r ? ruleAt(r.id) : { kind: 'fallback' })
    setFlash({ id: rule, key: Date.now() })
    focusSoon(r ? byId(`bb-rule-${r.id}-title`) : () => document.getElementById('bb-terminal-title'))
  }
  const toggleCheckWidth = useCallback(() => setCheckWide((w) => !w), [])
  const focusTestButton = useCallback(() => testButton.current?.querySelector<HTMLElement>('button')?.focus(), [])

  /* --- A fix from Access checks --------------------------------------------------

     "Fix in policy ↗" on a break-in row (owner, 1 Oct 2026: "can we implement
     it in the check part? as a suggestion inside conflicts or somewhere else"
     — then "go with your picks, start building"). The page has no draft, so
     it only previews; the fix is made here, on this draft, the way every
     ready fix on the board is — one commit, Undo in the toast, the save bar
     awake, the leave guard on it — and the card it made or changed is
     selected, opened in the panel and shown on the chain, as Open rule does
     from Check access (`backFromCheck`). Nothing applies, and a plain toast
     says why in a line. Never Check access: the change is read on the chain.

     ONCE per arrival (`firstArrival`): the key is the policy, the card and
     the application, held in a ref, so StrictMode's second run of this effect
     and every later render find it taken. What it does is in a ref rewritten
     every render, as the key handler is: `landArrival` is with the edits,
     below the early return, and an effect runs after the render that defined
     it — only where the policy exists, and where the edition has the
     Break-in test the row came from. */
  const arrived = useRef<string | null>(null)
  const arrival = useRef<() => void>(() => {})
  arrival.current = () => {
    if (arriveFix && saved && ('conflicts' in arriveFix || features.breakInTest)) landArrival(arriveFix)
  }
  const fixKey = arrivalKey(policyId, arriveFix)
  useEffect(() => {
    if (firstArrival(arrived, fixKey)) arrival.current()
  }, [fixKey])

  /* Describe it's thread, reopened from the palette as from the door on the canvas. Guided setup is offered there
     whenever it is on the canvas: any App Access policy but the system one, draft or live. */
  /* Guide me only where its door on the canvas is (Full, `guideMe`). */
  const describeDoorCmd = GUIDED_SETUP
    ? guideMe && guidedOffered(features.describePolicy, saved) && !describeOpen && !testOn && !viewShown
    : !!saved && describeOffered(features.describePolicy, saved) && describeState.turns.length > 0 && !describeOpen && !testOn && !viewShown
  /* Under Check access the chain is hidden under its canvas, so the palette
     offers only what still means something there: the policy's save, the
     sheet, Check access itself, and its views. Nor in Fix's Live view, which reads only (23 Nov 2026 audit). */
  const editing = !testOn && !liveView
  const boardCommands: Cmd[] = [
    /* Not while Describe it is open: the text writes the rules then. */
    ...(describeOpen || !editing ? [] : ([{ id: 'add', label: 'Add a rule', icon: Plus }] as Cmd[])),
    ...(selAt >= 0 && editing && !canvasLocked
      ? ([
          { id: 'dup', label: `Duplicate rule ${selAt + 1} · ${selName}`, kbd: chord(['mod'], 'D', MAC), icon: CopyPlus },
          { id: 'del', label: `Delete rule ${selAt + 1} · ${selName}`, kbd: 'Del', icon: Trash2, danger: true },
        ] as Cmd[])
      : []),
    /* In the bar's words: ⌘↵ saves at once, as the bar's button does (the review went, 23 Sep 2026). */
    ...(toPublish && !publishedOnScreen ? ([{ id: 'publish', label: v3s.on ? v3s.primaryLabel : (fixSaveLabel ?? (features.publish ? 'Publish policy' : 'Save policy')), kbd: chord(['mod'], 'Enter', MAC), icon: Check }] as Cmd[]) : []),
    /* Undo and Redo where the dock has them (V1, `showHistory`). */
    ...((canUndo(hist) || backToChooser) && editing && showHistory ? ([{ id: 'undo', label: 'Undo', kbd: chord(['mod'], 'Z', MAC), icon: Undo2 }] as Cmd[]) : []),
    ...(canRedo(hist) && editing && showHistory ? ([{ id: 'redo', label: 'Redo', kbd: chord(['mod', 'shift'], 'Z', MAC), icon: Redo2 }] as Cmd[]) : []),
    /* Not in test mode, where the column is never hidden (the ⌘\ handler says why). */
    ...(hasSubject && !testOn && !basicOn ? ([{ id: 'panel', label: inspOpen ? 'Hide the panel' : 'Show the panel', kbd: chord(['mod'], '\\', MAC), icon: PanelRightClose }] as Cmd[]) : []),
    { id: 'keys', label: 'Keyboard shortcuts', kbd: '?', icon: Keyboard },
    /* Where the bar offers its button: from V3, on a policy with a rule (T's own test, above). */
    /* Check access v1's panel open: the same command closes it, and says so. */
    ...(basicOn
      ? ([{ id: 'try', label: `Close ${BUILDER_CHECK}`, kbd: 'T', icon: LogIn }] as Cmd[])
      : canTest && (draft.rules.length > 0 || testOn) && (testOn || !testOff) ? ([{ id: 'try', label: testOn ? `Close ${BUILDER_CHECK}` : BUILDER_CHECK, kbd: 'T', icon: LogIn }] as Cmd[]) : []),
    ...(testOn ? views.map((v) => ({ id: `view:${v}`, label: DOCK_TAB_LABEL[v], icon: VIEW_ICON[v] }) as Cmd) : []),
    ...(describeDoorCmd ? ([{ id: 'describe', label: GUIDED_SETUP ? 'Guide me' : 'Describe it', icon: GUIDED_SETUP ? ListChecks : PenLine }] as Cmd[]) : []),
    ...(editing ? draft.rules.map((r, i) => ({ id: `rule:${i}`, label: `Go to rule ${i + 1} · ${r.name}`, icon: ListOrdered }) as Cmd) : []),
  ]

  /* The status choices in the bar's ⋯, the pill beside the name a plain status (rollout.ts `statusInMenu`, 23 Nov
     2026). The same switch the pill's menu was (use-status-change.tsx): the same confirms, Before turning on and
     refusals. Its callbacks are defined further down, so they are read through a ref set before the bar renders. */
  const statusCalls = useRef<{ fix?: (next: RuleSet, toast: string) => void; reveal?: (i: number | null) => void; gaps?: (left: readonly RuleGap[]) => void }>({})
  const menuStatus = useStatusChange({
    unsaved: boardEdits !== undefined,
    edits: boardEdits,
    onEditsFix: (next, toast) => statusCalls.current.fix?.(next, toast),
    onRevealRule: (i) => statusCalls.current.reveal?.(i),
    onOpenBreakIn: openBreakInPage,
    /* Make active refused for an empty part: said under the fields, as a refused save is (rule-gaps.ts). */
    onGaps: (left) => statusCalls.current.gaps?.(left),
  })
  const movedStatus = useMovedState(saved)
  /* "View and edit": a draft on an application is made active from the view in one press (it publishes), and while
     the policy is not active Make active is the view's button, so the ⋯ does not say it twice (owner, 24 Nov 2026:
     "if the thing is active once, move the Active part to the three-dot"). */
  const viewOptions = viewShown && saved ? statusOptions(saved, { monitor: monitorOffered(store.features), draftActivates: true }) : []
  /* With no application there is no Make active anywhere (owner, 24 Nov 2026), even on a seed that is stored Inactive. */
  const viewHasApps = !!saved && (saved.isSystem === true || saved.appIds.length > 0)
  const viewMakesActive = viewShown && !post && viewHasApps && viewOptions.some((o) => o.target === 'active')
  /* Simple: no Make active / Make inactive anywhere; Save policy decides (owner, 25 Nov 2026: "save means active"). */
  const statusItems: MenuItem[] =
    STATUS_IN_MENU && saved && !movedStatus.review && !statusHidden && !simple
      ? [
          ...statusOptions(saved, { monitor: monitorOffered(store.features), draftActivates: viewEdit })
            .filter((o) => !((viewMakesActive || (viewEdit && !post && !viewHasApps)) && o.target === 'active'))
            .map((o) => ({ id: `status:${o.target}`, label: STATUS_VERB[o.target], icon: STATUS_ICON[o.target] })),
          ...(offersMonitoringView(saved, { monitor: monitorOffered(store.features) }) ? [{ id: 'status:view', label: 'View monitoring', icon: Eye }] : []),
        ]
      : []
  const pickStatus = (id: string) => {
    if (!saved) return
    if (id === 'status:view') return menuStatus.viewMonitoring(saved.id)
    menuStatus.request(saved, id.slice('status:'.length) as StatusTarget)
  }

  /* A scratch policy opens on its default (rollout `scratchStartsDeny`; owner, 15 Dec 2026: "no need to add a rule by
     default; make the global policy card expanded and the right-side form open"): "Nothing else matched" is Deny from
     the start, its card open and its form in the panel. The Deny is where the policy starts, not an edit, so it is no
     step for Undo. Once a visit. Above the early return for a deleted policy, so the hooks run on every render. */
  const seeded = useRef(false)
  useEffect(() => {
    if (!SCRATCH_DENY || seeded.current || !scratch || liveView || describing || post) return
    if (draft.rules.length > 0 || draft.isSystem) return
    seeded.current = true
    if (!canUndo(hist) && draft.fallback?.decision !== 'deny')
      setHist(historyOf({ ...draft, fallback: { ...(draft.fallback ?? fallbackRule()), decision: 'deny' } }))
    openOnly('fallback')
    select({ kind: 'fallback' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scratch, draft.rules.length])

  if (!saved) return <div className="bpage">This policy no longer exists.</div>

  /* --- Edits -------------------------------------------------------------------- */
  /** Commits an edit and returns what went into the history: the edit itself, or the edit with its default turned. */
  const commitDraft = (edit: Policy): Policy => {
    /* The first rule turns an untouched "Nothing else matched" to Deny and the last turns it back, in this same entry,
       so one Undo takes the rule and the turn together (default-flip.ts, rollout.ts `defaultFlips`). */
    const flip = defaultFlip(draft, edit)
    const next = flip ? withFlip(edit, flip) : edit
    if (flip) noteFlip(flip)
    lastCommitted.current = next
    setHist((h) => {
      /* Applications Guided setup chose and nothing saved yet ride on to the next entry (`pendingApps`). */
      const m = pendingApps.get(h.present)
      if (m && !pendingApps.has(next)) pendingApps.set(next, m)
      return commit(h, next)
    })
    return next
  }
  /* The turn's note. A screen reader hears it from the live region beside it (`flipSaid`), since the note takes no focus. */
  const noteFlip = (flip: DefaultFlip) => setFlipNote({ flip, stamp: Date.now() })
  /* Every removal says what went, with Undo, for six seconds (owner, 21 Sep
     2026). Undo steps back only while the removal is still the latest edit: a
     press after anything else has changed would undo THAT instead, so it says
     where the full history is rather than guessing. Call it straight after the
     commit it describes, in the same event. */
  /* Where the full history is: the dock's Undo, from V1. The first build has no Undo but the toast's own, so there
     the toast says only why nothing changed, in the words the other surfaces use. */
  const laterChanges = showHistory ? `Other changes came after it. Use Undo in the toolbar (${chord(['mod'], 'Z', MAC)}).` : 'Other changes came after it.'
  const offerUndo = (what: string) => {
    const after = lastCommitted.current
    store.showToast(what, {
      label: 'Undo',
      run: () => {
        if (!alive.current) return
        if (after && histNow.current.present === after) {
          moveHistory(undo(histNow.current))
          store.showToast('Restored')
        } else {
          store.showToast(laterChanges)
        }
      },
    })
  }
  /* Through `patchRule` in model.ts: a who patch is normalised and never touches
     the WHEN, and a rule taken back to everyone compares as JSON equal to the
     rule that never had a who — with the key kept in place, so removing a group
     and adding it back leaves the save bar dark. */
  const patchRule = (i: number, p: Partial<Rule>) =>
    commitDraft({ ...draft, rules: draft.rules.map((r, j) => (j !== i ? r : patchOne(r, p))) })
  /* By id, for the walkthrough.

     Everything else on this surface holds an index, because it got one from the
     list it was rendering. The tour does not: it follows ONE rule across five
     steps while the reader stays free to reorder, duplicate and delete around
     it, and an index would silently re-point at whatever took the slot. The
     same argument `model.ts` makes for keying the selection by id. */
  const patchRuleById = (id: string, p: Partial<Rule>) => {
    const i = draft.rules.findIndex((r) => r.id === id)
    if (i >= 0) patchRule(i, p)
  }
  /* A hand edit marks the default as the admin's, so it never turns for them (default-flip.ts `adminFallback`). */
  const patchFallback = (p: Partial<Rule>) => commitDraft({ ...draft, fallback: adminFallback(draft.fallback, p) })
  /* Email alerts for the whole policy: a setting of the policy, saved straight onto it as its name is, not a rule
     edit (owner, 4 Dec 2026: "as is common in general settings"). */
  const saveAlerts = (alerts: EmailAlerts) => {
    const latest = store.policyById(saved.id) ?? saved
    store.savePolicy({ ...latest, emailAlerts: asPolicy(alerts) })
    store.showToast('Email alerts saved')
  }
  const alertsScope: EmailAlertsScope | undefined = EMAIL_ALERTS && !post ? { policy: saved.emailAlerts, savePolicy: saveAlerts } : undefined
  /* The note's Allow instead: the policy stays open, and that is now the admin's choice. */
  const allowInstead = () => {
    const allow = withFlip(draft, 'to-allow').fallback
    if (allow) commitDraft({ ...draft, fallback: { ...allow, setBy: 'admin' } })
    setFlipNote(null)
  }
  allowRef.current = allowInstead

  const insert = (rule: Rule, at: number) => {
    const rules = [...draft.rules]
    rules.splice(at, 0, rule)
    commitDraft({ ...draft, rules })
    /* Through `select`, which is the only door — this line has bypassed it
       since it was written, so inserting a rule with the panel collapsed gave
       you a selected card and no panel. */
    select(ruleAt(rule.id))
  }

  /* No selection fix-up. The selection names the rule, so moving the rule
     moves the selection with it — this used to re-point the index at the
     destination slot, which was right for the dragged rule and wrong for
     every other selection the move shifted. */
  const move = (from: number, to: number) => {
    if (to < 0 || to >= draft.rules.length || from === to) return
    const rules = [...draft.rules]
    const [r] = rules.splice(from, 1)
    rules.splice(to, 0, r)
    commitDraft({ ...draft, rules })
  }

  /* Says what it did and how to get it back, and puts focus on the rule that
     took its place — the delete button went with the card, and focus on <body>
     is where the next Delete would act on the board. */
  const remove = (i: number) => {
    const gone = draft.rules[i]
    if (!gone) return
    const next = draft.rules[i + 1] ?? draft.rules[i - 1]
    commitDraft({ ...draft, rules: draft.rules.filter((_, j) => j !== i) })
    if (selection.kind === 'rule' && selection.id === gone.id) setSelection({ kind: 'none' })
    offerUndo(`Rule ${i + 1} deleted`)
    /* With no rule left, the empty chain's `+` when the canvas stays up (a
       scratch policy), or the chooser's first button when it comes back. */
    focusSoon(
      next
        ? byId(`bb-rule-${next.id}-title`)
        : () => document.querySelector<HTMLElement>('[data-tour="add-rule"]') ?? document.querySelector<HTMLElement>('.bb__empty button'),
    )
  }
  /* One " (copy)" suffix, numbered, never stacked. */
  const duplicate = (i: number) =>
    insert(reidRule({ ...draft.rules[i], name: copyName(draft.rules[i].name, draft.rules.map((r) => r.name)) }), i + 1)

  /* Rules from another policy, under the ones here, as one edit: Undo takes them all back, and nothing is saved until
     Save policy. The panel lands on the first of them, as a template's does. */
  const copyRules = (source: Policy, picked: Rule[]) => {
    const copies = copiedRules(picked, draft.rules)
    if (copies.length === 0) return
    commitDraft({ ...draft, rules: [...draft.rules, ...copies] })
    select(ruleAt(copies[0].id))
    offerUndo(`${rulesSaid(copies.length)} copied from ${source.name}. Not saved yet.`)
    focusSoon(byId(`bb-rule-${copies[0].id}-title`))
  }

  /* A template, applied to a policy that already exists.

     One `commitDraft`, which is the whole point of routing it through here:
     the rules land on the undo stack, `unsaved` notices, and Review & publish
     wakes up. `setHist(historyOf(next))` would look identical on screen and be
     un-undoable — that call belongs to publish and discard, and undo is the
     only thing standing between a mis-clicked template and lost work.

     Rules ONLY — the policy audience is left as it is. A `Scenario`'s audience
     is written into each built rule's `who` instead (`buildTemplate`), so a
     template for Contractors stays a template for Contractors on a policy that
     governs everyone. Dropping it widened those rules, Deny rules included.
     The policy audience is not the place: `unsaved` compares rules and the
     fallback, and the board neither shows nor edits it.

     A rule whose own who shares nobody with the template's audience would apply
     to nobody, and a who cannot store "nobody", so `buildTemplate` leaves it
     out and names it. The toast says how many. If that is every rule, nothing
     is applied: replacing the policy's rules with an empty list is not what
     anybody pressed the template for.

     The panel lands on rule 1 rather than on nothing, the same courtesy
     `insert` does — five rules arriving with an empty inspector beside them
     reads as a screen that has not finished loading. */
  /* Zones and device profiles the tenant does not have are cleared from the
     built rules (`buildTemplate`), so the condition reads "Choose…" and the
     blank-value check names it, rather than pointing at an id that never
     existed. A template with nothing to apply is refused, whatever the reason. */
  /* A policy the product named takes the template's name, saved straight to the policy as the bar's rename is
     (`templateName`; owner, 29 Oct 2026: one way in, so New policy → Use a template ends where the Templates page's
     Use does). The entries either side of the apply keep the two names for Undo and Redo (`templateNames`). */
  const applyTemplate = (t: Scenario) => {
    const build = buildTemplate(t, store.users, { zones: store.zones, fingerprints: store.fingerprints })
    const blocked = templateBlocker(t, build)
    if (blocked) {
      store.showToast(blocked)
      return
    }
    const built = build.rules
    const before = histNow.current.present
    /* Keyed to what the history holds, which is a new object when the default turned with these rules. */
    const next = commitDraft({ ...draft, rules: built })
    const stored = store.policyById(saved.id) ?? saved
    const others = store.policies.filter((p) => p.id !== stored.id).map((p) => p.name)
    const name = templateName(stored.name, t.name, others, templateGiven.current)
    if (name !== stored.name) {
      store.savePolicy({ ...stored, name })
      templateGiven.current.add(name)
      templateNames.current.set(before, stored.name)
      templateNames.current.set(next, name)
    }
    select(ruleAt(built[0].id))
    store.showToast(`${t.name} applied. Not saved yet.${templateGaps(build)}`)
    focusSoon(byId(`bb-rule-${built[0].id}-title`))
  }

  /* --- Describe it ------------------------------------------------------------

     The panel hands over its reading; the board composes it (describe-model.ts)
     and writes the rules and the last row as ONE history entry per opening of
     the panel. Applications are saved to the policy as the answer changes, as
     the start node's pane saves them; the name and the audience once, at ×.

     The thread (V4 §4.1) lives here for the visit, with the reading: closing
     keeps it, and the door on the canvas reopens it as it was. Opening closes
     Check access and Read as text; Check access closes it (`enterTest`). */
  const openDescribe = () => {
    if (testOn || basicOn) leaveTest()
    /* Guided setup keeps the selection — the card it opens on is its context — and writes nothing on opening. */
    if (GUIDED_SETUP) {
      setReading(false)
      setReadHover(null)
      setDescribing(true)
      return
    }
    const stored = store.policyById(saved.id) ?? saved
    session.current = describeSession(stored.audience, present.fallback, stored.appIds)
    /* A thread goes on keeping its cards' ids from opening to opening, so a
       follow-up changes a card rather than replacing it. A new one starts afresh. */
    if (describeState.turns.length === 0) describeIds.current = new Map()
    openedWith.current = describeState
    /* The entry the panel opens on stands for the thread as it is: an Undo
       back to it brings this thread back with it. */
    threadMarks.current.set(histNow.current.present, { thread: describeState, facts: factsOf(stored) })
    setSelection({ kind: 'none' })
    setDescribeState((st) => withDraftApps(st, stored.appIds))
    setReading(false)
    setReadHover(null)
    setDescribing(true)
  }
  /* The canvas's door into Describe it (DescribeMagic.tsx): offered where Describe it is; the selected card is named
     in it as the context it opens on (owner, 19 Oct 2026). It is also the way back to a closed thread. */
  const describeBar =
    /* Not in the "View and edit" view, which reads only: Edit first. */
    DESCRIBE_BAR && !!saved && (GUIDED_SETUP ? guidedOffered(features.describePolicy, saved) : describeOffered(features.describePolicy, saved)) && !testOn && !readOpen && !describeOpen && !viewShown
  const barContext: DescribeContext | null = (() => {
    if (selection.kind === 'rule') {
      const at = draft.rules.findIndex((x) => x.id === selection.id)
      const rule = draft.rules[at]
      return rule ? { label: `Rule ${at + 1} · ${rule.name.trim() || 'Untitled rule'}` } : null
    }
    /* Guided setup takes a rule as its context, never the last row (its Everyone else tiles are always at hand), so
       the door names only what the panel opens on. */
    if (selection.kind === 'fallback' && !GUIDED_SETUP) return { label: 'Nothing else matched' }
    return null
  })()
  /* A composed draft from the answers: the last row the thread found when it
     began, where the answers give none. The rules the admin added by hand
     stay (`describeWritten`). */
  const composeDescribed = (st: DescribeState, base: Policy) =>
    describedDraft(base, st.reading.answers, describeTenant, describeIds.current, st.origin ? st.origin.fallback : session.current?.fallbackBefore, describeWritten.current)
  /* The entry a write left as the present, while it is this opening's own,
     stands for the thread that wrote it and the facts beside it. */
  const markWrite = (s: DescribeSession, present: Policy, thread: DescribeState, facts: PolicyFacts) => {
    if (s.wrote && s.last === present) threadMarks.current.set(present, { thread, facts })
  }
  const writeDescribe = (next: DescribeState, write: boolean) => {
    const answers = next.reading.answers
    /* Applications the text did not name are the policy's own, shown as they are. */
    const shown = answers.apps.origin === 'text' || answers.apps.origin === 'picked' ? next : withDraftApps(next, saved.appIds)
    setDescribeState(shown)
    if (!write || !session.current) return
    const { policy: composed, sources: from } = composeDescribed(shown, draft)
    /* The checks go in the same entry as the rules they were tried on, so
       Save policy stores them and Undo takes them back with the rules. */
    const policy = features.draftChecks ? withChecks(composed, shown.reading.answers, { ...checkCtx, sources: from }) : composed
    const before = bodyOf(histNow.current.present)
    const { hist: h, session: s } = writeDescribed(histNow.current, policy, session.current)
    session.current = s
    if (h !== histNow.current) {
      lastCommitted.current = h.present
      histNow.current = h
      setHist(h)
      const ids = changedCards(before, bodyOf(h.present))
      if (ids.length > 0) setFresh((f) => ({ ids, n: (f?.n ?? 0) + 1 }))
    }
    setSources(from)
    const latest = store.policyById(saved.id) ?? saved
    let appIds = latest.appIds
    const apps = answers.apps
    if (apps.origin === 'text' || apps.origin === 'picked') {
      appIds = apps.value ?? []
      if (JSON.stringify(latest.appIds) !== JSON.stringify(appIds)) {
        store.savePolicy({ ...latest, appIds })
        leftFacts.current = { ...(leftFacts.current ?? factsOf(latest)), appIds }
      }
    }
    markWrite(s, h.present, shown, { ...factsOf(latest), appIds })
  }
  /* A message sent from the composer, an example or a follow-up chip.

     `hold` (describe-stage.ts): the turn shows in the panel now, and the board is written when the panel's steps reach
     the canvas (`commitDescribe`), so the cards arrive when the panel says they do. Closing the panel commits first. */
  const sendDescribe = (message: string, hold = false) => {
    if (!session.current) return
    const latest = store.policyById(saved.id) ?? saved
    /* The applications are the store's: the draft's own copy goes stale when an answer saves them. */
    const board = { ...bodyOf(histNow.current.present), appIds: latest.appIds }
    const next = sendTurn(describeState, message, { dict: dictionaryOf(describeTenant), tenant: describeTenant, board, audience: latest.audience, view: describeBoard })
    if (next === describeState) return
    if (!hold) {
      writeDescribe(next, true)
      return
    }
    heldDescribe.current = next
    setCooking(true)
    writeDescribe(next, false)
  }
  const commitDescribe = () => {
    const held = heldDescribe.current
    heldDescribe.current = null
    setCooking(false)
    if (held) writeDescribe(held, true)
  }
  /* The latest turn's Undo: the board, the text and the reading as they were
     before it — in the history as this opening's one entry (describe-session.ts).
     The first turn's goes back to the chooser, as the toast's Undo does. */
  const undoDescribeTurn = () => {
    const out = undoTurn(describeState)
    if (!out || !session.current) return
    const now = histNow.current.present
    const to: Policy = { ...now, rules: out.board.rules, fallback: out.board.fallback, checks: out.board.checks }
    const { hist: h, session: s } = revertDescribed(histNow.current, to, session.current)
    session.current = s
    if (h !== histNow.current) {
      lastCommitted.current = h.present
      histNow.current = h
      setHist(h)
    }
    /* The applications the turn found: a turn that named others saved them
       straight to the policy, so its Undo hands the old ones back. */
    const stored = store.policyById(saved.id) ?? saved
    const appIds = out.board.appIds ? [...out.board.appIds] : stored.appIds
    if (JSON.stringify(stored.appIds) !== JSON.stringify(appIds)) store.savePolicy({ ...stored, appIds })
    if (!out.first) {
      const shown = withDraftApps(out.state, appIds)
      setDescribeState(shown)
      setSources(composeDescribed(shown, h.present).sources)
      const ids = changedCards(bodyOf(now), out.board)
      if (ids.length > 0) setFresh((f) => ({ ids, n: (f?.n ?? 0) + 1 }))
      const facts = { ...factsOf(stored), appIds }
      leftFacts.current = { ...(leftFacts.current ?? facts), appIds }
      markWrite(s, h.present, shown, facts)
      return
    }
    const origin = describeState.origin
    setDescribeState(out.state)
    setDescribing(false)
    setTracing(null)
    setHoverLast(false)
    setSources({})
    setFresh(null)
    session.current = null
    openedWith.current = null
    const name = nameBack(stored.name)
    const audience = origin ? origin.audience : stored.audience
    if (name !== stored.name || JSON.stringify(stored.audience) !== JSON.stringify(audience)) store.savePolicy({ ...stored, name, audience, appIds })
    /* The present stands for the empty thread now, and the facts from before it. */
    const facts = { name, audience, appIds }
    leftFacts.current = facts
    threadMarks.current.set(h.present, { thread: out.state, facts })
    if (h.present.rules.length === 0) setScratch(false)
    /* Back on the chooser, on the card it came from. */
    focusSoon(
      () =>
        [...document.querySelectorAll<HTMLElement>('.bb__empty .bb__start2')].find((b) => b.querySelector('strong')?.textContent === 'Describe it') ??
        document.querySelector<HTMLElement>('.bb__empty .bb__start2') ??
        document.getElementById('bb-start'),
    )
  }
  /* The close button, Esc — and Check access or Read as text, which take
     the board (`quiet`: no toast over the column they open). Keeps
     everything, and saves the name and audience the thread gives. */
  const finishDescribe = (quiet = false) => {
    if (!describing) return
    if (GUIDED_SETUP) return closeGuided()
    commitDescribe()
    setDescribing(false)
    setTracing(null)
    setHoverLast(false)
    setFresh(null)
    const s = session.current
    session.current = null
    openedWith.current = null
    /* Whenever there is a thread, not only after this opening wrote: a
       thread a Redo brought back has rules on the board and no name yet. */
    if (describeState.turns.length > 0) {
      const latest = store.policyById(saved.id) ?? saved
      const facts = saveFacts(latest)
      const all = { ...factsOf(latest), ...facts }
      leftFacts.current = all
      threadMarks.current.set(histNow.current.present, { thread: describeState, facts: all })
    }
    if (!s?.wrote) {
      focusSoon(() => document.querySelector<HTMLElement>('.bdsc-door') ?? document.getElementById('bb-start') ?? document.querySelector<HTMLElement>('.bb__empty button'))
      return
    }
    /* The canvas stays up, as it does after "Start from scratch". */
    setScratch(true)
    const after = histNow.current.present
    if (!quiet)
      store.showToast(RULES_ADDED, {
        label: 'Undo',
        run: () => {
          if (!alive.current) return
          const back = undoDescribed(histNow.current, after, s)
          if (!back) {
            store.showToast(laterChanges)
            return
          }
          /* The thread, the name, the audience and the applications as this
             opening found them, with the rules (`moveHistory`); no rules
             left, and the chooser comes back. */
          moveHistory(back.hist)
          store.showToast('Restored')
        },
      })
    const first = after.rules[0]
    focusSoon(first ? byId(`bb-rule-${first.id}-title`) : () => document.getElementById('bb-start'))
  }
  /* --- Guided setup ------------------------------------------------------------

     Every action is planned on the board as it stands (guided-setup.ts) and
     held while the panel plays it; the panel's canvas beat writes it here as
     ONE history entry (`commitGuided`) — an ordinary edit, unsaved until Save
     policy, that the bar's Undo and Redo, Discard and the panel's Undo all
     move through. Nothing is written before the beat, and nothing is written
     to the stored policy at all: the audience never, and the applications an
     Add rule chooses ride on the entry (`pendingApps`) until Save policy
     stores them with the rules. On a policy that decides sign-ins the start
     node's checks before saving applications run first, as its pane runs
     them. */
  const guidedCutoffs = () => {
    if (guidedCut.current?.tenant !== describeTenant) guidedCut.current = { tenant: describeTenant, cut: dictionaryOf(describeTenant).cutoffs }
    return guidedCut.current.cut
  }
  /* The board as a plan reads it: its rules and last row, the applications it shows, and the policy's audience. */
  const guidedBoard = (p: Policy, stored: Policy) => ({ rules: p.rules, fallback: p.fallback, appIds: viewEdit ? p.appIds : (pendingOn(p, stored) ?? stored.appIds), audience: stored.audience })
  const runGuided = (act: GuidedAct) => {
    if (guidedHeld.current) return
    const latest = store.policyById(saved.id) ?? saved
    const appsBefore = [...guidedBoard(histNow.current.present, latest).appIds]
    const go = (a: GuidedAct) => {
      const base = histNow.current.present
      const plan = planGuided(guidedBoard(base, store.policyById(saved.id) ?? saved), a, describeTenant, guidedCutoffs())
      guidedSeq.current += 1
      const entry: GuidedEntry = { id: guidedSeq.current, act: a, plan, base, after: null, wrote: false, appsBefore }
      guidedHeld.current = entry
      setCooking(true)
      setGuidedLog((l) => [...l, entry])
    }
    if (act.kind !== 'add' || sameSet(act.pick.apps, appsBefore)) return go(act)
    const proceed = (ids: readonly string[]) => go({ ...act, pick: { ...act.pick, apps: [...ids] } })
    if (!appsGuard.guards(latest)) return proceed(act.pick.apps)
    guidedApps.current = proceed
    appsGuard.check(latest, [...act.pick.apps], (ids) => proceed(ids))
  }
  /* The canvas beat. A board that moved since the plan — an edit beside it, an Undo — is planned again first. */
  const commitGuided = (id: number) => {
    const held = guidedHeld.current
    if (!held || held.id !== id) return
    guidedHeld.current = null
    setCooking(false)
    const present = histNow.current.present
    const stored = store.policyById(saved.id) ?? saved
    const board = guidedBoard(present, stored)
    const plan = present === held.base ? held.plan : planGuided(board, held.act, describeTenant, guidedCutoffs())
    const appsChange = !sameSet(plan.appIds, board.appIds)
    let after = present
    let wrote = false
    if (plan.changed || appsChange) {
      const planned: Policy = { ...present, rules: plan.rules, fallback: plan.fallback, ...(appsChange ? { appIds: [...plan.appIds] } : null) }
      /* A first rule added here, or the last deleted, turns the default as the + and Delete do (default-flip.ts). */
      const flip = defaultFlip(present, planned)
      const next = flip ? withFlip(planned, flip) : planned
      /* "View and edit": the applications are the draft's own, so no mark over the stored list. */
      const mark = viewEdit ? undefined : appsChange ? { apps: [...plan.appIds], over: [...stored.appIds] } : pendingApps.get(present)
      if (mark) pendingApps.set(next, mark)
      const h = commit(histNow.current, next)
      if (h !== histNow.current) {
        lastCommitted.current = h.present
        histNow.current = h
        setHist(h)
        after = h.present
        wrote = true
        if (flip) noteFlip(flip)
        const ids = changedCards(bodyOf(present), bodyOf(h.present))
        if (ids.length > 0) setFresh((f) => ({ ids, n: (f?.n ?? 0) + 1 }))
      } else if (mark) pendingApps.set(present, mark)
    }
    setGuidedLog((l) => l.map((e) => (e.id === id ? { ...e, plan, after, wrote } : e)))
    /* The rule it added or changed becomes the context, so its quick actions are the next step. */
    if (plan.focus && plan.rules.some((r) => r.id === plan.focus)) {
      setSelection(ruleAt(plan.focus))
      openOnly(plan.focus)
      setInspOpen(true)
    } else if (held.act.kind === 'delete') setSelection({ kind: 'none' })
  }
  /* Whether an action's write is still on the board: it is the present, or under the present with no Discard since —
     or it was saved. The toolbar's Undo and Redo move an action out of force and back, as the panel's Undo does. */
  const guidedInForce = (e: GuidedEntry): boolean => {
    if (!e.wrote || !e.after || e.kept) return true
    if (hist.present === e.after) return true
    const k = hist.past.indexOf(e.after)
    return k >= 0 && ![...hist.past.slice(k + 1), hist.present].some((p) => discards.has(p))
  }
  const guidedUndone = new Set(guidedLog.filter((e) => !guidedInForce(e)).map((e) => e.id))
  /* The panel's Undo, on its latest action while that action's write is still the present: one step back through the
     board's history, so the bar's Redo brings it back. Its applications go back with it; nothing was saved. */
  const undoGuided = (id: number) => {
    const e = guidedLog.find((x) => x.id === id)
    if (!e || !e.after || !e.wrote) return
    if (histNow.current.present !== e.after) {
      store.showToast(laterChanges)
      return
    }
    moveHistory(undo(histNow.current))
    setFresh(null)
  }
  /* The selected card is the panel's context; anything else, a new rule. */
  const guidedContext = (() => {
    if (selection.kind !== 'rule') return null
    const label = ruleLabel(draft.rules, selection.id)
    return label ? { ruleId: selection.id, label } : null
  })()
  const lastGuided = guidedLog.length > 0 ? guidedLog[guidedLog.length - 1] : null
  const guidedUndoable = lastGuided && lastGuided.wrote && lastGuided.after && lastGuided.after === hist.present && !lastGuided.kept ? lastGuided.id : null
  /* The checks before saving applications, when they open their page: confirmed, the Add rule goes on. */
  const guidedAppsPage = GUIDED_SETUP ? appsGuard.page({ primaryLabel: 'Add rule', onConfirm: (ids) => guidedApps.current?.(ids) }) : null
  /* × and Esc, Check access and Read as text: an action still playing is written first, and the door has the focus. */
  const closeGuided = () => {
    const held = guidedHeld.current
    if (held) commitGuided(held.id)
    setDescribing(false)
    setCooking(false)
    setFresh(null)
    focusSoon(() => document.querySelector<HTMLElement>('.bb__magic') ?? document.getElementById('bb-start'))
  }
  const guidedPanel = guidedOpen ? (
    <GuidedSetup
      tenant={describeTenant}
      draft={draft}
      context={guidedContext}
      side={guidedSide}
      log={guidedLog}
      undoable={guidedUndoable}
      undone={guidedUndone}
      cutoffs={guidedCutoffs()}
      appsTaken={(id) => ownerOf(id, store.policies, saved.id)?.name}
      onSide={(s) => {
        /* Across the canvas the panel is drawn anew: an action still playing is written first. */
        if (s === 'right' || guidedSide === 'right') {
          const held = guidedHeld.current
          if (held) commitGuided(held.id)
        }
        setGuidedSide(s)
      }}
      onContext={(id) => (id ? select(ruleAt(id)) : setSelection({ kind: 'none' }))}
      onAct={runGuided}
      onCommit={commitGuided}
      onUndo={undoGuided}
      onClose={closeGuided}
    />
  ) : null

  /* The name and audience the thread's answers give, as Done saves them —
     for a save made before they are on the policy: the panel still open, or
     a thread a Redo brought back. Null with no thread, or once the policy is
     no longer a draft Describe it writes to. */
  function factsToSave(p: Policy): { name: string; audience: Policy['audience'] } | null {
    const st = describeNow.current
    if (st.turns.length === 0 || !describeOffered(features.describePolicy, p)) return null
    const taken = store.policies.filter((x) => x.id !== p.id).map((x) => x.name)
    const found = doneFacts(p, st.reading.answers, describeTenant, taken)
    /* The audience is the thread's only while nothing else has set it: the
       start node's pane saves Who straight to the policy (13 Oct 2026), and a
       later save must not put the thread's answer back over it. */
    const ours = threadAudience.current ? JSON.stringify(p.audience) === JSON.stringify(threadAudience.current) : p.audience.everyone
    const facts = ours ? found : { ...found, audience: p.audience }
    return facts.name === p.name && JSON.stringify(facts.audience) === JSON.stringify(p.audience) ? null : facts
  }
  /* Those facts saved straight to the policy, as Done does; the name it
     replaced is kept, for an Undo back to the chooser to give back. */
  function saveFacts(p: Policy): { name: string; audience: Policy['audience'] } | null {
    const facts = factsToSave(p)
    if (!facts) return null
    if (facts.name !== p.name) describedName.current = { from: p.name, to: facts.name }
    threadAudience.current = facts.audience
    store.savePolicy({ ...p, ...facts })
    return facts
  }
  /* A draft as a save stores it: with the thread's name and audience. */
  function withDescribed(d: Policy): Policy {
    const facts = factsToSave({ ...d, status: saved?.status ?? d.status })
    return facts ? { ...d, ...facts } : d
  }
  /* After a save made with the panel open: a draft Describe it still writes
     to keeps the panel, as a fresh opening from what was saved; anything
     else closes it, with nothing more to say. */
  function afterSave(p: Policy) {
    savedMark.current = { thread: describeNow.current, facts: factsOf(p) }
    threadMarks.current.set(histNow.current.present, { thread: describeNow.current, facts: factsOf(p) })
    leftFacts.current = factsOf(p)
    if (!describingNow.current) return
    /* Guided setup works on a live policy as on a draft: it stays open. */
    if (GUIDED_SETUP) return
    if (describeOffered(features.describePolicy, p)) {
      session.current = describeSession(p.audience, histNow.current.present.fallback, p.appIds)
      openedWith.current = describeNow.current
      return
    }
    setDescribing(false)
    setTracing(null)
    setHoverLast(false)
    setFresh(null)
    session.current = null
    openedWith.current = null
  }
  /* A move through the board's own history — Undo, Redo, Discard, a toast's
     Undo — with Describe it's thread brought along: the entry it lands on
     stands for a thread and the facts beside it (`threadMarks`), and the
     thread becomes that one. It went on describing rules the move had taken
     away. */
  function moveHistory(next: History) {
    if (next === histNow.current) return
    histNow.current = next
    setHist(next)
    /* Either side of a template's apply, the name that entry stands for (`templateNames`). */
    const named = templateNames.current.get(next.present)
    const stored = store.policyById(policyId)
    if (named && stored && stored.name !== named && productNamed(stored.name, templateGiven.current)) store.savePolicy({ ...stored, name: named })
    const land = threadMarks.current.get(next.present)
    if (!land || land.thread === describeNow.current) return
    const p = store.policyById(policyId)
    let appIds = p?.appIds ?? []
    let audience = p?.audience ?? next.present.audience
    if (p && land.facts) {
      const now = factsOf(p)
      const back = factsBack(now, leftFacts.current ?? now, land.facts)
      if (!sameFacts(back, now)) store.savePolicy({ ...p, name: back.name, audience: back.audience, appIds: [...back.appIds] })
      leftFacts.current = back
      appIds = [...back.appIds]
      audience = back.audience
    }
    const thread = land.thread
    describeNow.current = thread
    setDescribeState(withDraftApps(thread, appIds))
    setFresh(null)
    setSources(thread.turns.length > 0 ? composeDescribed(thread, next.present).sources : {})
    if (describingNow.current) {
      /* A fresh opening on the thread it now shows: its next write is a step
         of its own, and the toast's Undo comes back to here. */
      session.current = describeSession(audience, next.present.fallback, appIds)
      openedWith.current = thread
    } else if (thread.turns.length === 0 && next.present.rules.length === 0) setScratch(false)
  }
  /* A check pressed (describe spec, §5.4): the panel closes as Done closes it
     — without the toast, which would stand over the canvas — and Check
     access opens on this draft with the check's sign-in, played from the
     engine. Whatever an earlier Check access left is let go, so it is this
     sign-in that plays (PolicyCheck.tsx starts from the session's). */
  const tryCheck = (facts: SignInFacts) => {
    if (!canTest) return
    testingSession.loadBoard(saved.id, formOf(facts, store.zones))
    checkKept.current = null
    startTest()
  }
  const goFromDescribe = (to: 'create-zone' | 'device-profiles' | 'auth-methods') =>
    store.go(to === 'create-zone' ? { name: 'zones' } : to === 'device-profiles' ? { name: 'fingerprint' } : { name: 'methods' })
  /* The cards the answer under the pointer wrote: every card of this opening,
     for the answers that shape them, and the last row for its own. */
  const traced = !describeOpen || !tracing || tracing === 'apps'
    ? undefined
    : tracing === 'fallback'
      ? ['fallback']
      : [...describeIds.current.values()].filter((id) => draft.rules.some((r) => r.id === id))
  /* Read as text rings the card of the sentence under the pointer; while
     Describe it has just written, the cards it added or changed are named
     instead, and `.bb.is-fresh` draws them as an accent edge for 2 s. */
  const freshOn = describeOpen && !!fresh
  const movedRing = movedOpen ? (movedHover ?? movedPicked) : null
  const ringed = movedRing ? movedRing : readOpen && readHover ? [readHover] : freshOn && fresh ? fresh.ids : traced
  /* Describe it can be reopened on its thread while the policy is still a
     draft it may write to: the door on the canvas, and the palette. */
  const canDescribe = describeOffered(features.describePolicy, saved)
  const describeDoor = canDescribe && describeState.turns.length > 0 && !describeOpen && !testOn && !readOpen

  /* `then`: a first publish answered Monitoring (draft-fix.tsx `FirstPublishAsk`), switched once it is stored. */
  const publish = (intent: CommitIntent, then?: 'monitor') => {
    /* The last door before the store: whatever reached here (the checks page's confirm, V3's Publish or Approve, the
       walkthrough's review) never stores a rule with an empty part, even if the draft changed under it (rule-gaps.ts). */
    if (gaps.length > 0) {
      setGuardOpen(false)
      return refuseGaps(gaps)
    }
    if (emptyRefused) {
      setGuardOpen(false)
      return store.showToast(NO_RULES_REASON, undefined, { tone: 'warning' })
    }
    /* One commit rule for both builders — see `committed` in policy-draft.ts.
       No applications: a draft. A draft with applications: off, or on if the
       admin chose it. Anything published keeps the status it has in the store,
       which the bar can change while this edit is open, so `saved` rather than
       `draft` supplies it. `committed` also clears a saved draft. */
    /* With the name and audience the thread gives, when the panel has not
       saved them yet — Save policy pressed with it open. */
    const facts = factsToSave(store.policyById(saved.id) ?? saved)
    if (facts && facts.name !== saved.name) describedName.current = { from: saved.name, to: facts.name }
    /* A post sign-in policy saves by its own rule: no application is no
       reason to stay a draft, and a rule without an action is
       (post-board.ts `committedPost`). */
    const next = post ? committedPost(saved, facts ? { ...draft, ...facts } : draft, intent) : committed(saved, facts ? { ...draft, ...facts } : draft, intent)
    /* `next`, not `draft`, into both the store and the undo stack, so they
       agree about the record from the moment it is saved. The store stamps
       lastModified only when something besides the stamp changed. */
    store.savePolicy(next)
    markRulesSaved(next.rules)
    if (then === 'monitor') store.setPolicyStatus(next.id, 'monitor')
    /* Done: back to the list with the toast below (`backAfterSave`). V3 keeps its version ask on the board. */
    if (BACK_AFTER_SAVE && !v3s.on) setLeaveSaved(true)
    /* V3: the stored policy becomes the next version (draft-v3.tsx), and the toast names it. */
    const v3Said = v3s.on ? v3s.published(store.policyById(next.id) ?? next) : null
    /* Save and turn on: the policy goes live, with its own chime (sound.ts). */
    if (next.status === 'active' && saved.status !== 'active') playCue('publish')
    /* Guided setup's actions on the board now are saved: in force from here, whatever the new history holds. */
    if (GUIDED_SETUP) setGuidedLog((l) => l.map((e) => (!e.kept && guidedInForce(e) ? { ...e, kept: true } : e)))
    const h = historyOf(next)
    histNow.current = h
    setHist(h)
    afterSave(next)
    setReview(false)
    /* "View and edit": a publish ends draft mode, back in the view with the status (a first publish arrives Inactive). */
    if (viewEdit) {
      setEditMode(false)
      setPubOpen(false)
    }
    /* "From your text" stays on a card until the policy is saved, and a fix's New with it. */
    setSources({})
    setFixedNew([])
    /* A post sign-in draft saved with a rule or the last row still without
       an action stays a draft; why is said under that card's Then. */
    if (post && next.status === 'draft' && issueTarget(next)) setAttempted(true)
    /* Draft → Monitoring goes through Save first (owner, 25 Sep 2026): a draft
       leaves draft only by being saved, so what is monitored is what was just
       on screen. The first save leaves it off, and the toast offers the one
       step on. */
    /* Not where the first publish asked: the status was chosen there (`versionBar`). */
    /* Nor in "View and edit", whose view carries Make active as a button. */
    const canMonitor = !byVersion && !viewEdit && offersMonitorAfterSave(saved, next, { monitor: monitorOffered(store.features) })
    /* Turn on takes the toast's one button where Monitor is not offered (29 Oct 2026: "Save policy" then the pill was a
       long, quiet way to live). It opens the pill's own confirm, never a second one, and never writes the status itself. */
    const canTurnOn = !byVersion && !viewEdit && !canMonitor && offersTurnOnAfterSave(saved, next, { monitor: monitorOffered(store.features) })
    turnOnOffered.current = canTurnOn ? Date.now() : 0
    store.showToast(
      v3Said ?? (simple ? simpleSaveToast(saved, next) : byVersion || viewEdit ? publishToast(saved, then ? { ...next, status: then } : next) : commitToast(saved, next)),
      canMonitor
        ? {
            label: 'Monitor',
            run: () => {
              store.setPolicyStatus(next.id, 'monitor')
              const { text, undo } = statusToast(next.name, 'inactive', 'monitor')
              store.showToast(text, undo ? { label: 'Undo', run: () => store.setPolicyStatus(next.id, undo) } : undefined)
            },
          }
        : canTurnOn
          ? {
              /* Active / inactive, never turn on (owner, 5 Nov 2026). */
              label: 'Make active',
              run: () => {
                turnOnOffered.current = 0
                setTurnOnAsk((n) => n + 1)
              },
            }
          : undefined,
    )
  }
  /* Before saving's actions. A ready fix is an ordinary edit to the draft —
     on the undo stack, said in a toast with Undo, not saved — and the checks
     run again on the draft it leaves. A fix that leaves nothing to save closes
     the page; a draft turning on still has its turning on to do. */
  const recheckGuard = (d: Policy, signIns = store.savedSignIns) => {
    const kind = guard?.kind ?? 'save'
    holdGuard(kind, d, tryRunGuard(guardInput(kind, d, signIns)), (guard?.run ?? 0) + 1, guard?.intent ?? 'keep-off')
  }
  const applyGuardFix = (f: ReadyFix) => {
    const next = { ...draft, rules: f.policy.rules, fallback: f.policy.fallback }
    commitDraft(next)
    if (guard?.kind !== 'turn-on' && !differsFromLive(saved, next)) {
      setGuardOpen(false)
      store.showToast('Nothing left to save')
      return
    }
    offerUndo(`${f.label}. Not saved yet.`)
    recheckGuard(next)
  }
  /* "Expect Deny instead": the saved sign-in takes the new expectation, with
     who, when and why, and the checks run again on it at once — the store's
     copy arrives a render later. */
  const expectInstead = (c: SignInCheck, reason: string) => {
    const patch = overridePatch(c, reason, store.account.name, new Date().toISOString())
    if (!patch) return
    store.updateSavedSignIn(c.signIn.id, patch)
    recheckGuard(draft, patchSignIns(store.savedSignIns, c.signIn.id, patch))
  }
  const rerunGuard = () => recheckGuard(draft)
  const revealRule = (index: number | null) =>
    setFlash({ id: index === null ? 'fallback' : (draft.rules[index]?.id ?? 'fallback'), key: Date.now() })

  /* Back to the live rules, and a saved draft goes too — that case asks first,
     and only that case resets the undo stack. */
  const revert = () => {
    const h = historyOf({ ...saved, pendingDraft: undefined })
    /* The live rules of a new draft are none, and no thread says them. */
    threadMarks.current.set(h.present, { thread: saved.rules.length === 0 ? emptyDescribe() : describeNow.current })
    moveHistory(h)
    if (saved.pendingDraft) store.discardDraft(saved.id)
    setConfirmDiscard(false)
  }
  /* Unsaved edits alone are rolled back as one more step, so undo brings them
     back. Discard sits next to Save draft, and a mis-click cost the session. */
  const discardEdits = () => {
    /* The thread (and what it gave the policy) as it was saved comes back
       with its rules; ⌘Z brings both back again. */
    const h = revertTo(histNow.current, saved)
    if (h !== histNow.current) {
      threadMarks.current.set(h.present, savedMark.current)
      discards.add(h.present)
    }
    moveHistory(h)
    store.showToast(`Changes discarded. Press ${chord(['mod'], 'Z', MAC)} to undo.`)
  }
  const discard = () => (saved.pendingDraft ? setConfirmDiscard(true) : discardEdits())

  /* A Break-in fix, from Check access's Break-in test (hidden while
     `PEOPLE_AND_BREAK_IN` is off): an ordinary edit to the draft, on the undo
     stack and said in a toast with Undo — not saved (final spec, D §3.7). */
  const applyPanelFix = (next: Policy, toast: string) => {
    commitDraft({ ...draft, rules: next.rules, fallback: next.fallback })
    offerUndo(toast)
  }
  /* "Fix in policy ↗", landed (the effect above; arrive-fix.ts). Asked of
     the draft as this visit opened it — or, after a route from another
     policy's board, which keeps this builder mounted, of this policy's own:
     the history still holds the other one's rules until the reset above
     lands, and the commit here is queued behind it. Acceptances are this
     policy's, so a result accepted in its Break-in test is not fixed again.
     A fix that leaves no rule keeps the canvas up, as "Start from scratch"
     does, so its last row is there to be read. A board still under Check
     access — the route came from inside it — gives the chain back first, as
     Open rule does: the change is read there. */
  const landArrival = (fix: ArriveFix) => {
    /* "View and edit": a fix is an edit, so it lands in draft mode, where it can be seen and saved. */
    if (viewEdit && !post) setEditMode(true)
    /* A Why finding's Fix brings the run's whole list: the Fixes panel opens on it, whatever the one pressed does. */
    if ('conflicts' in fix) {
      setFixList(fix.conflicts)
      setReading(false)
      setFixesOpen(true)
    }
    const base = present.id === saved.id ? draft : openForEditing(saved)
    const out = landFix(base, fix, env, { accepted: store.breakInAccepted[saved.id], policies: store.policies })
    if ('none' in out) {
      store.showToast(out.none)
      return
    }
    commitDraft(out.draft)
    offerUndo(out.toast)
    if (out.reveal !== 'fallback' && !base.rules.some((r) => r.id === out.reveal)) setFixedNew((f) => [...f, out.reveal])
    if (out.draft.rules.length === 0) setScratch(true)
    if (testOn || basicOn) leaveTest()
    select(out.select)
    setFlash({ id: out.reveal, key: Date.now() })
    focusSoon(out.reveal === 'fallback' ? () => document.getElementById('bb-terminal-title') : byId(`bb-rule-${out.reveal}-title`))
  }
  /* Apply all, in the Fixes panel: the open ones in one edit, one Undo. */
  const applyAllFixes = () => {
    if (!fixList) return
    const out = applyConflictFixes(draft, fixList.map((f) => f.fix), store.policies)
    if (out.count === 0) return
    commitDraft(out.next)
    offerUndo(out.count === 1 ? 'Fix applied' : `${out.count} fixes applied`)
    setFixedNew((f) => [...f, ...out.added])
  }

  /* What the ⋯'s status switch calls back, as the pill's did (BoardBar's onEditsFix / onRevealRule below). */
  statusCalls.current = {
    fix: (next, toast) => {
      commitDraft({ ...draft, rules: next.rules, fallback: next.fallback })
      offerUndo(toast)
    },
    reveal: post ? revealIssue : revealRule,
    gaps: refuseGaps,
  }

  /* What V3 asks the builder for (draft-v3.tsx): store live, save the draft, edit the canvas, roll live back. */
  v3Calls.current = {
    publish: () => publish('keep-off'),
    saveDraft,
    edit: (next, toast) => {
      commitDraft({ ...draft, rules: next.rules, fallback: next.fallback })
      offerUndo(toast)
    },
    rollLive: (v) => {
      /* Live takes the older rules; a saved draft beside it stays as it is, and is told live moved on. */
      const latest = store.policyById(saved.id) ?? saved
      const next = { ...latest, rules: v.rules, fallback: v.fallback }
      store.savePolicy(next)
      if (unsaved || latest.pendingDraft) return
      /* No draft: the canvas follows live, as it does after a save. */
      const h = historyOf(openForEditing(next))
      histNow.current = h
      setHist(h)
      afterSave(next)
    },
  }

  /* V3's Version history takes the right-hand slot unless Check access, Read as text or Fixes has it. */
  const v3Panel = v3s.historyOpen && !testOn && !readOpen && !fixesShown && !basicOn
  /* The applications the canvas names: the stored list in "View and edit"'s view (and Fix's Live), the draft's otherwise. */
  const shownApps: Policy = (fixLive || viewShown) && saved ? { ...draft, appIds: saved.appIds } : draft
  /* "View and edit": Show published policy, in the same slot, in draft mode only (view-edit.tsx `PublishedPanel`). */
  /* On the left (`PUBLISHED_LEFT`) it shares nothing with the right-hand slot, only the leading track, which Guided
     setup, Describe it and a migrated draft's walk also use: it waits while one of those is open. */
  const leftTrackTaken = (describeOpen && !GUIDED_SETUP) || (guidedOpen && guidedSide !== 'right') || movedOpen
  const pubPanel =
    /* Not in Simple, whose live version is a popup (`LiveVersionPopup`, below), leaving the board's tracks as they are. */
    inEdit && pubOpen && !!saved && isPublished(saved) && !post && !testOn && (simple ? LIVE_IN_PANEL && live : true) && (PUBLISHED_LEFT ? !leftTrackTaken : !readOpen && !fixesShown && !v3Panel)
  const pubLeft = pubPanel && PUBLISHED_LEFT

  /* The start chooser is on the canvas ("How should this policy start?" / "No rules"): the bar is Back and the name. */
  const onChooser = EMPTY_START_BAR && !!saved && !saved.movedFrom?.length && draft.rules.length === 0 && !scratch && !describing && !readOpen && !post

  return (
    /* Which kind of policy the canvas, the cards and the panel are drawing,
       and a refused Turn on's reason (post-board.ts). */
    <PostBoardContext.Provider value={postBoard}>
    {/* The empty parts being said, for the panel and the cards (rule-gaps.ts). */}
    <RuleGapsContext.Provider value={shownGaps}>
      {/* The policy, above the work.

          A sibling of `.bb` rather than a child, so the shell's flex column
          places it and the board below it takes what is left. The verbs in it
          act on the DRAFT, which is why this component renders the bar rather
          than the page above it. */}
      {/* The bar's status control reads the store itself, so the draft's copy of
          the status is never shown. */}
      {saved && <RolledBackNote policy={saved} onContactSupport={contactSupport} />}
      <BoardBar
        /* The view names the policy as it is published; draft mode, as the draft holds it. */
        policy={viewShown && saved ? { ...draft, name: saved.name } : draft}
        onRename={
          inEdit && draftHoldsName
            ? (n) => {
                commitDraft({ ...draft, name: n })
                store.showToast('Name changed. Not saved yet.')
              }
            : undefined
        }
        /* No status on the start chooser either (owner, 23 Nov 2026), with `statusInMenu`. */
        hideStatus={(STATUS_IN_MENU && onChooser) || statusHidden || draftLook}
        noRename={viewShown}
        unsaved={unsaved}
        draftSaved={hasDraft}
        /* "View and edit": the view keeps the bar's own "Draft not published" pill while a saved draft waits (undefined
           draws it); draft mode says itself on the canvas (DraftModeChip). */
        /* Simple under `draftLook`: the Draft tag in draft mode, nothing on the active version. Under `draftTag` alone: Has
           draft beside the status while a saved draft waits. */
        chip={v3s.on ? v3s.chip : DRAFT_LOOK && simple && !post ? (draftLook ? <DraftTag mode /> : null) : DRAFT_TAG && simple && !post ? (hasDraft && !oneVersion ? <DraftTag /> : null) : RULE_SAVE_FOCUS && simple && !post ? (hasDraft && !oneVersion ? <ChangeState unsaved={false} draft /> : null) : viewEdit ? (viewShown && hasDraft ? undefined : null) : viewOnCanvas ? null : fix ? <FixChip unsaved={unsaved} draft={saved?.pendingDraft} /> : undefined}
        beside={liveOffered && !v3s.historyOpen && !viewOnCanvas ? <LiveDraftSwitch value={canvasView} onChange={setCanvasView} inUse={reachesSignIns(saved)} /> : undefined}
        edits={boardEdits}
        onEditsFix={(next, toast) => {
          /* Before turning on's ready fix: an edit like any other, undoable. */
          commitDraft({ ...draft, rules: next.rules, fallback: next.fallback })
          offerUndo(toast)
        }}
        onRevealRule={post ? revealIssue : revealRule}
        onOpenBreakIn={openBreakInPage}
        turnOnAsk={turnOnAsk}
        onLearn={() => setTour(true)}
        onWatchDemo={BAR_DEMO ? () => setDemo(true) : undefined}
        /* While the canvas asks "How should this policy start?" there is nothing to save, so the bar is Back and the
           name only; Save draft, Save policy and the ⋯ menu arrive once a path is picked (owner, 20 Nov 2026: "only back
           button is enough … go inside and only then they can see the draft and save option"). The same test as
           BoardEmpty's below. rollout.ts `emptyStartBar`. */
        locked={testRead}
        actions={
          onChooser ? undefined : (
          <>
          {/* V3: Version history's door, first of the policy's actions (draft-v3.tsx). */}
          {v3s.historyButton}
          <BoardBarActions
            draftSaved={hasDraft}
            reading={readOpen}
            onRead={toggleRead}
            readRef={readButton}
            testing={(testOn && !viewOn) || basicOn}
            canTest={canTest}
            offerTest={draft.rules.length > 0 || testOn || basicOn}
            onTest={pressTest}
            testOff={testOff}
            testRef={testButton}
            /* Check access v1 has no views (Past sign-ins and the rest belong to the canvas run). */
            views={views.length > 0 && !BUILDER_CHECK_PANEL ? <CheckBarViews views={views} panel={checkPanel} onToggle={toggleView} /> : undefined}
            quietSave={(testOn && checkPanel === 'form') || ruleSaveLeads}
            /* Check access v1's form: its Run is the orange, so the policy's save steps down while it shows. */
            quietForCheck={basicOn && basicView === 'form'}
            toPublish={toPublish}
            unsaved={unsaved}
            canDiscard={edited || hasDraft}
            blockers={blockers}
            onSaveDraft={saveDraft}
            /* Published reads only: nothing on screen to save (rollout.ts `versionBar`). */
            viewOnly={publishedOnScreen}
            /* "View and edit" (view-edit.tsx): Edit and Make active in the view; Show published policy and Done in draft mode. */
            modeActions={
              viewEdit && !post && saved ? (
                <ViewEditActions
                  editing={inEdit}
                  onEdit={() => setEditMode(true)}
                  onDone={saved.provisional || simple ? undefined : doneEditing}
                  onMakeActive={viewMakesActive ? () => menuStatus.request(saved, 'active') : undefined}
                  /* On the left the button says what is on screen: the panel waits while Guided setup holds that track. */
                  publishedOpen={PUBLISHED_LEFT && !simple ? pubPanel : pubOpen}
                  /* Simple: "Show live version" in every edit state, greyed while nothing is live (owner, 25 Nov 2026). */
                  simple={simple}
                  /* `draftLook`: the version button stands in draft mode only; on the active version there is nothing else to show. */
                  hideLive={oneVersion || (DRAFT_LOOK && simple && !draftLook)}
                  /* Simple: greyed until the board differs from what is live, as Save draft and Save policy wait. */
                  liveOff={!isPublished(saved) ? NOTHING_LIVE : NO_CHANGE_YET}
                  onTogglePublished={
                    isPublished(saved) && (!simple || live)
                      ? () => {
                          if (!pubOpen && !PUBLISHED_LEFT && !simple) setSelection({ kind: 'none' })
                          setPubOpen(PUBLISHED_LEFT && !simple ? !pubPanel : !pubOpen)
                        }
                      : undefined
                  }
                />
              ) : undefined
            }
            noDiscard={viewEdit && !post && !DISCARD_IN_EDIT}
            onDiscard={discard}
            saveBlocked={saveBlocked}
            stop={stop ?? (RULE_FIRST && ruleSaveLeads ? RULE_FIRST_REASON : null)}
            checking={checking}
            post={post}
            onSave={saveNow}
            saveLabel={v3s.on ? v3s.primaryLabel : fixSaveLabel}
            /* On Published the template is made from what is on screen, the published version; the draft's gaps are not its. */
            onSaveTemplate={templateMarked ? () => saveTemplate.unmark(onCanvas) : fromPublished ? (canSaveAsTemplate(fromPublished) ? () => saveTemplate.open(fromPublished) : undefined) : templateFromCanvas ? () => (gaps.length > 0 ? refuseGaps(gaps) : saveTemplate.open(onCanvas)) : undefined}
            templateMarked={templateMarked}
            templateHold={fromPublished ? null : templateWait}
            statusItems={statusItems}
            onStatus={pickStatus}
            /* Not on Published: it writes into the draft, which that view hides. */
            onCopyRules={BAR_COPY_RULES && copyOffered && !publishedOnScreen ? () => openPicker('policy') : undefined}
            onRollBack={experience === 'today' && !!saved?.movedFrom?.length && saved.status === 'active' ? () => setRollAsk(true) : undefined}
            onContactSupport={experience === 'today' && !!saved?.movedFrom?.length && saved.status !== 'draft' ? contactSupport : undefined}
            onEmailAlerts={alertsScope ? () => setAlertsOpen(true) : undefined}
            publish={
              movedLocked ? (
                <PublishMoved
                  policy={saved}
                  quiet={basicOn && basicView === 'form'}
                  onEdit={
                    walkPublished.has(saved.id)
                      ? undefined
                      : () => {
                          setMovedEditing(true)
                          /* "View and edit": the migration's Edit is the way into draft mode too. */
                          if (viewEdit) setEditMode(true)
                        }
                  }
                />
              ) : (
                v3s.barSlot
              )
            }
          />
          </>
          )
        }
      />

    {/* V3 (draft-v3.tsx): the banners above the bar, Version history, and the asks for publish, review and roll back. */}
    {v3s.nodes}
    {/* Fix (draft-model.ts): the one ask before a save reaches live sign-ins. */}
    {fix && saved && (
      <>
        {/* Simple, no application (`noAppAsk`): not a block, a heads-up. Keep editing to add one; Save as inactive goes on. */}
        {simple && (
          <Confirm
            open={noAppAsk}
            onClose={() => setNoAppAsk(false)}
            destructive={false}
            tone="info"
            title={NO_APP_ASK}
            cancelLabel="Keep editing"
            confirmLabel="Save as inactive"
            onConfirm={() => {
              setNoAppAsk(false)
              commitSave(true)
            }}
          >
            {NO_APP_BODY}
          </Confirm>
        )}
        <Confirm
          open={liveAsk}
          onClose={() => setLiveAsk(false)}
          destructive={false}
          shape="hero"
          title={simple ? SAVE_ASK : byVersion || viewEdit ? PUBLISH_ASK : 'Update live policy?'}
          confirmLabel={fixSaveLabel ?? 'Save policy'}
          onConfirm={() => {
            setLiveAsk(false)
            commitSave(true)
          }}
        >
          {liveConfirmBody(
            appsOf(draft, store.apps).map((a) => a.name),
            !draft.isSystem && draft.appIds.length === 0,
          )}
        </Confirm>
        {byVersion && (
          <FirstPublishAsk
            open={firstAsk}
            onClose={() => setFirstAsk(false)}
            onConfirm={publishFirst}
            value={firstAs}
            onChange={setFirstAs}
            canBeActive={canBeActive}
            monitor={monitorOffered(store.features)}
            reach={liveConfirmBody(appsOf(draft, store.apps).map((a) => a.name), false)}
          />
        )}
      </>
    )}
    {alertsOpen && alertsScope && (
      <EmailAlertsPopup
        mode="policy"
        start={saved.emailAlerts ?? EMAIL_ALERTS_START}
        onClose={() => setAlertsOpen(false)}
        onSave={(alerts) => {
          saveAlerts(alerts)
          setAlertsOpen(false)
        }}
      />
    )}
    {saved && (
      <Confirm
        open={rollAsk}
        onClose={() => setRollAsk(false)}
        destructive={false}
        title={`Roll back ${saved.name}?`}
        confirmLabel="Roll back"
        confirmIcon={Undo2}
        onConfirm={() => {
          setRollAsk(false)
          store.setPolicyStatus(saved.id, 'inactive')
          markRolledBack(saved.id, true)
          store.showToast(`${saved.name} rolled back. The old policy decides again.`)
        }}
      >
        The old policy decides sign-ins for its applications again. This policy becomes inactive and stays here to fix. Nothing is deleted.
      </Confirm>
    )}
    <CondTagsContext.Provider value={movedOpen}>
    <div
      ref={shell}
      /* Check access keeps the ordinary two tracks, the right-hand one its
         panel's — closed while no panel is open, as on the page, so its
         canvas has the whole width. `is-checking`, not the old test mode's
         `is-testing`: that one reshaped the chain it drew on, and the chain
         under Check access is only hidden (check-access.css). */
      /* Describe it opens its own leading track and keeps the right one
         closed (V4 §4.1): the inspector never stands beside it. */
      className={`bb ${testOn ? 'is-checking' : ''}${testRead ? ' is-test-read' : ''}${testRead && TEST_MODE_LOUD && !TEST_IN_START ? ' is-test-loud' : ''}${testRead && RUN_GLOW ? ' is-run-glow' : ''}${boardRun ? ' is-board-run' : ''}${movedDraft ? ' is-moved-view' : ''}${liveView ? ' is-live-view' : ''}${viewOnCanvas || viewShown ? ' is-view-pick' : ''}${movedRing ? ' is-moved-hi' : ''} ${describeOpen && !GUIDED_SETUP ? 'is-left-open' : ''}${guidedOpen ? ` is-guided is-guided-${guidedSide}${canvasLocked ? ' is-guided-locked' : ''}` : movedOpen ? ' is-guided is-guided-left' : ''} ${(testOn ? checkPanel !== null : guidedRight || basicPanel || panelShown || readOpen || fixesShown || v3Panel || (pubPanel && !pubLeft)) ? '' : 'is-insp-closed'}${pubLeft ? ' is-pub-left' : ''}${flipNote ? ' is-default-flip' : ''}${draftLook ? ' is-draft-look' : ''}${GAPS_LOUD ? ' is-gaps-loud' : ''}${GAP_CARDS ? ' is-gap-cards' : ''} ${freshOn && fresh ? `is-fresh is-fresh${fresh.n % 2}` : ''} ${gripping ? 'is-gripping' : ''} ${snapping ? 'is-snap' : ''}${cooking && describeOpen ? ' is-cooking' : ''}`}
      style={{ '--bb-insp': `${guidedRight ? GUIDED_W : trackW}px` } as React.CSSProperties}
      data-cond-link={condLink ?? undefined}
    >
      {/* Fix's Live view names where the policy is deciding sign-ins, once (draft-fix.tsx). */}
      {/* With `fixViewOnCanvas` that corner is the Live / Draft switch, from the first change until live matches again. */}
      {viewOnCanvas && saved && (
        <CanvasViewPick
          shown={liveOffered}
          value={canvasView}
          onChange={setCanvasView}
          inUse={reachesSignIns(saved)}
          unsaved={unsaved}
          draft={saved.pendingDraft}
          status={byVersion ? saved.status : undefined}
        />
      )}
      {/* "View and edit": draft mode says so in that corner, with whether the draft is saved (view-edit.tsx). */}
      {/* Not in Simple (owner, 25 Nov 2026: "this thing not needed, can remove"): its saves say what they did. */}
      {viewEdit && !simple && saved && <DraftModeChip shown={inEdit && !post} unsaved={unsaved} savedBy={saved.pendingDraft?.savedBy ?? (saved.status === 'draft' && !saved.provisional ? 'You' : undefined)} />}
      {fix && !viewOnCanvas && !viewEdit && saved && (
        <LiveViewTag
          shown={fixLive}
          status={saved.status}
          apps={appsOf(saved, store.apps).map((a) => ({ id: a.id, name: a.name }))}
        />
      )}
      {/* V3: "Viewing v2" over a version, with Back to draft (draft-v3.tsx). */}
      {v3s.tag}
      {/* V3: two versions side by side over the whole board (version-compare.tsx). */}
      {v3s.compareView}
      {/* Describe it, on the left in its own track (V4 §4.1). The selection
          is cleared while it is open, so the rule editor is never beside it.
          First in the region, as it is drawn first: Tab goes from the bar to
          the panel, then the canvas (the grid places each by its column). */}
      {/* Guided setup (GUIDED_SETUP): left, right, or left beside the rule panel — its own placement (guided-setup.css).
          Before the canvas on the left; after it on the right, so Tab goes the way the eye does. */}
      {guidedOpen && guidedSide !== 'right' && guidedPanel}
      {/* A moved policy: its old policies docked left, where Guided setup sits (owner, 6 Nov 2026). */}
      {movedOpen && (
        <MovedPanel
          policy={saved}
          onClose={() => setOldShut(true)}
          onLink={setMovedHover}
          onPick={pickMoved}
          onCheck={setCondLink}
          hoverRule={hover !== null ? (draft.rules[hover]?.id ?? null) : hoverLast ? 'fallback' : null}
        />
      )}
      {/* Closed, the old policies come back from a button where the panel stood (owner, 9 Nov 2026). */}
      {/* Test mode, said on the canvas it applies to (owner, 7 Dec 2026: "move this inside the canvas… an interactive way
          to show this is a test canvas"): a tag that settles in when the test opens, its flask tipping once, and a tip
          on hover saying edits are off here. Reduced motion: it simply shows. */}
      <AnimatePresence>
        {testRead && !TEST_IN_START && (
          <motion.div
            key="testflag"
            className="bb__testflag"
            initial={{ opacity: 0, y: TEST_MODE_LOUD ? -12 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: TEST_MODE_LOUD ? -12 : 8, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 32, delay: TEST_MODE_LOUD ? 0.12 : 0 }}
          >
            {TEST_MODE_LOUD ? (
              /* Owner, 9 Dec 2026: "not enough and easy to miss… make something more evident so the user knows this is a
                 test environment". The canvas is framed while the test is open (board.css `.is-test-loud`), and this
                 banner drops in at its top: what mode it is and what is off. */
              <span className={`bb__testflag__pill is-loud${TEST_FLAG_BLUE ? ' is-allblue' : ''}`} role="status">
                {/* The flask keeps swaying while the test is open (owner, 9 Dec 2026: "make the gradient animation and
                    the icon animation always on here"); still with reduced motion (MotionConfig). */}
                <motion.span
                  className="bb__testflag__mk"
                  aria-hidden
                  initial={{ rotate: 0 }}
                  animate={{ rotate: [0, -14, 10, -4, 0] }}
                  transition={{ duration: 0.9, delay: 0.35, ease: 'easeInOut', repeat: Infinity, repeatDelay: 1.6 }}
                >
                  <FlaskConical size={15} strokeWidth={2} />
                </motion.span>
                <strong>Test mode</strong>
                {/* What the run is doing, while one is on the canvas (rollout `runInTestFlag`, run-line.ts); Edits are
                    off otherwise. */}
                <span className="bb__testflag__sub">{RUN_IN_FLAG && runLine ? runLine : 'Edits are off'}</span>
              </span>
            ) : (
            <Tip text="Edits are off while testing" placement="top">
              <span className="bb__testflag__pill" tabIndex={0}>
                <motion.span
                  className="bb__testflag__mk"
                  aria-hidden
                  initial={{ rotate: 0 }}
                  animate={{ rotate: [0, -14, 10, -4, 0] }}
                  transition={{ duration: 0.9, delay: 0.25, ease: 'easeInOut' }}
                >
                  <FlaskConical size={14} strokeWidth={2} />
                </motion.span>
                Test mode
                <span className="bb__testflag__sub">Read only</span>
              </span>
            </Tip>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {oldShut && !!saved?.movedFrom?.length && !guidedOpen && !testOn && (
        <button type="button" className="bb__oldopen" onClick={() => setOldShut(false)}>
          <PastIcon size={15} strokeWidth={2} aria-hidden />
          Old policies
        </button>
      )}
      {guidedAppsPage && createPortal(<GuardDrawer {...guidedAppsPage} />, portalRoot())}
      {describeOpen && !GUIDED_SETUP && (
        <DescribePanel
          tenant={describeTenant}
          policyId={saved.id}
          state={describeState}
          board={describeBoard}
          onState={writeDescribe}
          onSend={sendDescribe}
          onCommit={commitDescribe}
          onUndoTurn={undoDescribeTurn}
          onDone={() => finishDescribe()}
          onGo={goFromDescribe}
          focus={describeFocus}
          bold={hover !== null ? 'signIn' : hoverLast ? 'fallback' : null}
          onTrace={setTracing}
          checks={describeChecks}
          onTryCheck={canTest ? tryCheck : undefined}
        />
      )}
      {/* What editing a shared policy reaches, or what a copy is (PolicyNotice.tsx). */}
      {/* The permanent door on the canvas (DescribeMagic.tsx). */}
      {describeBar && guideMe && (draft.rules.length > 0 || scratch) && (
        <div className="bb__magicat">
          <DescribeDoor context={barContext} onOpen={openDescribe} />
        </div>
      )}
      {/* While Describe it plays a message out, the canvas says it is being built: a pill over the stage, the chain
          behind it eased back (`.bb.is-cooking`), until the panel's steps reach the canvas and the cards arrive. */}
      <AnimatePresence>
        {cooking && describeOpen && (
          <motion.div
            key="cooking"
            className="bb__cooking"
            aria-hidden
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
          >
            <span className="bb__cooking__spin" />
            Building the policy
          </motion.div>
        )}
      </AnimatePresence>

      {/* The canvas comes into existence when there is something on it.

          A policy with no rules used to draw the chooser INSIDE the pan-and-zoom
          world, which meant the first thing anybody met could be panned off
          screen. `BoardEmpty` is an ordinary screen; `Board` is the canvas; and
          the board only ever mounts one of them.

          Check access leaves whichever is there in place, hidden under its
          canvas, so the chooser or the chain is back as it was when it
          shuts. Read as text draws the empty chain in the chooser's place:
          its sentences are about the start node and the last row, so those
          are what sit beside it, and the chooser was too wide to share the
          width. */}
      {/* Not for a post sign-in policy: it has no template and nothing to
          describe, so an empty one starts on the chain itself — the start
          node, Add the first rule, Nothing else matched. */}
      {/* Nor for one moved from the old console (migrate/plan.ts): its last row already decides everyone, so the chooser
          would offer to start over on a policy that is monitoring sign-ins. */}
      {!saved.movedFrom?.length && draft.rules.length === 0 && !scratch && !describing && !readOpen && !post ? (
        <BoardEmpty
          /* "No rules" once the policy is live or had rules; the first-run
             question only for a new draft nobody has written in yet. */
          fresh={saved.status === 'draft' && saved.rules.length === 0 && !canUndo(hist)}
          /* No line under the heading (owner, 19 Oct 2026: "remove all this, no need"): the default, Edit default and
             Undo are on the chain and the bar once there is a chain; BoardEmpty still draws them when given. */
          onUseTemplate={() => (TEMPLATE_PICKER || cardLook ? openPicker('template') : setPicking(true))}
          /* Describe it on a new draft only: it saves the audience straight to
             the policy, and a direct write to one that decides sign-ins would
             skip the checks before saving (describe spec, §2). */
          onDescribe={DESCRIBE_CARD && describeOffered(features.describePolicy, saved) ? openDescribe : undefined}
          onCopyRules={INHERIT_START && copyOffered ? () => openPicker('policy') : undefined}
          onScratch={() => {
            /* The chooser goes and the empty chain comes up; focus lands on
               the one control on it that adds a rule. */
            setScratch(true)
            focusSoon(() => document.querySelector<HTMLElement>('[data-tour="add-rule"]'))
          }}
        />
      ) : (
      /* What the cards may say of a refused save: nothing while the panel is the place it is said (rule-gaps.ts
         `gapsForCards`). The panel reads the outer provider, as before. */
      <RuleGapsContext.Provider value={gapsForCards(shownGaps, panelShown)}>
      <Board
        /* Test sign-in on the start line (`TEST_CARD_ON_CANVAS`, off), while no test is open. */
        onTest={TEST_CARD && canTest && !post && !testOn && !basicOn && draft.rules.length > 0 ? { run: pressTest, blocked: testOff || undefined, ref: testButton } : undefined}
        /* Fix's Live view: the stored rules, read only (draft-model.ts). */
        policy={v3s.shown ? { ...draft, ...v3s.shown } : (fixLive || viewShown) && saved ? { ...draft, rules: saved.rules, fallback: saved.fallback, appIds: saved.appIds } : draft}
        unsaved={liveView ? [] : unsavedIds}
        saving={savingRule}
        /* The one lookup the stage would otherwise need a store for.

           `appById` resolves an unknown id to the first application rather than
           to nothing, which is a trap two other call sites already note — so the
           id is checked against the live list here and an application that has
           been deleted out from under the policy reads as no application, which
           is what it now is. */
        destination={
          /* The chain's first node names ONE application, and says how many
             more beside it — the bar no longer carries them. A post sign-in
             policy's are the applications linked to it (post-board.ts). */
          /* "View and edit": the view names the stored applications, as its canvas draws the stored rules (`shownApps`). */
          post
            ? (linkedAppsOf(draft, store.apps)[0]?.name ?? null)
            : shownApps.appIds.length > 0
            ? (appsOf(shownApps, store.apps)[0]?.name ?? null)
            : draft.isSystem
              ? 'any application'
              : null
        }
        /* The first application's id, for its logo in the start pill, so the
           logo and the name beside it are the same application. */
        destinationAppId={post ? (linkedAppsOf(draft, store.apps)[0]?.id ?? null) : shownApps.appIds.length > 0 ? (appsOf(shownApps, store.apps)[0]?.id ?? null) : null}
        destinationMore={Math.max((post ? linkedAppsOf(draft, store.apps) : appsOf(shownApps, store.apps)).length - 1, 0)}
        /* Groups first, then people, as the pane lists them; a name the
           directory no longer has reads "(deleted)". */
        note={
          !post && !testOn ? (
            <PolicyNotice
              policy={draft}
              audience={
                draft.audience.everyone || draft.isSystem
                  ? null
                  : [
                      ...draft.audience.groupIds.map((id) => store.groups.find((g) => g.id === id)?.name ?? '(deleted)'),
                      ...draft.audience.userIds.map((id) => store.users.find((u) => u.id === id)?.name ?? '(deleted)'),
                    ]
              }
            />
          ) : null
        }
        audienceNames={
          draft.audience.everyone || draft.isSystem
            ? null
            : [
                ...draft.audience.groupIds.map((id) => store.groups.find((g) => g.id === id)?.name ?? '(deleted)'),
                ...draft.audience.userIds.map((id) => store.users.find((u) => u.id === id)?.name ?? '(deleted)'),
              ]
        }
        selection={selection}
        diagnostics={diagnostics}
        shadowed={shadowed}
        /* Not refitted for Check access: the board waits under its canvas as
           it was left, zoom and all, for the way back. */
        fitKey={describeOpen ? layout : 'edit'}
        /* Beside the rule panel the canvas is never shrunk below its own size: it pans instead (12 px type floor). */
        fitFloor={guidedBeside ? 1 : undefined}
        locked={canvasLocked || liveView || testRead}
        /* Test sign-in reads the policy, it does not edit it (owner, 7 Dec 2026): no `+`, no state pills, the start pill
           a sentence, and a press folds a card instead of opening the editor. */
        bareLinks={testRead}
        /* Test mode in the start pill (rollout `testInStart`): what the run is doing while one is on, Edits are off otherwise. */
        testWord={testRead && TEST_IN_START ? (RUN_IN_FLAG && runLine ? runLine : 'Edits are off') : undefined}
        still={testRead}
        foldOnPress={testRead || undefined}
        cardHead={testRead ? () => false : undefined}
        flash={flash}
        fresh={v3s.fresh ?? fixedNew}
        resolve={resolve}
        /* Live is a view: a card there is read, never selected for editing (draft-model.ts). */
        onSelect={liveView || testRead ? () => undefined : select}
        appLocked={appLocked}
        expandedOf={expandedOf}
        onToggleExpand={toggleExpand}
        /* Read-only while Describe it is open (V4 §4.1): the board is the
           panel's output, and a card added, switched, moved or deleted by hand
           would be claimed by the turn and then written over by the next one.
           board.css hides the controls (`.bb.is-left-open`); these stand
           down for the keys and a drag. Guided setup locks it the same way on
           the left or the right (`.bb.is-guided-locked`), and leaves it
           editable beside the rule panel, where the power admin works. */
        onInsert={(at) => {
          if (canvasLocked || liveView) return
          /* The first rule of a scratch policy: its name is the first thing
             to fill in, as it was when the chooser inserted it. */
          const first = draft.rules.length === 0
          insert(newRule(), at)
          if (first) focusSoon(() => document.querySelector<HTMLElement>('.bb__insp input[aria-label="Rule name"]'), true)
        }}
        onMove={(from, to) => (canvasLocked || liveView ? undefined : move(from, to))}
        onToggle={(i, on) => (canvasLocked || liveView ? undefined : patchRule(i, { enabled: on }))}
        onDuplicate={(i) => (canvasLocked || liveView ? undefined : duplicate(i))}
        onDelete={(i) => (canvasLocked || liveView ? undefined : remove(i))}
        onHover={setHover}
        onHoverLast={describeOpen ? setHoverLast : undefined}
        sources={sources}
        traced={ringed}
        /* Undo and redo, into the one dock pill `Board` draws. Density comes
           first in that pill (`aside`, below), then this history group, then
           zoom, which lives in `Board` because the zoom state does. */
        tools={
          <>
            {/* A panel toggle stood here, and before that in the publishing
                cluster. It is gone from both.

                The panel has one way out — the × in its own bar, on the thing
                being closed — and three ways back: click a card, arrow to one,
                or ⌘\. A fourth control, on the far side of the canvas from the
                panel it acts on, was a second door for a room that was not
                short of them. */}
            <Tip text={`Undo (${chord(['mod'], 'Z', MAC)})`} placement="top">
              <button type="button" className="bb__act" aria-label="Undo" disabled={liveView || (!canUndo(hist) && !backToChooser)} onClick={undoStep}>
                <Undo2 size={14} strokeWidth={2} />
              </button>
            </Tip>
            <Tip text={`Redo (${chord(['mod', 'shift'], 'Z', MAC)})`} placement="top">
              <button type="button" className="bb__act" aria-label="Redo" disabled={liveView || !canRedo(hist)} onClick={redoStep}>
                <Redo2 size={14} strokeWidth={2} />
              </button>
            </Tip>
          </>
        }
        aside={
          /* ONE labelled button that says what it will do — "Expand all" while
             the cards are folded, "Collapse all" while they are open (owner,
             21 Sep 2026: the two bare glyphs "are not making sense, need the
             label"). A pair of labelled segments was the widest thing in the
             dock and the reason it was rebuilt; a pair of glyphs was the
             narrowest and read as nothing. One verb with its mark is both short
             and legible. The glyph is the card's own fold mark. */
          <>
            {/* A migrated draft's Back and Next live here, beside Collapse all (owner, 9 Nov 2026). */}
            {movedDraft && movedEditing && (
              <>
                <button type="button" className="bb__densitybtn" disabled={unsaved} title={unsaved ? 'Save or discard your changes first' : undefined} onClick={() => setMovedEditing(false)}>
                  <Check size={14} strokeWidth={2} aria-hidden />
                  Done editing
                </button>
                <span className="bb__float__sep" aria-hidden />
              </>
            )}
            {movedLocked && <MovedWalk policyId={saved.id} />}
            <button
              type="button"
              className="bb__densitybtn"
              onClick={() => setChainDensity(density === 'outline' ? 'detailed' : 'outline')}
            >
              {density === 'outline' ? (
                <ChevronsUpDown size={14} strokeWidth={2} aria-hidden />
              ) : (
                <ChevronsDownUp size={14} strokeWidth={2} aria-hidden />
              )}
              {density === 'outline' ? 'Expand all' : 'Collapse all'}
            </button>
          </>
        }
      />
      </RuleGapsContext.Provider>
      )}
      {guidedOpen && guidedSide === 'right' && guidedPanel}


      {/* The inspector's alone: Check access's panels take the page's two
          widths from their own button, and no grip. */}
      {!testOn && ((selection.kind !== 'apps' && (panelShown || readOpen || fixesShown)) || (CHECK_ON_BOARD && basicOn)) && (
        /* Not beside Applications in any version: it is a short form, as tall as its list, so a full-height grip ran
           past it over nothing (owner, 23 Oct 2026: "remove the drag function from here"). */
        <div
          className="bb__grip"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize the inspector"
          aria-valuenow={colW}
          aria-valuemin={480}
          aria-valuemax={600}
          tabIndex={0}
          onPointerDown={onGrab}
          onPointerMove={onDrag}
          onPointerUp={onDrop}
          /* Arrow keys move it too. A divider that only responds to a drag is a
             divider somebody navigating by keyboard cannot move at all. */
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setInspW((w) => setW(w + 24))
            else if (e.key === 'ArrowRight') setInspW((w) => setW(w - 24))
            else return
            e.preventDefault()
          }}
        />
      )}

      {/* Mounted only when it has a subject.

          Not hidden with CSS — unmounted, one animation late. The panel holds
          the editors for one rule, and an editor for a rule nobody is looking at
          is a form that keeps its own state about something that may since have
          been deleted; `panelAlive` delays the drop by the length of the slide
          and nothing else. Closing also narrows its grid track, which
          `.bb.is-insp-closed` does by rewriting the template — to zero rather
          than to one column, so the width has something to animate between. */}
      {/* Check access (PolicyCheck.tsx): the Sign-in tests page's canvas over
          the board's middle track, the board hidden under it as it was left,
          and its panel — the sign-in, or a view from the bar — in the
          right-hand track. Its status region is the testing session's, in
          the page from the console's first draw. */}
      {testOn && (
        <PolicyCheck
          saved={saved}
          draft={draft}
          panel={checkPanel}
          onPanel={setCheckPanel}
          wide={checkWide}
          onToggleWidth={toggleCheckWidth}
          kept={checkKept}
          onBack={backFromCheck}
          onApplyFix={applyPanelFix}
          onFixes={(list, pressed) => landArrival({ conflicts: list, pressed })}
          focusBar={focusTestButton}
        />
      )}

      {/* Check access v1 (CheckBasicPanel.tsx, Design only): the form, then the result, in the right-hand track beside
          the board, which stays as it is. A policy never saved runs its draft with no stored twin. */}
      <AnimatePresence initial={false}>
        {basicOn && !CHECK_ON_BOARD && (
          <CheckBasicPanel key="check-basic" saved={saved.provisional ? undefined : saved} draft={draft} kept={basicKept} onClose={closeTest} onShowing={setBasicView} />
        )}
      </AnimatePresence>
      {/* Test sign-in on the board (BoardCheck.tsx, Design only, 7 Dec 2026): the form in a popup, the run on the
          board's own cards over the middle track, then the detailed result in the right-hand track. */}
      {/* In AnimatePresence, so the popup, the run and the result play their own exits on a full close. */}
      <AnimatePresence>
        {basicOn && CHECK_ON_BOARD && (
          <BoardCheck key="check-board" saved={saved.provisional ? undefined : saved} draft={draft} kept={basicKept} onClose={closeTest} onPhase={onBoardPhase} />
        )}
      </AnimatePresence>

      {/* And the way back to it while it is closed: its thread is kept. */}
      {describeDoor && !DESCRIBE_BAR && (draft.rules.length > 0 || scratch) && (
        <button type="button" className="bdsc-door" onClick={openDescribe}>
          {GUIDED_SETUP ? <ListChecks size={14} strokeWidth={2} aria-hidden /> : <PenLine size={14} strokeWidth={2} aria-hidden />}
          {GUIDED_SETUP ? 'Guide me' : 'Describe it'}
        </button>
      )}

      {/* Read as text, in the inspector's slot. A sentence pressed selects its
          card and the text stays; the rule's editor waits until it closes. */}
      {readOpen && <ReadAsTextPanel saved={saved} draft={draft} onClose={closeRead} onHover={setReadHover} onPick={pickFromText} />}

      {/* Every fix of an Access checks run (FixesPanel.tsx), in the same slot; shut, a door brings it back for the visit. */}
      {fixesShown && fixList && (
        <FixesPanel
          items={fixList}
          draft={draft}
          policies={store.policies}
          onApply={(i) => landArrival({ conflicts: fixList, pressed: i })}
          onApplyAll={applyAllFixes}
          onBack={() => store.go({ name: 'sign-in-tests' })}
          onClose={() => setFixesOpen(false)}
        />
      )}
      {/* V3's Version history, in the same slot (draft-v3.tsx): the canvas beside it draws the version picked. */}
      {v3Panel && v3s.panel}
      {flipNote && !FLIP_IN_CARD && <DefaultFlipNote flip={flipNote.flip} stamp={flipNote.stamp} onAllow={allowInstead} onClose={() => setFlipNote(null)} />}
      {/* Mounted before it speaks, so the change is announced (default-flip.ts); only where the default turns at all. */}
      {DEFAULT_FLIPS && (
        <p className="u-sr-only" role="status">
          {flipNote ? (flipNote.flip === 'to-deny' ? 'Nothing else matched is now Deny' : 'Nothing else matched is Allow again') : ''}
        </p>
      )}
      {pubPanel && saved && (
        <PublishedPanel policy={{ ...saved, pendingDraft: undefined }} left={pubLeft} title={simple ? LIVE_PANEL : undefined} onClose={() => setPubOpen(false)} />
      )}
      {/* Simple: Show live version opens the live rules in a popup (owner, 25 Nov 2026). Only while there is a live
          version and the board differs from it, as the button allows. */}
      {simple && !LIVE_IN_PANEL && saved && isPublished(saved) && (
        <LiveVersionPopup policy={{ ...saved, pendingDraft: undefined }} open={inEdit && pubOpen && live && !post} onClose={() => setPubOpen(false)} />
      )}
      {fixList && !fixesOpen && !testOn && !describeOpen && (
        <button type="button" className="bdsc-door bfix-door" onClick={() => {
            setReading(false)
            setFixesOpen(true)
          }}>
          <Wrench size={14} strokeWidth={2} aria-hidden />
          Fixes
        </button>
      )}

      {/* Not under Check access, whose panels take the track: the selection
          waits, and the editor is back as Check access shuts. */}
      {!testOn && !inspBlocked && !readOpen && !fixesShown && panelAlive && (
        <Inspector
          leaving={panelLeaving}
          draft={draft}
          /* "View and edit": the start node's applications are an edit to the draft, held until Save and publish. */
          appsDraft={
            inEdit
              ? {
                  appIds: draft.appIds,
                  apply: (ids) => {
                    commitDraft({ ...draft, appIds: ids })
                    store.showToast('Applications changed. Not saved yet.')
                  },
                }
              : undefined
          }
          selection={selection}
          /* What is wrong with the rule on screen, said where it is edited.
             No edition has a Check sheet, so this is the only place the
             reason for "Needs setup" is written down. */
          diagnostics={selAt >= 0 ? diagnostics.filter((d) => d.ruleIndex === selAt) : []}
          onPatchRule={patchRule}
          onPatchFallback={patchFallback}
          emailAlerts={alertsScope}
          onRemoved={offerUndo}
          saveLeads={ruleSaveLeads}
          /* The panel's own save — the bar's act, at the foot of the form,
             in the bar's other words and a quieter weight. */
          {...(RULE_SAVE && selection.kind === 'rule'
            ? /* Save rule stores this rule only (tester.ts RULE_SAVE): off while it is saved, busy while it saves. */
              {
                canSave: unsavedIds.includes(selection.id) && !savingRule,
                saveLabel: savingRule === selection.id ? 'Saving rule…' : 'Save rule',
                saveBusy: savingRule === selection.id,
                saveTitle: unsavedIds.includes(selection.id) ? undefined : 'Saved',
                onSave: () => saveRule(selection.id),
              }
            : FALLBACK_SAVES_RULE && RULE_SAVE && selection.kind === 'fallback'
              ? /* "Nothing else matched" saves itself only, as any rule does: never the policy, so no ask to activate. */
                {
                  canSave: fallbackUnsaved && !savingRule,
                  saveLabel: savingRule === 'fallback' ? 'Saving rule…' : 'Save rule',
                  saveBusy: savingRule === 'fallback',
                  saveTitle: fallbackUnsaved ? undefined : 'Saved',
                  onSave: saveFallbackRule,
                }
              : {
                canSave: toPublish && !saveBlocked,
                saveLabel: 'Save rule',
                saveTitle: !toPublish ? 'Nothing to save' : saveBlocked ? `${blockers} error${blockers === 1 ? '' : 's'} to fix first` : undefined,
                onSave: saveNow,
              })}
          onAppsSaved={() => {
            setInspOpen(false)
            setSelection({ kind: 'none' })
            focusSoon(() => document.getElementById('bb-start'))
          }}
          onClose={() => {
            setInspOpen(false)
            /* The close button goes with the panel; focus goes to the card it was editing. */
            focusSoon(
              selection.kind === 'rule'
                ? byId(`bb-rule-${selection.id}-title`)
                : selection.kind === 'apps'
                  ? () => document.getElementById('bb-start')
                  : () =>
                      document.getElementById('bb-terminal-title') ??
                      document.querySelector<HTMLElement>('[data-tour="add-rule"]') ??
                      document.querySelector<HTMLElement>('.bb__empty button'),
            )
          }}
          wide={wide}
          onToggleWidth={() => setInspW(setW(wide ? NARROW : 600))}
          onMoveRule={move}
          onDuplicateRule={duplicate}
          onDeleteRule={remove}
        />
      )}

      {/* The palette, over the board's own verbs.

          `CommandBar` is reused; `buildCommands` is not. The trail's list
          offers the gauntlet dialog, the decision log, "Assign applications"
          and "Save as template" — four things this surface does not have, and a
          palette that lists actions the screen cannot perform is worse than no
          palette. Same component, own commands. */}
      {features.commands && cmd && (
        <CommandBar
          commands={boardCommands}
          onClose={() => setCmd(false)}
          onRun={(id) => {
            setCmd(false)
            if (id === 'add') {
              if (!describeOpen) insert(newRule(), draft.rules.length)
            } else if (id === 'undo') undoStep()
            else if (id === 'redo') redoStep()
            else if (id === 'publish') saveNow()
            else if (id === 'panel') setInspOpen((v) => !v)
            else if (id === 'keys') setKeys(true)
            else if (id === 'try') toggleTest()
            else if (id.startsWith('view:')) setCheckPanel(id.slice(5) as CheckView)
            else if (id === 'describe') openDescribe()
            else if (id === 'dup' && selAt >= 0) duplicate(selAt)
            else if (id === 'del' && selAt >= 0) remove(selAt)
            else if (id.startsWith('rule:')) {
              const r = draft.rules[Number(id.slice(5))]
              if (r) select(ruleAt(r.id))
            }
          }}
        />
      )}

      {/* Every binding on one card, opened by the key it documents.

          Discoverability is the whole point: none of these is guessable, and a
          shortcut nobody knows about is a shortcut nobody has. `?` is the
          convention, and it is listed here too so the sheet explains how it
          was reached. */}
      <Modal open={keys} onClose={() => setKeys(false)} title="Keyboard shortcuts" width={480}>
        <dl className="bb__keys">
          {/* Only the keys that do something on this build: the version's and the flags' (shortcuts.ts). */}
          {keys && boardShortcuts({ mac: MAC, commands: features.commands, testing: canTest && !post, publish: features.publish, saveLabel: fixSaveLabel, arrange, history: showHistory, onOff: RULE_ON_OFF }).map(([k, what]) => (
            <div key={k}>
              <dt>
                {k.split(' ').map((part) => (
                  <kbd key={part}>{part}</kbd>
                ))}
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </Modal>

      {/* The catalogue, raised from the empty board.

          Mounted here rather than inside `Board` because it writes to the
          draft, and `commitDraft` is the one door. It carries `role="dialog"`
          of its own, which the key handler above reads — without it, browsing
          templates would leave Del, ⌘D and the arrow keys live on the rule
          underneath. */}
      <TemplateSheet
        open={picking}
        onClose={() => setPicking(false)}
        onChoose={applyTemplate}
        fallback={(draft.fallback ?? fallbackRule()).decision}
        target={draft}
        slider={PICKER_LOOK === 'slider'}
        policiesOnly={cardLook && galleryPolicies}
        onChoosePolicy={(p) => copyRules(p, copyableRules(p))}
      />
      {saveTemplate.dialog}
      {STATUS_IN_MENU && menuStatus.dialog}
      {/* A policy's rules land under the ones here; a template goes through `applyTemplate`, as the gallery's pick does,
          so it names a policy the product named and says what it left out. */}
      <RulePickerSlider
        open={pickFrom !== null}
        from={pickFrom ?? 'policy'}
        target={draft}
        onClose={() => setPickFrom(null)}
        onPick={(s) => (s.scenario ? applyTemplate(s.scenario) : s.policy && copyRules(s.policy, s.rules))}
      />

      {/* The guided demo.

          Everything it can do to the board is something the board already
          exposes to its own controls — insert, patch, select — so
          "Do it for me" lands an ordinary edit that undo puts back, and there is
          no second door into the draft for the tour to be kept in step with. */}
      {tour && (
        <Suspense fallback={null}>
          <BoardTour
            open={tour}
            onClose={() => setTour(false)}
            onWatch={() => setDemo(true)}
            host={{
              draft,
              selection,
              addRule: (r) => insert(r, draft.rules.length),
              patchRuleById,
              select,
              density,
              setDensity: setChainDensity,
              review,
              /* Raise only. The walkthrough shows the door and stops — going
                 through with it on somebody's behalf would be the one action on
                 this screen they cannot take back from here. */
              openReview: () => setReview(true),
            }}
          />
        </Suspense>
      )}

      {/* A sibling of the walkthrough, not a child of it — see `demo` above. */}
      {demo && (
        <Suspense fallback={null}>
          <DemoPlayer open={demo} onClose={() => setDemo(false)} />
        </Suspense>
      )}

      {/* The walkthrough's review saves through the same checks as the bar. */}
      {reviewDialog}

      {/* Before saving: your edits — or, for a draft the review turns on,
          Before turning on. Portalled, so the bar's stacking cannot trap its scrim. */}
      {guard &&
        createPortal(
          <GuardDrawer
            open={guardOpen}
            kind={guard.kind}
            policyName={saved.name}
            result={guard.result}
            run={guard.run}
            primaryLabel={guard.kind === 'turn-on' ? 'Make active' : v3s.on ? v3s.primaryLabel : (fixSaveLabel ?? (features.publish ? 'Publish policy' : 'Save policy'))}
            onConfirm={() => {
              setGuardOpen(false)
              /* V3: past the checks, the save is Publish or Request review, which asks for its note. */
              if (v3s.on && guard.kind === 'save') return v3s.ask()
              publish(guard.intent)
            }}
            onClose={() => setGuardOpen(false)}
            stale={guardOpen && (isStale(guard.stamp, stampNow()) || guard.rules !== draft.rules || guard.fallback !== draft.fallback)}
            onRerun={rerunGuard}
            onApplyFix={applyGuardFix}
            onOverride={expectInstead}
            onRevealRule={revealRule}
            /* The Break-in row's Open pushes the panel's Break-in
               test. The drawer shuts in the same commit, so the test's Back
               takes focus after the drawer hands it back. */
            onOpenBreakIn={
              openBreakInPage &&
              (() => {
                setGuardOpen(false)
                openBreakInPage()
              })
            }
          />,
          portalRoot(),
        )}

      {/* Only when a saved draft would go. Unsaved edits alone revert as an undoable step. */}
      <Confirm
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        tone="warning"
        shape="hero"
        title="Discard draft?"
        cancelLabel="Keep draft"
        confirmLabel="Discard"
        onConfirm={revert}
      >
        The policy goes back to its live rules.
      </Confirm>

    </div>
    </CondTagsContext.Provider>
    </RuleGapsContext.Provider>
    </PostBoardContext.Provider>
  )
}
