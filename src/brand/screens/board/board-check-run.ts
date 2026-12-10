import { FALLBACK_NAME, type Policy } from '../../data'
import { CANT_TELL, DECISION_WORDS } from '../../decision-words'
import { leaves } from '../../predicate'
import type { CheckRow, EngineRule, EngineRun, EngineStep } from '../sign-in-tests/engine-run'
import { boardIdOf, type RunCardModel } from '../sign-in-tests/layouts/board-run-model'
import { walkEnd } from '../sign-in-tests/layouts/classic2-model'

/* -----------------------------------------------------------------------------
   THE CHECK PLAYED ON THE BOARD (rollout.ts `checkOnBoard`; owner, 7 Dec 2026:
   "then the animation… it should go through the whole rule one by one, check
   all the conditions inside it… with good micro-interaction and a simulator
   effect"). PURE, so the pace, the band's place, the open cards and the words
   are pinned without drawing them (board-check-run.test.ts); BoardCheckRun.tsx
   draws them on Board's own cards.

   The engine's plan already says every beat (engine-run.ts `steps`): a rule
   opens, each row is read (`check`) and lands (`checked`), the rule settles,
   a miss folds (`compact`), the walk stops (`deciding`), the answer lands
   (`outcome`). This file only says how long each beat is held on the board
   and what stands where while it is.

     lead-in        380   the popup has gone, the cards stand quiet
     rule           240   the card wakes and its body opens
     check · row    140 + 220   the band sits on the row, then its mark lands
     a miss         + 280 held on the row that failed, then 260 to fold
     a skim         160 a beat: a rule switched off never opens (head only).
                    A rule that missed on who opens and is read like any
                    other (review, 7 Dec: "missed rules are not walked")
     it decided     720   the ticks take the decision's tone, the lock plays
     outcome        400   the status says the answer; the panel follows
   Past 3.5 s each beat is shorter; the whole run lands inside 6.5 s.
   -------------------------------------------------------------------------- */

export const BCR_MS = {
  lead: 380,
  rule: 240,
  check: 140,
  checked: 220,
  missHold: 280,
  compact: 260,
  skim: 160,
  /** The last row's spinner, before its tick. */
  always: 300,
  decide: 720,
  settle: 280,
  deciding: 200,
  outcome: 400,
  /** After this much, each beat is shorter (`soft`). */
  softAfter: 3500,
  soft: 0.62,
  /** Every run lands by then. */
  cap: 6500,
} as const

/** The rules the walk passes in a beat, head only: switched off. `plan.rules` indexes. */
export function skimsOf(plan: Pick<EngineRun, 'rules'>): ReadonlySet<number> {
  const out = new Set<number>()
  plan.rules.forEach((r, i) => {
    if (r.state === 'off') out.add(i)
  })
  return out
}

/* --- What the sign-in showed, in the words the rule compares --------------------------------------------------------- */

/** The person's groups, by name: "Finance", "Engineering, Finance"; '' when the plan names none. */
const groupsSaid = (plan: Pick<EngineRun, 'conflicts' | 'asEachGroup'>): string => (plan.conflicts?.groups ?? plan.asEachGroup?.groups ?? []).map((g) => g.name).join(', ')

/** The who row's value: what the rule compares, never the person's name — the group that let them in ("Finance"),
    "Named in the rule", "Everyone"; on a miss, the groups they are in. The row's own value where nothing better is known. */
export function whoValueOf(plan: Pick<EngineRun, 'conflicts' | 'asEachGroup'>, r: Pick<EngineRule, 'via' | 'checks'>): string {
  const c = r.checks.find((x) => x.category === 'who')
  if (!c) return ''
  if (c.status === 'pass') {
    const v = r.via
    if (v?.kind === 'groups' && v.label) return v.label
    if (v?.kind === 'person') return 'Named in the rule'
    if (v?.kind === 'everyone') return 'Everyone'
    return groupsSaid(plan) || c.value
  }
  if (c.status === 'fail') return groupsSaid(plan) || c.value
  return c.value
}

/** A row's value as the board says it: the who row by `whoValueOf`, every other row as the engine said it. */
export function valueOfRow(plan: Pick<EngineRun, 'conflicts' | 'asEachGroup'>, r: Pick<EngineRule, 'via' | 'checks'>, c: Pick<CheckRow, 'category' | 'value'>): string {
  return c.category === 'who' ? whoValueOf(plan, r) : c.value
}

/** What a rule asks for, after "needs": "outside Corporate offices" for a negated one, never a capital "Not". */
export function needsWords(requirement: string): string {
  return requirement.replace(/^Not in /, 'outside ').replace(/^Not /, 'not ')
}

/** A negated condition that failed (the sign-in was inside what the rule keeps out): "Office network · needs outside
    Corporate offices", where the engine's "Office network is in Corporate offices" reads as if it held. Null otherwise. */
export function negatedMiss(c: Pick<CheckRow, 'requirement' | 'value' | 'status'> | undefined): string | null {
  if (!c || c.status !== 'fail' || !/^Not\b/.test(c.requirement)) return null
  return `${c.value} · needs ${needsWords(c.requirement)}`
}

/** The first step the board plays: the first rule's. No policy search is drawn — the board is the policy. */
export function firstBeat(plan: Pick<EngineRun, 'steps' | 'at'>): number {
  const i = plan.steps.findIndex((s) => s.kind === 'rule')
  return i >= 0 ? i : Math.max(0, plan.at.outcome)
}

/* How long step `i` holds before the next one, unscaled. */
function holdOf(plan: Pick<EngineRun, 'rules' | 'landing'>, step: EngineStep, skims: ReadonlySet<number>): number {
  const r = step.rule !== undefined ? plan.rules[step.rule] : undefined
  const skim = step.rule !== undefined && skims.has(step.rule)
  const decider = step.rule !== undefined && step.rule === plan.landing
  switch (step.kind) {
    case 'rule':
      if (r?.index === null) return BCR_MS.always
      return skim || step.quick ? BCR_MS.skim : BCR_MS.rule
    case 'check':
      return skim ? BCR_MS.skim * 0.75 : BCR_MS.check
    case 'checked':
      return (skim ? BCR_MS.skim : BCR_MS.checked) + (step.hold && !decider ? BCR_MS.missHold : 0)
    case 'rule-end':
      return decider ? BCR_MS.decide : BCR_MS.settle
    case 'compact':
      return skim ? BCR_MS.skim : BCR_MS.compact
    case 'deciding':
      return BCR_MS.deciding
    case 'outcome':
      return BCR_MS.outcome
    default:
      return 0
  }
}

/** The beats as the board plays them: where each step starts (ms after Run), from the first rule's to the outcome's. */
export interface BoardTimeline {
  /** The first step played (`firstBeat`). */
  from: number
  /** The outcome's step: the run has landed there. */
  to: number
  /** `starts[k]` is when step `from + k` begins. */
  starts: number[]
  /** When the outcome's own beat is over: the panel may open. */
  end: number
}

/** `even`: every rule at one pace, top to bottom: no skimming, no shorter beats past the soft point, no cap (owner,
 *  9 Dec 2026: "the more down we go to each rule the more fast and not clear it gets, don't do that, the pace can be
 *  simple"). */
export function boardTimeline(plan: EngineRun, opts: { even?: boolean } = {}): BoardTimeline {
  const from = firstBeat(plan)
  const to = Math.max(from, plan.at.outcome)
  const skims = opts.even ? new Set<number>() : skimsOf(plan)
  const holds: number[] = []
  let t = BCR_MS.lead
  for (let i = from; i <= to; i++) {
    const step = plan.steps[i]
    let h = step ? holdOf(plan, step, skims) : 0
    if (!opts.even && t > BCR_MS.softAfter && step && step.kind !== 'outcome') h *= BCR_MS.soft
    holds.push(h)
    t += h
  }
  /* Inside the cap: what runs past the soft point is drawn closer together, the outcome's beat kept whole. */
  const total = t
  if (!opts.even && total > BCR_MS.cap) {
    let at = BCR_MS.lead
    let late = 0
    const lateFrom = holds.findIndex((h) => {
      const past = at > BCR_MS.softAfter
      at += h
      return past
    })
    if (lateFrom >= 0) {
      for (let k = lateFrom; k < holds.length - 1; k++) late += holds[k]
      const keep = total - late
      const room = Math.max(0, BCR_MS.cap - keep)
      const scale = late > 0 ? room / late : 1
      for (let k = lateFrom; k < holds.length - 1; k++) holds[k] *= scale
    }
  }
  const starts: number[] = []
  let s = BCR_MS.lead
  for (const h of holds) {
    starts.push(Math.round(s))
    s += h
  }
  return { from, to, starts, end: Math.round(s) }
}

/** The step presented `ms` after Run: one before the first beat during the lead-in, the outcome's once landed. */
export function stepAt(tl: BoardTimeline, ms: number): number {
  if (ms < (tl.starts[0] ?? 0)) return tl.from - 1
  let k = 0
  while (k + 1 < tl.starts.length && tl.starts[k + 1] <= ms) k++
  return tl.from + k
}

/** The rule the walk is on at step `p` (a `plan.rules` index), or null before it starts and once it is over. */
export function activeRule(plan: Pick<EngineRun, 'steps' | 'at'>, p: number): number | null {
  if (p < 0 || p >= walkEnd(plan)) return null
  for (let i = Math.min(p, plan.steps.length - 1); i >= 0; i--) {
    const s = plan.steps[i]
    if (s.rule !== undefined && (s.kind === 'rule' || s.kind === 'check' || s.kind === 'checked' || s.kind === 'rule-end' || s.kind === 'compact')) return s.rule
  }
  return null
}

/** The row read last on rule `r` at step `p`: its index in `checks`, or null before any. */
export function rowOn(r: Pick<EngineRule, 'checkAt' | 'checked'>, p: number): number | null {
  let k: number | null = null
  for (let i = 0; i < r.checked; i++) if (r.checkAt[i] !== undefined && p >= r.checkAt[i]) k = i
  return k
}

/** The card's row a check row is drawn as: 'who', the first condition it names (by id), or null when the card draws none. */
export function rowIdOf(c: Pick<CheckRow, 'category' | 'key' | 'subs'>, conditionIds: readonly string[]): string | null {
  if (c.category === 'who') return 'who'
  return conditionIds.find((id) => c.key === id || c.subs.some((s) => s.key === id)) ?? null
}

/* The condition ids a card draws, in its order (IfBlock's). */
const idsOf = (policy: Pick<Policy, 'rules'>, r: Pick<EngineRule, 'id' | 'index'>): string[] => {
  if (r.index === null) return []
  const rule = policy.rules.find((x) => x.id === r.id)
  return rule ? leaves(rule.when).map((k) => k.id) : []
}

/** Where the reading band stands at step `p`: a card (Board's id) and its head or one of its rows; null when it is away. */
export interface BandTarget {
  card: string
  row: 'head' | string
}

export function targetOf(plan: EngineRun, policy: Pick<Policy, 'rules'>, p: number): BandTarget | null {
  if (plan.empty) return null
  const end = walkEnd(plan)
  /* The walk is over: the band goes, and the card that decided takes its tone and locks on its own. */
  if (end >= 0 && p >= end) return null
  const at = activeRule(plan, p)
  if (at === null) return null
  const r = plan.rules[at]
  const card = boardIdOf(r)
  if (skimsOf(plan).has(at)) return { card, row: 'head' }
  if (r.index === null) return { card, row: plan.blacklist ? 'head' : 'always' }
  /* Folded again (a miss past its fold): its head. */
  if (r.compactAt !== null && p >= r.compactAt) return { card, row: 'head' }
  const k = rowOn(r, p)
  if (k === null) return { card, row: 'head' }
  return { card, row: rowIdOf(r.checks[k], idsOf(policy, r)) ?? 'head' }
}

/** The cards open at this step: the one being read (never a skim), the one that decided, and one that could not be told.
    A miss folds back as the engine leaves it. Nothing else opens by itself. */
export function openOf(cards: readonly Pick<RunCardModel, 'id' | 'at' | 'state' | 'decided'>[], skims: ReadonlySet<number>): ReadonlySet<string> {
  const out = new Set<string>()
  for (const c of cards) {
    if (c.state === 'reading' && !skims.has(c.at)) out.add(c.id)
    else if (c.decided || c.state === 'unknown' || c.state === 'possible') out.add(c.id)
  }
  return out
}

/** The answer's words: "Allow with 2FA", "Deny", "Can't tell". */
export function decisionWord(plan: Pick<EngineRun, 'outcome'>): string {
  const o = plan.outcome
  if (o.status === 'depends') return CANT_TELL
  return o.decision ? DECISION_WORDS[o.decision] : ''
}

/** The rule cards (the last row aside): the count the status says, once. */
export const ruleCount = (plan: Pick<EngineRun, 'rules'>): number => plan.rules.filter((r) => r.index !== null).length

/** Who decided, said after the answer: "Decided by rule 3", "Decided by Nothing else matched". */
export function decidedBy(plan: Pick<EngineRun, 'rules' | 'landing' | 'blacklist'>): string {
  if (plan.blacklist) return `${plan.blacklist.zoneName}, before any rule`
  const land = plan.landing !== null ? plan.rules[plan.landing] : undefined
  if (!land) return ''
  return land.index === null ? `Decided by ${FALLBACK_NAME}` : `Decided by rule ${land.index + 1}`
}

/** The status on the canvas at step `p`: "Checking rule 2 of 4 · Device", "Checking Nothing else matched", and once it
    lands, "Allow with 2FA · Decided by rule 3". */
export function statusOf(plan: EngineRun, p: number): { words: string; landed: boolean; decision: string; value: string } {
  const landed = plan.at.outcome >= 0 && p >= plan.at.outcome
  if (landed) {
    const decision = decisionWord(plan)
    const by = decidedBy(plan)
    return { words: [decision, by].filter(Boolean).join(' · '), landed: true, decision, value: '' }
  }
  const n = ruleCount(plan)
  const at = activeRule(plan, p)
  if (at === null) {
    const deciding = walkEnd(plan) >= 0 && p >= walkEnd(plan)
    return { words: deciding ? 'Deciding' : n > 0 ? `Checking rule 1 of ${n}` : `Checking ${FALLBACK_NAME}`, landed: false, decision: '', value: '' }
  }
  const r = plan.rules[at]
  if (r.index === null) return { words: plan.blacklist ? `Checking ${plan.blacklist.zoneName}` : `Checking ${FALLBACK_NAME}`, landed: false, decision: '', value: '' }
  const k = r.compactAt !== null && p >= r.compactAt ? null : rowOn(r, p)
  const c = k !== null ? r.checks[k] : undefined
  const word = c?.word ?? ''
  /* What is compared on that row: the sign-in's value ("Windows 11 laptop", "Finance"), said after the row. */
  const value = c ? valueOfRow(plan, r, c) : ''
  return { words: `Checking rule ${r.index + 1} of ${n}${word ? ` · ${word}` : ''}`, landed: false, decision: '', value: value && value !== word ? value : '' }
}

/** How far the run is, 0 to 1: the rows read and the rules passed, over all there are to read. */
export function progressOf(plan: EngineRun, p: number): number {
  if (plan.at.outcome >= 0 && p >= plan.at.outcome) return 1
  const beats = plan.steps.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === 'rule' || s.kind === 'checked' || s.kind === 'deciding')
  if (beats.length === 0) return 0
  const done = beats.filter(({ i }) => i <= p).length
  return Math.min(1, done / (beats.length + 1))
}

/** One segment of the status's step track per card, in board order: passed, being read, the one that decided, or ahead. */
export type TrackStep = 'done' | 'now' | 'decided' | 'ahead'

export function trackOf(plan: EngineRun, p: number): TrackStep[] {
  const end = walkEnd(plan)
  const over = end >= 0 && p >= end
  if (over) return plan.rules.map((_, i) => (plan.blacklist ? 'ahead' : i === plan.landing ? 'decided' : plan.landing !== null && i < plan.landing ? 'done' : 'ahead'))
  const at = activeRule(plan, p)
  if (at === null) return plan.rules.map(() => 'ahead')
  return plan.rules.map((_, i) => (i < at ? 'done' : i === at ? 'now' : 'ahead'))
}

/* --- What the panel says, in the order the board read it ------------------------------------------------------------ */

/** One row of the deciding rule: what it asks for, what the sign-in showed, and whether it held. */
export interface HeldRow {
  key: string
  word: string
  requirement: string
  value: string
  status: CheckRow['status']
}

/** The deciding rule's rows, in the order the board read them. None for the last row (it has no rows) or a refusal. */
export function whyOf(plan: Pick<EngineRun, 'rules' | 'landing' | 'blacklist' | 'conflicts' | 'asEachGroup'>): HeldRow[] {
  if (plan.blacklist || plan.landing === null) return []
  const land = plan.rules[plan.landing]
  if (!land || land.index === null) return []
  return land.checks.slice(0, land.checked || land.checks.length).map((c) => ({ key: c.key, word: c.word, requirement: c.requirement, value: valueOfRow(plan, land, c), status: c.status }))
}

/** A rule above the one that decided, and why it was passed. */
export interface MissRow {
  /** Board's id for the card. */
  id: string
  n: number
  name: string
  kind: 'miss' | 'unknown' | 'off'
  /** The row that settled it: "Network". */
  word: string
  /** What the sign-in showed there: "Home broadband". */
  value: string
  /** What the rule asks for: "Corporate offices". */
  requirement: string
  /** What the rule wanted, after the value: "needs outside Corporate offices", "not in Engineering or DevOps". */
  needs: string
  /** The engine's own sentence for it. */
  line: string
}

/** The rules the walk passed before it stopped, in order. */
export function missesOf(plan: Pick<EngineRun, 'rules' | 'landing' | 'blacklist' | 'conflicts' | 'asEachGroup' | 'personName'>): MissRow[] {
  if (plan.blacklist) return []
  const person = plan.personName || plan.conflicts?.personName || ''
  /* The who row says what the person is not in, from the engine's own line with their name taken off ("not in
     Engineering or DevOps"); every other row says what the rule asks for. */
  const needsOf = (c: CheckRow): string => {
    if (c.category === 'who' && person && c.line.startsWith(`${person} is `)) return c.line.slice(person.length + 4)
    return c.requirement ? `needs ${needsWords(c.requirement)}` : ''
  }
  const stop = plan.landing ?? plan.rules.length
  const out: MissRow[] = []
  plan.rules.forEach((r, at) => {
    if (at >= stop || r.index === null) return
    const n = r.index + 1
    const name = r.name.trim() || 'Untitled rule'
    if (r.state === 'off') out.push({ id: boardIdOf(r), n, name, kind: 'off', word: '', value: '', requirement: '', needs: '', line: '' })
    else if (r.state === 'no-match' && r.failing !== null) {
      const c = r.checks[r.failing]
      out.push({ id: boardIdOf(r), n, name, kind: 'miss', word: c?.word ?? '', value: c ? valueOfRow(plan, r, c) : '', requirement: c?.requirement ?? '', needs: c ? needsOf(c) : '', line: c?.line ?? r.miss })
    } else if (r.state === 'unknown') {
      const c = r.checks.find((x) => x.status === 'unknown')
      out.push({ id: boardIdOf(r), n, name, kind: 'unknown', word: c?.word ?? '', value: c?.value ?? '', requirement: c?.requirement ?? '', needs: '', line: c?.line ?? '' })
    }
  })
  return out
}

/* Where the rules after the walk begin: the first under a refusal, else the one after the decider. */
const afterFrom = (plan: Pick<EngineRun, 'rules' | 'landing' | 'blacklist'>): number => (plan.blacklist ? 0 : plan.landing !== null ? plan.landing + 1 : plan.rules.length)

/** A rule after the one that decided that also lets this person in (the board says "Also matches · via Finance · not
    used"): never "not reached" — it matched, and the first match won. */
export interface AlsoRow {
  id: string
  n: number
  name: string
  /** "via Finance", "by name"; '' when the plan does not say. */
  via: string
}

export function alsoOf(plan: Pick<EngineRun, 'rules' | 'landing' | 'blacklist'>): AlsoRow[] {
  if (plan.blacklist) return []
  return plan.rules
    .slice(afterFrom(plan))
    .filter((r) => r.index !== null && !!r.alsoChecks)
    .map((r) => ({ id: boardIdOf(r), n: (r.index ?? 0) + 1, name: r.name.trim() || 'Untitled rule', via: r.via?.say ?? '' }))
}

/** The cards never reached, after the one that decided (or every one, under a refusal): their numbers and names. A rule
    that also matches is `alsoOf`'s, not this. */
export function unreachedOf(plan: Pick<EngineRun, 'rules' | 'landing' | 'blacklist'>): { id: string; n: number | null; name: string }[] {
  return plan.rules
    .slice(afterFrom(plan))
    .filter((r) => plan.blacklist || r.index === null || !r.alsoChecks)
    .map((r) => ({ id: boardIdOf(r), n: r.index !== null ? r.index + 1 : null, name: r.index === null ? FALLBACK_NAME : r.name.trim() || 'Untitled rule' }))
}

/* --- The start pill and the reason (panel pass, owner 7 Dec 2026) ---------------------------------------------------- */

/** What the sign-in showed on the rows the rules compare, for the start pill: "Windows 11 laptop · registered", "Office
    network". Once each, in the order the board reads them, never the who row and never a value the sign-in did not
    state; `max` at most. */
export function pillFactsOf(plan: Pick<EngineRun, 'rules'>, max = 2): string[] {
  const out: string[] = []
  for (const r of plan.rules) {
    for (const c of r.checks) {
      if (out.length >= max) return out
      if (c.category === 'who' || !c.value || c.value === 'Not stated' || out.includes(c.value)) continue
      out.push(c.value)
    }
  }
  return out
}

/** The rules the walk passed, said as one line: "2 rules above did not match", "1 rule above did not match · 1
    switched off"; '' when the walk passed none. The board shows which ones. */
export function aboveWords(misses: readonly Pick<MissRow, 'kind'>[]): string {
  const n = (k: MissRow['kind']) => misses.filter((m) => m.kind === k).length
  const miss = n('miss')
  const off = n('off')
  const unknown = n('unknown')
  const rules = (k: number) => `${k} rule${k === 1 ? '' : 's'} above`
  const parts: string[] = []
  if (miss > 0) parts.push(`${rules(miss)} did not match`)
  if (off > 0) parts.push(parts.length ? `${off} switched off` : `${rules(off)} switched off`)
  if (unknown > 0) parts.push(parts.length ? `${unknown} could not be told` : `${rules(unknown)} could not be told`)
  return parts.join(' · ')
}
