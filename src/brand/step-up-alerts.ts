import type { DenyAlertEvent } from './data'
import { shows } from './rollout'

/* -----------------------------------------------------------------------------
   The challenge alerts on the Trusted device profile (rollout `alertsSplit`; owner, 4 Dec 2026: "these three options
   can go inside the trusted device profile under the step-up part").

   Three of the five "Send email alerts when" events are about the device's step-up challenge: completed and the device
   registered, completed but not registered, and failed. They move to the profile that asks that challenge, under its
   "Registration and step-up MFA method", and leave the policy's Email alerts pop-up, which keeps the two that are about
   the sign-in itself.
   -------------------------------------------------------------------------- */

export const ALERTS_SPLIT: boolean = shows('alertsSplit')

export const CHALLENGE_EVENTS = ['registered', 'unregistered', 'failed'] as const satisfies readonly DenyAlertEvent[]
/* What the profile lists: the three challenge alerts, then the device-count one, which is about the devices a
   person registers (owner, 7 Dec 2026: "can move to device profile as well"). It leaves the pop-up's End users. */
export const PROFILE_ALERT_EVENTS = [...CHALLENGE_EVENTS, 'deviceLimit'] as const satisfies readonly DenyAlertEvent[]
export type ChallengeEvent = (typeof PROFILE_ALERT_EVENTS)[number]

export const isChallengeEvent = (e: DenyAlertEvent): e is ChallengeEvent => (CHALLENGE_EVENTS as readonly DenyAlertEvent[]).includes(e)

/** What the profile sends: absent is all of them, as the console's card opens. */
export const stepUpAlertsOf = (p: { stepUpAlerts?: ChallengeEvent[] }): ChallengeEvent[] => p.stepUpAlerts ?? [...PROFILE_ALERT_EVENTS]
