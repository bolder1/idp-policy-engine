import type { AccessDecision, Rule } from './data'
import { leaves } from './predicate'
import { shows } from './rollout'
import { DEVICE_STEP_UP } from './device-step-up'

/* -----------------------------------------------------------------------------
   Decide by device risk (rollout.ts `riskLadder`; owner, 27 Nov 2026).

   The device profile condition no longer carries a Low / Medium / High pick. The
   condition says WHICH devices ("Device profile is Corporate devices"); the rule's
   Then says what the device's 0–100 risk score does:

     below `allow`          Allow, on the rule's own factors
     `allow` to `deny` − 1  the middle band's action
     `deny` and up          Deny, or Ask for MFA (the admin picks)

   The bands default to 40 / 70, the numbers the seed's rules already used, and a
   rule may move them ("Adjust bands", folded). The grace period, the session
   length and the alert are the rule's own; a Device health profile's Remediation
   grace does not apply to a rule that decides by risk.
   -------------------------------------------------------------------------- */

export const RISK_LADDER: boolean = shows('riskLadder')

export type MiddleAction = 'mfa' | 'grace' | 'limited' | 'alert'
export type HighAction = 'deny' | 'mfa'
export type GraceBy = 'days' | 'date'
export type AlertTo = 'admins' | 'users' | 'both'

export interface RiskLadder {
  /** Absent: the defaults, 40 and 70. */
  bands?: { allow: number; deny: number }
  middle: MiddleAction
  high: HighAction
  /** Ask for MFA, middle or high: the methods accepted. Empty or absent is any enabled method. */
  mfaMethods?: string[]
  /** Give time to fix. */
  graceBy?: GraceBy
  graceDays?: number
  /** yyyy-mm-dd. */
  graceDate?: string
  /** Show the user which check failed and how to fix it. Absent is on. */
  graceSteps?: boolean
  /** Limited access: the session length, in hours. */
  limitHours?: number
  /** Allow and alert. */
  alertTo?: AlertTo
}

export const DEFAULT_BANDS = { allow: 40, deny: 70 } as const
/** The handles snap to this, and the middle band is never narrower than it. */
export const BAND_STEP = 5
export const GRACE_MAX_DAYS = 180
export const LIMIT_MAX_HOURS = 24

export const DEFAULT_LADDER: RiskLadder = { middle: 'mfa', high: 'deny' }

export const MIDDLE_LABEL: Record<MiddleAction, string> = {
  mfa: 'Ask for MFA',
  grace: 'Give time to fix',
  limited: 'Limited access',
  alert: 'Allow and alert',
}
export const HIGH_LABEL: Record<HighAction, string> = { deny: 'Deny', mfa: 'Ask for MFA' }

export const bandsOf = (l: RiskLadder): { allow: number; deny: number } => l.bands ?? DEFAULT_BANDS

/** Snap to the step and keep at least one step between the two handles, inside 0–100. */
export function clampBands(allow: number, deny: number, moved: 'allow' | 'deny'): { allow: number; deny: number } {
  const snap = (n: number) => Math.round(n / BAND_STEP) * BAND_STEP
  let a = Math.min(100 - BAND_STEP, Math.max(BAND_STEP, snap(allow)))
  let d = Math.min(100, Math.max(2 * BAND_STEP, snap(deny)))
  if (d - a < BAND_STEP) {
    if (moved === 'allow') a = d - BAND_STEP
    else d = a + BAND_STEP
  }
  return { allow: a, deny: d }
}

/** The bands as stored: the defaults are never written, so an untouched ladder stays `bands`-free. */
export function storedBands(b: { allow: number; deny: number }): RiskLadder['bands'] {
  return b.allow === DEFAULT_BANDS.allow && b.deny === DEFAULT_BANDS.deny ? undefined : b
}

export type Band = 'low' | 'middle' | 'high'

export function bandOf(l: RiskLadder, score: number): Band {
  const b = bandsOf(l)
  if (score >= b.deny) return 'high'
  if (score >= b.allow) return 'middle'
  return 'low'
}

/** "0–39", "40–69", "70–100". */
export function bandRange(l: RiskLadder, band: Band): string {
  const b = bandsOf(l)
  if (band === 'low') return `0–${b.allow - 1}`
  if (band === 'middle') return `${b.allow}–${b.deny - 1}`
  return `${b.deny}–100`
}

/** What one band does, in the words the ladder uses. */
export function stepWords(l: RiskLadder, band: Band): string {
  if (band === 'low') return 'Allow'
  if (band === 'middle') return MIDDLE_LABEL[l.middle]
  return HIGH_LABEL[l.high]
}

/** One line for the card: "40–69 Ask for MFA · 70–100 Deny". The low band is the rule's own Allow, already on the card. */
export function ladderLine(l: RiskLadder): string {
  return `${bandRange(l, 'middle')} ${stepWords(l, 'middle')} · ${bandRange(l, 'high')} ${stepWords(l, 'high')}`
}

/** The fields one middle action needs, for a save to refuse a ladder left half set. */
export function ladderProblem(l: RiskLadder): string | null {
  if (l.middle === 'grace') {
    if ((l.graceBy ?? 'days') === 'days') {
      const d = l.graceDays
      if (d === undefined || !Number.isInteger(d) || d < 1 || d > GRACE_MAX_DAYS) return `Enter 1 to ${GRACE_MAX_DAYS} days.`
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(l.graceDate ?? '')) return 'Select a due date.'
  }
  if (l.middle === 'limited') {
    const h = l.limitHours
    if (h === undefined || !Number.isInteger(h) || h < 1 || h > LIMIT_MAX_HOURS) return `Enter 1 to ${LIMIT_MAX_HOURS} hours.`
  }
  return null
}

/** The ladder only exists on a rule whose If names a device profile: without one there is no device to score. */
export const namesDeviceProfile = (rule: Pick<Rule, 'when'>): boolean => leaves(rule.when).some((c) => c.typeId === 'fingerprint')

/** The ladder a rule decides by, or null: switched on, on an Allow, with a device profile in its If. */
export function activeLadder(rule: Pick<Rule, 'when' | 'decision' | 'riskLadder'>): RiskLadder | null {
  /* Replaced by the profile's own step-up where that shows (device-step-up.ts, rollout `deviceStepUp`). */
  if (DEVICE_STEP_UP) return null
  return rule.riskLadder && rule.decision !== 'deny' && namesDeviceProfile(rule) ? rule.riskLadder : null
}

/* --- The engine's half ------------------------------------------------------------------------------------------- */

export interface LadderResult {
  /** Null when no score was given: the middle band applies (owner's default, 27 Nov 2026). */
  score: number | null
  band: Band
  /** What the band does: "Ask for MFA", "Deny", "Give time to fix" … */
  step: string
  decision: AccessDecision
}

/**
 * The decision a matched rule's ladder reaches. The low band keeps the rule's own decision (an Allow on its factors);
 * Ask for MFA is an Allow with a second factor; Deny denies; Give time to fix, Limited access and Allow and alert let the
 * sign-in through on the rule's factors, with their terms said beside the decision.
 */
export function ladderDecision(l: RiskLadder, own: AccessDecision, score: number | null): LadderResult {
  const band: Band = score === null ? 'middle' : bandOf(l, score)
  const step = stepWords(l, band)
  const decision: AccessDecision =
    band === 'low' ? own : band === 'high' ? (l.high === 'deny' ? 'deny' : '2fa') : l.middle === 'mfa' ? '2fa' : own
  return { score, band, step, decision }
}
