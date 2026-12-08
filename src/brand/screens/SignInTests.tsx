import { AnimatePresence, LayoutGroup, animate, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

import type { SavedSignIn } from '../saved-sign-ins'
import { ArrowLeft } from 'lucide-react'

import { Button, Confirm, Tabs } from '../kit'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { BoardBarPlain } from './board/BoardBar'
import { attemptFacts, attemptPlay, breakInOnApp, breakInSummary, type AppBreakInRow, type AppFixOffer } from './break-in-app'
import type { AttemptsFrom } from './sign-in-tests/attempts'
import { dateSaid, grantTempAccess } from './sign-in-tests/temp-access'
import { BlockedPanel } from './sign-in-tests/BlockedDrawer'
import type { BlockedRow } from './sign-in-tests/blocked'
import { BreakInPanel } from './sign-in-tests/BreakInPanel'
import { readersOf, type EngineRun } from './sign-in-tests/engine-run'
import { defaultPeopleContext, peopleContextOf } from './sign-in-tests/library'
import { ACCESS_CHECK, ACCESS_CHECKS } from './sign-in-tests/names'
import { PeopleTable } from './sign-in-tests/PeopleTable'
import { RunsReport } from './sign-in-tests/RunsReport'
import { SavedTable } from './sign-in-tests/SavedTable'
import {
  GROUP_PREFIX,
  PANEL_ID,
  asGroupOf,
  cardIssues,
  forRun,
  initialTryPage,
  issueToken,
  emptyDraft,
  newSignInPage,
  resetPage,
  resettable,
  nowIn,
  peopleTryForm,
  personPick,
  picksOf,
  ranPicks,
  runNowOf,
  runOfPicks,
  switchPick,
  tokenTips,
  tryingPage,
  unrunOf,
  withDefaults,
  withIdentities,
  type IdentityValue,
  type TryPage,
} from './sign-in-tests/sign-in-card'
import { TryJourney } from './sign-in-tests/TryJourney'
import { InspectPanel } from './sign-in-tests/InspectPanel'
import { isPeek, type InspectTarget, type SeeRun } from './sign-in-tests/inspect-model'
import { openerOf, popupOpen, refocus } from './sign-in-tests/page-keys'
import { AIM_EVENT, SavedPanel, TryPanel, WhyPanel } from './sign-in-tests/TryPanel'
import { useSimEnv } from './sim-env'
import { resolveSignIn } from './tenant-resolver'
import { boundariesOf } from './testing/boundaries'
import { deviceCheck } from './testing/device-check'
import { rowsRead } from './testing/rows-read'
import { zoneCheck } from './testing/zone-check'
import { useTestingSession } from './testing/session-state'
import { factsOf, formOf, todayIn, type FormField, type SignInForm } from './testing/sign-in-form'
import { tokenDomId, tokenOfField, type TokenId } from './testing/sign-in-sentence'
/* The builder's sheet: the page wears its bar, region, dock and panel, and
   may be the first of the two opened in a visit. */
import './board/board.css'
import { BREAK_IN_ATTEMPTS, CANVAS_OPTIONS, DENIAL_REASONS, INSPECTOR, SAVED_SIGN_INS } from './sign-in-tests/phase'
import { useRunFlags } from './sign-in-tests/check-version'
import { CheckVersionSwitch } from './sign-in-tests/CheckVersionSwitch'
import { CHECK_PHASES, PHASE_SWITCH, readCheckPhase, VERSION_ON_PAGE, useCheckPhase, writeCheckPhase, type CheckPhase } from './sign-in-tests/check-phase'
import { PhaseSwitch } from './sign-in-tests/PhaseSwitch'
import { captionOf, defaultLens, defaultView, lensesFor, preloadLens, readCheckLens, SIMULATOR_FLOW, SIMULATOR_SLIM, SIMULATOR_VIEWS, targetOf, useCheckLens, viewsFor, writeCheckLens, type CheckLens, type CheckTarget, type CheckView } from './sign-in-tests/check-view'
import { compareTargetOf, liveLineOf, peekCarriedSide, samePillOf, simCompare, SIMULATOR_COMPARE, takeCarriedSide, type CompareSide } from './sign-in-tests/sim-compare'
import { CompareSwitch, OldPolicyStage, ViewCaption } from './sign-in-tests/views/ViewCaption'
import { ARUNA_CHIPS, CHECK_CASES, CHECK_CASES_ON, caseDecision, caseFactsOf, caseForm } from './sign-in-tests/check-cases'
import { noticedOf, noticedSamples } from './sign-in-tests/noticed'
import { weekOf, type WeekRow } from './sign-in-tests/week'
import { arunaGreeting } from './sign-in-tests/layouts/jarvis-greeting'
import { EASE_OUT } from './sign-in-tests/layouts/focus-shared'
/* By path: library-view.tsx exports a ViewSwitch of its own (a list's Compact / Full). */
import { ViewSwitch } from './sign-in-tests/views/ViewSwitch'
import { SimulatorTabs } from './sign-in-tests/views/ViewSwitch'
import { CanvasTools } from './sign-in-tests/views/CanvasTools'
import { ShowToggles, type ShowState } from './sign-in-tests/views/ShowToggles'
import type { FlowBody } from './sign-in-tests/views/ResultFlow'
import type { ExamplesOffer } from './sign-in-tests/HowItWorks'
import { PANEL_GRIP, PANEL_GRIP_MAX, PANEL_GRIP_MIN, PANEL_GRIP_W } from './sign-in-tests/panel-grip'
import { SIMULATOR_TABS } from './sign-in-tests/views/simulator-tabs'
import { LensSwitch } from './sign-in-tests/views/LensSwitch'
import { PillMorph } from './sign-in-tests/views/PillMorph'
import { CaseShelf, type CaseResult } from './sign-in-tests/views/CaseShelf'
import { ArunaDoor } from './sign-in-tests/views/ArunaDoor'
import { WeekView } from './sign-in-tests/views/WeekView'
import { drawsWhy } from './sign-in-tests/views/phase-views'
import type { PhaseExtras } from './sign-in-tests/views/types'
import type { SignInFacts } from './sign-in-facts'
import { CanvasSwitch } from './sign-in-tests/CanvasSwitch'
import { setCheckStage, useCheckStage, useFavourites, useStageFollowsTheme } from './sign-in-tests/canvas-shelf'
import { JARVIS_END_MS, JARVIS_MID_MS, JarvisButton, JarvisTransition, type JarvisPhase } from './sign-in-tests/jarvis-mode/JarvisMode'
import { ARUNA_ENTRY, CANVAS_PICKER, DARK_ONLY, FIRST_LAYOUT, JARVIS, STAGED_LAYOUTS, isJarvis, useRunLayout, type RunLayoutId } from './sign-in-tests/run-layout'
import './sign-in-tests/panel-stage.css'

/* Off, kept (owner, 7 Dec 2026, "remove, no need"): the empty canvas's Examples card beside Recently blocked, and the
   Devices view in the result's Steps · Map · Zones switch. The shelf stays behind Saved sign-ins; the device facts stay in
   the run. Both were Design only under `simulatorFlow`. */
const FLOW_EXAMPLES: boolean = false
const FLOW_DEVICES: boolean = false

/* -----------------------------------------------------------------------------
   Sign-in tests: the tenant's page, in the policy builder's layout
   (TESTING-V4 §14 — "it should feel like we are using the same builder for
   tests as well").

     ┌ ← Policies › Access checks ───────────────────────────────────────────┐
     │ · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · │
     │ · ·   how an access check works — [▸ Check access] [▦ Saved   · · · · │
     │ · ·   sign-ins] — or the run, in one vertical column: the     · · · · │
     │ · ·   whole canvas while the panel is shut                    · · · · │
     │ · · · · · · · ·  [ Expand all | ⛶ | − + ]  · · · · · · · · · · · · · · │
     └────────────────────────────────────────────────────────────────────────┘
               opened:                        ┌ Sign-in ────────── >< × ┐
                                              │ Use a saved sign-in     │
                                              │ Who · Application · …   │
                                              │       [Save] [▶ Run]    │
                                              └─────────────────────────┘
                                   or         ┌ Saved sign-ins ──── >< × ┐
                                              │ [Search saved sign-ins] │
                                              │ Maya Iyer on GitHub …   │
                                              └─────────────────────────┘

   The rail shuts to its icons as it does for the builder (Shell.tsx,
   `RAIL_SHUT_SCREENS`) and comes back on the way out. The builder's bar
   (`BoardBarPlain`: the same row, no status, no rename, and no buttons: the
   page's two ways in are the canvas's — owner, 1 Oct: "move these two
   buttons inside the canvas as the two main buttons"); the builder's region
   (`.bb`): the dotted ground, the canvas in the middle track, the floating
   panel in the right one. The canvas is TryJourney.tsx — before the first run
   "How an access check works", centred in it, with Check access and Saved
   sign-ins in its first card; then the run — and the panel is the sign-in
   form (TryPanel.tsx), in the rule Inspector's chrome, or the saved
   sign-ins (`SavedPanel`), in the same chrome.

   The panel is OPEN on a first visit (owner, 1 Oct 2026: "when we come
   inside I don't want the button, so by default open the right side as the
   first-time view" — it was on demand from 30 Sep, behind Check access on
   the empty canvas). A visit that lands on an empty canvas opens with the
   form beside it, already there rather than slid in, and the empty canvas
   draws no button while the form is open: Run in the panel's foot is the
   one orange. A revisit lands on its run, settled, the panel shut and its
   track closed (`.bb.is-insp-closed`), so the canvas has the whole width.
   What opens it on the form again: Check access on the empty canvas, drawn
   only once the panel has been shut — the page's orange then; the sentence
   at the top of a run; Add on a Not stated row; Run with something missing.
   On the saved sign-ins: Saved sign-ins on the empty canvas, and a route to
   them (the board's link). What shuts it: Run, or a saved sign-in picked,
   which hand the focus to the canvas — the run begins once the panel has
   slid out, on the whole canvas (owner, 30 Sep: "after configuration and the
   run it should close and we should focus on the main canvas"); its X;
   Escape.

   No tabs. People, Runs and the Saved sign-ins table are locked off by one
   constant (`TABLES`), their code and tests kept; saved sign-ins are
   templates for the form — the Saved sign-ins panel and the form's Use a
   saved sign-in. A route that named a tab lands here; 'saved' opens that
   panel.

   This file owns the sign-in (`TryPage`): the panel edits it, and the canvas
   plays what the testing session loads.
   - Run (the one orange button while the panel is open, in its foot; never
     disabled; Ctrl/⌘+Enter anywhere on the page) with a person or an
     application missing opens the panel, says why under that row and takes
     the focus there. Otherwise it is a `load`: the run plays at full pace —
     again, if nothing changed.
   - Only Run runs (owner, 2 Oct 2026: "unless I click the run button,
     don't run"). A changed field changes the form; the run on the canvas
     stays as it was, and the panel's foot says the changes are not run yet,
     as Edit sign-in on the run's line does with the panel shut. Run then
     plays them, and the answer says what the change did. Presses that say
     they run — Replay, "Run as Engineering only", a break-in attempt's
     Run this sign-in — still run.
   - Several picks in the Identity field (owner, 5 Oct 2026: "one run
     each, switch"): Run makes one sign-in per pick from the same facts
     (sign-in-card.ts `runOfPicks`) and the canvas tells the first; a pick's
     chip on the canvas's top bar loads that pick's run of the same Run
     (`switchPick`), never a new Run. The picks are the page's, beside the
     one form (`TryPage.identities`); what the last Run covered, and which
     pick the canvas tells, is `TryPage.ran`.
   - A saved sign-in fills the panel and names it; Run takes the focus.
   - The sentence on the canvas, Edit sign-in on the run's line (every
     layout's), and Check access on the empty canvas open the panel on its
     Person picker; Add on a Not stated row opens that fact's row.
   - Open policy, from the journey, is the journey's own (TryJourney.tsx).

   Break-in attempts (owner, 1 Oct 2026: "can we implement it in the check
   part? as a suggestion inside conflicts or somewhere else" — then "go with
   your picks, start building"): the fifteen scripted sign-ins, played on the
   run's application across the tenant (break-in-app.ts), once per
   (policies, application, env, acceptances) — the store's own objects, so
   the run is kept until one of them changes — and only with the edition's
   Break-in test on (phase.ts `BREAK_IN_ATTEMPTS`). The journey says them
   once its run is done: the why's last section, or the answer's strip or
   quiet link. Review attempts opens them in the panel (BreakInPanel.tsx) —
   from the why, in the why's own place, with a way back — and:
   - a row pressed PLAYS it, as a saved sign-in plays: the form filled with
     the attempt on this application, named for it, what it should get the
     answer's "Expected", the panel shut for the run;
   - Decided by opens that rule in the builder, the attempt in its Check access;
   - Fix in policy opens the deciding policy in the builder, the fix in its
     draft (the route's `fix`, break-in-app.ts `fixOnArrival`).
   Any new run shuts the panel — Replay and an "As each group" re-run too,
   the why with it (`shutBeside`); shut, the focus goes back to what opened
   it — the strip, the quiet link, Focus's Break-in attempts — else Replay
   (page-keys.ts). A played attempt is held to what its row says
   (`attemptPlay`): a held one never shows a failure, a Weaker factor one
   says so.
   -------------------------------------------------------------------------- */

export type SignInTestsTab = 'try' | 'saved' | 'people' | 'runs'

/* The tables — Saved sign-ins, People, Runs — as tabs under a page head.
   Locked off (owner, 30 Sep: "lock People and Runs for now; we will work on
   them later"); flip it to bring the tabs back as they were. */
const TABLES: boolean = false

const TABS: { value: SignInTestsTab; label: string }[] = [
  { value: 'try', label: ACCESS_CHECK },
  { value: 'saved', label: 'Saved sign-ins' },
  { value: 'people', label: 'People' },
  { value: 'runs', label: 'Runs' },
]

/** The panel's two widths, the Inspector's own: full, and narrow. */
const PANEL_WIDE = 560
/** The run the slim simulator was last left on (SignInTests `tryPage`): unchanged at the next visit, it starts fresh. */
let leftAtRun: number | null = null
const PANEL_NARROW = 380

/** How long the panel takes to slide in (TryPanel.tsx `SLIDE`): a row in it is opened once it has arrived. */
const ARRIVE_MS = 240
/** How long it takes to slide out: a run from it begins once it has gone. */
const LEAVE_MS = 260

/* Check access's phases (check-phase.ts, Design only). A case's card is the ghost pill this long, then the pill fades as
   the answer draws (spec 2.2: the card's box into the pill's on a 360 ms spring); a new view comes onto the stage over
   this long (2.0 and 2.2: a 160 ms crossfade). */
const MORPH_MS = 360
const STAGE_FADE_S = 0.16

/* What opens the why on the answer: its strip, or the quiet Why? — not the
   attempts' strip or link, which open the attempts. */
const WHY_DOOR = '.sit__stage .tj-hero__whybtn:not(.tj-hero__attempts), .sit__stage button.tj-hero__strip:not(.tj-hero__attempts)'

/** The form's Run, which a loaded saved sign-in hands the focus to. */
const RUN_BUTTON = '.sit-panel__foot .bx-btn--brand'

/** Two sign-ins are the same run when every fact is. */
const same = (a: SignInForm, b: SignInForm) => JSON.stringify(a) === JSON.stringify(b)

/** Aruna's stage, the dark one (check-view.ts): her lens on a run, or her door. */
const arunaOf = (t: CheckTarget): boolean => t.layout === 'jarvis' || t.host === 'aruna-door'

/** Aruna's door with the drafts off (check-cases.ts `CHECK_CASES_ON`): no Drafts block. */
const NO_DRAFTS: readonly WeekRow[] = []
/* The guided flow's two lenses, and what the Steps canvas is told: its own brief off, the flow's card says it. */
const FLOW_LENSES: readonly FlowBody[] = ['steps', 'map']
const FLOW_SHOW = { steps: true, brief: false } as const
/* The examples the empty canvas lists (HowItWorks `Examples`): one a zone decides, the Tor exit, one a device decides. */
const EXAMPLE_ROWS: readonly string[] = ['kavya-office', 'arun-tor', 'arun-registered']

export function SignInTests({ tab: routeTab = 'try' }: { tab?: SignInTestsTab }) {
  const { go, persona, policies, zones, fingerprints, savedSignIns, users, features, breakInAccepted, savePolicy, showToast, account } = useBrand()
  const lib = useMemo(() => ({ zones, fingerprints }), [zones, fingerprints])
  const session = useTestingSession()
  const env = useSimEnv()
  const reduced = useReducedMotion() === true
  const panelId = useId()
  /* The version's word on it (check-version.ts, 20 Oct 2026): phase.ts says what is available, Classic turns it off.
     Named as the flag so every line that read the flag reads it unchanged. */
  const runFlags = useRunFlags()
  const OPEN_AT_ONCE = runFlags.openAtOnce

  const [tab, setTab] = useState<SignInTestsTab>(TABLES ? routeTab : 'try')
  /* The route's tab, as last seen: a new one from outside moves the page. */
  const [seen, setSeen] = useState(routeTab)
  if (seen !== routeTab) {
    setSeen(routeTab)
    if (TABLES) setTab(routeTab)
  }
  /* The form's Use a saved sign-in, its list open under the row. */
  const [savedAt, setSavedAt] = useState<'panel' | null>(null)
  const [tryPage, setTryPage] = useState<TryPage>(() => {
    const p = initialTryPage(session.runId, todayIn(), nowIn(), session.form, session.prefilled)
    /* Back on the slim simulator with nothing new carried in, it opens where it starts: the form over an empty canvas
       (owner, 7 Dec 2026: "while coming back, open the form, the basic view of the start"). A door that carries a
       sign-in bumps the run, so it still lands on that run. */
    return SIMULATOR_SLIM && leftAtRun === session.runId ? { ...p, mode: 'form', draft: emptyDraft(todayIn(), nowIn()), identities: [] } : p
  })
  /* Where the run stood when this page was left (`leftAtRun`, module scope): read by the next visit. */
  useEffect(() => () => {
    if (SIMULATOR_SLIM) leftAtRun = session.runId
  }, [session.runId])
  /* Leaving asks first once there is a run or a filled form to lose (owner, 7 Dec 2026: "this back should not be one
     click, add a pop-up with confirmation"). */
  const [leaveAsk, setLeaveAsk] = useState(false)
  const goPolicies = () => go({ name: 'policies' })
  const onTryPage = useCallback((next: (p: TryPage) => TryPage) => setTryPage(next), [])
  const [submitted, setSubmitted] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  /* The saved sign-in the panel holds — its name for the header, what it
     expects for the answer, the sign-in as it was loaded — until it is
     changed. A break-in attempt's carries its factor too, where that is what
     failed (break-in-app.ts `attemptPlay`). */
  const [loaded, setLoaded] = useState<{ name: string; form: SignInForm; expected: SavedSignIn['expected']; weaker?: string | null } | null>(null)
  /* Wide, but narrow in Explore and All in (check-phase.ts, Design only), so the shelf or the door has room beside it. */
  const [wide, setWide] = useState(() => !(CHECK_PHASES && readCheckPhase() >= 2))
  /* The panel: open on the form when the visit lands on an empty canvas —
     the form is the first thing a check needs (owner, 1 Oct 2026: "when we
     come inside I don't want the button, so by default open the right side
     as the first-time view") — and shut on a revisit, which shows the run
     where it was. Then the sign-in's form, or the saved sign-ins, the why,
     or the break-in attempts. A route to Saved sign-ins (the board's link)
     opens on them. */
  const [panel, setPanel] = useState<'form' | 'saved' | 'blocked' | 'why' | 'break-in' | 'inspect' | null>(() => (tryPage.mode === 'form' ? 'form' : null))
  /* The why's panel body, for the run to draw the why into. */
  const [whySlot, setWhySlot] = useState<HTMLDivElement | null>(null)
  /* Where the attempts were opened from: the why's section gives them a way back to it. */
  const [attemptsFrom, setAttemptsFrom] = useState<AttemptsFrom>('outcome')
  /* The why and the attempts are one panel: the one swapped in for the other is there at once, not slid in. */
  const [swapped, setSwapped] = useState(false)
  /* What opened the panel — a name on a card, Break-in attempts on Focus's bar, the answer's strip, Edit sign-in —
     for the focus to go back to as it shuts (review, 6 Oct 2026: on Focus it went nowhere, the doors `closePanel`
     knew being the older layouts'). Taken as each panel opens; one opened from inside another keeps the first's
     (page-keys.ts `openerOf`). */
  const opener = useRef<HTMLElement | null>(null)
  const noteOpener = () => {
    const a = document.activeElement
    opener.current = openerOf(a instanceof HTMLElement ? a : null, panel !== null ? opener.current : null, document.body)
  }
  const panelOpen = panel === 'form'
  useEffect(() => {
    if (SAVED_SIGN_INS && !TABLES && routeTab === 'saved') setPanel('saved')
  }, [routeTab])
  /* A run from the panel, waiting for it to slide out (`toCanvas`): its timer,
     and whether the panel came back meanwhile. Cleared as the page goes. */
  const leaving = useRef<{ timer: number; keepFocus: boolean } | null>(null)
  /* Design only (CHECK_PHASES): while a run waits for the panel to slide out, what the empty canvas showed beside it.
     The canvas holds that state, so its button never turns orange and re-centres for the beat before the run. */
  const [departing, setDeparting] = useState<'form' | 'saved' | null>(null)
  const departTimer = useRef(0)
  /* Held for as long as the run waits (LEAVE_MS), its timer set after the run's, so the run lands first; a second Run
     while the first waits holds it afresh. */
  const holdCanvas = (held: 'form' | 'saved') => {
    window.clearTimeout(departTimer.current)
    setDeparting(held)
    departTimer.current = window.setTimeout(() => setDeparting(null), LEAVE_MS)
  }
  useEffect(() => () => window.clearTimeout(departTimer.current), [])
  useEffect(
    () => () => {
      if (leaving.current) window.clearTimeout(leaving.current.timer)
    },
    [],
  )
  /* A run started from the panel or a picker that has gone: the canvas takes the focus (TryJourney). A page that mounts
     on a run — Open in Check access from Sign-in activity or an application's tab, a revisit — gives it the focus too
     (OPEN_AT_ONCE, 20 Oct 2026): it was left on nothing. */
  const [focusRun, setFocusRun] = useState(() => (OPEN_AT_ONCE && tryPage.mode === 'journey' ? 1 : 0))
  /* OPEN AT ONCE (phase.ts, 20 Oct 2026): the blocked sign-in the Blocked panel's run is of, marked in the list; the list
     the Why or the form was opened over, which they shut back to; and the list's search, kept across the two. */
  const [pickedBlocked, setPickedBlocked] = useState<string | null>(null)
  const backTo = useRef<'blocked' | null>(null)
  const [blockedQ, setBlockedQ] = useState('')
  /* Read off the panel's own moves, so no way of opening the two has to say it: the Why or the form taking the list's
     place keeps the list to come back to; any other panel lets it go. */
  const panelWas = useRef(panel)
  useEffect(() => {
    const was = panelWas.current
    panelWas.current = panel
    if (panel !== 'why' && panel !== 'form') backTo.current = null
    else if (OPEN_AT_ONCE && was === 'blocked') backTo.current = 'blocked'
  }, [panel, OPEN_AT_ONCE])
  /* The canvas's zoom, from the dock: the run's column scaled, the dots with it. */
  const [zoom, setZoom] = useState(1)
  /* The layout the run is drawn in, while the layouts are compared (phase.ts `CANVAS_OPTIONS`) — Focus, whatever was
     stored, while the pickers are off (run-layout.ts `CANVAS_PICKER`). */
  const [layout, setLayout] = useRunLayout()
  /* The owner's shelves (canvas-shelf.ts): his favourites, the rest the archive. */
  const [favourites] = useFavourites()
  /* The Configure panel follows the stage of a layout that has one (owner, 2 Oct
     2026: "all the places we have dark mode, I want to treat the Configure panel
     that way as well") — dark beside a dark stage, as it is light beside a light
     one. Its pickers' lists open outside the page, under the app root, so the
     root carries the stage too (panel-stage.css). */
  const checkStage = useCheckStage()
  const panelStage: 'light' | 'dark' = DARK_ONLY.includes(layout) || (STAGED_LAYOUTS.includes(layout) && checkStage === 'dark') ? 'dark' : 'light'
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.brand-root')
    if (!root) return
    root.dataset.checkStage = panelStage
    return () => {
      delete root.dataset.checkStage
    }
  }, [panelStage])
  /* Jarvis's own way in (jarvis-mode/JarvisMode.tsx): the bar's button plays
     the transition over the stage, the run is redrawn as Jarvis at its middle,
     and pressed again goes back to the layout it came from, the same way out.
     One version (owner, 3 Oct 2026: "v1 is the main view; move v2 inside the archive — no need for v1 / v2"): the
     button enters Aruna; the Reactor (v2) is an archived canvas like any other. */
  const [jarvisPhase, setJarvisPhase] = useState<JarvisPhase | null>(null)
  const onJarvis = isJarvis(layout)
  const beforeJarvis = useRef<RunLayoutId>(onJarvis ? FIRST_LAYOUT : layout)
  /* The stage is the Mode button's at the top (4 Oct 2026); Aruna opens dark whatever it says. A visit that lands in
     All in on Aruna (her door, or her lens on a run) is on her stage from the first frame (check-phase.ts, Design only). */
  const [arunaAtArrival] = useState(() => CHECK_PHASES && readCheckPhase() === 3 && (tryPage.mode !== 'journey' || readCheckLens(3) === 'aruna'))
  const theme = useStageFollowsTheme(onJarvis || arunaAtArrival)
  const [jarvisCover, setJarvisCover] = useState<'light' | 'dark'>('dark')
  const jarvisTimers = useRef<number[]>([])
  useEffect(() => () => jarvisTimers.current.forEach((t) => window.clearTimeout(t)), [])
  const toggleJarvis = () => {
    if (jarvisPhase) return
    const entering = !onJarvis
    const next = entering ? JARVIS : beforeJarvis.current
    if (entering) beforeJarvis.current = layout
    /* Aruna always opens dark (owner, 4 Oct 2026: "by default Aruna should be opening in dark mode no matter what");
       leaving gives the view the Mode button's stage back. Both change under the cover, with the layout; the cover
       keeps the stage it is going to (in) or leaving (out) from start to end. */
    const swap = () => {
      setCheckStage(entering ? 'dark' : theme)
      setLayout(next)
    }
    if (reduced) {
      swap()
      return
    }
    setJarvisCover(entering ? 'dark' : checkStage)
    setJarvisPhase(entering ? 'enter' : 'exit')
    jarvisTimers.current = [
      window.setTimeout(swap, JARVIS_MID_MS),
      window.setTimeout(() => setJarvisPhase(null), JARVIS_END_MS),
    ]
  }

  // --- The panel's sign-in ---

  const draft = tryPage.draft
  const rows = useMemo(() => rowsRead(policies, null, draft.appId, lib), [policies, draft.appId, lib])
  const bounds = useMemo(() => boundariesOf(draft, rows, {}, policies, env, zones), [draft, rows, policies, env, zones])
  const tips = useMemo(() => (draft.appId ? tokenTips(readersOf(policies, draft.appId, lib)) : {}), [policies, draft.appId, lib])
  const found = useMemo(() => cardIssues(draft, rows, zones), [draft, rows, zones])
  /* Said once Run has been pressed, and — once there is a run — as a change makes one. */
  const issues = submitted || tryPage.mode === 'journey' ? found : []

  /* The run on the canvas, for Save sign-in: the pick it tells. */
  const ranForm = session.form
  /* A group the canvas's run stands for (§13.3): its member runs, the node says the group. */
  const asGroup = asGroupOf(tryPage, ranForm, users)
  const ran = useMemo(() => {
    if (tryPage.mode !== 'journey' || !ranForm.personId || !ranForm.appId) return null
    const res = resolveSignIn(policies, factsOf(ranForm, zones).facts, env)
    return { form: ranForm, shown: res.status === 'decided' ? res.decision : null }
  }, [tryPage.mode, ranForm, policies, zones, env])

  /* Break-in attempts on the run's application (break-in-app.ts), with the
     edition's Break-in test on: the store's own policies, env and
     acceptances — the objects themselves, so `breakInOnApp` keeps the run
     until one of them changes, and the strip, the why and the panel read one. */
  const attemptsOn = BREAK_IN_ATTEMPTS && features.breakInTest
  const attemptsApp = attemptsOn && tryPage.mode === 'journey' ? ranForm.appId : null
  const attempts = useMemo(() => {
    if (!attemptsApp) return null
    const result = breakInOnApp(policies, attemptsApp, env, { accepted: breakInAccepted })
    return { result, summary: breakInSummary(result, env) }
  }, [attemptsApp, policies, env, breakInAccepted])
  /* Gone — the Break-in test off, no application — and their panel goes with them. */
  if (panel === 'break-in' && !attempts) setPanel(null)
  const attemptsOpen = panel === 'break-in'
  const breakIn = useMemo(() => (attempts ? { summary: attempts.summary, open: attemptsOpen } : null), [attempts, attemptsOpen])

  /* A row of the panel takes the focus — and, asked to, opens: a Picker's
     list, or a fact's panel. */
  /* `force` presses the row open. With the phases on (Design) the Person row is only ever focused, never pressed: the
     press dropped its list of 43 people open over the form, so the pencil on the person node left a list to shut
     before anything else in the form could be reached (round 2). `aim` (Design only): the field inside the row's popover that takes the
     focus once it opens — Add place lands on Place, not on the row's first control (TryPanel `FactRow`, `data-aim`). */
  const focusRow = (token: TokenId | null, force = false, aim?: FormField) => {
    if (!token) return
    const open = force && !(CHECK_PHASES && token === 'person')
    window.requestAnimationFrame(() => {
      const row = document.getElementById(tokenDomId(PANEL_ID, token))
      const el = row?.matches('button') ? row : row?.querySelector<HTMLElement>('button')
      el?.focus()
      if (open && el?.getAttribute('aria-expanded') !== 'true') el?.click()
      if (aim && el) {
        el.dataset.aim = aim
        el.dispatchEvent(new CustomEvent(AIM_EVENT))
      }
    })
  }

  // --- The panel, on demand ---

  /* Open the panel on the form, then — once it has slid in, so what opens
     under a row stands under it — do `then` (a row's focus, a picker's list). */
  const openPanel = (then?: () => void) => {
    const already = panelOpen
    /* A run waiting for the panel to slide out still begins — but the panel
       is back, so the canvas must not take the focus from it. */
    if (leaving.current) leaving.current.keepFocus = true
    noteOpener()
    setPanel('form')
    if (!then) return
    if (already || reduced) then()
    else window.setTimeout(then, ARRIVE_MS)
  }
  /* The why, in the panel: the answer's Review conflict, the policy's count. */
  const why = useMemo(
    () => ({
      open: panel === 'why',
      slot: whySlot,
      onOpen: (o: boolean) => {
        if (o) {
          noteOpener()
          setSaveOpen(false)
          setSavedAt(null)
          setSwapped(panel === 'break-in')
          setPanel('why')
        } else if (panel === 'why') closePanel(true)
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `closePanel` and `noteOpener` read only `panel` (and a ref)
    [panel, whySlot],
  )
  /* Review attempts — the answer's strip or quiet link, or the why's
     section — opens the attempts; pressed again on the answer, it shuts
     them. From the why, they take its place and keep a way back. */
  const reviewBreakIn = (from: AttemptsFrom) => {
    if (from === 'outcome' && panel === 'break-in') {
      closePanel()
      return
    }
    if (leaving.current) leaving.current.keepFocus = true
    noteOpener()
    setSaveOpen(false)
    setSavedAt(null)
    setAttemptsFrom(from)
    setSwapped(panel === 'why')
    setPanel('break-in')
  }
  /* Back to why: the why takes the attempts' place, and its title the focus once it is drawn in. */
  const backToWhy = () => {
    setSwapped(true)
    setPanel('why')
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => document.querySelector<HTMLElement>('.sit-whypanel .tj-why__title')?.focus({ preventScroll: true })))
  }
  /* The week's refused sign-ins, from the empty canvas's Blocked sign-ins (DENIAL_REASONS). */
  const openBlocked = () => {
    noteOpener()
    setPanel('blocked')
  }
  /* Open the panel on the saved sign-ins: their search takes the focus as it arrives (SavedPanel). */
  const openSaved = () => {
    if (leaving.current) leaving.current.keepFocus = true
    noteOpener()
    setSaveOpen(false)
    setSavedAt(null)
    setPanel('saved')
  }
  /* Shut it, and — when the focus was in it, or asked to — hand the focus
     back: to what opened it, while that is still on the page and takes it
     (`noteOpener`, page-keys.ts `refocus`) — a name on a card, Break-in
     attempts on Focus's bar, the strip. Else to the canvas: the empty
     canvas's button for what was open, or the run's Replay, else the
     sentence at its top. The attempts give it to the strip or the quiet
     link, else the strip that opened the why they came from — else Replay.
     Last, Focus's own (review, 6 Oct 2026: the doors above are the older
     layouts', and a panel shut on Focus left the focus on nothing): its
     Break-in attempts for the attempts, its Why link for the why (the door
     focus2-why.tsx takes when the focus is left on nothing — the canvas
     taken first would beat it), the Replay on its sign-in card, the canvas
     itself. */
  const closePanel = (focusBack = false) => {
    /* The Why or the form opened over the Blocked list shuts back to it (OPEN_AT_ONCE): the list's own mount puts the
       focus on its marked row. */
    if (OPEN_AT_ONCE && backTo.current && (panel === 'why' || panel === 'form')) {
      backTo.current = null
      setPanel('blocked')
      setSaveOpen(false)
      setSavedAt(null)
      return
    }
    backTo.current = null
    const from = panel
    const inPanel = !!(document.activeElement instanceof HTMLElement && document.activeElement.closest('.sit-panel'))
    const opened = opener.current
    opener.current = null
    setPanel(null)
    setSaveOpen(false)
    setSavedAt(null)
    if (!focusBack && !inPanel) return
    window.requestAnimationFrame(() => {
      if (refocus(opened)) return
      const at = (sel: string) => document.querySelector<HTMLElement>(`.sit__stage ${sel}`)
      const onFocus = () => (from === 'break-in' ? at('.f2cb__break') : from === 'why' ? at('.rl-c2__why') : null) ?? at('.rl-c2__replay') ?? at('.tj-canvas')
      if (from === 'break-in') {
        const back = at('.tj-hero__attempts') ?? at('button.tj-hero__strip') ?? at('.tj-engine__replay button') ?? onFocus()
        back?.focus()
        return
      }
      /* The why gives it to what opens it on the answer — its strip, or
         Why? — as the why under the answer does, else Replay (review, 1 Oct
         2026: its X left the focus on nothing). */
      if (from === 'why') {
        const back = document.querySelector<HTMLElement>(WHY_DOOR) ?? at('.tj-engine__replay button') ?? onFocus()
        back?.focus()
        return
      }
      const ways = Array.from(document.querySelectorAll<HTMLElement>('.sit__stage .hiw__act button'))
      const door = (from === 'saved' ? ways[1] : ways[0]) ?? document.querySelector<HTMLElement>('.sit__stage .tj-engine__replay button, .sit__stage .tj-sin2__edit') ?? onFocus()
      door?.focus()
    })
  }
  /* What stands beside a run that is over — the why, the attempts — goes as
     any new run begins: each is about the run it came from (review, 1 Oct
     2026: Replay and an "As each group" re-run left them up over the new
     run, the why an empty card). The form and the saved sign-ins stay: an
     edit in the form is a run of its own. */
  const shutBeside = () => setPanel((p) => (p === 'why' || p === 'break-in' || p === 'inspect' ? null : p))
  /* A run from the panel or a picker: the panel shuts, THEN the run begins
     — on the whole canvas, once the panel has slid out of it, so the slide
     is seen and not lost in the run's first frames — and the canvas takes
     the focus (the run's Skip). At once when the panel was shut already, and
     under reduced motion. */
  const toCanvas = (begin: () => void) => {
    const wasOpen = panel !== null
    setPanel(null)
    setSaveOpen(false)
    setSavedAt(null)
    backTo.current = null
    /* One run waits at a time: a second Run while the first waits takes its place. */
    if (leaving.current) window.clearTimeout(leaving.current.timer)
    leaving.current = null
    const go = (keepFocus: boolean) => {
      begin()
      if (!keepFocus) setFocusRun((n) => n + 1)
    }
    if (wasOpen && !reduced) {
      const wait = { timer: 0, keepFocus: false }
      wait.timer = window.setTimeout(() => {
        if (leaving.current === wait) leaving.current = null
        go(wait.keepFocus)
      }, LEAVE_MS)
      leaving.current = wait
      /* Design only: the empty canvas holds what it showed beside the panel until the run takes the stage. */
      if (CHECK_PHASES) holdCanvas(panel === 'form' || panel === 'saved' ? panel : 'form')
    } else go(false)
  }
  /* Escape shuts the panel — unless a popup is open over it (a picker's
     list, a fact's panel, Save sign-in, a Saved sign-ins picker, the Choose
     a user dialog), which takes that Escape itself. A row opened in the
     panel is no popup: an attempt opened in Break-in attempts held the panel
     up for good while Escape waited for anything expanded (review, 6 Oct
     2026; page-keys.ts `popupOpen`). Taken on the way down: a closed Picker
     still stops the Escape that reaches it. And taken: what listens after
     the page — the Brief's own panel Escape — stands back, so one Escape
     shuts one thing, as in the builder's Check access. */
  const anyPanel = panel !== null
  /* The panels' grip (sign-in-tests/panel-grip.ts, Design only): one good opening width, dragged from the panel's left
     edge as the builder's panel is. Written to the DOM while the pointer moves, committed on release, so a drag does
     not re-render the page sixty times a second. */
  const [panelW, setPanelW] = useState(PANEL_GRIP_W)
  const [gripping, setGripping] = useState(false)
  const bbRef = useRef<HTMLDivElement | null>(null)
  const gripDrag = useRef<{ x: number; w: number; at: number } | null>(null)
  const clampPanel = (w: number) => Math.max(PANEL_GRIP_MIN, Math.min(PANEL_GRIP_MAX, w))
  /* How the result is shown (views/ShowToggles.tsx, `simulatorSlim`): Steps on by default, Brief on demand, or Map. */
  const [resultShow, setResultShow] = useState<Omit<ShowState, 'map'>>({ steps: true, brief: false })
  useEffect(() => {
    if (!anyPanel) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (popupOpen()) return
      e.preventDefault()
      closeLatest.current()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [anyPanel])
  const closeLatest = useRef(() => closePanel())
  useEffect(() => {
    closeLatest.current = () => closePanel()
  })

  // --- Runs ---

  /* Every run is a load: the session's run moves on, and the canvas plays it.
     A run of one sign-in covers no picks of its own (`ran` gone); Run, and a
     press that runs, say which they covered. */
  const start = (f: SignInForm, pace: TryPage['pace'], next: Partial<TryPage> = {}) => {
    setTryPage((p) => ({ ...p, mode: 'journey', intro: 'none', pace, replay: false, prev: null, askSaveFor: null, ran: undefined, ...next }))
    showRun(f)
    setPickedBlocked(null)
    setSubmitted(false)
    setSaveOpen(false)
    shutBeside()
    session.load(f)
  }
  /* Run: the form as it stands, once per pick — the canvas tells the first
     (`runOfPicks`). After a run, the answer says what a change did to it, as
     an edit's re-run did before Run became the only way in. A saved sign-in
     loaded and left as it was runs as it was saved, so the answer can set
     what it expects beside what it got. */
  const run = () => {
    if (found.length > 0) {
      setSubmitted(true)
      openPanel(() => focusRow(issueToken(found)))
      return
    }
    const f = loaded && same(draft, loaded.form) ? loaded.form : forRun(draft, rows)
    const before = tryPage.mode === 'journey' ? { form: session.form, list: ranPicks(tryPage, session.form) } : null
    const { form: first, ran: covered, prev } = runOfPicks(f, tryPage.identities, users, before)
    const askSaveFor = tryPage.askSaveFor
    toCanvas(() => start(first, 'full', { askSaveFor, prev, ran: covered }))
  }
  const runLatest = useRef(run)
  useEffect(() => {
    runLatest.current = run
  })
  /* Ctrl+Enter (⌘ on a Mac) presses Run from anywhere on the page, its
     popovers included. Taken on the way down, before a focused Picker reads
     the Enter as "open the list". */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.defaultPrevented) return
      e.preventDefault()
      e.stopPropagation()
      runLatest.current()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [])

  /* A field changed. The application brings the facts its rules read, filled
     with defaults where nothing was set by hand. It changes the form and
     nothing else: Run runs it (owner, 2 Oct 2026: "unless I click the run
     button, don't run — now if I make any change it runs automatically").
     `now` is a press that says it runs — the canvas's "Run as Engineering
     only" — and that runs at once, at the edit pace, once the facts are right:
     every pick again, the canvas staying on the pick it tells (`runNowOf`).
     `picks` are the Identity field's, when the change is to them; a person
     set some other way is the one pick. */
  const patch = (p: Partial<SignInForm>, field: FormField, now = false, picks?: readonly IdentityValue[]) => {
    const touched = tryPage.touched.includes(field) ? tryPage.touched : [...tryPage.touched, field]
    let next = { ...tryPage.draft, ...p }
    const nextRows = field === 'app' ? rowsRead(policies, null, next.appId, lib) : rows
    if (field === 'app') next = withDefaults(next, nextRows, touched, todayIn(), nowIn())
    const identities = picks ?? ('personId' in p ? picksOf(next) : tryPage.identities)
    setTryPage((pg) => ({ ...pg, draft: next, touched, identities }))
    setLoaded(null)
    if (!now || tryPage.mode !== 'journey' || cardIssues(next, nextRows, zones).length > 0) return
    const { form: f, ran: covered } = runNowOf(forRun(next, nextRows), identities, tryPage, session.form, users)
    if (same(f, session.form) && covered.list.join() === ranPicks(tryPage, session.form).join()) return
    start(f, 'edit', { prev: session.form, ran: covered })
  }

  /* "Run as Finance only" (§13.3): the picks become that group alone, and its member runs at once. */
  const pickPerson = (value: string, now = false) => patch({ personId: personPick(value, users).personId }, 'person', now, [value])
  /* Reset (TryPanel's foot): the check as a first visit finds it, and the Identity field to start again from. */
  const resetCheck = () => {
    setTryPage((pg) => resetPage(pg, emptyDraft(todayIn(), nowIn())))
    setLoaded(null)
    setSubmitted(false)
    setPickedBlocked(null)
    backTo.current = null
    focusRow('person')
  }
  /* The Identity field's picks: the panel's, and nothing runs (only Run runs). */
  const pickIdentities = (next: readonly IdentityValue[]) => {
    setTryPage((pg) => withIdentities(pg, next, users))
    setLoaded(null)
  }
  /* A pick's chip on the canvas's top bar: that pick's run of the same Run,
     told from the start — never a new Run of the panel's picks. */
  const showPick = (key: IdentityValue) => {
    const to = switchPick(tryPage, session.form, key, users)
    if (to) start(to.form, 'full', { ran: to.ran })
  }

  /* A saved sign-in fills the form and names it — from the form's Use a
     saved sign-in, or the Saved sign-ins panel, which gives way to the form
     — and waits for Run, which takes the focus. */
  const trySaved = (sv: SavedSignIn) => {
    const f = formOf(sv.facts, zones)
    setLoaded({ name: sv.name, form: f, expected: sv.expected })
    setTryPage((pg) => ({ ...pg, draft: f, touched: [], identities: picksOf(f) }))
    setSubmitted(false)
    setSavedAt(null)
    openPanel(() => window.requestAnimationFrame(() => document.querySelector<HTMLElement>(RUN_BUTTON)?.focus()))
  }
  /* The form has changes the run on the canvas has not checked — in the
     facts the application's rules read: a device on an application no rule
     asks about changes no answer — or in the picks (`unrunOf`). */
  const unrun = unrunOf(tryPage, session.form, rows)
  /* Edit sign-in, on the run's line: the form, on its Person row; pressed again, shut. */
  const editSignIn = () => (panelOpen ? closePanel(true) : openPanel(() => focusRow('person')))

  /* A break-in attempt pressed plays as a saved sign-in does: the form
     filled with it on this application (break-in-app.ts `attemptPlay`, the
     same sign-in the deck asked), named for it, what it should get the
     answer's Expected — the panel shut for the run. */
  const playAttempt = (row: AppBreakInRow) => {
    if (!attempts) return
    const p = attemptPlay(row, attempts.result.appId, policies)
    const f = formOf(p.facts, zones)
    setLoaded({ name: p.name, form: f, expected: p.expected, weaker: p.weaker })
    toCanvas(() => start(f, 'full', { draft: f, touched: [], identities: picksOf(f) }))
  }
  /* A blocked sign-in from the drawer fills the form and waits for Run, which takes the focus — as a saved sign-in does. */
  const fillBlocked = (row: BlockedRow) => {
    const f = formOf(row.facts, zones)
    setLoaded(null)
    setTryPage((pg) => ({ ...pg, draft: f, touched: [], identities: picksOf(f) }))
    setSubmitted(false)
    setSavedAt(null)
    openPanel(() => window.requestAnimationFrame(() => document.querySelector<HTMLElement>(RUN_BUTTON)?.focus()))
  }
  const playForm = (f: SignInForm) => {
    setLoaded(null)
    toCanvas(() => start(f, 'full', { draft: f, touched: [], identities: picksOf(f) }))
  }
  /* OPEN AT ONCE (phase.ts, 20 Oct 2026: "when I'm in a blocked sign-in or try to click on any past sign-in, it should
     open immediately — no need to showcase the free-field form"). Only Run runs (2 Oct) is overridden for these opens
     alone; `fillBlocked` above is what the flag off keeps.
       playRecent   the empty canvas's Recently blocked: the form panel slides out and the run takes the whole canvas,
                    as a what-if from the Why does (`playForm`)
       playBlocked  the Blocked panel's row: the run plays beside the list, which stays with the row marked, so a second
                    is one press — nothing slides, and the focus stays on the row
     The pencil on the run's node still opens the form holding the sign-in, and Run is still what runs an edit. */
  const playRecent = (row: BlockedRow) => playForm(formOf(row.facts, zones))
  const playBlocked = (row: BlockedRow) => {
    const f = formOf(row.facts, zones)
    setLoaded(null)
    start(f, 'full', { draft: f, touched: [], identities: picksOf(f) })
    setPickedBlocked(row.id)
    /* Picked, the list slides off and the canvas has the screen (owner, 7 Dec 2026: "while I select the blocked
       sign-in it can be hidden or pushed off the screen … only the canvas will be on focus"; rollout `simulatorSlim`). */
    if (SIMULATOR_SLIM) closePanel(false)
  }
  /* Let in for a while, from a refusal's Why: the policy that refused gets a first rule for that person that ends by itself,
     said in a toast with Undo (sign-in-tests/temp-access.ts). */
  const grantAccess = (policyId: string, person: { id: string; name: string }, until: string, reason: string) => {
    const stored = policies.find((p) => p.id === policyId)
    if (!stored) return
    savePolicy(grantTempAccess(stored, person, { until, reason, by: account.name }))
    showToast(`${person.name} can sign in until ${dateSaid(until)}`, { label: 'Undo', run: () => savePolicy(stored) })
  }
  /* Into the builder for an attempt — the rule that decided it, or its
     policy fixed — with the attempt in that policy's Check access, as the
     journey's own Open rule carries the run. */
  const toBoardFor = (row: AppBreakInRow, policyId: string) => {
    if (attempts) session.loadBoard(policyId, formOf(attemptFacts(row.round.challenge, attempts.result.appId), zones))
  }
  /* The details panel: a name pressed on the run puts that one thing in the right-hand panel, fresh — one page, no way
     back (owner, 6 Oct 2026: "I don't want this multi-page thing"). Edit in builder is the way out. */
  /* `see`: the sign-in the run is of, for What they see — a page of this panel (owner, 20 Oct 2026: "open in the right
     side panel as a specific view"), from the outcome's Preview or the deciding policy's details. */
  const [inspect, setInspect] = useState<{ target: InspectTarget; plan: EngineRun; see: SeeRun | null } | null>(null)
  const onInspect = (t: InspectTarget, plan: EngineRun, _fresh?: boolean, see?: SeeRun | null) => {
    noteOpener()
    setInspect({ target: t, plan, see: see ?? null })
    setPanel('inspect')
  }
  /* A name pressed inside the panel: its page takes the place of the one shown, for the same run — one page, no way back. */
  const openInPanel = (t: InspectTarget) => setInspect((cur) => (cur ? { ...cur, target: t } : cur))
  const PEEK_SCREEN = { zone: { name: 'zones' }, device: { name: 'fingerprint' }, risk: { name: 'risk-signals' }, hook: { name: 'hooks' }, app: { name: 'applications' } } as const
  const editInBuilder = (t: InspectTarget) => {
    if (t.kind === 'see') return
    if (isPeek(t)) return t.kind === 'person' ? undefined : go(PEEK_SCREEN[t.kind])
    /* The builder opens on the policy itself, not its Check access (owner, 20 Oct 2026: "when I go inside the builder,
       don't start with Check access mode; start with the policy builder part"). The sign-in still rides along, so the
       builder's own Check access holds it when it is opened there. */
    session.loadBoard(t.policyId, session.form)
    go(t.kind === 'rule' && t.ruleId ? { name: 'board', policyId: t.policyId, rule: t.ruleId } : { name: 'board', policyId: t.policyId })
  }
  const openAttempt = (row: AppBreakInRow) => {
    if (row.policyId === null) return
    toBoardFor(row, row.policyId)
    go(row.ruleRef ? { name: 'board', policyId: row.policyId, open: 'try', rule: row.ruleRef } : { name: 'board', policyId: row.policyId, open: 'try' })
  }
  /* Fix in policy: this page has no draft, so the builder applies it to the
     policy's, on arrival (break-in-app.ts `fixOnArrival`). */
  const fixAttempt = (row: AppBreakInRow, offer: AppFixOffer) => {
    if (!attempts) return
    toBoardFor(row, offer.policy.id)
    go({ name: 'board', policyId: offer.policy.id, fix: { card: row.id, app: attempts.result.appId } })
  }

  // --- Check access's phases (check-phase.ts; spec 5 Dec 2026, Design only) ---

  /* The phase the Phase switch keeps, and the phase the stage draws: one and the same, but for the stretch of Aruna's
     film, under whose cover the stage changes (spec 2.0). The view is never kept, so each phase lands on its own; the
     lens is kept per phase (check-view.ts). Off Design none of it is read: `target` is null and the page is as it was. */
  const [keptPhase] = useCheckPhase()
  const [checkPhase, setCheckPhase] = useState<CheckPhase>(keptPhase)
  const [checkView, setCheckView] = useState<CheckView>(() => defaultView(readCheckPhase(), tryPage.mode === 'journey'))
  const [lens] = useCheckLens(checkPhase)
  /* The example sign-in last loaded into the form (Cases), as a ref too for the run that begins in the same press; each
     case's answer once it has run this visit; the case whose card is the ghost pill. */
  const [loadedCase, setLoadedCase] = useState<string | null>(null)
  const caseInForm = useRef<string | null>(null)
  const [caseResults, setCaseResults] = useState<Record<string, CaseResult>>({})
  const [morph, setMorph] = useState<string | null>(null)
  const morphTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(morphTimer.current), [])
  const { policyReviews, markPolicyReviewed } = useBrand()
  const { apps } = useBrand()
  const target = CHECK_PHASES ? targetOf(checkPhase, checkView, lens, tryPage.mode === 'journey') : null
  /* Live · Draft on Result (Simulator, spec 6 Dec 2.4; rollout `simulatorCompare`): the side shown, Live unless the
     builder's Open in Simulator carried Draft here (sim-compare.ts). Peeked in the initialiser, which may run twice,
     and taken once on arrival, so the next visit opens on Live. */
  const [compareSide, setCompareSide] = useState<CompareSide>(() => (SIMULATOR_COMPARE ? (peekCarriedSide() ?? 'live') : 'live'))
  useEffect(() => {
    takeCarriedSide()
  }, [])
  /* The canvas TryJourney draws for a target: a change of it replays the run there (TryJourney's `viewShown`). */
  const canvasOf = (t: CheckTarget) => `${t.layout ?? layout}|${t.phaseView ?? ''}`

  /* Aruna's film over a change of stage: the cover, middle and end of her own way in (`toggleJarvis`, not used while
     the phases are on), the stage turned dark or light at the middle with the swap. A move that comes before the
     middle takes the waiting one's place. */
  const filmSwap = useRef<(() => void) | null>(null)
  /* Each film is a take of its own: a change that comes while one plays starts the film again, over the stage as it
     is then, so the stage never turns under the tail of the last one (JarvisTransition plays once, as it mounts). */
  const [filmTake, setFilmTake] = useState(0)
  const stopFilm = () => {
    jarvisTimers.current.forEach((t) => window.clearTimeout(t))
    jarvisTimers.current = []
    filmSwap.current = null
    setJarvisPhase(null)
  }
  const withFilm = (toDark: boolean, swap: () => void) => {
    const turn = () => {
      filmSwap.current = null
      setCheckStage(toDark ? 'dark' : theme)
      swap()
    }
    if (reduced) {
      stopFilm()
      turn()
      return
    }
    jarvisTimers.current.forEach((t) => window.clearTimeout(t))
    filmSwap.current = turn
    setFilmTake((n) => n + 1)
    setJarvisCover(toDark ? 'dark' : checkStage)
    setJarvisPhase(toDark ? 'enter' : 'exit')
    jarvisTimers.current = [window.setTimeout(turn, JARVIS_MID_MS), window.setTimeout(() => setJarvisPhase(null), JARVIS_END_MS)]
  }

  /* The run on the stage plays again from the start — a replay, never a new run — as TryJourney replays it for another
     canvas (its `playAgain`): when a change brings it back after a host view, or lands a phase on the same canvas. */
  const replayRun = () => {
    if (reduced) return
    shutBeside()
    setTryPage((p) => ({ ...p, intro: 'none', pace: 'full', replay: true, prev: null, askSaveFor: null }))
    session.replay()
  }

  /* Aruna's film is for coming into All in or leaving it, and for the first time this visit the stage turns to her. A
     switch of view inside All in (Answer, Everyone, This week) turns the ground and lands at once, and the new view
     comes up on the quick crossfade like any other view switch (`quickTurn`, read by the stage's fade below), so All in
     reads as one phase, not Aruna and two slow pages (judge r2). */
  const arunaMet = useRef(!!target && arunaOf(target))
  const quickTurn = useRef(false)
  const turnQuick = (toDark: boolean, swap: () => void) => {
    if (jarvisPhase) stopFilm()
    quickTurn.current = true
    /* The ground and the view change in one render: setCheckStage tells its listeners at once, inside this same press,
       so React batches it with the view's state and no frame shows the new view on the old ground. */
    setCheckStage(toDark ? 'dark' : theme)
    swap()
  }

  /* The stage moves to another phase, view or lens (spec 2.0, 2.2, 2.3). Between Aruna's dark stage and the light one
     her film covers a change of phase, which lands at its middle; a switch of view inside the phase turns quickly
     (`turnQuick`); any other change lands at once. A change that brings the run back after a host view, or a phase
     that lands on the same canvas, plays it again (inside All in, a view switch lands on the answer as it stands); a change
     a run makes as it begins (`ranNow`) leaves that run to play. */
  const moveStage = (to: { phase?: CheckPhase; view?: CheckView; lens?: CheckLens }, ranNow = false) => {
    if (filmSwap.current) stopFilm()
    const phase = to.phase ?? checkPhase
    const view = to.view ?? checkView
    const ran = ranNow || tryPage.mode === 'journey'
    const before: CheckTarget = target ?? {}
    const after = targetOf(phase, view, to.lens ?? readCheckLens(phase), ran)
    const land = () => {
      if (to.lens) writeCheckLens(phase, to.lens)
      if (to.phase !== undefined) {
        setCheckPhase(phase)
        setWide(phase === 1)
      }
      setCheckView(view)
      if (ranNow || !ran || after.host) return
      /* A change of phase plays the run again (spec 2.0: the phase "replays the same sign-in"), and so does coming back
         from a host view in Explore (the 4 Oct rule: a change of view restarts the flow). Inside All in, coming back to
         the answer from This week lands on it as it stands (judge round 3: the replay took about 6.5 s each time, and
         All in's view switches land at once, `turnQuick`). */
      const fromHost = before.host && !(to.phase === undefined && phase === 3)
      if (fromHost || (to.phase !== undefined && canvasOf(before) === canvasOf(after))) replayRun()
    }
    const toDark = arunaOf(after)
    if (arunaOf(before) === toDark) return land()
    const phaseChange = to.phase !== undefined && to.phase !== checkPhase
    const film = phaseChange || (toDark && !arunaMet.current)
    if (toDark) arunaMet.current = true
    if (film) withFilm(toDark, land)
    else turnQuick(toDark, land)
  }

  /* A press of the Phase switch, or Aruna's Leave (spec 2.0's table): the phase lands on its own view — the answer once
     there is a run, else Explore's cases or Aruna's door — Explore on Focus and All in on Aruna, the same sign-in played
     again. Basics opens the form wide, the other two narrow. A press back before the film's middle stays where it was. */
  useEffect(() => {
    if (!CHECK_PHASES) return
    if (keptPhase === checkPhase) {
      if (filmSwap.current) stopFilm()
      return
    }
    moveStage({ phase: keptPhase, view: defaultView(keptPhase, tryPage.mode === 'journey'), lens: keptPhase === 1 ? undefined : defaultLens(keptPhase) })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a press of the Phase switch only
  }, [keptPhase])
  /* A phase's lenses are fetched as it lands, so the first press of one draws at once (check-view.ts `preloadLens`). */
  useEffect(() => {
    if (CHECK_PHASES) for (const l of lensesFor(checkPhase)) preloadLens(l)
  }, [checkPhase])

  const pickView = (v: CheckView) => {
    if (v !== checkView) moveStage({ view: v })
  }
  const pickViewRef = useRef(pickView)
  useEffect(() => {
    pickViewRef.current = pickView
  })
  const pickLens = (l: CheckLens) => {
    if (l !== lens) moveStage({ lens: l })
  }

  /* A case and its sign-in as the form holds it (check-cases.ts `caseForm`); null when its saved sign-in is gone. */
  const caseAt = (id: string | null) => {
    const c = id ? CHECK_CASES.find((x) => x.id === id) : undefined
    const form = c ? caseForm(c, savedSignIns, zones) : null
    return c && form ? { c, form } : null
  }
  /* A run is the case's while its sign-in is: as loaded, or as Run trims it to the facts the rules read (`forRun`). */
  const isCaseRun = (form: SignInForm, f: SignInForm) => same(f, form) || same(f, forRun(form, rowsRead(policies, null, form.appId, lib)))
  /* A run begins (`start`). The loaded case's answer is kept for its card while the run is that case's. A run from
     Cases flies the case's card into the ghost pill as the answer takes the stage; one from This week or Aruna's door
     takes the stage to the answer too, on Aruna's lens from her door. Nothing off Design. */
  const showRun = (f: SignInForm) => {
    if (!CHECK_PHASES) return
    const loadedNow = caseAt(caseInForm.current)
    const asCase = loadedNow && isCaseRun(loadedNow.form, f) ? loadedNow.c : null
    if (asCase) {
      const decision = caseDecision(f, { policies, zones, env })
      setCaseResults((all) => ({ ...all, [asCase.id]: { decision, asExpected: decision === asCase.expected } }))
    }
    const from = target?.host
    if (!from) return
    if (from === 'cases' && asCase && !reduced) {
      window.clearTimeout(morphTimer.current)
      setMorph(asCase.id)
      morphTimer.current = window.setTimeout(() => setMorph(null), MORPH_MS)
    }
    moveStage({ view: 'answer', lens: from === 'aruna-door' ? 'aruna' : undefined }, true)
  }
  /* A case's card pressed: the form holds the case and Run takes the focus, as a saved sign-in does. It never runs. */
  const loadCase = (id: string) => {
    const at = caseAt(id)
    if (!at) return
    caseInForm.current = id
    setLoadedCase(id)
    setLoaded(null)
    setTryPage((pg) => ({ ...pg, draft: at.form, touched: [], identities: picksOf(at.form) }))
    setSubmitted(false)
    setSavedAt(null)
    openPanel(() => window.requestAnimationFrame(() => document.querySelector<HTMLElement>(RUN_BUTTON)?.focus()))
  }
  const loadCaseRef = useRef(loadCase)
  useEffect(() => {
    loadCaseRef.current = loadCase
  })
  /* ▷ on a case's card, or one of Aruna's Run chips: the case loaded and run, as a break-in attempt plays. */
  const playCase = (id: string) => {
    const at = caseAt(id)
    if (!at) return
    caseInForm.current = id
    setLoadedCase(id)
    setLoaded(null)
    toCanvas(() => start(at.form, 'full', { draft: at.form, touched: [], identities: picksOf(at.form) }))
  }
  /* A Noticed line, a draft's row, a sign-in of This week: its facts run, as a what-if from the why does. */
  const playFacts = (facts: SignInFacts) => playForm(formOf(facts, zones))
  /* A person pressed in Everyone: the run's sign-in for them, in the form, and Run takes the focus. Nothing runs. */
  const checkPerson = (personId: string) => {
    const f: SignInForm = { ...ranForm, personId }
    setLoaded(null)
    setTryPage((pg) => ({ ...pg, draft: f, touched: [], identities: picksOf(f) }))
    setSubmitted(false)
    setSavedAt(null)
    openPanel(() => window.requestAnimationFrame(() => document.querySelector<HTMLElement>(RUN_BUTTON)?.focus()))
  }

  /* All in's door and This week, worked out only while All in is drawn: what Aruna has noticed across the tenant, and
     the week ahead with the drafts, from a day fixed once a visit. */
  const [weekToday] = useState(() => new Date())
  const inAllIn = CHECK_PHASES && checkPhase === 3
  const noticed = useMemo(() => (inAllIn ? noticedOf({ policies, samples: noticedSamples(savedSignIns), env }) : []), [inAllIn, policies, savedSignIns, env])
  const week = useMemo(() => (inAllIn && CHECK_CASES_ON ? weekOf(policies, env, weekToday) : null), [inAllIn, policies, env, weekToday])
  /* The card with the ring: the case the form holds, while it holds it as loaded. */
  const ringed = target?.host === 'cases' ? caseAt(loadedCase) : null
  const ringCase = ringed && same(draft, ringed.form) ? ringed.c.id : null
  /* The ghost pill's words, the card's own: who signs in to what. */
  const morphCase = morph ? caseAt(morph) : null
  const morphFacts = morphCase ? caseFactsOf(morphCase.c, savedSignIns) : null
  const morphLabel = morphFacts ? [users.find((u) => u.id === morphFacts.personId)?.name, apps.find((a) => a.id === morphFacts.appId)?.name].filter(Boolean).join(' · ') : ''

  /* Examples on the empty canvas (`simulatorFlow`): a few rows that fill the form as a blocked sign-in's row does, and View
     all for the shelf, which has its own Back. Only Run runs. */
  const examplesOn = FLOW_EXAMPLES && SIMULATOR_FLOW && CHECK_PHASES && checkPhase === 2 && viewsFor(2).includes('cases')
  const examplesOffer = useMemo<ExamplesOffer | undefined>(() => {
    if (!examplesOn) return undefined
    const rows = EXAMPLE_ROWS.flatMap((id) => {
      const c = CHECK_CASES.find((x) => x.id === id)
      const facts = c ? caseFactsOf(c, savedSignIns) : null
      if (!c || !facts || !facts.appId) return []
      return [{ id, title: c.title, who: users.find((u) => u.id === facts.personId)?.name ?? '', app: apps.find((x) => x.id === facts.appId)?.name ?? '', appId: facts.appId }]
    })
    return { rows, onPick: (id) => loadCaseRef.current(id), onAll: () => pickViewRef.current('cases') }
  }, [examplesOn, savedSignIns, users, apps])
  /* What a phase view gets from the page beyond a canvas's props (views/types.ts). EveryoneView says its own toast. */
  const extras: PhaseExtras = {
    phase: checkPhase,
    panelOpen,
    onClosePanel: () => closePanel(),
    onExplore: () => writeCheckPhase(2),
    onCheckPerson: checkPerson,
    onMarkReviewed: markPolicyReviewed,
    reviewedAt: (id) => policyReviews[id] ?? null,
  }
  /* The lens switch, which the Answer view's canvas draws in its own foot bar: only where there is a choice, so All in,
     which offers Aruna alone, draws none (round 1, J1). */
  const lensesNode =
    CHECK_PHASES && !SIMULATOR_SLIM && checkView === 'answer' && lensesFor(checkPhase).length > 1 ? <LensSwitch lenses={lensesFor(checkPhase)} value={lens} onChange={pickLens} onPreload={preloadLens} /> : undefined
  /* The run's facts, for the inspector's This sign-in block (InspectPanel `facts`). */
  const ranFacts = useMemo(() => (CHECK_PHASES && tryPage.mode === 'journey' ? factsOf(ranForm, zones).facts : null), [tryPage.mode, ranForm, zones])
  /* The view on the stage, as the bar's switch shows it: a view the phase does not offer reads as its default. */
  const shownView = viewsFor(checkPhase).includes(checkView) ? checkView : defaultView(checkPhase, tryPage.mode === 'journey')
  /* The result as one guided flow (views/ResultFlow.tsx, `simulatorFlow`): what "How it was decided" can draw. Steps
     and Map always; Zones and Devices only when the app's policy reads a zone or a device profile for this run (owner,
     7 Dec 2026: "think how much we need and how much is unnecessary based on the result view"). */
  const flowOn = SIMULATOR_FLOW && CHECK_PHASES && checkPhase === 2 && tryPage.mode === 'journey' && (shownView === 'answer' || shownView === 'zones' || shownView === 'devices')
  const flowBodies = useMemo<readonly FlowBody[]>(() => {
    if (!flowOn || !ranFacts) return FLOW_LENSES
    const appId = ranForm.appId
    const out: FlowBody[] = [...FLOW_LENSES]
    if (viewsFor(2).includes('zones') && zoneCheck(zones, policies, ranFacts, appId).some((r) => r.readHere)) out.push('zones')
    if (FLOW_DEVICES && viewsFor(2).includes('devices') && deviceCheck(fingerprints, policies, ranFacts.device, { personKnown: !!ranForm.personId, risk: ranFacts.risk?.score ?? null, appId }).some((r) => r.readHere)) out.push('devices')
    return out
  }, [flowOn, ranFacts, ranForm.appId, ranForm.personId, zones, policies, fingerprints])
  const flowBody: FlowBody = shownView === 'zones' ? 'zones' : shownView === 'devices' ? 'devices' : lens === 'tree' ? 'map' : 'steps'
  const pickBody = (b: FlowBody) => {
    if (b === flowBody) return
    if (b === 'zones' || b === 'devices') return moveStage({ view: b })
    moveStage({ view: 'answer', lens: b === 'map' ? 'tree' : 'focus' })
  }
  /* A run whose policy reads no zone (or device) while Zones (or Devices) was drawn: back to Steps. */
  const bodyGone = flowOn && !flowBodies.includes(flowBody)
  useEffect(() => {
    if (bodyGone) moveStage({ view: 'answer', lens: 'focus' })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the drawn body leaves the offer
  }, [bodyGone])
  /* Live · Draft (spec 2.4): on Result after a run, when the policy that answers the run has a draft (a saved draft on
     a live policy, or a migrated one under review). Only Run runs: it reads the run's facts, never the form's. */
  const compareReady = SIMULATOR_COMPARE && CHECK_PHASES && !!ranFacts
  const compareOn = compareReady && shownView === 'answer'
  const compareTarget = useMemo(() => (compareReady && ranFacts ? compareTargetOf(policies, ranFacts, env) : null), [compareReady, ranFacts, policies, env])
  const compareView = useMemo(() => (compareOn && compareTarget && ranFacts ? simCompare(compareTarget, policies, ranFacts, env) : null), [compareOn, compareTarget, ranFacts, policies, env])
  /* A migrated draft's app: the old console policy decides there, and the new engine without the draft would say "no
     policy covers" — an invented Deny (judge, 6 Dec 2026). So Result's Live side draws no run (OldPolicyStage), and
     Zones and Devices read the draft, the only answer the new engine can give for that app. */
  const movedTarget = compareTarget?.kind === 'moved' ? compareTarget : null
  const oldDecides = !!movedTarget && compareOn && compareSide === 'live'
  /* Draft runs the same sign-in with the draft standing in, drawn as the canvas draws a run inside a policy. */
  const comparePolicy =
    compareTarget && ((compareOn && compareSide === 'draft') || (!compareOn && movedTarget)) ? { saved: compareTarget.saved, draft: compareTarget.draft } : null
  /* The canvas head (spec 2.3): the view's caption, and Live · Draft at its end on Result. */
  const ranPerson = users.find((u) => u.id === ranForm.personId)?.name ?? null
  const ranApp = apps.find((a) => a.id === ranForm.appId)?.name ?? null
  const captionText = CHECK_PHASES ? captionOf(shownView, tryPage.mode === 'journey' ? { person: ranPerson, app: ranApp } : null) : null
  const captionNode =
    CHECK_PHASES && (SIMULATOR_VIEWS || compareView) ? (
      <ViewCaption
        text={captionText}
        end={compareView ? <CompareSwitch value={compareSide} onChange={setCompareSide} line={liveLineOf(compareView)} pill={samePillOf(compareView)} /> : null}
      />
    ) : null
  /* A stage that draws nothing into the why's panel leaves no why open beside it, an empty card (spec 14.1.8). Only
     Focus and Brief draw there (phase-views.ts `drawsWhy`): not Basics, Zones, Devices, Everyone, a host view or the
     empty canvas, nor Tree, Depth, Directions and Aruna, whose whys stay on their own canvas. A lens or phase changed
     under reduced motion replays nothing, so nothing else shuts it. */
  const whyless = !!target && !drawsWhy(target)
  if (whyless && panel === 'why') setPanel(null)
  /* A new view comes onto the stage over 160 ms (spec 2.0 and 2.2, the crossfade): its root fades up from nothing before
     the frame is painted, so it never shows at full strength first. A new run on the same view is the run's own motion;
     under reduced motion the view is simply there. A switch of view inside All in that turns the ground takes this same
     crossfade (`turnQuick`, below). A change of phase between Aruna's dark stage and the light one has her film as the
     motion (`withFilm`, the view landing under it at its middle), and no fade of its own runs: a fade started in the frame the
     ground turned left the stage's root on the ground it had, so Focus's fold pill, which wears the ground, drew Aruna's
     warm black on the light stage (round 1, J1). */
  const stageKey = target ? `${target.host ?? ''}|${target.layout ?? ''}|${target.phaseView ?? ''}` : ''
  const stageAruna = !!target && arunaOf(target)
  const stageShown = useRef({ key: stageKey, aruna: stageAruna })
  const heldTransitions = useRef<{ els: Map<HTMLElement, string>; frame: number } | null>(null)
  useEffect(() => () => window.cancelAnimationFrame(heldTransitions.current?.frame ?? 0), [])
  useLayoutEffect(() => {
    const was = stageShown.current
    if (was.key === stageKey) return
    stageShown.current = { key: stageKey, aruna: stageAruna }
    /* A switch of view inside All in turned the ground in the same render (`turnQuick`), so it takes the crossfade. The
       page's own colour transitions (the bar's segments, the panel) would ease from the old ground to the new over
       their own time, a light chip on the dark bar for a moment, so for the turn's frame they are held, and the chrome
       is simply on its new ground; the elements' own inline transitions are put back as they were. */
    const quick = quickTurn.current
    quickTurn.current = false
    if (quick && was.aruna !== stageAruna) {
      /* A second turn inside the hold (arrow keys on the View switch) joins it: each element keeps the value it had
         before the first, so a held 'none' is never put back as its own. */
      const hold = heldTransitions.current ?? { els: new Map<HTMLElement, string>(), frame: 0 }
      window.cancelAnimationFrame(hold.frame)
      for (const el of document.querySelectorAll<HTMLElement>('.sit, .sit *')) {
        if (!hold.els.has(el)) hold.els.set(el, el.style.transition)
        el.style.transition = 'none'
      }
      heldTransitions.current = hold
      hold.frame = window.requestAnimationFrame(() => {
        hold.frame = window.requestAnimationFrame(() => {
          for (const [el, prev] of hold.els) el.style.transition = prev
          heldTransitions.current = null
        })
      })
    }
    if (!CHECK_PHASES || reduced || (was.aruna !== stageAruna && !quick)) return
    const el = document.querySelector<HTMLElement>('.sit__stage > :not(.chk-pill-lane):not(.sim-cap)')
    if (el) animate(el, { opacity: [0, 1] }, { duration: STAGE_FADE_S, ease: EASE_OUT })
  }, [stageKey, stageAruna, reduced])

  /* The tables' doors (locked off with them): every road in is a load and a run. */
  const show = (t: SignInTestsTab) => {
    setTab(t)
    setSeen(t)
    if (t !== routeTab) go({ name: 'sign-in-tests', tab: t })
  }
  const tryForm = (form: SignInForm) => {
    setTryPage((p) => tryingPage(p, form))
    setLoaded(null)
    session.load(form)
    show('try')
  }

  if (TABLES && tab !== 'try') {
    let body = null
    if (tab === 'saved') {
      body = (
        <SavedTable
          onTry={tryForm}
          onNew={() => {
            setTryPage((p) => newSignInPage(p, session.runId, todayIn(), nowIn()))
            show('try')
          }}
        />
      )
    } else if (tab === 'people') {
      body = (
        <PeopleTable
          onTry={(personId, appId) => {
            const app = appId ?? session.form.appId
            const context = peopleContextOf(persona) ?? defaultPeopleContext(todayIn())
            tryForm(peopleTryForm(context, personId, app, rowsRead(policies, null, app, lib)))
          }}
        />
      )
    } else {
      body = <RunsReport onTry={tryForm} />
    }
    return (
      <div className="bpage">
        <PageHead title={ACCESS_CHECKS} crumb={{ label: 'Policies', onClick: () => go({ name: 'policies' }) }} />
        <Tabs className="bx-tabs--line sit__tabs" name={ACCESS_CHECKS} value={tab} options={TABS} onChange={(t) => show(t)} panelId={panelId} />
        <div id={panelId} role="tabpanel" aria-label={TABS.find((t) => t.value === tab)?.label} className={`sit__panel is-${tab}`}>
          {body}
        </div>
      </div>
    )
  }

  /* Nothing saved to show — or saved sign-ins not yet in this phase
     (phase.ts) — and the empty canvas leaves Saved sign-ins out. */
  const anySaved = SAVED_SIGN_INS && savedSignIns.some((sv) => !sv.generated)
  /* The canvas — the run, or how a check works before one. With the phases on (Design), it draws the target's lens or
     phase view (check-view.ts `targetOf`), and the Answer view's lens switch rides into the canvas's foot bar. */
  const journeyNode = (
    <TryJourney
      page={tryPage}
      onPage={onTryPage}
      asGroup={asGroup}
      zoom={zoom}
      onZoom={setZoom}
      onInspect={INSPECTOR ? onInspect : undefined}
      inspected={INSPECTOR && panel === 'inspect' && inspect ? inspect.target : null}
      onCloseInspect={() => closePanel(true)}
      onNode={() => openPanel(() => focusRow('person', true))}
      onAdd={(f) => openPanel(() => focusRow(tokenOfField(f), true, CHECK_PHASES ? f : undefined))}
      onAskSave={() => openPanel(() => setSaveOpen(true))}
      onSaved={anySaved ? openSaved : undefined}
      focusRun={focusRun}
      panel={panel === 'form' || panel === 'saved' ? panel : departing}
      warm={CHECK_PHASES}
      why={why}
      onAsGroup={(g) => pickPerson(`${GROUP_PREFIX}${g}`, true)}
      onTryForm={playForm}
      onBlocked={DENIAL_REASONS ? openBlocked : undefined}
      onPickBlocked={DENIAL_REASONS ? (OPEN_AT_ONCE ? playRecent : fillBlocked) : undefined}
      onGrant={grantAccess}
      onPickIdentity={showPick}
      loaded={loaded}
      breakIn={breakIn}
      onReviewBreakIn={reviewBreakIn}
      onReplay={shutBeside}
      onEdit={editSignIn}
      editing={panelOpen}
      unrun={unrun}
      onRunWith={(p, field) => patch(p, field, true)}
      layout={target?.layout ?? layout}
      phaseView={target?.phaseView}
      phaseExtras={extras}
      lenses={lensesNode}
      show={SIMULATOR_FLOW ? (lens === 'focus' ? FLOW_SHOW : undefined) : SIMULATOR_SLIM && lens === 'focus' ? { ...resultShow, onSteps: () => setResultShow({ steps: true, brief: true }) } : undefined}
      flow={flowOn ? { body: flowBody, bodies: flowBodies, onBody: pickBody } : undefined}
      examples={examplesOffer}
      policy={comparePolicy}
    />
  )
  /* What the host draws in the canvas's place (spec 2.2, 2.3): Explore's example sign-ins, Aruna's door, This week. */
  const hostView =
    target?.host === 'cases' ? (
      <CaseShelf cases={CHECK_CASES} saved={savedSignIns} zones={zones} loadedId={ringCase} results={caseResults} reduced={reduced} onLoad={loadCase} onRun={playCase} />
    ) : target?.host === 'aruna-door' ? (
      <ArunaDoor
        chips={ARUNA_CHIPS}
        noticed={noticed}
        drafts={CHECK_CASES_ON && week ? week.rows : NO_DRAFTS}
        greeting={arunaGreeting(true)}
        panelOpen={panelOpen}
        reduced={reduced}
        onRunCase={playCase}
        onRunFacts={playFacts}
        onLeave={() => writeCheckPhase(2)}
        onOpenForm={() => openPanel(() => focusRow('person'))}
      />
    ) : target?.host === 'week' && week ? (
      <WeekView report={week} reduced={reduced} onRunFacts={playFacts} />
    ) : null
  return (
    <div className={`sit${onJarvis || (!!target && arunaOf(target)) ? ' is-jarvis' : ''}`} data-stage={panelStage}>
      {/* The builder's bar: where you are, and nothing else — the page's two
          ways in, Check access and Saved sign-ins, are the canvas's (owner,
          1 Oct 2026: "move these two buttons inside the canvas"). Named once
          (names.ts; "something related to access"). */}
      {/* While the run's layouts are compared (phase.ts): the Canvas switch with
          its two shelves, the reasoning behind each layout, the guided tour to
          come, and Jarvis's own button. Hidden with the pickers (owner, 5 Oct
          2026: "we showcase one view — hide the rest: the archive, favourites and
          the canvas type"; run-layout.ts `CANVAS_PICKER`): the bar is where you
          are, and the page is Focus. */}
      <BoardBarPlain
        title={ACCESS_CHECKS}
        onBack={SIMULATOR_SLIM ? () => (tryPage.mode === 'journey' || tryPage.touched.length > 0 ? setLeaveAsk(true) : goPolicies()) : undefined}
        actions={
          <>
            {CANVAS_OPTIONS && CANVAS_PICKER ? (
              <>
                <CanvasSwitch value={layout} onChange={setLayout} favourites={favourites} />
                {/* Focus has no button of its own (owner, 4 Oct 2026: Focus is the main view — the Canvas dropdown leads
                    to it, first on both shelves; v1 is archived, so no version switch); Aruna's way in stands on the
                    canvas, not here. */}
                {/* Reasoning and Guided tour · Soon are hidden for now (owner, 4 Oct 2026: "you can hide this as of
                    now … hide this as well, no need") — CanvasReasoning.tsx and GuidedTourSoon.tsx are kept. */}
              </>
            ) : null}
            {/* The three phases of Check access (check-phase.ts `CHECK_PHASES`, Design only), before the version words. */}
            {CHECK_PHASES && <PhaseSwitch />}
            {/* Steps · Brief · Map, the result's own toggles, in the head once a run has landed (`simulatorSlim`). */}
            {SIMULATOR_SLIM && !SIMULATOR_FLOW && CHECK_PHASES && tryPage.mode === 'journey' && shownView === 'answer' && (
              <ShowToggles
                value={{ map: lens === 'tree', ...resultShow }}
                onChange={(next) => {
                  if (next.map) return pickLens('tree')
                  setResultShow({ steps: next.steps, brief: next.brief })
                  if (lens !== 'focus') pickLens('focus')
                }}
              />
            )}
            {/* Phase · View · Version read as one run of fields, a hairline between each group (round 1, J1). */}
            {/* On Design the views are the page's own tabs instead, under the title row (SIMULATOR_TABS, below). */}
            {!SIMULATOR_TABS && (
              <>
                {CHECK_PHASES && PHASE_SWITCH && viewsFor(checkPhase).length > 0 && <span className="sit-bar__sep" aria-hidden />}
                {/* What the stage is about, in Explore and All in (check-view.ts): no count on any segment. */}
                {CHECK_PHASES && viewsFor(checkPhase).length > 0 && <ViewSwitch views={viewsFor(checkPhase)} value={checkView} onChange={pickView} />}
              </>
            )}
            {CHECK_PHASES && VERSION_ON_PAGE && target?.layout === 'focus2' && <span className="sit-bar__sep" aria-hidden />}
            {/* Shown under SHOWCASE too (owner, 20 Oct 2026: "give me the classic version of Check access, where we used
                to have the old version, the multiple-policy one, and the current v2 as a modern one based on the current
                product state"): the versions are his to present and switch between in the browser, so this one compare
                control is not gated on SHOWCASE, against the rule for A/B controls (phase.ts VERSION_SWITCH). Classic · v3
                since he withdrew v2 the same day ("Remove v2, no need, it's bad"). With the phases on, only while Focus
                is drawn: nothing else reads the version. */}
            {(!CHECK_PHASES || (VERSION_ON_PAGE && target?.layout === 'focus2')) && <CheckVersionSwitch />}
          </>
        }
      />
      {SIMULATOR_SLIM && (
        <Confirm
          open={leaveAsk}
          onClose={() => setLeaveAsk(false)}
          destructive={false}
          tone="info"
          title="Leave the sign-in simulator?"
          cancelLabel="Stay"
          confirmLabel="Leave"
          onConfirm={() => {
            setLeaveAsk(false)
            goPolicies()
          }}
        >
          This sign-in and its result are not kept. Next time you start from a new sign-in.
        </Confirm>
      )}
      {/* The Simulator's sections (owner, 7 Dec 2026: "make this part of the simulator, not an option"): Examples ·
          Result · Zones · Devices as page tabs under the title row, Design only. The view the stage draws is the one
          chosen, and every press goes through pickView, so the crossfade, the replay and the run's carry-over hold. */}
      {SIMULATOR_TABS && !SIMULATOR_SLIM && CHECK_PHASES && <SimulatorTabs views={viewsFor(checkPhase)} value={shownView} onChange={pickView} />}
      {/* The builder's region: the dotted ground under the canvas and the
          panel alike, the canvas in the middle track, the panel floating in
          the right one — a track closed to nothing while the panel is shut,
          so the canvas has the whole width. */}
      <div
        ref={bbRef}
        className={`bb sit__bb${anyPanel ? '' : ' is-insp-closed'}${gripping ? ' is-gripping' : ''}`}
        style={{ '--bb-insp': `${PANEL_GRIP ? panelW : wide ? PANEL_WIDE : PANEL_NARROW}px`, '--bb-z': zoom } as CSSProperties}
      >
        {PANEL_GRIP && anyPanel && (
          <div
            className="bb__grip"
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize the panel"
            aria-valuenow={panelW}
            aria-valuemin={PANEL_GRIP_MIN}
            aria-valuemax={PANEL_GRIP_MAX}
            tabIndex={0}
            onPointerDown={(e) => {
              gripDrag.current = { x: e.clientX, w: panelW, at: panelW }
              setGripping(true)
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const d = gripDrag.current
              if (!d) return
              d.at = clampPanel(d.w + (d.x - e.clientX))
              bbRef.current?.style.setProperty('--bb-insp', `${d.at}px`)
            }}
            onPointerUp={(e) => {
              const d = gripDrag.current
              gripDrag.current = null
              setGripping(false)
              e.currentTarget.releasePointerCapture(e.pointerId)
              if (d) setPanelW(d.at)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setPanelW((w) => clampPanel(w + 24))
              else if (e.key === 'ArrowRight') setPanelW((w) => clampPanel(w - 24))
              else return
              e.preventDefault()
            }}
          />
        )}
        <div className="sit__stage">
          {/* With the phases on (Design): one LayoutGroup over the stage, so a case's card and its ghost pill share one
              layoutId (views/PillMorph.tsx); the pill's lane is always there, and the host view or the canvas under it. */}
          {captionNode}
          {CHECK_PHASES ? (
            <LayoutGroup>
              <PillMorph caseId={morph} label={morphLabel} reduced={reduced} />
              {hostView ?? (oldDecides && movedTarget ? <OldPolicyStage names={movedTarget.saved.movedFrom ?? []} /> : journeyNode)}
            </LayoutGroup>
          ) : (
            journeyNode
          )}
          {/* Aruna's way in, on the canvas rather than the bar (owner, 4 Oct 2026: "remove it from the top bar and place
              it in a better way to have some more attraction"); the entrance opens from wherever it stands. Not drawn
              while the page shows one view (run-layout.ts `ARUNA_ENTRY`, 5 Oct 2026). */}
          {/* Examples · Result · Zones · Devices as the canvas's own small tools (rollout `simulatorSlim`, 7 Dec 2026). */}
          {SIMULATOR_FLOW && CHECK_PHASES && target?.host === 'cases' && tryPage.mode !== 'journey' && (
            <div className="sim-flow-back">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => pickView('answer')}>
                Back
              </Button>
            </div>
          )}
          {SIMULATOR_SLIM && !SIMULATOR_FLOW && CHECK_PHASES && tryPage.mode === 'journey' && <CanvasTools views={viewsFor(checkPhase)} value={shownView} onChange={pickView} />}
          {ARUNA_ENTRY && (
            <div className="sit-aruna-entry">
              <JarvisButton on={onJarvis} onPress={toggleJarvis} busy={jarvisPhase !== null} />
            </div>
          )}
        </div>
        <AnimatePresence initial={false}>
          {panelOpen && (
            <TryPanel
              key="panel"
              title={loaded?.name ?? ACCESS_CHECK}
              form={draft}
              rows={rows}
              issues={issues}
              boundaries={bounds}
              tips={tips}
              reduced={reduced}
              identities={tryPage.identities}
              onIdentities={pickIdentities}
              onPatch={patch}
              onRun={run}
              unrun={unrun}
              saved={savedSignIns}
              onUseSaved={trySaved}
              savedOpen={savedAt === 'panel'}
              onSavedOpen={(open) => setSavedAt(open ? 'panel' : null)}
              ran={ran}
              saveOpen={saveOpen}
              onSaveOpen={setSaveOpen}
              wide={wide}
              onToggleWidth={() => setWide((w) => !w)}
              onClose={() => closePanel(true)}
              onReset={resettable(tryPage, { appId: null }) ? resetCheck : undefined}
            />
          )}
          {/* The why and the attempts: one panel, keyed the same, its content swapped in place. */}
          {panel === 'why' && <WhyPanel key="side" reduced={reduced} slotRef={setWhySlot} slide={!swapped} />}
          {panel === 'break-in' && attempts && (
            <BreakInPanel
              key="side"
              result={attempts.result}
              appName={attempts.summary.appName}
              reduced={reduced}
              back={attemptsFrom === 'why'}
              slide={!swapped}
              wide={wide}
              onToggleWidth={() => setWide((w) => !w)}
              onClose={() => closePanel(true)}
              onBack={backToWhy}
              onPlay={playAttempt}
              onOpenRule={openAttempt}
              onFix={fixAttempt}
            />
          )}
          {/* The week's refused sign-ins, from the empty canvas's Blocked sign-ins: a panel in the form's slot, as Saved sign-ins is. */}
          {DENIAL_REASONS && panel === 'blocked' && (
            <BlockedPanel key="blocked" reduced={reduced} wide={wide} onToggleWidth={() => setWide((w) => !w)} onClose={() => closePanel(true)} picked={OPEN_AT_ONCE ? pickedBlocked : undefined} query={OPEN_AT_ONCE ? blockedQ : undefined} onQuery={OPEN_AT_ONCE ? setBlockedQ : undefined} onPick={OPEN_AT_ONCE ? playBlocked : fillBlocked} />
          )}
          {INSPECTOR && panel === 'inspect' && inspect && (
            <InspectPanel
              key="side"
              target={inspect.target}
              plan={inspect.plan}
              reduced={reduced}
              wide={wide}
              onToggleWidth={() => setWide((w) => !w)}
              onClose={() => closePanel(true)}
              onEdit={editInBuilder}
              see={inspect.see}
              onOpen={openInPanel}
              facts={CHECK_PHASES ? ranFacts : undefined}
              onRunWith={CHECK_PHASES ? (p, f) => patch(p, f, true) : undefined}
            />
          )}
          {panel === 'saved' && (
            <SavedPanel
              key="saved"
              saved={savedSignIns}
              reduced={reduced}
              wide={wide}
              onToggleWidth={() => setWide((w) => !w)}
              onClose={() => closePanel(true)}
              onPick={trySaved}
            />
          )}
        </AnimatePresence>
        {jarvisPhase && <JarvisTransition key={filmTake} phase={jarvisPhase} stage={jarvisCover} />}
      </div>
    </div>
  )
}
