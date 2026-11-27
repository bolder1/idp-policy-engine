import { shows } from './rollout'
import { collection, record } from './admin/collection'
import {
  TENANT_DENY_CONTACT,
  type AccessDecision,
  type EmailAudience,
  type EmailDelivery,
  type EmailEvent,
  type Policy,
  type Rule,
  type RuleEmail,
} from './data'

/* -----------------------------------------------------------------------------
   Sign-in emails: what a rule sends on its result (rollout `emailOnThen`, 27 Nov 2026).

   ROUND 2 (owner, same evening: "a little bit too complex … the presets will be so good that they don't have to create
   another one … the admin can easily manage those"). Okta, Stripe, Clerk and Auth0 all keep a FIXED set of emails, one
   per kind, switched on or off and lightly edited, in one branded look. Nobody makes an admin create or pick templates.
   This keeps that and adds what they lack: the email is part of the rule's Then, a rule can say who gets it and when
   without writing anything, and admins can take a daily summary instead of a flood.

   THREE PIECES.
   - The emails: six, one per result (Allow, MFA challenge, Deny) and recipient (the person, administrators). Written
     in blocks (subject, headline, one intro line, a details card, one button), so they always look finished.
     A rule may use a VARIANT of one, written for it; the standard one stays for everybody else.
   - The default setup: who is emailed, which events of each result send, the admin addresses and how admins get it.
     A rule that switches Email on follows it, and changes when it changes.
   - The rule's email (`Rule.email`): only what it changes from the default ("Custom"), which it can push to other
     rules or make the new default.
   -------------------------------------------------------------------------- */

export const EMAIL_ON_THEN: boolean = shows('emailOnThen')

export type EmailOutcome = 'allow' | 'mfa' | 'deny'
export const OUTCOMES: readonly EmailOutcome[] = ['allow', 'mfa', 'deny']
export const outcomeOf = (d: AccessDecision): EmailOutcome => (d === 'deny' ? 'deny' : d === '2fa' ? 'mfa' : 'allow')

export const OUTCOME_LABEL: Record<EmailOutcome, string> = { allow: 'Allow', mfa: 'MFA challenge', deny: 'Deny' }
export const AUDIENCE_LABEL: Record<EmailAudience, string> = { user: 'The user', admins: 'Admins' }
export const DELIVERY_LABEL: Record<EmailDelivery, string> = { instant: 'Instant', daily: 'Daily summary' }

/* --- Events --------------------------------------------------------------- */

/* `label` is the admin's word; `said` is how an email says it. The MFA and device-limit words are the live console's. */
export const EMAIL_EVENTS: readonly { id: EmailEvent; outcome: EmailOutcome; label: string; said: string }[] = [
  { id: 'newDevice', outcome: 'allow', label: 'Sign-in from a new device or location', said: 'A sign-in from a new device or location' },
  { id: 'everySignIn', outcome: 'allow', label: 'Every sign-in', said: 'A sign-in' },
  { id: 'mfaFailed', outcome: 'mfa', label: 'Challenge failed', said: 'The second sign-in step failed' },
  { id: 'mfaRegistered', outcome: 'mfa', label: 'Challenge completed and device registered', said: 'A new device was registered' },
  { id: 'mfaNotRegistered', outcome: 'mfa', label: 'Challenge completed but device not registered', said: 'The second step passed on a device that was not registered' },
  { id: 'refused', outcome: 'deny', label: 'Every blocked sign-in', said: 'A sign-in was blocked' },
  { id: 'deviceLimit', outcome: 'deny', label: 'Number of device registrations exceeded allowed count', said: 'The device limit was reached' },
]
export const eventsOf = (o: EmailOutcome) => EMAIL_EVENTS.filter((e) => e.outcome === o)
export const eventLabel = (id: EmailEvent) => EMAIL_EVENTS.find((e) => e.id === id)?.label ?? id

/* --- What an email can show ----------------------------------------------- */

export type DetailField = 'app' | 'time' | 'device' | 'location' | 'ip' | 'reason' | 'policy' | 'rule' | 'ref'

/* The facts in the email's details card. The reason, the policy, the rule and the Ref code are admin only (5 Oct 2026,
   "denial reason is admin only"): the user's email cannot show them. */
export const DETAIL_FIELDS: readonly { id: DetailField; label: string; adminOnly?: true }[] = [
  { id: 'app', label: 'Application' },
  { id: 'time', label: 'Time' },
  { id: 'device', label: 'Device' },
  { id: 'location', label: 'Location' },
  { id: 'ip', label: 'IP address' },
  { id: 'reason', label: 'Reason', adminOnly: true },
  { id: 'policy', label: 'Policy', adminOnly: true },
  { id: 'rule', label: 'Rule', adminOnly: true },
  { id: 'ref', label: 'Ref code', adminOnly: true },
]
export const fieldsFor = (a: EmailAudience) => DETAIL_FIELDS.filter((f) => a === 'admins' || !f.adminOnly)

/* Words in braces fill from the sign-in: the only tags, and short enough to type. */
export const WORD_TAGS: readonly { tag: string; means: string }[] = [
  { tag: '{name}', means: 'First name' },
  { tag: '{user}', means: 'Username' },
  { tag: '{app}', means: 'Application' },
  { tag: '{event}', means: 'What happened' },
  { tag: '{time}', means: 'Time' },
]

/* A plain-text email has no details card, so its facts are words too. The admin-only ones cannot go in a user's email. */
export const FACT_WORDS: readonly { tag: string; means: string; field: DetailField; adminOnly?: true }[] = [
  { tag: '{device}', means: 'Device', field: 'device' },
  { tag: '{location}', means: 'Location', field: 'location' },
  { tag: '{ip}', means: 'IP address', field: 'ip' },
  { tag: '{reason}', means: 'Reason', field: 'reason', adminOnly: true },
  { tag: '{policy}', means: 'Policy', field: 'policy', adminOnly: true },
  { tag: '{rule}', means: 'Rule', field: 'rule', adminOnly: true },
  { tag: '{ref}', means: 'Ref code', field: 'ref', adminOnly: true },
]
export const plainWordsFor = (a: EmailAudience) => [...WORD_TAGS, ...FACT_WORDS.filter((w) => a === 'admins' || !w.adminOnly)]

/** Admin-only words in a user's plain email. */
export const forbiddenWords = (text: string, a: EmailAudience) =>
  a === 'admins' ? [] : FACT_WORDS.filter((w) => w.adminOnly && text.includes(w.tag)).map((w) => w.tag)

/** How every email looks: designed in blocks, or plain text as the console's own templates are. */
export type EmailLook = 'quiet' | 'secure' | 'plain'
/** The three looks, for the Look control (owner, 28 Nov 2026: "both, switchable"). */
export const LOOK_LABEL: Record<EmailLook, string> = { quiet: 'Quiet', secure: 'Security', plain: 'Plain text' }

/* --- The emails ----------------------------------------------------------- */

export interface EmailBlocks {
  subject: string
  headline: string
  intro: string
  fields: DetailField[]
  /** The one button: "This wasn't me" for the user, "Open sign-in activity" for admins. */
  button: boolean
}

export interface SignInEmail extends EmailBlocks {
  id: string
  outcome: EmailOutcome
  audience: EmailAudience
  name: string
  /** One of the six. Cannot be deleted; Reset to default puts `defaults` back. */
  standard?: true
  defaults?: EmailBlocks
  /** A variant: written for one or more rules, from the standard email of the same result and recipient. */
  variantOf?: string
  /** The plain-text message. ABSENT: written from the blocks (`plainTextOf`). */
  text?: string
}

/** The plain-text message: the admin's own, or the blocks written out, facts as "Label: {word}" lines. */
export function plainTextOf(e: Pick<SignInEmail, 'text' | 'headline' | 'intro' | 'fields' | 'audience'>): string {
  if (e.text !== undefined) return e.text
  const facts = shownFields(e)
    .map((f) => {
      const label = DETAIL_FIELDS.find((d) => d.id === f)!.label
      const word = f === 'app' ? '{app}' : f === 'time' ? '{time}' : FACT_WORDS.find((w) => w.field === f)!.tag
      return `${label}: ${word}`
    })
    .join('\n')
  return [e.headline, e.intro, facts, 'MO Identity'].filter((s) => s.trim()).join('\n\n')
}

export const SUBJECT_MAX = 120
export const HEADLINE_MAX = 80
export const INTRO_MAX = 400
export const BODY_MAX = 2000

export const buttonLabel = (o: EmailOutcome, a: EmailAudience) => (a === 'admins' ? 'Open sign-in activity' : o === 'deny' ? 'Get help' : 'This wasn’t me')

/* A status at the top of the email, so the kind is read before a word is. */
export const EMAIL_STATUS: Record<EmailOutcome, { label: string; tone: 'info' | 'notice' | 'negative' }> = {
  allow: { label: 'New sign-in', tone: 'info' },
  mfa: { label: 'Sign-in check', tone: 'notice' },
  deny: { label: 'Blocked', tone: 'negative' },
}

const standard = (outcome: EmailOutcome, audience: EmailAudience, name: string, blocks: EmailBlocks): SignInEmail => ({
  id: `se-${outcome}-${audience}`,
  outcome,
  audience,
  name,
  standard: true,
  defaults: blocks,
  ...blocks,
})

const USER_FIELDS: DetailField[] = ['app', 'time', 'device', 'location']
const ADMIN_FIELDS: DetailField[] = ['app', 'time', 'device', 'location', 'ip', 'policy', 'rule', 'ref']

/* Written to be sent untouched (owner: "the presets will be so good that they don't have to create another one"). */
const STANDARD: readonly SignInEmail[] = [
  standard('allow', 'user', 'New sign-in', {
    subject: 'New sign-in to {app}',
    headline: 'New sign-in to your account',
    intro: 'Hi {name}, you signed in to {app} from a device or place we have not seen before. If this was you, there is nothing to do.',
    fields: USER_FIELDS,
    button: true,
  }),
  standard('allow', 'admins', 'New sign-in alert', {
    subject: 'New sign-in: {user} on {app}',
    headline: '{event}',
    intro: '{user} signed in to {app}.',
    fields: ADMIN_FIELDS,
    button: true,
  }),
  standard('mfa', 'user', 'Sign-in check', {
    subject: 'Sign-in check on {app}',
    headline: '{event}',
    intro: 'Hi {name}, this happened while you were signing in to {app}. If it was not you, change your password.',
    fields: USER_FIELDS,
    button: true,
  }),
  standard('mfa', 'admins', 'Sign-in check alert', {
    subject: 'Sign-in check: {user} on {app}',
    headline: '{event}',
    intro: 'For {user} on {app}.',
    fields: ADMIN_FIELDS,
    button: true,
  }),
  standard('deny', 'user', 'Sign-in blocked', {
    subject: 'A sign-in to {app} was blocked',
    headline: 'We blocked a sign-in',
    intro: `Hi {name}, a sign-in to {app} was not allowed. If you need access, contact ${TENANT_DENY_CONTACT}. If this was not you, change your password.`,
    fields: USER_FIELDS,
    button: true,
  }),
  standard('deny', 'admins', 'Blocked sign-in alert', {
    subject: 'Sign-in blocked: {user} on {app}',
    headline: '{event}',
    intro: 'For {user} on {app}.',
    fields: ['app', 'reason', 'time', 'device', 'location', 'ip', 'policy', 'rule', 'ref'],
    button: true,
  }),
]

export const signInEmails = collection<SignInEmail>('se', STANDARD)
export const standardId = (o: EmailOutcome, a: EmailAudience) => `se-${o}-${a}`

/** The email a rule sends to `a`: its variant when it fits the result, else the result's standard one. */
export function emailFor(id: string | undefined, o: EmailOutcome, a: EmailAudience, all: readonly SignInEmail[]): SignInEmail {
  const own = id ? all.find((e) => e.id === id) : undefined
  if (own && own.outcome === o && own.audience === a) return own
  return all.find((e) => e.id === standardId(o, a)) ?? STANDARD.find((e) => e.id === standardId(o, a))!
}

/* --- The default setup ---------------------------------------------------- */

export interface EmailSetup {
  user: boolean
  admins: boolean
  /** Per result: the events that send. Never empty. */
  events: Record<EmailOutcome, EmailEvent[]>
  adminTo: string[]
  delivery: EmailDelivery
  /** Every email's look, tenant-wide. */
  look: EmailLook
}

export const DEFAULT_SETUP: EmailSetup = {
  user: true,
  admins: false,
  events: { allow: ['newDevice'], mfa: ['mfaFailed'], deny: ['refused'] },
  adminTo: [],
  delivery: 'instant',
  look: 'quiet',
}

export const emailSetup = record<EmailSetup>(DEFAULT_SETUP)

/* --- A rule's email ------------------------------------------------------- */

/** What a rule sends, as it reads with the default filled in. */
export interface EffectiveEmail {
  user: boolean
  admins: boolean
  events: EmailEvent[]
  adminTo: string[]
  delivery: EmailDelivery
  userEmail: SignInEmail
  adminEmail: SignInEmail
  /** The rule changes something the default sets. */
  custom: boolean
}

const SETUP_KEYS = ['user', 'admins', 'events', 'adminTo', 'delivery'] as const

/* The 23 Nov Deny card's fields, read as this shape so a rule that had alerts keeps them: its recipients, its address,
   and the device limit when ticked. Its MFA events could never fire on a Deny. */
function fromDenyAlerts(r: Rule): RuleEmail | undefined {
  if (r.decision !== 'deny' || !(r.denyAlertAdmins || r.denyAlertUsers)) return undefined
  const to = r.denyAlertEmail?.trim() ? [r.denyAlertEmail.trim()] : undefined
  return {
    user: !!r.denyAlertUsers,
    admins: !!r.denyAlertAdmins,
    adminTo: to,
    events: r.denyAlertOn?.includes('deviceLimit') ? ['refused', 'deviceLimit'] : undefined,
  }
}

/** The rule's own email as stored (or read across from the old Deny fields). Absent: the rule sends none. */
export const ruleEmailOf = (r: Rule): RuleEmail | undefined => r.email ?? fromDenyAlerts(r)

export function effectiveEmail(r: Rule, setup: EmailSetup, all: readonly SignInEmail[]): EffectiveEmail | undefined {
  const own = ruleEmailOf(r)
  if (!own) return undefined
  const o = outcomeOf(r.decision)
  const mine = eventsOf(o).map((e) => e.id)
  const events = (own.events ?? setup.events[o]).filter((e) => mine.includes(e))
  return {
    user: own.user ?? setup.user,
    admins: own.admins ?? setup.admins,
    events: events.length ? events : [mine[0]],
    adminTo: own.adminTo ?? setup.adminTo,
    delivery: own.delivery ?? setup.delivery,
    userEmail: emailFor(own.userEmail, o, 'user', all),
    adminEmail: emailFor(own.adminEmail, o, 'admins', all),
    custom: SETUP_KEYS.some((k) => own[k] !== undefined),
  }
}

/** The patch that stores `next`, clearing the old Deny fields it replaces. */
export const emailPatch = (next: RuleEmail | undefined): Partial<Rule> => ({
  email: next,
  denyAlertAdmins: undefined,
  denyAlertUsers: undefined,
  denyAlertEmail: undefined,
  denyAlertOn: undefined,
})

type SetupPatch = Partial<Pick<RuleEmail, (typeof SETUP_KEYS)[number]>>

/** Sets setup fields on the rule; a value equal to the default's is dropped, so the rule goes back to following it. */
export function withSetup(own: RuleEmail, patch: SetupPatch, setup: EmailSetup, o: EmailOutcome): RuleEmail {
  const next = { ...own } as Record<string, unknown>
  for (const [key, value] of Object.entries(patch)) {
    const def = key === 'events' ? setup.events[o] : setup[key as keyof EmailSetup]
    if (JSON.stringify(def) === JSON.stringify(value)) delete next[key]
    else next[key] = value
  }
  return next as RuleEmail
}

/** The rule back on the default: only its variants stay. */
export const followDefault = (own: RuleEmail): RuleEmail => ({ userEmail: own.userEmail, adminEmail: own.adminEmail })

/** The rule's setup as a new default: its result's events replace that result's; the rest is the rule's. */
export function asDefault(eff: EffectiveEmail, o: EmailOutcome, setup: EmailSetup): EmailSetup {
  return { ...setup, user: eff.user, admins: eff.admins, adminTo: eff.adminTo, delivery: eff.delivery, events: { ...setup.events, [o]: eff.events } }
}

/** The fields "Apply to other rules" carries. Events only reach a rule with the same result. */
export function setupToApply(own: RuleEmail): RuleEmail {
  const out: RuleEmail = {}
  for (const k of SETUP_KEYS) if (own[k] !== undefined) (out as Record<string, unknown>)[k] = own[k]
  return out
}

export function applyTo(target: Rule, setup: RuleEmail, fromOutcome: EmailOutcome): Rule {
  const own = ruleEmailOf(target) ?? {}
  const { events, ...rest } = setup
  const sameResult = outcomeOf(target.decision) === fromOutcome
  const next: RuleEmail = { ...own, ...rest, ...(sameResult && events ? { events } : {}) }
  return { ...target, ...emailPatch(next) }
}

/* --- Addresses ------------------------------------------------------------ */

export const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const splitAddresses = (s: string): string[] =>
  s
    .split(/[,;\s]+/)
    .map((a) => a.trim())
    .filter(Boolean)
export const badAddresses = (to: readonly string[]) => to.filter((a) => !EMAIL_SHAPE.test(a))

/* --- Who uses what -------------------------------------------------------- */

/** Every sign-in rule, live or in a saved draft, once per rule id. */
export function signInRules(policies: readonly Policy[]): { policy: Policy; rule: Rule }[] {
  const out: { policy: Policy; rule: Rule }[] = []
  for (const policy of policies) {
    if (policy.type === 'Session' || policy.provisional) continue
    const seen = new Set<string>()
    const draft = policy.pendingDraft
    const rules = [...(draft?.rules ?? policy.rules), ...(draft ? (draft.fallback ? [draft.fallback] : []) : policy.fallback ? [policy.fallback] : [])]
    for (const rule of rules) {
      if (seen.has(rule.id)) continue
      seen.add(rule.id)
      out.push({ policy, rule })
    }
  }
  return out
}

/** The rules that send this email. */
export function rulesSending(emailId: string, policies: readonly Policy[], setup: EmailSetup, all: readonly SignInEmail[]) {
  return signInRules(policies).filter(({ rule }) => {
    const e = effectiveEmail(rule, setup, all)
    return !!e && ((e.user && e.userEmail.id === emailId) || (e.admins && e.adminEmail.id === emailId))
  })
}

/** The rules that switched Email on and follow the default setup. */
export function rulesFollowing(policies: readonly Policy[], setup: EmailSetup, all: readonly SignInEmail[]) {
  return signInRules(policies).filter(({ rule }) => {
    const e = effectiveEmail(rule, setup, all)
    return !!e && !e.custom
  })
}

/* --- Filling an email ----------------------------------------------------- */

export interface EmailSample {
  person: { name: string; email: string }
  words: Record<string, string>
  facts: Record<DetailField, string>
}

const REASON: Record<EmailOutcome, string> = {
  allow: 'First sign-in from this device',
  mfa: 'The code entered did not match',
  deny: 'Signed in from outside the allowed zones',
}

/** One made-up sign-in, named after the rule and policy it is shown on. */
export function sampleFor(o: EmailOutcome, event?: EmailEvent, names?: { policy?: string; rule?: string }): EmailSample {
  const said = EMAIL_EVENTS.find((e) => e.id === event)?.said ?? eventsOf(o)[0].said
  return {
    person: { name: 'Ava Patel', email: 'ava.patel@acme.com' },
    words: {
      '{name}': 'Ava',
      '{user}': 'ava.patel',
      '{app}': 'Salesforce',
      '{event}': said,
      '{time}': '27 Nov 2026, 10:42',
      '{device}': 'Chrome on Windows 11',
      '{location}': 'Pune, India',
      '{ip}': '103.21.58.14',
      '{reason}': REASON[o],
      '{policy}': names?.policy || 'Sales apps',
      '{rule}': names?.rule || 'Outside the office',
      '{ref}': o === 'deny' ? 'DNY-4821' : o === 'mfa' ? 'MFA-2210' : 'SIG-7305',
    },
    facts: {
      app: 'Salesforce',
      time: '27 Nov 2026, 10:42 IST',
      device: 'Chrome on Windows 11',
      location: 'Pune, India',
      ip: '103.21.58.14',
      reason: REASON[o],
      policy: names?.policy || 'Sales apps',
      rule: names?.rule || 'Outside the office',
      ref: o === 'deny' ? 'DNY-4821' : o === 'mfa' ? 'MFA-2210' : 'SIG-7305',
    },
  }
}

/** A text split into plain runs and words in braces, so the preview can fill and mark them. */
export function wordRuns(text: string): { text: string; word?: string }[] {
  const out: { text: string; word?: string }[] = []
  let at = 0
  for (const m of text.matchAll(/\{[a-z]+\}/g)) {
    if (m.index! > at) out.push({ text: text.slice(at, m.index) })
    out.push({ text: m[0], word: m[0] })
    at = m.index! + m[0].length
  }
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}

export const fillWords = (text: string, s: EmailSample) => text.replace(/\{[a-z]+\}/g, (w) => s.words[w] ?? w)

/** A user's email never carries an admin-only fact, whatever was stored. */
export const shownFields = (e: Pick<SignInEmail, 'fields' | 'audience'>) => {
  const allowed = fieldsFor(e.audience).map((f) => f.id)
  return DETAIL_FIELDS.map((f) => f.id).filter((f) => e.fields.includes(f) && allowed.includes(f))
}
