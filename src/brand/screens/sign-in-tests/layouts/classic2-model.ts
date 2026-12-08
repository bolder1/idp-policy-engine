import { CHECK_TRUTH } from '../../../check-truth'
import { conditionType, FALLBACK_NAME, type AccessDecision } from '../../../data'
import { CANT_TELL, DECISION_WORDS } from '../../../decision-words'
import { isNoPolicy } from '../../../no-global-default'
import { lookUpAddress } from '../../geo-fixture'
import { stepLabel, type SignInScreens } from '../../testing/screens-of'
import type { FormField } from '../../testing/sign-in-form'
import type { Via } from '../conflicts'
import { blacklistWords, noPolicyWords, policyPhase, stepUpSaid, type EngineRun } from '../engine-run'
import { traceResult, type TraceResult } from '../journey'
import type { RowFact } from './shared/sign-in-row'

/* -----------------------------------------------------------------------------
   Classic v2's words and timing (ClassicV2Layout.tsx), PURE — so they are pinned
   without drawing them (classic2-layout.test.tsx), and the .tsx exports its
   component only.

     arrivals(plan, one?)      the step each of the four cards arrives at (`one`: ONE_POLICY_CARD, no rule card)
     cardsAt(plan, s, one?)    the cards on screen at step s, top to bottom
     workingOn(plan, s, one?)  the card the engine is still working on, or null
     foldOpen(cards, …)        which cards are open: as reached while it plays, folded once it lands
     chainCardOf(target, one?) the card an answer points at, where the chain has a questions panel beside it
     factRows(facts)           the sign-in card's `if`: each stated fact as a condition row
     policyRows(plan, s, …)    the policy card's rows: one line a policy
     policySections(rows)      the policy card's body: applies / also covers / skipped / not reached
     ruleShown(plan, s, …)     the rule card 3 draws: the one being read, then the one that passed
     passedOver(plan, i, s)    the rules read before it that did not pass: one quiet line
     outcomeView(plan, …)      the outcome card: the decision, Decided by, the factors
     signInHead · policyHead · ruleHead · outcomeHead
                               each card's head, as the Overview's nodes: kicker, what was selected, one meta line
     signsIn(facts)            the sign-in node's count and its tip, where a page says the sign-in in the first node
     ROW_CARD · ROW_START      the chain's widths laid across the canvas
   -------------------------------------------------------------------------- */

/** The four cards, top to bottom (owner, 5 Oct 2026: "one for the user form, one for the policy selection, one for the rules that passes and one for the outcome"). */
export type CardKey = 'sign-in' | 'policy' | 'rule' | 'outcome'
export const CARDS: readonly CardKey[] = ['sign-in', 'policy', 'rule', 'outcome']

/* THE ROW (owner, 5 Oct 2026, of Focus's Horizontal view: "the cards themselves should convert … just 4 simple cards
   will be enough"): the chain laid across the canvas — the sign-in node, then its cards left to right — at these
   widths, so the node, three cards, their 32 px connectors and the row's 12 px edges (1180 at most) stand at zoom 1 on
   a 1280 × 800 canvas with the questions panel shut (measured: 1184 of room there), and the stage's fit zooms them no
   lower than 0.85 at 1440 with it open (1024 of room). A card's head lays out for the narrower width (classic2.css):
   what was selected wraps to two lines rather than being cut. The first node wraps its words at ROW_START rather than
   growing past it: who signs in to what on its first line, the count and its two buttons on the second. */
export const ROW_CARD = 240
export const ROW_START = 340

/** Never: a card an empty plan does not draw. */
const NEVER = Number.POSITIVE_INFINITY

/* The step each card arrives at, as the engine reaches it: the sign-in at once,
   the policy as the engine starts finding one, the rule as it opens the one
   that applies, the outcome as the answer lands. No policy applies: the rule
   card arrives with the answer and says so. An empty plan (nobody, or no
   application) draws the sign-in alone.

   ONE POLICY, ONE CARD (phase.ts ONE_POLICY_CARD, 20 Oct 2026: "only one policy per app, mostly … so maybe one card"):
   `onePolicy` draws no rule card — the policy card holds its rules — and the policy card arrives with its name, as the
   engine has found the one that decides, rather than as a search over the application's policies. With none deciding,
   it arrives where the search began, to say so. */
export function arrivals(plan: Pick<EngineRun, 'empty' | 'decider' | 'at'>, onePolicy = false): Record<CardKey, number> {
  if (plan.empty) return { 'sign-in': 0, policy: NEVER, rule: NEVER, outcome: NEVER }
  const { at } = plan
  const outcome = at.outcome >= 0 ? at.outcome : at.done
  if (onePolicy) return { 'sign-in': 0, policy: at.found >= 0 ? at.found : Math.max(0, at.which), rule: NEVER, outcome }
  const rule = plan.decider && at.expand >= 0 ? at.expand : outcome
  return { 'sign-in': 0, policy: Math.max(0, at.which), rule, outcome }
}

/** The cards on screen at step `s`, top to bottom (`onePolicy`: never the rule card). */
export function cardsAt(plan: Pick<EngineRun, 'empty' | 'decider' | 'at'>, s: number, onePolicy = false): CardKey[] {
  const at = arrivals(plan, onePolicy)
  return CARDS.filter((k) => s >= at[k])
}

/* The card the engine is still at work on — its head turns the builder's
   spinner: the policy while it finds the one that applies, the rule while it
   reads them. The sign-in is stated, and the outcome lands done. One policy card (`onePolicy`): it is at work from its
   arrival until the walk through its rules is over. */
export function workingOn(plan: Pick<EngineRun, 'empty' | 'decider' | 'at' | 'steps'>, s: number, onePolicy = false): CardKey | null {
  if (plan.empty) return null
  if (onePolicy) return plan.decider && s >= arrivals(plan, true).policy && s < walkEnd(plan) ? 'policy' : null
  const { at } = plan
  if (s >= at.which && at.decides >= 0 && s < at.decides) return 'policy'
  const deciding = plan.steps.findIndex((k) => k.kind === 'deciding')
  const until = deciding >= 0 ? deciding : at.outcome
  if (plan.decider && at.expand >= 0 && s >= at.expand && s < until) return 'rule'
  return null
}

// --- The rule list, as the walk reaches it -----------------------------------------------------------------

/* Where the walk through the deciding policy's rules is over: the deciding step, else the outcome. */
export function walkEnd(plan: Pick<EngineRun, 'at' | 'steps'>): number {
  const deciding = plan.steps.findIndex((k) => k.kind === 'deciding')
  return deciding >= 0 ? deciding : plan.at.outcome
}

/* The rules of the policy that decides, as the engine has reached them at step `s` (owner, 6 Oct 2026: "it should feel
   more real"). While it walks, only the rules it has read or is reading — a rule it has not reached is not on the card
   yet, so the card never says how a rule fares before the engine has read it. Once the walk is over, every rule, the
   ones never reached among them. */
export function rulesWalked<R extends { visited: boolean; startAt: number; state: string }>(plan: Pick<EngineRun, 'at' | 'steps'> & { rules: readonly R[] }, s: number): readonly R[] {
  const end = walkEnd(plan)
  if (end < 0 || s >= end) return plan.rules
  /* A rule switched off is passed over, not read, but in its own beat (focus2-pace.ts): it is on the card from then. */
  return plan.rules.filter((r) => (r.visited || r.state === 'off') && r.startAt >= 0 && s >= r.startAt)
}

/** How a rule row reads at step `s`: the walk's own word for where it is, and the class its tone keys on. */
export interface RuleRowState {
  word: string
  /** 'reading' while the engine is on it; else the answer's class (the CSS keys `is-match`, `is-no-match`, …). */
  tone: 'reading' | 'match' | 'no-match' | 'unknown' | 'possible' | 'off' | 'not-reached' | 'waiting'
  /** The answer is in: the failing row's word may follow it. */
  done: boolean
}

const ROW_WORD: Record<TraceResult, RuleRowState> = {
  waiting: { word: '', tone: 'waiting', done: false },
  reading: { word: 'Reading', tone: 'reading', done: false },
  matched: { word: 'Matches', tone: 'match', done: true },
  missed: { word: 'Not matched', tone: 'no-match', done: true },
  folded: { word: 'Not matched', tone: 'no-match', done: true },
  unknown: { word: 'Can’t tell', tone: 'unknown', done: true },
  possible: { word: 'If not', tone: 'possible', done: true },
  off: { word: 'Switched off', tone: 'off', done: true },
  'not-reached': { word: 'Not reached', tone: 'not-reached', done: true },
}

/* A row's state at step `s`, read off the trace (journey.ts `traceResult`) — never the rule's final state, which is
   what made a row say "Matches" before the engine had read it. A rule never reached says so once the walk is over. */
export function ruleRowState(r: Parameters<typeof traceResult>[0] & Partial<Pick<EngineRun['rules'][number], 'detail'>>, s: number, walked: boolean): RuleRowState {
  if (r.state === 'not-reached') return walked ? ROW_WORD['not-reached'] : ROW_WORD.waiting
  const row = ROW_WORD[traceResult(r, s, true)]
  /* A zone's deny list refused it before any rule (CHECK_TRUTH): the row that landed says how — "Before any rule",
     under its name "Denied by Corporate offices" — never "Matches". */
  return CHECK_TRUTH && r.detail && row.tone === 'match' ? { ...row, word: r.detail } : row
}

/* What the sign-in showed on each row of a rule, once the engine has begun to read it (owner, 6 Oct 2026: "it should feel
   more real"): the who row's value, and each condition's own part where the row names it among its parts, else the
   row's — the same rows journey.ts `ruleMarks` marks. Nothing for a row the engine has not reached. */
export function rowEvidence(
  r: { visited: boolean; checks: readonly { category: string; key: string; value: string; subs: readonly { key: string; actual: string }[] }[]; checked: number; checkAt: readonly number[] },
  conditionIds: readonly string[],
  s: number,
): { who: string | null; conds: Record<string, string> } {
  const none = { who: null, conds: {} }
  if (!r.visited || r.checks.length === 0) return none
  const read = (k: number) => k >= 0 && k < r.checked && r.checkAt[k] !== undefined && s >= r.checkAt[k]
  const whoK = r.checks.findIndex((c) => c.category === 'who')
  const who = read(whoK) ? r.checks[whoK].value || null : null
  const conds: Record<string, string> = {}
  for (const id of conditionIds) {
    const k = r.checks.findIndex((c) => c.category !== 'who' && (c.key === id || c.subs.some((sub) => sub.key === id)))
    if (!read(k)) continue
    const row = r.checks[k]
    const said = row.subs.find((sub) => sub.key === id)?.actual || row.value
    if (said) conds[id] = said
  }
  return { who, conds }
}

// --- The fold ---------------------------------------------------------------------------------

/* Which cards are open (owner, 5 Oct 2026: "by default, all cards should be
   collapsed when we reach the last outcome so the user can read easily, like
   we have in the policy build"): while the run plays, each card is open as the
   engine reaches it, so the admin sees it work; once it lands, every one
   folds to its head and the chain reads as a four-line summary. What the admin
   opened or folded by hand (`hand`) stands until the next run. */
export function foldOpen(cards: readonly CardKey[], landed: boolean, hand: Partial<Record<CardKey, boolean>> = {}): Record<CardKey, boolean> {
  const open: Record<CardKey, boolean> = { 'sign-in': false, policy: false, rule: false, outcome: false }
  for (const k of cards) open[k] = hand[k] ?? !landed
  return open
}

/* The card the engine is on at step `s` while the run plays — the newest card on screen (owner's queued ask, 6 Oct 2026:
   "card-by-card done-and-fold"): the policies while it finds the one that applies, the rule card while it walks the
   rules, the outcome once it decides. Null before any card is on screen. */
export function onCard(plan: Pick<EngineRun, 'empty' | 'decider' | 'at'>, s: number, onePolicy = false): CardKey | null {
  const shown = cardsAt(plan, s, onePolicy).filter((k) => k !== 'sign-in')
  return shown.at(-1) ?? null
}

/* Focus's fold: one card open at a time. The card the engine is on is open; a card it has done with folds to its head as
   the next one opens, so the chain stays short and reads as a trail of answers; once the run lands, every card folds.
   What the admin opened or folded by hand stands, as in `foldOpen`. */
export function foldOne(cards: readonly CardKey[], on: CardKey | null, landed: boolean, hand: Partial<Record<CardKey, boolean>> = {}, opts: { keepOutcome?: boolean } = {}): Record<CardKey, boolean> {
  const open: Record<CardKey, boolean> = { 'sign-in': false, policy: false, rule: false, outcome: false }
  for (const k of cards) open[k] = hand[k] ?? (!landed && k === on)
  /* The outcome lands last and stays open (phase.ts RUN_MOTION, 20 Oct 2026: "and then the final card"): every card
     before it folds as it lands, as above, but the answer is the one left to read. A press still stands. */
  if (opts.keepOutcome && cards.includes('outcome')) open.outcome = hand.outcome ?? (landed ? true : on === 'outcome')
  return open
}

/* The deciding row's LOCK (RUN_MOTION, 20 Oct 2026): the steps it is drawn over — the rule's end, where its row says
   Matches, through the deciding step, where the card's own answer is read. The row carries the lock's class only while
   the presented step is inside it, so the brackets close once as the run reaches it, and an Expand all, a row opened by
   hand or a fold later never plays it again. Null where no rule decides (Can't tell, or none matched). */
export function lockWindow(plan: Pick<EngineRun, 'rules' | 'landing' | 'at' | 'steps'>): readonly [number, number] | null {
  const land = plan.landing !== null ? plan.rules[plan.landing] : undefined
  if (!land || land.endAt < 0) return null
  return [land.endAt, Math.max(land.endAt, walkEnd(plan))]
}

/** The dock's one button, the builder's: it says what it will do — "Collapse all" while any card is open, "Expand all" once all are folded. */
export const foldAllWord = (anyOpen: boolean): 'Collapse all' | 'Expand all' => (anyOpen ? 'Collapse all' : 'Expand all')

/* The card an answer points at (assistant/intents.ts `Target`: 'person', 'policy:<id>', 'rule:<id>',
   'check:<ruleId>:<category>', 'outcome', 'screens'), where the chain is drawn inside a view that has a questions panel
   (Focus's Vertical): the person is the sign-in, any policy the policies card, any rule the rule card — its body says
   the rules it passed over too — and the outcome or what they see the outcome. Null for anything else. One policy card
   (`onePolicy`): a rule or a check is the policy card's, which holds the rules. */
export function chainCardOf(target: string | null | undefined, onePolicy = false): CardKey | null {
  if (!target) return null
  if (target === 'person') return 'sign-in'
  if (target === 'outcome' || target === 'screens') return 'outcome'
  if (target.startsWith('policy:')) return 'policy'
  if (target.startsWith('rule:') || target.startsWith('check:')) return onePolicy ? 'policy' : 'rule'
  return null
}

// --- The sign-in ------------------------------------------------------------------------------

/** A stated fact of the sign-in, as the builder draws a condition row: "[globe] Network zone · is · Office network". */
export interface FactRow {
  field: FormField
  /** The condition's own label (data.ts catalogue): "Network zone", "Device profile". */
  attr: string
  /** Always "is": a sign-in states what it is; the rules say what they want of it. */
  op: 'is'
  /** "Office network", "Windows 11 laptop · registered". */
  value: string
  /** The condition its rules read it with (board/tones.ts), for its mark and family colour: a network is a zone's globe. */
  cond: 'zone' | 'fingerprint' | 'time' | 'device-risk'
}

const FACT_COND: Partial<Record<FormField, FactRow['cond']>> = { address: 'zone', place: 'zone', device: 'fingerprint', when: 'time', risk: 'device-risk' }
/* A place is a zone's other half — where on the map, not where on the network — so it wears the zone's globe under the half's own word (a condition "by location only"). */
const FACT_ATTR: Partial<Record<FormField, string>> = { place: 'Location' }

/* What was stated, in form order — the sign-in row's facts (shared/sign-in-row.ts
   `rowFacts`), stated ones only: a fact the rules read and nobody stated is the
   form's to ask for, not the card's to list ("only cover the basics"). Assumed
   on is how the run was asked, not a fact of the sign-in. The application is
   the start pill's, and not said again here. */
export function factRows(facts: readonly RowFact[]): FactRow[] {
  return facts.flatMap((f) => {
    const cond = FACT_COND[f.field]
    if (!f.stated || !cond) return []
    if (CHECK_TRUTH && f.field === 'address') return [{ field: f.field, attr: NETWORK_ATTR, op: 'is' as const, value: networkSaid(f.value), cond }]
    const value = f.field === 'risk' ? f.value.replace(/^Risk /, '') : f.value
    return [{ field: f.field, attr: FACT_ATTR[f.field] ?? conditionType(cond).label, op: 'is' as const, value, cond }]
  })
}

/* THE NETWORK, NEVER ITS ADDRESS (CHECK_TRUTH, round 2 of 5 Dec). The sign-in card read "Network zone is 203.0.113.66":
   a zone's label over a raw address. Under CHECK_TRUTH the row is the form's own word, "Network", and a typed address
   reads as where it comes from (the place a lookup names, as check-cases.ts `whereWord` says it), or "a stated address"
   when no place is known. A preset ("Office network") is already words, and stays. */
const NETWORK_ATTR = 'Network'
const IP_ADDRESS = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]*:[0-9a-f:.]+)(?:\/\d+)?$/i
function networkSaid(value: string): string {
  const v = value.trim()
  if (!IP_ADDRESS.test(v)) return v
  const at = lookUpAddress(v)?.location
  return at?.city ?? at?.state ?? at?.country ?? 'a stated address'
}

// --- The policies ----------------------------------------------------------------------------

/*   waiting   the engine has not asked it yet: its name, quiet
     working   being asked: the builder's spinner where its answer will be
     applies   the one that decides: ✓, and "via Engineering" when a group lets them in
     also      a later one that also covers the person, not used: in the notice tone when it would answer otherwise
     other     its own reason: "Not reached", "Not in this policy", "Switched off" */
export type PolicyStanding = 'waiting' | 'working' | 'applies' | 'also' | 'other'

export interface PolicyRow {
  id: string
  /** 1-based: where the engine asks it. */
  order: number
  name: string
  standing: PolicyStanding
  /** It would give this person another answer: amber, not grey. Only on `also`. */
  conflict: boolean
  /** What the row says at its right end; '' while waiting or working. */
  words: string
  /** How the one that applies lets this person in: "via Engineering"; '' otherwise. */
  via: string
}

export const ALSO_WORDS = 'Also covers · not used'
export const NOT_REACHED = 'Not reached'

/* A policy the person is not in says so without their name ("Maya Iyer is not in it"): the sign-in card above names
   them once, and three rows of it was the name three times. */
export const plainReason = (reason: string): string => (/ is not in (it|this policy)$/.test(reason) ? 'Not in this policy' : reason)

/** A policy on the application that does not cover the person, by name (CHECK_TRUTH, 5 Dec): "Doesn't cover Ravi Menon". */
export const doesntCover = (person: string): string => `Doesn't cover ${person}`

/* A passed-over policy's words: under CHECK_TRUTH, one the person is not in says whom it doesn't cover; else
   `plainReason`, as today. */
const coverWords = (reason: string, person: string | undefined): string =>
  CHECK_TRUTH && person && / is not in (it|this policy)$/.test(reason) ? doesntCover(person) : plainReason(reason)

/** The application's own policy where no policy covers the person: its id, its name, and whom it doesn't cover. */
export interface StandInPolicy {
  id: string
  name: string
  /** "Doesn't cover Ravi Menon", or the engine's own reason for it. */
  words: string
}

/* No policy covers the person (CHECK_TRUTH, the stand-in decides, no-global-default.ts): the stand-in is never a policy
   to draw, so a card says the application's own policy instead — "AWS access" · "Doesn't cover Ravi Menon", as the
   Policies card's line says it (`policyHead`). Null for any other run, or an application with no policy at all. */
export function standInPolicy(plan: Pick<EngineRun, 'policies' | 'decider'>, who: string): StandInPolicy | null {
  if (!CHECK_TRUTH || !plan.decider || !isNoPolicy(plan.decider.id)) return null
  const first = plan.policies[0]
  return first ? { id: first.policyId, name: first.name, words: coverWords(first.reason, who) || NOT_REACHED } : null
}

/** One line a policy, in the order the engine asks them, as they stand at step `s`. `via` is how the one that decides lets this person in (conflicts.ts `audienceViaOf`). */
export function policyRows(plan: Pick<EngineRun, 'policies' | 'conflicts'> & Partial<Pick<EngineRun, 'personName'>>, s: number, via: Via | null = null): PolicyRow[] {
  const also = new Map((plan.conflicts?.policies ?? []).map((c) => [c.policyId, c]))
  return plan.policies.map((p) => {
    const base = { id: p.policyId, order: p.order, name: p.name, conflict: false, via: '' }
    const phase = policyPhase(p, s)
    if (phase !== 'settled') return { ...base, standing: phase, words: '' }
    if (p.decides) {
      const by = viaWords(via)
      return { ...base, standing: 'applies', via: by, words: by ? `Applies · ${by}` : 'Applies' }
    }
    const c = also.get(p.policyId)
    /* A group's policy before Everyone's is by design: covered, not a conflict. */
    if (c) return { ...base, standing: 'also', conflict: c.decisionDiffers && c.standing !== 'default-group-yields', words: ALSO_WORDS }
    return { ...base, standing: 'other', words: coverWords(p.reason, plan.personName) || NOT_REACHED }
  })
}

/** How the one that decides lets this person in, as its row and its head say it: "via Engineering"; '' for everyone. */
export const viaWords = (via: Via | null): string => (via?.matches && (via.kind === 'groups' || via.kind === 'person') ? via.say : '')

/* The policy card's body, in the builder's section-and-line pattern: a lowercase
   keyword with its mark, and under it, on the guide, one quiet line a policy —
   its number, its name, and only what is news about it:

     skipped       asked before the one that applies, and passed over: its reason
     checking      while the engine is still asking: the spinner on the one it is on
     applies       the one that applies: "via Engineering", and its ✓
     also covers   a later one that also covers them: "not used", amber where it would answer otherwise
     not reached   the rest, quiet */
export type PolicySectionKey = 'skipped' | 'checking' | 'applies' | 'also' | 'not-reached'

export interface PolicySection {
  key: PolicySectionKey
  /** The keyword: "applies", "also covers". */
  kw: string
  rows: (PolicyRow & { say: string })[]
}

const SECTION_KW: Record<PolicySectionKey, string> = { skipped: 'skipped', checking: 'checking', applies: 'applies', also: 'also covers', 'not-reached': 'not reached' }
const SECTION_ORDER: readonly PolicySectionKey[] = ['skipped', 'checking', 'applies', 'also', 'not-reached']

export function policySections(rows: readonly PolicyRow[]): PolicySection[] {
  const keyOf = (r: PolicyRow): PolicySectionKey =>
    r.standing === 'waiting' || r.standing === 'working' ? 'checking' : r.standing === 'applies' ? 'applies' : r.standing === 'also' ? 'also' : r.words === NOT_REACHED ? 'not-reached' : 'skipped'
  /* The keyword says what the row's words said, so a row says only the rest. */
  const sayOf = (r: PolicyRow, k: PolicySectionKey): string => (k === 'skipped' ? r.words : k === 'also' ? 'not used' : k === 'applies' ? r.via : '')
  return SECTION_ORDER.flatMap((key) => {
    const mine = rows.filter((r) => keyOf(r) === key)
    return mine.length > 0 ? [{ key, kw: SECTION_KW[key], rows: mine.map((r) => ({ ...r, say: sayOf(r, key) })) }] : []
  })
}

// --- The rule ---------------------------------------------------------------------------------

/* The rule card 3 draws — ONE rule, a top-level card on the chain (owner, 5 Oct
   2026: "they want the same cards … focus on the cards and the vertical flow
   only"): while the engine reads, the rule it is on, its rows marked as they
   are read; once the walk has settled, the rule it landed on — the one that
   passed, or the policy's last row when none did. A rule that did not pass is
   never a card: it is a word in the line `passedOver` makes. Null: no policy
   decides, so no rule is read. */
export function ruleShown(plan: Pick<EngineRun, 'rules' | 'landing' | 'decider'>, s: number, settled: boolean): number | null {
  if (!plan.decider || plan.rules.length === 0) return null
  /* No policy covers the person (the stand-in decides, CHECK_TRUTH): no rule of theirs was read, so none is drawn —
     never the stand-in's own last row as if it were a rule. */
  if (CHECK_TRUTH && isNoPolicy(plan.decider.id)) return null
  if (settled && plan.landing !== null) return plan.landing
  let on: number | null = null
  plan.rules.forEach((r, i) => {
    if (r.visited && r.startAt >= 0 && s >= r.startAt) on = i
  })
  if (on !== null) return on
  const first = plan.rules.findIndex((r) => r.visited)
  return first >= 0 ? first : (plan.landing ?? 0)
}

/** A rule read before the one card 3 draws, that did not pass: its number, and the row that ended it. */
export interface PassedRule {
  n: number
  /** "Who", "Network", "Device": the check that failed — or, when it could not be told, the one that could not. */
  word: string
  state: 'no-match' | 'unknown'
}

/* The rules the engine read and moved past, at step `s` — only those that were
   read and did not pass: "Rule 3 and Nothing else matched not reached" is not
   news. A rule that could not be told (the answer Depends) is one of them. */
export function passedOver(plan: Pick<EngineRun, 'rules'>, shown: number | null, s: number): PassedRule[] {
  if (shown === null) return []
  return plan.rules.flatMap((r, i): PassedRule[] => {
    if (i >= shown || r.index === null) return []
    const t = traceResult(r, s)
    if (t === 'missed' || t === 'folded') return [{ n: r.index + 1, word: r.failing !== null ? (r.checks[r.failing]?.word ?? '') : '', state: 'no-match' }]
    if (t === 'unknown') return [{ n: r.index + 1, word: r.checks.find((c) => c.status === 'unknown')?.word ?? '', state: 'unknown' }]
    return []
  })
}

const listed = (ns: readonly number[]): string => (ns.length < 2 ? ns.join('') : `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`)

/* The one quiet line under the rule's title: "Rule 1 not matched · Who"; two or
   more, "Rules 1 and 2 not matched · Device, Who" with each rule's own check on
   its title; "Rule 3 can’t tell · Device" for one that could not be told. */
export function passedLine(rules: readonly PassedRule[]): { state: PassedRule['state']; said: string; full: string }[] {
  return (['no-match', 'unknown'] as const).flatMap((state) => {
    const mine = rules.filter((r) => r.state === state)
    if (mine.length === 0) return []
    const verb = state === 'no-match' ? 'not matched' : 'can’t tell'
    const words = [...new Set(mine.map((r) => r.word).filter(Boolean))].join(', ')
    const head = mine.length === 1 ? `Rule ${mine[0].n} ${verb}` : `Rules ${listed(mine.map((r) => r.n))} ${verb}`
    return [{ state, said: words ? `${head} · ${words}` : head, full: mine.map((r) => `Rule ${r.n}${r.word ? ` · ${r.word}` : ''}`).join(', ') }]
  })
}

// --- The outcome -----------------------------------------------------------------------------

export type OutcomeTone = 'allow' | 'mfa' | 'deny' | 'depends' | 'none'

export interface OutcomeView {
  tone: OutcomeTone
  /** The decision itself, for the builder's decision chip; null when it depends or none decides. */
  decision: AccessDecision | null
  /** "Allow on 1 factor", "Allow with 2FA", "Deny", "Depends", or what is missing. */
  title: string
  /** "Decided by AWS for engineering teams · Rule 2"; '' when no policy decides. */
  by: string
  /** The `decided by` link's words: "AWS for engineering teams · Rule 2". */
  link: string
  /** Where Decided by opens: the rule that decided — or, when it depends, the policy (`ruleId` null). */
  open: { policyId: string; ruleId: string | null } | null
  /** What the person is asked for, in order: "Password", "Google Authenticator". None on a Deny. */
  factors: string[]
  /** A Deny's message, as the person reads it; null otherwise. */
  message: string | null
  /** When it depends: each answer it could be, "If rule 1 matches" … "If not". */
  outcomes: { label: string; decision: AccessDecision }[]
  /** When it depends, what was not stated: "Device". */
  needs: string[]
  /** A refusal before any rule, drawn as a card of its own ahead of the rules (Check access v3's first card,
      board-run-model.ts `refusalView`, CHECK_TRUTH): the card's head is the refusal's (`refusalHead`), not the outcome's. */
  refusal?: CardHead
}

const TONE_OF: Record<AccessDecision, OutcomeTone> = { '1fa': 'allow', '2fa': 'mfa', deny: 'deny' }

/* The answer, and nothing more (owner, 5 Oct 2026: "as basic as you can"):
   the decision in its colour, Decided by the policy and the rule — Rule 2, or
   Nothing else matched — and the factors asked for, from the pages the person
   would get (screens-of.ts), or the Deny's message. When it depends: each
   answer it could be. No policy decides: what is missing, plainly. */
export function outcomeView(plan: Pick<EngineRun, 'outcome' | 'landing' | 'rules'> & Partial<Pick<EngineRun, 'blacklist'>>, screens: readonly SignInScreens[]): OutcomeView {
  const o = plan.outcome
  const none: OutcomeView = { tone: 'none', decision: null, title: o.view.line || 'No policy decides', by: '', link: '', open: null, factors: [], message: null, outcomes: [], needs: [] }
  if (o.status === 'decided' && o.decision) {
    const landing = plan.landing !== null ? (plan.rules[plan.landing] ?? null) : null
    /* A refusal before any rule names the zone that refused it, never the last row it never reached (CHECK_TRUTH). */
    const refused = CHECK_TRUTH && !!plan.blacklist
    const last = refused && plan.blacklist ? blacklistWords(plan.blacklist.zoneName).name : FALLBACK_NAME
    const rule = landing ? (landing.index !== null ? `Rule ${landing.index + 1}` : last) : ''
    const steps = (screens.find((sc) => sc.decision === o.decision) ?? screens[0])?.steps ?? []
    const deny = steps.find((k) => k.kind === 'deny')
    const tone = TONE_OF[o.decision]
    /* No policy covers the person (the stand-in decides, CHECK_TRUTH): nothing decided it by name, and the stand-in is
       never opened (no-global-default.ts) — no "Decided by", no link. */
    const standIn = CHECK_TRUTH && isNoPolicy(o.policyId)
    const link = o.policyName && !standIn ? [o.policyName, rule].filter(Boolean).join(' · ') : ''
    return {
      tone,
      decision: o.decision,
      title: DECISION_WORDS[o.decision],
      by: link ? `Decided by ${link}` : '',
      link,
      /* A refusal opens its policy, never the last row it never reached. */
      open: o.policyId && landing && !standIn ? { policyId: o.policyId, ruleId: refused ? null : landing.id } : null,
      factors: o.decision === 'deny' ? [] : steps.filter((k) => k.kind !== 'deny').map(stepLabel),
      message: o.decision === 'deny' && deny?.kind === 'deny' ? deny.message : null,
      outcomes: [],
      needs: [],
    }
  }
  if (o.status === 'depends') {
    /* Under CHECK_TRUTH it says Can't tell, as board-run's cards already do (`RUN_CANT_TELL`). */
    return { ...none, tone: 'depends', title: CHECK_TRUTH ? CANT_TELL : 'Depends', by: o.by, link: o.policyName ?? '', open: o.policyId ? { policyId: o.policyId, ruleId: null } : null, outcomes: o.view.outcomes, needs: o.view.needs }
  }
  return none
}

// --- The heads -----------------------------------------------------------------------------------

/* Each card's head says what was SELECTED, as the Overview's four nodes do
   (owner, 5 Oct 2026, pointing at Focus's Overview route: "instead of naming
   the node, showcase the selected thing there so the user can easily read
   and go through in collapsed mode"). Three lines in the builder's head, its
   tile before them (the Overview's far face, focus-far.tsx):

     kicker   the step, small and grey: "Sign-in", "Policies", "Rule 2 of 3", "Outcome"
     title    what was chosen: "Maya Iyer → AWS Console", "AWS for engineering teams",
              "Engineers on a compliant device", "Allow on 1 factor"
     meta     one line, its mark first: "2 sign-in conditions", "✓ Policy 1 of 4 applies ·
              via Engineering", "✓ Matches · Then Allow on 1 factor", "Decided by Rule 2"

   No status pill: the meta line carries the state with its ✓ / ✕, as the
   Overview does. Folded, the chain reads as these four heads. */

/** The meta line's colour: the Overview's line tones, and `decision` — the rule's own answer, in its card's tone. */
export type MetaTone = 'ok' | 'bad' | 'warn' | 'work' | 'quiet' | 'plain' | 'decision'
/** What leads the meta line: ✓ ✕ ? –, the builder's spinner, or nothing. */
export type MetaMark = 'check' | 'cross' | 'help' | 'dash' | 'spin' | null

export interface HeadMeta {
  tone: MetaTone
  mark: MetaMark
  text: string
  /** After the words, in the decision's colour: "Then Allow on 1 factor". */
  then?: AccessDecision
  /** The words' tooltip, where the line may be cut short (the merged card's Outcome: a Deny's whole message). */
  tip?: string
  /** The admin's own words that end `text` — the merged card's rule name (20 Oct 2026): sharpened in, never scrambled. */
  name?: string
}

export interface CardHead {
  kicker: string
  title: string
  meta: HeadMeta | null
}

/** The meta line as words, its decision included: what the tests and a card's name read. */
export const metaWords = (m: HeadMeta | null): string => (m ? `${m.text}${m.then ? DECISION_WORDS[m.then] : ''}` : '')

/** "2 sign-in conditions", "1 sign-in condition", "No sign-in conditions". */
export const conditionsWord = (n: number): string => (n === 0 ? 'No sign-in conditions' : n === 1 ? '1 sign-in condition' : `${n} sign-in conditions`)

/* The sign-in: who, to which application — "Maya Iyer → AWS Console",
   "Anyone in Finance → AWS Console" — and how many conditions it states; the
   body lists them. `to` is the application, drawn with its logo after the
   arrow; null before one is chosen. */
export function signInHead(who: string, appName: string | null, stated: number): CardHead & { to: string | null } {
  return { kicker: 'Sign-in', title: who, to: appName, meta: { tone: 'plain', mark: null, text: conditionsWord(stated) } }
}

/* The sign-in said in the chain's first node, where a page has no sign-in card (owner, 5 Oct 2026: "the first
   pill-shaped node should be the node as we have in the top, so we can showcase 'Maya Iyer signs in at AWS with 2
   sign-in conditions'"): "Maya Iyer signs in to AWS Console · 2 sign-in conditions" — "Anyone in Finance signs in
   to …" for a group — and with nothing stated, nothing after the application. `said` is what the count's tip lists, in
   the form's order: "Office network · Windows 11 laptop · registered". */
export function signsIn(facts: readonly FactRow[]): { count: string; said: string } {
  return { count: facts.length === 0 ? '' : conditionsWord(facts.length), said: facts.map((f) => f.value).join(' · ') }
}

/* The run's name for a screen reader (Check access v3's canvas region, 20 Oct 2026): the sentence its first node says,
   without the count — "Aisha Khan signs in to Google Workspace". */
export const signInSentence = (who: string, app: string | null | undefined): string => (app ? `${who} signs in to ${app}` : who)

/* The policies: the one that applies, and where it stands among the
   application's — "✓ Policy 1 of 4 applies · via Engineering". While the
   engine still asks them in order, the builder's spinner. The tenant's default
   taking a sign-in none of the application's own policies covers: "No policy
   covers Maya Iyer", and plainly which one does. */
export function policyHead(
  plan: Pick<EngineRun, 'policies' | 'decider' | 'appName'> & Partial<Pick<EngineRun, 'at'>>,
  s: number,
  who: string,
  via: Via | null = null,
): CardHead & { kind: 'finding' | 'applies' | 'default' | 'none' } {
  const row = plan.policies.find((p) => p.decides) ?? null
  const covers = `No policy covers ${who}`
  if (!plan.decider) return { kind: 'none', kicker: 'Policies', title: covers, meta: { tone: 'plain', mark: null, text: 'No policy decides' } }
  if (row && policyPhase(row, s) !== 'settled') return { kind: 'finding', kicker: 'Policies', title: `On ${plan.appName}`, meta: { tone: 'work', mark: 'spin', text: 'Reading in order' } }
  /* The stand-in decides (no-global-default.ts): no policy covers this person, and plainly which one doesn't — never
     "Policy 1 of 1 applies" (CHECK_TRUTH). An application with no policy at all has no second line. */
  if (CHECK_TRUTH && isNoPolicy(plan.decider.id)) {
    if (plan.at && plan.at.decides >= 0 && s < plan.at.decides) return { kind: 'finding', kicker: 'Policies', title: `On ${plan.appName}`, meta: { tone: 'work', mark: 'spin', text: 'Reading in order' } }
    const own = standInPolicy(plan, who)
    const said = own ? `${own.name} · ${own.words}` : ''
    return { kind: 'default', kicker: 'Policies', title: noPolicyWords(who, plan.appName), meta: said ? { tone: 'plain', mark: null, text: said } : null }
  }
  if (plan.decider.isGlobalDefault) return { kind: 'default', kicker: 'Policies', title: covers, meta: { tone: 'plain', mark: null, text: `${plan.decider.name} applies` } }
  const by = viaWords(via)
  const of = `Policy ${row?.order ?? 1} of ${plan.policies.length} applies`
  return { kind: 'applies', kicker: 'Policies', title: plan.decider.name, meta: { tone: 'ok', mark: 'check', text: by ? `${of} · ${by}` : of } }
}

/** A rule's meta line, from what the engine has made of it at step `s`. */
function ruleMeta(r: EngineRun['rules'][number], state: TraceResult): HeadMeta {
  switch (state) {
    case 'matched':
      return { tone: 'decision', mark: 'check', text: 'Matches · Then ', then: r.decision }
    case 'missed':
    case 'folded': {
      const word = r.failing !== null ? (r.checks[r.failing]?.word ?? '') : ''
      return { tone: 'bad', mark: 'cross', text: word ? `Not matched · ${word}` : 'Not matched' }
    }
    case 'unknown': {
      const word = r.checks.find((c) => c.status === 'unknown')?.word ?? ''
      return { tone: 'warn', mark: 'help', text: word ? `Can’t tell · ${word} not stated` : 'Can’t tell' }
    }
    case 'possible':
      return { tone: 'warn', mark: 'help', text: 'If not · Then ', then: r.decision }
    case 'off':
      return { tone: 'quiet', mark: 'dash', text: 'Switched off' }
    case 'not-reached':
      return { tone: 'quiet', mark: 'dash', text: 'Not reached' }
    default:
      return { tone: 'work', mark: 'spin', text: 'Reading' }
  }
}

/** The last row's kicker: "Last rule" (and Check access v3's folded tail names it so, board-run-model.ts `tailLabel`). */
export const LAST_RULE = 'Last rule'

/* The rule card 3 draws: "Rule 2 of 3" ("Last rule" for the last row), its
   name, and what it came to — "✓ Matches · Then Allow on 1 factor" in the
   answer's colour; the spinner while it is read; "✕ Not matched · Who" for a
   rule read and failed, on screen only while the engine moves past it. No
   policy decides: "No rule". */
export function ruleHead(plan: Pick<EngineRun, 'rules'> & Partial<Pick<EngineRun, 'landing' | 'outcome' | 'blacklist' | 'decider'>>, i: number | null, s: number): CardHead & { n: number | null; terminal: boolean; state: TraceResult | null } {
  const r = i !== null ? (plan.rules[i] ?? null) : null
  /* No policy covers the person (the stand-in decides, CHECK_TRUTH): no rule, and the policy card above says why —
     never "No policy decides" over an outcome that says Deny. */
  if (!r && CHECK_TRUTH && isNoPolicy(plan.decider?.id)) return { kicker: 'Rules', title: 'No rule', meta: null, n: null, terminal: false, state: null }
  if (!r) return { kicker: 'Rules', title: 'No rule', meta: { tone: 'quiet', mark: 'dash', text: 'No policy decides' }, n: null, terminal: false, state: null }
  const terminal = r.index === null
  const n = r.index === null ? null : r.index + 1
  const count = plan.rules.filter((x) => x.index !== null).length
  const state = traceResult(r, s)
  /* A zone's deny list refused it before any rule: the card that landed is the refusal, and says so (CHECK_TRUTH). */
  const refusal = terminal ? refusalHead(plan) : null
  if (refusal) return { ...refusal, meta: state === 'matched' ? refusal.meta : ruleMeta(r, state), n, terminal, state }
  return {
    kicker: n === null ? LAST_RULE : `Rule ${n} of ${count}`,
    title: terminal ? FALLBACK_NAME : r.name.trim() || 'Untitled rule',
    meta: stepUpMeta(plan, i, r, state) ?? ruleMeta(r, state),
    n,
    terminal,
    state,
  }
}

/** The kicker of a refusal before any rule: the zone whose deny list refused the sign-in. */
export const REFUSAL_KICKER = 'Zone'

/* A refusal before any rule, as a card's head (CHECK_TRUTH): "Zone" · "Denied by Corporate offices" · "✕ Before any
   rule" — Classic v2's rule card and Check access v3's first card say it alike. Null for any other run. Never the
   entry that matched: an address is never said. */
export function refusalHead(plan: Partial<Pick<EngineRun, 'blacklist'>>): CardHead | null {
  if (!CHECK_TRUTH || !plan.blacklist) return null
  const w = blacklistWords(plan.blacklist.zoneName)
  return { kicker: REFUSAL_KICKER, title: w.name, meta: { tone: 'bad', mark: 'cross', text: w.detail } }
}

/* The deciding rule of a step-up keeps the sign-in's score (CHECK_TRUTH, 5.6): "✓ Matches · Score 48 · Ask for MFA",
   in place of "Then Allow on 1 factor" — the step, not the rule's own Then, is what the person got. */
function stepUpMeta(plan: Partial<Pick<EngineRun, 'landing' | 'outcome'>>, i: number | null, r: EngineRun['rules'][number], state: TraceResult): HeadMeta | null {
  const su = plan.outcome?.stepUp
  if (!CHECK_TRUTH || !su || r.index === null || i === null || plan.landing !== i || state !== 'matched') return null
  return { tone: 'decision', mark: 'check', text: `Matches · ${stepUpSaid(su.score, su.step)}` }
}

/* A fact's word inside a sentence: lower case, but an acronym stays ("IP address"), as the answer strip says it
   (views/AnswerStrip.tsx). */
const midSentence = (w: string): string => (/^[A-Z]{2}/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1))

/* The outcome: the decision in its colour, and which rule decided it —
   "Decided by Rule 2", "Decided by the last rule". When it depends, what was
   not stated ("Device not stated"); its body has each answer it could be.
   Under CHECK_TRUTH a Depends says what it needs ("Needs place"), and a refusal
   before any rule, or a sign-in no policy covers, says no "Decided by the last
   rule": the card above names it.

   `ruleOnce` (Basics, round 1 of 5 Dec): the rule card's kicker is the one place
   the rule is said ("Rule 1 of 2", "Last rule", "Zone"), so the outcome says no
   "Decided by" for the rule that decided. */
export function outcomeHead(plan: Pick<EngineRun, 'landing' | 'rules'> & Partial<Pick<EngineRun, 'blacklist' | 'decider'>>, view: OutcomeView, o: { ruleOnce?: boolean } = {}): CardHead {
  if (view.refusal) return view.refusal
  const landing = plan.landing !== null ? (plan.rules[plan.landing] ?? null) : null
  const plain = (text: string): HeadMeta | null => (text ? { tone: 'plain', mark: null, text } : null)
  const named = CHECK_TRUTH && (!!plan.blacklist || isNoPolicy(plan.decider?.id))
  const by =
    view.tone === 'depends'
      ? view.needs.length > 0
        ? CHECK_TRUTH
          ? `Needs ${view.needs.map(midSentence).join(', ')}`
          : `${view.needs.join(', ')} not stated`
        : view.link && `Decided by ${view.link}`
      : view.decision && landing
        ? o.ruleOnce
          ? ''
          : landing.index === null
            ? named
              ? ''
              : 'Decided by the last rule'
            : `Decided by Rule ${landing.index + 1}`
        : view.link && `Decided by ${view.link}`
  return { kicker: 'Outcome', title: view.title, meta: plain(by) }
}

/* The outcome's decided by row where the rule is said once, on its own card (`ruleOnce`, Basics): the policy alone —
   "HRMS access from corporate offices", never "… · Rule 1" or "… · Nothing else matched". */
export const decidedByOnce = (plan: Pick<EngineRun, 'outcome'>, view: Pick<OutcomeView, 'link'>): string => (view.link && plan.outcome.policyName ? plan.outcome.policyName : view.link)
