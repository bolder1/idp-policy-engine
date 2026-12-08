import { CircleHelp, Play, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useId, useMemo, useState, type JSX } from 'react'

import { curve, useSize } from '../../../dashboard/format'
import { CantTell } from '../../../decision-badge'
import { DECISION_BADGE_TONE, DECISION_ICON } from '../../../decision-words'
import { Badge, Counter, IconButton } from '../../../kit'
import { useBrand } from '../../../store'
import type { SignInFacts } from '../../sign-in-facts'
import { EASE_OUT } from '../layouts/focus-shared'
import type { WeekDay, WeekKind, WeekReport } from '../week'
import './week.css'

/* -----------------------------------------------------------------------------
   This week (spec 5 Dec, 4.5; phase 3, All in): what the stored drafts would change over a modelled week of
   sign-ins (week.ts `weekOf`). A host view, drawn in place of the run:

     Draft changes this week  [Sample]
     [Newly blocked n] [Newly allowed n] [MFA changes n] [Can't tell n]       each a count of the week's sign-ins
     Refused sign-ins per day, last 7 days
     ━━ Policies now  ┅┅ With drafts
     (solid as the policies are now, dashed with the drafts; 0, the middle and the top on a quiet axis)
     Mon  Tue  Wed  Thu  Fri  Sat  Sun
     Changes
     ◆ Newly allowed · Kavya Menon · Workday · Sun 09:30 · Office network     218 sign-ins   ▷
     ? Can't tell · Aisha Khan · Salesforce · Sun 02:40 · Tor exit               3 sign-ins   ▷

   The week is modelled, so the kit badge "Sample" is always beside the title. Each row says its change as a noun,
   its icon in the change's tone, and never puts Allow beside Deny; ▷ runs the row's sign-in against today's live
   policies (the host's `onRunFacts`). With no drafts the tiles read 0, there is no dashed line and nothing is listed.

   Tiles and rows agree (judge rounds 2 and 3): a modelled sign-in stands for many of the week's, so every row says how
   many ("218 sign-ins", "3 sign-ins") and a kind's rows add up to its tile. A lone row says its share too: without it,
   "Can't tell 3" over one unnumbered row read as a count of rows that disagreed. The chart's legend names the two
   lines by what they are, never "Today", which read as a day on an axis of days, and its scale is said on a quiet axis
   (0, the middle and the top, refused sign-ins a day), so the line is a measure, not a shape.

   Motion (Motion props only): the solid line draws, the dashed line follows it, and the tiles count up (kit
   Counter). Reduced motion draws everything at once.
   -------------------------------------------------------------------------- */

const SAMPLE = 'Sample'
const RUN = 'Run this sign-in'
const TITLE = 'Draft changes this week'
const CHART = 'Refused sign-ins per day, last 7 days'
const NOW = 'Policies now'
const WITH_DRAFTS = 'With drafts'
/** A row's share of the week: "218 sign-ins", "1 sign-in". */
const shareOf = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'sign-in' : 'sign-ins'}`

/* The design's motion: a line draws in 600 ms; the dashed one starts 200 ms after the solid one. */
const DRAW_S = 0.6
const DASHED_AFTER_S = 0.2
/* Room above and below the line inside the plot, so a stroke at the top or bottom of the scale is not cut. */
const PLOT_PAD_PX = 4
/* A row's mark, at the size of the row's own press (IconButton sm). */
const MARK_PX = 14

/* Each change by the decision it moves to, its icon and tone from the one decision map (DECISION_ICON,
   DECISION_BADGE_TONE). Can't tell has no tone of its own: it takes the mark the family gives an answer that depends
   (CircleHelp, as the inspector, the why and the chain draw it), in grey. Not CircleDashed, which says "not reached"
   or "no policy" there. */
type MarkTone = (typeof DECISION_BADGE_TONE)[keyof typeof DECISION_BADGE_TONE] | 'quiet'
const MARKS: Record<WeekKind, { icon: LucideIcon; tone: MarkTone }> = {
  'newly-blocked': { icon: DECISION_ICON.deny, tone: DECISION_BADGE_TONE.deny },
  'newly-allowed': { icon: DECISION_ICON['1fa'], tone: DECISION_BADGE_TONE['1fa'] },
  'mfa-changes': { icon: DECISION_ICON['2fa'], tone: DECISION_BADGE_TONE['2fa'] },
  'cant-tell': { icon: CircleHelp, tone: 'quiet' },
}

/** The axis's top: the day's most, rounded up to 1, 2 or 5 of its power of ten, and even, so its middle is whole. */
function axisTop(most: number): number {
  if (most <= 2) return 2
  const p = 10 ** Math.floor(Math.log10(most))
  const top = [1, 2, 5, 10].map((k) => k * p).find((v) => v >= most) ?? 10 * p
  return top % 2 === 0 ? top : top * 2
}

/** Refused sign-ins per day, as the policies are now (solid) and with the drafts (dashed); the dashed line only
 *  where the drafts change a day. Drawn at the pixels the plot is given, as the Dashboard draws its lines, over a
 *  quiet scale: 0, the middle and the top, each with its faint rule. */
function DayLine({ days, drafts, reduced }: { days: readonly WeekDay[]; drafts: boolean; reduced: boolean }) {
  const id = useId()
  const [ref, { w, h }] = useSize<HTMLDivElement>()
  const top = axisTop(Math.max(0, ...days.flatMap((d) => [d.today, d.drafts])))
  const ticks = [top, top / 2, 0]
  const paths = useMemo(() => {
    if (w === 0 || h === 0 || days.length === 0) return null
    const max = top
    const x = (i: number) => ((i + 0.5) * w) / days.length
    const y = (v: number) => PLOT_PAD_PX + (h - 2 * PLOT_PAD_PX) * (1 - v / max)
    return {
      today: curve(days.map((d, i) => [x(i), y(d.today)] as const)),
      drafts: curve(days.map((d, i) => [x(i), y(d.drafts)] as const)),
    }
  }, [days, w, h, top])
  const draw = (after: number) => ({ duration: reduced ? 0 : DRAW_S, ease: EASE_OUT, delay: reduced ? 0 : after })
  return (
    <div className="chk-week__plotrow">
      <ol className="chk-week__axis" aria-hidden>
        {ticks.map((v) => (
          <li key={v}>{v.toLocaleString()}</li>
        ))}
      </ol>
      <div ref={ref} className="chk-week__plot">
        {paths && (
          <svg viewBox={`0 0 ${w} ${h}`} className="chk-week__svg" aria-hidden>
            {ticks.map((v) => {
              const y = PLOT_PAD_PX + (h - 2 * PLOT_PAD_PX) * (1 - v / top)
              return <line key={v} x1={0} x2={w} y1={y} y2={y} className="chk-week__grid" />
            })}
            {drafts && (
              <defs>
                {/* The dashed line draws through a mask: Motion's pathLength would replace its dashes. */}
                <mask id={`${id}drafts`} maskUnits="userSpaceOnUse" x={0} y={0} width={w} height={h}>
                  <motion.path d={paths.drafts} className="chk-week__reveal" initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={draw(DASHED_AFTER_S)} />
                </mask>
              </defs>
            )}
            <motion.path d={paths.today} className="chk-week__line is-today" initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={draw(0)} />
            {drafts && <path d={paths.drafts} className="chk-week__line is-drafts" mask={`url(#${id}drafts)`} />}
          </svg>
        )}
      </div>
    </div>
  )
}

export function WeekView(p: { report: WeekReport; reduced: boolean; onRunFacts: (facts: SignInFacts) => void }): JSX.Element {
  const { report, reduced } = p
  const { users, apps } = useBrand()
  const changes = useId()
  /* The tiles count up from 0 once the view is on screen (the kit Counter counts to a new value); at once when
     motion is reduced. */
  const [counted, setCounted] = useState(reduced)
  useEffect(() => {
    if (counted) return
    const t = window.setTimeout(() => setCounted(true), 0)
    return () => window.clearTimeout(t)
  }, [counted])
  const drafts = report.days.some((d) => d.drafts !== d.today)
  const nameOf = (id: string) => users.find((u) => u.id === id)?.name ?? id
  const appOf = (id: string) => apps.find((a) => a.id === id)?.name ?? id

  return (
    <div className="chk-week">
      <div className="chk-week__page">
        <header className="chk-week__head">
          <h2 className="chk-week__title">{TITLE}</h2>
          <Badge>{SAMPLE}</Badge>
        </header>

        <ul className="chk-week__tiles">
          {report.tiles.map((t) => (
            <li key={t.kind} className="chk-week__tile">
              <span className="chk-week__word">{t.word}</span>
              <Counter value={counted ? t.n : 0} className="chk-week__n" />
            </li>
          ))}
        </ul>

        <figure className="chk-week__chart">
          <figcaption className="chk-week__caption">{CHART}</figcaption>
          <ul className="chk-week__keys">
            <li className="chk-week__key is-today">{NOW}</li>
            {drafts && <li className="chk-week__key is-drafts">{WITH_DRAFTS}</li>}
          </ul>
          <DayLine days={report.days} drafts={drafts} reduced={reduced} />
          <ol className="chk-week__days">
            {report.days.map((d) => (
              <li key={d.day}>{d.day}</li>
            ))}
          </ol>
        </figure>

        <section className="chk-week__changes" aria-labelledby={changes}>
          <h3 id={changes} className="chk-week__subhead">
            Changes
          </h3>
          {report.rows.length > 0 && (
            <ul className="chk-week__rows">
              {report.rows.map((r) => {
                const Mark = MARKS[r.kind].icon
                return (
                  <li key={r.key} className="chk-week__row">
                    <span className={`chk-week__mark is-${MARKS[r.kind].tone}`} aria-hidden>
                      <Mark size={MARK_PX} strokeWidth={2} />
                    </span>
                    <span className="chk-week__said">
                      {r.kind === 'cant-tell' ? <CantTell /> : <span className="chk-week__kind">{r.word}</span>}
                      {` · ${[nameOf(r.personId), appOf(r.appId), r.when, r.from].join(' · ')}`}
                    </span>
                    <span className="chk-week__share">{shareOf(r.weight)}</span>
                    <IconButton icon={Play} label={RUN} size="sm" onClick={() => p.onRunFacts(r.facts)} />
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
