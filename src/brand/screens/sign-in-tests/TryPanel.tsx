import { AnimatePresence, motion, useIsPresent } from 'motion/react'
import { PANEL_GRIP } from './panel-grip'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import {
  AppWindow,
  Lock,
  BookmarkPlus,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsLeftRight,
  ChevronsRightLeft,
  CalendarClock,
  Clock,
  Gauge,
  Globe,
  LayoutTemplate,
  MapPin,
  MonitorSmartphone,
  Network,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Users,
  UsersRound,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react'

import type { AccessDecision } from '../../data'
import { DecisionBadge } from '../../decision-badge'
import { FOCUSABLE } from '../../dialog-chrome'
import { placeLabel } from './network-places'
import { Badge, Button, Note, SearchBox, Tabs, TipDot } from '../../kit'
import { AppLogo } from '../../logos/AppLogo'
import { Face } from '../../faces'
import { Picker, type PickerOption } from '../../picker'
import type { SavedSignIn } from '../../saved-sign-ins'
import { useBrand } from '../../store'
import { AnchoredPopover } from '../testing/AnchoredPopover'
import type { Boundaries } from '../testing/boundaries'
import type { RowsRead } from '../testing/rows-read'
import type { FormField, FormIssue, SignInForm } from '../testing/sign-in-form'
import { GLOBAL_SCOPE, TOKEN_LABEL, appChoices, tokenDomId, tokenIssue, tokenName, tokenValue, type SentenceScope, type TokenId } from '../testing/sign-in-sentence'
import { SaveSignInPopover, SentenceTokenPanel } from '../testing/SignInSentence'
import { PANEL_ID, PANEL_SLIDE, factTokens, personPick, type IdentityValue } from './sign-in-card'
import { IdentityField } from './IdentityField'
import { IdentityFieldSingle } from './IdentityFieldSingle'
import { ValueMark } from './SignInCard'
/* The condition row's frame, worn by the fact rows: the board may not have
   loaded it yet. */
import '../condition-popover.css'
import { MULTI_IDENTITY, SAVED_SIGN_INS } from './phase'
import { CHECK_PHASES } from './check-phase'
import { PROFILE_KIND, type ProfileKind } from '../../condition-trim'
import { conditionName, conditionType, memberGroupIds } from '../../data'
import { shows } from '../../rollout'
import { conditionIcon, profileKindIcon } from '../board/tones'
import { userAttr } from '../simulate'
import { AttrRow } from '../testing/SignInFields'
import type { AttrRead } from '../testing/rows-read'
import { ConditionMenu } from '../ConditionPopover'
import { ChoiceList } from '../testing/SignInSentence'
import { todayIn } from '../testing/sign-in-form'
import { ON_DEMAND, nowIn } from './sign-in-card'
import { addCondition, attrOfRow, pickedZone, profileSample, removeCondition, rulePreset, shownConditions, zonePick } from './condition-picks'
import type { Rule } from '../../data'
import { appPolicyOf } from '../testing/zone-check'
import { TryIfConditions } from './try-if'
import { FillFromRule } from './try-cond-fill'
import { TryCondPick } from './try-cond-pick'
import { TryCondRows } from './try-cond-rows'
import { SHOWCASE } from '../../showcase'
import { TryCondDirect, type CondLook } from './try-cond-direct'
import { TRY_COND_ALL } from './try-if-host'

/* -----------------------------------------------------------------------------
   The sign-in, as the policy builder's right-hand panel (TESTING-V4 §14.2).

     ┌ Check access ─────────────────────── >< ┐
     │ 👥 Identity                              │
     │ │ [MI Maya Iyer ×] [FI Finance ×]      ▾ │
     │ │                                        │
     │ ▭ Application                            │
     │ │ [GitHub Enterprise ▾]                  │
     │ ⌖ Sign-in conditions                     │
     │ │ [🌐 Network ⓘ | Office network ▾]      │
     │ │ [🖥 Device  ⓘ | Windows 11 laptop ▾]   │
     ├──────────────────────────────────────────┤
     │                                  [▶ Run] │
     └──────────────────────────────────────────┘

   Entra's What If, in order (owner, 1 Oct 2026): Identity — users and
   groups in one field, several at once (owner, 5 Oct 2026; IdentityField.tsx),
   each pick a run of its own when Run is pressed — then Application, then
   Sign-in conditions (it was "Where and on what"). Saved sign-ins, and with
   them Use a saved sign-in and Save sign-in, are a later phase (phase.ts).

   The rule Inspector's own chrome and grammar, so the page reads as the
   builder used for tests: the floating card (`.bb__insp`), its header row,
   the scrolling body and the sticky foot; each section a heading with its
   mark, and what answers it indented against a guide rule (`.bb__sec`);
   Person and Application are the Then section's field shape, a Picker the
   panel's width (`.bb__thenfield`) — the heading names it, so no label over
   it says the same word again; each fact is a condition row's frame
   (`.cp__stack`): what is stated on the left, its value on the right, which
   opens the same panel a sentence token opens (SentenceTokenPanel), so the
   controls that state a fact are the ones every testing surface uses.

   Only the facts the chosen application's rules read are asked, each already
   filled in (sign-in-card.ts, `withDefaults`), each with a TipDot naming the
   policy and rules that read it. They slide in, 60 ms apart, as the
   application is chosen (motion; drawn at once under reduced motion).

   Run is the page's one orange button, in the foot where the Inspector keeps
   Save rule. Never disabled: pressed with a person or an application missing,
   that row says why under it and takes the focus. Save sign-in, secondary,
   joins it once there is a run to save. Only Run runs (owner, 2 Oct 2026): a
   change waits for it, and while the form differs from the run on the
   canvas the foot says so in Save sign-in's place — that saves the run on
   the canvas, which is no longer what the form says.

   Shut until it is asked for (owner, 30 Sep: "the right side thing is very
   permanent"): the bar's Try a sign-in, the person node, Choose a person and
   Add open it; Run, a saved sign-in, its X and Escape shut it. It slides in
   from its edge and out again by motion props (`.bb__insp`'s own CSS
   animation is off for it, sign-in-tests.css), under AnimatePresence in the
   page; on its way out it is inert, so nothing in it takes the focus or a
   press. Its width is the track's, held while the track closes under it.
   Reduced motion: there, and gone, at once.

   The panel only draws; the page (SignInTests.tsx) owns the sign-in and what
   Run and a change do.

   The same panel inside a policy, the builder's Check access (owner, 1 Oct
   2026; board/PolicyCheck.tsx owns it there): `scope` limits it to the
   policy — its applications only, every one "As if on" for a draft with
   none, its people first — and Use a saved sign-in lists that policy's
   saved sign-ins, the row left out where there are none.
   -------------------------------------------------------------------------- */

export interface TryPanelProps {
  /** "Sign-in", or the saved sign-in's name while one is loaded and unchanged. */
  title: string
  form: SignInForm
  rows: RowsRead
  /** What stops a run, under its row. */
  issues: readonly FormIssue[]
  boundaries: Boundaries
  /** What reads each fact (sign-in-card.ts `tokenTips`). */
  tips: Partial<Record<TokenId, string>>
  /** Design only (`conditionsOnDemand`): the rules Add condition offers as presets. Absent, the application's live policy's. */
  rules?: readonly Rule[]
  reduced: boolean
  /** The Identity field's picks, in the order chosen: a person's id, or `group:<id>` (5 Oct 2026). */
  identities: readonly IdentityValue[]
  onIdentities: (next: readonly IdentityValue[]) => void
  onPatch: (p: Partial<SignInForm>, field: FormField) => void
  onRun: () => void
  /** The form has changes the run on the canvas has not checked: said beside Run. */
  unrun?: boolean
  saved: readonly SavedSignIn[]
  onUseSaved: (s: SavedSignIn) => void
  /** The Saved sign-ins picker, opened from the panel's own row. */
  savedOpen: boolean
  onSavedOpen: (open: boolean) => void
  /** The run on the canvas, for Save sign-in: null before the first run of the visit. */
  ran: { form: SignInForm; shown: AccessDecision | null } | null
  saveOpen: boolean
  onSaveOpen: (open: boolean) => void
  /** The panel at its full width, and the way to change that (the Inspector's ><). Absent (the builder's basic Check
      access, board/CheckBasicPanel.tsx): no width button. */
  wide?: boolean
  onToggleWidth?: () => void
  /** The X: the panel shuts (the page's Escape does the same). */
  onClose: () => void
  /** Test sign-in's Phase pick (board/test-phase.ts), for Additional conditions' Phase 1. Absent on other pages. */
  condPhase?: 1 | 2
  /** Reset: the form back as a visit finds it. Absent while there is nothing to take away, and the press goes. */
  onReset?: () => void
  /* Who and what may be chosen. The page's: everybody, every application.
     A policy's, in the builder's Check access (`boardScope`): its
     applications only — every one "As if on" for a draft with none — and
     its people first, under In this policy. */
  scope?: SentenceScope
  /** The builder's basic Check access (board/CheckBasicPanel.tsx): after Run, the result takes the body's and the foot's
      place in the same panel. Absent everywhere else. */
  result?: { body: ReactNode; foot: ReactNode }
  /** The builder's Test sign-in (Design only, owner 7 Dec 2026): no Application section, since every application on
      the policy carries the same rules. The section comes back only to show what stops a run. */
  /** The policy's applications, fixed (Test sign-in in the builder, Design only): every one carries the same rules, so the
      Application field shows them all, disabled, instead of a choice. 'all' for the default policy. */
  appsFixed?: readonly string[] | 'all'
  /** Test sign-in's looks (board/test-panel-look.ts, Design only): after a run the form folds into a summary of the
      sign-in (`look`), Change opens it again in place, and what the run said (`below`: the loader or the result) sits
      under it. The foot is `foot` while folded, the form's own (Run) while open. */
  stack?: { look: 'list'; open: boolean; onToggle: () => void; below: ReactNode; foot: ReactNode }
  /** Beside the panel's title: the Panel look dropdown. */
  barExtra?: ReactNode
}

/** The panel's slide, in and out: every panel of the page's (sign-in-card.ts). */
const SLIDE = PANEL_SLIDE

/** Design only (CHECK_PHASES): what a fact row hears when the page aims an already open popover at one of its fields
 *  (SignInTests `focusRow`); the field is the row button's `data-aim`. */
export const AIM_EVENT = 'chk-aim'

/** Design only: the gap kept between a fact's popover and the panel's foot, so Run stays in view under it (px). */
const FOOT_GAP = 8
/** Design only: the shortest a fact's popover is cut to, however near the foot its row stands (px). */
const POP_FLOOR = 160

/** Popover widths for each fact's panel, in px: the sentence's own. */
const FACT_WIDTH: Partial<Record<TokenId, number>> = { from: 360, device: 340, when: 360, risk: 360 }

/** What each fact row names on its left, and its mark. */
const FACT: Partial<Record<TokenId, { label: string; icon: LucideIcon }>> = {
  from: { label: 'Network', icon: Globe },
  device: { label: 'Device', icon: MonitorSmartphone },
  when: { label: 'Time', icon: Clock },
  risk: { label: 'Risk score', icon: Gauge },
}

/* Design only (rollout `signInConditions`, 7 Dec 2026): the conditions follow the builder's If menu (condition-trim.ts),
   in its words, marks and order. Network zone; the Device row named by the profile kind its rules check, with the
   Trusted device step-up's risk score inside it rather than a row of its own (the menu has no risk score); Sign-in
   time; then one row per attribute a rule reads. The words come from the catalogue, so the two cannot drift. */
const CONDITIONS: boolean = shows('signInConditions')
/** Design only (appsFixedNote): a note under the fixed Applications field says it is view only, and why. */
const APPS_FIXED_NOTE: boolean = shows('appsFixedNote')
/** Design only (rollout `formNote`): one note for the whole form, its words following what is stated; Additional
    conditions wears a sliders mark. */
const FORM_NOTE: boolean = shows('formNote')
/** Design only (summaryGroups): the Sign-in summary says which groups the person is in, under Person. */
const SUMMARY_GROUPS: boolean = shows('summaryGroups')
/** Design only (summaryGroupPills): the person's groups on the name's line, as pills (two, then "+N"). */
const SUMMARY_GROUP_PILLS: boolean = shows('summaryGroupPills')
/** Design only (tryIfConditions): Sign-in conditions are the builder's If part (try-if.tsx), not the from-a-rule form. */
const TRY_IF_CONDITIONS: boolean = shows('tryIfConditions')
/* Design only (`tryConditionsPick`): pick a zone or profile, or type an IP or describe a device; Fill from a rule in the head. */
const TRY_COND_PICK: boolean = shows('tryConditionsPick')
const TRY_COND_ROWS: boolean = TRY_COND_ALL && shows('tryCondRows')
/* Rows, Direct or Direct + fill, picked in the section's head (Design only, `tryCondLooks`). */
const TRY_COND_LOOKS = shows('tryCondLooks')
const LOOK_KEY = 'idp.try-cond-look'
/* Design only (`tryCondQuickAdd`): version 2, empty first, with a Quick add of the policy's zones and profiles. */
const TRY_COND_QUICK = shows('tryCondQuickAdd')
const LOOKS: { value: CondLook; label: string }[] = [
  ...(TRY_COND_QUICK ? [{ value: 'quick' as const, label: 'Quick add' }] : []),
  { value: 'direct', label: 'Direct' },
  { value: 'fill', label: 'Direct + fill' },
  { value: 'rows', label: 'Rows' },
]
function readLook(): CondLook {
  try {
    const v = localStorage.getItem(LOOK_KEY)
    return LOOKS.some((l) => l.value === v) ? (v as CondLook) : 'direct'
  } catch {
    return 'direct'
  }
}
function CondLookPick({ value, onChange }: { value: CondLook; onChange: (v: CondLook) => void }) {
  return <Picker label="Conditions look" prefix="Look" size="sm" value={value} options={LOOKS} onChange={(v) => onChange(v as CondLook)} />
}
/* Design only (`summaryStatedOnly`): the Sign-in summary shows the person (their groups under the name), the application,
   and only the conditions the test states. */
const SUMMARY_STATED: boolean = shows('summaryStatedOnly')
/** Design only (rollout `summaryStack`): Person and Application, then every condition stated, folded, one value a row. */
const SUMMARY_STACK: boolean = shows('summaryStack')

const MENU_FACT: Partial<Record<TokenId, { label: string; icon: LucideIcon }>> = {
  from: { label: conditionType('zone').label, icon: conditionIcon('zone', 'Library') },
  when: { label: conditionType('schedule').label, icon: CalendarClock },
}

/** The Device row's name and mark: the one profile kind its rules check, else the catalogue's "Device". */
function deviceFact(kinds: ReadonlySet<ProfileKind> | undefined): { label: string; icon: LucideIcon } {
  const only = kinds && kinds.size === 1 ? [...kinds][0] : undefined
  return only ? { label: PROFILE_KIND[only].label, icon: profileKindIcon(only) ?? MonitorSmartphone } : { label: 'Device', icon: MonitorSmartphone }
}

function factOf(token: TokenId, rows: RowsRead): { label: string; icon: LucideIcon } {
  if (CONDITIONS && token === 'device') return deviceFact(rows.kinds)
  return (CONDITIONS ? MENU_FACT[token] : undefined) ?? FACT[token] ?? { label: TOKEN_LABEL[token], icon: Globe }
}

export function TryPanel(props: TryPanelProps) {
  const { title, form, rows, issues, boundaries, tips, reduced, identities, onIdentities, onPatch, onRun, saved, onUseSaved, savedOpen, onSavedOpen } = props
  const { ran, saveOpen, onSaveOpen, wide = false, onToggleWidth, onClose, onReset, scope = GLOBAL_SCOPE, unrun = false, result, appsFixed, stack, barExtra } = props
  const [savedLook, setCondLookState] = useState<CondLook>(readLook)
  /* Picked (owner, 9 Dec 2026: "keep Direct + fill"). The showcase pins it and hides the picker; flipping SHOWCASE
     gives the picker and the saved look back. */
  const condLook: CondLook = SHOWCASE ? (TRY_COND_QUICK ? 'quick' : 'fill') : savedLook
  const setCondLook = (v: CondLook) => {
    setCondLookState(v)
    try {
      localStorage.setItem(LOOK_KEY, v)
    } catch {
      /* storage off: the pick lasts for this visit */
    }
  }
  /* On its way out (AnimatePresence): inert, so it keeps no focus and takes no press. */
  const present = useIsPresent()
  const { users, groups, apps } = useBrand()
  const savedRow = useRef<HTMLButtonElement | null>(null)
  const saveAnchor = useRef<HTMLSpanElement | null>(null)
  const heading = useId()
  /* Test sign-in's list look: the sign-in that ran, read back, folded until asked for. */
  /* The sign-in shows by default after a run (owner, 7 Dec 2026: "this is the default view"). */
  const [detailsOpen, setDetailsOpen] = useState(true)

  const audience = scope.audience ?? null
  const appOptions = useMemo<PickerOption[]>(() => {
    const { options, heading: asIf } = appChoices(scope, apps)
    return options.map((o) => ({ ...o, art: <AppLogo appId={o.value} name={o.label} size={16} />, ...(asIf ? { group: asIf } : null) }))
  }, [scope, apps])
  /* No saved sign-in to offer (a policy's applications have none): no row that opens an empty list. */
  const anySaved = saved.some((s) => !s.generated)
  const personIssue = tokenIssue('person', issues)
  /* The one pick, as the single field reads it: a person, or the member a group stands for and the group. */
  const held = identities[0] ? personPick(identities[0], users) : { personId: null, asGroup: null }
  const appIssue = tokenIssue('app', issues)
  /* Design only: the risk score rides inside the Device row whenever both are asked (`withRisk`). */
  const mergeRisk = CONDITIONS && factTokens(form, rows).includes('device')
  const facts = factTokens(form, rows).filter((t) => !(mergeRisk && t === 'risk'))
  const attrs = CONDITIONS && form.appId ? (rows.attrs ?? []) : []
  const withRisk = mergeRisk && rows.rows.has('risk')
  const condProps = { form, rows, issues, boundaries, tips, scope, reduced, rules: props.rules, onPatch }

  /* The facts as last drawn: one not among them is arriving, and slides in
     after those arriving before it. */
  const drawn = useRef<readonly TokenId[]>(facts)
  const arriving = facts.filter((t) => !drawn.current.includes(t))
  useEffect(() => {
    drawn.current = facts
  })

  const formBody = (
    <>
        {/* A saved sign-in is a template for the form: loading one fills it
            and runs. A later phase (phase.ts): left out until then. */}
        {SAVED_SIGN_INS && anySaved && (
          <>
            <button
              ref={savedRow}
              type="button"
              className={`sit-panel__saved${savedOpen ? ' is-on' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={savedOpen}
              onClick={() => onSavedOpen(!savedOpen)}
            >
              <LayoutTemplate size={14} strokeWidth={2} aria-hidden />
              <span>Use a saved sign-in</span>
              <ChevronRight size={14} strokeWidth={2} aria-hidden />
            </button>
            <SavedPicker
              anchor={savedRow}
              open={savedOpen}
              saved={saved}
              align="start"
              onClose={() => {
                onSavedOpen(false)
                savedRow.current?.focus()
              }}
              onPick={(s) => {
                onSavedOpen(false)
                onUseSaved(s)
              }}
            />
          </>
        )}

        {FORM_NOTE && ON_DEMAND && TRY_COND_ALL && <FormNote personChosen={!!form.personId} conditions={(form.added?.length ?? 0) > 0} />}
        <PanelSection id="identity" title="Identity" icon={Users}>
          {MULTI_IDENTITY ? (
            <IdentityField
              users={users}
              groups={groups}
              values={identities}
              audience={audience}
              domId={tokenDomId(PANEL_ID, 'person')}
              error={personIssue && <RowError text={personIssue} />}
              onChange={onIdentities}
            />
          ) : (
            <IdentityFieldSingle
              users={users}
              groups={groups}
              personId={held.personId}
              asGroup={held.asGroup}
              audience={audience}
              domId={tokenDomId(PANEL_ID, 'person')}
              error={personIssue && <RowError text={personIssue} />}
              onPick={(value) => onIdentities([value])}
            />
          )}
        </PanelSection>

        <PanelSection id="app" title={appsFixed && appsFixed !== 'all' && appsFixed.length > 1 ? 'Applications' : 'Application'} icon={AppWindow}>
          <div className="bb__thenfield" id={tokenDomId(PANEL_ID, 'app')}>
            {appsFixed && !appIssue ? (
              /* Disabled, in the picker's own trigger: the field is still a field, only the choosing is off. */
              <div className="bx-picker is-fill">
                <div className="bx-picker__trigger bx-picker__trigger--sm sit-appsfixed" role="group" aria-disabled="true" aria-label="Applications this policy is on">
                  {appsFixed === 'all' ? (
                    <span className="sit-appsfixed__app">All applications</span>
                  ) : (
                    appsFixed.map((id) => {
                      const name = apps.find((a) => a.id === id)?.name ?? id
                      return (
                        <span key={id} className="sit-appsfixed__app">
                          <AppLogo appId={id} name={name} size={16} />
                          <span>{name}</span>
                        </span>
                      )
                    })
                  )}
                </div>
              </div>
            ) : (
            <Picker
              label="Application"
              width="fill"
              value={form.appId}
              options={appOptions}
              onChange={(v) => onPatch({ appId: v }, 'app')}
              placeholder="Choose an application"
              searchable
              noun="applications"
              listClassName="sit-picklist"
              invalid={!!appIssue}
            />
            )}
            {appIssue && <RowError text={appIssue} />}
            {APPS_FIXED_NOTE && appsFixed && !appIssue && (
              <p className="sit-appsfixed__note">
                <Lock size={12} strokeWidth={2} aria-hidden />
                View only. Set by the {appsFixed !== 'all' && appsFixed.length > 1 ? 'applications' : 'application'} this policy is on.
              </p>
            )}
          </div>
        </PanelSection>

        {ON_DEMAND ? (
          <PanelSection id="where" title={TRY_COND_ALL ? 'Additional conditions' : 'Sign-in conditions'} icon={FORM_NOTE && TRY_COND_ALL ? SlidersHorizontal : MapPin} aside={TRY_COND_LOOKS && TRY_COND_ROWS ? SHOWCASE ? undefined : <CondLookPick value={condLook} onChange={setCondLook} /> : TRY_COND_ALL ? undefined : TRY_COND_PICK ? <FillFromRule rules={props.rules} onPatch={onPatch} /> : undefined}>
            {TRY_COND_LOOKS && TRY_COND_ROWS && condLook !== 'rows' ? (
              <TryCondDirect key={condLook} look={condLook} rows={rows} rules={props.rules} form={form} onPatch={onPatch} phase={props.condPhase} />
            ) : TRY_COND_ROWS ? (
              /* Design only (`tryCondRows`): the If part's rows, no operator, several values each. */
              <TryCondRows rules={props.rules} form={form} onPatch={onPatch} />
            ) : TRY_COND_ALL || TRY_COND_PICK ? (
              <TryCondPick {...condProps} />
            ) : TRY_IF_CONDITIONS ? (
              /* Design only (`tryIfConditions`): the builder's own If part, its value menus offering the policy's own. */
              <TryIfConditions rules={props.rules} form={form} onPatch={onPatch} />
            ) : (
              <OnDemandConditions rules={props.rules} form={form} rows={rows} issues={issues} boundaries={boundaries} tips={tips} scope={scope} reduced={reduced} onPatch={onPatch} />
            )}
          </PanelSection>
        ) : facts.length + attrs.length > 0 && (
          <PanelSection id="where" title="Sign-in conditions" icon={MapPin}>
            <div className={CONDITIONS ? 'sit-facts is-menu' : 'sit-facts'}>
              {facts.map((t) => {
                const at = arriving.indexOf(t)
                return (
                  <motion.div
                    key={t}
                    className="sit-fact"
                    initial={!reduced && at >= 0 ? { opacity: 0, y: -6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: [0.2, 0, 0, 1], delay: Math.max(0, at) * 0.06 }}
                  >
                    <FactRow token={t} form={form} rows={rows} issues={issues} boundaries={boundaries} tip={tips[t]} scope={scope} onPatch={onPatch} withRisk={t === 'device' && withRisk} />
                  </motion.div>
                )
              })}
              {attrs.map((a) => (
                <div key={`${a.typeId}:${a.key}`} className="sit-fact">
                  <AttrFactRow attr={a} form={form} onPatch={onPatch} />
                </div>
              ))}
            </div>
          </PanelSection>
        )}
    </>
  )
  const formFoot = (
      <div className="bb__inspfoot sit-panel__foot">
        {/* Quiet, at the far end from Run: Run stays the panel's one orange press. */}
        {onReset && (
          <span className="sit-panel__reset">
            <Button variant="ghost" size="sm" icon={RotateCcw} onClick={onReset}>
              Reset
            </Button>
          </span>
        )}
        {SAVED_SIGN_INS && ran && !unrun && (
          <>
            <span ref={saveAnchor} className="sit-panel__savewrap">
              <button
                type="button"
                className={`bx-btn bx-btn--neutral bx-btn--sm${saveOpen ? ' is-on' : ''}`}
                aria-haspopup="dialog"
                aria-expanded={saveOpen}
                onClick={() => onSaveOpen(!saveOpen)}
              >
                <BookmarkPlus size={13} strokeWidth={2} aria-hidden />
                Save sign-in
              </button>
            </span>
            <SaveSignInPopover
              anchor={saveAnchor}
              open={saveOpen}
              onClose={() => {
                onSaveOpen(false)
                saveAnchor.current?.querySelector<HTMLElement>('button')?.focus()
              }}
              form={ran.form}
              shown={ran.shown}
            />
          </>
        )}
        <Button variant="brand" size="sm" icon={Play} keys="Control+Enter Meta+Enter" onClick={onRun}>
          Run
        </Button>
      </div>
  )

  return (
    <motion.aside
      className="bb__insp sit-panel"
      aria-labelledby={heading}
      inert={!present || undefined}
      initial={reduced ? false : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: 24 }}
      transition={SLIDE}
    >
      <div className="bb__inspbar is-rule">
        <h2 id={heading} className="sit-panel__title" title={title}>
          {title}
        </h2>
        {barExtra}
        {onToggleWidth && !PANEL_GRIP && (
          <button
            type="button"
            className="bb__act"
            aria-label={wide ? 'Narrow the panel' : 'Widen the panel'}
            title={wide ? 'Narrow' : 'Widen'}
            onClick={onToggleWidth}
          >
            {wide ? <ChevronsRightLeft size={14} strokeWidth={2} /> : <ChevronsLeftRight size={14} strokeWidth={2} />}
          </button>
        )}
        <button type="button" className="bb__act" aria-label="Close the panel" title="Close" onClick={onClose}>
          <X size={15} strokeWidth={2} />
        </button>
      </div>

      {result ? (
        <>
          {result.body}
          {result.foot}
        </>
      ) : stack && stack.open ? (
        /* Change sign-in: the form alone, nothing of the last run under it (owner, 7 Dec 2026). Run, Escape or the
           panel's own close take it back. */
        <>
          <div className="bb__inspbody">{formBody}</div>
          {formFoot}
        </>
      ) : stack ? (
        <>
          <div className={`bb__inspbody sit-stack is-${stack.look}`}>
            {/* Two parts, each its own (owner, 7 Dec 2026): the sign-in that ran, then the result. The sign-in's heading is
                a dropdown: folded, one quiet line says who and where; open, the whole sign-in reads back, read-only, with
                Change sign-in, which goes to the form. */}
            <section className={`sit-part is-signin is-foldcard${detailsOpen ? ' is-open' : ''}`} aria-labelledby="sit-part-signin">
              <h3 id="sit-part-signin" className="sit-part__head">
                <button type="button" className="sit-part__fold" aria-expanded={detailsOpen} aria-controls="sit-part-details" onClick={() => setDetailsOpen((o) => !o)}>
                  <span>Sign-in</span>
                  {!detailsOpen && <SignInPeek form={form} rows={rows} asGroup={held.asGroup} />}
                  <motion.span className="sit-part__chev" aria-hidden animate={{ rotate: detailsOpen ? 180 : 0 }} transition={reduced ? { duration: 0 } : { duration: 0.18, ease: [0.2, 0, 0, 1] }}>
                    <ChevronDown size={14} strokeWidth={2} />
                  </motion.span>
                </button>
              </h3>
              <div id="sit-part-details">
                <AnimatePresence initial={false}>
                  {detailsOpen && (
                    <motion.div
                      key="details"
                      className="sit-part__details"
                      initial={reduced ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={reduced ? { height: 0, opacity: 0, transition: { duration: 0 } } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
                    >
                      <div className="sit-part__card">
                        <SignInSummary form={form} rows={rows} facts={facts} attrs={attrs} withRisk={withRisk} asGroup={held.asGroup} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </section>
            <section className="sit-part is-result" aria-labelledby="sit-part-result">
              <h3 id="sit-part-result" className="sit-part__label">Result</h3>
              <div className="sit-stack__below">{stack.below}</div>
            </section>
          </div>
          {stack.foot}
        </>
      ) : (
        <>
          <div className="bb__inspbody">{formBody}</div>
          {formFoot}
        </>
      )}
    </motion.aside>
  )
}

/* The sign-in that ran, read back (Test sign-in's list look, Design only): one fact a line: who, where, then each
   condition the rules compare. Read-only; Change sign-in, under it, goes to the form. */
function SignInSummary({
  form,
  rows,
  facts,
  attrs,
  withRisk,
  asGroup,
}: {
  form: SignInForm
  rows: RowsRead
  facts: readonly TokenId[]
  attrs: readonly AttrRead[]
  withRisk: boolean
  asGroup: string | null
}) {
  const { users, apps, zones, groups } = useBrand()
  const [more, setMore] = useState(false)
  const ctx = { people: users, apps, zones, rows }
  const person = tokenValue('person', form, ctx)
  const app = tokenValue('app', form, ctx)
  const group = asGroup ? groups.find((g) => g.id === asGroup)?.name ?? null : null
  const member = SUMMARY_GROUPS && form.personId ? users.find((u) => u.id === form.personId) : undefined
  const memberOf = member ? memberGroupIds(member).map((g) => groups.find((x) => x.id === g)?.name ?? 'A deleted group') : []
  const all = [
    ...facts.map((t) => {
      const own =
        t === 'from' && (form.alsoAddresses?.length || form.alsoPlaces?.length)
          ? severalNetworks(form)
          : t === 'device' && form.alsoDevices?.length
            ? { text: [form.deviceName ?? 'Device 1', ...form.alsoDevices.map((d) => d.name)].join(', '), unset: false }
            : tokenValue(t, form, ctx)
      const risk = t === 'device' && withRisk ? form.risk.trim() : ''
      return { key: t, label: FACT[t]?.label ?? TOKEN_LABEL[t], icon: FACT[t]?.icon ?? Globe, text: risk && !own.unset ? `${own.text} · Risk ${risk}` : own.text, unset: own.unset }
    }),
    ...attrs.map((a) => {
      const stated = form.attributes?.[a.key]?.trim() ?? ''
      return { key: `${a.typeId}:${a.key}`, label: conditionName(a), icon: conditionIcon(a.typeId, 'Attributes'), text: stated || 'Not stated', unset: !stated }
    }),
  ]
  const items = SUMMARY_STATED ? all.filter((i) => !i.unset) : all
  /* Every condition stated, each value its own row with its own mark (owner, 10 Dec 2026: "add icons in every IP or
     range… make things stack one by one in a row… by default only show person and application"). */
  type Val = { key: string; text: string; icon: LucideIcon }
  const addrs = [form.address, ...(form.alsoAddresses ?? [])].map((a) => a.trim()).filter(Boolean)
  const placesStated = [form.place, ...(form.alsoPlaces ?? [])].filter((p) => p.kind !== 'from-address')
  const whole = form.wholeRanges ?? []
  const ranged = form.addressRanges ?? {}
  const devNames = [form.deviceName ?? 'Device 1', ...(form.alsoDevices ?? []).map((d) => d.name)]
  const stack: { key: string; label: string; icon: LucideIcon; values: Val[] }[] = SUMMARY_STACK
    ? items.flatMap((i) => {
        if (i.key === 'from' && (addrs.length > 0 || placesStated.length > 0)) {
          return [
            ...(addrs.length > 0
              ? [{ key: 'ips', label: 'IP addresses', icon: Globe, values: addrs.map((a) => ({ key: a, text: whole.includes(a) && ranged[a] ? ranged[a] : a, icon: ranged[a] ? Network : Globe })) }]
              : []),
            ...(placesStated.length > 0
              ? [{ key: 'places', label: 'Locations', icon: MapPin, values: placesStated.map((p, n) => ({ key: `${n}`, text: placeLabel(p), icon: MapPin })) }]
              : []),
          ]
        }
        if (i.key === 'device' && !i.unset) {
          const risk = withRisk ? form.risk.trim() : ''
          return [{ key: 'device', label: devNames.length > 1 ? 'Devices' : 'Device', icon: MonitorSmartphone, values: [...devNames.map((d, n) => ({ key: `${n}`, text: d, icon: MonitorSmartphone })), ...(risk ? [{ key: 'risk', text: `Risk ${risk}`, icon: Gauge }] : [])] }]
        }
        return [{ key: i.key, label: i.label, icon: i.icon, values: [{ key: i.key, text: i.text, icon: i.icon }] }]
      })
    : []
  if (SUMMARY_STACK) {
    return (
      <>
        <dl className="sit-sum__rows">
          <div className="sit-sum__row">
            <dt>
              <Users size={14} strokeWidth={1.9} aria-hidden />
              Person
            </dt>
            <dd>
              {person.unset ? null : <Face kind="user" name={person.text} size="sm" decorative />}
              <span className="sit-sum__line">
                <span className="sit-sum__text">{person.text}</span>
                {member && (
                  <span className="sit-sum__member">
                    <span className="sit-sum__memberlabel">{memberOf.length > 0 ? 'Member of' : 'In no group'}</span>
                    {memberOf.length > 0 && (
                      <span className="sit-sum__pills" title={memberOf.join(', ')}>
                        {memberOf.slice(0, 2).map((g) => (
                          <Badge key={g}>{g}</Badge>
                        ))}
                        {memberOf.length > 2 && <Badge>{`+${memberOf.length - 2}`}</Badge>}
                      </span>
                    )}
                  </span>
                )}
              </span>
              {group && <span className="sit-sum__as">{`as ${group}`}</span>}
            </dd>
          </div>
          <div className="sit-sum__row">
            <dt>
              <AppWindow size={14} strokeWidth={1.9} aria-hidden />
              Application
            </dt>
            <dd>
              {app.unset || !form.appId ? null : <AppLogo appId={form.appId} name={app.text} size={16} />}
              <span className="sit-sum__text">{app.text}</span>
            </dd>
          </div>
        </dl>
        {stack.length > 0 && (
          <div className={`sit-sum__more${more ? ' is-open' : ''}`}>
            <button type="button" className="sit-sum__moretoggle" aria-expanded={more} onClick={() => setMore((m) => !m)}>
              <SlidersHorizontal size={14} strokeWidth={1.9} aria-hidden />
              Additional conditions
              {more ? <ChevronUp size={14} strokeWidth={2} className="sit-sum__morechev" aria-hidden /> : <ChevronDown size={14} strokeWidth={2} className="sit-sum__morechev" aria-hidden />}
            </button>
            {more && (
              <div className="sit-sum__groups">
                {stack.map((g) => (
                  <section key={g.key} className="sit-sum__group" aria-label={g.label}>
                    <h4 className="sit-sum__ghead">{g.label}</h4>
                    <ul className="sit-sum__vals">
                      {g.values.map((v) => (
                        <li key={v.key} className="sit-sum__val" title={v.text}>
                          <v.icon size={14} strokeWidth={1.9} aria-hidden />
                          <span>{v.text}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}
      </>
    )
  }
  return (
    <dl className="sit-sum__rows">
      <div className="sit-sum__row">
        <dt>
          <Users size={14} strokeWidth={1.9} aria-hidden />
          Person
        </dt>
        <dd>
          {person.unset ? null : <Face kind="user" name={person.text} size="sm" decorative />}
          {SUMMARY_STATED && member && SUMMARY_GROUP_PILLS ? (
            /* The groups under the name, said as Identity says them (owner, 9 Dec 2026: "hard to understand… move it
               under the name for scale"): "Member of", two pills, then +N. */
            <span className="sit-sum__line">
              <span className="sit-sum__text">{person.text}</span>
              <span className="sit-sum__member">
                <span className="sit-sum__memberlabel">{memberOf.length > 0 ? 'Member of' : 'In no group'}</span>
                {memberOf.length > 0 && (
                  <span className="sit-sum__pills" title={memberOf.join(', ')}>
                    {memberOf.slice(0, 2).map((g) => (
                      <Badge key={g}>{g}</Badge>
                    ))}
                    {memberOf.length > 2 && <Badge>{`+${memberOf.length - 2}`}</Badge>}
                  </span>
                )}
              </span>
            </span>
          ) : SUMMARY_STATED && member ? (
            <span className="sit-sum__who">
              <span className="sit-sum__text">{person.text}</span>
              <span className="sit-sum__groups" title={memberOf.join(', ')}>
                {memberOf.length ? memberOf.join(', ') : 'In no group'}
              </span>
            </span>
          ) : (
            <span className="sit-sum__text">{person.text}</span>
          )}
          {group && <span className="sit-sum__as">{`as ${group}`}</span>}
        </dd>
      </div>
      {member && !SUMMARY_STATED && (
        <div className={`sit-sum__row${memberOf.length ? '' : ' is-unset'}`}>
          <dt>
            <UsersRound size={14} strokeWidth={1.9} aria-hidden />
            Groups
          </dt>
          <dd>
            <span className="sit-sum__text" title={memberOf.join(', ')}>
              {memberOf.length ? memberOf.join(', ') : 'In no group'}
            </span>
          </dd>
        </div>
      )}
      <div className="sit-sum__row">
        <dt>
          <AppWindow size={14} strokeWidth={1.9} aria-hidden />
          Application
        </dt>
        <dd>
          {app.unset || !form.appId ? null : <AppLogo appId={form.appId} name={app.text} size={16} />}
          <span className="sit-sum__text">{app.text}</span>
        </dd>
      </div>
      {items.map((i) => (
        <div key={i.key} className={`sit-sum__row${i.unset ? ' is-unset' : ''}`}>
          <dt>
            <i.icon size={14} strokeWidth={1.9} aria-hidden />
            {i.label}
          </dt>
          <dd>
            <span className="sit-sum__text">{i.text}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/* The sign-in, folded to one line beside its heading (Test sign-in's list look, Design only): who, as which group, and
   the application. The rest is the form's, one press away. */
/** Design only (rollout `peekAppLogo`): the folded sign-in shows the application's logo. */
const PEEK_APP_LOGO: boolean = shows('peekAppLogo')

function SignInPeek({ form, rows, asGroup }: { form: SignInForm; rows: RowsRead; asGroup: string | null }) {
  const { users, apps, zones, groups } = useBrand()
  const ctx = { people: users, apps, zones, rows }
  const person = tokenValue('person', form, ctx)
  const app = tokenValue('app', form, ctx)
  const group = asGroup ? groups.find((g) => g.id === asGroup)?.name ?? null : null
  return (
    <span className="sit-part__peek">
      {person.unset ? null : <Face kind="user" name={person.text} size="sm" decorative />}
      <span className="sit-part__peektext">
        {person.text}
        {group ? ` as ${group}` : ''}
        {app.unset || (PEEK_APP_LOGO && form.appId) ? '' : ` · ${app.text}`}
      </span>
      {PEEK_APP_LOGO && !app.unset && form.appId && (
        <span className="sit-part__peekapp">
          <span aria-hidden>·</span>
          <AppLogo appId={form.appId} name={app.text} size={16} />
          <span className="sit-part__peektext">{app.text}</span>
        </span>
      )}
    </span>
  )
}

/* A section, in the Inspector's grammar (Inspector.tsx `Section`): a heading
   with its mark, and what answers it set in against a guide rule. */
function PanelSection({ id, title, icon: Icon, aside, children }: { id: string; title: string; icon: LucideIcon; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="bb__sec" aria-labelledby={`sit-sec-${id}`}>
      <div className="bb__sec__head">
        <h3 id={`sit-sec-${id}`}>
          <Icon size={15} strokeWidth={2} aria-hidden />
          {title}
        </h3>
        {aside}
      </div>
      <div className="bb__sec__body">{children}</div>
    </section>
  )
}

/** Why a run did not start, under the row it is about — the Inspector's own error line. */
function RowError({ text }: { text: string }) {
  return (
    <p className="bb__diag is-error" role="alert">
      <XCircle size={13} strokeWidth={2} aria-hidden />
      <span>{text}</span>
    </p>
  )
}

/* Where a fact's panel puts the focus: its search, or the option that is on
   (both marked `data-autofocus`), else its first field — the sentence token's
   own rule (SignInSentence.tsx), so the two open the same way. */
function startOf(box: HTMLElement): HTMLElement | null {
  const marked = box.querySelector<HTMLElement>('[data-autofocus]')
  if (marked) return marked.matches(FOCUSABLE) ? marked : marked.querySelector<HTMLElement>(FOCUSABLE)
  return box.querySelector<HTMLElement>('input:not([disabled])') ?? box.querySelector<HTMLElement>(FOCUSABLE)
}

/* Design only (CHECK_PHASES): the field the page aimed the row's popover at (the row button's `data-aim`, set by
   SignInTests `focusRow`) takes the focus — its control, never the row's info mark — and is scrolled into the
   popover's view. The aim is used once. False when there was none, the popover is not placed yet, or its field is not
   in this popover. */
function aimAt(box: HTMLElement, button: HTMLElement | null): boolean {
  const aim = button?.dataset.aim
  if (!button || !aim) return false
  /* Not before the popover is placed: hidden, nothing in it can take the focus, and its open effect aims it then. */
  if (box.closest<HTMLElement>('.bx-apop')?.style.visibility === 'hidden') return false
  delete button.dataset.aim
  const row = box.querySelector<HTMLElement>(`[id="${PANEL_ID}-panel-${aim}"]`)
  const control = row?.querySelector<HTMLElement>('.tfields__control')?.querySelector<HTMLElement>(FOCUSABLE) ?? null
  if (!control) return false
  control.focus({ preventScroll: true })
  control.scrollIntoView({ block: 'nearest' })
  return true
}

/* One fact, as a condition row: [mark What ⓘ | value ▾]. The value opens the
   fact's panel under it; a choice from a list closes it, a typed field keeps
   it open so its error can be read beside it. */
function FactRow({
  token,
  form,
  rows,
  issues,
  boundaries,
  tip,
  scope,
  onPatch,
  withRisk = false,
  fact: factOver,
  before,
  onRemove,
  startOpen = false,
  idSuffix = '',
}: {
  token: TokenId
  form: SignInForm
  rows: RowsRead
  issues: readonly FormIssue[]
  boundaries: Boundaries
  tip?: string
  scope: SentenceScope
  onPatch: (p: Partial<SignInForm>, field: FormField) => void
  /** Design only: the Device row also states the risk score its Trusted device step-up reads. */
  withRisk?: boolean
  /** Design only (`conditionsOnDemand`): the row named as the If menu row it was added as. */
  fact?: { label: string; icon: LucideIcon }
  /** Design only: the tenant's own objects, listed above the fact's own panel; `done` closes the popover. */
  before?: (done: () => void) => ReactNode
  /** Design only: the row's own Remove. */
  onRemove?: () => void
  /** Design only: a row just added opens its value. */
  startOpen?: boolean
  /** Design only: two rows on one token (Device health, Trusted device) keep their ids apart. */
  idSuffix?: string
}) {
  const { users, apps, zones } = useBrand()
  const [open, setOpen] = useState(startOpen)
  const btn = useRef<HTMLButtonElement | null>(null)
  const body = useRef<HTMLDivElement | null>(null)
  const own = tokenValue(token, form, { people: users, apps, zones, rows })
  const risk = withRisk ? form.risk.trim() : ''
  const value = risk && !own.unset ? { ...own, text: `${own.text} · Risk ${risk}` } : own
  const issue = tokenIssue(token, issues) ?? (withRisk ? tokenIssue('risk', issues) : undefined)
  const fact = factOver ?? factOf(token, rows)
  const Icon = fact.icon
  const done = () => {
    setOpen(false)
    btn.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => {
      const box = body.current
      if (!box) return
      if (CHECK_PHASES && aimAt(box, btn.current)) return
      if (box.contains(document.activeElement)) return
      startOf(box)?.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  /* Design only: the page aims a popover already open at one of its fields (Add place on Basics' dock). */
  useEffect(() => {
    const el = btn.current
    if (!CHECK_PHASES || !el) return
    const onAim = () => {
      if (body.current) aimAt(body.current, el)
    }
    el.addEventListener(AIM_EVENT, onAim)
    return () => el.removeEventListener(AIM_EVENT, onAim)
  }, [])

  /* Design only: the popover stops short of the panel's foot, so Run stays in view under it. Its room is written as
     `--chk-pop-room` on the popover (`.chk-pop`, sign-in-tests.css) each time it is placed: on open, and as the window
     or anything under it scrolls or resizes. A popover flipped above its row has the foot nowhere under it. */
  useEffect(() => {
    if (!CHECK_PHASES || !open) return
    let frame = 0
    const fit = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        const pop = body.current?.closest<HTMLElement>('.bx-apop')
        const foot = btn.current?.closest('.sit-panel')?.querySelector<HTMLElement>('.sit-panel__foot')
        if (!pop || !foot) return
        if (pop.classList.contains('is-top')) {
          pop.style.removeProperty('--chk-pop-room')
          return
        }
        const room = Math.round(foot.getBoundingClientRect().top - pop.getBoundingClientRect().top - FOOT_GAP)
        /* Never past the cap the popover places itself under (AnchoredPopover's own max-height). */
        const cap = Number.parseFloat(pop.style.maxHeight) || room
        pop.style.setProperty('--chk-pop-room', `${Math.min(cap, Math.max(POP_FLOOR, room))}px`)
      })
    }
    fit()
    window.addEventListener('resize', fit)
    window.addEventListener('scroll', fit, true)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', fit)
      window.removeEventListener('scroll', fit, true)
    }
  }, [open])

  /* Closing from outside commits what a field in the panel still holds: its
     blur is what commits it. */
  const close = () => {
    const active = document.activeElement
    if (active instanceof HTMLElement && body.current?.contains(active)) active.blur()
    setOpen(false)
  }

  return (
    <>
      <div className="cp__stackline">
        <div className={`cp__stack${issue ? ' is-unset' : ''}`}>
          <div className="cp__stackrow">
            <span className="cp__fld is-what sit-fact__what">
              <Icon size={14} strokeWidth={1.9} className="cp__fldicon" aria-hidden />
              <span className="cp__fldtext">{fact.label}</span>
              {tip && <TipDot text={tip} label={`What reads ${fact.label.toLowerCase()}`} />}
            </span>
            <button
              ref={btn}
              id={tokenDomId(PANEL_ID, token) + idSuffix}
              type="button"
              className={`cp__fld is-val sit-fact__val${open ? ' is-open' : ''}${issue ? ' is-unset' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-label={tokenName({ label: fact.label, text: value.text }, issue)}
              aria-invalid={issue ? true : undefined}
              onClick={() => setOpen((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && !open) {
                  e.preventDefault()
                  setOpen(true)
                }
              }}
            >
              <span className="sit-fact__mark" aria-hidden>
                <ValueMark v={value} />
              </span>
              <span className="cp__fldtext">{value.text}</span>
              <ChevronDown size={13} strokeWidth={2} aria-hidden />
            </button>
          </div>
        </div>
        {onRemove && <RemoveRow label={fact.label} onRemove={onRemove} />}
      </div>
      {issue && <RowError text={issue} />}
      <AnchoredPopover anchor={btn} open={open} onClose={close} label={TOKEN_LABEL[token]} width={FACT_WIDTH[token] ?? 340} focusFirst={false} className={CHECK_PHASES ? 'tsent-pop chk-pop' : 'tsent-pop'}>
        <div ref={body} className="tsent-pop__body">
          {tip && (
            <div className="tsent-pop__head">
              <span>{fact.label}</span>
              <TipDot text={tip} label={`What reads ${fact.label.toLowerCase()}`} />
            </div>
          )}
          {before?.(done)}
          <SentenceTokenPanel
            token={token}
            form={form}
            onPatch={onPatch}
            onPick={(p, field) => {
              onPatch(p, field)
              /* With the risk score under it, a device pick leaves the popover open for the score. */
              if (withRisk) return
              setOpen(false)
              btn.current?.focus()
            }}
            rows={rows}
            issues={issues}
            boundaries={boundaries}
            scope={scope}
            idPrefix={PANEL_ID}
          />
          {withRisk && (
            <SentenceTokenPanel
              token="risk"
              form={form}
              onPatch={onPatch}
              onPick={onPatch}
              rows={rows}
              issues={issues}
              boundaries={boundaries}
              scope={scope}
              idPrefix={PANEL_ID}
            />
          )}
        </div>
      </AnchoredPopover>
    </>
  )
}

/* Design only (rollout `signInConditions`): one attribute a rule reads, as a condition row, [mark Email | value ▾],
   named and marked as the If menu names it. The value opens one text field. Empty, a user attribute is the person's own
   (the run reads the directory), and a custom attribute is not stated, so a rule on it is Can't tell. */
function AttrFactRow({
  attr,
  form,
  onPatch,
  onRemove,
  startOpen = false,
}: {
  attr: AttrRead
  form: SignInForm
  onPatch: (p: Partial<SignInForm>, field: FormField) => void
  onRemove?: () => void
  startOpen?: boolean
}) {
  const { users, groups } = useBrand()
  const [open, setOpen] = useState(startOpen)
  const btn = useRef<HTMLButtonElement | null>(null)
  const label = conditionName(attr)
  const Icon = conditionIcon(attr.typeId, 'Attributes')
  const stated = form.attributes?.[attr.key]?.trim() ?? ''
  const person = users.find((u) => u.id === form.personId)
  const own =
    attr.typeId === 'user-attr' && person
      ? userAttr({ ...person, groupName: groups.find((g) => g.id === person.groupId)?.name ?? '' }, attr.key)
      : null
  const text = stated || own || 'Not stated'
  const domId = `${PANEL_ID}-attr-${attr.typeId}-${attr.key}`
  const commit = (v: string) => onPatch({ attributes: { ...form.attributes, [attr.key]: v } }, 'attribute')
  return (
    <>
      <div className="cp__stackline">
        <div className="cp__stack">
          <div className="cp__stackrow">
            <span className="cp__fld is-what sit-fact__what">
              <Icon size={14} strokeWidth={1.9} className="cp__fldicon" aria-hidden />
              <span className="cp__fldtext">{label}</span>
            </span>
            <button
              ref={btn}
              id={domId}
              type="button"
              className={`cp__fld is-val sit-fact__val${open ? ' is-open' : ''}${!stated && !own ? ' is-unset' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-label={`${label}: ${text}`}
              onClick={() => setOpen((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && !open) {
                  e.preventDefault()
                  setOpen(true)
                }
              }}
            >
              <span className="cp__fldtext">{text}</span>
              <ChevronDown size={13} strokeWidth={2} aria-hidden />
            </button>
          </div>
        </div>
        {onRemove && <RemoveRow label={label} onRemove={onRemove} />}
      </div>
      <AnchoredPopover anchor={btn} open={open} onClose={() => setOpen(false)} label={label} width={320} className={CHECK_PHASES ? 'tsent-pop chk-pop' : 'tsent-pop'}>
        <div className="tsent-pop__body">
          <div className="tfields is-stacked tsent-pop__fields">
            <AttrRow id={`${domId}-field`} label={label} value={stated} placeholder={own ?? 'Not stated'} onCommit={commit} />
          </div>
        </div>
      </AnchoredPopover>
    </>
  )
}

/* The row's own Remove, at its end as on the builder's condition rows (ConditionPopover `cp__del`). */
function RemoveRow({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" className="cp__del is-solo" aria-label={`Remove ${label}`} onClick={onRemove}>
      <X size={18} aria-hidden />
    </button>
  )
}

/* Design only (rollout `conditionsOnDemand`, owner 8 Dec 2026): the conditions start empty, and Add condition offers
   the builder's own If menu. Each row picked is in the menu's words and order, with its Remove. A Network zone lists
   the tenant's zones above a custom origin; Device health and Trusted device list the profiles of their kind above a
   custom device. A condition left out states nothing, so a rule on it reads "not stated" in the run. */
function OnDemandConditions({
  rules: given,
  form,
  rows,
  issues,
  boundaries,
  tips,
  scope,
  reduced,
  onPatch,
}: {
  form: SignInForm
  rows: RowsRead
  issues: readonly FormIssue[]
  boundaries: Boundaries
  tips: Partial<Record<TokenId, string>>
  scope: SentenceScope
  reduced: boolean
  onPatch: (p: Partial<SignInForm>, field: FormField) => void
  rules?: readonly Rule[]
}) {
  const { zones, fingerprints, policies } = useBrand()
  const [menuOpen, setMenuOpen] = useState(false)
  const [way, setWay] = useState<'rule' | 'custom'>('rule')
  const [justAdded, setJustAdded] = useState<string | null>(null)
  const addRef = useRef<HTMLButtonElement | null>(null)
  const shown = shownConditions(form, rows)

  /* Each opening starts on the presets. */
  const addButton = () => addRef.current
  const closeMenu = () => {
    setMenuOpen(false)
    addButton()?.focus()
  }
  const toggleMenu = () => {
    if (!menuOpen) setWay('rule')
    setMenuOpen((o) => !o)
  }
  const add = (v: string) => {
    const c = addCondition(v, shown, { date: todayIn(), time: nowIn() })
    closeMenu()
    setJustAdded(v)
    onPatch(c.patch, c.field)
  }
  const remove = (v: string) => {
    const c = removeCondition(v, shown, form)
    onPatch(c.patch, c.field)
    addButton()?.focus()
  }

  /* The presets: each rule of the policy with a condition the form states, its number as on the canvas. */
  const rules = given ?? appPolicyOf(policies, form.appId)?.rules ?? []
  const presets = rules.flatMap((r, i) => {
    const change = rulePreset(r, { zones, profiles: fingerprints, today: todayIn() })
    if (!change) return []
    const said = (change.patch.added ?? []).map(rowLabel).join(' · ')
    return [{ value: String(i + 1), label: r.name, meta: said, change }]
  })
  const fromRule = presets.length > 0 && way === 'rule'
  const usePreset = (n: string) => {
    const p = presets.find((x) => x.value === n)
    if (!p) return
    closeMenu()
    setJustAdded(null)
    onPatch(p.change.patch, p.change.field)
  }

  const zoneChoices = zones.flatMap((z) => {
    const p = zonePick(z)
    return p ? [{ value: z.id, label: z.name, meta: p.said, group: 'Zones' }] : []
  })
  const zoneList = (done: () => void) =>
    zoneChoices.length > 0 && (
      <ChoiceList
        label="Zones"
        noun="zones"
        choices={zoneChoices}
        value={pickedZone(form, zones)}
        search={zoneChoices.length > 6}
        art={() => <Icon16 icon={conditionIcon('zone', 'Library')} />}
        onPick={(id) => {
          const z = zones.find((x) => x.id === id)
          const p = z && zonePick(z)
          if (!p) return
          onPatch(p.patch, 'address')
          done()
        }}
      />
    )
  const profileList = (kind: ProfileKind) => (done: () => void) => {
    const choices = fingerprints.flatMap((p) => {
      if (p.mode !== PROFILE_KIND[kind].mode) return []
      const sample = profileSample(p)
      return sample ? [{ value: p.id, label: p.name, group: 'Device profiles', sample }] : []
    })
    if (choices.length === 0) return null
    const on = form.device.kind === 'preset' ? choices.find((c) => c.sample === (form.device as { id: string }).id)?.value ?? null : null
    return (
      <ChoiceList
        label="Device profiles"
        noun="device profiles"
        choices={choices}
        value={on}
        search={choices.length > 6}
        art={() => <Icon16 icon={profileKindIcon(kind) ?? MonitorSmartphone} />}
        onPick={(id) => {
          const c = choices.find((x) => x.value === id)
          if (!c) return
          onPatch({ device: { kind: 'preset', id: c.sample } }, 'device')
          /* A trusted device keeps the popover open for its risk score. */
          if (kind !== 'trusted') done()
        }}
      />
    )
  }

  const row = (v: string): ReactNode => {
    const startOpen = justAdded === v
    const onRemove = () => remove(v)
    const common = { form, rows, issues, boundaries, scope, onPatch, onRemove, startOpen }
    if (v === 'zone')
      return <FactRow token="from" tip={tips.from} fact={MENU_FACT.from} before={zoneList} {...common} />
    if (v === 'schedule') return <FactRow token="when" tip={tips.when} fact={MENU_FACT.when} {...common} />
    if (v.startsWith('fingerprint:')) {
      const kind = v.slice('fingerprint:'.length) as ProfileKind
      if (!(kind in PROFILE_KIND)) return null
      return (
        <FactRow
          token="device"
          tip={tips.device}
          fact={{ label: PROFILE_KIND[kind].label, icon: profileKindIcon(kind) ?? MonitorSmartphone }}
          before={profileList(kind)}
          withRisk={kind === 'trusted'}
          idSuffix={`-${kind}`}
          {...common}
        />
      )
    }
    const attr = attrOfRow(v)
    return attr ? <AttrFactRow attr={attr} form={form} onPatch={onPatch} onRemove={onRemove} startOpen={startOpen} /> : null
  }

  return (
    <div className="sit-facts is-menu">
      {shown.map((v) => (
        <motion.div
          key={v}
          className="sit-fact"
          initial={!reduced && justAdded === v ? { opacity: 0, y: -6 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        >
          {row(v)}
        </motion.div>
      ))}
      {/* The kit Button's ghost look, as a plain button: it says it opens a popup, so the page's Escape leaves the panel
          open for the menu's own (page-keys.ts `holdsEscape`), and the menu hangs from it and gives the focus back. */}
      <button
        ref={addRef}
        type="button"
        className="bx-btn bx-btn--ghost bx-btn--sm sit-facts__add"
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        onClick={toggleMenu}
      >
        <Plus size={13} strokeWidth={2} aria-hidden />
        Add condition
      </button>
      <AnchoredPopover anchor={addRef} open={menuOpen} onClose={closeMenu} label="Add condition" width={300} className="tsent-pop">
        {presets.length > 0 && (
          <Tabs
            value={way}
            options={[
              { value: 'rule', label: 'From a rule' },
              { value: 'custom', label: 'Custom' },
            ]}
            onChange={setWay}
            name="Add condition"
            className="sit-addways"
          />
        )}
        {fromRule ? (
          <div className="tsent-pop__body">
            <ChoiceList
              label="Rules"
              noun="rules"
              choices={presets}
              value={null}
              search={presets.length > 6}
              art={(c) => <span className="sit-rulenum">{c.value}</span>}
              onPick={usePreset}
            />
          </div>
        ) : (
          <ConditionMenu omit={shown} onPick={add} />
        )}
      </AnchoredPopover>
    </div>
  )
}

/* A condition row's name, as the If menu says it: for a preset's line of conditions. */
function rowLabel(v: string): string {
  if (v === 'zone') return conditionType('zone').label
  if (v === 'schedule') return conditionType('schedule').label
  if (v.startsWith('fingerprint:')) return PROFILE_KIND[v.slice('fingerprint:'.length) as ProfileKind]?.label ?? 'Device'
  const attr = attrOfRow(v)
  return attr ? conditionName(attr) : v
}

function Icon16({ icon: I }: { icon: LucideIcon }) {
  return <I size={14} strokeWidth={1.9} aria-hidden />
}

/* Saved sign-ins, as a list with a search: a pick fills the panel and runs.
   Under the panel's Use a saved sign-in (`SavedPicker`), and as the panel
   itself (`SavedPanel`, the empty canvas's Saved sign-ins). The search takes
   the focus as it opens; ↓ goes into the list, Enter on the search takes the
   first match. */
function SavedList({ saved, onPick }: { saved: readonly SavedSignIn[]; onPick: (s: SavedSignIn) => void }) {
  const { users, apps } = useBrand()
  const [q, setQ] = useState('')
  const list = useRef<HTMLUListElement | null>(null)
  const needle = q.trim().toLowerCase()
  const rows = saved
    .filter((s) => !s.generated)
    .map((s) => ({
      s,
      meta: [users.find((u) => u.id === s.facts.personId)?.name, apps.find((a) => a.id === s.facts.appId)?.name].filter(Boolean).join(' · '),
    }))
    .filter((r) => !needle || `${r.s.name} ${r.meta}`.toLowerCase().includes(needle))
  const focusAt = (i: number) => list.current?.querySelectorAll<HTMLElement>('button')[Math.max(0, Math.min(rows.length - 1, i))]?.focus()
  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const items = Array.from(list.current?.querySelectorAll<HTMLElement>('button') ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    focusAt(to)
  }
  return (
    <div className="tbar-saved">
      <div
        className="tbar-saved__search"
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            focusAt(0)
          } else if (e.key === 'Enter' && rows[0]) {
            e.preventDefault()
            onPick(rows[0].s)
          }
        }}
      >
        <SearchBox block value={q} onChange={setQ} placeholder="Search saved sign-ins" label="Search saved sign-ins" />
      </div>
      {rows.length === 0 ? (
        <p className="tbar-saved__empty" role="status">
          No saved sign-ins match “{q.trim()}”
        </p>
      ) : (
        <ul ref={list} className="tbar-saved__list" aria-label="Saved sign-ins" onKeyDown={onListKey}>
          {rows.map(({ s, meta }) => (
            <li key={s.id}>
              <button type="button" className="tbar-saved__opt" tabIndex={-1} onClick={() => onPick(s)}>
                <span className="tbar-saved__text">
                  <span className="tbar-saved__name">{s.name}</span>
                  {meta && <span className="tbar-saved__meta">{meta}</span>}
                </span>
                <DecisionBadge decision={s.expected} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* Saved sign-ins under the panel's Use a saved sign-in: the list in a
   popover hung from that row. The template cards (§12.5) replace it. */
export function SavedPicker({
  anchor,
  open,
  saved,
  align = 'end',
  onClose,
  onPick,
}: {
  anchor: RefObject<HTMLElement | null>
  open: boolean
  saved: readonly SavedSignIn[]
  align?: 'start' | 'end'
  onClose: () => void
  onPick: (s: SavedSignIn) => void
}) {
  return (
    <AnchoredPopover anchor={anchor} open={open} onClose={onClose} label="Saved sign-ins" align={align} width={380} className="tsent-pop">
      <SavedList saved={saved} onPick={onPick} />
    </AnchoredPopover>
  )
}

/* Saved sign-ins as the right-hand panel (owner, 1 Oct: "on click, open the
   right panel for both actions"): the empty canvas's Saved sign-ins opens
   it, in the sign-in panel's place and chrome — the Inspector's floating
   card, its name in the head row with the width and the X, the list under
   it, the whole height of the panel. A pick fills the sign-in and runs, and
   the panel shuts for the run, as Run shuts the form. It slides as the form
   slides (motion props; there, and gone, under reduced motion), and is inert
   on its way out; the search takes the focus once it has arrived. */
export function SavedPanel({
  saved,
  reduced,
  wide,
  onToggleWidth,
  onClose,
  onPick,
}: {
  saved: readonly SavedSignIn[]
  reduced: boolean
  wide: boolean
  onToggleWidth: () => void
  onClose: () => void
  onPick: (s: SavedSignIn) => void
}) {
  const present = useIsPresent()
  const heading = useId()
  const body = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const t = window.setTimeout(() => body.current?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true }), reduced ? 0 : SLIDE.duration * 1000)
    return () => window.clearTimeout(t)
  }, [reduced])
  return (
    <motion.aside
      className="bb__insp sit-panel sit-savedpanel"
      aria-labelledby={heading}
      inert={!present || undefined}
      initial={reduced ? false : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: 24 }}
      transition={SLIDE}
    >
      <div className="bb__inspbar is-rule">
        <h2 id={heading} className="sit-panel__title">
          Saved sign-ins
        </h2>
        {!PANEL_GRIP && (
          <button type="button" className="bb__act" aria-label={wide ? 'Narrow the panel' : 'Widen the panel'} title={wide ? 'Narrow' : 'Widen'} onClick={onToggleWidth}>
            {wide ? <ChevronsRightLeft size={14} strokeWidth={2} /> : <ChevronsLeftRight size={14} strokeWidth={2} />}
          </button>
        )}
        <button type="button" className="bb__act" aria-label="Close the panel" title="Close" onClick={onClose}>
          <X size={15} strokeWidth={2} />
        </button>
      </div>
      <div ref={body} className="sit-savedpanel__body">
        <SavedList saved={saved} onPick={onPick} />
      </div>
    </motion.aside>
  )
}

/* The why, in the right-hand panel (owner, 1 Oct 2026: "for the conflict we
   should open the right side panel instead of opening under the outcome"):
   the sign-in panel's place and slide, its body left for the run to draw
   the why into (EngineJourney.tsx draws WhyCard there, its own head the
   panel's — its mark, the answer's line, its X). Opened by the answer's
   Review conflict (or Why?) and the policy's count; shut by its X, Escape,
   and any new run.

   The why and the break-in attempts are one panel (owner, 1 Oct 2026): the
   attempts' Back to why, and the why's Review attempts, swap what it holds
   in place — the page keys both the same — so the one coming in is simply
   there (`slide` false), never a second card sliding over the first. */
export function WhyPanel({ reduced, slotRef, slide = true }: { reduced: boolean; slotRef: (el: HTMLDivElement | null) => void; slide?: boolean }) {
  const present = useIsPresent()
  return (
    <motion.aside
      className="bb__insp sit-panel sit-whypanel"
      aria-label="Why"
      inert={!present || undefined}
      initial={reduced || !slide ? false : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: 24 }}
      transition={SLIDE}
    >
      <div ref={slotRef} className="sit-whypanel__slot" />
    </motion.aside>
  )
}

/* The whole form's note (rollout `formNote`; owner, 10 Dec 2026: "make this a common note in a smart way for the whole
   form, not part of additional conditions"). What Run needs and what the conditions add, said for where the form is:
   nobody chosen, a person and nothing more, or conditions stated. */
function FormNote({ personChosen, conditions }: { personChosen: boolean; conditions: boolean }) {
  const [title, body] = !personChosen
    ? ['Choose a person to run', 'The person and the application are all a test needs. Additional conditions are optional: they make the answer exact.']
    : conditions
      ? ['Rules read what you stated', "A rule that checks something not stated here reads Can't tell."]
      : ['Ready to run', "Additional conditions make the answer exact. Without them, a rule that checks a network, device or time reads Can't tell."]
  return (
    <Note title={title} as="h4" className="sit-formnote">
      {body}
    </Note>
  )
}

/* Several IP addresses or places (rollout `multiNetwork`): the summary says every one, as the form holds them, not the
   first pairing alone; Each sign-in, under it, says what each pairing got. */
function severalNetworks(form: SignInForm): { text: string; unset: boolean } {
  const addresses = [form.address, ...(form.alsoAddresses ?? [])].map((a) => a.trim()).filter(Boolean)
  const places = [form.place, ...(form.alsoPlaces ?? [])].filter((p) => p.kind !== 'from-address').map(placeLabel)
  return { text: [addresses.join(', '), places.join(', ')].filter(Boolean).join(' · '), unset: addresses.length + places.length === 0 }
}
