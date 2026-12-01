import { useId, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { BellRing, Check, Gauge, KeyRound, Pencil, RotateCcw, Timer, Trash2, Users, UserCog, UserRound, Wrench, XCircle } from 'lucide-react'

import { Button, CheckRow, IconButton, TipDot, Toggle } from '../../kit'
import { ADDON_CLASS, RISK_ADDON, THEN_ADDONS } from './then-addons'
import { shows } from '../../rollout'
import { Picker } from '../../picker'
import type { Rule } from '../../data'
import { METHOD_ICON } from '../../method-icons'
import { METHODS } from '../rule-form'
import {
  BAND_STEP,
  DEFAULT_LADDER,
  GRACE_MAX_DAYS,
  LIMIT_MAX_HOURS,
  MIDDLE_LABEL,
  bandRange,
  bandsOf,
  clampBands,
  ladderProblem,
  stepWords,
  storedBands,
  type AlertTo,
  type Band,
  type MiddleAction,
  type RiskLadder,
} from '../../risk-ladder'
import './risk-ladder.css'

/* -----------------------------------------------------------------------------
   Decide by device risk (risk-ladder.ts, rollout `riskLadder`; owner, 27 Nov 2026).

   In the rule panel, under Then, and nowhere else (owner, 28 Nov: "remove the popup, use the right panel only"):
     · unset, one button, Set up device risk;
     · open, the setup in place — the band bar, then a row per band — written to the rule as it changes, like every
       other field in this panel, and saved with Save rule; Done folds it;
     · folded, the outcome as a line per band, with Edit and Remove.

   The setup is two things and no prose (owner, 27 Nov: "simplify … we don't need all of the extra text"):
     · the band bar — the three bands ARE the track, each named by its step, with two grips on the boundaries that
       spring as they are dragged and a number bubble that pops on each snap ("a bouncy slider"); Reset at its foot;
     · a row per band on one grid — range, step, and the one field that step needs. The high band is Deny.
   -------------------------------------------------------------------------- */

const MIDDLE_OPTIONS: { value: MiddleAction; label: string; icon: typeof KeyRound }[] = [
  { value: 'mfa', label: MIDDLE_LABEL.mfa, icon: KeyRound },
  { value: 'grace', label: MIDDLE_LABEL.grace, icon: Wrench },
  { value: 'limited', label: MIDDLE_LABEL.limited, icon: Timer },
  { value: 'alert', label: MIDDLE_LABEL.alert, icon: BellRing },
]
const ALERT_OPTIONS: { value: AlertTo; label: string; icon: typeof KeyRound }[] = [
  { value: 'admins', label: 'Administrators', icon: UserCog },
  { value: 'users', label: 'End users', icon: UserRound },
  { value: 'both', label: 'Both', icon: Users },
]
const ALERT_WORDS: Record<AlertTo, string> = { admins: 'administrators', users: 'end users', both: 'administrators and end users' }

const methodOption = (m: string) => ({ value: m, label: m, icon: METHOD_ICON[m] ?? KeyRound })
const methodsWords = (m: string[] | undefined) => (m?.length ? m.join(', ') : 'any method')

/** What a band's step needs, said after it on the folded line; empty when nothing more is set. */
function detailOf(l: RiskLadder, band: Band): string {
  if (band !== 'middle') return ''
  if (l.middle === 'mfa') return methodsWords(l.mfaMethods)
  if (l.middle === 'grace') return (l.graceBy ?? 'days') === 'date' ? (l.graceDate ? `until ${l.graceDate}` : '') : l.graceDays ? `${l.graceDays} days` : ''
  if (l.middle === 'limited') return l.limitHours ? `${l.limitHours} hours` : ''
  return `to ${ALERT_WORDS[l.alertTo ?? 'admins']}`
}

/* --- The panel's field ------------------------------------------------------------------------------------------- */

export function RiskLadderBlock({ rule, onPatch }: { rule: Rule; onPatch: (p: Partial<Rule>) => void }) {
  if (RISK_CARD) return <RiskCard rule={rule} onPatch={onPatch} />
  return <RiskLadderField rule={rule} onPatch={onPatch} />
}

/* --- The add-on card (rollout `riskCard`; owner, 28 Nov 2026) -----------------------------------------------------------

   Device risk is an option on the rule's Then, so it wears the Email card's shape beside it: icon, title, switch. Off,
   it is one line. On, it is the slider and the scores that CHANGE the result — the middle step and Deny. Below the
   first grip the Then above applies as it stands, so Allow is not said a second time. Edited in place and saved with
   Save rule like every other field in this panel; the switch is the only way out, so there is no Done, Edit or fold. */

const RISK_CARD: boolean = shows('riskCard')

function RiskCard({ rule, onPatch }: { rule: Rule; onPatch: (p: Partial<Rule>) => void }) {
  const id = useId()
  const l = rule.riskLadder
  /* A half-set middle step (days or hours missing) says so once something past the step pick has been touched. */
  const [touched, setTouched] = useState(false)
  const set = (p: Partial<RiskLadder>, fromStepPick = false) => {
    setTouched(!fromStepPick)
    onPatch({ riskLadder: { ...(l ?? DEFAULT_LADDER), ...p, high: 'deny' } })
  }
  const problem = l && touched ? ladderProblem(l) : null

  return (
    <section className={`bb__dpanel brl-card${ADDON_CLASS}`} aria-labelledby={`${id}-title`}>
      <header className="bb__dpanel__head">
        <span className="bb__dpanel__ico" aria-hidden="true">
          <Gauge size={16} />
        </span>
        <span className="bb__dpanel__title" id={`${id}-title`}>
          {RISK_ADDON.name}
          {THEN_ADDONS && <TipDot text={RISK_ADDON.tip} label={`About ${RISK_ADDON.name}`} />}
        </span>
        <Toggle
          size="sm"
          checked={!!l}
          label={RISK_ADDON.name}
          onChange={(on) => {
            setTouched(false)
            onPatch({ riskLadder: on ? { ...DEFAULT_LADDER } : undefined })
          }}
        />
      </header>
      {l && (
        <div className="bb__dpanel__body brl">
          <LadderSetup l={l} set={set} problem={problem} />
        </div>
      )}
    </section>
  )
}

/* --- The field it replaces on the other lines ------------------------------------------------------------------------ */

function RiskLadderField({ rule, onPatch }: { rule: Rule; onPatch: (p: Partial<Rule>) => void }) {
  const l = rule.riskLadder
  /* Open while being set up; a ladder left half set stays open with its reason under the row. */
  const [open, setOpen] = useState(false)
  const [tried, setTried] = useState(false)
  /* The high band is Deny, always (owner, 27 Nov: "no need ask for MFA here"). */
  const set = (p: Partial<RiskLadder>) => onPatch({ riskLadder: { ...(l ?? DEFAULT_LADDER), ...p, high: 'deny' } })
  const problem = l && tried ? ladderProblem(l) : null

  const done = () => {
    if (l && ladderProblem(l)) return setTried(true)
    setTried(false)
    setOpen(false)
  }
  const remove = () => {
    setOpen(false)
    setTried(false)
    onPatch({ riskLadder: undefined })
  }

  return (
    <div className="bb__thenfield brl">
      <span className="bb__thenlabel">Device risk</span>
      {!l ? (
        <Button
          variant="secondary"
          icon={Gauge}
          onClick={() => {
            onPatch({ riskLadder: { ...DEFAULT_LADDER } })
            setOpen(true)
          }}
          block
        >
          Set up device risk
        </Button>
      ) : open ? (
        <div className="brl__edit">
          <LadderSetup l={l} set={set} problem={problem} />
          <div className="brl__editfoot">
            <IconButton icon={Trash2} label="Remove device risk" size="sm" onClick={remove} />
            <Button variant="secondary" size="sm" icon={Check} onClick={done}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <div className="brl__sum">
          <ol className="brl__sumrows" aria-label="Steps by device risk score">
            {(['low', 'middle', 'high'] as const).map((b) => (
              <li key={b} className={`brl__sumrow is-${b}`}>
                <span className="brl__range">{bandRange(l, b)}</span>
                <b>{stepWords(l, b)}</b>
                {detailOf(l, b) && <em>{detailOf(l, b)}</em>}
              </li>
            ))}
          </ol>
          <div className="brl__sumacts">
            <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setOpen(true)}>
              Edit
            </Button>
            <IconButton icon={Trash2} label="Remove device risk" size="sm" onClick={remove} />
          </div>
        </div>
      )}
    </div>
  )
}

/* --- The setup ---------------------------------------------------------------------------------------------------- */

/* The card and the field share these pill rows, Allow included (owner, 28 Nov: "the allow part is also supposed to be
   there"; a striped list tried the same day was rejected: "the old one is way better"). */
function LadderSetup({ l, set, problem }: { l: RiskLadder; set: (p: Partial<RiskLadder>, fromStepPick?: boolean) => void; problem: string | null }) {
  return (
    <div className="brl__setup">
      <BandBar l={l} onChange={(next) => set({ bands: storedBands(next) })} onReset={l.bands ? () => set({ bands: undefined }) : undefined} />

      <div className="brl__grid">
        <span className="brl__range is-low">{bandRange(l, 'low')}</span>
        <span className="brl__fixed">Allow</span>
        <span />

        <span className="brl__range is-middle">{bandRange(l, 'middle')}</span>
        <Picker label={`Score ${bandRange(l, 'middle')}`} width="fill" value={l.middle} options={MIDDLE_OPTIONS} onChange={(v) => set({ middle: v as MiddleAction }, true)} />
        <MiddleField l={l} set={set} />
        {l.middle === 'grace' && (
          <div className="brl__under">
            <CheckRow label="Show what to fix" checked={l.graceSteps ?? true} onChange={(on) => set({ graceSteps: on ? undefined : false })} />
          </div>
        )}
        {problem && (
          <p className="bb__diag is-error brl__under" role="alert">
            <XCircle size={13} strokeWidth={2} aria-hidden />
            <span>{problem}</span>
          </p>
        )}

        <span className="brl__range is-high">{bandRange(l, 'high')}</span>
        <span className="brl__fixed">Deny</span>
        <span />
      </div>
    </div>
  )
}

/** The one field the middle band's step needs, in the row's third column. */
function MiddleField({ l, set }: { l: RiskLadder; set: (p: Partial<RiskLadder>) => void }) {
  if (l.middle === 'mfa') return <Methods value={l.mfaMethods} onChange={(mfaMethods) => set({ mfaMethods })} />
  if (l.middle === 'limited')
    return <NumField label="Session length" value={l.limitHours} max={LIMIT_MAX_HOURS} unit="hours" onChange={(limitHours) => set({ limitHours })} />
  if (l.middle === 'alert') return <Picker label="Send alert to" width="fill" value={l.alertTo ?? 'admins'} options={ALERT_OPTIONS} onChange={(v) => set({ alertTo: v as AlertTo })} />
  /* Give time to fix: days, or a due date — the unit picker beside the value says which. */
  const byDate = l.graceBy === 'date'
  return (
    <div className="brl__grace">
      {byDate ? (
        <input type="date" className="brl__date" aria-label="Due date" value={l.graceDate ?? ''} onChange={(e) => set({ graceDate: e.target.value || undefined })} />
      ) : (
        <NumField label="Days to fix" value={l.graceDays} max={GRACE_MAX_DAYS} onChange={(graceDays) => set({ graceDays })} />
      )}
      <Picker
        label="Grace period by"
        size="sm"
        value={byDate ? 'date' : 'days'}
        options={[
          { value: 'days', label: 'Days' },
          { value: 'date', label: 'Due date' },
        ]}
        onChange={(v) => set({ graceBy: v === 'date' ? 'date' : undefined })}
      />
    </div>
  )
}

/* A whole number from 1 to `max`, at the dropdowns' height, its unit inside the box (owner, 28 Nov: the stepper's hint
   line under it broke the row's alignment). Typed freely; only a number in range reaches the rule, and anything else
   leaves it unset, which Done then names. The range is the placeholder. */
function NumField({ label, value, max, unit, onChange }: { label: string; value: number | undefined; max: number; unit?: string; onChange: (n: number | undefined) => void }) {
  const [text, setText] = useState(value === undefined ? '' : String(value))
  const [seen, setSeen] = useState(value)
  /* The rule moved under the field (an undo, a reset): show what it holds now. */
  if (value !== seen) {
    setSeen(value)
    setText(value === undefined ? '' : String(value))
  }
  return (
    <label className="brl__num">
      <input
        inputMode="numeric"
        aria-label={label}
        placeholder={`1–${max}`}
        value={text}
        onChange={(e) => {
          const t = e.target.value.replace(/\D/g, '').slice(0, 3)
          setText(t)
          const n = Number(t)
          const next = t !== '' && n >= 1 && n <= max ? n : undefined
          setSeen(next)
          onChange(next)
        }}
      />
      {unit && <span aria-hidden>{unit}</span>}
    </label>
  )
}

function Methods({ value, onChange }: { value: string[] | undefined; onChange: (m: string[] | undefined) => void }) {
  const list = value ?? []
  return (
    <Picker
      multiple
      label="Methods accepted"
      width="fill"
      placeholder="Any method"
      value={list}
      options={METHODS.map(methodOption)}
      onChange={(m) => {
        const next = list.includes(m) ? list.filter((x) => x !== m) : [...list, m]
        onChange(next.length ? next : undefined)
      }}
    />
  )
}

/* --- The band bar -----------------------------------------------------------------------------------------------------

   A plain range control (owner, 28 Nov: "functional and sales-friendly sliders", after the block bar with bubbles read
   as generated): a thin track in the three band colours, 0 and 100 at its ends, two round thumbs with their value under
   them. Pointing anywhere on the track reads that score out — "Score 52 · Ask for MFA" — which is the demo of what the
   bands do. Thumbs drag with the pointer, move by arrow keys (±5), Page keys (±10), Home and End, and snap to 5;
   `clampBands` keeps every band at least one step wide. A thumb grows a little on a spring while held; with reduced
   motion it does not. Motion props only — no CSS transform on a motion element. */

const SPRING = { type: 'spring', stiffness: 520, damping: 32, mass: 0.6 } as const

function BandBar({ l, onChange, onReset }: { l: RiskLadder; onChange: (b: { allow: number; deny: number }) => void; onReset?: () => void }) {
  const bands = bandsOf(l)
  const reduce = useReducedMotion()
  const move = reduce ? { duration: 0 } : SPRING
  const track = useRef<HTMLDivElement>(null)
  /* The latest bands, for a drag or a held key that moves faster than a render. */
  const now = useRef(bands)
  now.current = bands
  const [held, setHeld] = useState<'allow' | 'deny' | null>(null)

  const valueAt = (clientX: number) => {
    const r = track.current?.getBoundingClientRect()
    return r && r.width > 0 ? Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)) : 0
  }
  const shift = (which: 'allow' | 'deny', v: number) => {
    const b = now.current
    const next = clampBands(which === 'allow' ? v : b.allow, which === 'deny' ? v : b.deny, which)
    if (next.allow === b.allow && next.deny === b.deny) return
    now.current = next
    onChange(next)
  }

  const drag = (which: 'allow' | 'deny') => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const el = e.currentTarget
    el.focus()
    el.setPointerCapture?.(e.pointerId)
    setHeld(which)
    const onMove = (ev: PointerEvent) => shift(which, valueAt(ev.clientX))
    const stop = () => {
      setHeld(null)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', stop)
      el.removeEventListener('pointercancel', stop)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', stop)
    el.addEventListener('pointercancel', stop)
  }

  const keys = (which: 'allow' | 'deny') => (e: KeyboardEvent<HTMLButtonElement>) => {
    const at = now.current[which]
    const by: Record<string, number> = { ArrowLeft: -BAND_STEP, ArrowDown: -BAND_STEP, ArrowRight: BAND_STEP, ArrowUp: BAND_STEP, PageDown: -10, PageUp: 10 }
    let next: number | null = by[e.key] !== undefined ? at + by[e.key] : null
    if (e.key === 'Home') next = 0
    if (e.key === 'End') next = 100
    if (next === null) return
    e.preventDefault()
    shift(which, next)
  }

  const segs: { band: Band; left: number; width: number }[] = [
    { band: 'low', left: 0, width: bands.allow },
    { band: 'middle', left: bands.allow, width: bands.deny - bands.allow },
    { band: 'high', left: bands.deny, width: 100 - bands.deny },
  ]

  return (
    <div className="brl__bar">
      <div className="brl__rail">
        <span className="brl__end" aria-hidden>
          0
        </span>
        <div
          className="brl__track"
          ref={track}
        >
          {segs.map((s) => (
            <motion.span
              key={s.band}
              className={`brl__seg is-${s.band}`}
              initial={false}
              animate={{ left: `${s.left}%`, width: `${s.width}%` }}
              transition={move}
            />
          ))}
          {(['allow', 'deny'] as const).map((which) => (
            <motion.button
              key={which}
              type="button"
              role="slider"
              className={`brl__thumb${held === which ? ' is-held' : ''}`}
              initial={false}
              animate={{ left: `${bands[which]}%`, scale: held === which ? 1.15 : 1 }}
              transition={move}
              aria-label={which === 'allow' ? 'Middle band starts at' : 'High band starts at'}
              aria-valuemin={which === 'allow' ? BAND_STEP : bands.allow + BAND_STEP}
              aria-valuemax={which === 'allow' ? bands.deny - BAND_STEP : 100}
              aria-valuenow={bands[which]}
              onPointerDown={drag(which)}
              onKeyDown={keys(which)}
            >
              <span className="brl__val" aria-hidden>
                {bands[which]}
              </span>
            </motion.button>
          ))}
        </div>
        <span className="brl__end" aria-hidden>
          100
        </span>
      </div>
      {onReset && (
        <button type="button" className="brl__reset" onClick={onReset}>
          <RotateCcw size={12} strokeWidth={2} aria-hidden />
          Reset
        </button>
      )}
    </div>
  )
}
