import type { ReactNode } from 'react'
import { motion, useReducedMotion, type Variants } from 'motion/react'

import './layout-art.css'
import { isArtId, type ArtId } from './layout-art-ids'

/* -----------------------------------------------------------------------------
   A layout card's picture: one small, friendly illustration of the job that layout does, in place of its first screen
   scaled down (owner, 3 Dec 2026: the scaled board "looks very much content, can't see anything"; he chose "one per
   layout" over one per category).

   The template store's card language (create/CardPicture.tsx): one focal piece, real words, numbers sparingly. On hover
   or focus the card plays its use once, then holds; at rest it shows where the play ends, so a still card and a
   played card are the same picture. With reduced motion nothing moves.

   Drawn at its own size, 240 × 132, never scaled, so its words stay at 12px. Colour comes from the card's shelf
   (`--tpl`, `--tpl-wash-2` on `.bgcard.is-cat-*`), and good, bad and waiting from the feedback tokens.
   ----------------------------------------------------------------------------- */

/* The layouts with a picture of their own: layout-art-ids.ts. */

const W = 240
const H = 132

/* ---- Motion ------------------------------------------------------------------------------------------------------
   Every moving piece is a motion.g, or a motion.path for a line that draws, so no animated element carries x / y
   attributes of its own (Motion reads x / y on an SVG element as a translate). Positions sit on a plain parent <g>. */

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]
const SNAP = { duration: 0.2 }

/** The whole picture lifts a little while hot (CardPicture's lift). */
const lift: Variants = {
  rest: { y: 0, transition: { duration: 0.3, ease: EASE } },
  hot: { y: -3, transition: { duration: 0.4, ease: EASE } },
}

/** Fades and rises into place after `at` seconds. */
const rise: Variants = {
  rest: { opacity: 1, y: 0, transition: SNAP },
  hot: (at = 0) => ({ opacity: [0, 1], y: [6, 0], transition: { delay: at, duration: 0.45, ease: EASE } }),
}

/** Pops in after `at` seconds. */
const pop: Variants = {
  rest: { opacity: 1, scale: 1, transition: SNAP },
  hot: (at = 0) => ({ opacity: [0, 1, 1], scale: [0.6, 1.08, 1], transition: { delay: at, duration: 0.45, ease: EASE } }),
}

/** Slides in from `dx` after `at` seconds. */
const slide: Variants = {
  rest: { opacity: 1, x: 0, transition: SNAP },
  hot: ({ at = 0, dx = -24 }: { at?: number; dx?: number }) => ({
    opacity: [0, 1, 1],
    x: [dx, 0],
    transition: { delay: at, duration: 0.7, ease: EASE },
  }),
}

/** A line drawing itself to `to` of its length after `at` seconds. At rest it is drawn. */
const draw: Variants = {
  rest: ({ to = 1 }: Cue) => ({ pathLength: to, opacity: 1, transition: SNAP }),
  hot: ({ at = 0, to = 1 }: Cue) => ({
    pathLength: [0, to],
    opacity: [0, 1],
    transition: { delay: at, duration: 0.9, ease: EASE, opacity: { delay: at, duration: 0.05 } },
  }),
}
type Cue = { at?: number; to?: number }

/** Hops twice after `at` seconds. */
const hop: Variants = {
  rest: { y: 0, transition: SNAP },
  hot: (at = 0) => ({ y: [0, -8, 0, -3, 0], transition: { delay: at, duration: 0.7, ease: 'easeOut' } }),
}

/** Fades back to faint after `at` seconds: someone who left. */
const leave: Variants = {
  rest: { opacity: 0.4, transition: SNAP },
  hot: (at = 0) => ({ opacity: [1, 1, 0.4], transition: { delay: at, duration: 0.7, times: [0, 0.3, 1] } }),
}

/** A ring that ripples out from a point `n` times after `at` seconds. Unseen at rest. */
const ripple: Variants = {
  rest: { opacity: 0, scale: 1, transition: { duration: 0 } },
  hot: ({ at = 0, n = 1 }: { at?: number; n?: number }) => ({
    opacity: [0.7, 0],
    scale: [1, 2.4],
    transition: { delay: at, duration: 1.1, repeat: n - 1, ease: 'easeOut' },
  }),
}

/** One full turn, then still. The return to rest is instant so the hand never winds back. */
const turn: Variants = {
  rest: { rotate: 0, transition: { duration: 0 } },
  hot: (at = 0) => ({ rotate: [0, 360], transition: { delay: at, duration: 1.3, ease: [0.45, 0, 0.2, 1] } }),
}

/** The radar's sweep: one turn, seen only while it turns. */
const sweep: Variants = {
  rest: { rotate: 0, opacity: 0, transition: { duration: 0 } },
  hot: { rotate: [0, 360], opacity: [0, 1, 1, 0], transition: { duration: 1.5, ease: 'linear', opacity: { duration: 1.5, times: [0, 0.1, 0.85, 1] } } },
}

/** Travels by (dx, dy) and fades, after `at` seconds: a delivery along a wire. Unseen at rest. */
const travel: Variants = {
  rest: { opacity: 0, x: 0, y: 0, transition: { duration: 0 } },
  hot: ({ at = 0, dx = 0, dy = 0 }: { at?: number; dx?: number; dy?: number }) => ({
    opacity: [0, 1, 1, 0],
    x: [0, dx],
    y: [0, dy],
    transition: { delay: at, duration: 0.6, ease: 'easeInOut', opacity: { delay: at, duration: 0.6, times: [0, 0.15, 0.85, 1] } },
  }),
}

/** Dims and comes back once after `at` seconds: a spot asking for attention. */
const blink: Variants = {
  rest: { opacity: 1, transition: SNAP },
  hot: (at = 0) => ({ opacity: [1, 0.35, 1], transition: { delay: at, duration: 0.8 } }),
}

/* ---- Pieces ----------------------------------------------------------------------------------------------------- */

type Tone = 'good' | 'bad' | 'notice' | 'info' | 'ink' | 'plain'

/** A raised card with the shelf's soft colour offset behind it. */
function Card({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <>
      <rect className="lart__shade" x={x + 3} y={y + 4} width={w} height={h} rx={8} />
      <rect className="lart__base" x={x} y={y} width={w} height={h} rx={8} />
    </>
  )
}

/** Words at 12px. `y` is the line's middle. */
function T({ x, y, at = 'start', kind, children }: { x: number; y: number; at?: 'start' | 'middle' | 'end'; kind?: 'strong' | 'big' | 'ink' | Tone; children: ReactNode }) {
  return (
    <text className={kind ? `lart__t is-${kind}` : 'lart__t'} x={x} y={y} textAnchor={at} dominantBaseline="central">
      {children}
    </text>
  )
}

/** A status pill: the console's one pill family, 22px tall. */
function Chip({ x, y, w, tone, children }: { x: number; y: number; w: number; tone: Tone; children: string }) {
  return (
    <g className={`lart__chip is-${tone}`}>
      <rect x={x} y={y} width={w} height={22} rx={4} />
      <text className="lart__t" x={x + w / 2} y={y + 11} textAnchor="middle" dominantBaseline="central">
        {children}
      </text>
    </g>
  )
}

/** A filled tick in a circle: done, up, delivered. */
function TickBadge({ cx, cy, r = 7 }: { cx: number; cy: number; r?: number }) {
  const s = r / 7
  return (
    <>
      <circle className="lart__badge" cx={cx} cy={cy} r={r} />
      <path className="lart__badge-tick" d={`M ${cx - 3 * s} ${cy + 0.2 * s} L ${cx - 0.8 * s} ${cy + 2.4 * s} L ${cx + 3.2 * s} ${cy - 2.2 * s}`} />
    </>
  )
}

/** A shield with a tick, centred on the origin: a policy protecting something. */
function Shield({ tick = true }: { tick?: boolean }) {
  return (
    <>
      <path className="lart__shield" d="M 0 -9 L 8 -6 V 0 C 8 5 4.5 8.5 0 10.5 C -4.5 8.5 -8 5 -8 0 V -6 Z" />
      {tick && <path className="lart__ink-s lart__w2" d="M -3.5 0.5 L -1 3 L 4 -2.5" />}
    </>
  )
}

/** A person, head and shoulders, centred on (cx, cy). */
function Person({ cx, cy, s = 1 }: { cx: number; cy: number; s?: number }) {
  return (
    <>
      <circle className="lart__ink-f" cx={cx} cy={cy - 6 * s} r={5.5 * s} />
      <path className="lart__ink-f" d={`M ${cx - 10 * s} ${cy + 11 * s} C ${cx - 10 * s} ${cy + 4 * s} ${cx - 5 * s} ${cy + 1 * s} ${cx} ${cy + 1 * s} C ${cx + 5 * s} ${cy + 1 * s} ${cx + 10 * s} ${cy + 4 * s} ${cx + 10 * s} ${cy + 11 * s} Z`} />
    </>
  )
}

/** A smooth line through the points (Catmull-Rom as cubic Béziers). */
function smooth(xs: readonly number[], ys: readonly number[]): string {
  const at = (list: readonly number[], i: number) => list[Math.max(0, Math.min(list.length - 1, i))]
  const r = (n: number) => Math.round(n * 10) / 10
  let d = `M ${xs[0]} ${ys[0]}`
  for (let i = 0; i < xs.length - 1; i++) {
    const c1x = at(xs, i) + (at(xs, i + 1) - at(xs, i - 1)) / 6
    const c1y = at(ys, i) + (at(ys, i + 1) - at(ys, i - 1)) / 6
    const c2x = at(xs, i + 1) - (at(xs, i + 2) - at(xs, i)) / 6
    const c2y = at(ys, i + 1) - (at(ys, i + 2) - at(ys, i)) / 6
    d += ` C ${r(c1x)} ${r(c1y)} ${r(c2x)} ${r(c2y)} ${at(xs, i + 1)} ${at(ys, i + 1)}`
  }
  return d
}

/* ---- The pictures -------------------------------------------------------------------------------------------------- */

/** Overview: sign-ins over time, the blocked band under the rest. */
function Overview() {
  const xs = [30, 66, 102, 138, 174, 210]
  const bands: { tone: Tone; ys: number[] }[] = [
    { tone: 'good', ys: [62, 54, 58, 47, 52, 44] },
    { tone: 'info', ys: [80, 74, 78, 69, 74, 67] },
    { tone: 'bad', ys: [96, 92, 95, 90, 94, 89] },
  ]
  return (
    <>
      <Card x={16} y={12} w={208} h={108} />
      <T x={30} y={32} kind="strong">Sign-ins</T>
      {bands.map((b, i) => {
        const line = smooth(xs, b.ys)
        return (
          <g key={b.tone}>
            <motion.g variants={rise} custom={0.1 + i * 0.15}>
              <path className={`lart__area is-${b.tone}`} d={`${line} L 210 108 L 30 108 Z`} />
            </motion.g>
            <motion.path className={`lart__ln is-${b.tone}`} d={line} variants={draw} custom={{ at: 0.15 + i * 0.15 }} />
          </g>
        )
      })}
      <motion.g variants={pop} custom={0.9}>
        <Chip x={150} y={21} w={62} tone="bad">Blocked</Chip>
      </motion.g>
    </>
  )
}

/** Executive summary: one score out of 100 and the fix that raises it most. */
function Executive() {
  return (
    <>
      {/* Wide enough for the fix's words and its points side by side (3 Dec browser check: they ran together at 212). */}
      <Card x={6} y={12} w={228} h={108} />
      <circle className="lart__track" cx={54} cy={66} r={30} />
      <motion.path className="lart__ink-s lart__w9" d="M 54 36 A 30 30 0 1 1 54 96 A 30 30 0 1 1 54 36" variants={draw} custom={{ at: 0.1, to: 0.41 }} />
      <motion.g variants={rise} custom={0.45}>
        <T x={54} y={66} at="middle" kind="big">41</T>
      </motion.g>
      <T x={96} y={40} kind="strong">Identity score</T>
      <T x={96} y={58}>out of 100</T>
      <motion.g variants={rise} custom={0.75}>
        <rect className="lart__fix" x={94} y={76} width={132} height={28} rx={6} />
        <T x={104} y={90} kind="good">Finish drafts</T>
        <T x={218} y={90} at="end" kind="good">+36</T>
      </motion.g>
    </>
  )
}

/** Threat watch: a radar finds two risky sign-ins and names what raised them. */
function Threats() {
  const cx = 60
  const cy = 66
  return (
    <>
      <circle className="lart__shade" cx={cx + 3} cy={cy + 4} r={50} />
      <circle className="lart__base" cx={cx} cy={cy} r={50} />
      <circle className="lart__ring" cx={cx} cy={cy} r={33} />
      <circle className="lart__ring" cx={cx} cy={cy} r={16} />
      <path className="lart__ring" d={`M ${cx - 50} ${cy} H ${cx + 50} M ${cx} ${cy - 50} V ${cy + 50}`} />
      <motion.g variants={sweep}>
        <circle cx={cx} cy={cy} r={50} fill="none" />
        <path className="lart__sweep" d={`M ${cx} ${cy} L ${cx} ${cy - 50} A 50 50 0 0 1 ${cx + 35.4} ${cy - 35.4} Z`} />
      </motion.g>
      <circle className="lart__quiet" cx={44} cy={50} r={3} />
      <circle className="lart__quiet" cx={38} cy={88} r={3} />
      <circle className="lart__quiet" cx={70} cy={100} r={3} />

      <motion.circle className="lart__pulse is-bad" cx={86} cy={42} r={5} variants={ripple} custom={{ at: 0.4, n: 2 }} />
      <motion.g variants={pop} custom={0.35}>
        <circle className="lart__dot is-bad" cx={86} cy={42} r={5} />
      </motion.g>
      <motion.g variants={rise} custom={0.5}>
        <path className="lart__lead is-bad" d="M 93 42 H 113" />
        <Chip x={114} y={31} w={124} tone="bad">Anonymous network</Chip>
      </motion.g>

      <motion.g variants={pop} custom={0.85}>
        <circle className="lart__dot is-notice" cx={90} cy={84} r={5} />
      </motion.g>
      <motion.g variants={rise} custom={0.95}>
        <path className="lart__lead is-notice" d="M 97 85 H 113" />
        <Chip x={114} y={74} w={124} tone="notice">Unfamiliar country</Chip>
      </motion.g>
    </>
  )
}

/** MFA and passwordless rollout: a passkey in a shield, coverage filling, the methods people use. */
function MfaRollout() {
  return (
    <>
      <motion.g variants={pop} custom={0}>
        <path className="lart__shield is-big" d="M 38 34 L 60 42 V 62 C 60 78 51 88 38 95 C 25 88 16 78 16 62 V 42 Z" />
      </motion.g>
      <motion.path className="lart__ink-s lart__w2" d="M 26 63 A 6 6 0 1 0 38 63 A 6 6 0 1 0 26 63 M 38 63 H 50 M 46 63 V 68 M 50 63 V 67" variants={draw} custom={{ at: 0.2 }} />
      <T x={76} y={40} kind="strong">MFA coverage</T>
      <path className="lart__track lart__w8" d="M 80 58 H 222" />
      <motion.path className="lart__ink-s lart__w8" d="M 80 58 H 222" variants={draw} custom={{ at: 0.35, to: 0.78 }} />
      <motion.g variants={pop} custom={0.8}>
        <Chip x={76} y={76} w={62} tone="ink">Passkey</Chip>
      </motion.g>
      <motion.g variants={pop} custom={0.95}>
        <Chip x={144} y={76} w={94} tone="plain">Authenticator</Chip>
      </motion.g>
    </>
  )
}

/** Migration progress: policies leave the old stack and land in the policy engine. */
function Migration() {
  const rows = [
    { y: 38, w: 54 },
    { y: 56, w: 44 },
    { y: 74, w: 50 },
  ]
  return (
    <>
      <rect className="lart__ghost" x={24} y={38} width={64} height={56} rx={8} />
      <rect className="lart__ghost" x={20} y={34} width={64} height={56} rx={8} />
      <rect className="lart__ghost" x={16} y={30} width={64} height={56} rx={8} />
      <T x={52} y={114} at="middle">Old policies</T>

      <motion.path className="lart__arrow" d="M 100 62 H 134 M 128 56 L 135 62 L 128 68" variants={draw} custom={{ at: 0 }} />

      <Card x={148} y={24} w={76} h={76} />
      {rows.map((r, i) => (
        <motion.g key={r.y} variants={slide} custom={{ at: 0.2 + i * 0.25, dx: -120 }}>
          <rect className="lart__row" x={158} y={r.y} width={r.w} height={12} rx={3} />
        </motion.g>
      ))}
      <motion.g variants={pop} custom={1.15}>
        <TickBadge cx={222} cy={26} r={8} />
      </motion.g>
      <T x={186} y={114} at="middle">Policy engine</T>
    </>
  )
}

/** App coverage: app after app gets a policy; one still has none. */
function Coverage() {
  const xs = [20, 62, 104, 146, 188]
  const ys = [16, 58]
  const open = 8
  return (
    <>
      {ys.flatMap((y, r) =>
        xs.map((x, c) => {
          const i = r * xs.length + c
          if (i === open) {
            return (
              <motion.g key={i} variants={blink} custom={1.05}>
                <rect className="lart__slot" x={x} y={y} width={32} height={32} rx={8} />
              </motion.g>
            )
          }
          return (
            <g key={i}>
              <rect className="lart__base" x={x} y={y} width={32} height={32} rx={8} />
              <g transform={`translate(${x + 16} ${y + 16})`}>
                <motion.g variants={pop} custom={0.1 + i * 0.08}>
                  <Shield />
                </motion.g>
              </g>
            </g>
          )
        }),
      )}
      <g transform="translate(28 113)">
        <Shield tick={false} />
      </g>
      <T x={42} y={113}>Protected</T>
      <rect className="lart__slot" x={118} y={106} width={14} height={14} rx={3} />
      <T x={140} y={113}>No policy</T>
    </>
  )
}

/** Joiners, movers and leavers: one arrives, one moves, one goes quiet. */
function Lifecycle() {
  return (
    <>
      <circle className="lart__soft" cx={48} cy={52} r={26} />
      <motion.g variants={slide} custom={{ at: 0.1, dx: -22 }}>
        <Person cx={48} cy={54} />
      </motion.g>
      <motion.g variants={pop} custom={0.4}>
        <Chip x={18} y={90} w={60} tone="good">Joined</Chip>
      </motion.g>

      <circle className="lart__soft" cx={120} cy={52} r={26} />
      <motion.g variants={hop} custom={0.5}>
        <Person cx={120} cy={54} />
      </motion.g>
      <motion.g variants={pop} custom={0.75}>
        <Chip x={91} y={90} w={58} tone="info">Moved</Chip>
      </motion.g>

      <circle className="lart__soft" cx={192} cy={52} r={26} />
      <motion.g variants={leave} custom={0.95}>
        <Person cx={192} cy={54} />
      </motion.g>
      <motion.g variants={pop} custom={1.2}>
        <Chip x={169} y={90} w={46} tone="plain">Left</Chip>
      </motion.g>
    </>
  )
}

/** Contractor and partner access: someone from outside, and a clock running down their access. */
function Partners() {
  const cx = 198
  const cy = 50
  return (
    <>
      <motion.g variants={rise} custom={0}>
        <Card x={14} y={16} w={152} h={66} />
        <circle className="lart__soft" cx={40} cy={49} r={14} />
        <Person cx={40} cy={50} s={0.85} />
        <path className="lart__skel" d="M 64 66 H 126" />
      </motion.g>
      <motion.g variants={pop} custom={0.25}>
        <Chip x={62} y={27} w={82} tone="ink">Contractor</Chip>
      </motion.g>

      <circle className="lart__shade" cx={cx + 3} cy={cy + 4} r={26} />
      <circle className="lart__base" cx={cx} cy={cy} r={26} />
      <path className="lart__ring" d={`M ${cx} ${cy - 22} V ${cy - 18} M ${cx + 22} ${cy} H ${cx + 18} M ${cx} ${cy + 22} V ${cy + 18} M ${cx - 22} ${cy} H ${cx - 18}`} />
      <path className="lart__hand is-short" d={`M ${cx} ${cy} L ${cx + 10} ${cy + 6}`} />
      <motion.g variants={turn} custom={0.3}>
        <circle cx={cx} cy={cy} r={26} fill="none" />
        <path className="lart__hand" d={`M ${cx} ${cy} V ${cy - 17}`} />
      </motion.g>
      <circle className="lart__ink-f" cx={cx} cy={cy} r={2.5} />

      <motion.g variants={pop} custom={1.45}>
        <Chip x={14} y={96} w={120} tone="notice">Expires in 9 days</Chip>
      </motion.g>
    </>
  )
}

/** Help desk: a blocked sign-in, then the reason behind it. */
function HelpDesk() {
  return (
    <>
      <motion.g variants={rise} custom={0}>
        <Card x={12} y={12} w={216} h={48} />
        <circle className="lart__soft" cx={34} cy={36} r={13} />
        <T x={34} y={36} at="middle" kind="ink">PS</T>
        <T x={54} y={28} kind="strong">Priya Sharma</T>
        <T x={54} y={45}>HRMS</T>
      </motion.g>
      <motion.g variants={pop} custom={0.35}>
        <Chip x={158} y={25} w={60} tone="bad">Blocked</Chip>
      </motion.g>
      <motion.g variants={rise} custom={0.65}>
        <Card x={12} y={70} w={216} h={50} />
        <T x={26} y={87} kind="strong">Reason</T>
        <T x={26} y={105}>Network or place is not allowed</T>
      </motion.g>
      <motion.g variants={pop} custom={0.9}>
        <circle className="lart__lens" cx={206} cy={86} r={6} />
        <path className="lart__lens" d="M 210.5 90.5 L 215 95" />
      </motion.g>
    </>
  )
}

/** Service health: the tenant reaches the directory, SMS and email, and each answers. */
function Service() {
  const nodes = [
    { x: 40, word: 'Directory', glyph: 'M 34 82 H 46 M 34 86 H 46 M 34 90 H 43' },
    { x: 120, word: 'SMS', glyph: 'M 113 80 H 127 V 90 H 119 L 115 93 V 90 H 113 Z' },
    { x: 200, word: 'Email', glyph: 'M 193 81 H 207 V 91 H 193 Z M 193 82 L 200 87 L 207 82' },
  ]
  return (
    <>
      {nodes.map((n, i) => (
        <motion.path key={n.word} className="lart__wire" d={`M 120 40 L ${n.x} 72`} variants={draw} custom={{ at: i * 0.08 }} />
      ))}
      <rect className="lart__hub" x={106} y={12} width={28} height={28} rx={8} />
      <path className="lart__hub-glyph" d="M 113 21 H 127 M 113 26 H 127 M 113 31 H 127" />
      {nodes.map((n, i) => (
        <g key={n.word}>
          <motion.circle className="lart__ink-f" cx={120} cy={40} r={3.5} variants={travel} custom={{ at: 0.3 + i * 0.2, dx: n.x - 120, dy: 32 }} />
          <circle className="lart__shade" cx={n.x + 2} cy={89} r={14} />
          <circle className="lart__base" cx={n.x} cy={86} r={14} />
          <path className="lart__ink-s lart__w18" d={n.glyph} />
          <g transform={`translate(${n.x + 11} 75)`}>
            <motion.g variants={pop} custom={0.85 + i * 0.2}>
              <TickBadge cx={0} cy={0} r={6} />
            </motion.g>
          </g>
          <T x={n.x} y={118} at="middle">{n.word}</T>
        </g>
      ))}
    </>
  )
}

/** Audit evidence: each change an admin made, written down and stamped. */
function Audit() {
  const rows = [
    { y: 32, word: 'Changed AWS access', glyph: 'M 30 36 L 31 33 L 37 27 L 39 29 L 33 35 Z' },
    { y: 62, word: 'Added a rule', glyph: 'M 34 58 V 66 M 30 62 H 38' },
    { y: 92, word: 'Made a policy active', glyph: 'M 32 89 H 36 A 3 3 0 0 1 36 95 H 32 A 3 3 0 0 1 32 89 Z M 34.5 92 A 1.5 1.5 0 1 0 37.5 92 A 1.5 1.5 0 1 0 34.5 92' },
  ]
  return (
    <>
      <Card x={14} y={10} w={212} h={112} />
      <path className="lart__rule" d="M 28 47 H 212 M 28 77 H 212" />
      {rows.map((r, i) => (
        <motion.g key={r.y} variants={rise} custom={0.1 + i * 0.22}>
          <circle className="lart__soft" cx={34} cy={r.y} r={10} />
          <path className="lart__ink-s lart__w15" d={r.glyph} />
          <T x={52} y={r.y}>{r.word}</T>
        </motion.g>
      ))}
      <g transform="rotate(-12 200 100)">
        <motion.g variants={pop} custom={0.95}>
          <circle className="lart__stamp" cx={200} cy={100} r={18} />
          <circle className="lart__stamp is-inner" cx={200} cy={100} r={14} />
          <path className="lart__ink-s lart__w25" d="M 192 100 L 198 106 L 209 94" />
        </motion.g>
      </g>
    </>
  )
}

/** First steps: the setup list, two steps done and the next one waiting. */
function FirstSteps() {
  const rows = [
    { y: 34, word: 'Add an application', done: true },
    { y: 66, word: 'Set up a second method', done: true },
    { y: 98, word: 'Make a sign-in policy active', done: false },
  ]
  return (
    <>
      <Card x={16} y={12} w={208} h={108} />
      <path className="lart__rule" d="M 28 50 H 212 M 28 82 H 212" />
      {rows.map((r, i) =>
        r.done ? (
          <g key={r.y}>
            <g transform={`translate(36 ${r.y})`}>
              <motion.g variants={pop} custom={0.15 + i * 0.35}>
                <circle className="lart__badge" cx={0} cy={0} r={9} />
              </motion.g>
            </g>
            <motion.path className="lart__badge-tick" d={`M 32 ${r.y} L 35 ${r.y + 3} L 40.5 ${r.y - 3}`} variants={draw} custom={{ at: 0.25 + i * 0.35 }} />
            <T x={54} y={r.y}>{r.word}</T>
          </g>
        ) : (
          <g key={r.y}>
            <motion.circle className="lart__pulse is-ink" cx={36} cy={r.y} r={9} variants={ripple} custom={{ at: 0.95 }} />
            <circle className="lart__open" cx={36} cy={r.y} r={9} />
            <T x={54} y={r.y} kind="strong">{r.word}</T>
          </g>
        ),
      )}
    </>
  )
}

/** Blank: an empty board waiting for its first widget. */
function Blank() {
  const slots = [
    { x: 16, y: 14, w: 208, h: 48 },
    { x: 16, y: 70, w: 100, h: 48 },
    { x: 124, y: 70, w: 100, h: 48 },
  ]
  return (
    <>
      {slots.map((s, i) => (
        <motion.g key={i} variants={rise} custom={i * 0.12}>
          <rect className="lart__slot" x={s.x} y={s.y} width={s.w} height={s.h} rx={8} />
        </motion.g>
      ))}
      <motion.circle className="lart__pulse is-ink" cx={120} cy={38} r={13} variants={ripple} custom={{ at: 0.6 }} />
      <g transform="translate(120 38)">
        <motion.g variants={pop} custom={0.4}>
          <circle className="lart__ink-f" cx={0} cy={0} r={13} />
          <path className="lart__plus" d="M 0 -5.5 V 5.5 M -5.5 0 H 5.5" />
        </motion.g>
      </g>
    </>
  )
}

/** A tenant's own layout: a board of its own, a trend, bars and a ring. */
function Own() {
  const xs = [28, 64, 100, 136, 172, 212]
  const ys = [50, 40, 45, 32, 38, 28]
  const line = smooth(xs, ys)
  const bars = [
    { x: 36, top: 98 },
    { x: 54, top: 88 },
    { x: 72, top: 94 },
    { x: 90, top: 84 },
  ]
  return (
    <>
      <Card x={16} y={12} w={208} h={52} />
      <motion.g variants={rise} custom={0.1}>
        <path className="lart__wash" d={`${line} L 212 56 L 28 56 Z`} />
      </motion.g>
      <motion.path className="lart__ink-s lart__w2" d={line} variants={draw} custom={{ at: 0.1 }} />

      <Card x={16} y={72} w={100} h={48} />
      {bars.map((b, i) => (
        <motion.path key={b.x} className="lart__ink-s lart__w8" d={`M ${b.x} 108 V ${b.top}`} variants={draw} custom={{ at: 0.3 + i * 0.07 }} />
      ))}

      <Card x={124} y={72} w={100} h={48} />
      <circle className="lart__track lart__w6" cx={152} cy={96} r={13} />
      <motion.path className="lart__ink-s lart__w6" d="M 152 83 A 13 13 0 1 1 152 109 A 13 13 0 1 1 152 83" variants={draw} custom={{ at: 0.5, to: 0.65 }} />
      <motion.g variants={rise} custom={0.65}>
        <path className="lart__skel" d="M 176 90 H 210 M 176 102 H 198" />
      </motion.g>
    </>
  )
}

const SCENES: Record<ArtId, { label: string; Scene: () => ReactNode }> = {
  overview: { label: 'Sign-ins over time, with what was blocked', Scene: Overview },
  executive: { label: 'An identity score with the fix that raises it most', Scene: Executive },
  threats: { label: 'Risk signals found on sign-ins', Scene: Threats },
  'mfa-rollout': { label: 'MFA coverage and the methods people use', Scene: MfaRollout },
  migration: { label: 'Policies moving from the old policies to the policy engine', Scene: Migration },
  coverage: { label: 'Apps a policy protects, and one with no policy', Scene: Coverage },
  lifecycle: { label: 'People who joined, moved and left', Scene: Lifecycle },
  partners: { label: 'A contractor’s access and when it expires', Scene: Partners },
  'help-desk': { label: 'A blocked sign-in and its reason', Scene: HelpDesk },
  service: { label: 'The directory, SMS and email, each connected', Scene: Service },
  audit: { label: 'Changes admins made, each recorded', Scene: Audit },
  'first-steps': { label: 'The first setup steps, two done', Scene: FirstSteps },
  blank: { label: 'An empty dashboard', Scene: Blank },
}

const OWN = { label: 'Your own layout', Scene: Own }


/**
 * A layout card's picture. `hot` is true while the card is hovered or focused: the picture plays its use once, then
 * holds. At rest it shows where the play ends. Any id outside ART_IDS is a tenant's own layout.
 */
export function LayoutArt({ id, hot }: { id: string; hot: boolean }) {
  const still = useReducedMotion()
  const { label, Scene } = isArtId(id) ? SCENES[id] : OWN
  return (
    <motion.span className={`lart is-${isArtId(id) ? id : 'own'}`} role="img" aria-label={label} initial={false} animate={hot && !still ? 'hot' : 'rest'} variants={lift}>
      <svg className="lart__svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
        <Scene />
      </svg>
    </motion.span>
  )
}
