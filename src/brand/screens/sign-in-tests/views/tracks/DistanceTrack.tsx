import { Play } from 'lucide-react'
import { motion } from 'motion/react'
import { useId, useRef, type JSX, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'

import { CANT_TELL } from '../../../../decision-words'
import { Button } from '../../../../kit'
import type { Band, Ruler } from '../../../testing/boundaries'
import { BandStrip } from '../../../testing/SignInFields'
import { edgesText, rulerReading } from '../../../testing/sign-in-fields'
import '../checks.css'

/* -----------------------------------------------------------------------------
   The tracks (spec 5 Dec, 4.2 and 4.3; section 13, Tracks): a marker on the evaluator's own bands, for the one
   number a check turns on — how far from a range, a risk score, an OS version.

     Distance from Pune
          0 km                                        the marker's label: the only number it says
          ●──────────────────────────┤ 25 km          BandStrip (SignInFields.tsx), never redrawn
          Allow with 2FA               Deny
                                    [▶ Run at this distance] [Back]   while a preview is on

   The marker is a slider as RiskLadder writes its thumbs: a motion thumb that springs to where it is moved, arrows
   ±1 (Shift ±5), Home and End, Escape back. Moving it only previews (`onPreview`); release runs nothing. The Run press
   runs (`onRun`), and only while the marker is off the ran sign-in's value: at the ran value it would run the same
   sign-in again with its place said as a distance.

   TrackRail is the marker and the bands, shared by the three tracks (RiskTrack, OsFloorTrack); each track names its
   own scale, labels and buttons.
   -------------------------------------------------------------------------- */

/** A marker's move: RiskLadder's spring (board/RiskLadder.tsx `SPRING`), so a thumb moves the same way everywhere. */
const SPRING = { type: 'spring', stiffness: 520, damping: 32, mass: 0.6 } as const
const STILL = { duration: 0 } as const
/** Shift with an arrow moves this many steps. */
const BIG_STEP = 5
/** Near either end the marker's label stops centring on the marker, so it never leaves the track (a share, in %). */
const LABEL_EDGE_PCT = 8

const RUN = 'Run at this distance'
const BACK = 'Back'

export interface TrackRailProps {
  /** What the slider is, for a screen reader: "Distance from Pune", "Device risk score". */
  name: string
  /** The scale's last step; the first is 0. */
  max: number
  /** Added to a step for what a screen reader is told (an OS version's scale starts past 0). */
  offset?: number
  /** The marker, in steps; null draws none (a press places one). */
  value: number | null
  /** The marker's label: the one number the track says. Hidden while it is a tick's own label. */
  label: string
  valueText: string
  bands: readonly Band[]
  ticks: { at: number; label: string }[]
  /** The edges, said for a screen reader (`edgesText`). */
  edges: string
  /** The marker stands for no answer, in grey: the place has no point to measure from. */
  unplaced?: boolean
  onMove: (step: number) => void
  /** Escape: back to the ran sign-in. */
  onReset?: () => void
  reduced: boolean
}

/* Bands side by side that get the same answer, as one band: the edge between them is still ticked, but its words are
   not said twice ("Deny | Deny", or Can't tell on every rung). */
function joined(bands: readonly Band[]): Band[] {
  const out: Band[] = []
  for (const b of bands) {
    const last = out.at(-1)
    if (last && last.decision === b.decision && last.to + 1 === b.from) out[out.length - 1] = { ...last, to: b.to }
    else out.push(b)
  }
  return out
}

/** The marker and the bands under it. Moving the marker calls `onMove` with a step and nothing else. */
export function TrackRail(p: TrackRailProps): JSX.Element {
  const rail = useRef<HTMLDivElement | null>(null)
  const thumb = useRef<HTMLButtonElement | null>(null)
  const edgesId = useId()
  /* The latest step, for a drag or a held key that moves faster than a render (as RiskLadder's `now`). */
  const now = useRef(p.value)
  now.current = p.value
  const transition = p.reduced ? STILL : SPRING
  const offset = p.offset ?? 0

  const shift = (v: number) => {
    const next = Math.min(p.max, Math.max(0, Math.round(v)))
    if (next === now.current) return
    now.current = next
    p.onMove(next)
  }
  /* The step under the pointer: the track is max + 1 equal steps, as BandStrip lays its bands and ticks. */
  const stepAt = (clientX: number): number => {
    const r = rail.current?.getBoundingClientRect()
    if (!r || r.width <= 0) return now.current ?? 0
    return Math.floor(((clientX - r.left) / r.width) * (p.max + 1))
  }
  const press = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget
    el.setPointerCapture?.(e.pointerId)
    thumb.current?.focus({ preventScroll: true })
    shift(stepAt(e.clientX))
    const onMove = (ev: PointerEvent) => shift(stepAt(ev.clientX))
    const stop = () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', stop)
      el.removeEventListener('pointercancel', stop)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', stop)
    el.addEventListener('pointercancel', stop)
  }
  const keys = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape') {
      if (!p.onReset) return
      e.preventDefault()
      p.onReset()
      return
    }
    const step = e.shiftKey ? BIG_STEP : 1
    const by: Record<string, number> = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }
    let next: number | null = null
    /* With no marker yet, the first arrow places one at the start. */
    if (by[e.key] !== undefined) next = now.current === null ? 0 : now.current + by[e.key]
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = p.max
    if (next === null) return
    e.preventDefault()
    shift(next)
  }

  /* The marker sits in the middle of its step; a tick sits on the line between two steps. */
  const pct = (((p.value ?? 0) + 0.5) / (p.max + 1)) * 100
  const left = `${pct}%`
  const end = pct < LABEL_EDGE_PCT ? ' is-start' : pct > 100 - LABEL_EDGE_PCT ? ' is-end' : ''
  /* On a tick the tick already says the number, so the marker does not say it twice. */
  const showLabel = p.value !== null && p.label !== '' && !p.ticks.some((t) => t.label === p.label)

  return (
    <div className="chk-track__body">
      <div className="chk-track__vals" aria-hidden>
        {showLabel && (
          <motion.span className="chk-track__at" initial={false} animate={{ left }} transition={transition}>
            <span className={`chk-track__val${end}${p.unplaced ? ' is-unplaced' : ''}`}>{p.label}</span>
          </motion.span>
        )}
      </div>
      <div className="chk-track__bands">
        <BandStrip bands={joined(p.bands)} max={p.max} ticks={p.ticks} />
        <div ref={rail} className="chk-track__rail" onPointerDown={press}>
          <motion.button
            ref={thumb}
            type="button"
            role="slider"
            className={`chk-track__thumb${p.value === null ? ' is-empty' : ''}${p.unplaced ? ' is-unplaced' : ''}`}
            initial={false}
            animate={{ left }}
            transition={transition}
            aria-label={p.name}
            aria-valuemin={offset}
            aria-valuemax={offset + p.max}
            aria-valuenow={p.value === null ? undefined : offset + p.value}
            aria-valuetext={p.valueText}
            aria-describedby={p.edges ? edgesId : undefined}
            onKeyDown={keys}
          />
        </div>
      </div>
      {p.edges && (
        <span id={edgesId} className="u-sr-only">
          {p.edges}
        </span>
      )}
    </div>
  )
}

export interface DistanceTrackProps {
  /** boundariesOf(…).distance: the range, its edge and the bands the sign-in gets either side of it. */
  ruler: Ruler
  /** Where the marker stands: the ran sign-in's distance, or the one previewed; null when the place has no point. */
  km: number | null
  onPreview: (km: number) => void
  onRun: (km: number) => void
  /** Back to the ran sign-in: the Back press, and Escape on the marker. Absent, neither. */
  onBack?: () => void
  /** Its own Run at this distance and Back while the marker is off the ran distance (default). False where another
   *  press holds them: a range-edge chip's banner, while the chip has moved the marker. */
  acts?: boolean
  reduced: boolean
}

/** The distance from a zone's range, the edge ticked once and the marker's label the only distance said. */
export function DistanceTrack({ ruler, km, onPreview, onRun, onBack, acts = true, reduced }: DistanceTrackProps): JSX.Element {
  const previewing = km !== null && km !== ruler.now
  /* A previewed point is on the ruler itself, so its band is what that sign-in gets. */
  const reading = rulerReading({ ...ruler, now: km, agrees: previewing || ruler.agrees })
  const name = `Distance from ${ruler.centre}`
  const edge = `${ruler.edge} km`
  const run = () => {
    if (km !== null) onRun(km)
  }
  return (
    <div className="chk-track">
      <span className="chk-track__name">{name}</span>
      <TrackRail
        name={name}
        max={ruler.max}
        value={reading.at}
        label={km === null ? CANT_TELL : `${km} km`}
        valueText={reading.valueText}
        bands={ruler.bands}
        ticks={[{ at: ruler.edge + 1, label: edge }]}
        edges={edgesText([edge])}
        unplaced={!reading.placed}
        onMove={onPreview}
        onReset={onBack}
        reduced={reduced}
      />
      {previewing && acts && (
        <div className="chk-track__acts">
          <Button variant="secondary" size="sm" icon={Play} onClick={run}>
            {RUN}
          </Button>
          {onBack && (
            <Button variant="ghost" size="sm" onClick={onBack}>
              {BACK}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
