import { motion } from 'motion/react'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Ban, Check, ChevronsUpDown, CircleHelp, Clock, Gauge, Globe, KeyRound, ListFilter, MapPin, Minus, MonitorSmartphone, ShieldCheck, Split, Users, X, AppWindow, type LucideIcon } from 'lucide-react'

import { FALLBACK_NAME, memberGroupIds, type AccessDecision, type Policy, type User } from '../../../data'
import { DECISION_WORDS, decisionsOr } from '../../../decision-words'
import { Face } from '../../../faces'
import { AppLogo } from '../../../logos/AppLogo'
import { DEFAULT_DENY_SCREEN } from '../../../deny-screen'
import { NO_POLICY_NAME, isNoPolicy } from '../../../no-global-default'
import { shows } from '../../../rollout'
import { useBrand } from '../../../store'
import type { LineStatus } from '../../testing/evidence'
import type { SignInScreens } from '../../testing/screens-of'
import { sentenceTokens, tokenValue, type SentenceContext } from '../../testing/sign-in-sentence'
import type { PillCategory } from '../../testing/trace-pills'
import { WhatTheySee } from '../../testing/WhatTheySee'
import type { PolicyConflict, Via } from '../conflicts'
import { NOT_STATED_WORD, activeNode, checkPhase, policyPhase, type CheckRow, type EnginePolicy, type EngineRule, type EngineRun } from '../engine-run'
import { expectMark, traceResult, type TraceResult } from '../journey'
import { Spinner } from '../PolicyStack'
import { ValueMark } from '../SignInCard'
import { groupNamesOf } from '../sign-in-card'
import { addressSaid, refusalOf, truthRun } from './directions-model'
import { RunStage, type StageView } from './RunStage'
import { SignInRow } from './shared/SignInRow'
import type { RunLayoutProps } from './types'
import { lastRowTitle } from './tree-words'
import './tree.css'

/* -----------------------------------------------------------------------------
   The run as a TREE — the route through the map (run-layout.ts `tree`).

        ┌ 1 AWS for engineering ━━━━━━┳━ R1 ✕
     [Maya] ━━ covers via Engineering ━━┫  ━━ first match ━━ R2 ✓ ━━ [Allow on 1 factor]
        ├ 2 AWS billing  ┄┄ also covers ┣─ R3
        ├ 3 …   not reached              ┗─ ✱
        └ 4 …   not reached              ┄┄ [~~Allow with 2FA~~ · not used]

   Four columns, left to right: the sign-in (the root), the application's
   policies in engine order, the deciding policy's rules in rule order, the
   answer. Inside a column, top to bottom is the engine's order; each column
   slides so its chosen node — the policy that decides, the rule the walk
   stopped at, the answer's verdict — sits on ONE horizontal line, the spine:
   the route is a straight lit line across the middle of the map. What was
   read and passed over is above it, what was never needed below.

   The whole map is laid out from the first frame (the plan is known): every
   node has its place, so nothing reflows as the engine plays it — a node not
   reached yet is a skeleton, or nothing at all. Wires are measured from the
   nodes' layout offsets (never transformed rects) into one SVG under them:
   an orthogonal fan with rounded corners from a trunk beside each source,
   every branch's reason written on its own run into the target ("not in it",
   "switched off", "first match", "✕ Network").

   Colour is meaning: blue only where the engine is working (a branch being
   asked, a rule being read, the route's tip as it draws), the route a strong
   neutral while it plays and its tone once the answer lands — green for an
   allow, any factor; red for Deny; amber for Depends — a failed rule's
   branch red, a policy that also covers the person amber and dashed, the
   rest grey hairlines, not reached at half strength. Never orange.

   Motion is the plan's: every state is read off `s` with the engine's pure
   helpers; the only animation is a branch growing as the engine reaches it
   (motion's pathLength), a node fading in, a mark landing. The camera keeps
   the active node in view while it plays and fits the map as it lands.

   Once it has landed, every policy, rule and ghost can be asked why: rest on
   it, focus it (Tab) or press it (pinned until Escape or a press elsewhere)
   and one card beside it says what was asked and what this sign-in had —
   "Needs Contractors · Has Maya Iyer · Engineering, Finance". A who that
   passed says the person's way in on its own line under the rule's groups,
   so the fact is never read as the requirement. A view too narrow for the
   map at the words' size (1280) takes tighter columns (`is-tight`).
   -------------------------------------------------------------------------- */

// --- Words and marks ------------------------------------------------------------------------

type Tone = 'positive' | 'negative' | 'notice' | 'neutral'

/** The route's one colour: an allow is green whatever its factors, Deny red, Depends amber. */
function toneOf(plan: EngineRun): Tone {
  const o = plan.outcome
  if (o.status === 'decided' && o.decision) return o.decision === 'deny' ? 'negative' : 'positive'
  return o.status === 'depends' ? 'notice' : 'neutral'
}

const CATEGORY_ICON: Record<PillCategory, LucideIcon> = {
  who: Users,
  network: Globe,
  place: MapPin,
  device: MonitorSmartphone,
  time: Clock,
  risk: Gauge,
  app: AppWindow,
  other: ListFilter,
}

const DECISION_ICON: Record<AccessDecision, LucideIcon> = { '1fa': ShieldCheck, '2fa': KeyRound, deny: Ban }

/** A policy's reason, as the few words on its branch. */
function branchWords(p: EnginePolicy): string {
  const r = p.reason
  if (!r) return ''
  if (/ is not in (it|this policy)$/.test(r) || r === 'Not in this policy') return 'not in it'
  if (r === 'Not turned on yet') return 'not turned on'
  return r.charAt(0).toLowerCase() + r.slice(1)
}

/** Two names said, the rest counted: "Engineering, Contractors", "Engineering, Finance +1". */
function namesOf(names: readonly string[]): string {
  return `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`
}

/** How a policy's audience lets the person in: "via Engineering", "by name", "everyone"; '' when it does not. */
function policyVia(p: Policy | undefined, person: User | null, groupName: (id: string) => string): string {
  if (!p || !person) return ''
  const a = p.audience
  if (a.everyone) return 'everyone'
  if (a.userIds.includes(person.id)) return 'by name'
  const gs = memberGroupIds(person).filter((g) => a.groupIds.includes(g))
  return gs.length > 0 ? `via ${namesOf(gs.map(groupName))}` : ''
}

/** How the deciding policy covers the person: "covers via Engineering", "covers by name", "fallback". */
function coverWords(p: Policy | undefined, person: User | null, isDefault: boolean, groupName: (id: string) => string): string {
  if (isDefault) return 'fallback'
  const v = policyVia(p, person, groupName)
  return v ? `covers ${v}` : 'covers'
}

/** Who a policy is for, as its audience names them: "Engineering, DevOps", "Everyone". */
function audienceOf(p: Policy | undefined, groupName: (id: string) => string, userName: (id: string) => string): string {
  if (!p) return ''
  const a = p.audience
  if (a.everyone) return 'Everyone'
  const names = [...a.groupIds.map(groupName), ...a.userIds.map(userName)]
  return names.length > 0 ? names.join(', ') : 'Nobody'
}

/** A later policy's way in, as few words: " via Finance", " via Engineering +1", " by name", " everyone". */
function viaWords(v: Via): string {
  if (!v.matches) return ''
  if (v.kind === 'everyone') return ' everyone'
  if (v.kind === 'person') return ' by name'
  const g = v.groups
  return g.length > 0 ? ` via ${namesOf(g.map((x) => x.name))}` : ''
}

/** The factors the person goes through, from the pages they would get: Password → Google Authenticator → Signed in. */
function chainOf(screens: readonly SignInScreens[], decision: AccessDecision | null): { steps: string[]; deny: string | null } {
  if (!decision) return { steps: [], deny: null }
  const sc = screens.find((x) => x.decision === decision) ?? screens[0]
  if (!sc) return { steps: [], deny: null }
  const steps: string[] = []
  let deny: string | null = null
  for (const st of sc.steps) {
    if (st.kind === 'password') steps.push('Password')
    else if (st.kind === 'first-method') steps.push(st.method)
    else if (st.kind === 'second') steps.push(st.name)
    else if (st.kind === 'deny') deny = st.message
  }
  if (deny === null) steps.push('Signed in')
  return { steps, deny }
}

function Mark({ status, pop }: { status: LineStatus; pop: boolean }) {
  const glyph = status === 'pass' ? <Check size={13} strokeWidth={2.6} /> : status === 'fail' ? <X size={13} strokeWidth={2.6} /> : <Minus size={13} strokeWidth={2.4} />
  return (
    <motion.span
      className={`rl-tree__mark is-${status}`}
      aria-hidden
      initial={pop ? { scale: 0.55, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={pop ? { scale: { type: 'spring', stiffness: 620, damping: 26 }, opacity: { duration: 0.1 } } : { duration: 0 }}
    >
      {glyph}
    </motion.span>
  )
}

const SAID: Record<LineStatus, string> = { pass: 'passed', fail: 'failed', unknown: "can't tell" }

/** A fact the sign-in leaves out, on the root: said where the answer depends on it. */
const UNSTATED: Record<string, string> = {
  from: 'Network not stated',
  device: 'Device not stated',
  when: 'Time not stated',
  risk: 'Risk score not stated',
}

// --- Geometry --------------------------------------------------------------------------------

interface Box {
  x: number
  y: number
  w: number
  h: number
  /** The port's height: where a wire meets the node. */
  py: number
}
type Boxes = Record<string, Box>

/** How far from its source a fan's trunk stands. */
const TRUNK = 22
const NEAR = 10
/** Room for a branch's words above its wire: two lines. */
const LABEL_H = 32
/** The ground around the map: the host's room over and under it, narrower sides so a 1280 window keeps the words near their size. */
const PAD = { left: 28, right: 28 }
/** The map's width with the wide columns (tree.css): a view with less room takes the tight ones. */
const WIDE_W = 1256
/** The same, complete (TREE_COMPLETE, tree.css `.is-complete`): 180 + 196 + 232 + 240 and three 64 px gaps. Under it the
    tight columns (48 px gaps, 992 wide) fit the 1004 px room a 1440 window keeps with the Check access panel open. */
const COMPLETE_WIDE_W = 1040
/** The tight columns' width, complete (tree.css `.is-complete.is-tight`): under it the snug ones (`.is-snug`, 886 wide). */
const COMPLETE_TIGHT_W = 992
/** RunStage's own top pad; complete, the room starts this far under the sign-in row instead, if that is lower. */
const STAGE_TOP = 64
const ROW_GAP = 24
/** Between the map's right edge and the icon rail laid over the stage. */
const RAIL_GAP = 12

/** The icon rail the page lays over the stage's right edge (the Simulator's tools), if there is one. */
function railOf(sc: HTMLElement): HTMLElement | null {
  let host: HTMLElement | null = sc.closest<HTMLElement>('.rstage')
  for (let i = 0; i < 5 && host; i++) {
    const r = host.querySelector<HTMLElement>('.sim-tools')
    if (r) return r
    host = host.parentElement
  }
  return null
}

/* The Tree, complete (owner, 7 Dec 2026: "doesn't feel very complete … fix the alignment, functions, complete the whole
   view"). rollout.ts `treeComplete`, Design only until he checks. On: one route wired end to end for every outcome (a
   sign-in no policy covers ends on a "No policy covers …" node, never a rule hanging on its own), every card's head on
   the spine, one gap between every column, the map inside the room with the panel open, the sign-in said once (the row
   above keeps it; the root is a slim start node), and every card says its state under its name ("Not in it", "First
   match", "No match · Who", "Not reached"). Off: the Tree as it was. */
const TREE_COMPLETE: boolean = shows('treeComplete')
/** The stand-in decider's node, at the end of the policy column. */
const STAND_IN_K = 'p:no-policy'
const CORNER = 10

/* A branch: out of the source, along to the trunk, round a corner, up or
   down the trunk, round again, and along into the target — or straight, on
   one line. `tx` is where the trunk stands. */
function branchPath(x1: number, y1: number, x2: number, y2: number, tx: number): string {
  if (Math.abs(y2 - y1) < 1.5) return `M${x1} ${y1} H${x2}`
  const r = Math.min(CORNER, Math.abs(y2 - y1) / 2)
  const d = y2 > y1 ? 1 : -1
  return `M${x1} ${y1} H${tx - r} Q${tx} ${y1} ${tx} ${y1 + d * r} V${y2 - d * r} Q${tx} ${y2} ${tx + r} ${y2} H${x2}`
}

/** Where an element is in the map, by its layout offsets (zoom and transforms leave them be). */
function offsetIn(el: HTMLElement, root: HTMLElement): { x: number; y: number } {
  let x = 0
  let y = 0
  let e: HTMLElement | null = el
  while (e && e !== root) {
    x += e.offsetLeft
    y += e.offsetTop
    e = e.offsetParent as HTMLElement | null
    /* An offset is from the parent's padding edge: complete, a port inside a card (a rule's head, the verdict) counts
       the card's border too, so it lands on the spine with the policies, not a pixel under it. */
    if (TREE_COMPLETE && e && e !== root) {
      x += e.clientLeft
      y += e.clientTop
    }
  }
  return { x, y }
}

type EdgeKind = 'ask' | 'route' | 'passed' | 'quiet' | 'fail' | 'unknown' | 'also' | 'also-info' | 'off'

interface Edge {
  id: string
  from: string
  to: string
  kind: EdgeKind
  /** The trunk: a fan's, beside the source; or `near`, tighter in, so a branch from a policy that
      did not decide runs down inside the deciding policy's fan and never crosses it. */
  trunk: 'source' | 'near'
  label: string
  labelKind: 'route' | 'quiet' | 'fail' | 'notice' | 'ask'
  title?: string
  /** It grows as the engine reaches it. */
  grow: boolean
}

// --- The nodes ---------------------------------------------------------------------------------

type NodeState = 'hidden' | 'skel' | 'working' | 'route' | 'passed' | 'quiet' | 'fail' | 'unknown' | 'also' | 'also-info' | 'off'

/* A node's name, at its full size from the first frame: while the engine
   has not reached it, a bar over it in its place — so nothing reflows as the
   names come up. Its side slot (the spinner while it is worked on, Open once
   the run has landed) is always kept, for the same reason. */
function NameLine({ name, skel }: { name: string; skel: boolean }) {
  return (
    <span className="rl-tree__namewrap">
      {/* Complete: two lines at most on every card, so the heads keep one height; the whole name on rest. */}
      <span className={`rl-tree__name${skel ? ' is-hidden' : ''}`} title={TREE_COMPLETE && !skel ? name : undefined}>
        {name}
      </span>
      {skel && <span className="rl-tree__skel is-over" aria-hidden />}
    </span>
  )
}

/* Pressing a node, or resting on it, says why it is where it is: one card
   under it (over it, above the route), the rule's ask beside the sign-in's
   fact. Only once the run has landed: while it plays, the engine has the floor. */
interface Peek {
  enabled: boolean
  shown: string | null
  hover: (k: string | null, from?: string) => void
  focus: (k: string | null, from?: string) => void
  press: (k: string) => void
}
const WHY_ID = 'rl-tree-why'

function WhyHit({ k, peek, className, children }: { k: string; peek: Peek; className: string; children: ReactNode }) {
  if (!peek.enabled) return <span className={className}>{children}</span>
  const on = peek.shown === k
  return (
    <button
      type="button"
      className={`${className} rl-tree__whybtn`}
      aria-expanded={on}
      aria-describedby={on ? WHY_ID : undefined}
      onClick={() => peek.press(k)}
      onFocus={() => peek.focus(k)}
      onBlur={() => peek.focus(null, k)}
    >
      {children}
    </button>
  )
}

/** Resting the pointer on a card peeks at its why. */
function hoverProps(k: string, peek: Peek) {
  return peek.enabled ? { onPointerEnter: () => peek.hover(k), onPointerLeave: () => peek.hover(null, k) } : null
}

function Side({ working, open }: { working: boolean; open: { label: string; go: () => void } | null }) {
  return (
    <span className="rl-tree__side">
      {working ? (
        <Spinner small />
      ) : open ? (
        <button type="button" className="rl-tree__go" aria-label={open.label} onClick={open.go}>
          <ArrowUpRight size={12} strokeWidth={2.2} aria-hidden />
        </button>
      ) : null}
    </span>
  )
}

/** A card's state, said under its name (TREE_COMPLETE): "Not in it", "First match", "No match · Who". */
interface Say {
  text: string
  tone: 'route' | 'fail' | 'notice' | 'quiet'
}

/* The name over its state line: one line kept from the first frame (a bar until the engine reaches it), so the card
   never changes height as the words land. */
function NameAndSay({ name, skel, say }: { name: string; skel: boolean; say: Say }) {
  return (
    <span className="rl-tree__body">
      <NameLine name={name} skel={skel} />
      <span className={`rl-tree__say is-${say.tone}`} title={say.text || undefined}>
        {say.text}
      </span>
    </span>
  )
}

/** One policy of the application, compact: its number and its name. */
const PolicyNode = memo(function PolicyNode({
  p,
  state,
  live,
  anchor,
  landed,
  animate,
  onOpen,
  peek,
  say,
}: {
  p: EnginePolicy
  state: NodeState
  /** The engine is on it between its own beats (the decider opening): its ring blue, nothing else changes. */
  live: boolean
  anchor: boolean
  landed: boolean
  animate: boolean
  onOpen: (id: string) => void
  peek: Peek
  /** Its state under its name (TREE_COMPLETE); absent, the card is its number and name only. */
  say?: Say
}) {
  const shown = state !== 'hidden'
  const k = `p:${p.policyId}`
  return (
    <motion.div
      className="rl-tree__slot"
      initial={animate ? { opacity: 0 } : false}
      animate={{ opacity: shown ? 1 : 0 }}
      transition={{ duration: animate ? 0.2 : 0 }}
      aria-hidden={!shown}
    >
      <div
        className={`rl-tree__card rl-tree__pol is-${state}${live && state !== 'working' ? ' is-live' : ''}${p.isGlobalDefault ? ' is-default' : ''}${peek.shown === k ? ' is-peek' : ''}`}
        data-card
        data-k={k}
        data-node={p.node}
        {...(anchor ? { 'data-anchor': '' } : null)}
        {...hoverProps(k, peek)}
      >
        <WhyHit k={k} peek={peek} className="rl-tree__hit">
          <span className="rl-tree__num">{p.order}</span>
          {say ? <NameAndSay name={p.name} skel={state === 'skel'} say={say} /> : <NameLine name={p.name} skel={state === 'skel'} />}
        </WhyHit>
        <Side working={state === 'working'} open={landed ? { label: `Open ${p.name}`, go: () => onOpen(p.policyId) } : null} />
      </div>
    </motion.div>
  )
})

/* A sign-in no policy covers (TREE_COMPLETE): the stand-in decider (no-global-default.ts NO_POLICY) as the policy
   column's last node, on the route, so the walk runs root → "No policy covers …" → the answer with no gap and no rule
   hanging on its own. It is in no list, so it has no number and nothing to open; resting on it says why. */
function StandInNode({ who, state, animate, peek, passed }: { who: string; state: 'hidden' | 'skel' | 'route'; animate: boolean; peek: Peek; passed: boolean }) {
  const shown = state !== 'hidden'
  const k = STAND_IN_K
  const on = state === 'route'
  return (
    <motion.div className="rl-tree__slot" initial={animate ? { opacity: 0 } : false} animate={{ opacity: shown ? 1 : 0 }} transition={{ duration: animate ? 0.2 : 0 }} aria-hidden={!shown}>
      <div className={`rl-tree__card rl-tree__pol rl-tree__standin is-${state}${peek.shown === k ? ' is-peek' : ''}`} data-card data-k={k} data-anchor="" {...hoverProps(k, peek)}>
        <WhyHit k={k} peek={peek} className="rl-tree__hit">
          {/* An empty chip until the engine reaches it, like a numbered policy's skeleton: the mark would give the answer away. */}
          <span className="rl-tree__num" aria-hidden>
            {on && <Ban size={12} strokeWidth={2.2} />}
          </span>
          {/* The decision is the answer card's to say; this says only why the walk ends here. */}
          <NameAndSay name={`No policy covers ${who}`} skel={!on} say={{ text: on ? (passed ? 'Not in any policy' : 'No policy on this app') : '', tone: 'route' }} />
        </WhyHit>
        <span className="rl-tree__side" />
      </div>
    </motion.div>
  )
}

/* One check row inside a rule: its category's icon and word, what the rule
   asks for (or, failing, what failed), and its mark — the spinner while it
   is read. Not stated: Add, which opens the panel on that field. Drawn at
   its settled size from the first frame — a bar over it until it is read,
   and the words it will settle to kept under the ones it shows — so the
   rule never changes height as it is read. */
function CheckLine({ row, phase, animate, onAdd, fact }: { row: CheckRow; phase: 'hidden' | 'working' | 'settled'; animate: boolean; onAdd?: () => void; fact?: string }) {
  const Icon = CATEGORY_ICON[row.category]
  const hidden = phase === 'hidden'
  const working = phase === 'working'
  const final = row.status === 'pass' ? row.requirement : row.status === 'unknown' && row.value === NOT_STATED_WORD ? NOT_STATED_WORD : row.line
  const text = working || hidden ? row.requirement : final
  const add = !working && !hidden && row.missing && row.status === 'unknown' && onAdd
  /* A who that passed says the person's way in under what the rule asks — the fact, apart from the requirement.
     Its room is kept from the first frame, so the rule never grows as the mark lands. */
  const by = fact && row.category === 'who' && row.status === 'pass' ? fact : ''
  return (
    <li className={`rl-tree__row is-${hidden ? 'skel' : working ? 'working' : row.status}`} title={hidden || working ? undefined : row.say || row.tip} aria-hidden={hidden || undefined}>
      <Icon className="rl-tree__ricon" size={13} strokeWidth={2} aria-hidden />
      <span className="rl-tree__rword">{row.word}</span>
      <span className="rl-tree__rtext">
        <span>{text}</span>
        {text !== final && (
          <span className="is-sizer" aria-hidden>
            {final}
          </span>
        )}
      </span>
      {add && (
        <button type="button" className="rl-tree__add" onClick={onAdd} aria-label={`Add ${row.word.toLowerCase()}`}>
          Add
        </button>
      )}
      <span className="rl-tree__rmark">
        {working ? <Spinner small /> : hidden ? null : <Mark status={row.status} pop={animate} />}
        {!working && !hidden && <span className="u-sr-only">{SAID[row.status]}</span>}
      </span>
      {by && <span className={`rl-tree__rfact${hidden || working ? ' is-hidden' : ''}`}>{by}</span>}
      {hidden && <span className="rl-tree__skel is-row" aria-hidden />}
    </li>
  )
}

function RuleNode({
  r,
  s,
  state,
  result,
  live,
  anchor,
  landed,
  animate,
  policyId,
  onOpen,
  onAdd,
  fact,
  peek,
  say,
  ifNot = false,
  risk,
}: {
  r: EngineRule
  s: number
  state: NodeState
  result: TraceResult
  /** The engine is still on it after its last mark (a match said, a miss kept): its ring blue. */
  live: boolean
  anchor: boolean
  landed: boolean
  animate: boolean
  policyId: string | null
  onOpen: (policyId: string, ruleId: string) => void
  onAdd: RunLayoutProps['onAdd']
  /** The person's way in, under a who that passed: "Maya Iyer · via Engineering". */
  fact: string
  peek: Peek
  /** Its state under its name (TREE_COMPLETE). Once the run has landed only the rule the walk stopped at keeps its
      check rows; the rest are a head and that line (their rows stay in the why card). */
  say?: Say
  /** The answer Depends (TREE_COMPLETE): the last row is the "if not" branch, so it says its decision. */
  ifNot?: boolean
  /** A step-up decided by the sign-in's risk (TREE_COMPLETE): one more row on the rule the walk stopped at, the score. */
  risk?: { score: number | null; profile: string }
}) {
  const k = `r:${r.id}`
  const last = r.index === null
  const shown = state !== 'hidden'
  /* The rows the rule holds: every row read for a rule that matched or could
     not be told; for a rule that did not match, ONE row — the latest read,
     one after another in the same place, ending on the one that failed (the
     rows are stacked in one cell, so it is as tall as the tallest from the
     start); none for the rest. */
  const read = r.checks.slice(0, r.checked)
  let rows: ReactNode = null
  if (r.visited && read.length > 0) {
    if (r.state === 'no-match') {
      const settled = s >= r.endAt
      let k = settled && r.failing !== null ? r.failing : -1
      if (k < 0) {
        for (let i = read.length - 1; i >= 0; i--) {
          if (checkPhase(r, i, s) !== 'hidden') {
            k = i
            break
          }
        }
      }
      const showing = k >= 0 ? k : read.length - 1
      rows = (
        <div className="rl-tree__rows is-one">
          {read.map((row, i) => {
            const on = i === showing
            const phase = k < 0 ? 'hidden' : settled ? 'settled' : checkPhase(r, i, s)
            return (
              <motion.ul
                key={row.key}
                className={`rl-tree__tick${on ? '' : ' is-off'}`}
                initial={false}
                animate={{ opacity: on ? 1 : 0 }}
                transition={{ duration: animate ? 0.14 : 0 }}
                aria-hidden={!on || undefined}
              >
                <CheckLine row={row} phase={phase} animate={animate} onAdd={row.missing ? () => onAdd(row.missing!) : undefined} />
              </motion.ul>
            )
          })}
        </div>
      )
    } else {
      rows = (
        <ul className="rl-tree__rows">
          {read.map((row, k) => (
            <CheckLine key={row.key} row={row} phase={checkPhase(r, k, s)} animate={animate} fact={fact} onAdd={row.missing ? () => onAdd(row.missing!) : undefined} />
          ))}
          {risk && landed && state === 'route' && (
            <li className="rl-tree__row is-risk" title={`${risk.profile} sets the step for this score`}>
              <Gauge className="rl-tree__ricon" size={13} strokeWidth={2} aria-hidden />
              <span className="rl-tree__rword">Risk</span>
              <span className="rl-tree__rtext">
                <span>{risk.score === null ? NOT_STATED_WORD : `Score ${risk.score} decides`}</span>
              </span>
              <span className="rl-tree__rmark" />
            </li>
          )}
        </ul>
      )
    }
  }
  if (say && landed && !(state === 'route' && !last)) rows = null
  const skel = result === 'waiting'
  /* Complete: the last row's decision only where it is the "if not" branch of a Depends. Landed on, the answer card
     beside it says the decision; never reached, it is no second answer. */
  const then = say ? (last && ifNot && (state === 'unknown' || state === 'route') ? DECISION_WORDS[r.decision] : '') : last ? DECISION_WORDS[r.decision] : state === 'off' ? 'Off' : ''
  return (
    <motion.div
      className="rl-tree__slot"
      initial={animate ? { opacity: 0 } : false}
      animate={{ opacity: shown ? 1 : 0 }}
      transition={{ duration: animate ? 0.2 : 0 }}
      aria-hidden={!shown}
    >
      <div
        className={`rl-tree__card rl-tree__rule is-${state}${live && state !== 'working' ? ' is-live' : ''}${last ? ' is-last' : ''}${peek.shown === k ? ' is-peek' : ''}`}
        data-card
        data-k={k}
        data-node={r.node}
        {...(anchor ? { 'data-anchor': '' } : null)}
        {...hoverProps(k, peek)}
      >
        <div className="rl-tree__rhead" data-port>
          <WhyHit k={k} peek={peek} className="rl-tree__hit">
            <span className="rl-tree__num">{last ? '✱' : (r.index ?? 0) + 1}</span>
            {say ? <NameAndSay name={r.name} skel={skel && !last} say={say} /> : <NameLine name={r.name} skel={skel && !last} />}
            {then && <span className={`rl-tree__then${skel ? ' is-hidden' : ''}`}>{then}</span>}
          </WhyHit>
          {!last && <Side working={state === 'working'} open={landed && policyId ? { label: `Open rule ${(r.index ?? 0) + 1}`, go: () => onOpen(policyId, r.id) } : null} />}
        </div>
        {rows}
      </div>
    </motion.div>
  )
}

/* A run of rules folded to one quiet card (TREE_COMPLETE): two or more in a row that did not match, or were not
   reached, read as one line so a long policy keeps the map at its words' size. Pressing it shows them all. */
interface Fold {
  id: string
  start: number
  end: number
  kind: 'fail' | 'quiet'
  name: string
  say: string
}

function FoldNode({ f, state, animate, onOpen }: { f: Fold; state: NodeState; animate: boolean; onOpen: (id: string) => void }) {
  const shown = state !== 'hidden'
  const skel = state === 'skel'
  return (
    <motion.div className="rl-tree__slot" initial={animate ? { opacity: 0 } : false} animate={{ opacity: shown ? 1 : 0 }} transition={{ duration: animate ? 0.2 : 0 }} aria-hidden={!shown}>
      <div className={`rl-tree__card rl-tree__rule rl-tree__fold is-${skel ? 'skel' : f.kind}`} data-card data-k={f.id}>
        <div className="rl-tree__rhead" data-port>
          <button type="button" className="rl-tree__hit rl-tree__whybtn" aria-expanded={false} aria-label={`Show ${f.name.split(' · ')[0].toLowerCase()}`} onClick={() => onOpen(f.id)} disabled={skel}>
            <span className="rl-tree__num" aria-hidden>
              <ChevronsUpDown size={12} strokeWidth={2.2} />
            </span>
            <NameAndSay name={f.name} skel={skel} say={{ text: f.say, tone: f.kind === 'fail' ? 'fail' : 'quiet' }} />
          </button>
        </div>
      </div>
    </motion.div>
  )
}

/* A policy that also covers the person, at the end of its dashed branch:
   what it would have given, struck through — it is not used. */
function GhostLeaf({ c, shown, conflict, animate, peek }: { c: PolicyConflict; shown: boolean; conflict: boolean; animate: boolean; peek: Peek }) {
  const would = ghostWould(c)
  const k = `g:${c.policyId}`
  return (
    <motion.div className="rl-tree__slot" initial={animate ? { opacity: 0 } : false} animate={{ opacity: shown ? 1 : 0 }} transition={{ duration: animate ? 0.24 : 0 }} aria-hidden={!shown}>
      <div className={`rl-tree__card rl-tree__ghost${conflict ? ' is-conflict' : ''}${peek.shown === k ? ' is-peek' : ''}`} data-card data-k={k} {...hoverProps(k, peek)}>
        <WhyHit k={k} peek={peek} className="rl-tree__ghit">
          <span className="rl-tree__gwould" data-port>
            <s>{would}</s>
            <span> · not used</span>
          </span>
          <span className="rl-tree__gby">{c.ruleNumber !== null ? `Rule ${c.ruleNumber} · ${c.ruleName}` : FALLBACK_NAME}</span>
        </WhyHit>
      </div>
    </motion.div>
  )
}

function ghostWould(c: PolicyConflict): string {
  return c.status === 'decided' && c.decision ? DECISION_WORDS[c.decision] : decisionsOr(c.possible) || 'Can’t tell'
}

// --- Why ---------------------------------------------------------------------------------------

/** One check, the rule's ask beside the sign-in's fact. */
interface WhyPair {
  key: string
  word: string
  needs: string
  has: string
  status: LineStatus
}
interface WhyBody {
  title: string
  tone: Tone
  lines: string[]
  pairs: WhyPair[]
}

/** A lens keeps the hover card this far inside the stage's view (screen px). */
const WHY_EDGE_PX = 8

/** `clamp` (a lens, spec 5 Dec, 2.2): the card is kept inside the stage's view, not only the map, so it never runs off
    the right edge of a map wider than the view. Measured once it stands, at the world's zoom (RunStage sets it on
    `.rstage__world`); the shift is a left offset, never a transform on the motion element. */
function WhyCard({ body, box, below, mapH, mapW, clamp = false }: { body: WhyBody; box: Box; below: boolean; mapH: number; mapW: number; clamp?: boolean }) {
  const width = Math.max(box.w, 288)
  const ref = useRef<HTMLDivElement | null>(null)
  const [dx, setDx] = useState(0)
  const dxNow = useRef(0)
  useLayoutEffect(() => {
    const el = ref.current
    const view = el?.closest<HTMLElement>('.rstage__scroll')
    if (!clamp || !el || !view) return
    const z = Number(el.closest<HTMLElement>('.rstage__world')?.style.zoom) || 1
    const r = el.getBoundingClientRect()
    const v = view.getBoundingClientRect()
    /* Where it stands unshifted, on screen; then back inside the right edge, and never past the left. */
    const from = r.left - dxNow.current * z
    const shift = Math.max(Math.min(0, v.right - WHY_EDGE_PX - (from + r.width)), v.left + WHY_EDGE_PX - from)
    const next = Math.round(shift / z)
    if (next === dxNow.current) return
    dxNow.current = next
    setDx(next)
  }, [clamp, box.x, box.y, box.w, box.h, below, mapW, mapH])
  const left = Math.max(0, Math.min(box.x, mapW - width)) + dx
  const pos: CSSProperties = below ? { left, top: box.y + box.h + 8, width } : { left, bottom: mapH - box.y + 8, width }
  return (
    <motion.div ref={ref} id={WHY_ID} role="note" className={`rl-tree__why is-${body.tone}`} data-card style={pos} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.14 }}>
      <p className="rl-tree__wtitle">{body.title}</p>
      {body.pairs.length > 0 && (
        <ul className="rl-tree__wpairs">
          {body.pairs.map((x) => (
            <li key={x.key} className={`rl-tree__wpair is-${x.status}`}>
              <span className="rl-tree__wword">{x.word}</span>
              <span className="rl-tree__wvals">
                <span className="rl-tree__wlab">Needs</span>
                <span className="rl-tree__wneed">{x.needs || '—'}</span>
                <span className="rl-tree__wlab">Has</span>
                <span className="rl-tree__whas">{x.has || '—'}</span>
              </span>
              <span className="rl-tree__rmark">
                <Mark status={x.status} pop={false} />
                <span className="u-sr-only">{SAID[x.status]}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {body.lines.map((l) => (
        <p key={l} className="rl-tree__wline">
          {l}
        </p>
      ))}
    </motion.div>
  )
}

// --- The layout ------------------------------------------------------------------------------

type ColId = 'root' | 'pol' | 'rules' | 'out'
const COLS: readonly ColId[] = ['root', 'pol', 'rules', 'out']

export default function TreeLayout(given: RunLayoutProps) {
  /* On a refusal by a zone's deny list every numbered rule is Not reached (CHECK_TRUTH, directions-model truthRun). */
  const truth = truthRun(given.plan)
  const props = truth === given.plan ? given : { ...given, plan: truth }
  const { plan, s, running, animate, reduced, jumped, runKey, form, rows: rowsRead, asGroup, screens, expected, weaker, changed, onPressPerson, onOpenPolicy, onOpenRule, onAdd } = props
  const brand = useBrand()
  const { users, groups, apps, zones } = brand
  const tenant = props.policies ?? brand.policies
  const stage = useRef<StageView | null>(null)
  const mapRef = useRef<HTMLDivElement | null>(null)
  /* Complete: the folds pressed open this run. */
  const [unfold, setUnfold] = useState<readonly string[]>([])

  const person = users.find((u) => u.id === form.personId) ?? null
  const app = apps.find((a) => a.id === form.appId) ?? null
  const groupName = (id: string) => groups.find((g) => g.id === id)?.name ?? id
  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? id
  const tone = toneOf(plan)
  /* Drawn as a lens of Access checks (spec 5 Dec, 2.2): the lens switch first in the dock, Fit to view alone after it,
     and the hover card kept inside the view. */
  const lens = !!props.lenses

  /* Where the run is. */
  const decidingAt = plan.steps.findIndex((st) => st.kind === 'deciding')
  const landed = plan.at.outcome >= 0 ? s >= plan.at.outcome : !running
  const policiesIn = plan.at.which >= 0 && s >= plan.at.which
  const rulesIn = plan.at.expand >= 0 && s >= plan.at.expand
  const outDrawing = decidingAt >= 0 && s >= decidingAt
  const deciderIdx = plan.policies.findIndex((p) => p.decides)
  const landing = plan.landing
  const landRule = landing !== null ? plan.rules[landing] : undefined

  /* Who else covers the person, said once the answer lands: the conflicts amber, the rest grey. */
  const also = useMemo(() => {
    const c = plan.conflicts
    const conflictIds = new Set((c?.findings ?? []).filter((f) => f.tone === 'conflict' && (f.kind === 'policy-conflict' || f.kind === 'same-group-policy')).map((f) => f.target.policyId))
    return (c?.policies ?? []).filter((x) => plan.policies.some((p) => p.policyId === x.policyId)).map((x) => ({ c: x, conflict: conflictIds.has(x.policyId) }))
  }, [plan])
  const alsoOf = (id: string) => also.find((a) => a.c.policyId === id) ?? null

  /* What the engine is on (engine-run.ts activeNode): the camera keeps it in view, and its ring is blue. */
  const active = running && !landed ? activeNode(plan, s) : null

  // --- Each node's state at this step ---

  const policyState = (p: EnginePolicy): NodeState => {
    if (!policiesIn) return 'hidden'
    const ph = policyPhase(p, s)
    if (ph === 'waiting') return 'skel'
    /* One asked at a time: the plan keeps the one before the last asked "working" until the decider
       settles, so the engine's own node (activeNode) says which is blue. */
    if (ph === 'working' && (active === null || active === p.node)) return 'working'
    if (p.decides) return 'route'
    const a = landed ? alsoOf(p.policyId) : null
    if (a) return a.conflict ? 'also' : 'also-info'
    if (p.kind === 'waiting' || p.kind === 'elsewhere') return 'off'
    return p.scanned ? 'passed' : 'quiet'
  }
  const ruleResult = (r: EngineRule) => traceResult(r, s)
  const ruleState = (r: EngineRule, i: number): NodeState => {
    if (!rulesIn) return 'hidden'
    switch (ruleResult(r)) {
      case 'waiting':
        return 'skel'
      case 'reading':
        return 'working'
      case 'matched':
        return i === landing ? 'route' : 'passed'
      case 'missed':
      case 'folded':
        return 'fail'
      case 'unknown':
        return 'unknown'
      case 'possible':
        /* Complete, on a Depends: the "if not" row decided nothing, so it is one more amber branch, never the route. */
        return i === landing && !dependsRoute ? 'route' : 'unknown'
      case 'off':
        return 'off'
      default:
        return 'quiet'
    }
  }

  // --- The edges at this step ---

  const decider = deciderIdx >= 0 ? plan.policies[deciderIdx] : undefined
  const refused = refusalOf(plan)
  const deciderPolicy = decider ? tenant.find((p) => p.id === decider.policyId) : undefined
  /* Complete, on a Depends: nothing decided, so the route ends at the policy. Its rules that could still decide, and
     its last row, are equal amber branches, each wired on into the answer; the rules column centres on the policy. */
  const dependsRoute = TREE_COMPLETE && plan.outcome.status === 'depends' && !!decider
  /* Complete: no policy covers the person, so the stand-in decides (engine-run.ts, no-global-default.ts). It is in no
     list, so it gets its own node on the route and the rules column goes: its one row ("Nothing else matched") adds
     nothing the node does not say. */
  const standIn = TREE_COMPLETE && !plan.empty && (isNoPolicy(plan.decider?.id) || isNoPolicy(plan.outcome.policyId) || (deciderIdx < 0 && plan.rules.length > 0))
  const standInState: 'hidden' | 'skel' | 'route' = !standIn || !policiesIn ? 'hidden' : landed || outDrawing || (plan.at.found >= 0 && s >= plan.at.found) ? 'route' : 'skel'
  /* Complete: runs of rules that did not match, or were never reached, fold to one card each (two or more in a row).
     The rules after the walk stopped were never read, so they fold from the first frame; the misses above it once the
     run has landed, so the engine is seen reading each. A fold pressed open stays open for the run. */
  const folds: Fold[] = []
  if (TREE_COMPLETE && !standIn && !dependsRoute && landing !== null) {
    const catOf = (r: EngineRule, i: number): Fold['kind'] | null =>
      i === landing ? null : r.state === 'not-reached' ? 'quiet' : r.state === 'no-match' && landed && !running ? 'fail' : null
    let i = 0
    while (i < plan.rules.length) {
      const c = catOf(plan.rules[i], i)
      let j = i
      while (c && j + 1 < plan.rules.length && catOf(plan.rules[j + 1], j + 1) === c) j++
      if (c && j > i && !unfold.includes(`f:${plan.rules[i].id}`)) {
        const run = plan.rules.slice(i, j + 1)
        const nums = run.filter((r) => r.index !== null).map((r) => (r.index as number) + 1)
        const head = nums.length > 1 ? `Rules ${nums[0]}–${nums[nums.length - 1]}` : `Rule ${nums[0]}`
        const name = run.some((r) => r.index === null) ? `${head} · ${FALLBACK_NAME}` : head
        const words = [...new Set(run.map((r) => (r.failing !== null ? r.checks[r.failing]?.word : undefined)))]
        const say = c === 'quiet' ? 'Not reached' : words.length === 1 && words[0] ? `No match · ${words[0]}` : 'No match'
        folds.push({ id: `f:${plan.rules[i].id}`, start: i, end: j, kind: c, name, say })
      }
      i = j + 1
    }
  }
  const foldAt = (i: number) => folds.find((f) => i >= f.start && i <= f.end)
  const edges: Edge[] = []
  if (policiesIn) {
    for (const p of plan.policies) {
      const st = policyState(p)
      if (st === 'hidden' || st === 'skel') continue
      const id = `e:p:${p.policyId}`
      const a = alsoOf(p.policyId)
      if (st === 'working') edges.push({ id, from: 'root', to: `p:${p.policyId}`, kind: 'ask', trunk: 'source', label: '', labelKind: 'ask', grow: true })
      else if (st === 'route')
        edges.push({ id, from: 'root', to: `p:${p.policyId}`, kind: 'route', trunk: 'source', label: coverWords(deciderPolicy, person, p.isGlobalDefault, groupName), labelKind: 'route', grow: true })
      else if ((st === 'also' || st === 'also-info') && a)
        edges.push({ id, from: 'root', to: `p:${p.policyId}`, kind: st, trunk: 'source', label: `also covers${viaWords(a.c.via)}`, labelKind: st === 'also' ? 'notice' : 'quiet', title: a.c.why, grow: false })
      else edges.push({ id, from: 'root', to: `p:${p.policyId}`, kind: st === 'passed' ? 'passed' : st === 'off' ? 'off' : 'quiet', trunk: 'source', label: branchWords(p), labelKind: 'quiet', title: p.tip || p.reason, grow: p.scanned })
    }
  }
  if (standInState === 'route') edges.push({ id: 'e:standin', from: 'root', to: STAND_IN_K, kind: 'route', trunk: 'source', label: '', labelKind: 'route', grow: true })
  if (rulesIn && decider && !standIn) {
    plan.rules.forEach((r, i) => {
      const st = ruleState(r, i)
      if (st === 'hidden' || st === 'skel') return
      const f = foldAt(i)
      if (f) {
        if (i === f.start) edges.push({ id: `e:${f.id}`, from: `p:${decider.policyId}`, to: f.id, kind: f.kind === 'fail' ? 'fail' : 'quiet', trunk: 'source', label: '', labelKind: 'quiet', grow: false })
        return
      }
      const base = { id: `e:r:${r.id}`, from: `p:${decider.policyId}`, to: `r:${r.id}`, trunk: 'source' as const }
      const fail = r.failing !== null ? r.checks[r.failing] : undefined
      if (st === 'working') edges.push({ ...base, kind: 'ask', label: '', labelKind: 'ask', grow: true })
      /* A refusal by a zone's deny list (CHECK_TRUTH): the row was reached before any rule, not after none matched. */
      else if (st === 'route') edges.push({ ...base, kind: 'route', label: r.index === null ? (r.state === 'possible' ? 'if not' : refused ? 'before any rule' : 'none matched') : 'first match', labelKind: 'route', grow: true })
      else if (st === 'fail') edges.push({ ...base, kind: 'fail', label: fail ? `✕ ${fail.word}` : 'no match', labelKind: 'fail', title: r.miss, grow: true })
      else if (st === 'unknown') edges.push({ ...base, kind: 'unknown', label: "can't tell", labelKind: 'notice', grow: true })
      else if (st === 'off') edges.push({ ...base, kind: 'off', label: 'switched off', labelKind: 'quiet', grow: false })
      else edges.push({ ...base, kind: 'quiet', label: '', labelKind: 'quiet', grow: false })
    })
  }
  if (landed) {
    for (const a of also) edges.push({ id: `e:g:${a.c.policyId}`, from: `p:${a.c.policyId}`, to: `g:${a.c.policyId}`, kind: a.conflict ? 'also' : 'also-info', trunk: 'near', label: '', labelKind: 'quiet', grow: false })
  }
  /* The route's last hop, into the answer: from the rule the walk stopped at, else the policy, else the sign-in. */
  const outFrom = standIn ? STAND_IN_K : landRule && rulesIn ? `r:${landRule.id}` : decider ? `p:${decider.policyId}` : 'root'
  if (dependsRoute && rulesIn && (outDrawing || (landed && plan.at.outcome >= 0))) {
    plan.rules.forEach((r, i) => {
      if (ruleState(r, i) === 'unknown') edges.push({ id: `e:o:${r.id}`, from: `r:${r.id}`, to: 'out', kind: landed ? 'unknown' : 'ask', trunk: 'source', label: '', labelKind: 'notice', grow: true })
    })
  } else if (outDrawing || (landed && plan.at.outcome >= 0)) edges.push({ id: 'e:out', from: outFrom, to: 'out', kind: landed ? 'route' : 'ask', trunk: 'source', label: '', labelKind: 'route', grow: true })
  else if (landed && plan.empty) edges.push({ id: 'e:out', from: 'root', to: 'out', kind: 'quiet', trunk: 'source', label: '', labelKind: 'quiet', grow: false })

  // --- Measuring: the columns onto the spine, then every node's box ---

  const [margins, setMargins] = useState<Record<ColId, number>>({ root: 0, pol: 0, rules: 0, out: 0 })
  const [geo, setGeo] = useState<{ boxes: Boxes; w: number; h: number }>({ boxes: {}, w: 0, h: 0 })
  const [tick, setTick] = useState(0)
  const [compact, setCompact] = useState(false)
  /* Complete: the snug columns (a 1440 window with the panel open), and the stage's room kept free of the row and rail. */
  const [snug, setSnug] = useState(false)
  const [room, setRoom] = useState<{ right: number; top: number }>({ right: PAD.right, top: STAGE_TOP })
  const lastFree = useRef(-1)
  const pendingFit = useRef<{ jump: boolean } | null>({ jump: true })

  /* A new run, or one drawn settled at once: the whole map in view. */
  const seenRun = useRef(runKey)
  if (seenRun.current !== runKey) {
    seenRun.current = runKey
    pendingFit.current = { jump: true }
  }
  const wasLanded = useRef(landed)
  if (wasLanded.current !== landed) {
    wasLanded.current = landed
    if (landed) pendingFit.current = { jump: reduced || jumped }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps -- every render measures; each setState is guarded by a change, so it settles
  useLayoutEffect(() => {
    const map = mapRef.current
    if (!map) return
    /* A view too narrow for the map at its words' size (a 1280 window): the tighter columns, so fit keeps zoom 1. */
    const sc = map.closest<HTMLElement>('.rstage__scroll')
    if (sc && TREE_COMPLETE) {
      /* Complete: the room is what the view keeps free — under the sign-in row, and left of the icon rail laid over the
         stage's right edge — so the map never runs under either. */
      const v = sc.getBoundingClientRect()
      const rail = railOf(sc)
      const rb = rail?.getBoundingClientRect()
      const right = rb && rb.width > 0 && rb.left < v.right && rb.right > v.left ? Math.max(PAD.right, Math.ceil(v.right - rb.left) + RAIL_GAP) : PAD.right
      const row = sc.closest('.rstage')?.querySelector<HTMLElement>('.sir')
      const rowB = row?.getBoundingClientRect()
      const top = rowB && rowB.height > 0 ? Math.max(STAGE_TOP, Math.ceil(rowB.bottom - v.top) + ROW_GAP) : STAGE_TOP
      if (right !== room.right || top !== room.top) {
        setRoom({ right, top })
        pendingFit.current = { jump: true }
        return
      }
      const free = sc.clientWidth - PAD.left - right
      const tight = free > 0 && free < COMPLETE_WIDE_W
      const snugNow = free > 0 && free < COMPLETE_TIGHT_W
      if (tight !== compact || snugNow !== snug) {
        setCompact(tight)
        setSnug(snugNow)
        pendingFit.current = { jump: true }
        return
      }
      /* The panel opening or shutting, or the window resized: fit again to the room it leaves. */
      if (Math.abs(free - lastFree.current) > 1) {
        if (lastFree.current >= 0) pendingFit.current = { jump: true }
        lastFree.current = free
      }
    } else if (sc) {
      const room = sc.clientWidth - PAD.left - PAD.right
      const tight = room > 0 && room < WIDE_W
      if (tight !== compact) {
        setCompact(tight)
        pendingFit.current = { jump: true }
        return
      }
    }
    /* The spine: each column's chosen node, its port's middle, on one height. */
    const centre: Partial<Record<ColId, number>> = {}
    for (const c of COLS) {
      const col = map.querySelector<HTMLElement>(`[data-col="${c}"]`)
      const anchor = col?.querySelector<HTMLElement>('[data-anchor]')
      /* A column with no chosen node (complete, a Depends' rules): the middle of its cards sits on the spine. */
      if (col && !anchor && col.hasAttribute('data-centre')) {
        const cards = col.querySelectorAll<HTMLElement>('[data-k^="r:"]')
        if (cards.length > 0) {
          const a = offsetIn(cards[0], map).y
          const last = cards[cards.length - 1]
          centre[c] = (a + offsetIn(last, map).y + last.offsetHeight) / 2 - offsetIn(col, map).y
        }
        continue
      }
      if (!col || !anchor) continue
      const port = anchor.querySelector<HTMLElement>('[data-port]') ?? anchor
      centre[c] = offsetIn(port, map).y - offsetIn(col, map).y + port.offsetHeight / 2
    }
    const top = Math.max(0, ...Object.values(centre).map((v) => v ?? 0))
    const next = { root: 0, pol: 0, rules: 0, out: 0 } as Record<ColId, number>
    for (const c of COLS) next[c] = centre[c] !== undefined ? Math.round(top - (centre[c] as number)) : 0
    if (COLS.some((c) => Math.abs(next[c] - margins[c]) > 0.5)) {
      setMargins(next)
      return
    }
    /* Every node's box, for the wires. */
    const boxes: Boxes = {}
    map.querySelectorAll<HTMLElement>('[data-k]').forEach((el) => {
      const k = el.dataset.k as string
      const o = offsetIn(el, map)
      const port = el.querySelector<HTMLElement>('[data-port]')
      const py = port ? offsetIn(port, map).y + port.offsetHeight / 2 : o.y + el.offsetHeight / 2
      boxes[k] = { x: o.x, y: o.y, w: el.offsetWidth, h: el.offsetHeight, py: Math.round(py * 2) / 2 }
    })
    const w = map.offsetWidth
    const h = map.offsetHeight
    const sig = (g: { boxes: Boxes; w: number; h: number }) => `${g.w}x${g.h}|${Object.entries(g.boxes).map(([k, b]) => `${k}:${b.x},${b.y},${b.w},${b.h},${b.py}`).join(';')}`
    const g = { boxes, w, h }
    if (sig(g) !== sig(geo)) {
      setGeo(g)
      return
    }
    /* Laid out and still: the view may move now. */
    if (pendingFit.current) {
      const opts = pendingFit.current
      pendingFit.current = null
      stage.current?.fit({ max: 1, jump: opts.jump || reduced })
    }
  })

  /* A size that changes by itself — a font arriving, What they see opening — measures again. */
  useEffect(() => {
    const map = mapRef.current
    if (!map || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setTick((t) => t + 1))
    ro.observe(map)
    map.querySelectorAll('[data-col]').forEach((c) => ro.observe(c))
    const sc = map.closest('.rstage__scroll')
    if (sc) ro.observe(sc)
    /* Complete: the sign-in row above the map changes height as it folds; the room under it follows. */
    const row = TREE_COMPLETE ? sc?.closest('.rstage')?.querySelector('.sir') : null
    if (row) ro.observe(row)
    return () => ro.disconnect()
  }, [])
  void tick

  /* While it plays, the camera keeps the engine's node in view (lazily: only when it is not). */
  useEffect(() => {
    if (!active || !animate) return
    const el = mapRef.current?.querySelector(`[data-node="${active}"]`)
    if (el) stage.current?.follow(el, { lazy: true, x: 0.6 })
  }, [active, animate, s])

  // --- The sign-in's facts ---

  /* One line each, the words the panel says; a fact left unstated is said only
     where it is why the answer depends ("Device not stated", amber). */
  const ctx: SentenceContext = { people: users, apps, zones, rows: rowsRead }
  const depends = plan.outcome.status === 'depends'
  const facts = sentenceTokens(rowsRead)
    .filter((t) => t !== 'person' && t !== 'app')
    .map((t) => tokenValue(t, form, ctx))
    /* A stated address is said as its place, never the IP (CHECK_TRUTH). */
    .map((v) => (v.token === 'from' && !v.unset ? { ...v, text: addressSaid(v.text, form.address) } : v))
    .filter((v) => !v.unset || depends)
    .map((v) => ({ v, text: v.unset ? UNSTATED[v.token] : v.token === 'risk' ? `Risk score ${v.text}` : v.text }))
  const groupLine = asGroup ? `A member of ${asGroup}` : person ? groupNamesOf(person, groups).join(', ') : ''

  // --- Why: a node pressed or rested on, once the run has landed ---

  const interactive = landed && !running
  const [hoverK, setHoverK] = useState<string | null>(null)
  const [focusK, setFocusK] = useState<string | null>(null)
  const [pinK, setPinK] = useState<string | null>(null)
  const seenPeekRun = useRef(runKey)
  if (seenPeekRun.current !== runKey) {
    seenPeekRun.current = runKey
    if (hoverK) setHoverK(null)
    if (focusK) setFocusK(null)
    if (pinK) setPinK(null)
    if (unfold.length > 0) setUnfold([])
  }
  const shownK = interactive ? (hoverK ?? focusK ?? pinK) : null
  const peek: Peek = {
    enabled: interactive,
    shown: shownK,
    hover: (k, from) => setHoverK((h) => (k !== null ? k : h === from ? null : h)),
    focus: (k, from) => setFocusK((f) => (k !== null ? k : f === from ? null : f)),
    press: (k) => {
      if (pinK === k) {
        setPinK(null)
        setFocusK(null)
        setHoverK(null)
      } else setPinK(k)
    },
  }

  const who = asGroup ? `anyone in ${asGroup}` : (person?.name ?? 'this person')
  const whoName = asGroup ? `Anyone in ${asGroup}` : (person?.name ?? 'This person')
  const whoGroups = asGroup ? `Anyone in ${asGroup}` : person ? `${person.name} · ${groupNamesOf(person, groups).join(', ') || 'no groups'}` : ''
  /* The person's way in, under a who that passed — the fact, never the rule's groups. */
  const ruleFact = (r: EngineRule) => (asGroup ? `Anyone in ${asGroup}` : person && r.via?.matches && r.via.say ? `${person.name} · ${r.via.say}` : '')
  const pairOf = (r: EngineRule, row: CheckRow): WhyPair => ({
    key: row.key,
    word: row.word,
    needs: row.requirement,
    has: row.category === 'who' ? (row.status === 'pass' ? ruleFact(r) || whoName : whoGroups) : row.value,
    status: row.status,
  })
  const thenWords = (r: EngineRule) => `Then ${DECISION_WORDS[r.decision]}`

  /* Complete: each card's state in words, the why card's own ("Not in it", "No match · Who"), said at rest. */
  const cap = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)
  const policySay = (p: EnginePolicy, st: NodeState): Say | undefined => {
    if (!TREE_COMPLETE) return undefined
    switch (st) {
      case 'route': {
        if (p.isGlobalDefault) return { text: 'Fallback', tone: 'route' }
        /* The root already says the person's groups: a policy that takes in every one of them says so plainly, and
           names a group only when it is one of several. */
        const pol = tenant.find((x) => x.id === p.policyId)
        const mine = person ? memberGroupIds(person) : []
        const whole = !!pol && !!person && !pol.audience.everyone && !pol.audience.userIds.includes(person.id) && mine.length > 0 && mine.every((g) => pol.audience.groupIds.includes(g))
        return { text: asGroup || whole ? 'Covers this sign-in' : cap(coverWords(pol, person, false, groupName)), tone: 'route' }
      }
      case 'also':
        return { text: 'Also covers · not used', tone: 'notice' }
      case 'also-info':
        return { text: 'Also covers · not used', tone: 'quiet' }
      case 'passed':
        return { text: cap(branchWords(p)) || 'Not in it', tone: 'quiet' }
      case 'off':
        return { text: cap(branchWords(p)) || 'Switched off', tone: 'quiet' }
      case 'quiet':
        return { text: 'Not reached', tone: 'quiet' }
      default:
        return { text: '', tone: 'quiet' }
    }
  }
  /* Complete: a step-up decided — the sign-in's risk score is why the rule's Then gave what it gave. */
  const stepUp = TREE_COMPLETE ? plan.outcome.stepUp : undefined
  const ruleSay = (r: EngineRule, st: NodeState): Say | undefined => {
    if (!TREE_COMPLETE) return undefined
    const last = r.index === null
    switch (st) {
      case 'route':
        /* A step-up decided by the sign-in's risk: the rule's Risk row says the score, once. */
        if (!last) return { text: 'First match', tone: 'route' }
        return { text: refused ? 'Before any rule' : r.state === 'possible' ? 'If no rule matches' : 'No rule matched', tone: 'route' }
      case 'fail': {
        const f = r.failing !== null ? r.checks[r.failing] : undefined
        return { text: f ? `No match · ${f.word}` : 'No match', tone: 'fail' }
      }
      case 'unknown': {
        /* The "if not" branch of a Depends: reached only if no rule above matches. */
        if (last) return { text: 'If no rule matches', tone: 'notice' }
        /* What is missing, in the answer's own word ("Needs place" → "place unknown"): a stated network whose place
           can't be told is no unstated network. */
        const u = r.checks.slice(0, r.checked).find((c) => c.status === 'unknown')
        if (!u) return { text: 'Can’t tell', tone: 'notice' }
        if (u.value === NOT_STATED_WORD) return { text: `Can’t tell · ${u.word} not stated`, tone: 'notice' }
        const needs = plan.outcome.view.needs
        return { text: needs.length > 0 ? `Can’t tell · ${needs.join(', ').toLowerCase()} unknown` : `Can’t tell · ${u.word}`, tone: 'notice' }
      }
      case 'passed':
        return { text: 'Matches', tone: 'quiet' }
      case 'off':
        return { text: 'Switched off', tone: 'quiet' }
      case 'quiet':
        return { text: 'Not reached', tone: 'quiet' }
      default:
        return { text: '', tone: 'quiet' }
    }
  }

  const whyOf = (k: string): WhyBody | null => {
    if (k === STAND_IN_K && standIn) {
      const passed = plan.policies.length
      return { title: `No policy covers ${who}`, tone, pairs: [], lines: [passed > 0 ? 'Every policy for this application was passed over' : 'No policy for this application', 'Sign-ins are blocked'] }
    }
    if (k.startsWith('p:') || k.startsWith('g:')) {
      const id = k.slice(2)
      const p = plan.policies.find((x) => x.policyId === id)
      const pol = tenant.find((x) => x.id === id)
      if (!p) return null
      const st = policyState(p)
      const a = alsoOf(id)
      const audience = audienceOf(pol, groupName, userName)
      if (a && (k.startsWith('g:') || st === 'also' || st === 'also-info')) {
        const via = a.c.via.say || policyVia(pol, person, groupName)
        return {
          title: `Also covers ${who} · not used`,
          tone: a.conflict ? 'notice' : 'neutral',
          pairs: [{ key: 'who', word: 'Who', needs: audience, has: via ? `${whoName} · ${via}` : whoName, status: 'pass' }],
          lines: [`It would give ${ghostWould(a.c)}`, decider ? `${decider.name} comes first` : '', a.c.fix].filter(Boolean),
        }
      }
      switch (st) {
        case 'route':
          return p.isGlobalDefault
            ? { title: `Fallback · no policy before it covers ${who}`, tone, pairs: [], lines: [plan.outcome.ruleLine].filter(Boolean) }
            : {
                title: `First policy that covers ${who}`,
                tone,
                pairs: [{ key: 'who', word: 'Who', needs: audience, has: `${whoName}${policyVia(pol, person, groupName) ? ` · ${policyVia(pol, person, groupName)}` : ''}`, status: 'pass' }],
                lines: [plan.outcome.ruleLine].filter(Boolean),
              }
        case 'passed':
          return {
            title: p.reason && !/not in/i.test(p.reason) ? p.reason : `Doesn’t cover ${who}`,
            tone: 'neutral',
            pairs: pol && /not in/i.test(p.reason) ? [{ key: 'who', word: 'Who', needs: audience, has: whoGroups, status: 'fail' }] : [],
            lines: pol && /not in/i.test(p.reason) ? [] : [p.tip].filter(Boolean),
          }
        case 'quiet':
          return { title: 'Not asked', tone: 'neutral', pairs: [], lines: [decider ? `${decider.name} covers ${who} first` : p.reason].filter(Boolean) }
        case 'off':
          return { title: p.reason || 'Switched off', tone: 'neutral', pairs: [], lines: [p.tip, 'Passed over'].filter(Boolean) }
        default:
          return null
      }
    }
    if (k.startsWith('r:')) {
      const i = plan.rules.findIndex((x) => `r:${x.id}` === k)
      const r = plan.rules[i]
      if (!r) return null
      const st = ruleState(r, i)
      const read = r.checks.slice(0, r.checked).map((row) => pairOf(r, row))
      const last = r.index === null
      switch (st) {
        case 'fail': {
          const f = r.failing !== null ? r.checks[r.failing] : undefined
          return { title: f ? `No match · ${f.word} failed` : 'No match', tone: 'negative', pairs: read, lines: [] }
        }
        case 'route':
          if (last && refused) return { title: refused.detail, tone, pairs: [], lines: [thenWords(r)] }
          if (last)
            return {
              title: lastRowTitle(r.state === 'possible'),
              tone,
              pairs: [],
              lines: [thenWords(r)],
            }
          return { title: 'First match · every check passed', tone, pairs: read, lines: [thenWords(r)] }
        case 'passed':
          return { title: 'Matches', tone: 'positive', pairs: read, lines: [thenWords(r)] }
        case 'unknown':
          /* Complete: the card's own words, so the why never says "not stated" of a fact the sign-in states. */
          if (TREE_COMPLETE && last) return { title: 'If no rule matches', tone: 'notice', pairs: [], lines: [thenWords(r)] }
          if (TREE_COMPLETE) return { title: ruleSay(r, st)?.text ?? 'Can’t tell', tone: 'notice', pairs: read, lines: [`If it matches: ${DECISION_WORDS[r.decision]}`] }
          return { title: 'Can’t tell · a fact is not stated', tone: 'notice', pairs: read, lines: [`If it matches: ${DECISION_WORDS[r.decision]}`] }
        case 'off':
          return { title: 'Switched off', tone: 'neutral', pairs: [], lines: ['Passed over'] }
        case 'quiet':
          /* A refusal by a zone's deny list (CHECK_TRUTH): no rule was read, so none decided. */
          if (refused && !last) return { title: 'Not reached', tone: 'neutral', pairs: [], lines: [`${refused.name} · ${refused.detail}`] }
          return {
            title: 'Not read',
            tone: 'neutral',
            pairs: [],
            lines: [landRule && landRule.index !== null ? `Rule ${landRule.index + 1} matched first` : 'A rule above decided'],
          }
        default:
          return null
      }
    }
    return null
  }
  const why = shownK ? whyOf(shownK) : null
  const whyBox = shownK ? geo.boxes[shownK] : undefined
  const spineY = geo.boxes.out?.py ?? geo.boxes.root?.py ?? 0

  // --- The answer ---

  const o = plan.outcome
  const decided = o.status === 'decided' && o.decision ? o.decision : null
  const Icon = decided ? DECISION_ICON[decided] : o.status === 'depends' ? Split : CircleHelp
  const word = decided ? DECISION_WORDS[decided] : o.status === 'depends' ? 'Depends' : o.view.line || 'No policy decides'
  const byRule = o.ruleLine ? o.ruleLine.split(' · ')[0] : ''
  /* Complete: the stand-in is no policy to name a rule of or open, and the node before the answer already says no
     policy covers the person, so the answer says no "Decided by". A Depends names the policy it depends on, no rule. */
  const byNoPolicy = TREE_COMPLETE && isNoPolicy(o.policyId)
  const by = byNoPolicy ? null : o.policyName ? (
    <>
      {o.policyName}
      {byRule && !dependsRoute && <span className="rl-tree__byrule"> · {byRule}</span>}
    </>
  ) : null
  /* Complete: the stand-in is in no list, so screensOf finds no pages for it. Its last row denies with the tenant's
     default message (no-global-default.ts NO_POLICY): the same parts as every other Deny card. */
  const ownScreens: SignInScreens[] =
    byNoPolicy && decided === 'deny' && screens.length === 0
      ? [
          {
            decision: 'deny',
            policyName: o.policyName || NO_POLICY_NAME,
            ruleName: FALLBACK_NAME,
            steps: [{ kind: 'deny', message: DEFAULT_DENY_SCREEN.message }],
            ...(person ? { person: { name: person.name, email: person.email } } : null),
          },
        ]
      : []
  const pages = ownScreens.length > 0 ? ownScreens : screens
  const chain = chainOf(pages, decided)
  const mark = expectMark(decided, expected, weaker)
  const see0 = pages.length > 0 && form.appId !== null

  // --- Drawing ---

  const wire = (e: Edge) => {
    const a = geo.boxes[e.from]
    const b = geo.boxes[e.to]
    if (!a || !b) return null
    const x1 = a.x + a.w
    const x2 = b.x
    const tx = e.trunk === 'source' ? x1 + TRUNK : x1 + NEAR
    return { d: branchPath(x1, a.py, x2, b.py, tx), x2, y2: b.py, tx }
  }
  const drawn = edges.map((e) => ({ e, w: wire(e) })).filter((x): x is { e: Edge; w: NonNullable<ReturnType<typeof wire>> } => x.w !== null)
  /* Quiet under loud: the hairlines first, the route last, so a shared trunk takes the stronger colour. */
  const RANK: Record<EdgeKind, number> = { quiet: 0, off: 0, 'also-info': 1, passed: 1, also: 2, unknown: 3, fail: 3, ask: 4, route: 5 }
  const ordered = [...drawn].sort((p, q) => RANK[p.e.kind] - RANK[q.e.kind])
  const pathLen = animate ? { pathLength: 0 } : false

  return (
    /* The top is Focus's sign-in row, not the host's run line (owner, 5 Oct 2026; run-layout.ts OWN_TOP): drawn in the
       stage's overlay, over RunStage's default 64 px of top pad. */
    <RunStage
      ref={stage}
      reduced={reduced}
      pad={TREE_COMPLETE ? { ...PAD, right: room.right, top: room.top } : PAD}
      className={`rl-tree${landed ? ` is-landed is-${tone}` : ''}${compact ? ' is-tight' : ''}${lens ? ' is-lens' : ''}${TREE_COMPLETE ? ' is-complete' : ''}${TREE_COMPLETE && snug ? ' is-snug' : ''}`}
      label={TREE_COMPLETE ? 'Sign-in run, as a map' : 'Sign-in run, as a tree'}
      overlay={<SignInRow run={props} look="light" />}
      dock={lens ? props.lenses : undefined}
      zoomButtons={!lens}
    >
      <div
        ref={mapRef}
        className="rl-tree__map"
        role="group"
        aria-label={`${person?.name ?? 'Sign-in'} to ${plan.appName || app?.name || 'the application'}`}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && (pinK || focusK || hoverK)) {
            setPinK(null)
            setFocusK(null)
            setHoverK(null)
          }
        }}
        onPointerDown={(e) => {
          if (pinK && !(e.target instanceof Element && e.target.closest('.rl-tree__whybtn, .rl-tree__why'))) setPinK(null)
        }}
      >
        <svg className="rl-tree__wires" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w || 1} ${geo.h || 1}`} aria-hidden>
          {ordered.map(({ e, w }) => {
            const dashed = e.kind === 'also' || e.kind === 'also-info'
            return (
              <motion.path
                key={e.id}
                className={`rl-tree__wire is-${e.kind}`}
                d={w.d}
                fill="none"
                initial={e.grow && !dashed ? pathLen : animate ? { opacity: 0 } : false}
                animate={e.grow && !dashed ? { pathLength: 1 } : { opacity: 1 }}
                transition={{ duration: animate ? (e.grow ? 0.36 : 0.24) : 0, ease: [0.4, 0, 0.2, 1] }}
              />
            )
          })}
        </svg>
        {drawn
          .filter(({ e }) => e.label && !TREE_COMPLETE)
          .map(({ e, w }) => {
            const left = w.tx + CORNER + 6
            /* Sat on the wire, growing upward: a long reason takes a second line, never the next branch. */
            return (
              <span key={`l:${e.id}`} className="rl-tree__lblbox" style={{ left, top: w.y2 - LABEL_H - 3, width: Math.max(0, w.x2 - 8 - left), height: LABEL_H } as CSSProperties}>
                <motion.span
                  className={`rl-tree__lbl is-${e.labelKind}`}
                  title={e.title || e.label}
                  initial={animate ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  transition={{ duration: animate ? 0.2 : 0, delay: animate ? 0.12 : 0 }}
                >
                  {e.label}
                </motion.span>
              </span>
            )
          })}

        {why && whyBox && <WhyCard key={shownK} body={why} box={whyBox} below={whyBox.py >= spineY - 1} mapH={geo.h} mapW={geo.w} clamp={lens} />}

        <div className="rl-tree__cols">
          {/* The root: who signs in to what, and the facts the application's rules read. */}
          <div className="rl-tree__col is-root" data-col="root" style={{ marginTop: margins.root }}>
            {TREE_COMPLETE ? (
              /* Complete: the row above says who signs in to what, with its facts, edit and Replay; the root is the
                 route's start, the person's face and groups, one card's height on the spine. */
              <div className="rl-tree__card rl-tree__root is-slim" data-card data-k="root" data-node="sign-in" data-anchor="">
                <button
                  type="button"
                  className="rl-tree__rootbtn"
                  onClick={onPressPerson}
                  title={person ? `${person.name} · ${groupLine || 'No groups'}` : undefined}
                  aria-label={`Change the sign-in: ${asGroup ? `anyone in ${asGroup}` : person ? `${person.name}, ${groupLine ? `member of ${groupLine}` : 'no groups'}` : 'nobody'}`}
                >
                  {person && !asGroup ? (
                    <Face kind="user" name={person.name} size="sm" decorative />
                  ) : (
                    <span className="rl-tree__num" aria-hidden>
                      <Users size={12} strokeWidth={2.2} />
                    </span>
                  )}
                  {/* Two lines, like every card on the route: what it is, then who — never the name the row above says. */}
                  <span className="rl-tree__body">
                    <span className="rl-tree__rootkick">Sign-in</span>
                    <span className="rl-tree__rootgroups">{asGroup ? `Anyone in ${asGroup}` : person ? (groupLine ? `Member of ${groupLine}` : 'In no group') : 'Choose a person'}</span>
                  </span>
                </button>
              </div>
            ) : (
              <div className="rl-tree__card rl-tree__root" data-card data-k="root" data-node="sign-in" data-anchor="">
                <button type="button" className="rl-tree__rootbtn" onClick={onPressPerson} aria-label={`Change the sign-in: ${person?.name ?? 'nobody'} to ${app?.name ?? 'no application'}`}>
                  <span className="rl-tree__who">
                    {person && <Face kind="user" name={person.name} size="md" decorative />}
                    <span className="rl-tree__whotext">
                      <strong>{person?.name ?? 'Choose a person'}</strong>
                      {groupLine && <span>{groupLine}</span>}
                    </span>
                  </span>
                  <span className="rl-tree__app">
                    <ArrowRight className="rl-tree__to" size={13} strokeWidth={2} aria-hidden />
                    {app && <AppLogo appId={app.id} name={app.name} size={16} />}
                    <span>{app?.name ?? plan.appName ?? 'Choose an application'}</span>
                  </span>
                  {facts.length > 0 && (
                    <span className="rl-tree__facts">
                      {facts.map(({ v, text }) => (
                        <span key={v.token} className={`rl-tree__fact${v.unset ? ' is-unset' : ''}`}>
                          <span className="rl-tree__fmark" aria-hidden>
                            {v.unset ? <CircleHelp size={13} strokeWidth={2} /> : <ValueMark v={v} size={13} />}
                          </span>
                          <span className="u-sr-only">{v.label}: </span>
                          <span>{text}</span>
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* The application's policies, in the order the engine asks them. */}
          <div className="rl-tree__col is-pol" data-col="pol" data-node="which" style={{ marginTop: margins.pol }}>
            {plan.policies.map((p, i) => (
              <PolicyNode
                key={p.policyId}
                p={p}
                state={policyState(p)}
                live={active === p.node}
                anchor={!standIn && i === (deciderIdx >= 0 ? deciderIdx : 0)}
                landed={landed && !running}
                animate={animate}
                onOpen={onOpenPolicy}
                peek={peek}
                say={policySay(p, policyState(p))}
              />
            ))}
            {standIn && <StandInNode who={who} state={standInState} animate={animate} peek={peek} passed={plan.policies.length > 0} />}
          </div>

          {/* The deciding policy's rules, in order; under them, what another policy would have given. */}
          {!standIn && (
            <div className="rl-tree__col is-rules" data-col="rules" {...(dependsRoute ? { 'data-centre': '' } : null)} style={{ marginTop: margins.rules }}>
              {plan.rules.map((r, i) => {
                const f = foldAt(i)
                if (f) return i === f.start ? <FoldNode key={f.id} f={f} state={ruleState(r, i)} animate={animate} onOpen={(id) => setUnfold((u) => [...u, id])} /> : null
                return (
                <RuleNode
                  key={r.id}
                  r={r}
                  s={s}
                  state={ruleState(r, i)}
                  live={active === r.node}
                  result={ruleResult(r)}
                  anchor={!dependsRoute && i === (landing ?? 0)}
                  landed={landed && !running}
                  animate={animate}
                  policyId={decider?.policyId ?? null}
                  onOpen={onOpenRule}
                  onAdd={onAdd}
                  fact={TREE_COMPLETE ? '' : ruleFact(r)}
                  peek={peek}
                  say={ruleSay(r, ruleState(r, i))}
                  ifNot={dependsRoute}
                  risk={stepUp && i === landing && r.index !== null ? { score: stepUp.score, profile: stepUp.profile } : undefined}
                />
                )
              })}
              {also.length > 0 && (
                <div className="rl-tree__ghosts">
                  {also.map((a) => (
                    <GhostLeaf key={a.c.policyId} c={a.c} conflict={a.conflict} shown={landed} animate={animate} peek={peek} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* The answer: the leaf at the route's end. */}
          <div className="rl-tree__col is-out" data-col="out" style={{ marginTop: margins.out }}>
            <motion.div
              className="rl-tree__slot"
              initial={animate ? { opacity: 0, y: 6 } : false}
              animate={{ opacity: landed ? 1 : 0, y: landed ? 0 : 6 }}
              transition={animate ? { opacity: { duration: 0.24 }, y: { type: 'spring', stiffness: 420, damping: 32 } } : { duration: 0 }}
              aria-hidden={!landed}
            >
              <div className={`rl-tree__card rl-tree__out is-${tone}`} data-card data-k="out" data-node="outcome" data-anchor="" role="group" aria-label={`Decision: ${word}`}>
                <div className="rl-tree__verdict" data-port>
                  <span className="rl-tree__vicon" aria-hidden>
                    <Icon size={18} strokeWidth={2} />
                  </span>
                  <span className="rl-tree__vword">{word}</span>
                </div>
                {mark && expected && (
                  <p className="rl-tree__expect">{mark === 'fails' ? `Expected ${DECISION_WORDS[expected]}` : 'Weaker factor'}</p>
                )}
                {changed && <p className="rl-tree__changed">Changed by {changed}</p>}
                {by && (
                  <p className="rl-tree__by">
                    <span className="rl-tree__bylabel">{dependsRoute ? 'Depends on' : 'Decided by'}</span>
                    {o.policyId ? (
                      <button type="button" className="rl-tree__bylink" onClick={() => o.policyId && onOpenPolicy(o.policyId)}>
                        {by}
                      </button>
                    ) : (
                      <span>{by}</span>
                    )}
                  </p>
                )}
                {chain.steps.length > 0 && (
                  <p className="rl-tree__chain" aria-label={`Asked for: ${chain.steps.join(', then ')}`}>
                    {chain.steps.map((st, i) => (
                      <span key={`${st}:${i}`} className="rl-tree__step">
                        {i > 0 && <ArrowRight className="rl-tree__arrow" size={11} strokeWidth={2} aria-hidden />}
                        <span className={i === chain.steps.length - 1 ? 'is-end' : undefined}>{st}</span>
                      </span>
                    ))}
                  </p>
                )}
                {chain.deny && <p className="rl-tree__deny">“{chain.deny}”</p>}
                {o.status === 'depends' && o.view.outcomes.length > 0 && (
                  <ul className="rl-tree__ifs">
                    {o.view.outcomes.map((x) => (
                      <li key={`${x.label}:${x.decision}`}>
                        <span>{x.label}</span>
                        <strong>{DECISION_WORDS[x.decision]}</strong>
                      </li>
                    ))}
                  </ul>
                )}
                {o.status === 'depends' && o.view.needs.length > 0 && <p className="rl-tree__needs">Needs {o.view.needs.join(', ').toLowerCase()}</p>}
                {see0 && (
                  <div className="rl-tree__see">
                    <WhatTheySee key={runKey} screens={pages} appId={form.appId} compact defaultOpen={false} />
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </RunStage>
  )
}
