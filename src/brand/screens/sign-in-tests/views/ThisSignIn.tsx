import { Ban, CircleCheck, CircleHelp, CircleMinus, CircleX, Play, type LucideIcon } from 'lucide-react'
import { useMemo, useState, type JSX } from 'react'

import type { Zone } from '../../../data'
import { CantTell } from '../../../decision-badge'
import { CANT_TELL, FACT_WORDS } from '../../../decision-words'
import { Badge, Button } from '../../../kit'
import { PlatformMark } from '../../../logos/PlatformMark'
import { Picker, type PickerOption } from '../../../picker'
import type { CondState } from '../../../predicate'
import type { FactKey, SignInFacts } from '../../sign-in-facts'
import { boundariesOf } from '../../testing/boundaries'
import { deviceCheck, type DeviceReport, type DeviceWord } from '../../testing/device-check'
import { DEVICE_PRESETS, type DevicePresetId } from '../../testing/device-presets'
import { rowsRead } from '../../testing/rows-read'
import { CUSTOM_DEVICE } from '../../testing/sign-in-fields'
import { factsOf, formOf, type FormField, type SignInForm } from '../../testing/sign-in-form'
import { zoneCheck, type RuleReader, type ZoneReport, type ZoneWord } from '../../testing/zone-check'
import { blacklistHit } from '../../zone-match'
import type { PeekTarget } from '../inspect-model'
import { useWhatIfDeps } from '../layouts/assistant/what-if'
import { DistanceTrack } from './tracks/DistanceTrack'
import './checks.css'

/* -----------------------------------------------------------------------------
   This sign-in (spec 5 Dec, 4.6), at the top of the inspector's page for a zone or a device profile, and the pieces
   the Zones and Devices views draw their cards with (4.2, 4.3):

     CheckVerdict    the word for one zone or profile, its icon in the --fb-<tone>-fg ramp: Inside / Outside / Denied /
                     Can't tell, Passes / Fails / Can't tell; a preview's word grey, with the kit "Preview" badge. A
                     caller may set the tone where the word is context, not the answer (a step-up profile's Passes)
     NotRead         a folded card's word: a profile the application's policy does not read, quiet, with no rows
     CheckRows       label-and-value rows, written as PeekViews' Facts writes them (dl.insp__facts > dt / dd), with a
                     previewed row's value grey; Read by is a list in its value; a row may be the deciding one (the
                     deny tone) or context (quiet)
     ZoneCheckRows   a zone's: Network, Location, Deny list (each only where the zone has it), Read by. On a deny-list
                     refusal the Deny list row comes first, in the deny tone, and the halves it was inside are quiet
     DeviceCheckRows a profile's checks, in the spec's words (Operating system, Integrity, Screen lock, Authenticator,
                     Device Agent, Registered), then Read by
     ThisSignIn      the inspector's block: a zone's verdict, its halves and the distance track; a profile's verdict,
                     its checks and Try a device. It previews in place and runs only on its Run press.

   Values never show: a zone's row says Inside or Outside and the place by name, never an address, a CIDR or a
   coordinate (zone-check.ts ZONE_SHOW_VALUES). A number never sits in a row; the tracks carry them.
   -------------------------------------------------------------------------- */

/** The word a zone or a device profile gets for one sign-in. */
export type CheckWord = ZoneWord | DeviceWord

/** A verdict's tone: its icon's colour, in the --fb-<tone>-fg ramp. */
export type CheckTone = 'positive' | 'neutral' | 'negative' | 'notice'
const VERDICT: Record<CheckWord, { icon: LucideIcon; tone: CheckTone }> = {
  Inside: { icon: CircleCheck, tone: 'positive' },
  Outside: { icon: CircleMinus, tone: 'neutral' },
  Denied: { icon: Ban, tone: 'negative' },
  "Can't tell": { icon: CircleHelp, tone: 'notice' },
  Passes: { icon: CircleCheck, tone: 'positive' },
  Fails: { icon: CircleX, tone: 'negative' },
}
/** The verdict's icon, at the size of the words beside it (a kit md Button's). */
const VERDICT_PX = 14

const PREVIEW = 'Preview'
const READ_BY = 'Read by'
const NOT_READ = 'Not read'
const HALF: Record<CondState, string> = { pass: 'Inside', fail: 'Outside', unknown: CANT_TELL }
const DENY_LIST: Record<CondState, string> = { pass: 'On it', fail: 'Not on it', unknown: CANT_TELL }
/* The catalogue's check names, said as the spec says them on a card (4.3). A check not listed keeps its own name. */
const DEVICE_LABEL: Record<string, string> = {
  'os-android': 'Operating system',
  'os-ios': 'Operating system',
  'os-windows': 'Operating system',
  'os-macos': 'Operating system',
  integrity: 'Integrity',
  'screen-lock': 'Screen lock',
  'mo-authenticator': 'Authenticator',
  agent: 'Device Agent',
  registration: 'Registered',
}
const deviceLabel = (id: string, label: string): string => DEVICE_LABEL[id] ?? (id.endsWith(':min_os_version') ? 'Operating system' : label)

/* A fact's word mid-sentence, as the answer strip says one: "Place" → "place"; an acronym stays ("IP address"). */
const midSentence = (w: string): string => (/^[A-Z]{2}/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1))

/* "needs place", "needs IP address, place": what would settle a Can't tell, each fact's word once. */
function needsOf(missing: readonly FactKey[]): string | null {
  const words = [...new Set(missing.map((k) => midSentence(FACT_WORDS[k])))]
  return words.length > 0 ? `needs ${words.join(', ')}` : null
}

/** The verdict for one zone or profile; `preview` greys it and adds the kit "Preview" badge. A Can't tell says what
 *  it needs: `needs` as given, else the `missing` facts' words ("needs place"). `tone` overrides the word's own, where
 *  the word is context rather than the answer: a step-up profile's Passes on a run its score decided is neutral, never
 *  a green beside a Deny. */
export function CheckVerdict({
  word,
  needs,
  missing,
  preview = false,
  tone,
}: {
  word: CheckWord
  needs?: string | null
  missing?: readonly FactKey[]
  preview?: boolean
  tone?: CheckTone
}): JSX.Element {
  const v = VERDICT[word]
  const Icon = v.icon
  const wants = word === CANT_TELL ? (needs ?? (missing ? needsOf(missing) : null)) : null
  return (
    <span className={`chk-verdict is-${tone ?? v.tone}${preview ? ' is-preview' : ''}`}>
      <Icon className="chk-verdict__icon" size={VERDICT_PX} strokeWidth={2} aria-hidden />
      {word === CANT_TELL ? <CantTell /> : <span className="chk-verdict__word">{word}</span>}
      {wants && <span className="chk-verdict__needs">· {wants}</span>}
      {preview && (
        <>
          {' '}
          <Badge tone="neutral">{PREVIEW}</Badge>
        </>
      )}
    </span>
  )
}

/** A folded card's word (spec 4.3): the application's policy does not read this profile, so there is nothing to pass
 *  or fail here. Quiet words, no icon, no tone. */
export function NotRead(): JSX.Element {
  return <span className="chk-notread">{NOT_READ}</span>
}

/** One label-and-value row. `lines` makes the value a list (Read by); `word` is still what tells a change. */
export interface CheckRow {
  id: string
  label: string
  word: string
  lines?: readonly { key: string; text: string; here: boolean }[]
  /** What the row is to the answer: `deny`, the row that refused the sign-in (the deny tone); `quiet`, context beside
   *  it. Absent, a plain row. */
  tone?: 'deny' | 'quiet'
}

/** Rows as PeekViews' Facts writes them. With `next` (a preview) its rows are drawn, a changed value grey. */
export function CheckRows({ rows, next }: { rows: readonly CheckRow[]; next?: readonly CheckRow[] | null }): JSX.Element | null {
  const shown = next ?? rows
  if (shown.length === 0) return null
  return (
    <dl className="insp__facts chk-rows">
      {shown.map((r) => {
        const was = rows.find((x) => x.id === r.id)
        const changed = !!next && (!was || was.word !== r.word)
        return (
          <div key={r.id} className={r.tone ? `insp__fact is-${r.tone}` : 'insp__fact'}>
            <dt>{r.label}</dt>
            <dd className={changed ? 'is-preview' : undefined}>
              {r.lines && r.lines.length > 0 ? (
                <ul className="chk-rows__lines">
                  {r.lines.map((l) => (
                    <li key={l.key} className={l.here ? 'is-here' : undefined}>
                      {l.text}
                    </li>
                  ))}
                </ul>
              ) : (
                r.word
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/* "HRMS access from corporate offices · Rule 1", each reader on a line; the application's own policy in ink when
   `here` (its rules come first: zone-check.ts `readersOf`). */
function readByRow(readBy: readonly RuleReader[], here: boolean): CheckRow {
  if (readBy.length === 0) return { id: 'read-by', label: READ_BY, word: NOT_READ }
  const first = readBy[0].policyId
  const lines = readBy.map((r) => ({ key: `${r.policyId}:${r.ruleId}`, text: `${r.policyName} · Rule ${r.ruleNo}`, here: here && r.policyId === first }))
  return { id: 'read-by', label: READ_BY, word: lines.map((l) => l.text).join('\n'), lines }
}

/** A zone's word for one sign-in, and its deny list's (null where the zone has none). */
export interface ZoneState {
  report: ZoneReport
  deny: CondState | null
}

function zoneRows({ report, deny }: ZoneState, readBy: boolean, here: boolean): CheckRow[] {
  /* A deny-list refusal: the sign-in is on the zone's deny list, which refused it before any rule ran. That row is the
     answer, so it leads, in the deny tone; the zone's halves are only context beside it, quiet. */
  const refused = deny === 'pass'
  const half: Pick<CheckRow, 'tone'> = refused ? { tone: 'quiet' } : {}
  const rows: CheckRow[] = []
  if (refused) rows.push({ id: 'deny', label: 'Deny list', word: DENY_LIST.pass, tone: 'deny' })
  if (report.network !== 'any') rows.push({ id: 'network', label: 'Network', word: HALF[report.network], ...half })
  if (report.location !== 'any') {
    /* The place by name only where it put the sign-in inside: outside, a name would read as where the sign-in is. */
    const word = report.location === 'pass' && report.placeWord ? `${HALF.pass} · ${report.placeWord}` : HALF[report.location]
    rows.push({ id: 'location', label: 'Location', word, ...half })
  }
  if (deny !== null && !refused) rows.push({ id: 'deny', label: 'Deny list', word: DENY_LIST[deny] })
  if (readBy) rows.push(readByRow(report.readBy, here && report.readHere))
  return rows
}

/** A zone's rows: Network, Location, Deny list where the zone has them, then Read by (left out with `readBy` false).
 *  On a deny-list refusal the Deny list row leads, in the deny tone, and the halves are quiet. */
export function ZoneCheckRows({ state, next, here, readBy = true }: { state: ZoneState; next?: ZoneState | null; here: boolean; readBy?: boolean }): JSX.Element | null {
  return <CheckRows rows={zoneRows(state, readBy, here)} next={next ? zoneRows(next, readBy, here) : null} />
}

function deviceRows(report: DeviceReport, stated: boolean, readBy: boolean, here: boolean): CheckRow[] {
  const rows: CheckRow[] = stated ? report.rows.map((r) => ({ id: r.id, label: deviceLabel(r.id, r.label), word: r.word })) : []
  if (readBy) rows.push(readByRow(report.readBy, here && report.readHere))
  return rows
}

/** A profile's checks in the spec's words, then Read by. With no device stated the checks are left out: the verdict
 *  says what is needed. */
export function DeviceCheckRows({
  report,
  stated,
  next,
  nextStated = stated,
  here,
  readBy = true,
}: {
  report: DeviceReport
  /** The sign-in states a device. */
  stated: boolean
  next?: DeviceReport | null
  nextStated?: boolean
  here: boolean
  readBy?: boolean
}): JSX.Element | null {
  return <CheckRows rows={deviceRows(report, stated, readBy, here)} next={next ? deviceRows(next, nextStated, readBy, here) : null} />
}

/** "needs the device": what a Can't tell for a device profile waits on, when the sign-in states no device. */
export const NEEDS_DEVICE = 'needs the device'

/* The deny list's word for a zone that has one: on it, not on it, or can't tell. */
function denyOf(zone: Zone | undefined, facts: SignInFacts): CondState | null {
  if (!zone || (zone.deny?.length ?? 0) === 0) return null
  return blacklistHit(zone, facts).state
}

// --- The inspector's block ------------------------------------------------------------------------------------------

const RUN_DEVICE = 'Run on this device'
const BACK = 'Back'
const TRY = 'Try a device'
const DEVICE = 'Device'
const NOT_STATED = 'Not stated'

export interface ThisSignInProps {
  target: PeekTarget
  /** The ran sign-in's facts. */
  facts: SignInFacts
  /** Runs a change: the Run press only. */
  onRunWith: (patch: Partial<SignInForm>, field: FormField) => void
  /** Reduced motion, as the panel is handed it (InspectPanel `reduced`): the marker moves without its spring. */
  reduced?: boolean
}

/** The ran sign-in, for the zone or device profile on the inspector's page. Other kinds draw nothing. */
export function ThisSignIn({ target, facts, onRunWith, reduced = false }: ThisSignInProps): JSX.Element | null {
  /* A preview belongs to the page and the run it was made on: another zone's or profile's page, or a new run, starts
     with none (keyed by what the run said, so a fresh copy of the same facts keeps it). */
  const key = `${target.id}|${JSON.stringify(facts)}`
  if (target.kind === 'zone') return <ZoneSignIn key={key} id={target.id} facts={facts} onRunWith={onRunWith} reduced={reduced} />
  if (target.kind === 'device') return <ProfileSignIn key={key} id={target.id} facts={facts} onRunWith={onRunWith} />
  return null
}

function ZoneSignIn({ id, facts, onRunWith, reduced }: { id: string; facts: SignInFacts; onRunWith: ThisSignInProps['onRunWith']; reduced: boolean }): JSX.Element | null {
  const deps = useWhatIfDeps()
  const { zones, policies, env } = deps
  const zone = zones.find((z) => z.id === id)
  const form = useMemo(() => formOf(facts, zones), [facts, zones])
  const appId = facts.appId ?? null
  const report = useMemo(() => zoneCheck(zones, policies, facts, appId).find((r) => r.zoneId === id) ?? null, [zones, policies, facts, appId, id])
  const ruler = useMemo(() => {
    const d = boundariesOf(form, rowsRead(policies, null, form.appId, deps), {}, policies, env, zones).distance
    return d && d.zoneId === id ? d : null
  }, [form, policies, deps, env, zones, id])
  /* The distance being previewed; null is none. */
  const [km, setKm] = useState<number | null>(null)
  const next = useMemo(() => {
    if (km === null || !ruler || !report) return null
    const f = factsOf({ ...form, place: { kind: 'distance', zoneId: ruler.zoneId, rangeIndex: ruler.rangeIndex, km } }, zones).facts
    const r = zoneCheck(zones, policies, f, appId).find((x) => x.zoneId === id)
    return r ? { report: r, deny: denyOf(zone, f) } : null
  }, [km, ruler, report, form, zones, policies, appId, id, zone])
  if (!report) return null
  const state: ZoneState = { report, deny: denyOf(zone, facts) }
  const shown = next ? next.report : report
  /* Nothing else on the page says a preview is on (no answer strip here), so the word goes grey with "Preview"
     while one is, even where it would not change. */
  return (
    <div className="chk-tsi">
      <CheckVerdict word={shown.word} missing={shown.missing} preview={next !== null} />
      <ZoneCheckRows state={state} next={next} here readBy={false} />
      {ruler && (
        <DistanceTrack
          ruler={ruler}
          km={km ?? ruler.now}
          onPreview={(k) => setKm(k === ruler.now ? null : k)}
          onRun={(k) => {
            setKm(null)
            onRunWith({ place: { kind: 'distance', zoneId: ruler.zoneId, rangeIndex: ruler.rangeIndex, km: k } }, 'place')
          }}
          onBack={() => setKm(null)}
          reduced={reduced}
        />
      )}
    </div>
  )
}

/** The device presets as the form's picker offers them, each with its platform's mark. */
function presetOptions(): PickerOption[] {
  return DEVICE_PRESETS.map((d) => {
    const platform = d.platform
    return { value: d.id, label: d.label, ...(platform !== 'linux' && platform !== 'other' ? { art: <PlatformMark platform={platform} /> } : null) }
  })
}

function ProfileSignIn({ id, facts, onRunWith }: { id: string; facts: SignInFacts; onRunWith: ThisSignInProps['onRunWith'] }): JSX.Element | null {
  const deps = useWhatIfDeps()
  const { zones, policies, fingerprints } = deps
  const form = useMemo(() => formOf(facts, zones), [facts, zones])
  const profile = fingerprints.find((p) => p.id === id)
  const opts = { personKnown: !!facts.personId, risk: facts.risk?.score ?? null, appId: facts.appId ?? null }
  const report = profile ? (deviceCheck([profile], policies, facts.device, opts)[0] ?? null) : null
  const presets = useMemo(presetOptions, [])
  /* The preset being tried; null is none. */
  const [tried, setTried] = useState<DevicePresetId | null>(null)
  const ran = form.device.kind === 'preset' ? form.device.id : null
  const nextFacts = tried ? factsOf({ ...form, device: { kind: 'preset', id: tried } }, zones).facts : null
  const next = profile && nextFacts ? (deviceCheck([profile], policies, nextFacts.device, opts)[0] ?? null) : null
  if (!report) return null
  const stated = facts.device !== undefined
  const word = next ? next.word : report.word
  const value = tried ?? ran
  return (
    <div className="chk-tsi">
      <CheckVerdict word={word} needs={!next && !stated && report.word === CANT_TELL ? NEEDS_DEVICE : null} preview={next !== null} />
      <DeviceCheckRows report={report} stated={stated} next={next} nextStated here readBy={false} />
      <div className="chk-tsi__try">
        <Picker
          label={TRY}
          prefix={DEVICE}
          value={value}
          options={presets}
          onChange={(v) => setTried(v === ran ? null : (v as DevicePresetId))}
          summary={value ? undefined : form.device.kind === 'custom' ? CUSTOM_DEVICE : NOT_STATED}
        />
        {tried && (
          <span className="chk-tsi__acts">
            <Button
              variant="secondary"
              size="sm"
              icon={Play}
              onClick={() => {
                setTried(null)
                onRunWith({ device: { kind: 'preset', id: tried } }, 'device')
              }}
            >
              {RUN_DEVICE}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setTried(null)}>
              {BACK}
            </Button>
          </span>
        )}
      </div>
    </div>
  )
}
