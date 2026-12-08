import { ChevronDown, ChevronRight, Play } from 'lucide-react'
import { motion } from 'motion/react'
import { useDeferredValue, useId, useMemo, useState, type JSX, type ReactNode } from 'react'

import { CHECK_TRUTH } from '../../../check-truth'
import type { AccessDecision } from '../../../data'
import { Button } from '../../../kit'
import { PlatformMark } from '../../../logos/PlatformMark'
import { isNoPolicy } from '../../../no-global-default'
import { Picker, type PickerOption } from '../../../picker'
import type { SignInDevice } from '../../sign-in-facts'
import { resolveSignIn } from '../../tenant-resolver'
import { boundariesOf } from '../../testing/boundaries'
import { deviceCheck, type DeviceReport } from '../../testing/device-check'
import { DEVICE_PRESETS, type DevicePresetId } from '../../testing/device-presets'
import { CUSTOM_DEVICE } from '../../testing/sign-in-fields'
import { factsOf, type FormField, type SignInForm } from '../../testing/sign-in-form'
import { runWordOf, tenantVariationsOf, whatIfReason } from '../../testing/tenant-variations'
import { previewOf, useWhatIfDeps, type Variation } from '../layouts/assistant/what-if'
import { EASE_OUT } from '../layouts/focus-shared'
import { KindMark } from '../PeekViews'
import { AnswerStrip } from './AnswerStrip'
import { CheckVerdict, DeviceCheckRows, NEEDS_DEVICE, NotRead } from './ThisSignIn'
import { OsFloorTrack } from './tracks/OsFloorTrack'
import { RiskTrack } from './tracks/RiskTrack'
import type { PhaseViewProps } from './types'
import { WhatIfBanner, WhatIfChips } from './WhatIfStrip'
import './checks.css'

/* -----------------------------------------------------------------------------
   Devices (spec 5 Dec, 4.3; phase 2, Explore): every device profile for the ran sign-in's device, the ones the
   application's policy reads first (device-check.ts `deviceCheck`), graded by the evaluator's own `profileMatches`.

     [Deny]  Devon Rao → Microsoft Outlook · Device compliance for Outlook and Dropbox · Nothing else matched
     Device  [Android 12 phone ▾]                                    Try a device: previews only
     ┌ ▣ Compliant devices ─────────────────────────────── ✕ Fails ┐
     │ Operating system   Below the floor                           │
     │ Integrity          Passes …                                  │
     │ Read by            Device compliance for Outlook and Dropbox · Rule 1 …
     │ Android version    (the OS floor track: the device's version against the profile's floor)
     └──────────────────────────────────────────────────────────────┘
     ▸ Other profiles
       ┌ ▣ Corporate devices ─────────────────────────────── Not read ┐   folded: name and a quiet Not read, no rows
     What if  (On Android 14 phone) (On Windows 10 laptop)

   A Trusted device profile with a step-up adds the risk track. Numbers live on the tracks, never in the rows. Try a
   device and the tracks preview in the answer strip; a chip previews in the banner; only a Run press calls
   `onRunWith`. Risk what-ifs stay off the chips: the risk track carries them.

   A profile the application's policy does not read is spec 4.3's folded card under Other profiles: its name and a
   quiet Not read, with no rows, no tracks and no Can't tell (the run never asked it). With no policy, or a policy that
   reads no profile, they are all there is, so Other profiles opens.

   What decided (checkTruth): when the run's answer came from a profile's step-up (the run's `outcome.stepUp`), that
   profile's Passes is context, not the answer — the score decided — so it is drawn neutral, and its risk track marks
   the marker and the rung under it in the answer's tone (tracks/RiskTrack.tsx `decided`).
   -------------------------------------------------------------------------- */

const TITLE = 'Devices'
const OTHER = 'Other profiles'
const TRY = 'Try a device'
const DEVICE = 'Device'
const NOT_STATED = 'Not stated'
const RUN_DEVICE = 'Run on this device'
const BACK = 'Back'
/** Cards rise this far, a beat apart, as a run lands (design: 40 ms stagger). */
const RISE_PX = 6
const RISE_S = 0.24
const STAGGER_S = 0.04
const STILL = { duration: 0 } as const
/** The disclosure's chevron, at its words' size. */
const CHEVRON_PX = 14

type Floor = NonNullable<DeviceReport['floor']>

/** One what-if on screen: a chip's (the banner says it), or Try a device's or a marker's (the strip says it). */
interface Tried {
  key: string
  patch: Partial<SignInForm>
  field: FormField
  label: string
  run: string
  from: 'chip' | 'track' | 'picker'
  /** The card a marker moved. */
  card?: string
  /** The preset Try a device shows. */
  preset?: DevicePresetId
  /** An OS marker's move: the device it moves, that device's floor, and the what-if it moved from (Try a device's
   *  or a chip's), given back when the marker returns to that device's own version. */
  os?: { device: SignInDevice; floor: Floor; back: Tried | null }
}

/* What a card says, as one string: two reports that say the same draw the same card. */
const said = (r: DeviceReport) => [r.word, ...r.rows.map((x) => `${x.id}:${x.word}`)].join('|')

/** The device presets as the form's picker offers them, each with its platform's mark. */
function presetOptions(): PickerOption[] {
  return DEVICE_PRESETS.map((d) => {
    const platform = d.platform
    return { value: d.id, label: d.label, ...(platform !== 'linux' && platform !== 'other' ? { art: <PlatformMark platform={platform} /> } : null) }
  })
}

export default function DevicesView(p: PhaseViewProps): JSX.Element {
  const { plan, form, rows, reduced, runKey } = p
  const deps = useWhatIfDeps(p.policies)
  const { zones, policies, env, fingerprints } = deps
  const appId = form.appId
  const personKnown = !!form.personId
  const noPolicy = isNoPolicy(plan.outcome.policyId)
  const othersId = useId()

  const facts = useMemo(() => factsOf(form, zones).facts, [form, zones])
  const device = facts.device
  const stated = device !== undefined
  const reports = useMemo(
    () => deviceCheck(fingerprints, policies, device, { personKnown, risk: facts.risk?.score ?? null, appId }),
    [fingerprints, policies, device, personKnown, facts, appId],
  )
  const risk = useMemo(() => boundariesOf(form, rows, {}, policies, env, zones).risk ?? null, [form, rows, policies, env, zones])
  const chips = useMemo(() => tenantVariationsOf(form, rows, policies, deps).filter((v) => v.field === 'device'), [form, rows, policies, deps])
  const presets = useMemo(presetOptions, [])

  /* What the sign-in gets with a device on another OS version: the evaluator, as boundariesOf asks it for a band. One
     answer per device, kept, so a track's bands are asked again only when the device it reads changes. */
  const decisionAt = useMemo(() => {
    const asked = new WeakMap<SignInDevice, (osVersion: string) => AccessDecision | null>()
    return (base: SignInDevice) => {
      const kept = asked.get(base)
      if (kept) return kept
      const at = (osVersion: string): AccessDecision | null => {
        const r = resolveSignIn(policies, factsOf({ ...form, device: { kind: 'custom', facts: { ...base, osVersion } } }, zones).facts, env)
        return r.status === 'decided' ? r.decision : null
      }
      asked.set(base, at)
      return at
    }
  }, [form, policies, zones, env])

  /* One what-if at a time, and only for this run: a new run clears it. */
  const [held, setHeld] = useState<{ run: number; tried: Tried } | null>(null)
  const tried = held && held.run === runKey ? held.tried : null
  const choose = (t: Tried | null) => setHeld(t ? { run: runKey, tried: t } : null)
  /* The evaluator answers a beat behind the marker, so a drag stays smooth; the cards follow the marker at once. */
  const asked = useDeferredValue(tried)
  const preview = useMemo(
    () => (asked ? previewOf(form, asked.patch, deps, plan, { key: asked.key, label: asked.label, field: asked.field }) : null),
    [asked, form, deps, plan],
  )
  const reason = preview ? whatIfReason(plan, preview.plan) : null
  const nexts = useMemo(() => {
    if (!tried) return null
    const f = factsOf({ ...form, ...tried.patch }, zones).facts
    return { device: f.device, stated: f.device !== undefined, reports: deviceCheck(fingerprints, policies, f.device, { personKnown, risk: f.risk?.score ?? null, appId }) }
  }, [tried, form, zones, fingerprints, policies, personKnown, appId])

  const onRunWith = p.onRunWith
  const run = onRunWith
    ? (t: Tried) => {
        choose(null)
        onRunWith(t.patch, t.field)
      }
    : undefined
  const toggle = (v: Variation) => choose(tried?.key === v.key ? null : { key: v.key, patch: v.patch, field: v.field, label: v.label, run: runWordOf(v), from: 'chip' })

  /* Try a device: the ran device is the picker's value until another is tried, and while the OS marker moves a tried
     device the picker still names it. */
  const ran = form.device.kind === 'preset' ? form.device.id : null
  const pickedFrom = tried?.from === 'picker' ? tried : tried?.os?.back?.from === 'picker' ? tried.os.back : null
  const picked = pickedFrom?.preset ?? null
  const tryDevice = (v: string) => {
    const preset = DEVICE_PRESETS.find((d) => d.id === v)
    if (!preset || preset.id === ran) return choose(null)
    const patch: Partial<SignInForm> = { device: { kind: 'preset', id: preset.id } }
    choose({ key: `try:${preset.id}`, patch, field: 'device', label: preset.label, run: RUN_DEVICE, from: 'picker', preset: preset.id })
  }

  /* The run's policy reads these; the rest fold away. No policy read anything. */
  const here = noPolicy ? [] : reports.filter((r) => r.readHere)
  const others = noPolicy ? reports : reports.filter((r) => !r.readHere)
  const [fold, setFold] = useState<boolean | null>(null)
  const open = fold ?? here.length === 0
  /* The profile whose step-up gave the run its answer (checkTruth): its score decided, not its Passes. The run names
     the profile as the evaluator does, by its name (engine-run.ts `outcome.stepUp`). */
  const stepUp = CHECK_TRUTH ? (plan.outcome.stepUp ?? null) : null
  const decidedBy = (r: DeviceReport): boolean => stepUp !== null && stepUp.profile === r.profileName

  const tracks = (r: DeviceReport): ReactNode[] => {
    const out: ReactNode[] = []
    const osKey = `os:${r.profileId}`
    /* The device the OS track reads: the one its own marker moves; else the one a preview puts on the card (Try a
       device, a chip), so the track never says one device while the card over it says another; else the ran one. */
    const own = tried?.key === osKey ? tried.os : undefined
    const reads: { device: SignInDevice | undefined; floor: Floor | null | undefined } =
      own ?? (tried?.patch.device && nexts ? { device: nexts.device, floor: nexts.reports.find((n) => n.profileId === r.profileId)?.floor } : { device, floor: r.floor })
    const { device: base, floor } = reads
    if (floor && base) {
      const back = own ? own.back : tried
      const moved = own && tried?.patch.device?.kind === 'custom' ? (tried.patch.device.facts.osVersion ?? null) : null
      const patchOf = (osVersion: string): Partial<SignInForm> => ({ device: { kind: 'custom', facts: { ...base, osVersion } } })
      out.push(
        <OsFloorTrack
          key={osKey}
          floor={floor}
          version={moved}
          decisionAt={decisionAt(base)}
          onPreview={(v) =>
            v === floor.actual
              ? choose(back)
              : choose({
                  key: osKey,
                  patch: patchOf(v),
                  field: 'device',
                  label: '',
                  run: runWordOf({ key: osKey, label: '', value: '', patch: patchOf(v), field: 'device' }),
                  from: 'track',
                  card: r.profileId,
                  os: { device: base, floor, back },
                })
          }
          onRun={(v) => run?.({ key: osKey, patch: patchOf(v), field: 'device', label: '', run: '', from: 'track' })}
          onBack={() => choose(null)}
          reduced={reduced}
        />,
      )
    }
    const rungs = r.stepUp
    if (rungs && risk) {
      const key = `risk:${r.profileId}`
      const score = tried?.key === key && tried.patch.risk ? Number(tried.patch.risk) : rungs.score
      out.push(
        <RiskTrack
          key={key}
          rungs={rungs}
          score={score}
          bands={risk.bands}
          decided={decidedBy(r) ? plan.outcome.decision : null}
          onPreview={(n) =>
            n === rungs.score
              ? choose(null)
              : choose({ key, patch: { risk: String(n) }, field: 'risk', label: '', run: runWordOf({ key, label: '', value: '', patch: { risk: String(n) }, field: 'risk' }), from: 'track', card: r.profileId })
          }
          onRun={(n) => run?.({ key, patch: { risk: String(n) }, field: 'risk', label: '', run: '', from: 'track' })}
          onBack={() => choose(null)}
          reduced={reduced}
        />,
      )
    }
    return out
  }

  const card = (r: DeviceReport): ReactNode => {
    const nextReport = nexts?.reports.find((n) => n.profileId === r.profileId) ?? null
    const next = nextReport && (said(nextReport) !== said(r) || nexts?.stated !== stated) ? nextReport : null
    const moved = tried?.from === 'track' && tried.card === r.profileId
    const shown = next ?? r
    const shownStated = next ? (nexts?.stated ?? stated) : stated
    const parts = tracks(r)
    /* A Passes on the profile whose step-up decided is context beside the answer, so it is not drawn as good news. */
    const tone = shown.word === 'Passes' && decidedBy(r) ? 'neutral' : undefined
    return (
      <section className={`chk-check${next || moved ? ' is-preview' : ''}`} aria-label={r.profileName}>
        <header className="chk-check__head">
          <KindMark target={{ kind: 'device', id: r.profileId }} small />
          <h3 className="chk-check__name">{r.profileName}</h3>
          <CheckVerdict word={shown.word} needs={shownStated ? null : NEEDS_DEVICE} preview={!!next && next.word !== r.word} tone={tone} />
        </header>
        <DeviceCheckRows report={r} stated={stated} next={next} nextStated={shownStated} here />
        {parts.map((t, i) => (
          <div key={i} className="chk-check__part">
            {t}
          </div>
        ))}
      </section>
    )
  }
  /* A profile the application's policy does not read, folded (spec 4.3): its name and a quiet Not read. The run never
     asked it, so it has no rows, no tracks, no Can't tell and nothing to preview. */
  const folded = (r: DeviceReport): ReactNode => (
    <section className="chk-check is-folded" aria-label={r.profileName}>
      <header className="chk-check__head">
        <KindMark target={{ kind: 'device', id: r.profileId }} small />
        <h3 className="chk-check__name">{r.profileName}</h3>
        <NotRead />
      </header>
    </section>
  )
  const list = (items: DeviceReport[], onHere: boolean, id?: string) => (
    <ul key={runKey} id={id} className="chk-checks__list">
      {items.map((r, i) => (
        <motion.li
          key={r.profileId}
          initial={reduced ? false : { opacity: 0, y: RISE_PX }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? STILL : { duration: RISE_S, delay: i * STAGGER_S, ease: EASE_OUT }}
        >
          {onHere ? card(r) : folded(r)}
        </motion.li>
      ))}
    </ul>
  )

  const value = picked ?? ran
  return (
    <div className="chk-checks">
      <div className="chk-checks__page">
        <h2 className="u-sr-only">{TITLE}</h2>
        <AnswerStrip plan={plan} preview={tried && tried.from !== 'chip' && preview ? { decision: preview.decision, reason } : null} />
        <WhatIfBanner
          what={tried?.from === 'chip' && preview ? { label: tried.label, decision: preview.decision, reason, run: tried.run } : null}
          onRun={run && tried ? () => run(tried) : undefined}
          onBack={() => choose(null)}
          reduced={reduced}
        />
        <div className="chk-checks__try">
          <Picker
            label={TRY}
            prefix={DEVICE}
            value={value}
            options={presets}
            onChange={tryDevice}
            summary={value ? undefined : form.device.kind === 'custom' ? CUSTOM_DEVICE : NOT_STATED}
          />
          {tried?.from === 'picker' && (
            <span className="chk-checks__tryacts">
              {run && (
                <Button variant="secondary" size="sm" icon={Play} onClick={() => run(tried)}>
                  {RUN_DEVICE}
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => choose(null)}>
                {BACK}
              </Button>
            </span>
          )}
        </div>
        {here.length > 0 && list(here, true)}
        {others.length > 0 && (
          <>
            <button type="button" className="chk-checks__more" aria-expanded={open} aria-controls={othersId} onClick={() => setFold(!open)}>
              {open ? <ChevronDown size={CHEVRON_PX} strokeWidth={2} aria-hidden /> : <ChevronRight size={CHEVRON_PX} strokeWidth={2} aria-hidden />}
              {OTHER}
            </button>
            {open && list(others, false, othersId)}
          </>
        )}
        <WhatIfChips list={chips} on={tried?.from === 'chip' ? tried.key : null} onToggle={toggle} />
      </div>
    </div>
  )
}
