import { DENY_ALERT_EVENTS, type DenyAlertEvent, type Rule } from './data'
import { ALERTS_SPLIT, isChallengeEvent } from './step-up-alerts'

/* -----------------------------------------------------------------------------
   Email alerts (rollout `emailAlerts`; owner, 4 Dec 2026): the live console's "Email Alerts and Custom Error Message"
   card (Configure Adaptive Policy), its fields in its order, set from a pop-up.

   THE POLICY'S, AND A RULE'S OWN. The policy holds one setup (`Policy.emailAlerts`), set from its ⋯ or from any rule
   while it is not set up yet, and every rule sends it (owner, 4 Dec 2026: "the whole policy carries the same
   configuration"). A rule can keep its own (`Rule.emailAlerts`, `custom: true`; owner, same day: "Keep rule
   override"). The deny message is not here: it stays on each Deny rule's own card.
   -------------------------------------------------------------------------- */

export interface EmailAlerts {
  /** Send email alerts to administrator. */
  admin: boolean
  /** Send email alerts to end users. */
  endUsers: boolean
  /** Send email alerts to additional administrators email(s); `addresses` under it. */
  moreAdmins: boolean
  /** Up to five, each linked to a customer admin. */
  addresses: string[]
  /** Send email alert to end user's alternate email. */
  altEmail: boolean
  /** Send email alerts when. */
  on: DenyAlertEvent[]
  /** On a rule: this rule's own, not the policy's. */
  custom?: true
}

export const MAX_ADDRESSES = 5

/** What the pop-up opens on before anything is set: as the console opens, both main recipients and every event. */
export const EMAIL_ALERTS_START: EmailAlerts = {
  admin: true,
  endUsers: true,
  moreAdmins: false,
  addresses: [],
  altEmail: false,
  on: DENY_ALERT_EVENTS.map((e) => e.id),
}

type Holder = Pick<Rule, 'id'> & { emailAlerts?: EmailAlerts }

/** What a rule sends: its own when it keeps one, the policy's otherwise; undefined while neither is set up. */
export function alertsOf(rule: Holder, policy: EmailAlerts | undefined): EmailAlerts | undefined {
  return rule.emailAlerts?.custom ? rule.emailAlerts : policy
}

const withoutCustom = ({ custom: _custom, ...a }: EmailAlerts): EmailAlerts => a

/** The policy's setup, as it is stored on the policy. */
export const asPolicy = (next: EmailAlerts): EmailAlerts => withoutCustom(next)

/** "Apply to this rule only". */
export const asCustom = (next: EmailAlerts): EmailAlerts => ({ ...withoutCustom(next), custom: true })

/** The events that can send: the device-count one goes to end users only, so it counts only while they get alerts. */
/** The events this pop-up asks: all five, or without the three challenge ones once they live on the Trusted device
 *  profile (step-up-alerts.ts `ALERTS_SPLIT`). */
export const POLICY_EVENTS = DENY_ALERT_EVENTS.filter((e) => !ALERTS_SPLIT || !isChallengeEvent(e.id))

export const eventsFor = (a: Pick<EmailAlerts, 'endUsers'>): DenyAlertEvent[] => POLICY_EVENTS.filter((e) => !e.endUsers || a.endUsers).map((e) => e.id)

/** The card's one line: who, then how many events. */
export function alertsLine(a: EmailAlerts): string {
  const who = [a.admin && 'Admins', a.endUsers && 'End users', a.moreAdmins && a.addresses.length > 0 && `${a.addresses.length} more ${a.addresses.length === 1 ? 'admin' : 'admins'}`].filter(Boolean) as string[]
  const can = eventsFor(a)
  const on = a.on.filter((e) => can.includes(e))
  if (!who.length || !on.length) return 'No email is sent'
  const events = on.length === can.length ? 'every event' : `${on.length} of ${can.length} events`
  return `${who.join(', ')} · ${events}`
}

/** Why the setup can't be saved, or null. */
export function alertsProblem(a: EmailAlerts, bad: readonly string[]): string | null {
  if (a.moreAdmins && a.addresses.length === 0) return 'Add at least one administrator email address.'
  if (a.addresses.length > MAX_ADDRESSES) return `Add up to ${MAX_ADDRESSES} email addresses.`
  if (bad.length) return `Check ${bad[0]}: it isn’t an email address.`
  return null
}
