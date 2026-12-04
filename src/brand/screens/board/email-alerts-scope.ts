import { createContext, useContext } from 'react'
import type { EmailAlerts } from '../../email-alerts'

/* What a rule's Email alerts card needs from the board (rollout `emailAlerts`): the policy's setting, undefined while
   it is not set up, and the save that writes it straight onto the policy. A rule's own goes through the rule's patch. */
export interface EmailAlertsScope {
  policy?: EmailAlerts
  savePolicy: (alerts: EmailAlerts) => void
}

export const EmailAlertsContext = createContext<EmailAlertsScope | null>(null)

export const useEmailAlertsScope = (): EmailAlertsScope | null => useContext(EmailAlertsContext)
