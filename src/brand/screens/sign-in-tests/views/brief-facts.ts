import type { AccessDecision } from '../../../data'
import { DECISION_WORDS } from '../../../decision-words'
import { isNoPolicy } from '../../../no-global-default'
import type { EngineRun } from '../engine-run'
import type { Evidence } from '../layouts/brief-evidence'
import { decidedByOf } from '../layouts/brief-how'
import { plainOf, type TextModel } from '../layouts/brief-text'

/* -----------------------------------------------------------------------------
   BRIEF_COMPLETE (Design only, 7 Dec): the few facts drawn under the Brief's
   answer, so the canvas says what decided it without opening the panel.

        Decided by   Remote access · Rule 2 · Office only     [Open rule 2 ↗]
        Because      They’re on Home broadband, outside Corporate offices
        Message      “Access is only allowed from the office.”

   By outcome, from data the run already has (never invented):
     allow / deny by a rule   Decided by, Because, then Asked for (allow) or
                              Message (deny, verbatim)
     a zone's deny list       Decided by (the policy, before any rule), Message
     no policy covers         Who (their groups), Not covered by (the app's
                              policies that don't cover them) — never the
                              stand-in's own name
     can't tell               Policy, Needs (the facts it hangs on), Could be
                              (each answer and the rule that gives it)
   At most three rows. A row whose words the reply already says is left out,
   and so is a Because that says a number a change row says (numbers once).
   Pure; never throws.
   -------------------------------------------------------------------------- */

export type BriefFactKey = 'decided' | 'because' | 'asked' | 'message' | 'needs' | 'could' | 'who' | 'before'

export type BriefFactLink = { kind: 'rule'; policyId: string; ruleId: string; label: string } | { kind: 'policy'; policyId: string; label: string }

export interface BriefFact {
  key: BriefFactKey
  /** A noun: "Decided by", "Because", "Message". */
  label: string
  /** The value in plain words, no end stop. */
  value: string
  /** A deny message: said verbatim, in quotes. */
  quote?: boolean
  link?: BriefFactLink | null
  /** Could be: each possible answer and its rule, drawn as muted badges. */
  outcomes?: { decision: AccessDecision; rule: string }[]
}

export interface BriefFactsInput {
  /** The reply as the canvas shows it ("No, access is denied", "Can't tell"): a row that repeats it is left out. */
  shown: string
  /** The change rows' labels ("Score 12"): a Because that says one of their numbers is left out. */
  avoid?: readonly string[]
}

export const MAX_FACTS = 3

const squash = (s: string): string => s.replace(/\s+/g, ' ').trim()
const unstop = (s: string): string => squash(s).replace(/[.]+$/, '')
const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const norm = (s: string): string => squash(s).toLowerCase().replace(/[’']/g, "'")
const numbersIn = (s: string): string[] => s.match(/\d+/g) ?? []

/** Each answer it could be once, with the rules that give it: "Allow on 1 factor · rules 1 and 3", "Deny · Nothing else matched". */
export function couldBeOf(list: Evidence['outcome']['outcomes']): { decision: AccessDecision; rule: string }[] {
  const by = new Map<AccessDecision, { nos: number[]; names: string[] }>()
  for (const o of list) {
    const g = by.get(o.decision) ?? { nos: [], names: [] }
    if (o.rule !== null) g.nos.push(o.rule)
    else if (o.ruleName) g.names.push(o.ruleName)
    by.set(o.decision, g)
  }
  return [...by.entries()].slice(0, MAX_FACTS).map(([decision, g]) => {
    const nos = g.nos.length === 0 ? '' : g.nos.length === 1 ? `rule ${g.nos[0]}` : `rules ${g.nos.slice(0, -1).join(', ')} and ${g.nos.at(-1)}`
    return { decision, rule: [nos, ...g.names].filter(Boolean).join(', ') }
  })
}

export function briefFactsOf(plan: EngineRun, text: TextModel, ev: Evidence, inp: BriefFactsInput): BriefFact[] {
  try {
    return build(plan, text, ev, inp).slice(0, MAX_FACTS)
  } catch {
    return []
  }
}

function build(plan: EngineRun, text: TextModel, ev: Evidence, inp: BriefFactsInput): BriefFact[] {
  const shown = norm(inp.shown)
  const avoid = new Set((inp.avoid ?? []).flatMap(numbersIn))
  const out: BriefFact[] = []
  const push = (f: BriefFact) => {
    const v = norm(f.value)
    if (!v) return
    if (f.key !== 'decided' && shown.includes(v)) return
    if (f.key === 'because' && numbersIn(f.value).some((n) => avoid.has(n))) return
    out.push({ ...f, value: f.quote ? squash(f.value) : unstop(f.value) })
  }
  const message = ev.outcome.kind === 'deny' ? ev.outcome.message : ''
  const pushMessage = () => {
    if (message.trim()) push({ key: 'message', label: 'Message', value: message, quote: true })
  }

  /* No policy covers them: who they are (their groups are why nothing matched), and what the app has that doesn't
     cover them. The stand-in decider is never named. */
  if (plan.decider && isNoPolicy(plan.decider.id)) {
    push({ key: 'who', label: 'Who', value: ev.who.line })
    /* The policies asked before the stand-in; else every policy on the app (none of them decided, so none covers them). */
    const real = (ps: readonly Evidence['policies'][number][]) => ps.filter((p) => !isNoPolicy(p.policyId) && !p.isGlobalDefault)
    const before = real(ev.before).length > 0 ? real(ev.before) : real(ev.policies ?? [])
    if (before.length > 0) push({ key: 'before', label: 'Not covered by', value: before.map((p) => p.name).join(', ') })
    return out
  }

  const decider = ev.decider ?? null
  const policyLink = (): BriefFactLink | null => (decider && !decider.isGlobalDefault ? { kind: 'policy', policyId: decider.policyId, label: 'Open policy' } : null)

  /* A zone's deny list refused it before any rule: the reply names the zone, so no Because. */
  if (plan.blacklist) {
    const name = decider?.name ?? plan.decider?.name ?? ''
    if (name) push({ key: 'decided', label: 'Decided by', value: `${name}, before any rule`, link: policyLink() })
    pushMessage()
    return out
  }

  if (text.kind === 'depends') {
    if (decider) push({ key: 'decided', label: 'Policy', value: decider.name, link: policyLink() })
    const needs = ev.outcome.dependsOn
    if (needs.length > 0) push({ key: 'needs', label: 'Needs', value: needs.join(' and ') })
    const outcomes = couldBeOf(ev.outcome.outcomes)
    if (outcomes.length > 0) out.push({ key: 'could', label: 'Could be', value: outcomes.map((o) => DECISION_WORDS[o.decision]).join(', '), outcomes })
    return out
  }

  if (text.kind === 'allow' || text.kind === 'deny') {
    const by = decidedByOf(ev)
    if (by) {
      const link: BriefFactLink | null = by.open && ev.deciderId ? { kind: 'rule', policyId: ev.deciderId, ruleId: by.open.ruleId, label: by.open.label } : policyLink()
      push({ key: 'decided', label: 'Decided by', value: by.rule ? `${by.policy} · ${by.rule}` : by.policy, link })
    }
    const fact = plainOf(text.fact) || (ev.checks.find((c) => c.decides)?.line ?? '')
    if (fact) push({ key: 'because', label: 'Because', value: cap(fact) })
    if (text.kind === 'allow' && ev.outcome.factors.length > 0) push({ key: 'asked', label: 'Asked for', value: ev.outcome.factors.join(', then ') })
    if (text.kind === 'deny') pushMessage()
    return out
  }

  /* Nothing decided and nothing to wait on: who they are, at least. */
  if (ev.who.line) push({ key: 'who', label: 'Who', value: ev.who.line })
  return out
}
