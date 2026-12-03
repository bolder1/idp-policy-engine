import { useMemo, useState, useSyncExternalStore } from 'react'
import { BellOff, KeyRound, Plane, ShieldAlert, type LucideIcon } from 'lucide-react'
import { Badge, Button } from '../kit'
import { Face } from '../faces'
import { useBrand } from '../store'
import { shows } from '../rollout'
import { HIDE_CHECKS } from '../tester'
import { Gauge } from './charts'
import { isFiltered, setBoardFilter, useBoardFilter } from './filter'
import { fmt, pct } from './format'
import { LICENSE, MFA, PHISHING, agoWord } from './seed'
import { FILTER, personAt, usePolicyFacts, useSignIns, useWeek } from './sources'
import { useTile } from './tile-context'
import { Clear, Fit, Head, Mark, Row } from './widget-kit'
import { ANONYMOUS, forRange, splitFor } from './week'

/* -----------------------------------------------------------------------------
   Four more widgets (rollout.ts dashboardMoreWidgets; owner, 2-3 Dec 2026:
   "more useful functions", Round 2): the ones the big identity consoles open
   with and this one did not have.

   · Identity score    one number for how well sign-ins are protected, worked
                       out from the tenant (MFA coverage, policy coverage,
                       phishing-resistant sign-ins, policies settled), and the
                       fixes that raise it most, each one press from its page.
   · Attack detections what the sign-in signals caught this week.
   · Locked-out users  people locked out after failed tries, to unlock.
   · Sign-ins on a map where the engine's week came from, on a world of dots.

   FABRICATED where the prototype models nothing (the attacks, the lockouts),
   like the rest of the Dashboard's seed (seed.ts): believable, and copied from
   no real tenant.
   -------------------------------------------------------------------------- */

/* rollout.ts dashboardDrills: the attacks, the locked-out people and the score's fixes each lead to their screen. */
const DRILLS = shows('dashboardDrills')

/* ---- identity score ----------------------------------------------------------------- */

/** How much each part of protection is worth, out of 100. */
const PARTS = { mfa: 35, coverage: 30, strong: 20, settled: 15 } as const

export function IdentityScore() {
  const store = useBrand()
  const { preview } = useTile()
  const f = usePolicyFacts()
  const apps = Math.max(1, store.apps.length)
  const now = {
    mfa: MFA.enrolled,
    coverage: f.covered.size / apps,
    strong: Math.min(1, PHISHING.share / PHISHING.target),
    settled: f.mine.length ? f.live.length / f.mine.length : 1,
  }
  const score = Math.round(PARTS.mfa * now.mfa + PARTS.coverage * now.coverage + PARTS.strong * now.strong + PARTS.settled * now.settled)
  const without = Math.round(LICENSE.users.used * (1 - MFA.enrolled))
  /* Each fix with the points it adds, the most first. */
  const fixes = [
    f.drafts.length > 0 && {
      key: 'drafts',
      title: `Finish ${f.drafts.length} ${f.drafts.length === 1 ? 'draft' : 'drafts'}`,
      gain: Math.round(PARTS.settled * (1 - now.settled) + (PARTS.coverage * f.waiting.length) / apps),
      /* dashboardDrills: the moved drafts wait in Under review. */
      go: () => store.go(DRILLS ? { name: 'policies', sub: 'moved' } : { name: 'policies' }),
    },
    f.bare.length > 0 && {
      key: 'bare',
      title: `Add a policy to ${f.bare.length} ${f.bare.length === 1 ? 'app' : 'apps'}`,
      gain: Math.round((PARTS.coverage * f.bare.length) / apps),
      /* dashboardDrills: the first of them, on its Policies tab, where a policy is added. */
      go: () => store.go(DRILLS ? { name: 'application', appId: f.bare[0].id, tab: 'policies' } : { name: 'applications' }),
    },
    now.mfa < 1 && { key: 'mfa', title: `Get ${fmt(without)} people a second method`, gain: Math.round(PARTS.mfa * (1 - now.mfa)), go: () => store.go({ name: 'methods' }) },
    now.strong < 1 && { key: 'strong', title: 'Move people to passkeys', gain: Math.round(PARTS.strong * (1 - now.strong)), go: () => store.go({ name: 'methods' }) },
  ]
    .filter((x): x is { key: string; title: string; gain: number; go: () => void } => !!x && x.gain > 0)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 3)
  return (
    <>
      <Head caption={score >= 80 ? 'Well protected' : score >= 60 ? 'Room to improve' : 'Needs attention'} />
      <div className="bdw-body bdw-score">
        <Gauge value={score / 100} label={`Identity score ${score} out of 100`} still={preview}>
          <b>{score}</b>
          <span>out of 100</span>
        </Gauge>
        {fixes.length === 0 ? (
          <Clear>Nothing left to fix</Clear>
        ) : (
          <ul className="bdw-fixes" aria-label="Top fixes">
            {fixes.map((x) => (
              <li key={x.key}>
                <button type="button" onClick={preview ? undefined : x.go}>
                  <span>{x.title}</span>
                  <b>+{x.gain}</b>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

/* ---- attack detections ---------------------------------------------------------------- */

/* Where each attack leads (dashboardDrills): the modelled refusals it matches in Sign-in activity, searched by where
   they came from (the Tor exit, the late-night sign-ins from Austin), or the setting that answers it. */
const ATTACK_GOES: Record<string, { name: 'sign-in-activity'; view: 'sign-ins'; q?: string } | { name: 'methods' }> = {
  spray: { name: 'sign-in-activity', view: 'sign-ins', q: 'Tor exit' },
  brute: { name: 'sign-in-activity', view: 'sign-ins' },
  fatigue: { name: 'methods' },
  travel: { name: 'sign-in-activity', view: 'sign-ins', q: 'Austin' },
}

const ATTACKS: { id: string; name: string; detail: string; week: number; ago: number; state: string; tone: 'negative' | 'notice' | 'neutral'; icon: LucideIcon }[] = [
  { id: 'spray', name: 'Password spraying', detail: 'Many accounts, one network', week: 412, ago: 38, state: 'Blocked', tone: 'negative', icon: ShieldAlert },
  { id: 'brute', name: 'Brute force', detail: 'One account, tried again and again', week: 160, ago: 190, state: 'Account locked', tone: 'notice', icon: KeyRound },
  { id: 'fatigue', name: 'MFA fatigue', detail: 'Push prompts declined in a row', week: 14, ago: 1440, state: 'Push paused', tone: 'notice', icon: BellOff },
  { id: 'travel', name: 'Impossible travel', detail: 'Two countries, too close in time', week: 6, ago: 360, state: 'Asked for MFA', tone: 'neutral', icon: Plane },
]

export function Attacks() {
  const store = useBrand()
  const { range, preview } = useTile()
  return (
    <>
      <Head caption="Caught by sign-in signals" />
      <div className="bdw-body">
        <Fit items={ATTACKS} pitch={52}>
          {(a) => (
            <Row
              key={a.id}
              lead={<Mark icon={a.icon} tone={a.tone === 'negative' ? 'bad' : a.tone === 'notice' ? 'warn' : 'plain'} />}
              title={a.name}
              sub={`${fmt(Math.max(1, forRange(a.week, range)))} attempts · ${agoWord(a.ago)}`}
              trail={<Badge tone={a.tone}>{a.state}</Badge>}
              /* Where the line has no Sign-in activity (Dev handoff, HIDE_CHECKS), only MFA fatigue's setting leads anywhere. */
              onClick={DRILLS && !preview && ATTACK_GOES[a.id] && !(HIDE_CHECKS && ATTACK_GOES[a.id].name === 'sign-in-activity') ? () => store.go(ATTACK_GOES[a.id]) : undefined}
            />
          )}
        </Fit>
      </div>
    </>
  )
}

/* ---- locked-out users ----------------------------------------------------------------- */

/** People locked out: positions in the directory, failed tries and minutes ago. */
const LOCKED: { person: number; tries: number; ago: number }[] = [
  { person: 3, tries: 6, ago: 12 },
  { person: 17, tries: 5, ago: 48 },
  { person: 9, tries: 8, ago: 130 },
  { person: 24, tries: 5, ago: 300 },
  { person: 13, tries: 7, ago: 720 },
]

/* Who was unlocked this visit. Kept for the visit only, like the sample requests: a reload locks them again. */
let unlocked: ReadonlySet<number> = new Set()
const listeners = new Set<() => void>()
function setUnlocked(person: number, on: boolean) {
  const next = new Set(unlocked)
  if (on) next.add(person)
  else next.delete(person)
  unlocked = next
  listeners.forEach((l) => l())
}
const useUnlocked = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => unlocked,
    () => unlocked,
  )

export function Lockouts() {
  const store = useBrand()
  const { preview } = useTile()
  const done = useUnlocked()
  const people = LOCKED.flatMap((l) => {
    const who = personAt(store.users, l.person)
    return who && !done.has(l.person) ? [{ ...l, who }] : []
  })
  const unlock = (person: number, name: string) => {
    setUnlocked(person, true)
    store.showToast(`${name} can sign in again`, { label: 'Undo', run: () => setUnlocked(person, false) })
  }
  return (
    <>
      <Head caption="After too many failed tries" />
      <div className="bdw-body">
        {people.length === 0 ? (
          <Clear>Nobody is locked out</Clear>
        ) : (
          <Fit items={people} pitch={52}>
            {(p) => (
              <Row
                key={p.who.id}
                lead={<Face kind="user" name={p.who.name} decorative />}
                title={p.who.name}
                sub={`${p.tries} failed tries · ${agoWord(p.ago)}`}
                onClick={DRILLS && !preview ? () => store.go({ name: 'users', q: p.who.name }) : undefined}
                trail={
                  !preview && (
                    <Button size="sm" variant="neutral" onClick={() => unlock(p.person, p.who.name)}>
                      Unlock
                    </Button>
                  )
                }
              />
            )}
          </Fit>
        )}
      </div>
    </>
  )
}

/* ---- sign-ins on a map ------------------------------------------------------------------- */

/* The land, drawn coarsely as outlines in degrees (longitude, latitude), only to decide which dots of the grid are
   land: a picture of the world, not a map to measure with. */
const LAND: [number, number][][] = [
  [[-168, 66], [-162, 70], [-140, 70], [-120, 72], [-95, 72], [-80, 68], [-62, 60], [-55, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-84, 29], [-90, 29], [-97, 26], [-97, 20], [-92, 18], [-87, 21], [-84, 15], [-78, 8], [-80, 9], [-86, 13], [-92, 15], [-105, 20], [-110, 24], [-112, 30], [-117, 32], [-124, 40], [-124, 48], [-130, 55], [-140, 60], [-152, 58], [-160, 60], [-166, 62]],
  [[-55, 60], [-44, 60], [-22, 70], [-18, 77], [-30, 83], [-60, 82], [-70, 78], [-58, 70]],
  [[-24, 64], [-14, 64], [-14, 66], [-22, 66]],
  [[-78, 8], [-72, 12], [-62, 10], [-52, 4], [-50, 0], [-44, -2], [-35, -6], [-35, -10], [-40, -22], [-48, -26], [-53, -34], [-58, -38], [-65, -42], [-68, -50], [-70, -55], [-74, -50], [-74, -40], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 0], [-77, 4]],
  [[-10, 36], [-9, 43], [-2, 44], [-4, 48], [0, 49], [4, 52], [8, 54], [8, 57], [5, 60], [8, 63], [15, 68], [20, 70], [28, 71], [40, 68], [44, 66], [40, 62], [30, 60], [28, 56], [30, 50], [36, 46], [28, 41], [26, 38], [22, 37], [20, 40], [16, 38], [12, 38], [10, 44], [5, 43], [0, 40], [-2, 37]],
  [[-6, 50], [2, 51], [1, 53], [-2, 56], [-3, 58], [-6, 58], [-5, 55], [-3, 54], [-5, 52]],
  [[-10, 52], [-6, 52], [-6, 55], [-8, 55], [-10, 54]],
  [[-17, 21], [-16, 28], [-10, 33], [-6, 36], [10, 37], [11, 33], [20, 31], [25, 32], [32, 31], [34, 28], [38, 18], [43, 12], [51, 12], [48, 5], [40, -3], [40, -15], [35, -24], [33, -30], [27, -34], [19, -35], [16, -29], [12, -17], [13, -8], [9, -1], [9, 4], [4, 6], [-4, 5], [-8, 4], [-13, 8], [-17, 14]],
  [[44, -13], [50, -15], [48, -25], [44, -24]],
  [[26, 41], [36, 36], [36, 32], [34, 28], [44, 12], [52, 15], [58, 22], [56, 26], [50, 30], [56, 27], [62, 25], [67, 24], [72, 21], [73, 16], [77, 8], [80, 10], [80, 15], [86, 20], [90, 22], [94, 17], [98, 10], [100, 4], [104, 1], [103, 6], [100, 13], [105, 9], [108, 12], [109, 20], [114, 22], [120, 24], [122, 30], [120, 36], [122, 40], [126, 38], [129, 35], [130, 42], [136, 46], [140, 48], [142, 54], [136, 56], [140, 60], [150, 59], [156, 52], [163, 58], [160, 61], [172, 62], [180, 66], [180, 72], [150, 72], [140, 73], [130, 72], [115, 74], [100, 78], [90, 76], [76, 73], [70, 70], [60, 70], [52, 68], [44, 66], [40, 62], [30, 60], [28, 56], [30, 50], [36, 46], [40, 44], [42, 42]],
  [[130, 31], [132, 34], [136, 34], [140, 36], [141, 41], [140, 42], [138, 38], [133, 35]],
  [[95, 5], [98, 4], [104, -1], [106, -6], [102, -4], [96, 2]],
  [[109, 1], [112, 3], [117, 7], [119, 1], [116, -4], [110, -3]],
  [[131, -1], [141, -3], [150, -10], [142, -9], [136, -5]],
  [[114, -22], [114, -26], [115, -34], [118, -35], [124, -34], [130, -32], [135, -35], [138, -35], [140, -38], [146, -39], [150, -37], [153, -32], [153, -25], [146, -19], [143, -14], [142, -11], [136, -12], [136, -15], [130, -15], [129, -14], [124, -16], [122, -18], [118, -20]],
  [[172, -34], [178, -38], [176, -41], [172, -41]],
  [[172, -41], [174, -41], [170, -46], [167, -46]],
]

/** Whether a point lies inside an outline (ray casting). */
function inside([x, y]: [number, number], poly: readonly [number, number][]): boolean {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

/* The map's frame: longitude -180..180 across, latitude 78..-58 down, one unit a degree. */
const TOP = 78
const BOTTOM = -58
const STEP = 3
/** The land's dots, worked out once. */
const DOTS: [number, number][] = (() => {
  const out: [number, number][] = []
  for (let lat = TOP - STEP / 2; lat > BOTTOM; lat -= STEP) {
    for (let lon = -180 + STEP / 2; lon < 180; lon += STEP) if (LAND.some((p) => inside([lon, lat], p))) out.push([lon + 180, TOP - lat])
  }
  return out
})()

/** Where each country's sign-ins are drawn: about its middle, in degrees. */
const COUNTRY_AT: Record<string, [number, number]> = {
  India: [78, 21],
  'United Kingdom': [-2, 54],
  'United States': [-98, 39],
  Germany: [10, 51],
  Singapore: [104, 1.3],
  'United Arab Emirates': [54, 24],
  Japan: [138, 36],
  Netherlands: [5, 52],
  France: [2, 46],
  Canada: [-106, 56],
  Australia: [134, -25],
}

export function SignInMap() {
  const { range, preview } = useTile()
  const { t } = useSignIns(range)
  const week = useWeek()
  const filter = useBoardFilter()
  const [at, setAt] = useState<string | null>(null)
  const places = useMemo(() => splitFor(week.places.map((p) => ({ ...p, rate: p.count ? p.blocked / p.count : 0 })), t.all), [week, t.all])
  const shown = places.filter((p) => COUNTRY_AT[p.key])
  const anon = places.find((p) => p.key === ANONYMOUS)
  const max = Math.max(1, ...shown.map((p) => p.count))
  const point = shown.find((p) => p.key === at)
  return (
    <>
      <Head caption={point ? `${point.label}: ${fmt(point.count)} sign-ins, ${pct(point.rate, 1)} blocked` : anon ? `Anonymous networks: ${fmt(anon.count)}` : 'Sign-ins by country'} />
      <div className="bdw-body bdw-mapbox">
        <svg viewBox={`0 0 360 ${TOP - BOTTOM}`} className="bdw-map" role="img" aria-label="Sign-ins by country, on a world map">
          {DOTS.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={0.9} className="bdw-map__land" />
          ))}
          {shown.map((p) => {
            const [lon, lat] = COUNTRY_AT[p.key]
            const r = 3 + 8 * Math.sqrt(p.count / max)
            const on = FILTER && isFiltered(filter, 'place', p.key)
            return (
              <g
                key={p.key}
                className={`bdw-map__spot${on ? ' is-on' : ''}${p.rate > 0.3 ? ' is-bad' : ''}`}
                onPointerEnter={() => setAt(p.key)}
                onPointerLeave={() => setAt((k) => (k === p.key ? null : k))}
                onClick={FILTER && !preview ? () => setBoardFilter({ kind: 'place', key: p.key, label: p.label }) : undefined}
              >
                <title>{`${p.label}: ${fmt(p.count)} sign-ins`}</title>
                <circle cx={lon + 180} cy={TOP - lat} r={r} />
                <circle cx={lon + 180} cy={TOP - lat} r={1.4} className="bdw-map__core" />
              </g>
            )
          })}
        </svg>
      </div>
    </>
  )
}
