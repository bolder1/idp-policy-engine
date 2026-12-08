import { ChevronDown, ChevronRight } from 'lucide-react'
import { motion } from 'motion/react'
import { useDeferredValue, useId, useMemo, useState, type JSX, type ReactNode } from 'react'

import type { Zone } from '../../../data'
import { CANT_TELL, FACT_WORDS } from '../../../decision-words'
import { Button } from '../../../kit'
import { isNoPolicy } from '../../../no-global-default'
import type { CondState } from '../../../predicate'
import type { SignInFacts } from '../../sign-in-facts'
import { boundariesOf, type Ruler } from '../../testing/boundaries'
import { FIELD_OF_FACT } from '../../testing/sign-in-fields'
import { factsOf, type FormField, type SignInForm } from '../../testing/sign-in-form'
import { runWordOf, tenantVariationsOf, whatIfReason } from '../../testing/tenant-variations'
import { zoneCheck } from '../../testing/zone-check'
import { blacklistHit } from '../../zone-match'
import { previewOf, useWhatIfDeps, type Variation } from '../layouts/assistant/what-if'
import { EASE_OUT } from '../layouts/focus-shared'
import { KindMark } from '../PeekViews'
import { AnswerStrip } from './AnswerStrip'
import { CheckVerdict, ZoneCheckRows, type ZoneState } from './ThisSignIn'
import { DistanceTrack } from './tracks/DistanceTrack'
import type { PhaseViewProps } from './types'
import { WhatIfBanner, WhatIfChips } from './WhatIfStrip'
import './checks.css'

/* -----------------------------------------------------------------------------
   Zones (spec 5 Dec, 4.2; phase 2, Explore): every zone for the ran sign-in, the ones the application's policy reads
   first, in the order its rules read them (zone-check.ts `zoneCheck`).

     [Allow with 2FA]  Kavya Menon → HRMS · HRMS access from corporate offices · Rule 1      (answer strip)
     ┌ ▣ Corporate offices ──────────────────────────────────── ✓ Inside ┐
     │ Network     Inside                                                 │
     │ Location    Inside · Pune range                                    │
     │ Deny list   Not on it                                              │
     │ Read by     HRMS access from corporate offices · Rule 1            │
     │             AWS access · Rule 1 …                                  │
     │ Distance from Pune   (the distance track, on the zone the ruler measures from)
     └────────────────────────────────────────────────────────────────────┘
     ▸ Other zones                       folded: the zones this application's policy does not read
     What if  (From Home broadband) (From a denied address) (Just past the range) …

   Only the ran sign-in is read (`form`, `plan`). A what-if previews through `previewOf`, the real evaluator on a copy,
   and never patches the page: a chip's answer is the banner's, the marker's is the strip's, and the card it would
   change goes dashed with the changed words grey. Only a Run press calls `onRunWith`.

   No policy: every zone sits under Other zones (the run had no policy to read them). An application whose policy
   reads no zone shows Other zones open. A deny-list refusal ("From a denied address") leads its card with Deny list ·
   On it in the deny tone, the halves it was inside quiet beside it (ThisSignIn.tsx `zoneRows`).
   -------------------------------------------------------------------------- */

const TITLE = 'Zones'
const OTHER = 'Other zones'
const DISTANCE = 'distance'
/** Cards rise this far, a beat apart, as a run lands (design: 40 ms stagger). */
const RISE_PX = 6
const RISE_S = 0.24
const STAGGER_S = 0.04
const STILL = { duration: 0 } as const
/** The disclosure's chevron, at its words' size. */
const CHEVRON_PX = 14

/** One what-if on screen: a chip's (the banner says it) or the marker's (the strip says it, on the card it moved). */
interface Tried {
  key: string
  patch: Partial<SignInForm>
  field: FormField
  label: string
  run: string
  from: 'chip' | 'track'
}

/* A fact's word mid-sentence: "Place" → "place"; an acronym stays ("IP address"). */
const midSentence = (w: string): string => (/^[A-Z]{2}/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1))

/* The deny list's word for a zone that has one: on it, not on it, or can't tell. Null where the zone has none. */
function denyOf(zone: Zone | undefined, facts: SignInFacts): CondState | null {
  if (!zone || (zone.deny?.length ?? 0) === 0) return null
  return blacklistHit(zone, facts).state
}

/* What a card says, as one string: two states that say the same draw the same card. The place is said only inside. */
const said = (s: ZoneState) => [s.report.word, s.report.network, s.report.location, s.report.location === 'pass' ? s.report.placeWord : '', s.deny].join('|')

export default function ZonesView(p: PhaseViewProps): JSX.Element {
  const { plan, form, rows, reduced, runKey } = p
  const deps = useWhatIfDeps(p.policies)
  const { zones, policies, env } = deps
  const appId = form.appId
  const noPolicy = isNoPolicy(plan.outcome.policyId)
  const othersId = useId()

  const facts = useMemo(() => factsOf(form, zones).facts, [form, zones])
  const states = useMemo(
    () => zoneCheck(zones, policies, facts, appId).map((report): ZoneState => ({ report, deny: denyOf(zones.find((z) => z.id === report.zoneId), facts) })),
    [zones, policies, facts, appId],
  )
  const ruler = useMemo(() => boundariesOf(form, rows, {}, policies, env, zones).distance ?? null, [form, rows, policies, env, zones])
  const chips = useMemo(() => tenantVariationsOf(form, rows, policies, deps).filter((v) => v.field === 'address' || v.field === 'place'), [form, rows, policies, deps])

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
    return zoneCheck(zones, policies, f, appId).map((report): ZoneState => ({ report, deny: denyOf(zones.find((z) => z.id === report.zoneId), f) }))
  }, [tried, form, zones, policies, appId])

  const onRunWith = p.onRunWith
  const run = onRunWith
    ? (t: Tried) => {
        choose(null)
        onRunWith(t.patch, t.field)
      }
    : undefined
  const toggle = (v: Variation) => choose(tried?.key === v.key ? null : { key: v.key, patch: v.patch, field: v.field, label: v.label, run: runWordOf(v), from: 'chip' })
  const moveOn = (r: Ruler) => (km: number) => {
    if (km === r.now) return choose(null)
    const patch: Partial<SignInForm> = { place: { kind: 'distance', zoneId: r.zoneId, rangeIndex: r.rangeIndex, km } }
    choose({ key: DISTANCE, patch, field: 'place', label: '', run: runWordOf({ key: DISTANCE, label: '', value: '', patch, field: 'place' }), from: 'track' })
  }
  /* A distance on the ruler's own range, the marker's or a range-edge chip's ("Just past the range"): the marker
     stands on it, so the distance is said once, on the marker, and the card under the chip says the same place. */
  const triedPlace = tried?.patch.place
  const triedKm =
    ruler && triedPlace?.kind === 'distance' && triedPlace.zoneId === ruler.zoneId && triedPlace.rangeIndex === ruler.rangeIndex ? triedPlace.km : null

  /* The run's policy reads these; the rest fold away. No policy read anything. */
  const here = noPolicy ? [] : states.filter((s) => s.report.readHere)
  const others = noPolicy ? states : states.filter((s) => !s.report.readHere)
  const [fold, setFold] = useState<boolean | null>(null)
  const open = fold ?? here.length === 0

  const card = (s: ZoneState, onHere: boolean): ReactNode => {
    const r = s.report
    const nextState = nexts?.find((n) => n.report.zoneId === r.zoneId) ?? null
    const next = nextState && said(nextState) !== said(s) ? nextState : null
    const shown = next ? next.report : r
    const onRuler = onHere && ruler !== null && ruler.zoneId === r.zoneId
    /* The marker is off the ran distance: the card previews, even where its words would not change. */
    const moved = onRuler && triedKm !== null && triedKm !== ruler?.now
    const track =
      onRuler && ruler ? (
        <DistanceTrack
          ruler={ruler}
          km={triedKm ?? ruler.now}
          onPreview={moveOn(ruler)}
          onRun={(km) => run?.({ key: DISTANCE, patch: { place: { kind: 'distance', zoneId: ruler.zoneId, rangeIndex: ruler.rangeIndex, km } }, field: 'place', label: '', run: '', from: 'track' })}
          onBack={() => choose(null)}
          acts={tried?.from !== 'chip'}
          reduced={reduced}
        />
      ) : null
    /* Can't tell on a zone the policy reads: the press that adds the missing fact. It opens the form; nothing runs. */
    const need = onHere && r.word === CANT_TELL ? r.missing[0] : undefined
    return (
      <section className={`chk-check${next || moved ? ' is-preview' : ''}`} aria-label={r.zoneName}>
        <header className="chk-check__head">
          <KindMark target={{ kind: 'zone', id: r.zoneId }} small />
          <h3 className="chk-check__name">{r.zoneName}</h3>
          <CheckVerdict word={shown.word} missing={shown.missing} preview={!!next && next.report.word !== r.word} />
        </header>
        <ZoneCheckRows state={s} next={next} here={!noPolicy} />
        {track && <div className="chk-check__part">{track}</div>}
        {need && (
          <div className="chk-check__acts">
            <Button variant="secondary" size="sm" onClick={() => p.onAdd(FIELD_OF_FACT[need])}>
              {`Add ${midSentence(FACT_WORDS[need])}`}
            </Button>
          </div>
        )}
      </section>
    )
  }
  const list = (items: ZoneState[], onHere: boolean, id?: string) => (
    <ul key={runKey} id={id} className="chk-checks__list">
      {items.map((s, i) => (
        <motion.li
          key={s.report.zoneId}
          initial={reduced ? false : { opacity: 0, y: RISE_PX }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? STILL : { duration: RISE_S, delay: i * STAGGER_S, ease: EASE_OUT }}
        >
          {card(s, onHere)}
        </motion.li>
      ))}
    </ul>
  )

  return (
    <div className="chk-checks">
      <div className="chk-checks__page">
        <h2 className="u-sr-only">{TITLE}</h2>
        <AnswerStrip plan={plan} preview={tried?.from === 'track' && preview ? { decision: preview.decision, reason } : null} />
        <WhatIfBanner
          what={tried?.from === 'chip' && preview ? { label: tried.label, decision: preview.decision, reason, run: tried.run } : null}
          onRun={run && tried ? () => run(tried) : undefined}
          onBack={() => choose(null)}
          reduced={reduced}
        />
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
