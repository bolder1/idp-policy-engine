import { FALLBACK_NAME, type AccessDecision, type Group, type Policy, type User, type Zone } from '../../data'
import type { AuthMethod } from '../../methods'
import { isNoPolicy } from '../../no-global-default'
import { shows } from '../../rollout'
import { checkAccessFrom, type Mover } from '../guarded-moves'
import { caseDecisionOf, type CaseDecision } from '../sign-in-tests/check-cases'
import { audienceViaOf } from '../sign-in-tests/conflicts'
import { DENY_REASON_WORD, denyReasonOf, denyRef } from '../sign-in-tests/deny-reason'
import { blacklistWords, engineRun, noPolicyWords, stepUpSaid, type EngineRule, type EngineRun } from '../sign-in-tests/engine-run'
import { briefOf, type BriefInput } from '../sign-in-tests/layouts/brief-model'
import { plainOf, textOf, type TextModel } from '../sign-in-tests/layouts/brief-text'
import { outcomeView, passedLine } from '../sign-in-tests/layouts/classic2-model'
import { carrySide, compareDecisionWord, DIFFERS_WORD, isMovedDraft, OLD_POLICY_DECIDES, SAME_WORD } from '../sign-in-tests/sim-compare'
import type { SimEnv } from '../simulate'
import type { TestingSession } from '../testing/session-state'
import { screensOf, type SignInScreens } from '../testing/screens-of'
import { factsOf, type SignInForm } from '../testing/sign-in-form'
import type { SentenceContext } from '../testing/sign-in-sentence'
import { LAST_ROW } from '../testing/evidence'
import { columnsFor, runColumns, type ColumnSpec } from './try-sign-in'
import { definiteOf, missingOf, type BasicMissing } from './answer-note'

/* -----------------------------------------------------------------------------
   Check access v1, the builder's basic panel (spec 6 Dec 2026, §1): the
   sign-in is filled in in the one right panel, Run, and the same panel shows
   the answer. This file is the answer, PURE: one run of the builder's draft
   as drafted — unsaved edits included — read into the few lines the panel
   draws. No new engine: the resolver decides (try-sign-in.ts `runColumns`),
   the plan says it (engine-run.ts `engineRun`), and the words are the ones
   every other Check access surface uses (brief-text, classic2-model,
   deny-reason).

   The answer is a snapshot taken at Run (only Run runs): `draftMark` is the
   draft's fingerprint then, so the panel can say "Changes not run yet" when
   the board moves on, and never reruns by itself.
   -------------------------------------------------------------------------- */

/** v1 panel, the bypass of the V3 ladder for the bar's button, and basic mode (rollout.ts `builderCheckPanel`). Read once. */
export const BUILDER_CHECK_PANEL = shows('builderCheckPanel')
/** Open in Simulator and the Live line in the v1 result (rollout.ts `simulatorBuilder`, P5). Read once. */
export const SIMULATOR_BUILDER = shows('simulatorBuilder')
/** Test sign-in as a popup, the run on the board's own cards, the result on the right (rollout.ts `checkOnBoard`, 7 Dec
    2026; BoardCheck.tsx). Only where the v1 panel is on. Read once. */
export const CHECK_ON_BOARD = shows('checkOnBoard') && BUILDER_CHECK_PANEL
/** A missed rule's line adds what the rule needs when its fact reads like a match (rollout.ts `checkMissNeeds`). Read once. */
const MISS_NEEDS = shows('checkMissNeeds')

export type BasicRuleState = 'decided' | 'missed' | 'unreached'

export interface BasicRule {
  id: string
  /** 1-based, or null for Nothing else matched. */
  n: number | null
  name: string
  state: BasicRuleState
  /** Why it did not match, in the run's words ("Network · Home broadband is not in Corporate offices"); '' otherwise. */
  line: string
}

/** What the Why block is: a refusal's reason, the factors asked for, or what was not stated. */
export type BasicWhyKind = 'reason' | 'asked' | 'needs'

export interface BasicResult {
  /** "Can Kavya Rao get into HRMS?" — or, with nothing to ask, the answer itself. */
  ask: string
  /** "Yes, with 2FA" / "No, access is denied". */
  reply: string
  decision: AccessDecision | 'cant-tell' | null
  /** "Decided by HRMS access · Rule 2"; "No policy covers … on …" when nothing covers the application. */
  by: string
  whyKind: BasicWhyKind
  /** At most three lines. */
  why: string[]
  /** A refusal's Ref code (admin surface). */
  denyRef?: string
  /** This draft's rules in order, when the draft decided; empty when another policy did. */
  rules: BasicRule[]
  /** Why this draft did not decide ("Not in this policy"), or ''. */
  note: string
  /** The draft's fingerprint at Run (`draftMarkOf`). */
  draftMark: string
  /** The sign-in that ran, as it ran: what Open in Simulator carries to the page. */
  form: SignInForm
  /** The policy is stored, so the page has it to compare: Open in Simulator is offered. Never for one never saved. */
  openable: boolean
  /** What decides beside this draft (the first of two columns, `columnsFor`), run in the same Run; absent with one column or none stored. */
  live?: BasicLive
  /** What the person sees (brief-see.tsx `SeeScreens`): the sign-in pages this run shows, for the panel's preview. */
  see: BasicSee
  /** Phase 1 only: what the test left out, when the definite answer could change. */
  missing?: BasicMissing
}

/** The sign-in pages the person meets, as `SeeScreens` draws them. Empty `screens` when there is nothing to show. */
export interface BasicSee {
  screens: SignInScreens[]
  appId: string
  appName: string
  /** "Anita", or "they" with no person. */
  first: string
  /** The person's full name, or '' with no person: the sign-in card's face and name. */
  who: string
}

/** The other side of the version table, in the same Run: "Live: Allow" beside an edited live policy, "Today: Deny" beside
    a draft, inactive or monitoring one (try-sign-in.ts `columnsFor`). */
export interface BasicLive {
  /** The column's label: "Live" or "Today". */
  label: string
  decision: CaseDecision | null
  /** Whether it decides what the draft decides. */
  same: boolean
  /** A migrated draft (Under review): the old console policy still decides and no legacy evaluator exists, so the line
      says "Old policy decides", with no decision invented and no Same / Differs pill (spec §2.4). */
  old?: true
}

export interface BasicDeps {
  policies: readonly Policy[]
  zones: readonly Zone[]
  env: SimEnv
  ctx: SentenceContext
  users: readonly User[]
  groups: readonly Group[]
  methods: readonly AuthMethod[]
  defaultMethodId: string | null | undefined
  /** Test sign-in Phase 1 (rollout `testPhases`): a run that Depends answers by its definite reading, with `missing`. */
  definite?: boolean
}

/** The draft's fingerprint: what a run of it depends on — its rules, applications, audience and last row. */
export function draftMarkOf(draft: Pick<Policy, 'rules' | 'appIds' | 'audience' | 'fallback'>): string {
  return JSON.stringify([draft.rules, draft.appIds, draft.audience, draft.fallback ?? null])
}

/* The version that runs: the draft's column, as Check access on the canvas runs it (PolicyCheck `substituteFor`). A
   policy never saved has no stored twin and no Live: the draft itself stands in, laid over the tried application when
   it has none (`columnsFor` does the same for a stored draft). */
export function basicColumn(saved: Policy | undefined, draft: Policy, appId: string | null): ColumnSpec {
  return basicColumns(saved, draft, appId).at(-1)!
}

/** Every column of the version table for this run, the draft's last: Live or Today first when the stored policy has one
    beside the draft; the draft's alone otherwise, and always alone for a policy never saved (no Live is ever drawn for it). */
export function basicColumns(saved: Policy | undefined, draft: Policy, appId: string | null): ColumnSpec[] {
  if (saved) return columnsFor(saved, draft, appId)
  const needsApp = draft.appIds.length === 0 && !draft.isSystem && appId !== null
  return [{ id: 'draft', label: 'Draft', tip: 'This draft, as if turned on', substitute: needsApp ? { ...draft, appIds: [appId] } : draft, ...(needsApp ? { asIfApp: appId } : null) }]
}

/** The Live line's words: "Live: Allow with 2FA", "Today: Deny"; "Today: Old policy decides" beside a migrated draft —
    labelled like the others, so it does not read as a second "Decided by" (judge, 6 Dec 2026). */
export const liveWords = (live: BasicLive): string => `${live.label}: ${live.old ? OLD_POLICY_DECIDES : compareDecisionWord(live.decision)}`

/** The pill beside it: Same or Differs; none beside a migrated draft, whose live side has no decision to compare. */
export const livePill = (live: BasicLive): typeof SAME_WORD | typeof DIFFERS_WORD | null => (live.old ? null : live.same ? SAME_WORD : DIFFERS_WORD)

/** Open in Simulator (spec §2.6): the page, through the leave guard (unsaved edits are saved or discarded first, so they
    never travel), loaded with the sign-in that ran — `session.load` is the page's load-and-show path, so it opens on
    Result with the run shown — and the Draft side carried for its Live · Draft switch. Nothing runs here. */
export function openInSimulator(store: Mover, session: Pick<TestingSession, 'load'>, form: SignInForm): void {
  checkAccessFrom(store, () => {
    carrySide('draft')
    session.load(form)
  })
}

const firstName = (name: string): string => name.trim().split(/\s+/)[0] || name

/* The method is said once, under Why ("Google Authenticator"), so the reply stops at "with 2FA" (BasicsView's rule). */
const METHOD_TAIL = /(with 2FA) \(.+\)$/

/** The reply's words, joined as the brief joins them: "Yes, with 2FA". */
function replyOf(reply: TextModel['reply']): string {
  const rest = reply.rest.filter((p) => p.text.trim() !== '')
  if (rest.length === 0) return reply.word.text
  const join = /^[,;:.]/.test(rest[0].text) ? '' : ', '
  return `${reply.word.text}${join}${plainOf(rest)}`.replace(METHOD_TAIL, '$1')
}

/* A failing row is said as what the sign-in showed: "Office network is in Corporate offices". When the rule wanted the
   opposite (an excluded zone, a blocked list), that reads like a reason to match, not to miss (judge, 6 Dec 2026). Such
   a line keeps its fact and adds what the rule needs: "… · Needs not in Corporate offices". A line that already says
   the miss ("is not in", "isn't") is left as it is. */
const SAYS_MISS = /\b(not|isn’t|isn't|no|never|without)\b/i

/** A missed rule's line, with what the rule needs when the fact alone reads like a match. */
export function missLine(said: string, requirement: string | undefined): string {
  if (!said || !requirement || SAYS_MISS.test(said)) return said
  const needs = requirement.replace(/^(Not|Below|Above|Under|Over|Between|Within|Outside|Any|In)\b/, (w) => w.toLowerCase())
  return `${said} · Needs ${needs}`
}

function ruleOf(r: EngineRule): BasicRule {
  const n = r.index !== null ? r.index + 1 : null
  const name = r.id === LAST_ROW ? FALLBACK_NAME : r.name
  switch (r.state) {
    case 'match':
      return { id: r.id, n, name, state: 'decided', line: '' }
    case 'no-match': {
      const word = r.failing !== null ? (r.checks[r.failing]?.word ?? '') : ''
      const said = n !== null ? (passedLine([{ n, word, state: 'no-match' }])[0]?.said ?? '') : ''
      const row = r.failing !== null ? r.checks[r.failing] : undefined
      return { id: r.id, n, name, state: 'missed', line: MISS_NEEDS ? missLine(r.miss || said, row?.requirement) : r.miss || said }
    }
    case 'unknown': {
      const row = r.checks.find((c) => c.status === 'unknown')
      const word = row?.word ?? ''
      const said = n !== null ? (passedLine([{ n, word, state: 'unknown' }])[0]?.said ?? '') : ''
      /* The row already shows its number, so the line says only what is missing: "Can’t tell · Network not stated". */
      return { id: r.id, n, name, state: 'missed', line: MISS_NEEDS && word ? `Can’t tell · ${word} not stated` : said }
    }
    case 'off':
      return { id: r.id, n, name, state: 'missed', line: 'Switched off' }
    default:
      return { id: r.id, n, name, state: 'unreached', line: '' }
  }
}

/* The rows the panel draws: the draft's rules when the draft decided, every one in order; a refusal by a zone's deny
   list, before any rule, reached none of them. */
function rulesOf(plan: EngineRun, draftId: string): BasicRule[] {
  if (plan.decider?.id !== draftId) return []
  if (plan.blacklist) return plan.rules.map((r) => ({ ...ruleOf(r), state: 'unreached' as const, line: '' }))
  return plan.rules.map(ruleOf)
}

/** One run of the builder's draft as drafted, for the basic panel. The form is a valid one (`cardIssues` is empty). */
export function basicCheck(saved: Policy | undefined, draft: Policy, form: SignInForm, deps: BasicDeps): BasicResult {
  return basicCheckRun(saved, draft, form, deps).result
}

/** What one Run made, for the run on the board (BoardCheck.tsx): the answer, the engine's plan it was read from, and
    the version of the policy the plan walked (the draft, laid over the tried application when it has none). */
export interface BasicRun {
  result: BasicResult
  plan: EngineRun
  walked: Policy
}

/** The plan's cards are this draft's own, so the board can play the run on them: the draft decided, and something ran. */
export const walkable = (plan: Pick<EngineRun, 'empty' | 'decider'>, draftId: string): boolean => !plan.empty && plan.decider?.id === draftId

/** `basicCheck`, keeping the plan and the policy it walked. */
export function basicCheckRun(saved: Policy | undefined, draft: Policy, form: SignInForm, deps: BasicDeps): BasicRun {
  const { policies, zones, env, ctx, users, groups } = deps
  const cols = basicColumns(saved, draft, form.appId)
  const col = cols.at(-1)!
  const { facts } = factsOf(form, zones)
  /* One Run, every column: the draft's is the answer, the first of two is the Live line (never a second check with no
     substitute — with none, a draft policy would not decide at all). */
  const ranCols = runColumns(cols, policies, facts, env)
  const raw = ranCols.at(-1)!.resolution
  const missing = deps.definite ? missingOf(raw) : null
  const res = deps.definite ? definiteOf(raw) : raw
  let live: BasicLive | undefined
  if (saved && ranCols.length === 2) {
    if (isMovedDraft(saved)) live = { label: ranCols[0].spec.label, decision: null, same: false, old: true }
    else {
      const was = caseDecisionOf(deps.definite ? definiteOf(ranCols[0].resolution) : ranCols[0].resolution)
      live = { label: ranCols[0].spec.label, decision: was, same: was === caseDecisionOf(res) }
    }
  }
  const plan = engineRun({ res, policies, form, facts, env, ctx, intro: 'none', substitute: col.substitute, focus: draft.id })

  const person = users.find((u) => u.id === form.personId) ?? null
  const appName = plan.appName || ctx.apps.find((a) => a.id === form.appId)?.name || 'the application'
  const screens = screensOf(res, { policies, substitute: col.substitute, methods: deps.methods, defaultMethodId: deps.defaultMethodId, person })
  const view = outcomeView(plan, screens)

  /* The question and its reply, as the brief says them. */
  const deciderPolicy = plan.decider ? (col.substitute?.id === plan.decider.id ? col.substitute : policies.find((p) => p.id === plan.decider?.id)) : undefined
  let via: BriefInput['via'] = null
  try {
    via = deciderPolicy && person ? audienceViaOf(deciderPolicy, person, env) : null
  } catch {
    via = null
  }
  const second = screens.find((x) => x.decision === '2fa')?.steps.find((x) => x.kind === 'second')
  const memberGroups = person ? [person.groupId, ...(person.alsoGroupIds ?? [])].filter((x, i, a) => x && a.indexOf(x) === i).map((id) => groups.find((g) => g.id === id)?.name ?? id) : []
  const briefIn: BriefInput = {
    person: person?.name ?? 'Someone',
    first: person ? firstName(person.name) : 'them',
    app: appName,
    via,
    second: second && second.kind === 'second' ? second.name : '',
    name: person?.name ?? '',
    groups: memberGroups,
    appId: form.appId,
  }
  const text = textOf(plan, briefIn, briefOf(plan, briefIn))
  const ask = plainOf(text.question.length > 0 ? text.question : text.answer)
  const reply = text.question.length > 0 ? replyOf(text.reply) : ''

  const o = plan.outcome
  const decision: BasicResult['decision'] = o.status === 'decided' && o.decision ? o.decision : o.status === 'depends' ? 'cant-tell' : null
  const noPolicy = isNoPolicy(o.policyId)
  const by = noPolicy ? noPolicyWords(person?.name ?? 'Someone', appName) : view.by || o.by

  /* Why: a refusal's reason (with its Ref, admin only); what they are asked for; or, when it depends, what was not stated. */
  let whyKind: BasicWhyKind = 'asked'
  let why: string[] = []
  let ref: string | undefined
  if (decision === 'deny') {
    whyKind = 'reason'
    const reason = denyReasonOf(plan)
    if (plan.blacklist) why = [blacklistWords(plan.blacklist.zoneName).name]
    else if (reason) why = [DENY_REASON_WORD[reason]]
    if (reason && !noPolicy) ref = denyRef(reason)
  } else if (decision === 'cant-tell') {
    whyKind = 'needs'
    why = view.needs.slice(0, 3)
  } else {
    why = view.factors.slice(0, 3)
    if (o.stepUp) why = [...why.slice(0, 2), stepUpSaid(o.stepUp.score, o.stepUp.step)]
  }

  const own = plan.policies.find((p) => p.policyId === draft.id)
  const rules = rulesOf(plan, draft.id)
  const note = rules.length === 0 && own && !own.decides ? own.reason : ''

  const result: BasicResult = {
    ask,
    reply,
    decision,
    by,
    whyKind,
    why,
    ...(ref ? { denyRef: ref } : null),
    rules,
    note,
    draftMark: draftMarkOf(draft),
    form,
    openable: !!saved,
    ...(live ? { live } : null),
    see: { screens, appId: form.appId ?? '', appName, first: person ? firstName(person.name) : 'they', who: person?.name ?? '' },
    ...(missing ? { missing } : null),
  }
  return { result, plan, walked: col.substitute ?? draft }
}

/** The rule rows as drawn: those reached, then one line for the rest. The count is said only there. */
export function rulesShown(rules: readonly BasicRule[]): { shown: BasicRule[]; unreached: number } {
  const unreached = rules.filter((r) => r.state === 'unreached').length
  return { shown: rules.filter((r) => r.state !== 'unreached'), unreached }
}

/** "1 not reached", "3 not reached". */
export const unreachedWords = (n: number): string => `${n} not reached`
