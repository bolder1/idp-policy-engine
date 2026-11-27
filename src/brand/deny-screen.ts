import { record } from './admin/collection'
import { DEFAULT_DENY_MESSAGE, TENANT_DENY_CONTACT, type Rule } from './data'
import { DENY_ACTION_SUGGESTION, denyReasonOfRule } from './screens/testing/deny-reason'

/* -----------------------------------------------------------------------------
   The deny screen: what a person sees when a rule refuses them (rollout `emailOnThen`, owner 27 Nov 2026: "rethink the
   deny message as well … add a preview … good visuals and functionalities").

   Research: Okta has one tenant-wide access-denied text with help links and no per-policy message; Entra shows a
   generic "You cannot access this right now"; Google's context-aware access adds a remediation step generated from the
   condition that failed. This keeps a message per rule, as the console always had, and adds:
   - a tenant DEFAULT that every Deny rule follows until it changes something ("Custom"), the way the emails work;
   - a next step SUGGESTED from why the rule denies (zone, device, risk, time, group), editable or switched off;
   - a preview of the screen itself.
   The reason and the Ref code stay off this screen (5 Oct 2026 ruling, kept by the owner on 27 Nov).
   -------------------------------------------------------------------------- */

export const DENY_HEADLINE_MAX = 60

export interface DenyScreenDefault {
  headline: string
  message: string
  contact: string
  /** Show the suggested next step on rules that set none. */
  nextStep: boolean
}

export const DEFAULT_DENY_SCREEN: DenyScreenDefault = {
  headline: 'You can’t sign in right now',
  message: DEFAULT_DENY_MESSAGE.replace('log in', 'sign in'),
  contact: TENANT_DENY_CONTACT,
  nextStep: true,
}

export const denyScreenDefault = record<DenyScreenDefault>(DEFAULT_DENY_SCREEN)

/** What a Deny rule shows, with the default filled in. */
export interface DenyScreen {
  headline: string
  message: string
  /** Absent: no next step on the screen. */
  nextStep?: string
  contact: string
  /** The step this rule's condition suggests, for "Use the suggestion". */
  suggested: string
  custom: boolean
}

export function denyScreenOf(rule: Rule, def: DenyScreenDefault): DenyScreen {
  const suggested = DENY_ACTION_SUGGESTION[denyReasonOfRule(rule)]
  const stepOff = rule.denyNextStep === false || (!def.nextStep && rule.denyAction === undefined)
  return {
    headline: rule.denyHeadline ?? def.headline,
    message: rule.denyMessage ?? def.message,
    nextStep: stepOff ? undefined : (rule.denyAction ?? suggested),
    contact: rule.denyContact ?? def.contact,
    suggested,
    custom: [rule.denyHeadline, rule.denyMessage, rule.denyAction, rule.denyContact, rule.denyNextStep].some((v) => v !== undefined),
  }
}

/** The rule's own screen fields, for "Apply to other rules". */
export const DENY_KEYS = ['denyHeadline', 'denyMessage', 'denyAction', 'denyContact', 'denyNextStep'] as const

export const denyFieldsOf = (r: Rule): Partial<Rule> => Object.fromEntries(DENY_KEYS.map((k) => [k, r[k]])) as Partial<Rule>

/** Back on the default: every screen field cleared. */
export const DENY_FOLLOW_DEFAULT: Partial<Rule> = Object.fromEntries(DENY_KEYS.map((k) => [k, undefined])) as Partial<Rule>

/** A field equal to the default's is not stored, so a rule edited back to the default follows it again. */
export function denyPatchFrom(screen: { headline: string; message: string; nextStep?: string; contact: string }, rule: Rule, def: DenyScreenDefault): Partial<Rule> {
  const suggested = DENY_ACTION_SUGGESTION[denyReasonOfRule(rule)]
  const stepOn = screen.nextStep !== undefined
  return {
    denyHeadline: screen.headline.trim() && screen.headline !== def.headline ? screen.headline : undefined,
    denyMessage: screen.message.trim() && screen.message !== def.message ? screen.message : undefined,
    denyContact: screen.contact.trim() && screen.contact !== def.contact ? screen.contact : undefined,
    /* The suggestion is not stored while the default shows it; with the default's step off, it has to be. */
    denyAction: stepOn && screen.nextStep!.trim() && (screen.nextStep !== suggested || !def.nextStep) ? screen.nextStep : undefined,
    denyNextStep: stepOn === def.nextStep ? undefined : stepOn ? undefined : false,
  }
}
