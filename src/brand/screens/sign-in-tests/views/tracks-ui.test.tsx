import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { TrackRailProps } from './tracks/DistanceTrack'

/* What the risk and OS tracks hand the marker, so a test can move it as a person would: the real marker still draws,
   and a move is the handler the track gave it. (DistanceTrack draws its own module's marker, so it is read from the
   tree it returns instead.) */
const rails = vi.hoisted(() => [] as TrackRailProps[])
vi.mock('./tracks/DistanceTrack', async (o) => {
  const real = await o<typeof import('./tracks/DistanceTrack')>()
  return {
    ...real,
    TrackRail: (p: TrackRailProps) => {
      rails.push(p)
      return real.TrackRail(p)
    },
  }
})

import type { AccessDecision } from '../../../data'
import type { Band, Ruler } from '../../testing/boundaries'
import type { DeviceReport, StepUpRungs } from '../../testing/device-check'
import type { Variation } from '../layouts/assistant/what-if'
import { DistanceTrack } from './tracks/DistanceTrack'
import { OsFloorTrack } from './tracks/OsFloorTrack'
import { RiskTrack } from './tracks/RiskTrack'
import { WhatIfBanner, WhatIfChips } from './WhatIfStrip'

/* -----------------------------------------------------------------------------
   The tracks (spec 5 Dec, 4.2 and 4.3; section 13, Tracks) and the what-if banner, static markup and their own
   handlers: a marker on the evaluator's bands says one number, each edge is ticked once, no rung is Low, Medium or
   High, and a move only previews: the Run press is the one that runs. The spring and the drag are checked in the
   browser.
   -------------------------------------------------------------------------- */

/* The Design tenant's Corporate offices ruler for Kavya in the office, its step-up rungs and Emily's bands at 86, and
   Devon's Android floor (boundariesOf / deviceCheck on the fixture, spec 5 Dec, 5.2). */
const RULER: Ruler = {
  zoneId: 'corp-offices',
  rangeIndex: 0,
  centre: 'Pune',
  edge: 25,
  max: 100,
  bands: [
    { from: 0, to: 25, decision: '2fa' },
    { from: 26, to: 100, decision: 'deny' },
  ],
  now: 0,
  agrees: true,
}
const RUNGS: StepUpRungs = {
  rungs: [
    { from: 0, to: 39, level: 'low', caption: "Rule's own Then" },
    { from: 40, to: 69, level: 'medium', caption: 'Ask for MFA' },
    { from: 70, to: 100, level: 'high', caption: 'Deny' },
  ],
  score: 86,
  level: 'high',
}
const RISK_BANDS: Band[] = [
  { from: 0, to: 39, decision: '1fa' },
  { from: 40, to: 69, decision: '2fa' },
  { from: 70, to: 100, decision: 'deny' },
]
const ANDROID: NonNullable<DeviceReport['floor']> = { platform: 'android', required: '13', actual: '12' }
/** Devon's sign-in under the floor and at it, as the evaluator answers (DevicesView `decisionAt`). */
const devonAt = (v: string): AccessDecision | null => (Number.parseInt(v, 10) >= 13 ? '1fa' : 'deny')
const noop = () => {}

const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>)
const decode = (s: string) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
/** The words a person sees: the tags out, and what only a screen reader hears (`u-sr-only`) left out. */
const shown = (out: string) =>
  decode(out.replace(/<(\w+)[^>]*class="u-sr(?:-only)?"[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
/** How many times a whole number stands on its own in a text ("12" in "12 km", not in "120"). */
const timesSaid = (text: string, n: string) => text.match(new RegExp(`(?<![\\d.])${n}(?![\\d.])`, 'g'))?.length ?? 0
const textsOf = (out: string, cls: string) => [...out.matchAll(new RegExp(`<span class="${cls}(?: [^"]*)?"[^>]*>([^<]*)</span>`, 'g'))].map((m) => decode(m[1]))

type Props = Record<string, unknown>
/** Every element in the tree a component returned (the components in it are not called, so their props are read). */
function* walk(node: ReactNode): Generator<ReactElement<Props>> {
  if (Array.isArray(node)) {
    for (const n of node) yield* walk(n as ReactNode)
    return
  }
  if (!isValidElement(node)) return
  const el = node as ReactElement<Props>
  yield el
  yield* walk(el.props.children as ReactNode)
}
/** Press the button in a tree that says these words, as a person would. */
function press(tree: ReactNode, words: string): void {
  const el = [...walk(tree)].find((e) => e.props.children === words && typeof e.props.onClick === 'function')
  if (!el) throw new Error(`no press says "${words}"`)
  const onClick = el.props.onClick as () => void
  onClick()
}
/** The marker in a tree: the element handed `onMove`. */
function markerIn(tree: ReactNode): TrackRailProps {
  const el = [...walk(tree)].find((e) => typeof e.props.onMove === 'function')
  if (!el) throw new Error('no marker in the tree')
  return el.props as unknown as TrackRailProps
}

beforeEach(() => {
  rails.length = 0
})

describe('distance track', () => {
  it('says one distance on its marker and the edge once, over the bands’ own words', () => {
    const out = html(<DistanceTrack ruler={RULER} km={0} onPreview={noop} onRun={noop} reduced />)
    expect(textsOf(out, 'chk-track__name')).toEqual(['Distance from Pune'])
    expect(textsOf(out, 'chk-track__val')).toEqual(['0 km'])
    expect(textsOf(out, 'tband__tick')).toEqual(['25 km'])
    expect(textsOf(out, 'tband__label')).toEqual(['Allow with 2FA', 'Deny'])
    expect(out).toMatch(/<button type="button" role="slider" class="chk-track__thumb" aria-label="Distance from Pune" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-valuetext="0 km from Pune, Allow with 2FA" aria-describedby="([^"]+)"[^>]*><\/button>[\s\S]*<span id="\1" class="u-sr-only">Boundary 25 km<\/span>/)
    expect(out).not.toContain('Run at this distance')
    expect(out).not.toContain('bx-btn--brand')
  })

  it('on the edge itself the marker says nothing: the tick says the number', () => {
    const out = html(<DistanceTrack ruler={{ ...RULER, now: 25 }} km={25} onPreview={noop} onRun={noop} reduced />)
    expect(textsOf(out, 'chk-track__val')).toEqual([])
    expect(timesSaid(shown(out), '25')).toBe(1)
  })

  it('a place with no point to measure from: the marker is grey and says Can’t tell', () => {
    const out = html(<DistanceTrack ruler={{ ...RULER, now: null, agrees: false }} km={null} onPreview={noop} onRun={noop} reduced />)
    expect(out).toContain('<span class="chk-track__val is-start is-unplaced">Can&#x27;t tell</span>')
    expect(out).toMatch(/class="chk-track__thumb is-unplaced"/)
    expect(out).not.toContain('Run at this distance')
  })

  it('a moved marker previews; Run at this distance and Back show only off the ran distance', () => {
    const out = html(<DistanceTrack ruler={RULER} km={30} onPreview={noop} onRun={noop} onBack={noop} reduced />)
    expect(textsOf(out, 'chk-track__val')).toEqual(['30 km'])
    expect(out).toMatch(/aria-valuetext="30 km from Pune, Deny"/)
    expect(out).toMatch(/<div class="chk-track__acts"><button type="button" class="bx-btn bx-btn--neutral bx-btn--sm[^"]*"><svg[^>]*lucide-play[\s\S]*?<\/svg>Run at this distance<\/button><button type="button" class="bx-btn bx-btn--ghost bx-btn--sm[^"]*">Back<\/button><\/div>/)
  })

  it('bands either side of the edge with the same answer say it once; the edge is still ticked', () => {
    const denied: Ruler = { ...RULER, bands: [{ from: 0, to: 25, decision: 'deny' }, { from: 26, to: 100, decision: 'deny' }] }
    const out = html(<DistanceTrack ruler={denied} km={0} onPreview={noop} onRun={noop} reduced />)
    expect(textsOf(out, 'tband__label')).toEqual(['Deny'])
    expect(out.match(/class="tband__seg /g)).toHaveLength(1)
    expect(textsOf(out, 'tband__tick')).toEqual(['25 km'])
    /* What a screen reader hears of the marker is the band it stands on, as before. */
    expect(out).toMatch(/aria-valuetext="0 km from Pune, Deny"/)
  })

  it('while a chip’s banner holds Run and Back, the moved marker draws neither', () => {
    const out = html(<DistanceTrack ruler={RULER} km={26} onPreview={noop} onRun={noop} onBack={noop} acts={false} reduced />)
    expect(textsOf(out, 'chk-track__val')).toEqual(['26 km'])
    expect(out).toMatch(/aria-valuetext="26 km from Pune, Deny"/)
    expect(out).not.toContain('chk-track__acts')
    expect(out).not.toContain('Run at this distance')
  })

  it('moving the marker only previews; Escape and Back go back; only the Run press runs', () => {
    const onPreview = vi.fn()
    const onRun = vi.fn()
    const onBack = vi.fn()
    const marker = markerIn(DistanceTrack({ ruler: RULER, km: 0, onPreview, onRun, onBack, reduced: true }))
    marker.onMove(40)
    marker.onReset?.()
    expect(onPreview).toHaveBeenCalledWith(40)
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onRun).not.toHaveBeenCalled()
    const moved = DistanceTrack({ ruler: RULER, km: 40, onPreview, onRun, onBack, reduced: true })
    press(moved, 'Back')
    expect(onRun).not.toHaveBeenCalled()
    press(moved, 'Run at this distance')
    expect(onRun).toHaveBeenCalledTimes(1)
    expect(onRun).toHaveBeenCalledWith(40)
  })
})

describe('risk track', () => {
  it('says the score once, on its marker; ticks 40 and 70; the bands say decisions, never Low, Medium or High', () => {
    const out = html(<RiskTrack rungs={RUNGS} score={86} bands={RISK_BANDS} onPreview={noop} onRun={noop} reduced />)
    expect(textsOf(out, 'chk-track__name')).toEqual(['Device risk score'])
    expect(textsOf(out, 'chk-track__val')).toEqual(['86'])
    expect(textsOf(out, 'tband__tick')).toEqual(['40', '70'])
    expect(textsOf(out, 'tband__label')).toEqual(['Allow on 1 factor', 'Allow with 2FA', 'Deny'])
    expect(timesSaid(shown(out), '86')).toBe(1)
    expect(out).not.toMatch(/\b(Low|Medium|High)\b/i)
    expect(out).toMatch(/aria-label="Device risk score" aria-valuemin="0" aria-valuemax="100" aria-valuenow="86" aria-valuetext="86, Deny"/)
    expect(out).not.toContain('Run at this score')
  })

  it('with no score: "Risk · not stated", no marker, and the rungs still ticked', () => {
    const out = html(<RiskTrack rungs={{ ...RUNGS, score: null, level: 'medium' }} score={null} bands={RISK_BANDS} onPreview={noop} onRun={noop} reduced />)
    expect(textsOf(out, 'chk-track__name')).toEqual(['Risk · not stated'])
    expect(textsOf(out, 'chk-track__val')).toEqual([])
    expect(textsOf(out, 'tband__tick')).toEqual(['40', '70'])
    expect(out).toMatch(/class="chk-track__thumb is-empty" aria-label="Device risk score" aria-valuemin="0" aria-valuemax="100" aria-valuetext="Not stated"/)
    expect(out).not.toContain('aria-valuenow')
  })

  it('without the evaluator’s bands, the rungs alone, untold: Can’t tell said once, the rungs still ticked', () => {
    const out = html(<RiskTrack rungs={RUNGS} score={86} onPreview={noop} onRun={noop} reduced />)
    expect(textsOf(out, 'tband__label')).toEqual(["Can't tell"])
    expect(textsOf(out, 'tband__tick')).toEqual(['40', '70'])
    expect(out).not.toMatch(/\b(Low|Medium|High)\b/i)
  })

  it('moving the marker only previews; only Run at this score runs', () => {
    const onPreview = vi.fn()
    const onRun = vi.fn()
    const marker = markerIn(RiskTrack({ rungs: RUNGS, score: 86, bands: RISK_BANDS, onPreview, onRun, reduced: true }))
    marker.onMove(48)
    expect(onPreview).toHaveBeenCalledWith(48)
    expect(onRun).not.toHaveBeenCalled()
    const moved = RiskTrack({ rungs: RUNGS, score: 48, bands: RISK_BANDS, onPreview, onRun, onBack: noop, reduced: true })
    expect(html(moved)).toMatch(/aria-valuetext="48, Allow with 2FA"/)
    press(moved, 'Run at this score')
    expect(onRun).toHaveBeenCalledWith(48)
  })

  it('when its step-up gave the answer (`decided`), the marker and its rung take the answer’s tone; the score is still said once', () => {
    const out = html(<RiskTrack rungs={RUNGS} score={86} bands={RISK_BANDS} decided="deny" onPreview={noop} onRun={noop} reduced />)
    expect(out).toMatch(/^<div class="chk-track is-decided is-negative" data-rung="2">/)
    expect(textsOf(out, 'chk-track__val')).toEqual(['86'])
    expect(textsOf(out, 'tband__label')).toEqual(['Allow on 1 factor', 'Allow with 2FA', 'Deny'])
    expect(timesSaid(shown(out), '86')).toBe(1)
    /* A 2FA at 48 marks the middle rung, in 2FA's own tone (DECISION_BADGE_TONE). */
    const at48 = html(<RiskTrack rungs={{ ...RUNGS, score: 48, level: 'medium' }} score={48} bands={RISK_BANDS} decided="2fa" onPreview={noop} onRun={noop} reduced />)
    expect(at48).toMatch(/^<div class="chk-track is-decided is-positive-strong" data-rung="1">/)
  })

  it('nothing is marked without `decided`, with no score, or while a preview moves the marker off the ran score', () => {
    for (const out of [
      html(<RiskTrack rungs={RUNGS} score={86} bands={RISK_BANDS} onPreview={noop} onRun={noop} reduced />),
      html(<RiskTrack rungs={RUNGS} score={86} bands={RISK_BANDS} decided={null} onPreview={noop} onRun={noop} reduced />),
      html(<RiskTrack rungs={{ ...RUNGS, score: null, level: 'medium' }} score={null} bands={RISK_BANDS} decided="deny" onPreview={noop} onRun={noop} reduced />),
      html(<RiskTrack rungs={RUNGS} score={48} bands={RISK_BANDS} decided="deny" onPreview={noop} onRun={noop} onBack={noop} reduced />),
    ]) {
      expect(out).toMatch(/^<div class="chk-track">/)
      expect(out).not.toContain('data-rung')
    }
  })

  it('picks the rung as the strip draws it: neighbours with one answer are one band', () => {
    const joined: Band[] = [
      { from: 0, to: 39, decision: '2fa' },
      { from: 40, to: 69, decision: '2fa' },
      { from: 70, to: 100, decision: 'deny' },
    ]
    const at = (score: number, decided: AccessDecision) =>
      html(<RiskTrack rungs={{ ...RUNGS, score }} score={score} bands={joined} decided={decided} onPreview={noop} onRun={noop} reduced />)
    /* Two segments drawn, so Deny is the second (index 1), and 2FA at 50 the first. */
    expect(textsOf(at(86, 'deny'), 'tband__label')).toEqual(['Allow with 2FA', 'Deny'])
    expect(at(86, 'deny')).toMatch(/^<div class="chk-track is-decided is-negative" data-rung="1">/)
    expect(at(50, '2fa')).toMatch(/^<div class="chk-track is-decided is-positive-strong" data-rung="0">/)
    /* A rung that does not give the answer is never marked (the track still says the marker's tone). */
    expect(at(50, 'deny')).toMatch(/^<div class="chk-track is-decided is-negative">/)
  })
})

describe('OS floor track', () => {
  it('says the device’s version on its marker and the floor on its tick, each once', () => {
    const out = html(<OsFloorTrack floor={ANDROID} decisionAt={devonAt} onPreview={noop} onRun={noop} reduced />)
    expect(textsOf(out, 'chk-track__name')).toEqual(['Android version'])
    expect(textsOf(out, 'chk-track__val')).toEqual(['12'])
    expect(textsOf(out, 'tband__tick')).toEqual(['13'])
    expect(textsOf(out, 'tband__label')).toEqual(['Deny', 'Allow on 1 factor'])
    expect(timesSaid(shown(out), '12')).toBe(1)
    expect(timesSaid(shown(out), '13')).toBe(1)
    expect(out).not.toContain('Run on this version')
  })

  it('a Windows build at the floor is read as its release, and the tick says it alone', () => {
    const out = html(<OsFloorTrack floor={{ platform: 'windows', required: '11', actual: '10.0.22631' }} onPreview={noop} onRun={noop} reduced />)
    expect(textsOf(out, 'chk-track__val')).toEqual([])
    expect(textsOf(out, 'tband__tick')).toEqual(['11'])
    expect(out).not.toContain('10.0.22631')
    expect(out).toMatch(/aria-label="Windows version" aria-valuemin="8" aria-valuemax="14" aria-valuenow="11"/)
  })

  it('a previewed version shows Run on this version and Back; moving the marker only previews', () => {
    const onPreview = vi.fn()
    const onRun = vi.fn()
    const out = html(<OsFloorTrack floor={ANDROID} version="14" decisionAt={devonAt} onPreview={onPreview} onRun={onRun} onBack={noop} reduced />)
    expect(textsOf(out, 'chk-track__val')).toEqual(['14'])
    expect(out).toMatch(/aria-valuetext="14, Allow on 1 factor"/)
    expect(out).toMatch(/Run on this version<\/button><button type="button" class="bx-btn bx-btn--ghost bx-btn--sm[^"]*">Back<\/button>/)
    /* The line runs from 9 to 16 (three releases either side of 12 and 13): step 5 is Android 14. */
    const marker = rails.at(-1)!
    expect([marker.offset, marker.max]).toEqual([9, 7])
    marker.onMove(5)
    expect(onPreview).toHaveBeenLastCalledWith('14')
    /* Back on the device's own release is the device's own version: the ran sign-in, not a preview. */
    marker.onMove(3)
    expect(onPreview).toHaveBeenLastCalledWith('12')
    expect(onRun).not.toHaveBeenCalled()
  })

  it('a Windows build moved away and back is the build again, not its release', () => {
    const onPreview = vi.fn()
    html(<OsFloorTrack floor={{ platform: 'windows', required: '11', actual: '10.0.22631' }} onPreview={onPreview} onRun={noop} reduced />)
    const marker = rails.at(-1)!
    /* The line runs from 8 to 14: step 3 is release 11, the build's own. */
    marker.onMove(4)
    expect(onPreview).toHaveBeenLastCalledWith('12')
    marker.onMove(3)
    expect(onPreview).toHaveBeenLastCalledWith('10.0.22631')
  })
})

describe('what-if chips and banner', () => {
  const HOME: Variation = { key: 'from:home', label: 'From Home broadband', value: '', patch: { origin: 'home' } as Variation['patch'], field: 'address' }
  const TOR: Variation = { key: 'from:tor', label: 'From a Tor exit', value: '', patch: { origin: 'tor' } as Variation['patch'], field: 'address' }

  it('chips name each change, the one previewed on, with no counts', () => {
    const out = html(<WhatIfChips list={[HOME, TOR]} on="from:tor" onToggle={noop} />)
    expect(out).toMatch(/^<div class="chk-whatif" role="group" aria-labelledby="([^"]+)"><span id="\1" class="chk-whatif__label">What if<\/span><div class="chk-whatif__chips">/)
    /* The previewed chip is on (`is-on`) and says so to a screen reader (`aria-pressed`, spec 14.2.8). */
    expect(
      [...out.matchAll(/<span class="bx-chip ([^"]*)"><button type="button" class="bx-chip__main" aria-pressed="(true|false)">([^<]+)<\/button><\/span>/g)].map((m) => [m[3], m[1].includes('is-on'), m[2] === 'true']),
    ).toEqual([
      ['From Home broadband', false, false],
      ['From a Tor exit', true, true],
    ])
    expect(html(<WhatIfChips list={[]} on={null} onToggle={noop} />)).toBe('')
  })

  it('the banner says the change, its answer in grey with Preview, the reason, then Run with … and Back', () => {
    const out = html(<WhatIfBanner what={{ label: 'From Home broadband', decision: 'deny', reason: 'Rule 1 no longer matches', run: 'Run with Home broadband' }} onRun={noop} onBack={noop} reduced />)
    expect(shown(out)).toBe('What if From Home broadband Deny Preview Rule 1 no longer matches Run with Home broadband Back')
    /* A screen reader is told the answer once, politely: the chip keeps focus, and the banner opens away from it. */
    expect(out).toMatch(/^<span class="u-sr-only" aria-live="polite" aria-atomic="true">What if From Home broadband: Deny\. Rule 1 no longer matches<\/span><div class="chk-banner"/)
    expect(out).toContain('<span class="bx-badge bx-badge--neutral bx-decision-badge"><span class="bx-badge__label"')
    expect(out).toMatch(/class="bx-btn bx-btn--neutral bx-btn--sm[^"]*"><svg[^>]*lucide-play[\s\S]*?<\/svg>Run with Home broadband<\/button>/)
    expect(out).not.toContain('bx-btn--brand')
    /* Can't tell is grey words, never a badge. */
    expect(shown(html(<WhatIfBanner what={{ label: 'From a Tor exit', decision: null, reason: null, run: 'Run from a Tor exit' }} onBack={noop} reduced />))).toBe("What if From a Tor exit Can't tell Preview Back")
    /* Nothing previewed: no banner, and the live region stays, empty, so the next answer is heard. */
    expect(html(<WhatIfBanner what={null} onRun={noop} onBack={noop} reduced />)).toBe('<span class="u-sr-only" aria-live="polite" aria-atomic="true"></span>')
  })

  it('the banner’s Run press is the one that runs; Back runs nothing', () => {
    const onRun = vi.fn()
    const onBack = vi.fn()
    const tree = WhatIfBanner({ what: { label: 'From Home broadband', decision: 'deny', reason: null, run: 'Run with Home broadband' }, onRun, onBack, reduced: true })
    press(tree, 'Back')
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onRun).not.toHaveBeenCalled()
    press(tree, 'Run with Home broadband')
    expect(onRun).toHaveBeenCalledTimes(1)
  })
})
