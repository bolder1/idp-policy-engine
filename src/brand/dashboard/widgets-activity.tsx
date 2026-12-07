import { useMemo, useState } from 'react'
import { Check, Globe, KeyRound, ShieldCheck, Target } from 'lucide-react'
import { Badge, Button, Tip } from '../kit'
import { CANT_TELL } from '../decision-words'
import { Face } from '../faces'
import { AppLogo } from '../logos/AppLogo'
import { daysLeft } from '../migrate/legacy'
import { useBrand } from '../store'
import { enforces } from '../data'
import { DENY_REASON_WORD } from '../screens/testing/deny-reason'
import { appearanceNow } from '../appearance'
import { hourLabel, inWeekOrder } from '../region-time'
import { BarChart, CategoryBar, Donut, Gauge, HeatGrid, Spark, WaveChart, type ChartMark, type Part, type Series } from './charts'

/* rollout.ts dashboardMarkers: policy changes marked on Sign-ins over time. Design only. */
const MARKERS = shows('dashboardMarkers')
import { RAMP, SERIES_COLOR, beforeLine, figureCaption, fmt, pct, rangeCaption } from './format'
import { viewOf } from './model'
import {
  APP_SHARES,
  CHANNELS,
  EXPIRING,
  LICENSE,
  METHODS,
  MFA,
  MOST_BLOCKED,
  PHISHING,
  PLACES,
  REASON_SHARES,
  RISK_SIGNALS,
  SERIES_KEYS,
  SERIES_WORD,
  WEEKDAYS,
  busiest,
  busiestCell,
  change,
  delivery,
  funnel,
  signInSeries,
  split,
  totals,
  typicalWeek,
  weekGrid,
  type ChannelId,
  type SeriesKey,
} from './seed'
import { ALIVE, FILTER, NOW, ONE_STORY, personAt, pickAt, recentMix, timeAxis, useActivity, usePolicyFacts, useSignIns, useWeek, wholeWeekOf } from './sources'
import { isFiltered, passes, setBoardFilter, useBoardFilter, type BoardFilter } from './filter'
import { useLive } from './live'
import { forRange, loneReasonByApp, mostRefusedFirst, signalsFor, splitFor } from './week'
import type { DenyReason } from '../screens/testing/deny-reason'
import { onOldPolicy } from '../screens/sign-in-tests/activity'

/* rollout.ts oldPoliciesDecide: an app still on its old policy says so. Design only. */
const OLD_DECIDES = shows('oldPoliciesDecide')
import { pickOf, useTile } from './tile-context'
import { BarList, Clear, Count, Filter, Fit, Head, Legend, Mark, More, Row, Stat, Table, Trend, type BarItem } from './widget-kit'
import { shows } from '../rollout'
import { HIDE_CHECKS } from '../tester'

/* rollout.ts appsWithoutOrder: Apps without a sign-in policy, the most refused first. Design only. */
const REFUSED_FIRST = ONE_STORY && shows('appsWithoutOrder')
/* rollout.ts appsWithoutOpen: an app with a policy not active yet says Open policy and opens it. Design only. */
const OPEN_HELD = shows('appsWithoutOpen')
/* rollout.ts blockedWhere: one reason behind every refusal is the caption, and the bars are the apps. Design only. */
const BLOCKED_WHERE = ONE_STORY && shows('blockedWhere')
/* rollout.ts dashboardSignals: Risk signals counts what the engine's week raised. Design only. */
const SIGNALS = ONE_STORY && shows('dashboardSignals')

/** The 22 Nov copy round (rollout.ts dashboardPolish). */
const POLISH = shows('dashboardPolish')
/** Policy health tells moved policies apart from the admin's own drafts (rollout.ts healthMovedDrafts). */
const MOVED_DRAFTS = shows('healthMovedDrafts')

/* -----------------------------------------------------------------------------
   Posture and sign-in activity: what the tenant is exposed to, and what is
   happening at the door.

   Each number is said once on a board that holds the default set: the stat
   cards carry the totals, so the charts and breakdowns beside them split
   those totals rather than printing them again.
   -------------------------------------------------------------------------- */

/* ---- stats ----------------------------------------------------------------- */

const LONG_DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** The week's grid, read once per visit: the heatmap draws it and the Sign-ins card names its busiest day. */
let grid: number[][] | null = null
const theWeek = () => (grid ??= weekGrid(NOW))

/** The busiest moment of the range, as the Sign-ins card says it. On seven days, the heatmap's own busiest day. */
const busiestWord = (points: Parameters<typeof busiest>[0], range: Parameters<typeof busiest>[1]): string =>
  ONE_STORY && range === '7d' ? LONG_DAY[busiestCell(theWeek()).row] : busiest(points, range)

export function SignInsTotal() {
  const { range, preview } = useTile()
  const { points, t, before } = useSignIns(range)
  const d = change(t.all, before.all)
  return (
    <Stat
      value={<Count value={t.all} />}
      chip={<Trend change={d} />}
      line={beforeLine(d >= 0, range)}
      up={d >= 0}
      caption={`Busiest ${range === '24h' ? 'at' : 'on'} ${busiestWord(points, range)}`}
      spark={<Spark values={points.map((p) => p.allowed + p.mfa + p.blocked)} still={preview} />}
    />
  )
}

export function BlockedTotal() {
  const { range, preview } = useTile()
  const { points, t, before } = useSignIns(range)
  const d = change(t.blocked, before.blocked)
  return (
    <Stat
      value={<Count value={t.blocked} />}
      chip={<Trend change={d} good="down" />}
      line={beforeLine(d >= 0, range)}
      up={d >= 0}
      caption={`${pct(t.all ? t.blocked / t.all : 0, 1)} of all sign-ins`}
      spark={<Spark values={points.map((p) => p.blocked)} color="var(--dash-bad)" still={preview} />}
    />
  )
}

export function SuccessRate() {
  const { range, preview } = useTile()
  const { points, t, before } = useSignIns(range)
  /* Let in, with or without MFA: a sign-in the engine could not decide is not counted as let in (dashboardOneStory). */
  const now = t.all ? (t.allowed + t.mfa) / t.all : 0
  const was = before.all ? (before.allowed + before.mfa) / before.all : 0
  const d = now - was
  return (
    <Stat
      value={
        <>
          {(now * 100).toFixed(1)}
          <small>%</small>
        </>
      }
      chip={<Trend change={d} good="up" points />}
      line={beforeLine(d >= 0, range)}
      up={d >= 0}
      caption="Let in, with or without MFA"
      spark={<Spark values={points.map((p) => (p.allowed + p.mfa) / Math.max(1, p.allowed + p.mfa + p.blocked))} still={preview} />}
    />
  )
}

/* MFA coverage moves with the range, as every stat beside it does (dashboardOneStory): the trend is weekly, so seven days
   is the last week's step, thirty days the last four weeks', and a day a seventh of a week's. */
function mfaStep(range: Parameters<typeof beforeLine>[1]): number {
  const t = MFA.trend
  const last = t.length - 1
  if (range === '30d') return t[last] - t[Math.max(0, last - 4)]
  const week = t[last] - t[last - 1]
  return range === '24h' ? week / 7 : week
}

export function MfaCoverage() {
  const { preview, range } = useTile()
  const last = MFA.trend.length - 1
  const without = Math.round(LICENSE.users.used * (1 - MFA.enrolled))
  const step = mfaStep(range)
  return (
    <Stat
      value={
        <>
          <Count value={Math.round(MFA.enrolled * 100)} />
          <small>%</small>
        </>
      }
      chip={<Trend change={ONE_STORY ? step : MFA.trend[last] - MFA.trend[last - 1]} good="up" points />}
      line={ONE_STORY ? beforeLine(step >= 0, range) : `Up ${Math.round((MFA.trend[last] - MFA.trend[0]) * 100)} points in 8 weeks`}
      up
      caption={`${fmt(without)} users have no second method`}
      spark={<Spark values={MFA.trend} still={preview} />}
    />
  )
}

export function ActivePolicies() {
  const f = usePolicyFacts()
  return (
    <Stat
      value={<Count value={f.live.length} />}
      line={`Deciding for ${f.covered.size} ${f.covered.size === 1 ? 'app' : 'apps'}`}
      caption={`Of ${f.mine.length} sign-in ${f.mine.length === 1 ? 'policy' : 'policies'}`}
    />
  )
}

/* ---- posture ---------------------------------------------------------------- */

export function Phishing() {
  const { preview } = useTile()
  const last = PHISHING.trend.length - 1
  return (
    <>
      <Head caption="Passkeys and hardware tokens" />
      <div className="bdw-body bdw-gaugebox">
        <Gauge value={PHISHING.share} target={PHISHING.target} label={`${pct(PHISHING.share)} of sign-ins are phishing-resistant, against a target of ${pct(PHISHING.target)}`} still={preview}>
          <b>{pct(PHISHING.share)}</b>
          <span>of sign-ins</span>
        </Gauge>
        <p className="bdw-foot">
          <span>
            <Target size={14} strokeWidth={2} aria-hidden />
            Target {pct(PHISHING.target)}
          </span>
          <Trend change={PHISHING.trend[last] - PHISHING.trend[0]} good="up" points />
        </p>
      </div>
    </>
  )
}

export function Coverage() {
  const store = useBrand()
  const f = usePolicyFacts()
  /* An app its old policy still decides is named apart, so No policy plus Policy not active is the apps-without count. */
  const parts: Part[] = [
    { key: 'on', label: 'Active policy', value: f.covered.size, color: RAMP[0] },
    ...(f.onOld.length ? [{ key: 'old', label: 'Old policy decides', value: f.onOld.length, color: RAMP[1] }] : []),
    { key: 'wait', label: 'Policy not active', value: f.waiting.length - f.onOld.length, color: RAMP[2] },
    { key: 'none', label: 'No policy', value: f.bare.length, color: RAMP[4] },
  ]
  return (
    <>
      <Head caption={`${store.apps.length} apps`} />
      <div className="bdw-body bdw-catbox">
        <CategoryBar parts={parts} label="Policy coverage" />
        <Legend parts={parts} as="count" columns />
      </div>
    </>
  )
}

export function AppsWithout() {
  const store = useBrand()
  const { preview } = useTile()
  const f = usePolicyFacts()
  /* appsWithoutOrder: the app costing the most refused sign-ins first, whatever the board is narrowed to. */
  const gaps = REFUSED_FIRST ? mostRefusedFirst(f.gaps, wholeWeekOf(store)) : f.gaps
  return (
    <>
      <Head caption={gaps.length ? `${gaps.length} of ${store.apps.length} apps` : undefined} />
      <div className="bdw-body">
        {gaps.length === 0 ? (
          <Clear>Every app has an active policy</Clear>
        ) : (
          <Fit items={gaps} pitch={52}>
            {(a) => {
              /* appsWithoutOpen: an app whose policy is not active yet opens that policy in the builder, where Activate is. */
              const held = OPEN_HELD && f.waiting.includes(a) ? f.mine.find((p) => p.appIds.includes(a.id) && !enforces(p)) : undefined
              return (
                <Row
                  key={a.id}
                  lead={<AppLogo appId={a.id} name={a.name} size={28} />}
                  title={a.name}
                  sub={OLD_DECIDES && onOldPolicy(a.id, store.policies) ? 'Old policy decides' : f.waiting.includes(a) ? 'Policy not active' : a.protocol}
                  trail={
                    !preview && (
                      <Button
                        size="sm"
                        variant="link"
                        onClick={() => store.go(held ? { name: 'board', policyId: held.id } : { name: 'application', appId: a.id, tab: 'policies' })}
                      >
                        {held ? 'Open policy' : 'Add policy'}
                      </Button>
                    )
                  }
                />
              )
            }}
          </Fit>
        )}
      </div>
      <More onClick={() => store.go({ name: 'applications' })}>Apps</More>
    </>
  )
}

export function Health() {
  const store = useBrand()
  const { preview } = useTile()
  const f = usePolicyFacts()
  const perApp = new Map<string, number>()
  for (const p of f.live) for (const a of p.appIds) perApp.set(a, (perApp.get(a) ?? 0) + 1)
  const overlaps = [...perApp.values()].filter((n) => n > 1).length
  const policies = () => store.go({ name: 'policies' })
  /* healthMovedDrafts: a moved policy not active yet is not unfinished work; its old policy still decides. */
  const moved = MOVED_DRAFTS ? f.drafts.filter((p) => p.movedFrom?.length) : []
  const own = MOVED_DRAFTS ? f.drafts.filter((p) => !p.movedFrom?.length) : f.drafts
  const checks = [
    { n: own.length, one: 'draft not finished', many: 'drafts not finished', ok: 'No drafts waiting', fix: 'Finish', go: () => (own.length === 1 ? store.go({ name: 'board', policyId: own[0].id }) : policies()) },
    ...(MOVED_DRAFTS
      ? [{ n: moved.length, one: 'moved policy not active yet', many: 'moved policies not active yet', note: 'Old policy still decides', ok: 'Every moved policy is active', fix: 'Review', go: () => store.go({ name: 'policies', sub: 'moved' }) }]
      : []),
    { n: f.inactive.length, one: 'policy inactive', many: 'policies inactive', ok: 'No inactive policies', fix: 'Review', go: policies },
    { n: f.watching.length, one: 'policy only monitoring', many: 'policies only monitoring', ok: 'No policy only monitoring', fix: 'Review', go: policies },
    { n: overlaps, one: 'app with two active policies', many: 'apps with two active policies', ok: 'No app has two active policies', fix: 'Fix', go: () => store.go({ name: 'applications' }) },
  ]
  /* What needs a look first, then what passed: a health check says both. */
  const items = [...checks.filter((c) => c.n > 0), ...checks.filter((c) => c.n === 0)]
  const open = checks.filter((c) => c.n > 0).length
  return (
    <>
      <Head caption={open ? `${open} of ${checks.length} checks need a look` : 'Every check passed'} />
      <div className="bdw-body">
        <Fit items={items} pitch={52}>
          {(i) =>
            i.n > 0 ? (
              <Row
                key={i.one}
                lead={<b className="bdw-num">{i.n}</b>}
                title={i.n === 1 ? i.one : i.many}
                sub={'note' in i ? i.note : undefined}
                trail={
                  !preview && (
                    <Button size="sm" variant="neutral" onClick={i.go}>
                      {i.fix}
                    </Button>
                  )
                }
              />
            ) : (
              <Row key={i.one} lead={<Mark icon={Check} tone="good" />} title={<span className="bdw-passed">{i.ok}</span>} />
            )
          }
        </Fit>
      </div>
    </>
  )
}

export function Expiring() {
  const store = useBrand()
  const items = useMemo(
    () =>
      [...EXPIRING.map((e) => ({ ...e, where: e.app == null ? 'Your tenant' : (pickAt(store.apps, e.app)?.name ?? 'An app') })), { what: 'License', where: LICENSE.plan, days: daysLeft(NOW, LICENSE.renews) }].sort(
        (a, b) => a.days - b.days,
      ),
    [store.apps],
  )
  return (
    <>
      <Head caption="By days left" />
      <div className="bdw-body">
        <Fit items={items} pitch={52}>
          {(e) => (
            <Row
              key={`${e.what}${e.where}`}
              lead={<Mark icon={e.what === 'License' ? ShieldCheck : e.what.startsWith('Domain') ? Globe : KeyRound} tone={e.days <= 14 ? 'bad' : e.days <= 30 ? 'warn' : 'plain'} />}
              title={e.what}
              sub={e.where}
              trail={<Badge tone={e.days <= 14 ? 'negative' : e.days <= 30 ? 'notice' : 'neutral'}>{e.days} days</Badge>}
            />
          )}
        </Fit>
      </div>
    </>
  )
}

export function RiskyUsers() {
  const store = useBrand()
  const { range, preview } = useTile()
  const filter = useBoardFilter()
  const { t } = useSignIns(range)
  const week = useWeek()
  /* dashboardOneStory: the people the engine's week refused most, each with the reason that refused them most. */
  const people = ONE_STORY
    ? week.people.map((p) => ({ id: p.key, name: p.label, reason: p.reason, count: Math.max(1, forRange(p.blocked, range)) }))
    : MOST_BLOCKED.flatMap((m) => {
        const who = personAt(store.users, m.person)
        return who ? [{ id: who.id, name: who.name, reason: m.reason, count: Math.max(1, Math.round(t.blocked * m.share)) }] : []
      })
  return (
    <>
      <Head caption={rangeCaption(range, 'Blocked sign-ins')} />
      <div className="bdw-body">
        {people.length === 0 ? (
          <Clear>No sign-in was blocked</Clear>
        ) : (
          <Fit items={people} pitch={52}>
            {(p) => (
              <Row
                key={p.id}
                lead={<Face kind="user" name={p.name} decorative />}
                title={p.name}
                sub={DENY_REASON_WORD[p.reason]}
                trail={<b className="bdw-num">{fmt(p.count)}</b>}
                /* dashboardFilter: a press narrows the board to the person. */
                onClick={FILTER && ONE_STORY && !preview ? () => setBoardFilter({ kind: 'person', key: p.name, label: p.name }) : undefined}
              />
            )}
          </Fit>
        )}
      </div>
      {!HIDE_CHECKS && <More onClick={() => store.go(FILTER ? activityRoute(filter) : { name: 'sign-in-activity', view: 'sign-ins' })}>Sign-in activity</More>}
    </>
  )
}

/* ---- sign-ins over time ------------------------------------------------------- */

const SERIES_FILTER: { value: 'all' | SeriesKey; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'allowed', label: 'Allowed' },
  { value: 'mfa', label: 'Asked for MFA' },
  { value: 'blocked', label: 'Blocked' },
]

export function SignIns() {
  const ctx = useTile()
  const { range, preview, tile } = ctx
  const { points } = useSignIns(range)
  const store = useBrand()
  /* dashboardMarkers: each policy change in the range, at the point it falls in; several in one point are said together. */
  const marks = useMemo<ChartMark[]>(() => {
    if (!MARKERS || points.length === 0) return []
    const step = points.length > 1 ? points[1].at.getTime() - points[0].at.getTime() : 3_600_000
    const end = points[points.length - 1].at.getTime() + step
    return store.changeLog.flatMap((c) => {
      const t = new Date(c.at).getTime()
      if (t < points[0].at.getTime() || t >= end) return []
      const index = Math.min(points.length - 1, Math.floor((t - points[0].at.getTime()) / step))
      return [{ index, label: `Changed ${c.policyName}` }]
    })
  }, [points, store.changeLog])
  const pick = pickOf(ctx, ['all', 'allowed', 'mfa', 'blocked'] as const)
  const shown = SERIES_KEYS.filter((k) => pick === 'all' || k === pick)
  /* Drawn from the foot up: blocked is a thin red band along the axis, and the chart's outline is ink. */
  const series: Series[] = [...shown].reverse().map((k) => ({ key: k, label: SERIES_WORD[k], color: SERIES_COLOR[k], values: points.map((p) => p[k]) }))
  const axis = timeAxis(points, range)
  const Chart = viewOf(tile)?.id === 'bars' ? BarChart : WaveChart
  return (
    <>
      <Head caption={rangeCaption(range, 'Sign-ins')}>
        <Filter label="Sign-ins shown" value={pick} options={SERIES_FILTER} />
      </Head>
      <div className="bdw-body bdw-chartbox">
        {/* With one series picked, the filter already names it (dashboardPolish): the key is for telling colours apart. */}
        {!(POLISH && shown.length === 1) && (
          <ul className="bdw-keys" aria-hidden>
            {shown.map((k) => (
              <li key={k}>
                <i style={{ background: SERIES_COLOR[k] }} />
                {SERIES_WORD[k]}
              </li>
            ))}
          </ul>
        )}
        <Chart key={`${pick}${range}`} series={series} labels={axis.labels} ticks={axis.ticks} still={preview} marks={marks} />
      </div>
    </>
  )
}

/* "06:00", or "6 am" on Preferences → Region and time's 12-hour clock (Design only). */
const hourWord = (h: number) => (appearanceNow().clock === '12' ? hourLabel(h, '12') : `${String(h).padStart(2, '0')}:00`)

export function Heatmap() {
  /* dashboardOneStory: the seven days the 7-day range covers, scaled to the engine's week, so the busiest day is the one
     the Sign-ins card names and the cells add up to its total. Before it, a typical week. */
  const total = useWeek().totals.all
  const scaled = useMemo(() => {
    if (!ONE_STORY) return typicalWeek()
    const g = theWeek()
    const sum = g.flat().reduce((a, b) => a + b, 0) || 1
    return g.map((r) => r.map((v) => Math.round((v * total) / sum)))
  }, [total])
  /* Monday first, or Sunday first under Region and time's First day of week: the rows and their names turn together. */
  const week = useMemo(() => inWeekOrder(scaled), [scaled])
  const days = inWeekOrder(WEEKDAYS)
  const longDays = inWeekOrder(LONG_DAY)
  const [at, setAt] = useState<{ row: number; col: number } | null>(null)
  const top = useMemo(() => {
    if (ONE_STORY) return busiestCell(week)
    let best = { row: 0, col: 0 }
    for (let row = 0; row < week.length; row++) {
      for (let col = 0; col < week[row].length; col++) if (week[row][col] > week[best.row][best.col]) best = { row, col }
    }
    return best
  }, [week])
  const rest = ONE_STORY ? `Busiest on ${longDays[top.row]}, most at ${hourWord(top.col)}` : `Busiest on ${longDays[top.row]} at ${hourWord(top.col)}`
  return (
    <>
      <Head caption={at ? `${longDays[at.row]} at ${hourWord(at.col)}: about ${fmt(week[at.row][at.col])} sign-ins` : rest} />
      <div className="bdw-body bdw-heatbox">
        <HeatGrid cells={week} rowLabels={days} colLabel={hourWord} onPoint={setAt} />
        <p className="bdw-scale" aria-hidden>
          Fewer
          <span className="bdc-heat__key">
            <i className="is-l0" />
            <i className="is-l1" />
            <i className="is-l2" />
            <i className="is-l3" />
            <i className="is-l4" />
          </span>
          More
        </p>
      </div>
    </>
  )
}

/* ---- breakdowns ----------------------------------------------------------------- */

/** The reasons the range's refusals were refused: the engine's week (dashboardOneStory), else the seed's shares. */
function useReasons(blocked: number): { reason: DenyReason; count: number }[] {
  const week = useWeek()
  if (ONE_STORY) return splitFor(week.reasons, blocked)
  const counts = split(blocked, REASON_SHARES.map((r) => r.share))
  return REASON_SHARES.map((r, i) => ({ reason: r.reason, count: counts[i] }))
}

export function Blocked() {
  const store = useBrand()
  const { range, tile, preview } = useTile()
  const { t } = useSignIns(range)
  const reasons = useReasons(t.blocked)
  const filter = useBoardFilter()
  const open = () => store.go(FILTER ? activityRoute(filter) : { name: 'sign-in-activity', view: 'sign-ins' })
  /* dashboardOneStory: a reason opens Sign-in activity on that reason's refusals. dashboardFilter: it narrows the board
     to them instead, and the Sign-in activity link takes the board's filter with it. */
  const openOn = (reason: DenyReason) =>
    FILTER
      ? () => setBoardFilter({ kind: 'reason', key: reason, label: DENY_REASON_WORD[reason] })
      : ONE_STORY
        ? () => store.go({ name: 'sign-in-activity', view: 'sign-ins', reason })
        : open
  const donut = viewOf(tile)?.id === 'donut'
  /* blockedWhere: one reason behind every refusal is said once, as the caption; the bars say where they happened. */
  const week = useWeek()
  const facts = usePolicyFacts()
  const lone = BLOCKED_WHERE ? loneReasonByApp(week, t.blocked) : null
  const openApp = (id: string, name: string) =>
    FILTER ? () => setBoardFilter({ kind: 'app', key: id, label: name }) : () => store.go({ name: 'sign-in-activity', view: 'sign-ins', appId: id })
  const parts: Part[] = lone
    ? lone.apps.map((a, i) => ({ key: a.key, label: a.label, value: a.count, color: RAMP[i % RAMP.length] }))
    : reasons.map((r, i) => ({ key: r.reason, label: DENY_REASON_WORD[r.reason], value: r.count, color: RAMP[i % RAMP.length] }))
  const items: BarItem[] = lone
    ? lone.apps.map((a) => ({
        key: a.key,
        label: a.label,
        value: a.count,
        lead: <AppLogo appId={a.key} name={a.label} size={18} />,
        hint: facts.covered.has(a.key) ? undefined : 'No active policy',
        onClick: preview || (HIDE_CHECKS && !FILTER) ? undefined : openApp(a.key, a.label),
        on: FILTER ? isFiltered(filter, 'app', a.key) : undefined,
      }))
    : parts.map((p) => ({
        key: p.key,
        label: p.label,
        value: p.value,
        onClick: preview || (HIDE_CHECKS && !FILTER) ? undefined : openOn(p.key as DenyReason),
        on: FILTER ? isFiltered(filter, 'reason', p.key) : undefined,
      }))
  return (
    <>
      <Head caption={lone ? DENY_REASON_WORD[lone.reason] : rangeCaption(range, 'Reasons')} />
      {parts.length === 0 ? (
        <div className="bdw-body">
          <Clear>No sign-in was blocked</Clear>
        </div>
      ) : donut ? (
        <div className="bdw-body bdw-donutbox">
          <Donut parts={parts} caption="Blocked" still={preview} />
          <Legend parts={parts} fit />
        </div>
      ) : (
        <div className="bdw-body">
          <BarList tone="bad" items={items} />
        </div>
      )}
      {!HIDE_CHECKS && <More onClick={open}>Sign-in activity</More>}
    </>
  )
}

export function TopApps() {
  const store = useBrand()
  const { range, tile, preview } = useTile()
  const { t } = useSignIns(range)
  const week = useWeek()
  /* dashboardOneStory: the apps the engine's week signed in to most, split so the whole list adds up to the range's
     sign-ins; the board shows the first eight. */
  const apps = ONE_STORY
    ? splitFor(week.apps, t.all)
        .slice(0, APP_SHARES.length)
        .flatMap((r) => {
          const app = store.apps.find((a) => a.id === r.key)
          return app ? [{ app, count: r.count, share: t.all ? r.count / t.all : 0 }] : []
        })
    : store.apps.slice(0, APP_SHARES.length).map((a, i) => ({ app: a, count: Math.round(t.all * APP_SHARES[i]), share: APP_SHARES[i] }))
  const filter = useBoardFilter()
  /* dashboardFilter: a press narrows the board to the app; its page is the Apps link. */
  const open = (id: string, name: string) =>
    preview ? undefined : FILTER ? () => setBoardFilter({ kind: 'app', key: id, label: name }) : () => store.go({ name: 'application', appId: id })
  const on = (id: string) => (FILTER ? isFiltered(filter, 'app', id) : undefined)
  return (
    <>
      <Head caption={rangeCaption(range, 'Sign-ins')} />
      <div className="bdw-body">
        {viewOf(tile)?.id === 'grid' ? (
          <ul className="bdw-appgrid">
            {apps.map((a) => (
              <li key={a.app.id} className={on(a.app.id) ? 'is-on' : undefined}>
                <button type="button" aria-pressed={on(a.app.id)} onClick={open(a.app.id, a.app.name)}>
                  <AppLogo appId={a.app.id} name={a.app.name} size={28} />
                  <span>{a.app.name}</span>
                  <b>{fmt(a.count)}</b>
                  <em>{pct(a.share)}</em>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <BarList items={apps.map((a) => ({ key: a.app.id, label: a.app.name, value: a.count, lead: <AppLogo appId={a.app.id} name={a.app.name} size={18} />, onClick: open(a.app.id, a.app.name), on: on(a.app.id) }))} />
        )}
      </div>
      <More onClick={() => store.go({ name: 'applications' })}>Apps</More>
    </>
  )
}

export function Funnel() {
  const { range, preview } = useTile()
  const { t } = useSignIns(range)
  const steps = funnel(t)
  const start = steps[0].value || 1
  return (
    <>
      <Head caption={rangeCaption(range, 'Sign-ins started')} />
      <div className="bdw-body">
        <ol className="bdw-funnel">
          {steps.map((s, i) => {
            const lost = i === 0 ? 0 : steps[i - 1].value - s.value
            return (
              <li key={s.label}>
                <span className="bdw-funnel__top">
                  <span>{s.label}</span>
                  <b>{fmt(s.value)}</b>
                </span>
                <span className="bdw-funnel__bar" style={{ ['--share' as string]: s.value / start }} aria-hidden>
                  <i className={preview ? 'is-still' : ''} />
                </span>
                {i > 0 && <span className="bdw-funnel__lost">{lost > 0 ? `${fmt(lost)} stopped here` : 'None stopped here'}</span>}
              </li>
            )
          })}
        </ol>
      </div>
    </>
  )
}

export function Methods() {
  const { range, tile, preview } = useTile()
  const { t } = useSignIns(range)
  const counts = split(t.mfa, METHODS.map((m) => m.share))
  const parts: Part[] = METHODS.map((m, i) => ({ key: m.name, label: m.name, value: counts[i], color: RAMP[i] }))
  return (
    <>
      <Head caption={rangeCaption(range, 'Second methods used')} />
      {viewOf(tile)?.id === 'bars' ? (
        <div className="bdw-body">
          <BarList items={parts.map((p) => ({ key: p.key, label: p.label, value: p.value }))} />
        </div>
      ) : (
        <div className="bdw-body bdw-donutbox">
          <Donut parts={parts} caption="With MFA" still={preview} />
          <Legend parts={parts} fit />
        </div>
      )}
    </>
  )
}

const CHANNEL_FILTER: { value: 'all' | ChannelId; label: string }[] = [{ value: 'all', label: 'All' }, ...CHANNELS.map((c) => ({ value: c.id, label: c.label }))]

export function MfaDelivery() {
  const ctx = useTile()
  const { range, preview } = ctx
  const pick = pickOf(ctx, ['all', 'sms', 'email', 'push'] as const)
  /* dashboardOneStory: as many codes and prompts as the engine's week asked for MFA, in the seed's shape. */
  const { t } = useSignIns(range)
  const seedMfa = useMemo(() => totals(signInSeries(range, NOW)).mfa, [range])
  const k = ONE_STORY ? t.mfa / Math.max(1, seedMfa) : 1
  const points = useMemo(
    () => delivery(range, pick, NOW).map((p) => (k === 1 ? p : { ...p, delivered: Math.round(p.delivered * k), failed: Math.round(p.failed * k) })),
    [range, pick, k],
  )
  const sent = points.reduce((s, p) => s + p.delivered + p.failed, 0)
  const failed = points.reduce((s, p) => s + p.failed, 0)
  const axis = timeAxis(points, range)
  const series: Series[] = [
    { key: 'delivered', label: 'Delivered', color: 'var(--dash-s1)', values: points.map((p) => p.delivered) },
    { key: 'failed', label: 'Failed', color: 'var(--dash-bad)', values: points.map((p) => p.failed) },
  ]
  return (
    <>
      <Head caption={figureCaption(range, `${pct(sent ? failed / sent : 0, 1)} failed`)}>
        <Filter label="Channel" value={pick} options={CHANNEL_FILTER} />
      </Head>
      <div className="bdw-body bdw-chartbox">
        <BarChart key={`${pick}${range}`} series={series} labels={axis.labels} ticks={axis.ticks} still={preview} />
      </div>
    </>
  )
}

export function Locations() {
  const { range } = useTile()
  const { t } = useSignIns(range)
  const week = useWeek()
  const counts = split(t.all, PLACES.map((p) => p.share))
  /* dashboardOneStory: the countries the engine's week came from, the share of each refused beside it. */
  const filter = useBoardFilter()
  const { preview } = useTile()
  const items = ONE_STORY
    ? splitFor(
        week.places.map((p) => ({ ...p, rate: p.count ? p.blocked / p.count : 0 })),
        t.all,
      ).map((p) => ({
        key: p.key,
        label: p.label,
        value: p.count,
        hint: `${pct(p.rate, 1)} blocked`,
        /* dashboardFilter: a press narrows the board to the country. */
        onClick: FILTER && !preview ? () => setBoardFilter({ kind: 'place', key: p.key, label: p.label }) : undefined,
        on: FILTER ? isFiltered(filter, 'place', p.key) : undefined,
      }))
    : PLACES.map((p, i) => ({ key: p.place, label: p.place, value: counts[i], hint: `${pct(p.blocked, 1)} blocked` }))
  return (
    <>
      <Head caption={rangeCaption(range, 'Sign-ins')} />
      <div className="bdw-body">
        <BarList items={items} />
      </div>
    </>
  )
}

export function RiskSignals() {
  const { range } = useTile()
  const { t } = useSignIns(range)
  const week = useWeek()
  /* dashboardSignals: what the week's sign-ins raised, the places from Where sign-ins come from's own split. */
  const items: BarItem[] = SIGNALS
    ? signalsFor(week, t.all).map((s) => ({ key: s.key, label: s.label, value: s.count }))
    : (() => {
        const counts = split(Math.round((t.mfa + t.blocked) * 0.6), RISK_SIGNALS.map((r) => r.share))
        return RISK_SIGNALS.map((r, i) => ({ key: r.name, label: r.name, value: counts[i] }))
      })()
  return (
    <>
      <Head caption={rangeCaption(range, 'Raised')} />
      <div className="bdw-body">
        <BarList items={items} />
      </div>
    </>
  )
}

/* ---- the table ----------------------------------------------------------------------- */

const RESULT_FILTER: { value: 'all' | 'allowed' | 'blocked'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'allowed', label: 'Allowed' },
  { value: 'blocked', label: 'Blocked' },
]

export function RecentSignIns() {
  const store = useBrand()
  const ctx = useTile()
  const rows = useActivity()
  const live = useLive()
  const filter = useBoardFilter()
  const pick = pickOf(ctx, ['all', 'allowed', 'blocked'] as const)
  /* dashboardPolish: a varied handful, not the newest slot's thirteen rows of the same two people (sources.ts). */
  const shown = useMemo(() => {
    const picked = rows.filter((r) => pick === 'all' || r.result === pick)
    const mixed = POLISH ? recentMix(picked) : picked
    /* Live (dashboardAlive): what just arrived comes first. */
    const came = ALIVE && live.on && !ctx.preview ? live.arrivals.filter((r) => (pick === 'all' || r.result === pick) && (!FILTER || passes(r, filter))) : []
    return [...came, ...mixed]
  }, [rows, pick, live, ctx.preview, filter])
  const fresh = useMemo(() => new Set(ALIVE && live.on ? live.arrivals.map((r) => r.id) : []), [live])
  return (
    <>
      <Head caption="Who signed in to what, and what decided it">
        <Filter label="Result" value={pick} options={RESULT_FILTER} />
      </Head>
      <div className="bdw-body is-flush">
        <Table
          label="Recent sign-ins"
          columns={[
            { key: 'who', label: 'Person', grow: 1.2 },
            { key: 'app', label: 'App', grow: 1.2 },
            { key: 'from', label: 'From', grow: 1 },
            { key: 'result', label: 'Result', grow: 0.7 },
            { key: 'by', label: 'Decided by', grow: 2.6 },
            { key: 'when', label: 'When', grow: 0.7, end: true },
          ]}
          rows={shown.map((r) => ({
            key: r.id,
            fresh: fresh.has(r.id),
            cells: [
              <span className="bdw-cell" key="who">
                <Face kind="user" name={r.who} size="sm" decorative />
                <span>{r.who}</span>
              </span>,
              <span className="bdw-cell" key="app">
                <AppLogo appId={r.appId} name={r.app} size={18} />
                <span>{r.app}</span>
              </span>,
              <span className="bdw-cell is-quiet" key="from">
                <span>{r.from}</span>
              </span>,
              <Badge key="result" tone={r.result === 'allowed' ? 'positive' : r.result === 'blocked' ? 'negative' : 'neutral'}>
                {r.result === 'allowed' ? 'Allowed' : r.result === 'blocked' ? 'Blocked' : CANT_TELL}
              </Badge>,
              POLISH ? (
                /* The policy, whole; the rule that decided it on hover, where it has room. */
                <span className="bdw-cell" key="by">
                  {r.ruleLine ? (
                    <Tip text={r.ruleLine} delay={400}>
                      <span>{r.policyName ?? 'No policy'}</span>
                    </Tip>
                  ) : (
                    <span>{r.policyName ?? 'No policy'}</span>
                  )}
                </span>
              ) : (
                <span className="bdw-cell" key="by">
                  <span>{r.policyName ?? 'No policy'}</span>
                  {r.ruleLine && <em>{r.ruleLine}</em>}
                </span>
              ),
              <span key="when">{r.when}</span>,
            ],
          }))}
        />
      </div>
      {!HIDE_CHECKS && <More onClick={() => store.go(FILTER ? activityRoute(filter) : { name: 'sign-in-activity', view: 'sign-ins' })}>Sign-in activity</More>}
    </>
  )
}

/** Sign-in activity opened on the board's filter (dashboardFilter): an app or a reason it can narrow to, a person or a
    country as its search. */
function activityRoute(f: BoardFilter | null): { name: 'sign-in-activity'; view: 'sign-ins'; appId?: string; reason?: DenyReason; q?: string } {
  if (!f) return { name: 'sign-in-activity', view: 'sign-ins' }
  if (f.kind === 'app') return { name: 'sign-in-activity', view: 'sign-ins', appId: f.key }
  if (f.kind === 'reason') return { name: 'sign-in-activity', view: 'sign-ins', reason: f.key as DenyReason }
  return { name: 'sign-in-activity', view: 'sign-ins', q: f.key }
}
