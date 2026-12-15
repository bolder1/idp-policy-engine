import { createPortal } from 'react-dom'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Check, Lock } from 'lucide-react'
import { LOCKED_SIGNALS, REVIEW_ALWAYS_ON } from './device-profile-phase'

import { Button, Drawer, Tip, TipDot, TipMark } from '../kit'
import { ChangeList, ChangeSection } from '../change-list'
import { DEVICES_NOTE, REMEDIATION_NOTE, TYPE_NOTE, itemsNote } from './profile-notes'
import { TierPick } from '../tier-pick'
import { NoMatches } from '../empty'
import { useLeaveGuard } from '../leave-guard'
import {
  ITEM_NOUN,
  PROFILE_NAME_MAX,
  TIER_WEIGHT,
  alwaysOn,
  asksReach,
  blockedAttributes,
  nameIssue,
  offeredAttributes,
  tierOf,
  type AttrCategory,
  type AttrConfigValue,
  type Attribute,
  type FingerprintProfile,
  type ProfileMode,
} from '../fingerprint'
import { footerEdge } from '../footer-edge'
import { useShows } from './board/builder-version'
import { shows } from '../rollout'
import { useAttrIconsShown } from '../attr-icons'
import { IconSwitch } from './page-bar'
import { CharCount } from '../CharCount'
import { RemediationForm } from './device-profile-remediation'
import { HealthV2Checks, OsPick, SavedRows } from './device-health-v2-checks'
import { HEALTH_OKTA_WORDS, type HealthOs } from '../device-health-v2'
import { LIST_COLUMNS, checkName, deviceGroupsOf, inDeviceGroup, kindChoices, reachChoices, versionError, type DeviceGroup } from './device-profile-choices'
import {
  AgentBanner,
  AttrControl,
  AttrStep,

  CategoryRail,
  CheckMark,

  ChoiceTiles,
  ChosenList,
  EnrolmentFields,
  PickBar,
  SidePanel,
  VersionFloorNote,
} from './device-profile-parts'
import {
  CATEGORY_FILTER_MIN,
  agentNote,
  arrive,
  categoriesOf,
  canOpenStep,
  draftOf,
  filterAttributes,
  initialWizard,
  reviewSections,
  stepDone,
  stepIssue,
  toggleRun,
  withConfig,
  withMode,
  withOs,
  withWeight,
  withWizardReach,
  wizardStarted,
  wizardSteps,
  type Step3Shape,
  type WizardState,
  type WizardStep,
  type WizardStepId,
} from './device-profile-wizard-model'

/* -----------------------------------------------------------------------------
   New device profile, as a page.

   Versions 1 and 3 of "Create new profile" (owner, 15 Sep 2026). The 560px
   drawer this replaces asked the same questions in a column the width of a
   phone, beside a list nobody was reading. A page gives each step the whole
   work column and a side panel saying what the answers mean, which is the
   shape the profile's own page already has — so the create flow and the page
   it ends on read as one thing.

   ONE wizard, two shapes, chosen by `step3`:

     inline  Profile · Devices · Checks · Review
             every check on one line, its value at the end of the line, and the
             value locked until the check is ticked
     split   Profile · Devices · Choose checks · Set values · Review
             the drawer's picker to choose, then the page's own list to set

   Devices is the trusted device's alone (`stepsFor`), so a health profile's
   ladder is numbered without it.

   What decides steps, what stops each one and what Review says is in
   `device-profile-wizard-model.ts`, and tested there. This file draws it.

   The contract with the screen: `onCreate` gets a complete profile that
   `profileIssue` passes, with an empty id for the caller to assign. The caller
   stores it and opens it. `onCancel` is called once leaving is settled — the
   page asks first when anything has been answered.
   -------------------------------------------------------------------------- */

export function DeviceProfileWizard({
  step3,
  variant = 'page',
  names,
  healthV2 = false,
  onCancel,
  onCreate,
}: {
  /** Device health v2 (rollout.ts `deviceHealthV2`): one operating system, the dev team's checks. */
  healthV2?: boolean
  /** `inline`: choose and set checks on one step. `split`: choose, then set. */
  step3: Step3Shape
  /* Where the wizard is drawn, and ONLY that.

     `drawer` is the shape the console shipped before the three page versions
     landed — a slide-over over the list, so the profiles you are naming this
     one against stay on screen behind it. Everything else is shared: the same
     state machine, the same step bodies, the same leave guard, the same
     `draftOf`. Restoring the old `CreateDrawer` wholesale would have brought
     back a second, older answer to "what is a profile" — it predates checks
     having values at all — and two creates that disagree is the thing this
     screen already fixed once. */
  variant?: 'page' | 'drawer'
  /** Every existing profile's name, for the duplicate-name check. */
  names: string[]
  /** Back to the list. Called after the leave question, if there was one. */
  onCancel: () => void
  /** The finished profile, id blank. The caller stores it and opens it. */
  onCreate: (p: FingerprintProfile) => void
}) {
  const [s, setS] = useState<WizardState>(() => initialWizard(healthV2 ? 'android' : undefined))
  const [at, setAt] = useState(0)
  /* The furthest step reached, so the ladder can go forward again to a step
     already visited — Edit on Review, then straight back to Review. */
  const [reached, setReached] = useState(0)
  const [touched, setTouched] = useState(false)
  /* The step whose Next was pressed while something on it was unanswered.
     Its reason is then said under the question it is about, in the form. */
  const [tried, setTried] = useState<WizardStepId | null>(null)

  const v1 = useShows('deviceUpdate')
  const steps = wizardSteps(s.mode, step3, v1)
  const here = Math.min(at, steps.length - 1)
  const step = steps[here]
  const last = steps.length - 1
  const issueOf = (id: WizardStepId) => stepIssue(id, s, names)
  const issue = issueOf(step.id)
  const finalIssue = issueOf('review')
  const draft = draftOf(s)

  /* --- Moving ----------------------------------------------------------------

     Focus goes to the new step's first heading, and the column scrolls back
     to the top: Next is pressed at the bottom of a forty-row list, and the
     step it opens starts at the top of the page. Set only by a move, so the
     name field keeps the focus it is given on arrival. */
  const work = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    document.querySelector('.bshell__main')?.scrollTo({ top: 0 })
    const h = work.current?.querySelector<HTMLElement>('h2')
    if (!h) return
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1')
    h.focus({ preventScroll: true })
  }, [at])

  const go = (to: number) => {
    if (to < 0 || to > last || to === here) return
    setS((cur) => arrive(cur, steps, here, to))
    setAt(to)
    setReached((r) => Math.max(r, to))
    setTried(null)
    moved.current = true
  }
  const toStep = (id: WizardStepId) => go(steps.findIndex((x) => x.id === id))
  /* Next is never disabled. Pressed with something unanswered, it stays on the
     step and says what is missing under that question; the name's problem uses
     the field's own line, which `touched` opens. */
  const next = () => {
    if (issue === null) return go(here + 1)
    setTried(step.id)
    if (step.id === 'profile') setTouched(true)
  }

  const update = (fn: (cur: WizardState) => WizardState) => setS(fn)

  /* A different type is a different ladder, so nothing past Profile counts as
     visited any more. */
  const pickMode = (mode: ProfileMode) => {
    if (mode === s.mode) return
    update((cur) => withMode(cur, mode))
    setReached(0)
  }

  const create = () => {
    if (finalIssue !== null) return false
    onCreate(draftOf(s))
    return true
  }

  /* Leaving asks once anything is answered. Its Save is Create profile, and
     only on Review with nothing wrong: from an earlier step there is a step
     somebody has not seen, and creating from the leave dialog would skip it. */
  const confirmLeave = useLeaveGuard({
    dirty: wizardStarted(s),
    save: step.id === 'review' && finalIssue === null ? create : undefined,
    saveLabel: 'Create profile',
  })
  const cancel = () => confirmLeave(onCancel)

  /* The name's problem is said under the field once there is something to say. */
  const nameProblem = nameIssue(s.name, names)
  const nameShown = nameProblem !== null && (touched || s.name.trim() !== '')
  /* What stops this step, said inside the form under the question it is about,
     and only after Next was pressed (owner, 26 Sep 2026: "add it inside the
     form … don't add this in the footer"). It had been the footer's red line
     beside a disabled Next — the one sentence left in a footer that is buttons
     only. It goes when the answer is given, since `issue` is read live. */
  const said = tried === step.id ? issue : null
  const saidLine = said && (
    <p className="bdpw__said" role="alert">
      {said}
    </p>
  )

  const nameId = useId()
  const reachId = useId()
  const noun = ITEM_NOUN[s.mode]
  const Noun = noun.many.charAt(0).toUpperCase() + noun.many.slice(1)

  let body: ReactNode
  let aside: ReactNode

  switch (step.id) {
    case 'profile':
      body = (
        <section className="bfp2__basicsec">
          <header className="bfp2__sechead">
            <h2>Name and type</h2>
          </header>
          <div className="bdpw__form">
            <label className="bfp2__field">
              <span>Profile name</span>
              <input
                type="text"
                value={s.name}
                /* The page's first question, so the caret is already in it. The
                   Create button that opened the page has gone with the list. */
                autoFocus
                maxLength={PROFILE_NAME_MAX}
                placeholder="Corporate laptops"
                aria-invalid={nameShown}
                aria-describedby={nameShown ? nameId : undefined}
                onChange={(e) => {
                  const name = e.target.value
                  update((cur) => ({ ...cur, name }))
                }}
                onBlur={() => setTouched(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    setTouched(true)
                    next()
                  }
                }}
              />
              {/* The name's count, under it (owner, 25 Nov 2026: "Add character limit to all of the needed places"). */}
              <CharCount value={s.name} max={PROFILE_NAME_MAX} />
              {nameShown && (
                <span id={nameId} className="bfp2__fielderror">
                  {nameProblem}
                </span>
              )}
            </label>
            <ChoiceTiles legend="Profile type" options={kindChoices()} value={s.mode} onPick={pickMode} />
            {/* v2: the operating system beside the name, so the name can say which (dev team, 4 Dec 2026). */}
            {s.os && s.mode === 'os' && !HEALTH_OKTA_WORDS && <OsPick value={s.os} onPick={(os: HealthOs) => update((cur) => withOs(cur, os))} />}
          </div>
        </section>
      )
      aside = <SidePanel note={TYPE_NOTE} />
      break

    case 'devices':
      /* Basic details' own form, so the answers given here are the page's
         first tab when the profile opens. No confirmation on going agentless:
         the page's asks because the switch removes signals, and here nothing is
         removed — agent-only ticks wait, hidden, in case the answer comes back. */
      body = (
        <div className="bfp2__basic">
          <section className="bfp2__basicsec">
            <header className="bfp2__sechead">
              <h2 id={reachId}>Device restriction type</h2>
              <TipDot
                label="Device restriction type"
                text="Decides which signals are available. Hardware identifiers need the Device Agent."
              />
            </header>
            <ChoiceTiles
              labelledBy={reachId}
              options={reachChoices(v1)}
              value={s.reach}
              onPick={(reach) => update((cur) => withWizardReach(cur, reach))}
            />
            {s.reach === null && saidLine}
            {s.reach === 'agent' && <AgentBanner />}
          </section>

          {/* Only once the collector is answered: it decides whether a roster
              is an option at all. */}
          {s.reach !== null && (
            <section className="bfp2__basicsec">
              <header className="bfp2__sechead">
                <h2>Device registration</h2>
                <TipDot
                  label="Device registration"
                  text="Signals decide whether a device is the same one as before. These settings decide whether a new device may be registered at all."
                />
              </header>
              <EnrolmentFields
                enabled={s.picked}
                /* MAC is ticked for you on the way past this step. */
                checkMac={false}
                mode={s.mode}
                reach={s.reach}
                registration={s.registration}
                autoRegister={s.autoRegister}
                restrictMobile={s.restrictMobile}
                maxDevices={s.maxDevices}
                roster={s.roster}
                registrationMfa={s.registrationMfa}
                registrationMfaMethod={s.registrationMfaMethod}
                stepUp={s.stepUp}
                stepUpAlerts={s.stepUpAlerts}
                onChange={(p) => update((cur) => ({ ...cur, ...p }))}
              />
              {/* The roster, the one thing this section can leave unanswered. */}
              {saidLine}
            </section>
          )}
        </div>
      )
      aside = <SidePanel note={DEVICES_NOTE} />
      break

    case 'items':
      body = (
        <section className="bfp2__basicsec">
          <header className="bfp2__sechead">
            <h2>{Noun}</h2>
            <TipDot
              label={`About ${noun.many}`}
              text={
                s.mode === 'os'
                  ? 'A device must pass every check you tick. Tick a check to set its value.'
                  : 'What changed since the last sign-in adds up to a score. Tick a signal to set its priority.'
              }
            />
          </header>
          {/* The OS on the Checks step, over the checks it decides (owner, 8 Dec 2026: "can we move this in 2nd step?").
              Design only (rollout.ts `deviceHealthOkta`). */}
          {s.os && s.mode === 'os' && HEALTH_OKTA_WORDS && (
            <OsPick value={s.os} onPick={(os: HealthOs) => update((cur) => withOs(cur, os))} />
          )}
          {s.os && s.mode === 'os' ? (
            <HealthV2Checks
              os={s.os}
              picked={s.picked}
              config={s.config}
              onToggle={(id) =>
                update((cur) => ({ ...cur, picked: cur.picked.includes(id) ? cur.picked.filter((x) => x !== id) : [...cur.picked, id] }))
              }
              onConfig={(id, v) => update((cur) => withConfig(cur, id, v))}
            />
          ) : (
          <InlineChecks
            state={s}
            onPick={(picked) => update((cur) => ({ ...cur, picked }))}
            onConfig={(id, v) => update((cur) => withConfig(cur, id, v))}
            onWeight={(id, w) => update((cur) => withWeight(cur, id, w))}
            onReach={asksReach(s.mode) ? () => toStep('devices') : undefined}
          />
          )}
          {saidLine}
        </section>
      )
      aside = <SidePanel note={itemsNote(s.mode)} />
      break

    case 'choose':
      /* The catalogue drawer's list, unchanged: the profile page's Edit opens
         the same one, so choosing looks the same at both moments. */
      body = (
        <section className="bfp2__basicsec">
          <header className="bfp2__sechead">
            <h2>Choose {noun.many}</h2>
            <TipDot
              label={`About ${noun.many}`}
              text={
                s.mode === 'os'
                  ? 'A device must pass every check you choose. You set each one on the next step.'
                  : 'What changed since the last sign-in adds up to a score. You set each signal’s priority on the next step.'
              }
            />
          </header>
          <AttrStep
            mode={s.mode}
            reach={s.reach}
            picked={s.picked}
            setPicked={(picked) => update((cur) => ({ ...cur, picked }))}
            onBack={asksReach(s.mode) ? () => toStep('devices') : undefined}
          />
          {saidLine}
        </section>
      )
      aside = <SidePanel note={itemsNote(s.mode)} />
      break

    case 'values':
      /* The profile page's own list, so the step that sets values is the list
         the admin will edit them in later. Its Edit goes back a step; its
         Remove unticks. Headed with the step's name, not the list's: after
         "Choose checks", a heading that said "Checks" read as a recap of the
         choice rather than the step that sets it (15 Sep 2026). Everything
         removed leaves a page's empty state whose Add goes back to choosing —
         the compact one said no checks lets every device through, beside a
         footer saying at least one is needed. */
      body = (
        <ChosenList
          draft={draft}
          title="Set values"
          tip={
            s.mode === 'os'
              ? 'Set what each check requires. A device must pass every one.'
              : 'Set how much each signal counts towards the score.'
          }
          fullEmpty
          onEdit={() => toStep('choose')}
          onConfig={(id, v) => update((cur) => withConfig(cur, id, v))}
          onWeight={(id, w) => update((cur) => withWeight(cur, id, w))}
          onRemove={(id) => update((cur) => ({ ...cur, picked: cur.picked.filter((x) => x !== id) }))}
        />
      )
      /* Under the list: what the list still needs — a first check or signal,
         or MAC address for a profile matched against a roster. */
      if (saidLine) body = (
        <>
          {body}
          {saidLine}
        </>
      )
      aside = <SidePanel note={itemsNote(s.mode)} />
      break

    case 'remediation':
      body = (
        <>
          <RemediationForm
            value={s.remediation}
            onChange={(remediation) => update((cur) => ({ ...cur, remediation }))}
            issue={tried === 'remediation' ? issueOf('remediation') : null}
          />
        </>
      )
      aside = <SidePanel note={REMEDIATION_NOTE} />
      break

    case 'review':
      body = (
        <>
          <Review state={s} step3={step3} onEdit={toStep} v1={v1} />
          {draft.os && <SavedRows os={draft.os} enabled={draft.enabled} config={draft.config} />}
        </>
      )
      break
  }

  const [host, setHost] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setHost(document.querySelector<HTMLElement>('.bshell__main'))
  }, [])

  /* The footer is buttons only (owner, 23 Sep 2026): leaving is on the left,
     moving is on the right, and the step line is gone — the stepper above the
     form already says which step this is and what comes next.

     So: Cancel on the left, then Back beside the one main button, which is
     Next until the last step and Create profile on it. Back is drawn from the
     second step on and never replaces Cancel, so the way out does not move
     under the hand. */
  const backAndMain = (
    <>
      {here > 0 && (
        <Button variant="ghost" onClick={() => go(here - 1)}>
          Back
        </Button>
      )}
      {here === last ? (
        <Button variant="brand" icon={Check} disabled={finalIssue !== null} title={finalIssue ?? undefined} onClick={create}>
          Create profile
        </Button>
      ) : (
        <Button variant="brand" onClick={next}>
          Next
        </Button>
      )}
    </>
  )
  /* The slide-over's footer: two buttons at most (owner, 23 Oct 2026: popups
     have two, "the × is the way out"). Cancel on the first step, where there is
     no Back; Back and the main button after it, and the drawer's ×, Escape and
     the scrim go through the same `cancel` and its leave guard. The page's own
     footer keeps Cancel throughout: it has no × to stand in for it. */
  const navButtons = (
    <>
      {here === 0 && (
        <Button variant="ghost" onClick={cancel}>
          Cancel
        </Button>
      )}
      {backAndMain}
    </>
  )

  const footer = (
    <div className="bx-savebar bdpw__foot" ref={footerEdge}>
      <Button variant="ghost" onClick={cancel}>
        Cancel
      </Button>
      {/* Buttons only. Why a step cannot be left yet is said in the form,
          under its question, once Next is pressed (26 Sep 2026). */}
      {/* In a group, so the kit's 148px floor for the footer's one button does
          not land on Back. */}
      <div className="bdpw__acts">{backAndMain}</div>
    </div>
  )

  /* --- The slide-over -------------------------------------------------------

     The same ladder and the same step body, over the list instead of replacing
     it. `Drawer` owns the scrim, the focus trap, Escape and the footer, so the
     page's own back button and its portalled footer are the two things that do
     not come along — Cancel lives in the drawer's actions, and the leave guard
     is still the one thing standing between an answered form and a closed
     panel.

     `resizable`, because step 3 is a list of up to thirty-eight rows and the
     value column is the half a narrow panel loses first. */
  if (variant === 'drawer') {
    return (
      <Drawer
        open
        onClose={cancel}
        title="New device profile"
        width={720}
        resizable
        minWidth={560}
        maxWidth={1040}
        actions={navButtons}
      >
        <div className="bdpw bdpw--drawer">
          <Steps
            steps={steps}
            at={here}
            canOpen={(i) => canOpenStep(steps, here, reached, i, issueOf)}
            done={(i) => stepDone(steps, here, reached, i, issueOf)}
            onOpen={go}
          />
          <div className="bdpw__work" ref={work}>
            {body}
          </div>
        </div>
      </Drawer>
    )
  }

  return (
    <>
      <button type="button" className="bfp2__back" onClick={cancel}>
        <ArrowLeft size={14} strokeWidth={2} aria-hidden />
        All profiles
      </button>

      <header className="bfp2__head bdpw__head">
        <h1>New device profile</h1>
        <IconSwitch />
      </header>

      <Steps
        steps={steps}
        at={here}
        canOpen={(i) => canOpenStep(steps, here, reached, i, issueOf)}
        done={(i) => stepDone(steps, here, reached, i, issueOf)}
        onOpen={go}
      />

      {/* A step with nothing to say on the right gets one column instead of an
          empty half. Review is that step: it is a summary of answers already
          given, so a panel beside it explains nothing. The column starts on the
          title's edge, like every other step — see `.bdpw__cols--solo`. */}
      <div className={`bz7__cols bdpw__cols${aside ? '' : ' bdpw__cols--solo'}${PROFILES_ALIKE ? ' is-wide' : ''}`}>
        <div className="bz7__work bdpw__work" ref={work}>
          {body}
        </div>
        {aside}
      </div>

      {host ? createPortal(footer, host) : footer}
    </>
  )
}

/* --- The ladder -------------------------------------------------------------------

   The drawer's numbered steps, at a page's size, and pressable: a step already
   done opens with one press, and so does one ahead that has been visited while
   the way there is clear. A step that cannot be opened is not a button, so it
   is not a tab stop that does nothing.

   The ladder spans the full width of the form it heads, and the connectors take
   the free space, so the spacing is even at three, four or five steps. */
/* Exported for Move policies (migrate/MovePolicies.tsx), the one other page that walks steps. */
export function Steps({
  steps,
  at,
  canOpen,
  done,
  onOpen,
}: {
  steps: ReadonlyArray<Pick<WizardStep, 'label'> & { id: string }>
  at: number
  canOpen: (index: number) => boolean
  done: (index: number) => boolean
  onOpen: (index: number) => void
}) {
  return (
    <nav className="bdpw__steps" aria-label="Steps">
      <ol>
        {steps.map((st, i) => {
          const on = i === at
          const tick = done(i)
          const inner = (
            <>
              <span className="bdpw__stepn" aria-hidden>
                {tick ? <Check size={12} strokeWidth={3} /> : i + 1}
              </span>
              <span className="bdpw__steplabel">
                <span className="u-sr-only">{`Step ${i + 1}: `}</span>
                {st.label}
                {tick && <span className="u-sr-only">, done</span>}
              </span>
            </>
          )
          return (
            <li
              key={st.id}
              className={`bdpw__step${on ? ' is-on' : ''}${tick ? ' is-done' : ''}`}
              aria-current={on ? 'step' : undefined}
            >
              {canOpen(i) ? (
                <button type="button" className="bdpw__stepbtn" onClick={() => onOpen(i)}>
                  {inner}
                </button>
              ) : (
                <span className="bdpw__stepbtn">{inner}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/* --- Checks, chosen and set on one line -------------------------------------------

   Version 1's step. Every check offered at this reach, one to a line: the
   tick, the family mark and the name choose it; its value sits at the end of
   the line and is locked until it is ticked (owner, 15 Sep 2026).

   The rows are the profile page's check list (`.bfp2__checklist`), so the
   values line up down one column exactly as they will on the page — with the
   picker's row (`.bfp2__pickrow`) as the part that ticks. The bar is the
   picker's too (`PickBar`). Flat, no category headings: the owner took them
   out of this list on 12 Sep, and the category filter on 16 Sep; the family
   mark and the search do their job.

   What an agent would unlock is named under the list with a way back to
   Devices, as the picker does, rather than drawn as eighteen dead rows: the
   answer that hides them was given one step ago and can be changed from here.

   Unticking keeps the value. Ticking again gets back what was set, and
   `draftOf` drops a value whose check is not ticked, so nothing stray is ever
   stored. */
function InlineChecks({
  state,
  onPick,
  onConfig,
  onWeight,
  onReach,
}: {
  state: WizardState
  onPick: (picked: string[]) => void
  onConfig: (id: string, v: AttrConfigValue) => void
  onWeight: (id: string, w: number) => void
  /** Back to what it can read. Absent on a health profile. */
  onReach?: () => void
}) {
  const { mode, reach, picked, config, weights } = state
  const [q, setQ] = useState('')
  /* The families being shown; empty is all of them. Same filter the catalogue
     drawer carries, so the step and the drawer narrow the same way. */
  const [cats, setCats] = useState<AttrCategory[]>([])
  /* V1: the device type chosen in the rail; null is all of them. */
  const [group, setGroup] = useState<DeviceGroup | null>(null)
  /* The last row pressed, by id, for a shift-press run. */
  const anchor = useRef<string | null>(null)

  const offered = offeredAttributes(mode, reach)
  const rail = useShows('deviceUpdate') && mode === 'os'
  const categories = !rail && offered.length >= CATEGORY_FILTER_MIN ? categoriesOf(offered) : []
  const chosen = offered.filter((a) => a.always || picked.includes(a.id)).length
  const shown = filterAttributes(offered, q, cats).filter((a) => !rail || !group || inDeviceGroup(a.id, group))
  const blockedShown = filterAttributes(blockedAttributes(mode, reach), q, cats)
  const hasLock = alwaysOn(mode).length > 0

  const toggle = (id: string, span: boolean) => {
    const next = toggleRun(picked, shown, anchor.current, id, span)
    anchor.current = id
    onPick(next)
  }

  return (
    <div className={`bfp2__pick bdpw__pick${rail ? ' has-rail' : ''}`}>
      {rail && <CategoryRail groups={deviceGroupsOf(offered.map((a) => a.id))} group={group} onGroup={setGroup} />}
      <PickBar
        mode={mode}
        q={q}
        onQuery={setQ}
        shown={shown}
        picked={picked}
        chosen={chosen}
        onPick={onPick}
        categories={categories}
        cats={cats}
        onCats={setCats}
      />

      {shown.length === 0 ? (
        <NoMatches
          compact
          noun={ITEM_NOUN[mode].many}
          query={q}
          filtered={cats.length > 0}
          onClear={() => {
            setQ('')
            setCats([])
          }}
          blurb={q.trim() && blockedShown.length > 0 ? agentNote(blockedShown) : undefined}
          secondary={
            q.trim() && blockedShown.length > 0 && onReach ? (
              <Button variant="secondary" onClick={onReach}>
                Change what it reads
              </Button>
            ) : undefined
          }
        />
      ) : (
        /* `.bfp2__checks` for the container the list's control column reads
           its width from. */
        <div className="bfp2__checks">
          <ul
            className={`bfp2__checklist bdpw__list${mode === 'device' ? ' is-weights' : ''}${hasLock ? '' : ' no-lock'}`}
          >
            {/* The columns' names, on the list's own grid: the left over the
                tick and name, the right over the setting. */}
            <li className="bfp2__checkrow bdpw__colhead" aria-hidden>
              <span className="bdpw__colhead__left">{LIST_COLUMNS[mode === 'device' ? 'device' : 'os'].left}</span>
              <span className="bdpw__colhead__right">
                {LIST_COLUMNS[mode === 'device' ? 'device' : 'os'].right}
                {/* Over a list that shows a version check, as the profile page's. */}
                {mode === 'os' && shown.some((a) => a.config?.kind === 'version') && <VersionFloorNote />}
              </span>
            </li>
            {shown.map((a) => (
              <InlineRow
                key={a.id}
                attr={a}
                mode={mode}
                on={a.always || picked.includes(a.id)}
                config={config}
                weights={weights}
                onToggle={(span) => toggle(a.id, span)}
                onConfig={onConfig}
                onWeight={onWeight}
              />
            ))}
          </ul>
        </div>
      )}

      {shown.length > 0 && blockedShown.length > 0 && (
        <p className="bfp2__locked">
          <Lock size={12} strokeWidth={2} aria-hidden />
          <span>{agentNote(blockedShown)}</span>
          {onReach && (
            <button type="button" className="bfp2__clear" onClick={onReach}>
              Change what it reads
            </button>
          )}
        </p>
      )}
    </div>
  )
}

/* Exported for Device health v2's list (device-health-v2-checks.tsx), which adds a source pill and a nested row. */
/** Every line since 9 Dec (rollout.ts `profilesAlike`): the form 70%, the note 30%; health checks in the signals' row. */
const PROFILES_ALIKE = shows('profilesAlike')

export function InlineRow({
  attr,
  mode,
  on,
  config,
  weights,
  onToggle,
  onConfig,
  onWeight,
  after,
  className,
  mark,
  below,
  fixed,
  lockEnd,
}: {
  /** After the name and its `?`: v2's source pill. */
  after?: ReactNode
  /** In place of the check's own mark: device health's icon. */
  mark?: ReactNode
  /** A line under the name, inside the row: a check that belongs to this one. */
  below?: ReactNode
  /** For a check with nothing to set: what it requires, shown view-only where a value would be. */
  fixed?: ReactNode
  /** The lock at the row's end, its words for a keyboard (rollout `healthLockLook`): the row's value is set and fixed. */
  lockEnd?: string
  className?: string
  attr: Attribute
  mode: ProfileMode
  on: boolean
  config: Record<string, AttrConfigValue>
  weights: Record<string, number>
  onToggle: (span: boolean) => void
  onConfig: (id: string, v: AttrConfigValue) => void
  onWeight: (id: string, w: number) => void
}) {
  const descId = useId()
  const icons = useAttrIconsShown()
  /* "Windows" beside the release, as on the page — see `checkName`. */
  const name = checkName(attr, config)
  /* Only for a ticked row. An unticked one's value is not going in. */
  const error = on ? versionError(attr, config) : null

  const control =
    mode === 'device' ? (
      <TierPick
        value={tierOf(weights[attr.id] ?? attr.weight)}
        label={`${attr.name} priority`}
        onChange={(t) => onWeight(attr.id, TIER_WEIGHT[t])}
      />
    ) : attr.config ? (
      <AttrControl attr={attr} values={config} onChange={onConfig} />
    ) : (
      fixed ?? null
    )

  const label = (
    <>
      <span className="bx-tick" aria-hidden>
        <Check size={11} strokeWidth={3.2} />
      </span>
      {icons && (mark ?? <CheckMark attr={attr} />)}
      <span className="bfp2__pickname">
        <span className="bfp2__pickword" title={name}>
          {name}
        </span>
        {attr.always ? <TipDot label={`About ${attr.name}`} text={attr.purpose} /> : <TipMark text={attr.purpose} />}
        {after}
      </span>

    </>
  )

  return (
    <li className={`bfp2__checkrow bdpw__row${className ? ` ${className}` : ''}`}>
      {attr.always ? (
        /* Not a control: nothing to decide. Its lock says why, at the end of
           the line where a Remove would be on the page. */
        <div className="bfp2__pickrow bdpw__tick is-fixed is-on">{label}</div>
      ) : (
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          aria-describedby={descId}
          className={`bfp2__pickrow bdpw__tick${on ? ' is-on' : ''}`}
          data-id={attr.id}
          onClick={(e) => onToggle(e.shiftKey)}
        >
          {label}
        </button>
      )}
      {/* The purpose, for a keyboard: `TipMark` is a pointer's way to it. */}
      {!attr.always && (
        <span id={descId} hidden>
          {attr.purpose}
        </span>
      )}

      {/* A `fieldset` because it disables every control inside it natively —
          a picker, a version floor, a weight — with no `disabled` prop on any
          of them. The value stays readable, dimmed, so a row says what ticking
          it would set. */}
      {control && (
        <fieldset
          className="bfp2__checkslot bdpw__ctl"
          /* An always-on signal's value is as fixed as its tick (device-profile-phase.ts `LOCKED_SIGNALS`). */
          disabled={!on || (LOCKED_SIGNALS && !!attr.always)}
          title={on ? undefined : `Tick ${attr.name} to set it`}
        >
          {control}
        </fieldset>
      )}

      {/* The always-on lock stood here (owner, 23 Sep 2026: "remove lock icon,
          not needed"): the row's tick is already on and refuses to turn off. A set answer's lock is back at the end
          (owner, 10 Dec 2026, `healthLockLook`), the trusted device page's own lock. */}
      {lockEnd && (
        <span className="bfp2__checkdel">
          <Tip text="Set for this check — can't be changed">
            <button type="button" className="bfp2__checklock" aria-label={lockEnd}>
              <Lock size={14} strokeWidth={2} aria-hidden />
            </button>
          </Tip>
        </span>
      )}
      {below && <div className="bdpw__below">{below}</div>}
      {error && <span className="bfp2__checkerror">{error}</span>}
    </li>
  )
}

/* --- Review ------------------------------------------------------------------------

   Everything the profile will be, in the order it was asked, each part with an
   Edit that opens its step. Read off the same draft Create writes, so a value
   left on an unticked row is not reported as going in.

   The List layout of Review changes (`ChangeList`), since 17 Sep 2026 — owner:
   "use the same version here as well"; a new profile has no before, so it is
   always the list. A heading per step with Edit at its end, then label and
   value. It was a stack of folding cards with an icon per section and pills
   for values. A long signal list shows its first rows and "Show N more"
   rather than folding the whole section shut. */
function Review({
  state,
  step3,
  onEdit,
  v1 = false,
}: {
  state: WizardState
  step3: Step3Shape
  onEdit: (step: WizardStepId) => void
  v1?: boolean
}) {
  return (
    <div className="bdpw__review">
      {/* The step's own heading, for the focus a move lands on. Its first
          section's "Profile" took that focus, and read as step one's name
          (15 Sep 2026). Hidden: the ladder and the footer already say Review
          on screen, and a visible one would stack two headings over one line. */}
      <h2 className="u-sr-only">Review</h2>
      <ChangeList layout="list">
        {reviewSections(state, step3, v1, REVIEW_ALWAYS_ON).map((sec) => (
          <ChangeSection
            key={sec.step}
            layout="list"
            title={sec.title}
            /* The checks section says how many it holds; the others' rows are
               the answers, and counting them says nothing. */
            summary={sec.step === 'items' || sec.step === 'values' ? sec.summary : undefined}
            action={
              <button
                type="button"
                className="bfp2__clear"
                aria-label={`Edit ${sec.title.toLowerCase()}`}
                onClick={() => onEdit(sec.step)}
              >
                Edit
              </button>
            }
            blocks={[{ items: sec.facts.map((f) => ({ id: f.attr?.id ?? f.label, name: f.label, after: f.value })) }]}
            empty={`No ${sec.title.toLowerCase()}`}
          />
        ))}
      </ChangeList>
      {/* A closing note stood here — what happens after Create. Removed at the
          owner's request (16 Sep 2026): the review is the answers. The page
          footer says "Ready to create"; in the slide-over, Create profile is
          the cue. */}
    </div>
  )
}

/* `TypeAside` and `ReachAside` stood here — two panels whose lines followed
   the type tile and the reach tile that had just been pressed. They are
   `TYPE_NOTE` and `DEVICES_NOTE` in profile-notes.ts now: both options
   described once, so a panel says the same before and after a choice is made
   (owner, 18 Sep 2026). */

/* `NextAside` stood here — "What happens next" in the review step's right
   column. It became a paragraph at the foot of the summary, and then went
   (16 Sep 2026). The step has no right column at all. */
