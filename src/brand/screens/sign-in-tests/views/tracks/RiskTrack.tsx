import { Play } from 'lucide-react'
import type { JSX } from 'react'

import type { AccessDecision } from '../../../../data'
import { DECISION_BADGE_TONE } from '../../../../decision-words'
import { Button } from '../../../../kit'
import type { Band } from '../../../testing/boundaries'
import type { StepUpRungs } from '../../../testing/device-check'
import { edgesText, valueText } from '../../../testing/sign-in-fields'
import { TrackRail } from './DistanceTrack'
import '../checks.css'

/* -----------------------------------------------------------------------------
   The risk track (spec 5 Dec, 4.3), on a Trusted device profile's card: the device risk score on the step-up's three
   rungs, 0–39, 40–69 and 70–100 (device-check.ts `stepUpRungs`).

     Device risk score                                   "Risk · not stated" while the sign-in states none
                          48                             the marker's label: the only score on the view
     ├──────────────────┤ 40 ─────────┤ 70 ─────────┤    the rungs' edges, ticked once each
     Allow on 1 factor    Allow with 2FA   Deny          what this sign-in gets on each rung

   The bands are BandStrip's (section 13), so their words are the evaluator's decisions for this sign-in at each rung
   (boundariesOf(…).risk), never the rung's level: no Low, Medium or High is said. With no score there is no marker; a
   press on the track places one, as a preview. Only "Run at this score" runs.

   What decided (checkTruth): when the run's answer came from this profile's step-up (`decided`), the marker, its label
   and the rung under it take that answer's tone, so the track says the score is what decided — not the profile's
   Passes. The rung is BandStrip's own segment and words, picked by place (`data-rung`, checks.css), never drawn
   again; the score is still said once, on the marker. A preview drops the mark: it is no longer the ran score.
   -------------------------------------------------------------------------- */

const RISK_MAX = 100
const NAME = 'Device risk score'
const NOT_STATED = 'Risk · not stated'
const NOT_STATED_TEXT = 'Not stated'
const RUN = 'Run at this score'
const BACK = 'Back'

export interface RiskTrackProps {
  /** The profile's step-up rungs (device-check.ts `stepUpRungs`); `rungs.score` is the ran sign-in's score. */
  rungs: StepUpRungs
  /** The marker: the ran sign-in's score, or the one previewed; null when none is stated. */
  score: number | null
  /** What this sign-in gets on each rung (boundariesOf(…).risk.bands). Absent, the rungs alone, untold. */
  bands?: readonly Band[] | null
  /** The run's answer, when this profile's step-up gave it (checkTruth, the run's `outcome.stepUp`): the marker and
   *  the rung it stands on are drawn in that answer's tone. Absent or null, nothing is marked. */
  decided?: AccessDecision | null
  onPreview: (score: number) => void
  onRun: (score: number) => void
  /** Back to the ran sign-in: the Back press, and Escape on the marker. Absent, neither. */
  onBack?: () => void
  reduced: boolean
}

/** The place of the band a score stands on, counted as BandStrip draws its segments and words: neighbours with the
 *  same answer are one (TrackRail and BandStrip join them), so the band is the nth of each. Null off the bands. */
function rungAt(bands: readonly Band[], score: number): { index: number; band: Band } | null {
  let index = -1
  let last: Band | null = null
  for (const b of bands) {
    if (!(last && last.decision === b.decision && last.to + 1 === b.from)) index += 1
    last = b
    if (score >= b.from && score <= b.to) return { index, band: b }
  }
  return null
}

/** The device risk score on the step-up's rungs; the marker's label is the only score said. */
export function RiskTrack({ rungs, score, bands, decided, onPreview, onRun, onBack, reduced }: RiskTrackProps): JSX.Element {
  const edges = rungs.rungs.slice(1).map((r) => r.from)
  const strip: readonly Band[] = bands && bands.length > 0 ? bands : rungs.rungs.map((r) => ({ from: r.from, to: r.to, decision: null }))
  const previewing = score !== null && score !== rungs.score
  /* The ran score, on a run its step-up decided: the marker and the rung under it, in the answer's tone. The rung only
     where the band there gives that answer (it always does: the bands are the evaluator's own). */
  const mark = decided && score !== null && !previewing ? decided : null
  const rung = mark && score !== null ? rungAt(strip, score) : null
  const run = () => {
    if (score !== null) onRun(score)
  }
  return (
    <div
      className={`chk-track${mark ? ` is-decided is-${DECISION_BADGE_TONE[mark]}` : ''}`}
      data-rung={rung && rung.band.decision === mark ? rung.index : undefined}
    >
      <span className="chk-track__name">{score === null ? NOT_STATED : NAME}</span>
      <TrackRail
        name={NAME}
        max={RISK_MAX}
        value={score}
        label={score === null ? '' : String(score)}
        valueText={score === null ? NOT_STATED_TEXT : valueText(score, strip)}
        bands={strip}
        ticks={edges.map((e) => ({ at: e, label: String(e) }))}
        edges={edgesText(edges)}
        onMove={onPreview}
        onReset={onBack}
        reduced={reduced}
      />
      {previewing && (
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
