import type { AccessDecision, Rule } from './data'
import type { FingerprintProfile } from './fingerprint'
import { AUTH_METHODS } from './methods'
import { leaves } from './predicate'
import type { RiskLevel } from './risk-level'
import { shows } from './rollout'

/* -----------------------------------------------------------------------------
   Device step-up (rollout.ts `deviceStepUp`; owner, 30 Nov 2026).

   A Trusted device profile says, once, what a risky device must do — under its
   Registration MFA method:

     Low risk      continue to the rule's own Then (no field)
     Medium risk   Ask for MFA (default) or Deny
     High risk     Deny (default) or Ask for MFA

   The risk LEVEL comes from the backend; nothing here scores. Every rule whose If
   names the profile picks the step-up up, read-only, and the engine applies it
   before the rule's own Then. A Deny from either side wins.
   -------------------------------------------------------------------------- */

export const DEVICE_STEP_UP: boolean = shows('deviceStepUp')

export type StepUpAction = 'mfa' | 'deny'

export interface StepUp {
  medium: StepUpAction
  high: StepUpAction
  /** An AUTH_METHODS id when Ask for MFA names a method; absent is the user's active method. */
  mediumMethod?: string
  highMethod?: string
}

export const DEFAULT_STEP_UP: StepUp = { medium: 'mfa', high: 'deny' }

export const STEP_UP_LABEL: Record<StepUpAction, string> = { mfa: 'Ask for MFA', deny: 'Deny' }

/* ONE FIELD (rollout `stepUpOneField`; owner, 1 Dec 2026, on High risk device: "Hide this, they don't need this", then
   on Registration MFA method and Medium risk device: "Combine both into one and give it a good heading").

   The profile asks one question, "Step-up MFA method": the MFA a person completes to register a new device, and again
   when the device's risk is medium. A high risk device is denied, with nothing to pick. So the step-up is read from
   the registration answer, and a `stepUp` stored before this is left where it is and not read. */
export const STEP_UP_ONE_FIELD: boolean = shows('stepUpOneField')

/* The field's info mark is drawn, though the device profile pages hide the rest (rollout.ts `stepUpTip`). */
export const STEP_UP_TIP_SHOWN: boolean = shows('stepUpTip')

/* The name says both times it is asked: a new device's registration and a medium risk device's step-up (rollout
   `stepUpRename`; owner, 4 Dec 2026: "rename to registrations and step up … this is for both registered and medium
   risk"). The tip leads with the same two. */
const RENAMED: boolean = shows('stepUpRename')

export const STEP_UP_FIELD = RENAMED
  ? {
      label: 'Registration and step-up MFA method',
      tip: 'The MFA check asked in two cases: when a user registers a new device, and when a registered device’s risk is medium. It comes on top of the policy’s sign-in factors. A low risk device is not asked, and a high risk device is denied. Choose each user’s own active method, or one method for everyone.',
    }
  : {
      label: 'Step-up MFA method',
      /* What step-up is, when it is asked, what happens at the other two risk levels, and what the pick means (owner,
         1 Dec 2026: "add tooltip with explanation, with context, what it does and all"). */
      tip: 'Step-up is an extra MFA check on top of the policy’s sign-in factors. It is asked when a user registers a new device, and when a registered device’s risk is medium. A low risk device is not asked, and a high risk device is denied. Choose each user’s own active method, or one method for everyone.',
    }

/** A profile's step-up; one saved before this feature reads as the defaults. */
export const stepUpOf = (p: Pick<FingerprintProfile, 'stepUp'> & Partial<Pick<FingerprintProfile, 'registrationMfa' | 'registrationMfaMethod'>>): StepUp =>
  STEP_UP_ONE_FIELD
    ? { medium: 'mfa', high: 'deny', ...(p.registrationMfa === 'pick' && p.registrationMfaMethod ? { mediumMethod: p.registrationMfaMethod } : {}) }
    : (p.stepUp ?? DEFAULT_STEP_UP)

const methodName = (id: string | undefined): string | undefined =>
  id ? AUTH_METHODS.find((m) => m.id === id && m.active)?.name : undefined

/** What a level does, in the card's words: "Allow", "Ask for MFA", "Ask for MFA · Email OTP", "Deny". */
export function stepUpWords(s: StepUp, level: RiskLevel): string {
  if (level === 'low') return 'Allow'
  const action = level === 'high' ? s.high : s.medium
  if (action === 'deny') return STEP_UP_LABEL.deny
  const name = methodName(level === 'high' ? s.highMethod : s.mediumMethod)
  return name ? `${STEP_UP_LABEL.mfa} · ${name}` : STEP_UP_LABEL.mfa
}

/** The first Trusted device profile a rule's If names, or null. */
export function stepUpProfile(rule: Pick<Rule, 'when'>, profiles: readonly FingerprintProfile[]): FingerprintProfile | null {
  for (const c of leaves(rule.when)) {
    if (c.typeId !== 'fingerprint') continue
    for (const id of c.values) {
      const p = profiles.find((x) => x.id === id)
      if (p && p.mode === 'device') return p
    }
  }
  return null
}

/* "Edit in profile": the profiles page keeps its open profile in its own state, so the rule panel leaves the id here
   and the page takes it once as it mounts. */
let wantedProfile: string | null = null
export const openProfileNext = (id: string) => {
  wantedProfile = id
}
export function takeWantedProfile(): string | null {
  const id = wantedProfile
  wantedProfile = null
  return id
}

/* What the engine does when the backend gives no level. The owner's open question
   from the 0–100 ladder (27 Nov) was answered with "the middle band". */
export function levelWhenUnknown(): RiskLevel {
  // TODO(human): decide the level a sign-in gets when the backend sends no risk level.
  return 'medium'
}

/**
 * The decision once the profile's step-up has run. Low keeps the rule's own
 * decision; a Deny from either side wins; Ask for MFA makes an Allow a two-step one.
 */
export function stepUpDecision(s: StepUp, own: AccessDecision, level: RiskLevel): AccessDecision {
  if (own === 'deny' || level === 'low') return own
  const action = level === 'high' ? s.high : s.medium
  return action === 'deny' ? 'deny' : '2fa'
}
