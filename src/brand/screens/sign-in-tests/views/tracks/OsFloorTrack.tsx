import { Play } from 'lucide-react'
import { useMemo, type JSX } from 'react'

import type { AccessDecision } from '../../../../data'
import { compareVersions } from '../../../../fingerprint'
import { Button } from '../../../../kit'
import type { Band } from '../../../testing/boundaries'
import type { DeviceReport } from '../../../testing/device-check'
import { bandAt, bandWords, edgesText } from '../../../testing/sign-in-fields'
import { TrackRail } from './DistanceTrack'
import '../checks.css'

/* -----------------------------------------------------------------------------
   The OS floor track (spec 5 Dec, 4.3; cut-list item 3), on a profile's card when it asks the device's platform for
   a version: releases on a line, the floor ticked once, the device's version on the marker.

     Android version
               12                                    the marker: the device's version as it states it
     ├─────────────────┤ 13 ──────────────────┤      the floor, ticked once (its own words: "13", "11")
     Deny                Allow on 1 factor           what this sign-in gets under the floor and at it

   The line is whole releases, a few either side of the floor and the device, so both stand clear of the ends.
   Windows names a release twice — 10.0.22631 on the device, 11 in a floor — so a dotted 10.x is read as the release
   its build belongs to, as the grader reads it (fingerprint.ts `compareVersions`). Moving the marker previews that
   release; only "Run on this version" runs.
   -------------------------------------------------------------------------- */

type Floor = NonNullable<DeviceReport['floor']>

/** Releases either side of the floor and the device. */
const PAD = 3
const NAME: Record<Floor['platform'], string> = { android: 'Android version', ios: 'iOS version', windows: 'Windows version', macos: 'macOS version' }
const RUN = 'Run on this version'
const BACK = 'Back'

/* A version's release: its first number; a dotted Windows 10.x by its build ("10.0.22631" is 11, "10.0.19045" is 10). */
function releaseOf(v: string, platform: Floor['platform']): number | null {
  const t = v.trim()
  if (platform === 'windows' && t.startsWith('10.')) return (compareVersions(t, '11', 'windows') ?? -1) >= 0 ? 11 : 10
  const n = Number.parseInt(t, 10)
  return Number.isFinite(n) ? n : null
}

/* The version the marker states as its label: as the device says it, but a dotted Windows 10.x by its release. */
function versionWord(v: string, platform: Floor['platform']): string {
  const r = releaseOf(v, platform)
  return platform === 'windows' && v.trim().startsWith('10.') && r !== null ? String(r) : v.trim()
}

export interface OsFloorTrackProps {
  /** device-check.ts `DeviceReport.floor`: the platform, the version the profile asks for, and the device's own. */
  floor: Floor
  /** The marker's version while one is previewed; absent, the device's own (`floor.actual`). */
  version?: string | null
  /** What the sign-in gets with the device on a version (the evaluator, asked once under the floor and once at it). */
  decisionAt?: (version: string) => AccessDecision | null
  onPreview: (version: string) => void
  onRun: (version: string) => void
  /** Back to the ran sign-in: the Back press, and Escape on the marker. Absent, neither. */
  onBack?: () => void
  reduced: boolean
}

/** The device's OS version against the profile's floor; the floor and the version are each said once. */
export function OsFloorTrack({ floor, version, decisionAt, onPreview, onRun, onBack, reduced }: OsFloorTrackProps): JSX.Element | null {
  const { platform, required, actual } = floor
  const req = releaseOf(required, platform)
  const act = actual ? releaseOf(actual, platform) : null
  /* The line stays where the ran sign-in put it while a preview moves the marker. */
  const lo = req === null ? 0 : Math.max(0, Math.min(req, act ?? req) - PAD)
  const hi = req === null ? 0 : Math.max(req, act ?? req) + PAD
  const bands = useMemo<Band[]>(() => {
    if (req === null) return []
    const meets: Band = { from: req - lo, to: hi - lo, decision: decisionAt ? decisionAt(required) : null }
    if (req <= lo) return [meets]
    return [{ from: 0, to: req - lo - 1, decision: decisionAt ? decisionAt(String(req - 1)) : null }, meets]
  }, [req, lo, hi, required, decisionAt])
  if (req === null) return null

  const shown = version ?? actual
  const at = shown ? releaseOf(shown, platform) : null
  const step = at === null ? null : Math.min(hi - lo, Math.max(0, at - lo))
  const label = shown ? versionWord(shown, platform) : ''
  const band = step === null ? undefined : bandAt(bands, step)
  const previewing = version !== undefined && version !== null && version !== actual
  const run = () => {
    if (version) onRun(version)
  }
  /* Back on the device's own release, the device's own version: so a Windows build moved away and back is the ran
     sign-in again, not a preview of "11". */
  const move = (s: number) => onPreview(actual && act !== null && lo + s === act ? actual : String(lo + s))
  return (
    <div className="chk-track">
      <span className="chk-track__name">{NAME[platform]}</span>
      <TrackRail
        name={NAME[platform]}
        max={hi - lo}
        offset={lo}
        value={step}
        label={label}
        valueText={band ? `${label}, ${bandWords(band)}` : label}
        bands={bands}
        ticks={[{ at: req - lo, label: required }]}
        edges={edgesText([required])}
        onMove={move}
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
