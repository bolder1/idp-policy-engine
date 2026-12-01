import { useSyncExternalStore } from 'react'

/* The two-step settings shown in Proposed Authentication methods → General settings. Kept in memory for this load,
   like the prototype's other stores: nothing is written to storage. */

export interface ProposedAuth {
  forAdmins: boolean
  mobileIssuer: string
  deviceExpiryDays: string
  enforceSetupOnFirstSignIn: boolean
  passkeySignIn: boolean
}

export const PROPOSED_AUTH_SEED: ProposedAuth = {
  forAdmins: true,
  mobileIssuer: 'miniOrange',
  deviceExpiryDays: '90',
  enforceSetupOnFirstSignIn: false,
  passkeySignIn: false,
}

let current: ProposedAuth = PROPOSED_AUTH_SEED
const listeners = new Set<() => void>()

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const readProposedAuth = (): ProposedAuth => current

export function writeProposedAuth(next: ProposedAuth): void {
  current = next
  listeners.forEach((l) => l())
}

export function useProposedAuth(): [ProposedAuth, (next: ProposedAuth) => void] {
  const value = useSyncExternalStore(subscribe, readProposedAuth, () => PROPOSED_AUTH_SEED)
  return [value, writeProposedAuth]
}
