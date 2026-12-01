import type { Brand } from '../../admin/seed3-custom'
import type { PageExtras } from './stores'

/* What the Proposed sign-in page editor checks beyond the brand's own fields. Kept out of branding-page.tsx so that
   file only exports components. */

export const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const LABEL_ERROR = 'Enter this label.'
const EXPIRY_ERROR = 'Enter a number from 1 to 30.'
const validExpiry = (days: number) => Number.isInteger(days) && days >= 1 && days <= 30

export type ProposedKey = 'senderName' | 'senderEmail' | 'appsHeader' | 'activationExpiry'

/* The own sender and own heading are needed only when the page uses its own, and the activation expiry only while
   activation email is on. */
export function proposedErrors(d: { brand: Brand; extras: PageExtras }): Partial<Record<ProposedKey, string>> {
  const { brand, extras } = d
  const out: Partial<Record<ProposedKey, string>> = {}
  if (!brand.isDefault && extras.senderMode === 'own') {
    if (!brand.senderName.trim()) out.senderName = 'Enter the sender name.'
    if (!MAIL.test(brand.senderEmail.trim())) out.senderEmail = 'Enter a valid email address.'
  }
  if (!brand.isDefault && extras.headingMode === 'own' && !brand.labels.appsHeader.trim()) out.appsHeader = LABEL_ERROR
  if (extras.onboarding.activationEmail && !validExpiry(extras.onboarding.activationExpiry)) out.activationExpiry = EXPIRY_ERROR
  return out
}

/** What a page saves. The expiry is checked only while activation email is on, so while it is off a value that is not a
    whole number from 1 to 30 (a field left empty) gives way to the last saved one rather than being saved as typed. */
export function extrasToSave(extras: PageExtras, saved: PageExtras): PageExtras {
  const o = extras.onboarding
  if (o.activationEmail || validExpiry(o.activationExpiry)) return extras
  return { ...extras, onboarding: { ...o, activationExpiry: saved.onboarding.activationExpiry } }
}
