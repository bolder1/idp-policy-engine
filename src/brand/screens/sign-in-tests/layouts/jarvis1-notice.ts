import { CHECK_TRUTH } from '../../../check-truth'
import { isNoPolicy } from '../../../no-global-default'
import { FIELD_OF_FACT } from '../../testing/sign-in-fields'
import type { FormField } from '../../testing/sign-in-form'
import type { CheckRow, EngineRun } from '../engine-run'
import { isQuiet } from '../journey'
import { answer, type Action, type AskProps, type Target } from './assistant/intents'

/* -----------------------------------------------------------------------------
   What the companion NOTICES (jarvis/COMPANION.md §2.3): after the verdict
   line, as the last beat, it says at most ONE thing — the first of these the
   plan has — and the verdict's "Noticed" line shows it with its one press:

     1. a conflict, or another policy or rule that also covers the person
        (the plan's findings, conflicts first)            amber · the `others` answer's first press
     2. a fact it can't tell (Depends)                     amber · "Add the place" (opens the panel)
     3. the application's policies that leave the person
        out, when no policy covers them (CHECK_TRUTH)      amber · "Open policy"
     4. break-in attempts that got through                 red   · "Review break-in attempts"
     5. a switched-off policy that would decide otherwise  quiet · "Run as if Code review were on"

   Every word is the plan's (its findings' lines, its numbers); the press is
   the one the dock's own answer offers (intents.ts), so a notice press and
   the same words typed do the same thing. Only a press that says Run runs.

   Under CHECK_TRUTH (round 1, J1): a Depends asks for the fact its own line
   names — the check's missing field, else the depends finding's facts, else
   the category of the check it can't tell (a network or place check waits on
   the place) — and offers no press when none is named, never the device by
   default. The break-in attempts are noticed without a press when the
   verdict already has its Break-in attempts row, so one thing is not offered
   twice.
   -------------------------------------------------------------------------- */

export interface Notice {
  /** One sentence, as shown and said. */
  text: string
  /** The meaning ink: amber for a conflict or a fact it can't tell, red for a hole, neutral for a switched-off policy. */
  tone: 'notice' | 'negative' | 'neutral'
  /** Its one press (never more), or none. */
  action: Action | null
  /** What it is about, lit on the HUD while it is said, hovered or focused. */
  target: Target | null
}

const COVERS = new Set(['rule-conflict', 'named-later', 'deny-first', 'exception', 'policy-conflict', 'same-group-policy', 'group-policy-first', 'also-matches'])

const sentence = (s: string) => {
  const t = s.trim()
  return t && !/[.!?]$/.test(t) ? `${t}.` : t
}

/** "A", "A and B", "A, B and C". */
const listOf = (xs: readonly string[]): string => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

/* The fields a Depends can be settled by (intents.ts `addOf` words each: "Add the place"). */
const ADDABLE: ReadonlySet<FormField> = new Set<FormField>(['device', 'address', 'place', 'when', 'risk'])
/* The field an unknown check's category waits on: a network or place check, the place (round 1, J1). */
const FIELD_OF_CATEGORY: Partial<Record<CheckRow['category'], FormField>> = { place: 'place', network: 'place', device: 'device', time: 'when', risk: 'risk' }

/** The field that settles a Depends (CHECK_TRUTH): the check's own missing field, else the depends finding's facts,
 *  else the unknown check's category. Null when none is named: then nothing is offered. */
function dependsField(plan: EngineRun, missing: CheckRow | undefined, unknown: CheckRow | undefined): FormField | null {
  if (missing?.missing && ADDABLE.has(missing.missing)) return missing.missing
  for (const fact of plan.conflicts?.depends?.facts ?? []) {
    const f = FIELD_OF_FACT[fact]
    if (f && ADDABLE.has(f)) return f
  }
  return (unknown && FIELD_OF_CATEGORY[unknown.category]) ?? null
}

/** The one thing worth saying after the verdict, or null (nothing is noticed then, and nothing extra is said). */
export function noticeOf(plan: EngineRun, props: AskProps): Notice | null {
  if (plan.empty) return null
  const cf = plan.conflicts
  const findings = (cf?.findings ?? []).filter((f) => !isQuiet(f))

  /* 1. Another policy or rule that also covers them — a conflict first. */
  const covers = findings.filter((f) => COVERS.has(f.kind))
  const cover = covers.find((f) => f.tone === 'conflict') ?? covers[0]
  if (cover && cover.line) {
    const first = cf?.findings[0] === cover && cf.headline ? cf.headline : cover.line
    const offered = answer('ask:others', plan, props).actions[0] ?? null
    const target: Target = cover.target.ruleId && plan.rules.some((r) => r.id === cover.target.ruleId) ? `rule:${cover.target.ruleId}` : `policy:${cover.target.policyId}`
    return { text: sentence(first), tone: 'notice', action: offered, target }
  }

  /* 2. A fact it can't tell: the rule waits on it. */
  if (plan.outcome.status === 'depends') {
    const checks = plan.rules.flatMap((r) => r.checks.map((c) => ({ r, c })))
    const missing = checks.find(({ c }) => c.status === 'unknown' && c.missing)
    /* The first check it can't tell, for its rule and, under CHECK_TRUTH, its category. */
    const unknown = missing ?? checks.find(({ r, c }) => r.visited && c.status === 'unknown')
    const field = CHECK_TRUTH ? dependsField(plan, missing?.c, unknown?.c) : (missing?.c.missing ?? 'device')
    const said = findings.find((f) => f.kind === 'depends')?.line ?? `Depends on the ${plan.outcome.view.needs.map((n) => n.toLowerCase()).join(' and ') || 'facts'}`
    const add = field ? (answer(`ask:add:${field}`, plan, props).actions.find((x) => x.kind === 'add') ?? null) : null
    const at = CHECK_TRUTH ? unknown : missing
    return { text: sentence(said), tone: 'notice', action: add, target: at ? `rule:${at.r.id}` : null }
  }

  /* 3. No policy covers them (CHECK_TRUTH): the application's own policies that leave them out, by name — "AWS access
     does not cover Ravi Menon" — and the press that opens the first of them. */
  if (CHECK_TRUTH && plan.outcome.status === 'decided' && isNoPolicy(plan.outcome.policyId) && plan.personName) {
    const out = plan.policies.filter((p) => p.kind === 'lost' && !p.isGlobalDefault && !isNoPolicy(p.policyId))
    if (out.length > 0) {
      return {
        text: `${listOf(out.map((p) => p.name))} ${out.length === 1 ? 'does' : 'do'} not cover ${plan.personName}.`,
        tone: 'notice',
        action: { kind: 'openPolicy', policyId: out[0].policyId, label: 'Open policy' },
        target: `policy:${out[0].policyId}`,
      }
    }
  }

  /* 4. Break-in attempts that got through. Under CHECK_TRUTH the verdict's own Break-in attempts row is the press
     (JarvisLayout draws it with `breakIn` and `onReviewBreakIn`), so the line offers none of its own. */
  const holes = props.breakIn?.summary.holes ?? 0
  if (holes > 0) {
    const rowDrawn = CHECK_TRUTH && !!props.breakIn && !!props.onReviewBreakIn
    return {
      text: `${holes} break-in attempt${holes === 1 ? '' : 's'} got through on ${plan.appName}.`,
      tone: 'negative',
      action: props.onReviewBreakIn && !rowDrawn ? { kind: 'breakIn', label: 'Review break-in attempts' } : null,
      target: 'outcome',
    }
  }

  /* 5. A switched-off policy that would decide otherwise. */
  const off = findings.find((f) => f.kind === 'off-would-change')
  if (off && off.line) {
    const a = answer(`ask:off:${off.target.policyId}`, plan, props)
    return { text: sentence(off.line), tone: 'neutral', action: a.actions.find((x) => x.kind === 'assumeOn') ?? null, target: `policy:${off.target.policyId}` }
  }
  return null
}
