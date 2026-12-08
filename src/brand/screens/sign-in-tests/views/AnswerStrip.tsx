import { ArrowRight } from 'lucide-react'
import { Fragment, type JSX, type ReactNode } from 'react'

import { FALLBACK_NAME, type AccessDecision } from '../../../data'
import { CantTell, DecisionBadge } from '../../../decision-badge'
import { Badge } from '../../../kit'
import { isNoPolicy } from '../../../no-global-default'
import type { EngineRun } from '../engine-run'
import './answer-strip.css'

/* -----------------------------------------------------------------------------
   The answer strip (spec 5 Dec, section 4): the first line of the Zones, Devices, Everyone and This week views, so
   the policy stays in sight while the view plays — the decision, who signed in to what, the policy, and where the
   walk landed:

     [Allow with 2FA]  Kavya Menon → HRMS · HRMS access from corporate offices · Rule 1
     [Deny]            Devon Rao → Outlook · Device compliance for Outlook and Dropbox · Nothing else matched
     [Deny]            Denied by Corporate offices · Before any rule
     [Deny]            No policy covers Ravi Menon on AWS Console
     Can't tell        Arun Patel → Slack · Slack access · Needs place

   The decision is said as every testing surface says one (spec section 13): the kit's DecisionBadge, or CantTell's
   grey words, never a badge for Can't tell. A preview mutes the badge, adds the kit "Preview" badge, and puts its
   reason where the landing was: the run's own landing is not the preview's. Everything is read from the run itself,
   so the strip says what the run says.
   -------------------------------------------------------------------------- */

/* The arrow between the person and the application, as the sign-in row draws it (SignInRow `sir__arrow`), at the
   strip's text size. */
const ARROW_PX = 12

type Part = { key: string; node: ReactNode }

/* A fact word mid-sentence: "Place" → "place"; an acronym stays ("IP address"). */
const midSentence = (w: string): string => (/^[A-Z]{2}/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1))

/* Refused before any rule (a zone's deny list), as the run names it: "Denied by Corporate offices · Before any rule".
   The walk landed on the last row and read no rule. While the run still says the last row's own words (the
   checkTruth words off), the line stays the usual one, so the strip never says more than the run does. */
function refusalLine(plan: EngineRun): string | null {
  if (plan.outcome.decision !== 'deny' || plan.landing === null) return null
  if (plan.rules[plan.landing]?.index !== null) return null
  const numbered = plan.rules.filter((r) => r.index !== null)
  if (numbered.length === 0 || !numbered.every((r) => r.state === 'not-reached')) return null
  const line = plan.outcome.ruleLine
  return line && line !== FALLBACK_NAME ? line : null
}

/* Where the walk landed: "Rule 1", the last row's words, or what would settle a Can't tell. */
function landingPart(plan: EngineRun): string | null {
  if (plan.outcome.status === 'depends') {
    const needs = plan.outcome.view.needs
    return needs.length > 0 ? `Needs ${needs.map(midSentence).join(', ')}` : null
  }
  if (plan.landing === null) return null
  const landed = plan.rules[plan.landing]
  if (!landed) return null
  return landed.index !== null ? `Rule ${landed.index + 1}` : plan.outcome.ruleLine || landed.name
}

/* Who signed in to what, and the policy that answered: "Kavya Menon → HRMS", "HRMS access from corporate offices". */
function contextParts(plan: EngineRun): Part[] {
  if (isNoPolicy(plan.outcome.policyId) || plan.outcome.status === 'incomplete') {
    const line = plan.outcome.view.line
    return line ? [{ key: 'line', node: line }] : []
  }
  const parts: Part[] = []
  const person = plan.conflicts?.personName ?? ''
  const app = plan.appName
  if (person && app) {
    parts.push({
      key: 'who',
      node: (
        <span className="chk-strip__who">
          {person}
          <ArrowRight className="chk-strip__arrow" size={ARROW_PX} strokeWidth={2} aria-hidden />
          <span className="u-sr"> on </span>
          {app}
        </span>
      ),
    })
  } else if (person || app) {
    const who = person || app
    parts.push({ key: 'who', node: <span className="chk-strip__who">{who}</span> })
  }
  const policy = plan.outcome.policyName ?? plan.decider?.name ?? ''
  if (policy) parts.push({ key: 'policy', node: policy })
  return parts
}

/** One line, the run's answer; the preview's in grey with the "Preview" badge. */
export function AnswerStrip(p: { plan: EngineRun; preview?: { decision: AccessDecision | null; reason: string | null } | null }): JSX.Element {
  const { plan, preview } = p
  const decision = preview ? preview.decision : plan.outcome.status === 'decided' ? plan.outcome.decision : null

  const refused = preview ? null : refusalLine(plan)
  let parts: Part[]
  if (preview) {
    parts = contextParts(plan)
    if (preview.reason) parts.push({ key: 'reason', node: preview.reason })
  } else if (refused) {
    parts = [{ key: 'landing', node: refused }]
  } else {
    parts = contextParts(plan)
    const landing = isNoPolicy(plan.outcome.policyId) ? null : landingPart(plan)
    if (landing) parts.push({ key: 'landing', node: landing })
  }

  return (
    <div className={`chk-strip${preview ? ' is-preview' : ''}`}>
      {/* The spaces between the pieces are for anything that reads the text; flex draws none of them. */}
      <span className="chk-strip__answer">
        {decision ? <DecisionBadge decision={decision} muted={!!preview} /> : <CantTell />}
        {preview && ' '}
        {preview && <Badge tone="neutral">Preview</Badge>}
      </span>
      {parts.length > 0 && ' '}
      {parts.length > 0 && (
        <span className="chk-strip__line">
          {parts.map((x, i) => (
            <Fragment key={x.key}>
              {i > 0 && ' · '}
              {x.node}
            </Fragment>
          ))}
        </span>
      )}
    </div>
  )
}
