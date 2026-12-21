/* ---------------------------------------------------------------------------
   The model, kept as the current prototype has it.

   This is deliberately NOT the reworked engine from the other version. The
   brief for this pass is a brand and experience revamp with the existing
   functions left where they are, so the shape here mirrors what ships today:
   a policy contains ordered rules, rules are evaluated top to bottom, first
   match wins, and a pinned default rule catches the rest.
   --------------------------------------------------------------------------- */

/* Type only, as email-alerts.ts imports from here: no module cycle at run time. */
import type { EmailAlerts } from './email-alerts'
/* Type only, as saved-sign-ins.ts imports from here: no module cycle at run time. */
import type { DraftCheck } from './draft-checks'
import type { AppSetup } from './app-setup'
import type { PostAction, PostSetup } from './post-sign-in'
import type { RiskLadder } from './risk-ladder'
import { TESTER, TESTER_WITHHELD_CONDITIONS } from './tester'
import { SCHEDULE, SIGN_IN_TIME } from './schedule'
import { shows } from './rollout'

export type PolicyType = 'App Access' | 'Session' | 'Account Management'

/* Five statuses: Draft, Active, Monitoring, Inactive, and Always on for the
   system policy.

   Monitoring (report-only) is manager's scenario #6: the policy checks every
   sign-in and enforces nothing. It is a status rather than a setting on an
   Active policy, so every reader of `enforces` counts it as protecting nobody
   without having to learn a flag — the trap a `reportOnly` on 'active' would
   set for the list's Active filter, the footer count and Coverage. It was
   removed on 14 Sep 2026 and restored by the owner on 25 Sep 2026. */
/* `draft` is not `inactive`, and the difference is the whole reason it exists.

   Inactive is a DECISION: this policy was published and somebody has since
   switched it off, which is a state an auditor can ask about. Draft is the
   absence of one — nobody has said anything about it yet. Both are off, and
   collapsing them was costing the list its most useful sort: a tenant with
   nine policies could not tell the two they had deliberately parked from the
   four somebody had started and abandoned.

   It enforces nothing, and it gets that for free from `enforces` below rather
   than from a rule of its own — the predicate names the statuses that DO act,
   so a status that does not act needs no entry. */
export type PolicyStatus = 'draft' | 'active' | 'monitor' | 'inactive' | 'always-on'

/** Every status, in the order the console lists them. */
export const POLICY_STATUSES: readonly PolicyStatus[] = ['draft', 'active', 'monitor', 'inactive', 'always-on']

/** Decides real sign-ins. The question Coverage, conflicts and cover-counts ask. */
export const enforces = (p: { status: PolicyStatus }) =>
  p.status === 'active' || p.status === 'always-on'

/** Runs against real sign-ins: everything that enforces, and a monitoring
    policy, which checks every sign-in and decides none. */
export const evaluates = (p: { status: PolicyStatus }) => enforces(p) || p.status === 'monitor'

/* --- Ids and names -----------------------------------------------------------

   One way to mint an id and one way to name a copy, for every library object.

   Ids used to end in the collection's length (`z-dup-19`). A delete lowers the
   length, so the next create repeated an id that was still in the list, and one
   save or delete then hit both rows. `newId` checks what is taken instead. */

/** Lower-case, hyphenated, no leading or trailing hyphen. Empty when nothing is left. */
export function slugOf(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '')
}

/** An id that is not in `taken`: `prefix-slug`, then `prefix-slug-2`, `-3`… */
export function newId(prefix: string, taken: Iterable<string>, name = ''): string {
  const used = new Set(taken)
  const stem = [prefix, slugOf(name)].filter(Boolean).join('-') || 'item'
  if (!used.has(stem)) return stem
  for (let n = 2; ; n += 1) {
    const candidate = `${stem}-${n}`
    if (!used.has(candidate)) return candidate
  }
}

/** Case-insensitive, trimmed. `name` counts as taken when any of `others` has it. */
export function nameTaken(name: string, others: Iterable<string>): boolean {
  const key = name.trim().toLowerCase()
  if (!key) return false
  for (const o of others) if (o.trim().toLowerCase() === key) return true
  return false
}

/* A name for a copy that no other item has: "X (copy)", "X (copy 2)", …

   The base is trimmed so the whole name fits `max`, and an existing copy suffix
   is dropped first, so copying "X (copy)" gives "X (copy 2)" rather than
   "X (copy) (copy)". */
export function uniqueName(base: string, taken: Iterable<string>, max = 50): string {
  const others = [...taken]
  const root = base.trim().replace(/\s*\(copy(?: \d+)?\)$/i, '') || base.trim()
  for (let n = 1; ; n += 1) {
    const suffix = n === 1 ? ' (copy)' : ` (copy ${n})`
    const room = Math.max(1, max - suffix.length)
    const candidate = `${root.slice(0, room).trimEnd()}${suffix}`
    if (!nameTaken(candidate, others)) return candidate
  }
}

/* What the console calls "App Type", and it is NOT the protocol.

   The live page types its one row "Desktop" while naming it "Default API App",
   which does not parse as a protocol family — so this is a separate field and
   it deliberately does not track `protocol`. Slack, Zoom and Box are SAML and
   OIDC apps typed Desktop here.

   The vocabulary is borrowed rather than invented, and says so: `Desktop` is
   the only value ever observed on that page; the other two are lifted from the
   protocol filter on the add-application screen, which is a different control
   on a different page. Widen this union from that filter's list if a fixture
   needs more — never from imagination. */
export type AppType = 'SAML/WS-FED' | 'OAuth/OpenID' | 'Desktop'

export interface App {
  id: string
  name: string
  protocol: 'SAML' | 'OIDC'
  glyph: string
  tint: string
  type: AppType
  /* Pre-formatted, exactly as `Policy.lastModified` is two hundred lines down,
     and for the same reason: the console prints one shape, nothing here
     computes a second, so the fixture holds what the page shows.

     FABRICATED, and named as fabricated the way the `users` note is — there is
     no audit trail behind these timestamps. The FORMAT is real, taken from the
     live page ("Aug 14, 2026, 14:25:51"); the values are not. Sort on
     `lastUpdatedAt` below, never on array order or `Date.parse`. */
  lastUpdated: string
  /** The console's Description field (Basic). Absent until somebody writes one. */
  description?: string
  /* The console's App Secret (Basic): OIDC applications only, because a SAML
     application signs with a certificate, not a client secret. FABRICATED: 32
     made-up hex characters, never a real tenant's value. */
  secret?: string
  /* Basic's protocol fields, Advanced, Sign-in options and Attributes, as an
     application added from the catalogue holds them (app-setup.ts). Absent on
     the seed applications, which predate it: `setupOf` gives them made-up
     values, so their pages never read as unfinished. */
  setup?: AppSetup
  /** The catalogue entry it was added from (app-catalog.ts), when it was. */
  catalogId?: string
  /* When it was added (ms), set by `addApp`. An application added now has no
     sign-ins yet, so the modelled week of sign-in activity leaves it out. */
  addedAt?: number
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/* Now, in the one shape the console prints ("Oct 10, 2026, 17:05:09"), for
   whatever a save stamps: an application's Last updated, a group's Last
   modified. Local time, as the page reads it; `lastUpdatedAt` reads it back. */
export function consoleStamp(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${MONTHS[d.getMonth()]} ${two(d.getDate())}, ${d.getFullYear()}, ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
}

/* Milliseconds for an app's "Last updated", read from the one format the
   console prints ("Aug 14, 2026, 14:25:51"). A strict read rather than
   `Date.parse`, whose handling of that shape differs between engines. Anything
   that does not match sorts first, as 0. */
export function lastUpdatedAt(a: Pick<App, 'lastUpdated'>): number {
  const m = a.lastUpdated.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4}), (\d{2}):(\d{2}):(\d{2})$/)
  const month = m ? MONTHS.indexOf(m[1]) : -1
  if (!m || month < 0) return 0
  return Date.UTC(Number(m[3]), month, Number(m[2]), Number(m[4]), Number(m[5]), Number(m[6]))
}

export interface Group {
  id: string
  name: string
  memberCount: number
  /* The console's Created and Last modified, in its format ("Aug 14, 2026,
     14:25:51"). FABRICATED, like `App.lastUpdated`. Absent on a group the
     fixture never dated, and the group page then leaves the fact out. */
  created?: string
  lastModified?: string
}

// --- Conditions --------------------------------------------------------------

/* `Joiner` is deleted rather than renamed.

   There is no joiner in this model — the card IS the joiner. Keeping the name
   while changing the meaning is how half of ninety call sites get missed, so
   the type goes and every site that wanted one becomes a compile error. */

export interface ConditionType {
  id: string
  label: string
  group: string
  /** What the attribute is, in one plain line — under its name in the
      attribute dropdown. */
  hint: string
  operators: string[]
  /** Where the value comes from: a library object, a fixed list, a clock, typed. `number` is typed with `unit` after it. */
  valueKind: 'zone' | 'fingerprint' | 'hook' | 'group' | 'user' | 'list' | 'range' | 'time' | 'text' | 'number' | 'schedule'
  /** What a `number` counts, said after the field and the value: "hours", "records". */
  unit?: string
  /* Which policy type asks it (post-sign-in.ts, 13 Oct 2026). `post`: only a
     post sign-in policy's If offers it — the session, the device and network
     as they change in it, the event's own details. `sign-in`: only a sign-in
     policy's — the risk scores read when somebody signs in. Absent: both. */
  phase?: 'post' | 'sign-in'
  /* Its name on a post sign-in policy, where the one the catalogue gives it
     names the sign-in: "Sign-in hours" there is the time of the EVENT. */
  postLabel?: string
  postHint?: string
  options?: string[]
  /* The attribute names this condition offers, when its subject is a field
     rather than the type itself. `user-attr` has a list; `custom-attr` has
     none and takes what is typed. */
  keys?: readonly string[]
  /* In the catalogue, and NOT in the When list.

     `group` and `user` are not conditions any more. Who a rule applies to is
     `Rule.who`, a field of its own beside the WHEN (see `rule-who.ts`), and no
     picker offers these two. The rows stay only so a legacy condition that
     still names one reads with its real label, and the linter's PE150 can say
     "move people and groups to Who" instead of "unknown attribute". */
  who?: true
  /* Listed, described, and not addable.

     There is a standing argument in this codebase against placeholder controls
     — `WhatEditor` deleted a third "Coming soon" outcome tile on the grounds
     that "a promise is not a control". That argument holds for a control that
     competes for space with real ones. It does not hold here: the risk section
     has exactly one live attribute, and a section of one reads as finished. The
     greyed row is what says the shape is going to grow. */
  soon?: true
}

/* The components that remain, and the four that do not.

   This catalogue was twenty-four attributes in nine components. It is nine rows
   in four, and the cut is not a simplification — it is a rule about where a
   value is allowed to live.

   **A value that a library object already holds cannot be typed into a rule.**

   The old catalogue let you write `IP address is 203.0.113.0/24` directly onto
   a condition. It also let you save a Zone containing 203.0.113.0/24. Those are
   two places to say one thing, and they go stale independently: the use-case
   document's finding #12 is exactly this — inline value lists copied into every
   rule that needs them, drifting apart, with nothing able to tell you which
   rules meant the office. So `ip`, `country`, `state`, `city` and `coords` are
   gone, and a rule reaches the network and the map through a Zone or not at
   all.

   The same argument, the same shape, for the device: `device-type`, `mac`,
   `os`, `mdm`, `browser`, `device-count`, `device-reg` and `posture` are gone,
   and a rule reaches the device through a Device profile. That library exists
   to hold exactly these signals and to weigh them; a rule that tested `os is
   Windows` on the side was a second opinion about the same handset.

   What that costs, said plainly rather than buried: you can no longer write a
   one-off rule without first creating the library object it points at. That is
   the trade — one more step to author, one place to change, and a "used by"
   count that is true.

   Gone for a different reason, and worth naming separately: `user-type`,
   `user-role`, `auth-state` and `trust-age` are not consolidated anywhere and
   are simply not offered. Each was a fixed vocabulary this product does not
   own — a four-value role enum that no tenant can extend, an auth-state list
   nothing outside the simulator produces — and what replaces them is
   `custom-attr`, which asks the directory rather than guessing at its schema.

   `group-attr` goes for the same reason and a sharper one: a group's custom
   attributes were a second attribute system reachable from one condition, with
   no screen anywhere that defines one. */
export const CONDITION_GROUPS = ['Library', 'Time', 'Attributes', 'Risk', 'Group', 'User'] as const

/* The timezones a window can be read in.

   A short list, not the full IANA set. Every one of these is a zone a seeded
   policy actually names, and a 400-row picker for a setting most rules leave
   at the tenant default would be the largest control on the pane. Widen it
   from what a fixture needs, never from the tz database. */
export const TIMEZONES = [
  'Asia/Kolkata',
  'Europe/Berlin',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Australia/Sydney',
] as const

/* The directory fields a rule can ask about by name.

   These are the ones the sheet enumerates — email, username, designation, age,
   years of experience, team — plus the two the seeded scenarios reach for. They
   are a LIST because they exist on every user whether or not a tenant has
   configured anything; a key nobody has defined belongs in `custom-attr`, which
   takes a typed name. */
export const USER_ATTR_KEYS = [
  'email',
  'username',
  'designation',
  'department',
  'team',
  'age',
  'years_of_experience',
  'employment_type',
] as const

/* The attributes this tenant has defined for itself (seed). Listed by name in
   the attribute menu, under their own section, so a rule picks "Clearance" the
   way it picks "Email" — the category is a heading, never the key. */
export const CUSTOM_ATTR_KEYS = ['clearance', 'cost_center', 'region', 'contractor_agency'] as const

/** "years_of_experience" → "Years of experience". */
export const attrLabel = (key: string): string => {
  const s = key.replace(/_/g, ' ').trim()
  return s ? s[0].toUpperCase() + s.slice(1) : s
}

/* One attribute menu row stands for a type AND its key: `user-attr:email`.
   Split here, so every writer that takes a picked id can store both. */
export const splitPick = (id: string): { typeId: string; key?: string } => {
  const at = id.indexOf(':')
  return at < 0 ? { typeId: id } : { typeId: id.slice(0, at), key: id.slice(at + 1) || undefined }
}

export const CONDITION_CATALOGUE: ConditionType[] = [
  /* The only way to say anything about where a request came from.

     `scope` is what makes one condition enough for what used to be six. A zone
     is an AND of a network half and a geographic half, and the condition can
     name either half or both — so "in the office, by address" and "in the EU,
     by country" are the same attribute asked two ways, rather than an IP
     condition and a Country condition that can contradict each other. See
     `ZoneScope`. */
  { id: 'zone', label: 'Network zone', group: 'Library', hint: 'The IP, network or place a sign-in comes from', operators: ['in zone', 'not in zone'], valueKind: 'zone' },
  /* The only way to say anything about the device.

     "Matches", not "recognised by", and the word had to change with the scope.
     A profile used to mean one thing — is this the same handset as last time —
     and `recognised by` was exactly right for it. A profile now also carries
     the OS, the browser, MDM enrolment and the posture checks, because those
     conditions no longer exist on their own. So the question is whether the
     device matches the profile as written, which is wider than recognition and
     is what the word now says. */
  { id: 'fingerprint', label: 'Device profile', group: 'Library', hint: 'The device’s OS, browser and health checks', operators: ['matches', 'does not match'], valueKind: 'fingerprint' },
  /* Third of the three library references, and the reason the Hooks screen is
     wired to anything at all.

     It was cut and is back. The argument for cutting it was that nothing else
     in the shrunken catalogue could reach a hook, so the library read as
     configuration nothing consults — which was true, and the answer is the
     condition rather than the deletion. Same shape as the two above it: the
     rule names an object from a library and the endpoint, the timeout and the
     failure mode live there, so rotating a URL is one edit rather than an audit
     of every policy in the tenant.

     `single` in `valueSource`, and that is deliberate: `diagnostics` reads
     `values[0]` to check the endpoint still exists, and a rule consulting two
     services would have to say what happens when they disagree. */
  { id: 'webhook', label: 'External hook', group: 'Library', hint: 'A yes or no from your own endpoint', operators: ['returns true', 'returns false'], valueKind: 'hook' },
  { id: 'time', label: 'Sign-in hours', group: 'Time', hint: 'The time of the sign-in, in a set timezone', operators: ['between', 'not between'], valueKind: 'time', postLabel: 'Event hours', postHint: 'The time of the event, in a set timezone' },
  /* Separate from the window, because they answer different questions and get
     asked separately: "office hours" is a time, "not at the weekend" is a day,
     and a rule usually wants one or the other rather than a single control that
     means both. The parameter sheet lists them as two rows for the same
     reason. */
  { id: 'day', label: 'Sign-in days', group: 'Time', hint: 'The weekday of the sign-in', operators: ['is', 'is not'], valueKind: 'list', options: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], postLabel: 'Event days', postHint: 'The weekday of the event' },
  /* The two above as one (schedule.ts, 24 Nov 2026): each day's hours and the time zone they are read in. The menu
     offers it in their place on the Design line only (`WHEN_CONDITIONS`), so the argument above still holds for the
     lines that keep the pair. */
  { id: 'schedule', label: 'Sign-in time', group: 'Time', hint: 'The day and time of the sign-in, in a set time zone', operators: ['within', 'outside'], valueKind: 'schedule', postLabel: 'Event time', postHint: 'The day and time of the event, in a set time zone' },
  /* --- The two attribute conditions, and why there are two -------------------

     The sheet lists both: "Custom user attributes", with the comparison types
     it supports (equality, greater or less than, contains, date range,
     boolean), and "Custom Attributes", whose note enumerates the user fields —
     email, username, designation, age, years of experience, team.

     So they are split by whether the tenant had to define the attribute.
     `user-attr` offers the fields every directory has, as a list, and cannot
     be misspelled. `custom-attr` takes a name the tenant invented, typed, with
     the same operators — because a list cannot contain a key this product has
     never heard of.

     Both carry `key`, which is the field this model did not have and the reason
     the seeded scenarios were writing `employment_type=FTE` into the VALUE. */
  { id: 'user-attr', label: 'User attribute', group: 'Attributes', hint: 'A directory field, like department or team', operators: ['is', 'is not', 'contains', 'above', 'below'], valueKind: 'text', keys: [...USER_ATTR_KEYS] },
  { id: 'custom-attr', label: 'Custom attribute', group: 'Attributes', hint: 'A user field your organization defines', operators: ['is', 'is not', 'contains', 'above', 'below'], valueKind: 'text', keys: [...CUSTOM_ATTR_KEYS] },
  /* One risk attribute, and it is the one this console actually computes.

     The id is historical and the label is not: `device-risk` is the score the
     Risk signals screen derives from the signals a tenant collects and how it
     weighs them, handed to the evaluator on the env as `riskScale`. Keeping it
     is what keeps that screen reachable — a weighting page no condition can
     read is configuration nothing consults. */
  /* Sign-in only, with ML risk below: both are read once, as somebody signs
     in. A post sign-in policy asks User risk and Risk detection instead, which
     change during the session. */
  { id: 'device-risk', label: 'Device risk score', group: 'Risk', hint: 'How risky the device looks, from its signals', operators: ['above', 'below'], valueKind: 'range', phase: 'sign-in' },
  /* Not built. Listed because the risk section is going to have two rows and
     saying so now is cheaper than explaining a new one later.

     `evalCond` still has a working case for it, deliberately. If this becomes
     real it is a flag flip, not a re-implementation — and a coming-soon row
     that would return "undecided" the day it shipped is worse than no row. */
  { id: 'ml-risk', label: 'ML risk score', group: 'Risk', hint: 'A risk level predicted by machine learning', operators: ['is', 'is not'], valueKind: 'list', options: ['Low', 'Medium', 'High'], soon: true, phase: 'sign-in' },
  /* --- A post sign-in policy's own (post-sign-in.ts, 13 Oct 2026) ----------

     Asked of an event during the session, so only a post sign-in policy's If
     offers them (`phase: 'post'`). Four families: the session itself, the
     device and the network as they change in it, the risk raised about the
     person, and the event's own details — which only events that carry them
     can answer (`EventDetail` in post-sign-in.ts). A number is typed, with
     what it counts after it; a list is ticked. The ones a sign-in policy has
     too — Network zone, Device profile, External hook, the time and day,
     user and custom attributes — are the entries above, and Who is the
     rule's own. */
  { id: 'session-age', label: 'Session age', group: 'Session', hint: 'How long since the person signed in', operators: ['above', 'below'], valueKind: 'number', unit: 'hours', phase: 'post' },
  { id: 'idle-time', label: 'Idle time', group: 'Session', hint: 'How long the session has had no activity', operators: ['above', 'below'], valueKind: 'number', unit: 'minutes', phase: 'post' },
  { id: 'mfa-age', label: 'Time since last second factor', group: 'Session', hint: 'How long since a second factor was passed', operators: ['above', 'below'], valueKind: 'number', unit: 'minutes', phase: 'post' },
  { id: 'device-compliance', label: 'Device compliance', group: 'Device', hint: 'The device’s compliance, as last reported', operators: ['is', 'is not'], valueKind: 'list', options: ['Compliant', 'Not compliant'], phase: 'post' },
  { id: 'device-managed', label: 'Managed device', group: 'Device', hint: 'Whether the device is under management', operators: ['is', 'is not'], valueKind: 'list', options: ['Managed', 'Not managed'], phase: 'post' },
  { id: 'device-changed', label: 'Device changed in the session', group: 'Device', hint: 'Another device is using the session', operators: ['is', 'is not'], valueKind: 'list', options: ['Yes', 'No'], phase: 'post' },
  { id: 'ip-changed', label: 'IP changed in the session', group: 'Network', hint: 'The session moved to another IP address', operators: ['is', 'is not'], valueKind: 'list', options: ['Any new IP', 'New IP outside the zones'], phase: 'post' },
  { id: 'impossible-travel', label: 'Impossible travel', group: 'Network', hint: 'Two places too far apart for the time between', operators: ['is', 'is not'], valueKind: 'list', options: ['Yes', 'No'], phase: 'post' },
  { id: 'anonymous', label: 'Anonymous network', group: 'Network', hint: 'Tor, a VPN, a proxy or a data centre', operators: ['is', 'is not'], valueKind: 'list', options: ['Tor', 'VPN', 'Proxy', 'Data centre'], phase: 'post' },
  { id: 'user-risk', label: 'User risk', group: 'Risk', hint: 'The person’s risk level, as last assessed', operators: ['is', 'is not'], valueKind: 'list', options: ['Low', 'Medium', 'High'], phase: 'post' },
  { id: 'risk-detection', label: 'Risk detection', group: 'Risk', hint: 'A risk finding raised in the session', operators: ['is', 'is not'], valueKind: 'list', options: ['Breached credential', 'Brute force', 'Suspicious app access'], phase: 'post' },
  { id: 'records', label: 'Record count', group: 'Event', hint: 'How many records the event touches', operators: ['above', 'below'], valueKind: 'number', unit: 'records', phase: 'post' },
  { id: 'label', label: 'File label', group: 'Event', hint: 'The sensitivity label on the file', operators: ['is', 'is not'], valueKind: 'list', options: ['Public', 'Internal', 'Confidential', 'Restricted'], phase: 'post' },
  { id: 'destination', label: 'Destination', group: 'Event', hint: 'Whether the data stays inside the organization', operators: ['is', 'is not'], valueKind: 'list', options: ['External', 'Internal'], phase: 'post' },
  { id: 'amount', label: 'Amount', group: 'Event', hint: 'The amount of money the event changes', operators: ['above', 'below'], valueKind: 'number', unit: 'USD', phase: 'post' },
  { id: 'volume', label: 'Volume', group: 'Event', hint: 'How many of these events, in 10 minutes', operators: ['above', 'below'], valueKind: 'number', unit: 'in 10 minutes', phase: 'post' },
  /* Legacy only: never offered, never written. See `who` above and `Rule.who`. */
  { id: 'group', label: 'Group Membership', group: 'Group', hint: "Match by the user's group", operators: ['in', 'not in'], valueKind: 'group', who: true },
  { id: 'user', label: 'Specific people', group: 'User', hint: 'Match named individuals from the directory', operators: ['is', 'is not'], valueKind: 'user', who: true },
]

/* What the When list offers: everything that is not the Who step's, in
   catalogue order.

   Catalogue order, and no lead order any more. `CONDITION_ORDER` named seven
   attributes that answered "who is this for, and where from" and floated them
   above the taxonomy, because the taxonomy scattered them across five
   components in a list of twenty-four. Four rows do not scatter. The order
   below is the order they are read in — where from, when, on what, how risky —
   and it is short enough to be the whole answer. */
/* A sign-in policy's: the post sign-in conditions are never offered on one
   (and the trail builder, which only builds sign-in policies, reads this). */
/* Sign-in time in place of Sign-in hours and Sign-in days on the Design line, and never elsewhere (schedule.ts). */
const timeOffered = (id: string) => (SIGN_IN_TIME ? id !== 'time' && id !== 'day' : id !== SCHEDULE)

export const WHEN_CONDITIONS = CONDITION_CATALOGUE.filter(
  (c) => !c.who && c.phase !== 'post' && !(TESTER && TESTER_WITHHELD_CONDITIONS.includes(c.id)) && timeOffered(c.id),
)

/* A post sign-in policy's If (post-sign-in.ts, 13 Oct 2026): its own
   conditions and the shared ones, never the sign-in-only risk scores. */
export const POST_WHEN_CONDITIONS = CONDITION_CATALOGUE.filter((c) => !c.who && c.phase !== 'sign-in' && timeOffered(c.id))

/** What a rule's If offers, by the type of policy it is in. */
export const whenConditionsFor = (post: boolean): ConditionType[] => (post ? POST_WHEN_CONDITIONS : WHEN_CONDITIONS)

/** An attribute's name where it is asked: its post sign-in name on a post sign-in policy, when it has one. */
export const typeLabel = (t: Pick<ConditionType, 'label' | 'postLabel'>, post = false): string => (post && t.postLabel) || t.label

/** Addable right now. `soon` rows are drawn from `WHEN_CONDITIONS` and refused. */
export const isOfferable = (c: ConditionType) => !c.who && !c.soon

/* What an id that is not in the catalogue resolves to.

   The fallback used to be `CONDITION_CATALOGUE[0]`, and for as long as [0] was
   `IP address` that was merely untidy. It is `zone` now, and untidy became
   dangerous: `evalCond` switched on the RESOLVED type, so a condition naming a
   deleted attribute did not reach the arm that says "this simulation does not
   model that" — it entered `case 'zone'`, looked its value up in the zone
   pools, found nothing, and returned FAIL with the sentence "this sign-in is in
   another zone". A wrong verdict with a confident explanation, in the trace, in
   the gauntlet grade, in the impact sweep and on the card.

   A sentinel with no operators and no options instead. Nothing can be authored
   against it, `evalCond` reaches its honest default, and the label says what
   the row is. `unknown` is not a pass, so a rule holding one goes quiet rather
   than silently widening. */
export const UNKNOWN_CONDITION: ConditionType = {
  id: 'unknown',
  label: 'Unknown attribute',
  group: 'Unknown',
  hint: 'This attribute is no longer in the catalogue. Replace or remove the condition.',
  operators: [],
  valueKind: 'list',
  options: [],
}

/** What a condition is called on screen: an attribute by its own name
    ("Email"), everything else by its type ("Network zone"). */
export function conditionName(c: { typeId: string; key?: string }, post = false): string {
  const t = conditionType(c.typeId)
  return t.keys?.length && c.key ? attrLabel(c.key) : typeLabel(t, post)
}

export function conditionType(id: string): ConditionType {
  const typeId = splitPick(id).typeId
  return CONDITION_CATALOGUE.find((c) => c.id === typeId) ?? UNKNOWN_CONDITION
}

/* Which half of a zone a condition tests.

   A zone has two sections and they are ANDed — the network half (addresses,
   CIDR blocks, ASNs) and the geographic half (countries, states, cities,
   ranges around a city). "Reliance Jio · India" is inside neither alone. So a rule that says
   "in zone X" has always had a third thing to say that it could not: whether it
   means the whole zone, or only where the request came from on the network, or
   only where it came from on the map.

   `undefined` is BOTH, and that is the only correct default: a zone means the
   conjunction of its halves, so a condition that says nothing extra must mean
   the zone as written. Absent rather than a stored `'both'` because every dirty
   check in this app is a `JSON.stringify` comparison — materialising the
   default would light the save bar on every rule anybody opened. */
export type ZoneScope = 'ip' | 'location'

/* The choice's own words, under a "Match on" label (21 Sep 2026). They were
   "IP networks only" and "Locations only" — word for word what the zone rows in
   the same menu said about each zone's CONTENTS ("Office Network · IP networks
   only"), so a setting of the condition read as one more zone in the list. */
export const ZONE_SCOPE_LABEL: Record<'both' | ZoneScope, string> = {
  both: 'Both',
  ip: 'IP',
  location: 'Location',
}

/** Which half of one named zone a condition tests. No entry is both. */
export const zoneScopeOf = (c: Pick<Condition, 'scopes'>, zoneId: string): 'both' | ZoneScope => c.scopes?.[zoneId] ?? 'both'

/* The condition without scope entries for zones it no longer names, and
   without the map at all once it is empty — so a zone unticked and re-ticked,
   or narrowed and widened again, leaves the condition byte-identical to one
   that was never touched (every dirty check here is a `JSON.stringify`). */
export function pruneScopes<C extends Condition>(c: C): C {
  if (!c.scopes) return c
  const kept = Object.entries(c.scopes).filter(([id]) => c.values.includes(id))
  const next = { ...c }
  if (kept.length === 0) delete next.scopes
  else next.scopes = Object.fromEntries(kept)
  return next
}

/** A single predicate. `values: []` means UNSET — a first-class, diagnosable state. */
export interface Condition {
  id: string
  typeId: string
  operator: string
  values: string[]
  /* Device profile only (risk-level.ts, rollout `profileRisk`, 26 Nov 2026): per chosen profile, the risk level the
     device's risk score must also fall in when that profile is the one matched — Low below 40, Medium 40 to 69, High 70
     and up. A profile with no entry is any risk: the profile alone. Per profile since the owner's "multiple risk levels
     for multiple device profiles", the same day. */
  risks?: Record<string, 'low' | 'medium' | 'high'>
  /* Which half of EACH named zone to test, by zone id. Zone conditions only; a
     zone with no entry is tested whole (both halves), and so is a condition
     with no map at all.

     Per zone since 22 Sep 2026 (owner: "we select multiple network zones and
     have only one Match on option — I want an individual Match on for each
     one"). It was one `scope` for the whole condition, so "Office Network or
     Reliance Jio · India, by location" had to ask the same half of both — and
     most zones only HAVE one half, so a location answer on a condition that
     also named an IP-only zone quietly made that zone unmatchable.

     It lives on the CONDITION rather than on the zone because it is a property
     of this rule's question, not of the zone: the same "Reliance Jio · India"
     is asked about as a network by one rule and as a place by another, and
     storing the answer on the zone would make one rule's narrowing silently
     rewrite the other's. Read it through `zoneScopeOf`; write it through
     `when-ops.setScope`. An entry for a zone the condition no longer names is
     dead and is pruned on write (`pruneScopes`). */
  scopes?: Record<string, ZoneScope>
  /* WHICH attribute this condition is about.

     `user-attr` and `custom-attr` are the only conditions whose subject is not
     fixed by the type: "User attribute is X" is not a question until you say
     which attribute. The seed used to smuggle the name into the value as
     `employment_type=FTE`, which is a convention no reader parses and no
     validator checks — the gap register calls it out as 22-G1.

     Absent, not empty, when unset, so a condition nobody has finished is
     `values: []` and `key: undefined` rather than a pair of empty strings that
     a dirty check reads as an edit. */
  key?: string
  /* The zone the WINDOW is read in. `time` only; absent = the tenant's own.

     The parameter sheet says "Time (including timezone)" and every seeded
     business-hours rule carries a comment saying the timezone was dropped —
     nine of them, because `time` was documented as "a window in the tenant's
     timezone", one setting for the whole tenant. A global operations policy
     with an India rule, a Germany rule and a US rule cannot mean one zone. */
  tz?: string
}

/* An AND-set, and the unit of grouping.

   Never empty: removing the last condition removes the card. That invariant is
   what makes `cards.length === 1` a sound test for "this rule is one unbroken
   run of ANDs", which is the sentence the whole linter is built on. */
/* How a run of things is joined. Two levels carry one, and both default to
   what the model meant before they existed — a card is an AND-run, and cards
   are alternatives — so every seeded rule keeps its exact meaning and nothing
   written against the old shape has to change. */
export type Joiner = 'and' | 'or'

export interface ConditionCard {
  id: string
  /** The author's name for this alternative — "Corp laptops". Optional. */
  label?: string
  /** How THIS card's own conditions are joined. Defaults to 'and'. */
  join?: Joiner
  /* Whether the AUTHOR made this a group, as opposed to it merely being a
     second alternative the model happens to hold.

     Presentation only — nothing in the evaluator, the linter or the simulator
     reads it, and a rule means exactly the same thing with it set or unset.
     It exists because the two states look identical in the model and are not
     the same thing to the person who wrote the rule: conditions typed one after
     another are independent, and a group is a bracket somebody asked for. Drawn
     without this, adding a group put a frame around the conditions that were
     already there, which is precisely the thing they had not done. */
  grouped?: boolean
  conditions: Condition[]
}

/* A rule's WHEN: a disjunction of cards, exactly two levels, forever.

     match ⟺ cards.length === 0 || cards.some(k => k.conditions.every(pass))

   `cards: []` is the catch-all. It replaces every `conditions.length === 0`
   test the codebase used to make. See predicate.ts for the reasoning. */
export interface Predicate {
  cards: ConditionCard[]
  /** How the cards are joined to each other. Defaults to 'or'. */
  join?: Joiner
}

// --- Rules -------------------------------------------------------------------

/* Four dispositions, and the fourth is not about factors.

   Three of them answer "how much proof": the first factor alone, a second
   factor as well, or nothing that gets anybody in. `warn` answers a different
   question. The sign-in is allowed on the first factor AND the event is
   raised, so somebody sees it — which is the only honest outcome for a device
   that is out of compliance without being dangerous. An estate a month past
   its OS floor is the case that asks for it: too far behind to ignore, not far
   enough to lock a person out of their own inbox over, and the answer the
   product has been giving until now was to pick one of those two anyway.

   A peer of the other three rather than a flag beside them, and that is a
   trade worth stating. As a peer it is mutually exclusive with them, so
   "verify AND raise" cannot be written — a rule either steps up or flags, not
   both. As a flag it could combine, but then every surface that reads a
   decision would have to read two fields to know what a rule does, and the
   thing an administrator picks would stop being one choice. One choice, and
   the combination is the cost. */
/* Two answers and a count of steps, and `warn` is no longer one of them.

   `'warn'` meant "let them in on one factor and raise the attempt for review".
   It was argued from a real case — a client version floor is a rollout control,
   and locking an on-call engineer out of the monitoring console at 3am because
   their handset has not taken an app update is the wrong answer — but it was a
   third peer on a question that only has two: whether somebody gets in.
   Everything that made it different from a plain allow happens AFTER the
   sign-in succeeds, which is reporting, not access control.

   The console this prototype is modelled on decides allow or deny, and the six
   seeded rules that flagged now allow. The two policies whose names promised
   the third answer are renamed rather than left over-promising.

   Removed from the type rather than deprecated, so the twelve `Record<
   AccessDecision, …>` maps that had to carry a `warn` arm stop carrying one and
   the compiler finds anything that still expects it. */
export type AccessDecision = 'deny' | '1fa' | '2fa'

/* Design only (rollout `factorWords`, owner 7 Dec 2026): First factor / Multifactor, never "1 factor". */
export const DECISION_LABEL: Record<AccessDecision, string> = {
  deny: 'Deny',
  '1fa': shows('factorWords') ? 'First factor' : '1 factor',
  '2fa': shows('factorWords') ? 'Multifactor' : '2 factors',
}

/** What a denied user sees when the rule sets no message of its own. */
/** Says sign in, not log in (rollout `denySignInCopy`; owner, 21 Dec 2026: "fix the log in copy too"). */
export const DEFAULT_DENY_MESSAGE = shows('denySignInCopy')
  ? 'You are not permitted to sign in. Please contact your administrator.'
  : 'You are not permitted to log in. Please contact your administrator.'
/** The events a Deny rule can email about, in the console's order (owner, 23 Nov 2026). */
export type DenyAlertEvent = 'unknown' | 'registered' | 'unregistered' | 'failed' | 'deviceLimit'
/* `endUsers`: offered only while end users are picked, last in the list (owner, 23 Nov 2026: "For End user add one
   last in the row"). Unpicking end users drops it from the rule. */
export const DENY_ALERT_EVENTS: readonly { id: DenyAlertEvent; label: string; endUsers?: true }[] = [
  { id: 'unknown', label: 'Users sign in from unknown IP addresses, devices, locations or outside the allowed time' },
  { id: 'registered', label: 'Challenge completed and device registered' },
  { id: 'unregistered', label: 'Challenge completed but device not registered' },
  { id: 'failed', label: 'Challenge failed' },
  { id: 'deviceLimit', label: 'Number of device registrations exceeded allowed count', endUsers: true },
]
/** A rule's email alerts as one comparable string, for the review lists. Absent and off read the same. */
export function denyAlertKey(r: Pick<Rule, 'denyAlertAdmins' | 'denyAlertUsers' | 'denyAlertEmail' | 'denyAlertOn'> & { email?: RuleEmail }): string {
  const on = DENY_ALERT_EVENTS.filter((e) => r.denyAlertOn?.includes(e.id)).map((e) => e.id)
  return [r.denyAlertAdmins ? 'a' : '', r.denyAlertUsers ? 'u' : '', (r.denyAlertEmail ?? '').trim(), on.join(','), r.email ? JSON.stringify(r.email) : ''].join('|')
}

/* --- An email on a rule's result (policy-email.ts has the templates, the events and the defaults) --- */

/** What happened that the email is about. Each belongs to one result of the rule (policy-email.ts `EMAIL_EVENTS`). */
export type EmailEvent = 'newDevice' | 'everySignIn' | 'mfaFailed' | 'mfaRegistered' | 'mfaNotRegistered' | 'refused' | 'deviceLimit'
/** Who an email is written for. The person signing in never sees the reason or the Ref code. */
export type EmailAudience = 'user' | 'admins'
/** How administrators get their emails: one per event, or one summary a day. */
export type EmailDelivery = 'instant' | 'daily'

/* A rule's email (policy-email.ts). Present means the rule emails; every field ABSENT means "as the default setup", so a
   rule that only switched Email on follows the tenant's default and changes with it. A field set is the rule's own
   ("Custom"). `userEmail` / `adminEmail` name a variant written for this rule; absent, the result's standard email. */
export interface RuleEmail {
  user?: boolean
  admins?: boolean
  /** The events of this rule's result that send. */
  events?: EmailEvent[]
  /** Administrator addresses. Empty means the main administrator. */
  adminTo?: string[]
  delivery?: EmailDelivery
  userEmail?: string
  adminEmail?: string
}
/** The longest deny message the console accepts. */
export const DENY_MESSAGE_MAX = 200
/** The longest next step or contact a rule adds to its deny message (docs/specs/DENIAL-REASONS.md). */
export const DENY_EXTRA_MAX = 120
/** Who a refused user is told to ask when the rule names no one: the tenant's default contact (DENIAL-REASONS.md). One place until a tenant setting holds it. */
export const TENANT_DENY_CONTACT = 'IT help desk'

/** Temporary access on a rule: it holds up to and including `until` (YYYY-MM-DD). */
export interface TempAccess {
  until: string
  reason: string
  by: string
}

/** A rule whose temporary access has run out as of the sign-in's date — read with or without a time (sign-in-facts.ts), since a grant ends on a day. A sign-in with no date stated is never past it. */
export const ruleExpired = (rule: Pick<Rule, 'tempAccess'>, date: string | undefined): boolean => !!rule.tempAccess && !!date && date > rule.tempAccess.until

export interface Rule {
  id: string
  name: string
  /* `description` has gone from a rule.

     It was an optional sentence under the name - "what is this for? a
     regulator, an incident, an audit finding" - and it earned its place while
     the panel had room for it. It does not now: the panel asks two questions,
     and the note was the largest control above both of them, present on every
     rule and filled on almost none.

     The rationale it carried has a better home than a free-text box nobody
     fills: the rule's NAME, which every surface already prints. */
  enabled: boolean
  /* The audience used to live here, as `appliesTo: string[]`.

     It has moved to the policy. Audience is a standing fact about who a policy
     governs, not a per-rule predicate — the shipping product agrees, binding an
     application to a user group one level above the adaptive policy — and
     holding it per rule let a policy build "rule 1 covers Finance, rule 2
     covers everyone", which reads as a scoped policy and is not one.

     Narrowing INSIDE a policy is `who` below: the groups and people this rule
     applies to, inside the policy's audience. It is not a condition and never
     sits in a card, so the If cards only describe the sign-in. */
  /* Who this rule applies to. ABSENT means everyone the policy governs.

     ANDed with the whole WHEN: a sign-in matches when the person is covered
     AND the predicate holds. Groups and people are a union; the exceptions
     subtract. Always stored normalised (`normaliseWho` in `rule-who.ts`), with
     the field omitted rather than empty, because every dirty check in the app
     compares JSON. */
  who?: RuleWho
  when: Predicate
  decision: AccessDecision
  /* A post sign-in policy's Then (post-sign-in.ts, 13 Oct 2026): Allow, Deny,
     Step up, Terminate session or Block device. Read only on `type:
     'Session'`, where `decision` and the factor fields below are not. Absent
     until the admin chooses it, and a rule without one keeps the policy a
     draft. */
  action?: PostAction
  firstFactor: 'Password' | 'Any' | 'Specific'
  /** Which method, when firstFactor is 'Specific'. */
  firstFactorMethod?: string
  secondFactor: 'any' | 'specific' | 'chain' | 'preferred'
  /** Chosen methods, when secondFactor is 'specific'. */
  secondFactorMethods?: string[]
  /** Born blank and not yet touched. Only `blankRule` sets it; the board's
      `patchRule` clears it on the first edit to the outcome, the who or the
      conditions. It is what lets a rule whose fields happen to EQUAL the
      blank's — Allow, then "any enabled method" — still count as written
      (23 Sep 2026: that rule was reading "Nothing set yet"). */
  pristine?: true
  /** Nobody has pressed Allow or Deny yet: the `decision` a new rule holds is the blank's default, not an answer.
      Set by the board's new rule where `ruleGaps` is on; cleared only by pressing an outcome (WhatEditor). Unlike
      `pristine`, adding a condition or a who does not clear it, so a save can still refuse the unanswered Then
      (board/rule-gaps.ts; owner, 23 Nov 2026: "I didn't choose any Allow or anything, so this cannot be saved"). */
  outcomeOpen?: true
  /** Nobody has chosen who the rule is for yet: the empty `who` a new rule holds is the blank's default, not the
      answer "everyone". Set by the board's new rule where `whoStartsEmpty` shows; cleared by the first write to `who`,
      Default included (board/model.ts). While set, the panel shows Who empty and a save is refused over it
      (board/rule-gaps.ts; owner, 1 Dec 2026: "by default, make this empty … not like by default we are assuming"). */
  whoOpen?: true
  /** "Nothing else matched" only: who last set its outcome. 'auto' is the builder turning it to Deny at the first rule;
      'admin' is a hand edit in its panel. Absent is the blank default, Allow. Only an untouched default turns, so an
      outcome the admin chose is never changed for them (board/default-flip.ts, rollout.ts `defaultFlips`). */
  setBy?: 'auto' | 'admin'
  /** Ordered steps, when secondFactor is 'chain'. */
  methodChain?: string[]
  /** Fallback method, when secondFactor is 'preferred' and the user set none. */
  preferredFallback?: string
  rememberMfa: boolean
  /** How long a remembered device stays trusted. */
  rememberDays?: number
  /** The same, as a number and a unit (testers' sheet, 28 Nov 2026: the old console took days, hours and minutes).
   *  Read it through `rememberWindow` (remember.ts), which falls back to `rememberDays`. Written only by the Design
   *  line's editor (rollout.ts `rememberUnits`); a rule in days also keeps `rememberDays`. */
  rememberFor?: { amount: number; unit: RememberUnit }
  /** Prompt for MFA every login even on a remembered device. */
  forceMfaEachLogin?: boolean
  /** How often Force MFA asks, the live console's two options: at every sign-in ('every', the default when absent), or
   *  once per active session for the application ('session'). Read only while `forceMfaEachLogin` is on (rollout.ts
   *  `forceMfaSession`). */
  forceMfaScope?: 'every' | 'session'
  /** The live console's "Allow MDM-managed devices": only devices an MDM manages may sign in under this rule (rollout.ts
   *  `mfaConsoleWords`). Held on the rule; the prototype's engine does not read it yet. */
  mdmOnly?: boolean
  allowDisable2fa: boolean
  /* miniOrange Push, on THIS rule (owner, 26 Oct 2026: "remove this options form here, it will be managed in the
     policy, in the Then section, when the user selects miniOrange Push"). They were the two toggles on Authentication
     methods > Settings; there they were a tenant setting and nothing read them (the Check access player and the factor
     ranking read the catalogue's own, methods.ts `mo-push.settings`). On the rule they are the rule's. ABSENT means
     what the tenant setting was, on, so no stored rule changes. Only meaningful while the rule names miniOrange Push
     as a second factor; `noSecondStep` clears them with the rest of the second step. */
  pushBiometric?: boolean
  pushNumberMatching?: boolean
  /* Magic link as this rule's FIRST factor, the live console's two options (owner, 26 Oct 2026, over its Edit Login
     Policy form): "Enable sign-in from other IPs" and "Enable sign-in from other devices". ABSENT means off, as the
     console's unticked boxes are. Only meaningful while `firstFactorMethod` is Magic link; picking any other first
     factor clears them (board/first-factor.ts). */
  magicLinkOtherIps?: boolean
  magicLinkOtherDevices?: boolean
  /* What the user is told when this rule denies them (owner, 21 Sep 2026 — the
     console's "Deny message"). ABSENT means the default, DEFAULT_DENY_MESSAGE;
     an empty string is never stored. Kept while the rule is an Allow, so
     switching back to Deny brings the message back. */
  denyMessage?: string
  /* A Deny rule's sign-in before the denial (rollout `denyFactors`, 26 Nov 2026, owner: "sign in, then deny"): the person
     proves who they are with the rule's first factor, and its second when '2fa', then gets the deny message. The factor
     fields are the rule's own, kept from the Allow it was switched from. Absent: deny at once, as before. */
  denyAfter?: '1fa' | '2fa'
  /* What the user can do next, and who to ask (DENIAL-REASONS.md): shown under the message on the deny page. ABSENT means
     nothing is added; an empty string is never stored. */
  denyAction?: string
  denyContact?: string
  /* Decide by device risk (risk-ladder.ts, rollout `riskLadder`, 27 Nov 2026): on an Allow whose If names a device
     profile, the device's 0–100 risk score picks the step — Allow below the first band, the middle band's action, then
     Deny or Ask for MFA. ABSENT: the rule decides as it always has. */
  riskLadder?: RiskLadder
  /* The deny screen's headline, and its next step switched off (deny-screen.ts, rollout `emailOnThen`). ABSENT: the
     tenant's default deny screen says it, and the next step is suggested from why the rule denies. */
  denyHeadline?: string
  denyNextStep?: false
  /* Email alerts on the rule that denies (owner, 23 Nov 2026, over the live console's "Email Alerts and Custom Error
     Message" card on Configure Adaptive Policy): who is emailed, the administrator address, and on which events. ABSENT
     means off, as the console's unticked boxes are; an empty address means the main administrator. Kept while the rule
     is an Allow, like the message, so switching back to Deny brings them back. */
  denyAlertAdmins?: boolean
  denyAlertUsers?: boolean
  denyAlertEmail?: string
  denyAlertOn?: DenyAlertEvent[]
  /* An email on this rule's result (rollout `emailOnThen`, 27 Nov 2026, owner: "an email alert is an optional action in
     a rule's Then … sent based on the result"). Replaces the four `denyAlert*` fields on Design: policy-email.ts reads
     them as this shape until the first edit, then clears them. ABSENT means no email. */
  email?: RuleEmail
  /* Email alerts set from the rule's pop-up (rollout `emailAlerts`, 4 Dec 2026): the console's card, the policy's
     default copied here or this rule's own (`custom`). email-alerts.ts reads it. ABSENT means the policy's. */
  emailAlerts?: EmailAlerts
  /* Temporary access (docs/specs/DENIAL-NEXT.md, P0 item 3): a rule granted to one person until a date, with who gave it and
     why. Once the sign-in's date is after `until` the rule is switched off by itself — nobody has to remember to remove it.
     ABSENT on every ordinary rule. */
  tempAccess?: TempAccess
  /** Rough population the rule matches — shown live while editing. */
  matchEstimate: number
}

/* Who one rule applies to.

   A person is covered when both include lists are empty (everyone), or their
   group is in `groupIds`, or their id is in `userIds` — and their group is not
   in `exceptGroupIds`, and they are not in `exceptUserIds`. The policy's own
   audience is checked before any rule, so this can only narrow it.

   `groupIds` and `userIds` are always present on a stored value; the two
   exception lists are omitted when empty, and so is the whole field when
   every list is empty. `normaliseWho` is the one place that shape is made. */
export interface RuleWho {
  groupIds: string[]
  userIds: string[]
  exceptGroupIds?: string[]
  exceptUserIds?: string[]
}

/* Who a policy governs.

   `everyone` is a flag rather than a magic id in `groupIds`: a synthetic "All
   Employees" row living in the same list as real groups is a row you can tick
   alongside Finance, and "All AND Finance" reads narrower than it is. As a flag
   the contradiction cannot be typed. */
export interface Audience {
  everyone: boolean
  groupIds: string[]
  /* Named individuals, alongside groups rather than instead of them. A person
     already inside a selected group is legal and sometimes deliberate — an
     exception you want to survive someone editing the group — so this is a
     union, and the picker says when a name is redundant rather than refusing it. */
  userIds: string[]
}

export const EVERYONE: Audience = { everyone: true, groupIds: [], userIds: [] }

/* The one policy that is not bound to an application.

   `allApps` used to be a flag any policy could set, which let a tenant hold
   several policies each claiming every app with nothing to say which won. It is
   gone. The only thing that applies everywhere is the tenant's own default —
   already marked as the system policy, so this is derived from that mark and
   cannot drift from it. */
export const coversEveryApp = (p: Policy): boolean => p.isSystem === true

/* The applications a policy names, resolved against the catalogue.

   In CATALOGUE order rather than in the order they were assigned, so the same
   two applications read the same way on every surface — a list whose order
   depends on which was clicked first is a list two screens can disagree about.

   Unknown ids are dropped rather than rendered. `appById` resolves anything it
   does not recognise to `apps[0]`, so a stale id would silently draw as
   Salesforce; a policy naming a deleted application should come up short, and
   the surfaces that care read `length` to say so. */
export const appsOf = (p: Policy, apps: App[]): App[] =>
  apps.filter((a) => p.appIds.includes(a.id))

/* What the application cell says, in one place because six surfaces say it.

   One application is its name. Several is the first name and a count, never a
   comma-joined list: "Corporate Email, Payroll System, VPN Portal" in a table
   column is a cell that wraps to three lines and gets truncated anyway, and the
   count is the part that actually tells you this is a multi-app policy. */
export function appsLabel(named: App[]): string {
  if (named.length === 0) return 'Not assigned'
  if (named.length === 1) return named[0].name
  return `${named[0].name} +${named.length - 1}`
}

export const audienceOf = (groupIds: string[], userIds: string[] = []): Audience => ({
  everyone: false,
  groupIds,
  userIds,
})

export interface User {
  id: string
  name: string
  email: string
  groupId: string
  /* The groups this person is in besides `groupId` (30 Sep 2026, TESTING-V4
     §13: a person in both Engineering and Finance). Absent for almost everyone,
     so every one-group person reads exactly as before. `groupId` stays the
     person's first group — what `department` answers and what a picker files
     them under. Every membership test reads `memberGroupIds`, never the two
     fields by hand. */
  alsoGroupIds?: string[]
  userType: 'Employee' | 'Contractor' | 'Partner'
  role: string
}

/** Every group a person is in: their first group, then any others, once each. */
export function memberGroupIds(u: { groupId: string; alsoGroupIds?: readonly string[] }): string[] {
  const out = u.groupId ? [u.groupId] : []
  for (const id of u.alsoGroupIds ?? []) if (id && !out.includes(id)) out.push(id)
  return out
}

/** What a new policy opens with: the rules it was started from, on the canvas and not yet saved. `choose` opens it on
    the empty board's three ways to start (board/BoardEmpty.tsx), the name already asked (create/NewPolicyDialog.tsx). */
export interface NewPolicyStart {
  rules: Rule[]
  choose?: true
}

export interface Policy {
  id: string
  name: string
  /** The name of the policy this one was copied from, while it is a copy nobody has finished: the builder says so on the
      name and on the canvas (board/PolicyNotice.tsx). Set by duplicatePolicy, taken away for good by a rename
      (store.tsx `keepsCopyMark`); nothing else reads it. */
  copiedFrom?: string
  /** The old console's sign-in policies this one was moved from (migrate/plan.ts), by name. Set only by Move policies;
      the list tags the row Moved while it is still monitoring. */
  movedFrom?: string[]
  /** The day the policy was added, YYYY-MM-DD: the Policies table's Date added. Stamped by the store on every policy it
      adds (new, copied, moved); a seed policy without one reads "—". */
  addedOn?: string
  /** New and not saved yet (owner, 2 Nov 2026: the team wants no empty policies). Held only while its board is open: the
      store drops it on the way out, and its first save with a rule makes it a real policy (policy-draft.ts `newPolicy`). */
  provisional?: NewPolicyStart
  type: PolicyType
  /* The applications this policy protects. Empty means nobody has assigned one.

     This has been both shapes. It was `appIds: string[]` beside an `allApps`
     flag; that was narrowed to a single `appId` on the argument that a policy
     covering three applications could not be reasoned about — its name
     described one, its audience described the union, and the coverage grid drew
     it three times as if three separate decisions had been made. It is a list
     again, without the flag, and the difference between this list and that one
     is worth being precise about, because the old objection was not wrong.

     `allApps` was the actual problem. It made breadth a SECOND way of saying
     where a policy applies, so "everywhere" and "these four" were different
     kinds of answer and every reader had to check the flag before trusting the
     list. It is gone and it is not coming back: the tenant fall-through is the
     `isSystem` singleton, which `coversEveryApp` still tests for, and every
     other policy names its applications one at a time.

     What the single `appId` cost is in the fixtures below. S17 ships as TWO
     byte-identical policies because the scenario names two applications, with a
     comment calling the duplication "the gap, not a modelling choice"; S16 asks
     for every application and is unrepresentable. Both are the same missing
     idea — one decision, several applications — and a list is what expresses
     it. The coverage grid drawing one policy across three columns is now the
     truth rather than an artefact: it IS one decision, and three columns is
     where it lands.

     Not optional. `[]` is the empty case and the only one, so "unassigned" has
     a single spelling and no surface has to decide whether `undefined` and `[]`
     mean different things. */
  appIds: string[]
  /** Who this policy governs. Every rule inherits it; no rule can be broader. */
  audience: Audience
  /* What happens to a sign-in that matched no rule — as a RULE.

     This was hardcoded to `1fa` in the evaluator, then a bare `AccessDecision`
     edited from a three-item menu. Both were wrong about what it is. The last
     row of a policy decides sign-ins, has an outcome, and is reached in order:
     it IS a rule, whose condition happens to be "everything above missed".

     As a bare decision it was the one outcome in the whole builder that could
     not carry a second factor, a first-factor choice, a method chain or a
     remember-device window — so "everyone else gets in with a password" was
     expressible and "…with a password and a second factor" was not.

     Three things about it stay fixed: its name, its place at the bottom, and
     the fact that it exists. Every ordered list needs a terminal, and an engine
     that falls off the end of one has to do something. */
  fallback?: Rule
  /** Email alerts for the whole policy (rollout `emailAlerts`, email-alerts.ts), set from the builder's ⋯ or from a
      rule while it is not set up yet. Saved straight onto the policy, as its other settings are; a rule can keep its
      own (`Rule.emailAlerts`). Absent: not set up. */
  emailAlerts?: EmailAlerts
  status: PolicyStatus
  lastModified: string
  modifiedBy: string
  rules: Rule[]
  isSystem?: boolean
  /* Edits saved as a draft on a policy that is already published.

     The live `rules` and `fallback` keep deciding sign-ins; this is what the
     builders reopen on, until Review & save publishes it or Discard drops it.
     A policy whose status is `draft` never carries one — it has nothing live to
     protect, so saving a draft writes straight into it. */
  pendingDraft?: PolicyDraft
  /* A post sign-in policy's applications and their events (post-sign-in.ts),
     on `type: 'Session'` only, linked from the application's page. Its rules
     are `rules` and `fallback`, built on the board like a sign-in policy's,
     with `Rule.action` as each one's Then; the sign-in engine never reads
     them. */
  session?: PostSetup
  /* The sign-ins Describe it tried this policy with, kept when it was saved,
     so the checks before turning it on read them again (draft-checks.ts). A
     policy nobody described has none. Not rules: `same` in policy-draft.ts
     compares the rules and the last row only, so these never make a board
     "unsaved" on their own. */
  checks?: DraftCheck[]
}

/** Today as `Policy.addedOn` stores it, in local time. */
export function addedToday(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "Nov 3, 2026", the console's date. Read as a calendar day, so no timezone moves it. */
export function addedLabel(p: Pick<Policy, 'addedOn'>): string {
  if (!p.addedOn) return '—'
  const [y, m, day] = p.addedOn.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/** Unpublished edits to a published policy — see `Policy.pendingDraft`. */
export interface PolicyDraft {
  rules: Rule[]
  fallback?: Rule
  /** The applications the draft holds, where they join it ("View and edit", draft-model.ts); absent, the policy's own. */
  appIds?: string[]
  /** The name the draft holds, the same way; absent, the policy's own. */
  name?: string
  savedAt: string
  savedBy: string
}

// --- Library objects ---------------------------------------------------------

/* One zone type, two optional sections, combined with AND.

   The old model made the administrator pick a kind up front — IP or Geo or ASN —
   which forced "Reliance Jio, but only inside India" to be two zones that could
   not be intersected. A single zone with two sections expresses it directly.

   An empty section means MATCH ANY, not match none. That is the whole subtlety
   of the model and the reason the UI says "Any location" rather than leaving a
   field blank: blank reads as unset, and unset reads as restrictive, which is
   the opposite of what it does. */
export interface ZoneLocation {
  countries: string[]
  states: string[]
  cities: string[]
  /** Circles on the map — "25 km around Pune" — for sites without a clean
      administrative boundary. Several, ORed like everything else in this half:
      a Pune office and a Mumbai office are one zone. */
  ranges: ZoneRange[]
}

/* A range: a centre and a distance around it.

   The centre is a catalogue city, picked by name. `label` is that name, kept
   so the zone reads the same if the catalogue changes; `placeId` points back at
   the catalogue entry where there is one. The coordinates are stored rather
   than looked up because they are what the engine measures from, and a seed
   may carry a finer centre than the catalogue's one-decimal centroid. */
export interface ZoneRange {
  km: number
  lat: number
  lon: number
  label: string
  placeId?: string
  /** What the number is in. Absent means km, which is what every seed is. */
  unit?: DistanceUnit
}

/* Kilometres or miles, as the live console offers them (owner, 23 Sep 2026:
   "a basic input box with a selection, km or miles"). The number is stored as
   the admin typed it, in the unit beside it, rather than converted on the way
   in: a zone written as "10 miles" should still read as 10 miles tomorrow. */
export type DistanceUnit = 'km' | 'mi'
/** Remember MFA's unit (remember.ts). */
export type RememberUnit = 'minutes' | 'hours' | 'days'

export const DISTANCE_UNITS: { value: DistanceUnit; label: string }[] = [
  { value: 'km', label: 'km' },
  { value: 'mi', label: 'miles' },
]
export const unitOf = (r: ZoneRange): DistanceUnit => r.unit ?? 'km'
/** The word after the number: "25 km", "10 miles" — singular where it reads better. */
export const unitWord = (u: DistanceUnit, n: number) => (u === 'km' ? 'km' : n === 1 ? 'mile' : 'miles')

/** The distance a range can take, in whole units. Typed, not picked from a
    list (owner, 21 Sep 2026). Past the ceiling a state or a country says it
    better; the mile ceiling is the same distance, rounded down. */
export const RANGE_KM_MIN = 1
export const RANGE_KM_MAX = 1000
export const RANGE_MAX: Record<DistanceUnit, number> = { km: RANGE_KM_MAX, mi: 620 }
/** What a new range starts at: a metro area, not a building. */
export const DEFAULT_RANGE_KM = 25

/** A range in words: "Within 25 km of Pune", "Within 10 miles of Pune". */
export const rangeText = (r: ZoneRange) => `Within ${r.km} ${unitWord(unitOf(r), r.km)} of ${r.label}`

/* What a zone is *for*. A zone is only a boundary — it says where a request
   came from, not what to do about it — but in practice every one is written
   with an intention, and leaving that intention unrecorded meant a list of
   zones read as a list of undifferentiated address blocks. Naming it lets the
   list group, and lets a rule-writer see whether a zone is somewhere you trust
   or somewhere you do not before opening it. */
export type ZoneKind = 'allowed' | 'blocked' | 'custom'

export interface Zone {
  id: string
  name: string
  kind: ZoneKind
  /** IPv4/IPv6 addresses, CIDR blocks, and ranges. */
  ip: string[]
  /** Autonomous System Numbers — a whole network operator at once. */
  asn: string[]
  location: ZoneLocation
  /* A zone's SHAPE is derived, never stored — `shapeOf` in the zones screen
     reads it off the two halves. A `matchOn` field stood here for the second
     design, which asked the question up front instead; it went with that
     design, because a stored kind sitting beside a derived shape is exactly the
     drift the derivation exists to avoid. */
  usedIn: number
  /* The two defaults ship with the tenant and every rule can assume they
     exist, so they are editable but not removable. Deleting them would break
     that assumption for every policy written after them. */
  locked?: boolean
  /** Made by Move policies from an old Adaptive Access policy: waiting until a policy using it is approved, then added
      (the Zones list tags it "From old policy"). */
  fromOld?: 'waiting' | 'added'
  /* The entries set to "Deny (Blacklist)" in the zone's per-row Access pick (rollout `zoneBlacklist`; owner, 30 Nov 2026:
     "whitelist and blacklist inside each and every zone", picked on each row, "deny before any rule"). Each is a key
     from `denyKey` naming one entry the zone already holds in `ip`, `asn` or `location`, so a row keeps its place
     when its pick changes. A blacklisted entry is no part of the zone's match, and a sign-in on it is refused by
     every policy that names the zone before any of its rules runs (`zone-match.ts` `blacklistHit`). Absent or empty:
     every entry is Allow (Whitelist), as before. */
  deny?: string[]
}

/** The key one zone entry has in `Zone.deny`: an address, network or ASN, or a place (a city's range shares its city's key). */
export const denyKey = {
  net: (entry: string) => `net:${entry}`,
  place: (kind: 'country' | 'state' | 'city', name: string) => `${kind}:${name}`,
}

/** Whether this entry is on the zone's blacklist. */
export const isDenied = (z: Pick<Zone, 'deny'>, key: string) => !!z.deny?.includes(key)

/** The zone with one entry's pick set: on the blacklist (deny) or back on the whitelist. */
export function withDeny<T extends Pick<Zone, 'deny'>>(z: T, key: string, deny: boolean): T {
  const rest = (z.deny ?? []).filter((k) => k !== key)
  const next = deny ? [...rest, key] : rest
  if (next.length === 0) {
    const { deny: _gone, ...plain } = z
    return plain as T
  }
  return { ...z, deny: next }
}

/** The zone without deny keys for entries it no longer holds, so a place removed and added back comes back as Allow. */
export function pruneDeny<T extends Pick<Zone, 'deny' | 'ip' | 'asn' | 'location'>>(z: T): T {
  if (!z.deny?.length) return z
  const l = z.location
  const held = new Set([
    ...[...z.ip, ...z.asn].map(denyKey.net),
    ...l.countries.map((c) => denyKey.place('country', c)),
    ...l.states.map((s) => denyKey.place('state', s)),
    ...[...l.cities, ...l.ranges.map((r) => r.label)].map((c) => denyKey.place('city', c)),
  ])
  const kept = z.deny.filter((k) => held.has(k))
  if (kept.length === z.deny.length) return z
  return kept.length ? { ...z, deny: kept } : withDeny({ ...z, deny: [] }, '', false)
}

/** The zone's deny keys renamed when an entry changes in place (a typo fixed keeps its pick), and dropped for entries gone. */
export function renameDeny<T extends Pick<Zone, 'deny'>>(z: T, from: string, to: string | null): T {
  if (!isDenied(z, from)) return z
  const without = withDeny(z, from, false)
  return to === null ? without : withDeny(without, to, true)
}

export const emptyLocation = (): ZoneLocation => ({ countries: [], states: [], cities: [], ranges: [] })

/** True when the section places no constraint, i.e. it matches anything. */
export const ipSectionEmpty = (z: Zone) => z.ip.length === 0 && z.asn.length === 0
export const locationEmpty = (l: ZoneLocation) =>
  l.countries.length === 0 && l.states.length === 0 && l.cities.length === 0 && l.ranges.length === 0

export interface MethodSet {
  id: string
  name: string
  /* Why this set exists, in the author's words.

     Not decoration. A set is referenced from a rule by name alone, so the
     next administrator sees "Phishing-resistant only" and has to infer both
     what is in it and when to reach for it. One sentence at the point of
     authoring is the cheapest way to stop a second, nearly-identical set being
     created six months later by someone who could not tell what this one was
     for. */
  description?: string
  /** Method names from AUTH_METHODS — never variant names. */
  methods: string[]
  usedIn: number
}

export interface Template {
  id: string
  name: string
  category: 'Quick Protection' | 'Device-based' | 'Risk-based' | 'Compliance' | 'Uncategorized'
  description: string
  ruleCount: number
  author: string
  when: string
  provided?: boolean
  /** Same dated attribution as Scenario — see the note there. */
  reviewed?: { by: string; on: string }
  rules: { name: string; ifText: string; decision: AccessDecision }[]
}

// --- Seed --------------------------------------------------------------------

export const apps: App[] = [
  { id: 'salesforce', name: 'Salesforce', protocol: 'SAML', glyph: '☁', tint: '#199fd8', type: 'SAML/WS-FED', lastUpdated: 'Aug 14, 2026, 14:25:51' },
  { id: 'workday', name: 'Workday', protocol: 'SAML', glyph: '▲', tint: '#f5a623', type: 'SAML/WS-FED', lastUpdated: 'Aug 02, 2026, 09:11:04' },
  { id: 'github', name: 'GitHub Enterprise', protocol: 'OIDC', glyph: '◐', tint: '#24292e', type: 'OAuth/OpenID', lastUpdated: 'Jul 28, 2026, 17:40:22', secret: '7c3e9a1f05d84b62a9e0c4f71b3d8e26' },
  { id: 'm365', name: 'Microsoft 365', protocol: 'SAML', glyph: '▦', tint: '#e14c2a', type: 'SAML/WS-FED', lastUpdated: 'Aug 21, 2026, 11:03:47' },
  { id: 'jira', name: 'Jira', protocol: 'OIDC', glyph: '◆', tint: '#2684ff', type: 'OAuth/OpenID', lastUpdated: 'Jun 09, 2026, 08:52:19', secret: 'b14f6d2e98a3c7051e6f4a9d2c8b7e30' },
  { id: 'slack', name: 'Slack', protocol: 'SAML', glyph: '✳', tint: '#611f69', type: 'Desktop', lastUpdated: 'Aug 30, 2026, 16:18:35' },
  { id: 'aws', name: 'AWS Console', protocol: 'SAML', glyph: '◢', tint: '#ff9900', type: 'SAML/WS-FED', lastUpdated: 'May 17, 2026, 13:07:58' },
  { id: 'zoom', name: 'Zoom', protocol: 'SAML', glyph: '▣', tint: '#2d8cff', type: 'Desktop', lastUpdated: 'Jul 03, 2026, 10:44:12' },
  { id: 'box', name: 'Box', protocol: 'OIDC', glyph: '▢', tint: '#0061d5', type: 'Desktop', lastUpdated: 'Apr 26, 2026, 15:29:06', secret: '5a0d8e3c71f94b26e8c1a7d3f09b4e52' },
  { id: 'servicenow', name: 'ServiceNow', protocol: 'SAML', glyph: '◉', tint: '#62d84e', type: 'SAML/WS-FED', lastUpdated: 'Sep 01, 2026, 07:33:41' },

  /* --- The applications the use-case document names --------------------------

     `ruleset-usecase-scenarios.md` describes twenty-three policies against
     twenty-one applications, and ten of them were the whole app list. Seeding
     the scenarios against the nearest existing app was the alternative and it
     is worse than it sounds: half of them have no near neighbour — there is no
     wiki, no CRM, no ERP, no vault, no PAM gateway — so "Trading Platform"
     would have been written against Salesforce and the policy's name would
     have stopped describing the thing it protects. A scenario whose app is a
     stand-in cannot be read as the scenario.

     Fabricated exactly as the ten above are: the FORMAT of `lastUpdated` is the
     live console's, the values are not, and nothing may sort on a parse of it.
     Protocol and type follow the class of product — an internal portal behind
     the IdP is SAML, a modern SaaS console is OIDC, a desktop client is
     Desktop. Tints are the vendors' own where a vendor exists and a neutral
     slate where the app is a generic internal one, because a made-up brand
     colour on a made-up product is detail pretending to be data. */
  { id: 'hr-portal', name: 'Internal HR Portal', protocol: 'SAML', glyph: '▤', tint: '#4b6bfb', type: 'SAML/WS-FED', lastUpdated: 'Aug 19, 2026, 10:22:13' },
  { id: 'finance-dashboard', name: 'Finance Dashboard', protocol: 'SAML', glyph: '▦', tint: '#0f9d7a', type: 'SAML/WS-FED', lastUpdated: 'Aug 27, 2026, 08:41:55' },
  { id: 'google-workspace', name: 'Google Workspace', protocol: 'SAML', glyph: '◍', tint: '#4285f4', type: 'SAML/WS-FED', lastUpdated: 'Aug 25, 2026, 12:09:38' },
  { id: 'corporate-email', name: 'Corporate Email', protocol: 'SAML', glyph: '✉', tint: '#d93025', type: 'SAML/WS-FED', lastUpdated: 'Aug 29, 2026, 15:52:07' },
  { id: 'vpn-portal', name: 'VPN Portal', protocol: 'SAML', glyph: '⛨', tint: '#5b6470', type: 'SAML/WS-FED', lastUpdated: 'Aug 11, 2026, 07:14:46' },
  { id: 'admin-console', name: 'Admin Console', protocol: 'OIDC', glyph: '⚙', tint: '#8a5cf6', type: 'OAuth/OpenID', lastUpdated: 'Sep 02, 2026, 09:30:11', secret: 'e92b4c7a1d06f835b2e9c4a70d1f6b38' },
  { id: 'payroll', name: 'Payroll System', protocol: 'SAML', glyph: '₹', tint: '#c2410c', type: 'SAML/WS-FED', lastUpdated: 'Aug 06, 2026, 16:47:29' },
  { id: 'wiki', name: 'Internal Wiki', protocol: 'OIDC', glyph: '▨', tint: '#0891b2', type: 'OAuth/OpenID', lastUpdated: 'Jul 22, 2026, 11:35:02', secret: '3d7f1a9c5e0b8462f1c7e3a9b5d0c248' },
  { id: 'crm', name: 'Customer Database', protocol: 'OIDC', glyph: '◫', tint: '#0369a1', type: 'OAuth/OpenID', lastUpdated: 'Aug 18, 2026, 14:03:50', secret: '8b2e6f0a4c9d1735e8a2b6f4c0d9e371' },
  { id: 'trading', name: 'Trading Platform', protocol: 'SAML', glyph: '◭', tint: '#15803d', type: 'SAML/WS-FED', lastUpdated: 'Sep 03, 2026, 06:58:24' },
  { id: 'erp', name: 'ERP System', protocol: 'SAML', glyph: '▩', tint: '#7c3aed', type: 'SAML/WS-FED', lastUpdated: 'Aug 15, 2026, 13:26:40' },
  { id: 'dms', name: 'Document Management', protocol: 'OIDC', glyph: '▧', tint: '#b45309', type: 'OAuth/OpenID', lastUpdated: 'Aug 31, 2026, 17:12:33', secret: 'c06a3e8f2b5d9147a3e0c6b8f2d5a914' },
  { id: 'pam', name: 'Privileged Access Gateway', protocol: 'SAML', glyph: '⛭', tint: '#b91c1c', type: 'SAML/WS-FED', lastUpdated: 'Sep 04, 2026, 08:05:19' },
  { id: 'monitoring', name: 'Production Monitoring', protocol: 'OIDC', glyph: '◠', tint: '#ea580c', type: 'OAuth/OpenID', lastUpdated: 'Aug 23, 2026, 20:44:57', secret: '1f8c4a6e3b9d0752c4f8a1e6b3d9c057' },
  { id: 'knowledge-base', name: 'Internal Knowledge Base', protocol: 'OIDC', glyph: '▥', tint: '#0d9488', type: 'OAuth/OpenID', lastUpdated: 'Jul 30, 2026, 09:19:15', secret: '9e5b1d3f7a2c8064b9e5d1f3a7c2e806' },
  { id: 'vault', name: 'Legal Document Vault', protocol: 'SAML', glyph: '⛁', tint: '#334155', type: 'SAML/WS-FED', lastUpdated: 'Sep 05, 2026, 11:41:08' },
]

/* The synthetic `all` row is gone.

   "All Employees" was a group id sitting in the same list as Finance and
   Engineering, which meant a picker could tick both and build "All AND
   Finance" — a selection that reads narrower than it is. Everyone is now a
   flag on `Audience`, so the contradiction cannot be expressed. */
export const groups: Group[] = [
  { id: 'finance', name: 'Finance', memberCount: 86, created: 'Jan 12, 2026, 10:04:31', lastModified: 'Aug 14, 2026, 14:25:51' },
  { id: 'engineering', name: 'Engineering', memberCount: 310, created: 'Jan 12, 2026, 10:06:02', lastModified: 'Sep 03, 2026, 11:42:18' },
  { id: 'executives', name: 'Executives', memberCount: 12, created: 'Jan 12, 2026, 10:07:45', lastModified: 'Jul 21, 2026, 09:15:27' },
  { id: 'contractors', name: 'Contractors', memberCount: 154, created: 'Feb 03, 2026, 15:22:10', lastModified: 'Sep 01, 2026, 16:08:44' },
  { id: 'it-admins', name: 'IT Admins', memberCount: 9, created: 'Jan 12, 2026, 10:02:19', lastModified: 'Aug 29, 2026, 08:51:03' },

  /* --- The groups the use-case document targets ------------------------------

     Five groups could not carry twenty-three scenarios: the document assigns
     policies to Employees, Accounts, DevOps, Support, Traders and a dozen more,
     and mapping each onto the nearest of the five would have made most of them
     the same policy written six times. `Notice-Period` is not `Contractors`.

     Counts are stated rather than derived and they add up deliberately:
     `employees` is the broad population at 1,180 of the tenant's 1,240, and the
     departmental groups are subsets of it rather than a partition — a person is
     in Employees AND Engineering, which is the shape the document's own
     multi-group collision finding (#1) depends on being possible. */
  { id: 'employees', name: 'Employees', memberCount: 1180, created: 'Jan 12, 2026, 09:58:40', lastModified: 'Sep 05, 2026, 07:30:12' },
  { id: 'accounts', name: 'Accounts', memberCount: 34, created: 'Mar 09, 2026, 13:11:56', lastModified: 'Aug 06, 2026, 16:47:29' },
  { id: 'admin', name: 'Admin', memberCount: 6, created: 'Jan 12, 2026, 10:01:05', lastModified: 'Jun 18, 2026, 12:33:47' },
  { id: 'devops', name: 'DevOps', memberCount: 28, created: 'Feb 17, 2026, 11:26:38', lastModified: 'Aug 23, 2026, 20:41:09' },
  { id: 'end-users', name: 'End-Users', memberCount: 1042, created: 'Jan 12, 2026, 09:59:52', lastModified: 'Sep 02, 2026, 09:28:35' },
  { id: 'support', name: 'Support', memberCount: 72, created: 'Mar 02, 2026, 14:40:21', lastModified: 'Jul 30, 2026, 10:12:58' },
  { id: 'traders', name: 'Traders', memberCount: 41, created: 'Apr 07, 2026, 08:19:44', lastModified: 'Sep 03, 2026, 06:55:16' },
  { id: 'global-ops', name: 'Global-Operations', memberCount: 217, created: 'Feb 24, 2026, 17:03:29', lastModified: 'Aug 11, 2026, 07:14:46' },
  { id: 'legal', name: 'Legal-Department', memberCount: 19, created: 'Apr 21, 2026, 09:47:13', lastModified: 'Sep 05, 2026, 11:39:02' },
  { id: 'privileged', name: 'Privileged-Users', memberCount: 14, created: 'Feb 03, 2026, 15:30:57', lastModified: 'Sep 04, 2026, 08:02:44' },

  /* Temporary by design, and the document says so: notice-period and travel
     memberships must be removed by the provisioning system on a date (finding
     #9), and a break-glass group holds two accounts on purpose so that one dead
     war-room terminal does not lock the tenant out (S16). Small counts here are
     the fixture agreeing with that, not a shortage of invention. */
  { id: 'acquired', name: 'Acquired-Co-Employees', memberCount: 128, created: 'May 11, 2026, 10:25:36', lastModified: 'Aug 15, 2026, 13:21:09' },
  { id: 'notice-period', name: 'Notice-Period', memberCount: 3, created: 'Jun 02, 2026, 16:58:22', lastModified: 'Sep 04, 2026, 17:46:31' },
  { id: 'japan-travel', name: 'Japan-Travel', memberCount: 1, created: 'Aug 26, 2026, 12:07:50', lastModified: 'Aug 26, 2026, 12:09:14' },
  { id: 'break-glass', name: 'Break-Glass Accounts', memberCount: 2, created: 'Jan 12, 2026, 10:10:33', lastModified: 'May 17, 2026, 13:07:58' },

  /* --- Two groups that are never a target ------------------------------------

     `On-Call` and `Matter-Acme-Litigation` exist to be read by a RULE's who,
     not by a policy's audience, which is the distinction the document draws in
     finding #15: a fast-rotating operational group belongs on the rule,
     because targeting it would mean re-assigning a policy on every rotation,
     and a matter group belongs on the rule because membership of it is what
     the rule is asking about rather than which policy applies.

     Nothing in this fixture marks them as condition-only. That is the gap, not
     an omission: the model has no way to say "this group is not an assignment
     target", so the audience picker will offer both. */
  { id: 'on-call', name: 'On-Call', memberCount: 4, created: 'Mar 16, 2026, 18:35:04', lastModified: 'Sep 05, 2026, 22:00:00' },
  { id: 'matter-acme', name: 'Matter-Acme-Litigation', memberCount: 7, created: 'Jul 08, 2026, 15:16:27', lastModified: 'Aug 31, 2026, 17:12:33' },
]

/** Everyone the tenant claims, for the audience readout. */
export const HEADCOUNT_ALL = 1240

/* ---------------------------------------------------------------------------
   The directory. FABRICATED.

   There was no user directory in this prototype before this pass — no `User`
   type, no list, nothing on the store. The only people anywhere were the four
   simulator fixtures in simulate.ts. A policy audience that can name
   individuals needs a directory to name them from, so here is one.

   The four simulator people keep their identities and lead their groups, so
   the person you test a policy against is a row in the same directory you
   scoped it with, rather than a parallel universe. Everyone else is invented.

   Twenty-four named people against a tenant that claims 1,240: the pickers say
   so rather than pretending the list is complete. Generating 1,240 rows nobody
   will scroll would make the fixture look like data.
   --------------------------------------------------------------------------- */
export const users: User[] = [
  { id: 'priya', name: 'Priya Sharma', email: 'priya@mo.com', groupId: 'finance', userType: 'Employee', role: 'Member' },
  { id: 'u-fin-2', name: 'Rohan Kulkarni', email: 'rohan.k@mo.com', groupId: 'finance', userType: 'Employee', role: 'Manager' },
  { id: 'u-fin-3', name: 'Anita Desai', email: 'anita.d@mo.com', groupId: 'finance', userType: 'Employee', role: 'Member' },
  { id: 'u-fin-4', name: 'Thomas Byrne', email: 'thomas.b@mo.com', groupId: 'finance', userType: 'Employee', role: 'Auditor' },
  { id: 'u-fin-5', name: 'Leena Iyer', email: 'leena.i@mo.com', groupId: 'finance', userType: 'Employee', role: 'Member' },

  { id: 'arun', name: 'Arun Patel', email: 'arun@mo.com', groupId: 'engineering', userType: 'Employee', role: 'Member' },
  { id: 'u-eng-2', name: 'Sofia Marchetti', email: 'sofia.m@mo.com', groupId: 'engineering', userType: 'Employee', role: 'Manager' },
  { id: 'u-eng-3', name: 'Kenji Watanabe', email: 'kenji.w@mo.com', groupId: 'engineering', userType: 'Employee', role: 'Member' },
  { id: 'u-eng-4', name: 'Grace Oyelaran', email: 'grace.o@mo.com', groupId: 'engineering', userType: 'Employee', role: 'Member' },
  { id: 'u-eng-5', name: 'Daniel Fischer', email: 'daniel.f@mo.com', groupId: 'engineering', userType: 'Employee', role: 'Member' },

  { id: 'mehak', name: 'Mehak Garg', email: 'mehak@mo.com', groupId: 'executives', userType: 'Employee', role: 'Admin' },
  { id: 'u-exec-2', name: 'Vikram Nair', email: 'vikram.n@mo.com', groupId: 'executives', userType: 'Employee', role: 'Admin' },
  { id: 'u-exec-3', name: 'Helen Osei', email: 'helen.o@mo.com', groupId: 'executives', userType: 'Employee', role: 'Manager' },
  { id: 'u-exec-4', name: 'Marco Silveira', email: 'marco.s@mo.com', groupId: 'executives', userType: 'Employee', role: 'Manager' },

  { id: 'devon', name: 'Devon Rao', email: 'devon@ext.com', groupId: 'contractors', userType: 'Contractor', role: 'Member' },
  { id: 'u-con-2', name: 'Ivy Zhang', email: 'ivy.z@ext.com', groupId: 'contractors', userType: 'Contractor', role: 'Member' },
  { id: 'u-con-3', name: 'Peter Ahlgren', email: 'peter.a@ext.com', groupId: 'contractors', userType: 'Contractor', role: 'Member' },
  { id: 'u-con-4', name: 'Nadia Haddad', email: 'nadia.h@ext.com', groupId: 'contractors', userType: 'Partner', role: 'Member' },
  { id: 'u-con-5', name: 'Sam Okonkwo', email: 'sam.o@ext.com', groupId: 'contractors', userType: 'Contractor', role: 'Member' },

  { id: 'u-it-1', name: 'Ravi Menon', email: 'ravi.m@mo.com', groupId: 'it-admins', userType: 'Employee', role: 'Admin' },
  { id: 'u-it-2', name: 'Clara Boucher', email: 'clara.b@mo.com', groupId: 'it-admins', userType: 'Employee', role: 'Admin' },
  { id: 'u-it-3', name: 'Yusuf Demir', email: 'yusuf.d@mo.com', groupId: 'it-admins', userType: 'Employee', role: 'Admin' },
  { id: 'u-it-4', name: 'Bethany Cole', email: 'bethany.c@mo.com', groupId: 'it-admins', userType: 'Employee', role: 'Auditor' },
  { id: 'u-it-5', name: 'Omar Haddadi', email: 'omar.h@mo.com', groupId: 'it-admins', userType: 'Employee', role: 'Member' },

  /* --- The four people the use-case document names ---------------------------

     Every other person here is invented to fill a group. These four are named
     in the scenarios themselves and each is named because a rule singles them
     out: the CFO who may sign in from anywhere with two factors (S9), the
     break-glass account that exists for the day the MFA provider is down (S16),
     the developer serving a notice period (S17), and the VP travelling to Japan
     (S18).

     Their addresses are the document's own — `@acme.com`, not this fixture's
     `@mo.com` — deliberately. The scenarios write `Primary email =
     'cfo@acme.com'` as a literal, and a rule whose stated value matches nobody
     in the directory is a rule that reads as configured and fires never. If the
     tenant's domain changes, both have to change together, which is exactly the
     fragility the document's finding #13 is about. */
  /* --- Members for the groups the scenarios target ---------------------------

     Fifteen groups arrived with the use-case document and thirteen of them had
     nobody in them, which is worse than it sounds: `reach()` counts directory
     rows, the audience picker prints that count, and the simulator picks a
     person to test against. A policy assigned to `devops` with an empty
     `devops` was a policy that read as configured and could be tested against
     nobody — the same failure mode as a condition that never evaluates, one
     level up.

     Two or three each, not the `memberCount` on the group. That number is the
     tenant's claim and this list is a sample of it — the file already says so
     above, and `unlistedUsers` is what the pickers print. Matching 1,180 rows
     for Employees would make the fixture look like data.

     `groupId` is singular, so each person is in exactly one group. That is the
     model's limit and it is a real one: Scenario 21's whole point is an
     engineer who is ALSO on the on-call rotation, and Scenario 23 needs a
     lawyer who is also assigned to a matter. Neither is expressible, so the
     `on-call` and `matter-acme` rows below hold people who are ONLY that —
     which is not what either scenario describes. See the gap register, G8. */
  { id: 'u-emp-1', name: 'Sanjay Bhatt', email: 'sanjay.b@mo.com', groupId: 'employees', userType: 'Employee', role: 'Member' },
  { id: 'u-emp-2', name: 'Hannah Lowe', email: 'hannah.l@mo.com', groupId: 'employees', userType: 'Employee', role: 'Member' },
  { id: 'u-emp-3', name: 'Ifeoma Nwosu', email: 'ifeoma.n@mo.com', groupId: 'employees', userType: 'Employee', role: 'Member' },

  { id: 'u-acc-1', name: 'Deepa Nair', email: 'deepa.n@mo.com', groupId: 'accounts', userType: 'Employee', role: 'Member' },
  { id: 'u-acc-2', name: 'Marco Bianchi', email: 'marco.b@mo.com', groupId: 'accounts', userType: 'Employee', role: 'Auditor' },

  { id: 'u-adm-1', name: 'Karan Malhotra', email: 'karan.m@mo.com', groupId: 'admin', userType: 'Employee', role: 'Admin' },
  { id: 'u-adm-2', name: 'Sofia Almeida', email: 'sofia.a@mo.com', groupId: 'admin', userType: 'Employee', role: 'Admin' },

  { id: 'u-dev-1', name: 'Arjun Pillai', email: 'arjun.p@mo.com', groupId: 'devops', userType: 'Employee', role: 'Admin' },
  { id: 'u-dev-2', name: 'Nadia Haddad', email: 'nadia.h@mo.com', groupId: 'devops', userType: 'Employee', role: 'Member' },
  { id: 'u-dev-3', name: 'Tom Whelan', email: 'tom.w@mo.com', groupId: 'devops', userType: 'Employee', role: 'Member' },

  { id: 'u-eu-1', name: 'Ritika Joshi', email: 'ritika.j@mo.com', groupId: 'end-users', userType: 'Employee', role: 'Member' },
  { id: 'u-eu-2', name: 'Daniel Osei', email: 'daniel.o@mo.com', groupId: 'end-users', userType: 'Employee', role: 'Member' },

  { id: 'u-sup-1', name: 'Farhan Qureshi', email: 'farhan.q@mo.com', groupId: 'support', userType: 'Employee', role: 'Member' },
  { id: 'u-sup-2', name: 'Grace Okafor', email: 'grace.o@mo.com', groupId: 'support', userType: 'Employee', role: 'Member' },

  { id: 'u-trd-1', name: 'Vikram Shetty', email: 'vikram.s@mo.com', groupId: 'traders', userType: 'Employee', role: 'Member' },
  { id: 'u-trd-2', name: 'Elena Petrova', email: 'elena.p@mo.com', groupId: 'traders', userType: 'Employee', role: 'Member' },

  { id: 'u-glo-1', name: 'Lars Andersen', email: 'lars.a@mo.com', groupId: 'global-ops', userType: 'Employee', role: 'Manager' },
  { id: 'u-glo-2', name: 'Sneha Rao', email: 'sneha.r@mo.com', groupId: 'global-ops', userType: 'Employee', role: 'Member' },
  { id: 'u-glo-3', name: 'Miguel Santos', email: 'miguel.s@mo.com', groupId: 'global-ops', userType: 'Employee', role: 'Member' },

  { id: 'u-leg-1', name: 'Anjali Verma', email: 'anjali.v@mo.com', groupId: 'legal', userType: 'Employee', role: 'Manager' },
  { id: 'u-leg-2', name: 'Peter Halloran', email: 'peter.h@mo.com', groupId: 'legal', userType: 'Employee', role: 'Member' },

  { id: 'u-prv-1', name: 'Rajesh Kannan', email: 'rajesh.k@mo.com', groupId: 'privileged', userType: 'Employee', role: 'Admin' },
  { id: 'u-prv-2', name: 'Ingrid Volkov', email: 'ingrid.v@mo.com', groupId: 'privileged', userType: 'Employee', role: 'Admin' },

  /* Contractors of the acquired company, which is why they are `Contractor`
     during the integration window rather than `Employee` — Scenario 15 gates
     them on a legacy HR system precisely because our own directory does not
     vouch for them yet. */
  { id: 'u-acq-1', name: 'Bilal Rehman', email: 'bilal.r@acquired.example', groupId: 'acquired', userType: 'Contractor', role: 'Member' },
  { id: 'u-acq-2', name: 'Julia Kowalski', email: 'julia.k@acquired.example', groupId: 'acquired', userType: 'Contractor', role: 'Member' },

  { id: 'u-bg-2', name: 'Break-glass Secondary', email: 'breakglass2@acme.com', groupId: 'break-glass', userType: 'Employee', role: 'Admin' },

  /* Only-on-call and only-on-the-matter, which neither scenario means. See the
     note above. */
  { id: 'u-oncall-1', name: 'Nikhil Rane', email: 'nikhil.r@mo.com', groupId: 'on-call', userType: 'Employee', role: 'Member' },
  { id: 'u-oncall-2', name: 'Aoife Byrne', email: 'aoife.b@mo.com', groupId: 'on-call', userType: 'Employee', role: 'Member' },

  { id: 'u-matter-1', name: 'Rohit Sethi', email: 'rohit.s@mo.com', groupId: 'matter-acme', userType: 'Employee', role: 'Member' },
  { id: 'u-matter-2', name: 'Claire Dubois', email: 'claire.d@mo.com', groupId: 'matter-acme', userType: 'Employee', role: 'Member' },

  { id: 'u-cfo', name: 'Meera Raghavan', email: 'cfo@acme.com', groupId: 'finance', userType: 'Employee', role: 'Manager' },
  { id: 'u-breakglass', name: 'Break-glass Operator', email: 'breakglass@acme.com', groupId: 'break-glass', userType: 'Employee', role: 'Admin' },
  { id: 'u-notice', name: 'Dev Singh', email: 'dev.singh@acme.com', groupId: 'notice-period', userType: 'Employee', role: 'Member' },
  { id: 'u-vpsales', name: 'Aditi Rao', email: 'aditi.rao@acme.com', groupId: 'japan-travel', userType: 'Employee', role: 'Manager' },
]

/** Two letters for an avatar. "Priya Sharma" → PS, "Devon" → DE. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase()
}

/* How many people an audience reaches.

   Overlapping groups are NOT deduplicated — the directory does not model
   multi-group membership, so the honest thing is to say "about" and to say in
   the picker that overlaps are counted twice, rather than to invent a precision
   the data cannot support. Named individuals already inside a chosen group ARE
   deduplicated, because that relationship IS modelled. */
export function reach(a: Audience, allGroups: Group[], allUsers: User[]): number {
  if (a.everyone) return HEADCOUNT_ALL
  const fromGroups = a.groupIds.reduce((n, id) => n + (allGroups.find((g) => g.id === id)?.memberCount ?? 0), 0)
  const named = a.userIds.filter((id) => {
    const u = allUsers.find((x) => x.id === id)
    return u ? !memberGroupIds(u).some((g) => a.groupIds.includes(g)) : false
  }).length
  return fromGroups + named
}

/* The audience as a bar says it: one phrase for the selection, one number for
   its size, and the two facts that decide how it is drawn.

   Extracted because two bars now print it — the trail's tall `PolicyBar` and
   the board's slim `BoardBar` — and the four derivations are exactly the kind
   of thing that drifts when it is copied: whether "Everyone" suppresses the
   count, whether three named people should read "3 people · 3 people", and
   what counts as an audience that governs nobody at all. */
export interface AudienceSummary {
  /** "Everyone", or "2 groups · 1 person". Empty when nobody is selected. */
  label: string
  /** People reached, for the muted half. */
  total: number
  /* Suppressed when the selection is only named individuals: "3 people · 3
     people" is a number restating itself. */
  showTotal: boolean
  /** Nothing selected — the rules cannot run. */
  nobody: boolean
}

export function audienceSummary(a: Audience, allGroups: Group[], allUsers: User[]): AudienceSummary {
  const { everyone, groupIds, userIds } = a
  const parts = [
    groupIds.length > 0 && `${groupIds.length} group${groupIds.length === 1 ? '' : 's'}`,
    userIds.length > 0 && `${userIds.length} ${userIds.length === 1 ? 'person' : 'people'}`,
  ].filter(Boolean) as string[]
  return {
    label: everyone ? 'Everyone' : parts.join(' · '),
    total: reach(a, allGroups, allUsers),
    showTotal: everyone || groupIds.length > 0,
    nobody: !everyone && groupIds.length === 0 && userIds.length === 0,
  }
}

export const zones: Zone[] = [
  /* No shipped defaults.

     "Allowed locations" and "Blocked locations" used to be here, locked, on
     every tenant. They were built around a zone being an address set AND a
     location set evaluated together — and that pairing is gone, so a pair of
     undeletable zones named after it describes a concept the product no longer
     has. A day-one tenant now starts with none, which is also the honest
     answer: nothing is restricted until somebody says so. */
  /* Worked example 1 — address only. Inside the zone regardless of where it
     geolocates, which is what an office egress block should mean. */
  {
    id: 'office',
    kind: 'allowed',
    name: 'Office Network',
    ip: ['10.0.0.0/8', '192.168.1.0/24', '203.0.113.5', '198.51.100.0/24', '172.16.0.0/12', '2001:db8::/32'],
    asn: [],
    location: emptyLocation(),
    usedIn: 6,
  },
  /* Worked example 2 — location only. The remote-workforce case: the addresses
     rotate, so they cannot be enumerated. */
  {
    id: 'eu',
    kind: 'custom',
    name: 'EU Countries',
    ip: [],
    asn: [],
    location: { countries: ['Germany', 'France'], states: [], cities: [], ranges: [] },
    usedIn: 2,
  },
  {
    id: 'asn',
    kind: 'allowed',
    name: 'Corporate ASN',
    ip: [],
    asn: ['AS64512'],
    location: emptyLocation(),
    usedIn: 1,
  },
  /* Worked example 3 — the AND genuinely narrowing. One operator spans several
     countries and one country holds many operators, so neither half alone says
     what this zone says. */
  {
    id: 'jio-in',
    kind: 'custom',
    name: 'Reliance Jio · India',
    ip: [],
    asn: ['AS55836'],
    location: { countries: ['India'], states: [], cities: [], ranges: [] },
    usedIn: 0,
  },
  {
    id: 'pune-hq',
    name: 'Pune HQ · 25km',
    kind: 'custom',
    ip: [],
    asn: [],
    /* The range alone. It carried India and Maharashtra beside it, and the
       location half is ORed, so the zone matched all of India — not what its
       name says. The centre is finer than the catalogue's Pune (18.5, 73.9). */
    location: {
      countries: [],
      states: [],
      cities: [],
      ranges: [{ km: 25, lat: 18.5204, lon: 73.8567, label: 'Pune', placeId: 'in-maharashtra-pune' }],
    },
    usedIn: 0,
  },
  {
    id: 'anon',
    kind: 'blocked',
    name: 'Anonymizers',
    ip: ['185.220.101.0/24', '185.220.102.0/24'],
    asn: ['AS9009', 'AS16276'],
    location: emptyLocation(),
    usedIn: 4,
  },

  /* --- The named lists the use-case document needs ---------------------------

     A zone is this engine's only named-list primitive, and the document's
     finding #12 is exactly about that: inline value lists — office CIDRs,
     sanctioned countries — copied into every rule that needs them go stale
     independently. These three are the lists the twenty-three scenarios name,
     referenced rather than retyped.

     `sanctioned` is a location list where the other two are address lists, which
     is the same object doing two different jobs. That is the engine's shape, not
     a choice made here. */
  // --- appended to `zones` in data.ts ---
  {
    id: 'office-cidr',
    kind: 'allowed',
    name: 'Office egress · 203.0.113.0/24',
    ip: ['203.0.113.0/24'],
    asn: [],
    location: emptyLocation(),
    usedIn: 4,
  },

  {
    id: 'corp-network',
    kind: 'allowed',
    name: 'Corp network — HQ range + branch block',
    // classifyIp() in zone-validation.ts accepts 'a.b.c.d-e.f.g.h' as 'ipv4-range'.
    ip: ['198.51.100.1-198.51.100.254', '203.0.113.0/26'],
    asn: [],
    location: emptyLocation(),
    usedIn: 1,
  },

  /* Named list object for the sanctioned countries — Finding #12. Zone is the
     engine's only named-list primitive and its location half is a country list.
     Append to `zones`. Values are free string[], unconstrained by the `country`
     condition's five-item option list. */
  {
    id: 'sanctioned',
    kind: 'blocked',
    name: 'Sanctioned countries',
    ip: [],
    asn: [],
    location: {
      countries: ['Iran', 'North Korea', 'Syria', 'Cuba'],
      states: [],
      cities: [],
      ranges: [],
    },
    usedIn: 1,
  },

  /* --- The zones the rules used to carry inline ------------------------------

     Nine, and every one of them is a value that used to be typed into a
     condition. `cond('ip', 'is', ['203.0.113.0/24'])` and `cond('country',
     'is', ['India', 'United States'])` are gone from the catalogue, so the
     addresses and the countries they held had to land somewhere — and a zone is
     this engine's only named-list primitive. This is that landing.

     Naming: each one says what it CONTAINS, not what it is for. "Office egress ·
     203.0.113.0/24" survives a policy being renamed; "HR portal allowlist" does
     not survive the same block being used by a second policy, which is the
     stale-copy problem the whole consolidation exists to fix.

     `japan` is not new work — data.ts already had a rule reading `in zone
     ['japan']` against a zone that has never existed. It matched nothing and
     nothing said so, because a dangling zone reference just quietly fails. It
     is load-bearing now, so it is here.

     Three reuses that look right and are wrong, on the record so nobody tries
     them: `office` holds 198.51.100.0/24 AND 10/8, 192.168.1.0/24, 172.16.0.0/12
     and a v6 block — using it for an office CIDR widens the rule fivefold.
     `corp-network` looks like 198.51.100.0/24 but is a RANGE excluding .0 and
     .255, and it also carries 203.0.113.0/26. `eu` is Germany AND France, so it
     cannot stand in for Germany. `office-cidr` genuinely is exactly
     203.0.113.0/24 and is reused unchanged, seven times.

     `usedIn` is a stated number here as it is everywhere else in this array —
     the Zones screen derives the truth from `policiesUsing`, and this field is
     the seed's claim, not a computation. */
  {
    id: 'japan',
    kind: 'custom',
    name: 'Japan',
    ip: [],
    asn: [],
    location: { countries: ['Japan'], states: [], cities: [], ranges: [] },
    usedIn: 1,
  },
  {
    id: 'india',
    kind: 'allowed',
    name: 'India',
    ip: [],
    asn: [],
    location: { countries: ['India'], states: [], cities: [], ranges: [] },
    usedIn: 2,
  },
  {
    id: 'home-countries',
    kind: 'allowed',
    name: 'Home countries · India and United States',
    ip: [],
    asn: [],
    location: { countries: ['India', 'United States'], states: [], cities: [], ranges: [] },
    usedIn: 2,
  },
  {
    id: 'ma-countries',
    kind: 'custom',
    name: 'Integration countries · India and Germany',
    ip: [],
    asn: [],
    location: { countries: ['India', 'Germany'], states: [], cities: [], ranges: [] },
    usedIn: 2,
  },
  /* Split out of `office-vpn` so the hybrid-work rule keeps its shape. That
     rule is the fixture that demonstrates (A OR B) AND (C OR D) — folding its
     two address legs into one zone would have left a group of one and quietly
     deleted the only example of the form in the seed. */
  {
    id: 'vpn-egress',
    kind: 'allowed',
    name: 'VPN egress · 198.51.100.0/24',
    ip: ['198.51.100.0/24'],
    asn: [],
    location: emptyLocation(),
    usedIn: 1,
  },
  {
    id: 'office-vpn',
    kind: 'allowed',
    name: 'Office and VPN egress',
    ip: ['203.0.113.0/24', '198.51.100.0/24'],
    asn: [],
    location: emptyLocation(),
    usedIn: 3,
  },
  /* One host, and it must stay one host. The break-glass rule confines
     emergency access to the war-room terminal; `office-cidr` would widen that
     to 256 addresses and `office` names 203.0.113.5, which is a DIFFERENT
     machine. */
  {
    id: 'war-room',
    kind: 'allowed',
    name: 'War-room terminal · 203.0.113.10',
    ip: ['203.0.113.10'],
    asn: [],
    location: emptyLocation(),
    usedIn: 1,
  },
  /* Three offices, each an address block AND a country, which is the pairing a
     zone is for. Each replaces a two-condition card — `country is India` AND
     `ip is 203.0.113.0/24` — with one unscoped zone condition that means
     exactly the same conjunction, because a zone's halves are ANDed. */
  {
    id: 'in-office',
    kind: 'allowed',
    name: 'India office · 203.0.113.0/24',
    ip: ['203.0.113.0/24'],
    asn: [],
    location: { countries: ['India'], states: [], cities: [], ranges: [] },
    usedIn: 1,
  },
  {
    id: 'de-office',
    kind: 'allowed',
    name: 'Germany office · 198.51.100.0/24',
    ip: ['198.51.100.0/24'],
    asn: [],
    location: { countries: ['Germany'], states: [], cities: [], ranges: [] },
    usedIn: 1,
  },
  {
    id: 'us-office',
    kind: 'allowed',
    name: 'US office · 192.0.2.0/24',
    ip: ['192.0.2.0/24'],
    asn: [],
    location: { countries: ['United States'], states: [], cities: [], ranges: [] },
    usedIn: 1,
  },
]

/** Known operators, so an ASN can be shown as more than a number. */
export const ASN_DIRECTORY: Record<string, string> = {
  AS15169: 'Google LLC',
  AS16509: 'Amazon AWS',
  AS55836: 'Reliance Jio',
  AS9498: 'Bharti Airtel',
  AS64512: 'Corporate (private range)',
  AS9009: 'M247 — hosting',
  AS16276: 'OVH — hosting',
}

export const methodSets: MethodSet[] = [
  /* Names must resolve against AUTH_METHODS in methods.ts — a set referencing a
     name that no longer exists silently contains nothing, which is why
     method-sets.test.ts asserts every one of them resolves. */
  {
    id: 'phishing-resistant',
    name: 'Phishing-resistant only',
    description: 'For rules protecting regulated data. Nothing here can be replayed, intercepted, or handed over by a user who was asked nicely.',
    methods: ['FIDO2 / Passkey', 'CAC Card'],
    usedIn: 2,
  },
  {
    id: 'standard',
    name: 'Standard workforce',
    description: 'The everyday set. Broad enough that nobody is locked out on a bad travel day, and deliberately not used on anything holding regulated records.',
    methods: ['miniOrange Push', 'miniOrange OTP', 'Google Authenticator', 'OTP over Email', 'Security Questions'],
    usedIn: 4,
  },
]

// --- Rule helpers ------------------------------------------------------------

let ruleSeq = 0
/* Exported for the showcase tenant (showcase-seed.ts), which builds its rules
   from the same counter so no two rules anywhere share an id. */
export function rule(over: Partial<Rule> & Pick<Rule, 'name'>): Rule {
  ruleSeq += 1
  /* A who sits immediately before `when`, the one place `withWho` in
     rule-who.ts also puts it, so a seeded rule whose people are cleared and
     chosen again stringifies exactly as it was seeded. Spread-if-set: a rule
     with no who gains no key. */
  const { who, ...rest } = over
  return {
    id: `r${ruleSeq}`,
    enabled: true,
    ...(who ? { who } : null),
    when: anySignIn(),
    decision: '2fa',
    firstFactor: 'Password',
    secondFactor: 'any',
    rememberMfa: false,
    allowDisable2fa: false,
    matchEstimate: 120,
    ...rest,
  }
}

let condSeq = 0
let cardSeq = 0
const nextCondId = () => `c${(condSeq += 1)}`
const nextCardId = () => `k${(cardSeq += 1)}`

/* `cond` has lost its fourth positional `joiner` argument.

   That is deliberate: it turns every authored call site into an arity error
   rather than a silent no-op, which is the only reliable way to find seventy of
   them. */
export function cond(
  typeId: string,
  operator: string,
  values: string[] = [],
  scope?: ZoneScope,
  /* The two fields that belong to one type each: which attribute a
     `user-attr`/`custom-attr` is about, and which zone a `time` window is read
     in. A fifth positional argument would have been unreadable at the call
     site — `cond('time','between',['09:00','19:00'], undefined, 'Asia/Kolkata')`
     — so they arrive named. */
  extra?: { key?: string; tz?: string },
): Condition {
  /* Spread-if-set rather than the fields unconditionally. `{ scope: undefined }`
     and `{}` are the same object to every reader and two different strings to
     `JSON.stringify`, which is what the whole estate's dirty checking compares
     — so an authored `cond(...)` with no scope has to be byte-identical to one
     written before this parameter existed. Same for the two below. */
  return {
    id: nextCondId(),
    typeId,
    operator,
    values,
    /* One half for every zone named, which is what a seed or a spec saying
       `'ip'` has always meant. */
    ...(scope && values.length > 0 ? { scopes: Object.fromEntries(values.map((v) => [v, scope])) } : null),
    ...(extra?.key ? { key: extra.key } : null),
    ...(extra?.tz ? { tz: extra.tz } : null),
  }
}

/** One alternative. Throws on empty, because an empty card matches everything. */
export function card(...conditions: Condition[]): ConditionCard {
  if (conditions.length === 0) throw new Error('A card must hold at least one condition')
  return { id: nextCardId(), conditions }
}

/* A group with nothing in it yet.

   `card()` throws on empty for a good reason: an empty card matches
   everything, and one arriving from a composer would quietly turn a rule into
   a catch-all. But "Add group" has to produce something before it can produce
   a condition — the alternative is what the editor used to do, which was open
   the attribute picker and build the group around whatever you chose, so
   "add a group" and "add a condition" were the same gesture with different
   labels.

   So the empty state is allowed, deliberately and only here. It is not
   silent: `diagnose` reports it as PE320 the moment it exists, and the publish
   gate blocks on it. An empty group names itself rather than being impossible
   to make. */
export function emptyGroup(): ConditionCard {
  return { id: nextCardId(), conditions: [], grouped: true }
}

/** A named alternative — the label the author gave this card. */
export function namedCard(label: string, ...conditions: Condition[]): ConditionCard {
  return { ...card(...conditions), label }
}

export function when(...cards: ConditionCard[]): Predicate {
  return { cards }
}

/** The catch-all: no conditions, so it decides every sign-in that reaches it. */
export const anySignIn = (): Predicate => ({ cards: [] })

/* Deep clone with fresh ids, mandatory wherever a rule is reused.

   `store.copyRuleInto` and the three synthetic-tenant builders in fixtures.ts
   all shallow-spread rules today, so the same `Condition` object is aliased
   across policies estate-wide. That was harmless while ids were only React
   keys. It is not harmless now: diagnostics build finding ids as
   `${rule.id}-${condition.id}`, and the composer addresses cards and conditions
   by id — aliased ids mean editing one policy edits another. */
export function reidRule(r: Rule): Rule {
  ruleSeq += 1
  return {
    ...r,
    id: `r${ruleSeq}`,
    /* Copied, not shared.

       This re-id'd the rule, its cards and its conditions and then handed both
       copies the same `values`, `secondFactorMethods` and `methodChain` arrays
       — a spread is one level deep. Nothing ever mutated one of those in place,
       so nothing broke, and the safety was a property of every current caller
       rather than of this function.

       That stops being good enough the moment a rule outlives the policy it
       came from. `duplicate` and `copyRuleInto` re-id and immediately hand the
       result to a setter; a saved rule is held for the session and inserted
       into many policies, so a single shared array would reach all of them. */
    secondFactorMethods: r.secondFactorMethods ? [...r.secondFactorMethods] : undefined,
    methodChain: r.methodChain ? [...r.methodChain] : undefined,
    /* Who, copied list by list for the same reason. Spread-if-set, so a rule
       with no who stays byte-identical under `JSON.stringify`. */
    ...(r.who
      ? {
          who: {
            groupIds: [...r.who.groupIds],
            userIds: [...r.who.userIds],
            ...(r.who.exceptGroupIds ? { exceptGroupIds: [...r.who.exceptGroupIds] } : null),
            ...(r.who.exceptUserIds ? { exceptUserIds: [...r.who.exceptUserIds] } : null),
          },
        }
      : null),
    when: {
      join: r.when.join,
      cards: r.when.cards.map((k) => ({
        ...k,
        id: nextCardId(),
        conditions: k.conditions.map((c) => ({ ...c, id: nextCondId(), values: [...c.values] })),
      })),
    },
  }
}

export const policies: Policy[] = [

  /* --- The policies, from the use-case document ------------------------------

     Twenty-eight policies covering the twenty-three scenarios in
     `ruleset-usecase-scenarios.md`. They replace ten invented ones.

     The invented ten were written to exercise the builder — a finance policy, a
     zero-trust baseline, a contractor limit — and they did that. What they could
     not do is answer the question this pass is about: can the engine express what
     the product has actually promised? A fixture you wrote to fit the model
     always fits the model. These were written from a document the model has never
     seen, and where one of them cannot be expressed the comment above it says so
     rather than the policy quietly becoming a different policy.

     Twenty-eight rather than twenty-three because four scenarios need more than
     one policy each: S5 assigns three group policies plus the application's own
     baseline, S9 pairs the Finance policy with a baseline, and S17 covers two
     applications. That is the document's own shape — a policy is reusable and an
     assignment binds it. There is still no assignment table — a policy carries
     its own `audience` rather than being bound to one — but the half of that
     gap that produced duplicate rows is closed: `appIds` is a list, so S17 is
     one policy over two applications rather than two policies over one each.
     What is still missing is the reusable binding itself, and priority with it.

     Every one of these keeps its Default Rule as `fallback`, which the model
     already had right: the last row of a policy is a rule, so it can DENY with a
     reason or ALLOW with a chain. The document's finding #3 asks for exactly
     that. */
  {
    id: 'global-default',
    name: 'Global Default Policy',
    type: 'App Access',
    /* No application, and that is what makes it the default: it is where a
       sign-in lands when no app-specific policy covers it. Empty rather than
       every-app: breadth here is `isSystem`, never a long list. */
    appIds: [],
    status: 'always-on',
    lastModified: 'System',
    modifiedBy: 'System',
    isSystem: true,
    audience: EVERYONE,
    rules: [
      rule({
        name: 'Baseline access',
        decision: '1fa',
        matchEstimate: 1240,
      }),
    ],
  },

  /* --- The showcase, at the head of the list ---------------------------------

     Ten policies, and they are first in the array on purpose: the table's
     default sort returns 0 for the "modified" key, so a stable sort leaves the
     array order alone and the system policy is pinned above everything by
     `Policies.tsx`. These sit directly under it.

     They exist to demonstrate a specific list of requirements end to end, and
     the first seven are deliberately SMALL — one requirement each, two or three
     rules, nothing else going on. A policy that demonstrates four things
     demonstrates none of them, because a reader cannot tell which clause
     produced the outcome they are looking at. The three at the end are the
     opposite and are labelled so: they compose the same profiles into chains
     long enough to be worth reading as chains.

     Every one of them reaches the device through a profile from the Device
     profiles library rather than through inline values, which is the rule this
     catalogue was narrowed to enforce. That is also what makes them honest as a
     demonstration: the requirement is configured in one place, the policy names
     it, and the "used by" count on the profile is true. */

  {
    id: 'sc1-os-compliance',
    name: 'Device OS Compliance — allow or deny',
    type: 'App Access',
    appIds: [], // detached from corporate-email: one sign-in policy per application (owner, 14 Oct 2026)
    status: 'draft', // no application left, so a draft
    lastModified: '2 hours ago',
    modifiedBy: 'Priya Sharma',
    audience: EVERYONE,
    /* THREE outcomes on one axis, which is the whole reason `warn` exists.

       The two profiles are what make the middle band expressible: `fp-patched`
       is the current builds and `fp-os-floor` is the oldest supported ones, so
       a device between them satisfies the second and fails the first. Before
       the flag outcome this policy had to pick — let the whole middle band
       straight in and say nothing, or step them up and train an entire estate
       to treat a version notice as an MFA prompt. */
    rules: [
      rule({
        name: 'Current builds — straight in',
        when: when(card(cond('fingerprint', 'matches', ['fp-patched']))),
        decision: '1fa',
        matchEstimate: 812,
      }),
      rule({
        name: 'Behind, but still supported — let in',
        when: when(card(cond('fingerprint', 'matches', ['fp-os-floor']))),
        decision: '1fa',
        matchEstimate: 305,
      }),
    ],
    /* Below the floor. Nothing above matched, which on this policy means the
       device failed even the oldest supported build — so the default is the
       deny rather than a catch-all allow. */
    fallback: rule({ name: 'Below the supported floor', when: anySignIn(), decision: 'deny', matchEstimate: 123 }),
  },

  {
    id: 'sc2-device-integrity',
    name: 'Untrusted device — rooted, jailbroken or tampered',
    type: 'App Access',
    appIds: [], // detached from pam: one sign-in policy per application (owner, 14 Oct 2026)
    status: 'draft', // no application left, so a draft
    lastModified: '4 hours ago',
    modifiedBy: 'Ravi Menon',
    audience: audienceOf(['privileged', 'it-admins']),
    /* One rule, and the point is WHERE the deny lives.

       The risk catalogue's `root` attribute carries "When detected → Deny /
       Challenge / Flag only", which puts the outcome inside the library object:
       every policy referencing that profile inherits the same answer, and a
       tenant that wants a rooted phone denied on the privileged gateway and
       flagged on the wiki cannot have both. `fp-integrity` states the condition
       and says nothing about consequences, so this policy can answer deny and
       the next one can answer something else. */
    rules: [
      rule({
        name: 'Integrity check failed',
        when: when(card(cond('fingerprint', 'does not match', ['fp-integrity']))),
        decision: 'deny',
        matchEstimate: 18,
      }),
    ],
    fallback: rule({
      name: 'Trusted device',
      when: anySignIn(),
      decision: '2fa',
      firstFactor: 'Password',
      secondFactor: 'specific',
      secondFactorMethods: ['FIDO2 / Passkey', 'CAC Card'],
      matchEstimate: 14,
    }),
  },

  {
    id: 'sc3-screen-lock',
    name: 'Mobile access requires a screen lock',
    type: 'App Access',
    appIds: ['box'],
    status: 'active',
    lastModified: 'Yesterday',
    modifiedBy: 'Priya Sharma',
    audience: EVERYONE,
    /* TWO conditions, and the first one is not decoration.

       "Does not match `fp-mobile-locked`" is true of every laptop in the
       tenant — a laptop is not a locked handset — so that condition alone
       denies the desktop estate. `fp-mobile` narrows the statement to the
       population this rule was written about, which is why a profile that names
       a form factor and nothing else earns its place in the library. */
    rules: [
      rule({
        name: 'Handset with no passcode',
        when: when(
          card(
            cond('fingerprint', 'matches', ['fp-mobile']),
            cond('fingerprint', 'does not match', ['fp-mobile-locked']),
          ),
        ),
        decision: 'deny',
        matchEstimate: 47,
      }),
    ],
    fallback: rule({ name: 'Locked handset, or not a handset', when: anySignIn(), decision: '2fa', matchEstimate: 1193 }),
  },

  {
    id: 'sc4-client-version',
    name: 'Minimum miniOrange Authenticator and Agent version',
    type: 'App Access',
    appIds: [], // detached from monitoring: one sign-in policy per application (owner, 14 Oct 2026)
    status: 'draft', // no application left, so a draft
    lastModified: 'Yesterday',
    modifiedBy: 'Jaspreet T.',
    audience: audienceOf(['engineering', 'devops']),
    /* A flag rather than a deny, and this is the case the third outcome was
       argued from.

       A client version floor is a rollout control: the tenant switched number
       matching on, the handsets that predate the release cannot do it, and the
       answer is to find those people — not to lock an on-call engineer out of
       the monitoring console at three in the morning because their phone has
       not taken an app update. The flag is what turns "we should upgrade
       everyone" into a list of who. */
    rules: [
      rule({
        name: 'Client behind the floor',
        when: when(card(cond('fingerprint', 'does not match', ['fp-client-current']))),
        decision: '1fa',
        matchEstimate: 96,
      }),
    ],
    fallback: rule({
      name: 'Current client',
      when: anySignIn(),
      decision: '2fa',
      firstFactor: 'Password',
      secondFactor: 'specific',
      secondFactorMethods: ['miniOrange Push'],
      matchEstimate: 242,
    }),
  },

  {
    id: 'sc5-risk-factors',
    name: 'Risk-tiered verification — stronger factors as risk rises',
    type: 'App Access',
    appIds: [], // detached from crm: one sign-in policy per application (owner, 14 Oct 2026)
    status: 'draft', // no application left, so a draft
    lastModified: '3 hours ago',
    modifiedBy: 'Ravi Menon',
    audience: EVERYONE,
    /* The risk-tier requirement, and `secondFactor: 'specific'` is the half of
       it that is easy to miss.

       "Map risk tiers to allowed factors" is the ordering of these rules.
       "Disallow fallback to weaker methods" is the mode: a named list is a
       closed list, so a user enrolled in both a passkey and email OTP is
       offered the passkey and nothing else on the top rule. `'any'` would have
       let the tier be satisfied by whatever the person happened to have, which
       is the failure the requirement is written against.

       Thresholds descend, because the chain stops at the first match and a
       low threshold written first would swallow every tier below it. */
    rules: [
      rule({
        name: 'High risk — phishing-resistant only',
        when: when(card(cond('device-risk', 'above', ['70']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['FIDO2 / Passkey', 'CAC Card'],
        matchEstimate: 34,
      }),
      rule({
        name: 'Elevated risk — verified push',
        /* One method, deliberately. The tenant's Push method is configured with
           number matching on, so naming Push here is naming the number-matched
           ceremony — and naming it ALONE is what stops a user falling back to a
           plain OTP that the same enrolment would otherwise satisfy. */
        when: when(card(cond('device-risk', 'above', ['40']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        matchEstimate: 168,
      }),
      rule({
        name: 'Low risk — one factor',
        when: when(card(cond('device-risk', 'below', ['20']))),
        decision: '1fa',
        matchEstimate: 604,
      }),
    ],
    fallback: rule({ name: 'Everything in between', when: anySignIn(), decision: '2fa', matchEstimate: 434 }),
  },

  {
    id: 'sc6-device-compliance',
    name: 'Device compliance — OS, integrity, lock and client together',
    type: 'App Access',
    appIds: [], // detached from vault: one sign-in policy per application (owner, 14 Oct 2026)
    status: 'draft', // no application left, so a draft
    lastModified: '5 hours ago',
    modifiedBy: 'Priya Sharma',
    audience: audienceOf(['legal', 'executives']),
    /* The composite requirement, and the one policy here that references the
       fat profile.

       `fp-compliant` carries all four legs — OS floors, integrity, screen lock,
       client version — because "is this device compliant" is asked as one
       question. Spelling the legs out as four conditions would produce a card
       that reads as four separate tests when it is one policy decision, and
       would drift from the next policy that asked the same question.

       The ladder underneath is where the composite pays: compliant AND risky is
       not the same as compliant, and a device that is merely untampered is a
       third state worth naming rather than folding into the deny. */
    rules: [
      rule({
        name: 'Compliant, but the sign-in looks risky',
        when: when(
          card(
            cond('fingerprint', 'matches', ['fp-compliant']),
            cond('device-risk', 'above', ['50']),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['FIDO2 / Passkey'],
        matchEstimate: 11,
      }),
      rule({
        name: 'Fully compliant',
        when: when(card(cond('fingerprint', 'matches', ['fp-compliant']))),
        decision: '1fa',
        matchEstimate: 24,
      }),
      rule({
        name: 'Untampered, but not fully compliant',
        when: when(card(cond('fingerprint', 'matches', ['fp-integrity']))),
        decision: '1fa',
        matchEstimate: 9,
      }),
    ],
    fallback: rule({ name: 'Compliance could not be established', when: anySignIn(), decision: 'deny', matchEstimate: 4 }),
  },

  {
    id: 'sc7-browser-floor',
    name: 'Outdated browser enforcement',
    type: 'App Access',
    appIds: [], // detached from wiki: one sign-in policy per application (owner, 14 Oct 2026)
    /* Active. Seeded Active, not Monitoring: Monitoring is reached by switching (owner, 25 Sep 2026). */
    status: 'draft', // no application left, so a draft
    lastModified: '2 days ago',
    modifiedBy: 'Jaspreet T.',
    audience: EVERYONE,
    /* DISJOINT, not nested, and the second condition on the warn rule is the
       whole reason.

       It was written as the natural pair — a specific deny, then a broader warn
       catching the rest — which is the right shape for a chain read top to
       bottom and the wrong shape for a chain anything might REORDER. The
       gauntlet's retune moves a rule it has changed, and the moment the broad
       warn sits above the narrow deny the deny can never run: same conditions
       plus one more, evaluated second. The linter says so, which is how this
       was caught.

       Naming the network on both rules makes them mutually exclusive instead of
       nested. Neither can shadow the other whatever order they end up in, and
       the pair reads better besides — "off the network" and "on the network"
       are the two halves of a stated decision, where a bare "everything else"
       leaves a reader working out what is left. */
    rules: [
      rule({
        name: 'Outdated browser, off the corporate network',
        when: when(
          card(
            cond('fingerprint', 'does not match', ['fp-browser-current']),
            cond('zone', 'not in zone', ['office']),
          ),
        ),
        decision: 'deny',
        matchEstimate: 58,
      }),
      rule({
        name: 'Outdated browser, on the corporate network',
        when: when(
          card(
            cond('fingerprint', 'does not match', ['fp-browser-current']),
            cond('zone', 'in zone', ['office']),
          ),
        ),
        decision: '1fa',
        matchEstimate: 141,
      }),
    ],
    fallback: rule({ name: 'Supported browser', when: anySignIn(), decision: '1fa', matchEstimate: 1041 }),
  },

  /* --- The three that compose ------------------------------------------------

     Everything above demonstrates one requirement. These demonstrate what the
     requirements do to each other, which is a different thing and is the reason
     an access policy is a chain rather than a form.

     Two properties are on show. Order carries meaning — a rule that runs second
     only sees what the first did not claim, so "compliant" further down means
     "compliant and not already denied for something worse". And every rule is
     DISJOINT from or strictly narrower-than-and-above its neighbours: a broad
     rule sitting above a narrow one puts the narrow one out of reach, which the
     linter reports as an error and which `sc7` was authored wrongly for before
     the linter caught it. */

  {
    id: 'sc8-trading-posture',
    name: 'Trading Platform — full posture ladder',
    type: 'App Access',
    appIds: [], // detached from trading: one sign-in policy per application (owner, 14 Oct 2026)
    status: 'draft', // no application left, so a draft
    lastModified: '1 hour ago',
    modifiedBy: 'Ravi Menon',
    audience: audienceOf(['traders']),
    /* Six rules, read as a ladder of severity: the two things that end the
       conversation, then the two that describe a good sign-in, then the two
       that are worth recording.

       Integrity is FIRST and that ordering is the argument, not a preference. A
       tampered device can report a screen lock it does not have and an OS
       version it is not running, so every check below this one is worthless
       until it passes. Putting it anywhere else would let a rooted handset
       satisfy rule 3 and walk in on one factor. */
    rules: [
      rule({
        name: 'Tampered device — nothing else matters',
        when: when(card(cond('fingerprint', 'does not match', ['fp-integrity']))),
        decision: 'deny',
        matchEstimate: 3,
      }),
      rule({
        name: 'Handset with no passcode',
        when: when(
          card(
            cond('fingerprint', 'matches', ['fp-mobile']),
            cond('fingerprint', 'does not match', ['fp-mobile-locked']),
          ),
        ),
        decision: 'deny',
        matchEstimate: 2,
      }),
      rule({
        name: 'Compliant, on the floor, in market hours',
        /* Three conditions and all three are load-bearing: the desk, the clock
           and the device. A trader at the desk during the session on a
           compliant machine is the one population this platform lets through on
           a single factor, and every clause narrows it to exactly them. */
        when: when(
          card(
            cond('fingerprint', 'matches', ['fp-compliant']),
            cond('zone', 'in zone', ['office']),
            cond('time', 'between', ['08:00', '17:00'], undefined, { tz: 'Asia/Kolkata' }),
          ),
        ),
        decision: '1fa',
        matchEstimate: 29,
      }),
      rule({
        name: 'Compliant, but off the floor or out of hours',
        when: when(card(cond('fingerprint', 'matches', ['fp-compliant']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['FIDO2 / Passkey'],
        matchEstimate: 8,
      }),
      rule({
        name: 'Client behind the floor — let in',
        when: when(card(cond('fingerprint', 'does not match', ['fp-client-current']))),
        decision: '1fa',
        matchEstimate: 4,
      }),
    ],
    fallback: rule({
      name: 'Anything else — phishing-resistant only',
      when: anySignIn(),
      decision: '2fa',
      firstFactor: 'Password',
      secondFactor: 'specific',
      secondFactorMethods: ['FIDO2 / Passkey', 'CAC Card'],
      matchEstimate: 1,
    }),
  },

  {
    id: 'sc9-contractor-onboarding',
    name: 'Contractor devices — compliance gate before access',
    type: 'App Access',
    /* Not `dms`: that app already has its own policy (M&A Integration). */
    appIds: [], // detached from jira: one sign-in policy per application (owner, 14 Oct 2026)
    status: 'draft', // no application left, so a draft
    lastModified: '8 hours ago',
    modifiedBy: 'Jaspreet T.',
    audience: audienceOf(['contractors']),
    /* The same requirements pointed at a population the tenant does not manage,
       which changes which answer is right at almost every step.

       On a corporate estate an outdated client is a flag, because IT can push
       the update and wants the list. A contractor's phone is not IT's to push,
       so the same finding is a hard floor here — the difference is not the
       requirement, it is who can act on it. The browser rule goes the other
       way for the same reason: nobody can update a contractor's browser
       remotely either, and denying on it would lock out the population this
       policy exists to admit. */
    rules: [
      rule({
        name: 'Rooted, jailbroken or tampered',
        when: when(card(cond('fingerprint', 'does not match', ['fp-integrity']))),
        decision: 'deny',
        matchEstimate: 11,
      }),
      rule({
        name: 'Handset with no passcode',
        when: when(
          card(
            cond('fingerprint', 'matches', ['fp-mobile']),
            cond('fingerprint', 'does not match', ['fp-mobile-locked']),
          ),
        ),
        decision: 'deny',
        matchEstimate: 19,
      }),
      rule({
        name: 'Below the supported OS floor',
        when: when(card(cond('fingerprint', 'does not match', ['fp-os-floor']))),
        decision: 'deny',
        matchEstimate: 14,
      }),
      rule({
        name: 'Current OS and client, low risk',
        when: when(
          card(
            cond('fingerprint', 'matches', ['fp-patched']),
            cond('fingerprint', 'matches', ['fp-client-current']),
            cond('device-risk', 'below', ['30']),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        matchEstimate: 63,
      }),
      rule({
        name: 'Outdated browser — let in',
        when: when(card(cond('fingerprint', 'does not match', ['fp-browser-current']))),
        decision: '1fa',
        matchEstimate: 22,
      }),
    ],
    fallback: rule({
      name: 'Supported, but not current',
      when: anySignIn(),
      decision: '2fa',
      firstFactor: 'Password',
      secondFactor: 'specific',
      secondFactorMethods: ['miniOrange Push', 'Google Authenticator'],
      matchEstimate: 25,
    }),
  },

  {
    id: 'sc10-exec-adaptive',
    name: 'Executives — risk and posture together',
    type: 'App Access',
    appIds: ['m365'],
    status: 'active',
    lastModified: '30 minutes ago',
    modifiedBy: 'Priya Sharma',
    audience: audienceOf(['executives']),
    /* Both axes at once, and the interesting rules are the ones where they
       disagree.

       Risk and posture are usually discussed as if they ranked the same
       sign-ins, and they do not: a compliant laptop in an unfamiliar city
       scores high risk, and a neglected handset on the office wifi scores low.
       Rules 1 and 2 are those two cases. Taking the strict answer in both is
       what stops the two axes cancelling each other out — which is exactly
       what a single combined score would do. */
    rules: [
      rule({
        name: 'High risk — phishing-resistant, whatever the device',
        when: when(card(cond('device-risk', 'above', ['70']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['FIDO2 / Passkey', 'CAC Card'],
        matchEstimate: 2,
      }),
      rule({
        name: 'Non-compliant device — verify, however calm it looks',
        when: when(card(cond('fingerprint', 'does not match', ['fp-compliant']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['FIDO2 / Passkey'],
        matchEstimate: 3,
      }),
      rule({
        name: 'Compliant and quiet, from a known place',
        when: when(
          card(
            cond('device-risk', 'below', ['20']),
            cond('zone', 'in zone', ['home-countries']),
          ),
        ),
        decision: '1fa',
        firstFactor: 'Any',
        matchEstimate: 6,
      }),
    ],
    fallback: rule({
      name: 'Everything else',
      when: anySignIn(),
      decision: '2fa',
      firstFactor: 'Password',
      secondFactor: 'specific',
      secondFactorMethods: ['FIDO2 / Passkey', 'miniOrange Push'],
      matchEstimate: 1,
    }),
  },

  /* Appended to `policies` in data.ts. `rule` is module-private, so this cannot
     live anywhere else without exporting it first.

     APP: the scenario says "Production Monitoring (Grafana/PagerDuty)". Neither
     exists in `apps`. Closest is `aws` (AWS Console) — the only production-
     operations surface in the fixture. `servicenow` is the runner-up (ITSM, not
     monitoring). Nothing in the catalogue is actually a monitoring product. */
  {
    id: 's21-oncall',
    name: 'Production Monitoring — On-Call Override',
    type: 'App Access',
    appIds: ['monitoring'],
    status: 'active',
    lastModified: '6 hours ago',
    modifiedBy: 'Ravi Menon',
    audience: audienceOf(['engineering']),
    rules: [
      rule({
        name: 'Office hours, anyone in Engineering',
        when: when(
          namedCard(
            'Weekday working window',
            cond('day', 'is', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
            cond('time', 'between', ['09:00', '19:00']),
            // `Asia/Kolkata` HAS NO HOME. See gap 21-G3.
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        rememberMfa: false,
        allowDisable2fa: false,
        matchEstimate: 268,
      }),
      rule({
        /* "After-hours" is nowhere in this predicate. It is carried entirely by
           rule ordering — rule 1 ate the office-hours window. The engine's
           first-match-wins (`simulate.ts:421`) preserves that faithfully, so this
           one thing survives the mapping intact. */
        name: 'After hours, on-call rotation only',
        who: { groupIds: ['on-call'], userIds: [] },
        when: when(namedCard('On a managed device', cond('fingerprint', 'matches', ['fp-managed']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        // SetReAuthFrequency(8h) HAS NO HOME. See gap 21-G5.
        rememberMfa: false,
        allowDisable2fa: false,
        matchEstimate: 8,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      // DENY("After-hours access is for the on-call rotation") — reason lost. 21-G6.
      matchEstimate: 34,
    }),
  },

  /* Appended to `policies` in data.ts.

     content store. Neither is a knowledge base as such.

     TARGET: "Default Group | DEFAULT" is the one target in these three scenarios
     that maps exactly — `EVERYONE`. */
  {
    id: 's22-employment',
    name: 'Knowledge Base — Employment Type Matrix',
    type: 'App Access',
    appIds: ['knowledge-base'],
    status: 'active',
    lastModified: 'Yesterday',
    modifiedBy: 'Clara Boucher',
    audience: EVERYONE,
    rules: [
      rule({
        name: 'Intern, office hours only',
        when: when(
          namedCard(
            'Intern on the office network in working hours',
            /* `user-attr is employment_type=INTERN` stood here. The two rules
               above this one — 'FTE past probation' and 'Probationary FTE' —
               were built on nothing else and are deleted; this one survives on
               its hours and its network, and now catches every employee rather
               than only the interns. The policy no longer distinguishes
               employment types at all. */
            cond('day', 'is', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
            cond('time', 'between', ['09:00', '18:00']),   // no `Asia/Kolkata`
            /* `office-cidr` holds exactly 203.0.113.0/24 and nothing else, so
               this is the same block it always was. The note that used to sit
               here argued for the inline CIDR because no zone contained it —
               that was true, and the answer was to make the zone rather than to
               keep typing the block into rules. */
            cond('zone', 'in zone', ['office-cidr'], 'ip'),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        // SetRememberMfaTimeout(0) — the ONE settings node that maps. See 22-G6.
        rememberMfa: false,
        forceMfaEachLogin: true,
        allowDisable2fa: false,
        matchEstimate: 45,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      // DENY("Access not provisioned for your employment type") — reason lost.
      matchEstimate: 225,
    }),
  },

  /* Appended to `policies` in data.ts.

     worse fits. */
  {
    id: 's23-vault',
    name: 'Legal Document Vault — Clearance Ladder',
    type: 'App Access',
    appIds: ['vault'],
    status: 'active',
    lastModified: '3 days ago',
    modifiedBy: 'Mehak Garg',
    audience: audienceOf(['legal']),
    rules: [
      rule({
        name: 'Paralegal, cleared, on matter, from the office',
        /* `user-role` and `user-attr` are both gone from the catalogue, and
           with them the clearance ladder this policy was built on. What is
           left is the matter and the office. The rule above this one —
           'Role, matter and clearance all agree' — is deleted rather than
           emptied: without clearance it was the matter group on its own, which
           is strictly broader than this rule and sat in front of it. */
        who: { groupIds: ['matter-acme'], userIds: [] },
        when: when(namedCard('On the office network', cond('zone', 'in zone', ['office-cidr'], 'ip'))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        // SetReAuthFrequency(2h) HAS NO HOME.
        rememberMfa: false,
        allowDisable2fa: false,
        matchEstimate: 9,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      // DENY("Vault access requires matter assignment and clearance") — lost.
      matchEstimate: 9,
    }),
  },

  // --- Scenario 5, appended to `policies` in data.ts ---

  /* Scenario 5, one policy. It was four (Admin, DevOps, End users, baseline) on
     the one application; an application has at most one sign-in policy
     (owner, 14 Oct 2026), so the three audiences became rules with their own
     Who and the baseline's deny became the fallback. Audience is everyone,
     because the baseline was. Each Who is its old policy's audience, most
     specific first, so each group meets the same rule as before. */
  {
    id: 's5-workspace',
    name: 'Workspace access',
    type: 'App Access',
    appIds: ['google-workspace'],
    audience: EVERYONE,
    status: 'active',
    lastModified: '3 hours ago',
    modifiedBy: 'Mehak Garg',
    rules: [
      rule({
        name: 'Admin, office only',
        who: { groupIds: ['admin'], userIds: [] },
        when: when(card(cond('zone', 'in zone', ['office-cidr'], 'ip'))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator', 'miniOrange OTP'],
        matchEstimate: 9,
      }),
      rule({
        name: 'DevOps, office IP and office device',
        who: { groupIds: ['devops'], userIds: [] },
        when: when(
          card(
            cond('zone', 'in zone', ['office-cidr'], 'ip'),
            /* One condition where there were two. "Registered" and "MDM
               enrolled" were two ways of saying the device is a known managed
               one, and a profile is where that is decided now. */
            cond('fingerprint', 'matches', ['fp-managed']),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        matchEstimate: 268,
      }),
      rule({
        name: 'End users, office IP',
        who: { groupIds: ['end-users'], userIds: [] },
        when: when(card(cond('zone', 'in zone', ['office-cidr'], 'ip'))),
        decision: '1fa',
        firstFactor: 'Password',
        secondFactor: 'any',
        matchEstimate: 921,
      }),
    ],
    // Every source policy fell back to deny, so the merged one does too.
    fallback: rule({ name: 'Default rule', when: anySignIn(), decision: 'deny', matchEstimate: 0 }),
  },

  // --- Scenario 6, appended to `policies` in data.ts ---
  {
    id: 's6-mdm-os',
    name: 'Corporate Email — MDM OS matrix',
    type: 'App Access',
    appIds: ['corporate-email'],
    audience: EVERYONE,            // Default Group → everyone
    status: 'active',
    lastModified: 'Yesterday',
    modifiedBy: 'Mehak Garg',
    rules: [
      rule({
        name: 'Managed Apple',
        when: when(card(
          cond('fingerprint', 'matches', ['fp-apple']),
        )),
        decision: '1fa',
        firstFactor: 'Specific',
        firstFactorMethod: 'FIDO2 / Passkey',   // AUTH_METHODS name; builder cannot produce it
        secondFactor: 'any',                    // required field, meaningless at 1fa
        matchEstimate: 214,
      }),
      rule({
        name: 'Managed Android and Windows',
        when: when(card(
          cond('fingerprint', 'matches', ['fp-win-android']),
        )),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 596,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',            // "Unmanaged device" — reason is lost
      matchEstimate: 430,
    }),
  },

  // --- Scenario 7, appended to `policies` in data.ts ---
  {
    id: 's7-network-factor',
    name: 'VPN Portal — factor by network',
    type: 'App Access',
    /* There is no VPN portal in `apps`. `aws` is the closest infrastructure
       gateway; the fit is poor and the fixture says so. */
    appIds: ['vpn-portal'],
    /* `employees` is the document's own target and excludes contractors, which
      EVERYONE would not. */
    audience: audienceOf(['employees']),
    status: 'active',
    lastModified: '6 hours ago',
    modifiedBy: 'Jaspreet T.',
    rules: [
      rule({
        name: 'Corp network',
        when: when(card(cond('zone', 'in zone', ['corp-network'], 'ip'))),
        decision: '1fa',
        firstFactor: 'Specific',
        firstFactorMethod: 'miniOrange Push',
        secondFactor: 'any',
        matchEstimate: 640,
      }),
      rule({
        name: 'Known mobile',
        when: when(card(
          /* `fp-byod` IS "mobile, and registered" — form factor plus the
             enrolment rules, in the profile that already says both. */
          cond('fingerprint', 'matches', ['fp-byod']),
        )),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 190,
      }),
    ],
    /* The Default Rule ALLOWS here, and the engine reads only the token '2fa'
       from it — the chain below is stored and never evaluated. */
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: '2fa',
      firstFactor: 'Password',
      secondFactor: 'specific',
      secondFactorMethods: ['Google Authenticator'],
      matchEstimate: 410,
    }),
  },

  // --- Scenario 8, appended to `policies` in data.ts ---
  {
    id: 's8-role-escalation',
    name: 'Admin Console — role escalation',
    type: 'App Access',
    appIds: ['admin-console'],
    audience: audienceOf(['it-admins']), // 'IT' → it-admins
    status: 'active',
    lastModified: '2 days ago',
    modifiedBy: 'Ravi Menon',
    rules: [
      rule({
        /* Was 'Super admin', gated on `user-role is Admin`. `user-role` is
           gone from the catalogue and nothing replaces it, so what is left is
           the policy's own audience — everybody in IT admins. The rule below it
           ('Helpdesk admin', `user-role is Member`) is deleted: with no role
           condition the two were the same rule twice. */
        name: 'Anyone in IT admins',
        when: anySignIn(),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        matchEstimate: 3,
      }),
    ],
    /* ALLOW → CHAIN [1F: Password, 2F: ALLOW_ANY (2-factor type)]
                + SetReAuthFrequency(12h)
       Only the token '2fa' is read. `secondFactor: 'any'` is the closest thing to
       ALLOW_ANY and carries no factor-type constraint. SetReAuthFrequency(12h)
       has no field and is DROPPED ENTIRELY. */
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: '2fa',
      firstFactor: 'Password',
      secondFactor: 'any',
      matchEstimate: 5,
    }),
  },

  // --- Scenario 9, appended to `policies` in data.ts ---

  /* Payroll, one policy: Finance and the baseline merged. Audience is everyone
     (the baseline's); the Finance office rule carries the finance group as its
     Who; the baseline's deny stays as the fallback (both were deny). */
  {
    id: 's9-finance',
    name: 'Payroll access',
    type: 'App Access',
    appIds: ['payroll'],
    audience: EVERYONE,
    status: 'active',
    lastModified: '4 days ago',
    modifiedBy: 'Mehak Garg',
    rules: [
      rule({
        name: 'CFO anywhere, hardened',
        /* `user-attr is cfo@acme.com` would be the literal reading, but user-attr
           has no evaluator case and would never match. A named person in the
           rule's who is modelled, and it is the whole rule: no conditions. */
        who: { groupIds: [], userIds: ['mehak'] },
        when: anySignIn(),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        /* SetRememberMfaTimeout(1h): `rememberDays` is DAYS and the editor floors
           it at 1. One hour cannot be written. `forceMfaEachLogin` (timeout 0) is
           the nearest and is STRICTER than asked. */
        rememberMfa: false,
        forceMfaEachLogin: true,
        matchEstimate: 1,
      }),
      rule({
        name: 'Finance office access',
        who: { groupIds: ['finance'], userIds: [] },
        when: when(card(cond('zone', 'in zone', ['office-cidr'], 'ip'))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 74,
      }),
    ],
    fallback: rule({ name: 'Default rule', when: anySignIn(), decision: 'deny', matchEstimate: 1154 }),
  },

  /* Scenario 16 — Break-Glass Admin Account.
     Append inside the `policies` array in data.ts; `rule` is module-private. */
  {
    id: 'break-glass',
    name: 'Break-Glass Emergency Access',
    type: 'App Access',
    /* The document says "All Apps using the emergency Policy". Still not
       expressible, and `appIds` being a list does not change it: naming all
       twenty-six is not the same claim as "every application", because the
       twenty-seventh added next week would not be covered and nothing would say
       so. The only every-app policy is the `isSystem` singleton. So it is left
       unset — and a policy with no application is not finished, which in this
       product means it is a DRAFT. It is not an active policy carrying a fault;
       there is no such state. The gap register's G2. */
    appIds: [],
    status: 'draft',
    lastModified: '6 weeks ago',
    modifiedBy: 'Ravi Menon',
    /* The doc's shape is a dedicated `Break-Glass Accounts` group. It does not
       exist. Two closest encodings, both shown; the second is what the engine
       actually makes easy and the doc's Tier-4 preamble forbids. */
    audience: audienceOf(['break-glass']),
    rules: [
      rule({
        name: 'War-room terminal only',
        when: when(
          card(
            /* `war-room` holds this single address. NOT `office-cidr`, which
               would widen emergency access from one terminal to 256, and not
               `office`, which names 203.0.113.5 — a different machine. */
            cond('zone', 'in zone', ['war-room'], 'ip'),
            cond('fingerprint', 'matches', ['fp-kiosk']),
          ),
        ),
        decision: '1fa',
        firstFactor: 'Password',
        /* SetRememberMfaTimeout(0) — the closest the model has. `rememberMfa:false`
           is "never remember"; `forceMfaEachLogin` is set for the same intent even
           though a 1fa rule has no MFA to force. */
        rememberMfa: false,
        forceMfaEachLogin: true,
        /* SetReAuthFrequency(15min) HAS NO FIELD. Silently dropped. */
        allowDisable2fa: false,
        matchEstimate: 2,
      }),
    ],
    fallback: rule({
      /* DENY("Break-glass usable only from war-room terminal") — the reason
         string has nowhere to live, so it is smuggled into the name, which is
         the only text any surface prints. */
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 0,
    }),
  },

  /* Scenario 17 — Departing Employee. ONE policy over two applications.

     It shipped as two, byte-identical but for the app and the name, under a
     comment calling the duplication "the gap, not a modelling choice" — which
     it was, and the gap is closed: `appIds` is a list, so the one decision the
     scenario describes is stored once. Two rows to edit and two things to
     forget to revoke are now one of each.

     The `-github` id is kept rather than renamed to something neutral. Nothing
     keys off it, and a fixture id that changes is a fixture whose history stops
     being greppable. */
  {
    id: 'notice-period-github',
    name: 'Notice Period — Code and Cloud',
    type: 'App Access',
    /* Scenario says GitLab and a production cloud console. No GitLab app;
       closest real id is `github`. */
    appIds: ['github', 'aws'],
    status: 'active',
    lastModified: '3 days ago',
    modifiedBy: 'Clara Boucher',
    audience: audienceOf(['notice-period']),
    rules: [
      rule({
        name: 'Office, business hours only',
        when: when(
          card(
            cond('zone', 'in zone', ['office-cidr'], 'ip'),
            cond('day', 'is', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
            /* Time 09:00–18:00 Asia/Kolkata. The TIMEZONE IS DROPPED — `time` is
               documented as "A window in the tenant's timezone", one tenant-wide
               setting, not a per-rule IANA zone. */
            cond('time', 'between', ['09:00', '18:00']),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        /* SetRememberMfaTimeout(0) */
        rememberMfa: false,
        forceMfaEachLogin: true,
        /* SetReAuthFrequency(2h) — NO FIELD. Dropped. */
        allowDisable2fa: false,
        matchEstimate: 1,
      }),
    ],
    fallback: rule({
      name: 'Default rule',   // DENY("Access restricted during notice period")
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 0,
    }),
  },

  /* Scenario 18 — Traveling Executive. */
  {
    id: 'japan-travel',
    name: 'Japan Travel Exception',
    type: 'App Access',
    appIds: [], // detached from salesforce: one sign-in policy per application (owner, 14 Oct 2026); uc3-country-allowlist stays
    status: 'draft', // no application left, so a draft
    lastModified: 'Yesterday',
    modifiedBy: 'Mehak Garg',
    /* Scenario targets a temporary `Japan-Travel` group. Does not exist.
       Closest real group is `executives`; the VP Sales is not separable from the
       other eleven, so this grants the Japan exception to all of them. The named
       -user form (`audienceOf([], ['u-exec-4'])`) is narrower and is what the
       engine actually makes easy. */
    audience: audienceOf(['japan-travel']),
    rules: [
      rule({
        name: 'Japan trip window',
        when: when(
          card(
            /* Country = JP. `cond('country','is',['Japan'])` TYPES but 'Japan' is
               not in the catalogue's `options`, so the picker cannot produce it
               and any option-driven renderer shows an unknown value. Zone form
               used instead — the only loadable encoding. */
            cond('zone', 'in zone', ['japan'], 'location'),
            cond('fingerprint', 'matches', ['fp-corp']),
            /* Risk score < 60. `device-risk` is the numeric one; `ml-risk` is the
               AI one and is a 3-value enum with no numbers in it. The parameter
               sheet has ONE attribute ("Risk score (Device Score / Device Trust)
               (AI included)"); the engine has two, and the scenario's number only
               fits the non-AI one. */
            cond('device-risk', 'below', ['60']),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        /* SetRememberMfaTimeout(0) */
        rememberMfa: false,
        forceMfaEachLogin: true,
        allowDisable2fa: false,
        matchEstimate: 1,
      }),
      rule({
        name: 'Home countries normal',
        /* Country in [IN, US] — a zone now, because a country list is a list
           and this engine keeps lists in one place. */
        when: when(card(cond('zone', 'in zone', ['home-countries'], 'location'))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        allowDisable2fa: false,
        matchEstimate: 11,
      }),
    ],
    fallback: rule({
      name: 'Default rule',   // DENY("Location not permitted")
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 0,
    }),
  },

  /* Scenario 19 — Hybrid Work Access. The canonical (A OR B) AND (C OR D).

     THE SHAPE IS EXPRESSIBLE, contrary to the "two-level DNF" framing: `Predicate
     .join` and `ConditionCard.join` (data.ts:278-308) let the trunk be AND while
     each card is OR, and `predicatePasses` reads exactly that. What is missing is
     HELPER support — `when()` and `card()` never set `join` — so the joins are
     spread on by hand. `drawsAsBracket` then returns true for both cards (their
     join disagrees with `outerJoin`), so the UI renders it as two brackets. */
  {
    id: 'hybrid-work',
    name: 'Hybrid Work Access',
    type: 'App Access',
    appIds: ['jira'],
    status: 'active',
    lastModified: '2 days ago',
    modifiedBy: 'Jaspreet T.',
    /* Scenario targets `Employees`. No such group. Union of the four
       non-contractor groups — 417 people — rather than EVERYONE, which would
       quietly hand this to 154 contractors. */
    audience: audienceOf(['employees']),
    rules: [
      {
        ...rule({
          name: 'Trusted network + trusted device',
          /* CHAIN [1F: ALLOW_SPECIFIC [FIDO2 (Passkey / Biometric), Password]] —
             A TWO-METHOD 1F SET. `firstFactor` is 'Password' | 'Any' | 'Specific'
             and `firstFactorMethod` is ONE optional string. The pair cannot be
             written. 'Any' chosen as the least-wrong: it admits the intended two
             and ALSO admits 'Magic link', the third primary-class method. */
          decision: '1fa',
          firstFactor: 'Any',
          /* SetRememberMfaTimeout(30d) */
          rememberMfa: true,
          rememberDays: 30,
          allowDisable2fa: false,
          matchEstimate: 300,
        }),
        when: {
          join: 'and',
          cards: [
            {
              ...card(
                cond('zone', 'in zone', ['office-cidr'], 'ip'),
                cond('zone', 'in zone', ['vpn-egress'], 'ip'),
              ),
              join: 'or',
              grouped: true,
              label: 'Trusted network',
            },
            {
              ...card(
                cond('fingerprint', 'matches', ['fp-corp']),
                cond('fingerprint', 'matches', ['fp-managed']),
              ),
              join: 'or',
              grouped: true,
              label: 'Trusted device',
            },
          ],
        },
      },
      {
        ...rule({
          name: 'One trust pair missing',
          decision: '2fa',
          firstFactor: 'Password',
          /* 2F: ALLOW_ANY (2-factor type) — maps exactly. */
          secondFactor: 'any',
          /* SetRememberMfaTimeout(1d) */
          rememberMfa: true,
          rememberDays: 1,
          allowDisable2fa: false,
          matchEstimate: 90,
        }),
        /* ANY OF ( IP in office/VPN CIDRs , MDM managed = true ) — one card, join
           'or'. With a single card, `outerJoin` reads the card's own join, so the
           whole rule renders as one OR bracket. Correct. */
        when: {
          cards: [
            {
              ...card(
                cond('zone', 'in zone', ['office-vpn'], 'ip'),
                cond('fingerprint', 'matches', ['fp-managed']),
              ),
              join: 'or',
              grouped: true,
              label: 'Any trust signal',
            },
          ],
        },
      },
    ],
    /* The Default Rule as ALLOW-with-heavy-chain, not DENY. This is the one thing
       the engine models RIGHT and better than a bare decision would: `fallback` is
       a full Rule, so it carries a factor plan and a remember window. */
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: '2fa',
      firstFactor: 'Password',
      secondFactor: 'specific',
      secondFactorMethods: ['Google Authenticator'],
      rememberMfa: false,
      forceMfaEachLogin: true,
      matchEstimate: 27,
    }),
  },

  /* Scenario 20 — Red-Flag Deny Guard. */
  {
    id: 'privileged-gateway',
    name: 'Privileged Access — Red-Flag Guard',
    type: 'App Access',
    appIds: ['pam'],
    status: 'active',
    lastModified: '4 hours ago',
    modifiedBy: 'Ravi Menon',
    /* Scenario targets `Privileged-Users`. Does not exist. Closest: `it-admins`. */
    audience: audienceOf(['privileged']),
    rules: [
      {
        ...rule({
          name: 'Any red flag',
          decision: 'deny',   // DENY("Access blocked — security policy") — reason dropped
          matchEstimate: 1,
        }),
        /* OR of four bad signals: ONE card, join 'or'. With a single card,
           `outerJoin` reads the card's own join, so the rule renders as one OR
           bracket. The SHAPE is right. Three of the four CONDITIONS are not. */
        when: {
          cards: [
            {
              ...card(
                /* Country in [sanctioned list] — via the named zone, because the
                   `country` condition's option list holds five friendly countries
                   and not one sanctioned one. */
                cond('zone', 'in zone', ['sanctioned'], 'location'),
                /* Risk score >= 80. `device-risk` has ONLY 'above'/'below'.
                   There is no >=. `above ['79']` is an OFF-BY-ONE HACK that is
                   wrong for any non-integer score. */
                cond('device-risk', 'above', ['79']),
                /* The HR suspension is back with the `webhook` condition. The
                   posture check is not: no attribute in either catalogue
                   carries "jailbroken", and the row that used to stand in for
                   it — `posture fails OS up to date` — did not detect one. */
                cond('webhook', 'returns true', ['hk-hr-suspended']),
              ),
              join: 'or',
              grouped: true,
              label: 'Any red flag',
            },
          ],
        },
      },
      rule({
        name: 'Clean request',
        when: when(
          card(
            cond('fingerprint', 'matches', ['fp-managed']),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        /* SetReAuthFrequency(4h) — NO FIELD. Dropped. */
        rememberMfa: false,
        allowDisable2fa: false,
        matchEstimate: 8,
      }),
    ],
    /* POLICY-WIDE METHOD CONSTRAINT — DISALLOW [OTP over SMS, SMS Link, OTP over
       SMS and Email, OTP over Phone Call, Security Questions] — HAS NO HOME.
       `Policy` has no method field. `MethodSet` is a library object that NO Rule
       field references (grep: nothing outside its own test reads it). The nearest
       approximation is naming the permitted method on each rule individually,
       which is what `secondFactorMethods: ['miniOrange Push']` above does — an
       allow-of-one standing in for a deny-of-five, enforced per rule rather than
       per policy, and silently absent from any rule that forgets it. */
    fallback: rule({
      name: 'Default rule',   // DENY("Privileged access requires managed, registered device")
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 0,
    }),
  },

  {
    id: 's10-aws-posture',
    name: 'Production Cloud Console — Device Posture',
    type: 'App Access',
    appIds: [], // detached from aws: one sign-in policy per application (owner, 14 Oct 2026)
    status: 'draft', // no application left, so a draft
    lastModified: '6 hours ago',
    modifiedBy: 'Ravi Menon',
    // Doc target is `DevOps`. No such group in the fixtures — `engineering` is the
    // closest and is strictly broader (310 people, not a DevOps subset).
    audience: audienceOf(['devops']),
    rules: [
      rule({
        name: 'Full posture',
        when: when(
          card(
            cond('fingerprint', 'matches', ['fp-managed']),
            /* Two of the three posture checks are GONE, not migrated. There is
               no disk-encryption and no screen-lock attribute in the device
               catalogue, so nothing can carry them. "OS up to date" survives
               because an OS floor is exactly what an OS profile is. */
            cond('fingerprint', 'matches', ['fp-patched']),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        matchEstimate: 214,
      }),
      rule({
        name: 'Posture degraded',
        /* Narrower than the rule above it only in that it does not require a
           current build — the disk-encryption leg that used to distinguish them
           has no home. */
        when: when(card(cond('fingerprint', 'matches', ['fp-managed']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        // The doc says + SetReAuthFrequency(4h). Nothing on Rule holds it.
        rememberMfa: false,
        matchEstimate: 71,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      // "Device posture insufficient — contact IT" has nowhere to go.
      matchEstimate: 25,
    }),
  },

  {
    id: 's11-wiki-contractor',
    name: 'Internal Wiki — Contractor Control',
    type: 'App Access',
    // Doc app is "Internal Wiki". No such app; `jira` is the nearest
    // collaboration surface in the fixtures.
    appIds: ['wiki'],
    status: 'active',
    lastModified: 'Yesterday',
    modifiedBy: 'Jaspreet T.',
    audience: audienceOf(['contractors']),
    rules: [
      /* Restored with the `webhook` condition. This rule and the two legs
         below it were deleted when the condition was cut — a DENY whose only
         test is a hook becomes a deny-everything the moment the test is
         removed, so deleting it was the only safe move at the time. The test
         exists again, so the rule does. */
      rule({
        name: 'Contract expired',
        // Doc: webhook(`hr-system`).contract_status = `expired`. The comparison
        // lives in the hook's `responsePath`, not here — the engine can only ask
        // "returns true".
        when: when(card(cond('webhook', 'returns false', ['hk-hr-contract']))),
        decision: 'deny',
        matchEstimate: 18,
      }),
      rule({
        name: 'Active, office',
        when: when(
          card(
            cond('webhook', 'returns true', ['hk-hr-contract']),
            cond('zone', 'in zone', ['office-cidr'], 'ip'),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 96,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 12,
    }),
  },

  {
    id: 's12-crm-risk',
    name: 'Customer Database — Risk Tiers',
    type: 'App Access',
    appIds: ['crm'],
    status: 'active',
    lastModified: '2 days ago',
    modifiedBy: 'Clara Boucher',
    // Doc target is `Support`. No such group; `it-admins` is the nearest by
    // function and far smaller than a real support organisation.
    audience: audienceOf(['support']),
    rules: [
      rule({
        name: 'Low risk, trusted device',
        // (risk < 30) AND (registered OR mdm-managed) — DNF requires the risk
        // leaf to be duplicated into both cards.
        when: when(
          namedCard('Recognised device',
            cond('device-risk', 'below', ['30']),
            cond('fingerprint', 'matches', ['fp-corp']),
          ),
          namedCard('MDM-managed device',
            cond('device-risk', 'below', ['30']),
            cond('fingerprint', 'matches', ['fp-managed']),
          ),
        ),
        // Doc: CHAIN [1F: Password, StepUpIfRiskAbove(70) -> 2F: miniOrange Push].
        // No conditional second factor exists. '1fa' drops the step-up entirely.
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 6,
      }),
      rule({
        name: 'Medium risk',
        when: when(card(cond('device-risk', 'below', ['70']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 2,
      }),
      rule({
        name: 'High risk',
        // Doc says `>= 70`. Only `above` / `below` exist, so this is `above 69`.
        when: when(card(cond('device-risk', 'above', ['69']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        // SetRememberMfaTimeout(0), as closely as the model allows.
        rememberMfa: false,
        forceMfaEachLogin: true,
        matchEstimate: 1,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 0,
    }),
  },

  {
    id: 's13-trading-compliance',
    name: 'Trading Platform — Compliance Gate',
    type: 'App Access',
    // Doc app is "Trading Platform". Nothing in the fixtures is in that class;
    // `workday` is the nearest regulated financial system of record.
    appIds: ['trading'],
    status: 'active',
    lastModified: '3 days ago',
    modifiedBy: 'Mehak Garg',
    // Doc target is `Traders`. No such group; `finance` is the nearest.
    audience: audienceOf(['traders']),
    rules: [
      rule({
        name: 'Floor terminal',
        when: when(
          card(
            // Doc: MacAddress in allowlist [floor-terminals] — a named list
            // object. Inlined, because no such object exists.
            /* The three MAC addresses are three rows of `fp-floor`'s roster
               now. They were readable here and they are readable nowhere —
               no surface in this prototype renders a roster's contents.
               The browser allowlist is dropped outright: `browser` in a device
               profile is a match-PRECISION setting, not a list of browsers. */
            cond('fingerprint', 'matches', ['fp-floor']),
          ),
        ),
        decision: '1fa',
        firstFactor: 'Password',
        // Doc: + SetReAuthFrequency(24h). Nothing on Rule holds it, and
        // rememberDays is an MFA-remember window, meaningless on a 1fa rule.
        matchEstimate: 22,
      }),
      rule({
        // Was 'Office, approved browser'. There is no browser condition to
        // approve one with, so the name stops claiming there is.
        name: 'Office network',
        when: when(
          card(
            cond('zone', 'in zone', ['office-cidr'], 'ip'),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        // The catalogue's spelling (methods.ts RSA_NAME): 'RSA Authenticator (SecurID)' under the testers' sheet fixes
        // (rollout `methodsSheetFixes`), else 'RSA MFA (SecurID)'. 'Display Token' matches exactly.
        secondFactorMethods: [shows('methodsSheetFixes') ? 'RSA Authenticator (SecurID)' : 'RSA MFA (SecurID)', 'Display Token'],
        matchEstimate: 48,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 12,
    }),
  },

  {
    id: 's14-erp-regional',
    name: 'ERP — Regional Office Hours',
    type: 'App Access',
    // Doc app is "ERP System". No ERP in the fixtures; `servicenow` is the
    // nearest enterprise system-of-record (`workday` is the other candidate and
    // is already standing in for S13's Trading Platform).
    appIds: ['erp'],
    status: 'active',
    lastModified: '1 week ago',
    modifiedBy: 'Mehak Garg',
    // Doc target is `Global-Operations`. No such group and no near-miss.
    // EVERYONE is strictly broader than the doc intends.
    audience: audienceOf(['global-ops']),
    rules: [
      rule({
        name: 'India office hours',
        when: when(
          card(
            /* One unscoped zone condition, which tests BOTH halves — the
               same conjunction the two conditions expressed. */
            cond('zone', 'in zone', ['in-office']),
            cond('day', 'is', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
            /* The zone the window is read in, which this rule could not say
               until `Condition.tz` existed — three regional rules in one policy
               cannot all mean one implicit tenant-wide clock, which is what the
               note that used to sit here was recording. */
            cond('time', 'between', ['09:00', '19:00'], undefined, { tz: 'Asia/Kolkata' }),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 640,
      }),
      rule({
        name: 'Germany office hours',
        when: when(
          card(
            /* One unscoped zone condition, which tests BOTH halves — the
               same conjunction the two conditions expressed. */
            cond('zone', 'in zone', ['de-office']),
            cond('day', 'is', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
            cond('time', 'between', ['08:00', '18:00'], undefined, { tz: 'Europe/Berlin' }),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 210,
      }),
      rule({
        name: 'US office hours',
        when: when(
          card(
            /* One unscoped zone condition, which tests BOTH halves — the
               same conjunction the two conditions expressed. */
            cond('zone', 'in zone', ['us-office']),
            cond('day', 'is', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
            cond('time', 'between', ['08:00', '18:00'], undefined, { tz: 'America/New_York' }),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 180,
      }),
      rule({
        name: 'After-hours, managed device',
        when: when(card(cond('fingerprint', 'matches', ['fp-managed']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        // SetRememberMfaTimeout(0)
        rememberMfa: false,
        forceMfaEachLogin: true,
        matchEstimate: 150,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 60,
    }),
  },

  {
    id: 's15-ma-onboarding',
    name: 'M&A Integration — Document Management',
    type: 'App Access',
    appIds: ['dms'],
    status: 'active',
    lastModified: '4 days ago',
    modifiedBy: 'Ravi Menon',
    // Doc target is `Acquired-Co-Employees`. No such group; `contractors` is the
    // nearest population (external people temporarily on the estate).
    audience: audienceOf(['acquired']),
    rules: [
      rule({
        name: 'Migrated and compliant',
        when: when(
          card(
            cond('webhook', 'returns true', ['hk-hr-contract']),
            // The posture leg stays dropped: no attribute in either catalogue
            // carries disk encryption. Only the webhook came back.
            cond('fingerprint', 'matches', ['fp-managed']),
            cond('zone', 'in zone', ['ma-countries'], 'location'),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        // Doc: + SetReAuthFrequency(8h). No field.
        matchEstimate: 62,
      }),
      rule({
        name: 'Unmigrated device, office only',
        when: when(
          card(
            cond('zone', 'in zone', ['office-cidr'], 'ip'),
            cond('device-risk', 'below', ['50']),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        rememberMfa: false,
        forceMfaEachLogin: true,
        matchEstimate: 19,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 14,
    }),
  },

  /* Scenario 1 — Office-Only Access (IP gate).
   */
  {
    id: 'uc1-office-only',
    name: 'HR Portal — Office or VPN only',
    type: 'App Access',
    appIds: ['hr-portal'],
    status: 'active',
    lastModified: '2 hours ago',
    modifiedBy: 'Mehak Garg',
    audience: audienceOf(['employees']),
    rules: [
      rule({
        name: 'Office or VPN',
        /* Multi-value on one attribute = the doc's OR form 1. `values` is ORed:
           predicate-prose.ts:64 — "A condition holds when ANY of its values
           match — the evaluator is `vals.some(...)`". But the OPERATOR is `is`,
           not `in`, so this reads "IP address is A or B". */
        when: when(card(cond('zone', 'in zone', ['office-vpn'], 'ip'))),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 291,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 126,
    }),
  },

  /* Scenario 2 — Business Hours Only (Time gate).
     (the only finance-function app in the catalogue). This puts a THIRD policy on
     'workday' alongside the seeded `finance-high` and the Scenario 1 fixture; see
     gap 2.9 — precedence between them is store array order and nothing else.
   */
  {
    id: 'uc2-business-hours',
    name: 'Finance Dashboard — working hours only',
    type: 'App Access',
    appIds: ['finance-dashboard'],
    status: 'active',
    lastModified: 'Yesterday',
    modifiedBy: 'Jaspreet T.',
    audience: audienceOf(['accounts']),
    rules: [
      rule({
        name: 'Working hours',
        /* Two of the scenario's three conditions. `Timezone = Asia/Kolkata` has
           NO condition in the catalogue and is dropped — see gap 2.2. */
        when: when(
          card(
            cond('day', 'is', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
            cond('time', 'between', ['09:00', '19:00']),
          ),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        /* Catalogue-true (`AUTH_METHODS`), editor-invisible (`rule-form.METHODS`).
           See gap 2.4. */
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 71,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 15,
    }),
  },

  /* Scenario 3 — Country Allowlist (Location gate).
     Doc app: Salesforce — 'salesforce' EXISTS. It is already claimed by the
     seeded `zero-trust` policy (status 'active'); see gap 3.2.
     Doc target: `Default Group` (includes everyone) → the `EVERYONE` flag. */
  {
    id: 'uc3-country-allowlist',
    name: 'Salesforce — India and US only',
    type: 'App Access',
    appIds: ['salesforce'],
    status: 'active',
    lastModified: '3 days ago',
    modifiedBy: 'Mehak Garg',
    audience: EVERYONE,
    rules: [
      rule({
        name: 'Allowed countries',
        /* A zone, so a sixth country is a zone edit rather than a change to
           the condition catalogue's hardcoded option list — which is the gap
           3.3 this used to be annotated with. */
        when: when(card(cond('zone', 'in zone', ['home-countries'], 'location'))),
        decision: '2fa',
        firstFactor: 'Password',
        /* The one clean mapping in all four scenarios:
           `2F: ALLOW_ANY (2-factor type)` → secondFactor: 'any'. */
        secondFactor: 'any',
        matchEstimate: 1183,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 57,
    }),
  },

  /* Scenario 4 — Registered Devices Only (Device gate).
     Doc app: "Code Repository (GitLab)" — GitLab does NOT exist in `apps`.
     Nearest real id: 'github' (GitHub Enterprise).
     Doc target: Group `Engineering` → 'engineering' EXISTS (310). */
  {
    id: 'uc4-registered-devices',
    name: 'Code repository — trusted device required',
    type: 'App Access',
    appIds: [], // detached from github: one sign-in policy per application (owner, 14 Oct 2026)
    status: 'draft', // no application left, so a draft
    lastModified: '4 days ago',
    modifiedBy: 'Mehak Garg',
    audience: audienceOf(['engineering']),
    rules: [
      rule({
        name: 'Trusted device (either root)',
        /* The doc's OR form 2 — cross-attribute ANY OF. Two cards ARE the
           disjunction: `Predicate.join` defaults to 'or' and each card's own
           join defaults to 'and', so this is exactly
           (device-reg = Registered) OR (mdm = Enrolled).
           This is the ONE predicate-shape requirement in S1–S4 and the model
           carries it natively. */
        when: when(
          namedCard('Recognised by Corporate managed', cond('fingerprint', 'matches', ['fp-corp'])),
          namedCard('Enrolled in MDM', cond('fingerprint', 'matches', ['fp-managed'])),
        ),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        /* The ONLY method name in all four scenarios present in BOTH
           `AUTH_METHODS` and the editor's `rule-form.METHODS`. */
        secondFactorMethods: ['miniOrange Push'],
        matchEstimate: 268,
      }),
    ],
    fallback: rule({
      name: 'Default rule',
      when: anySignIn(),
      decision: 'deny',
      matchEstimate: 42,
    }),
  },
]

// --- Templates and scenarios -------------------------------------------------

export const templates: Template[] = [
  {
    id: 't-mfa', name: 'Require MFA for all users', category: 'Quick Protection',
    description: 'Org-wide second factor on every sign-in.', ruleCount: 1,
    author: 'Mehak Garg', when: '2 days ago',
    rules: [{ name: 'Require MFA', ifText: 'All users, every sign-in', decision: '2fa' }],
  },
  {
    id: 't-device', name: 'Adaptive device trust', category: 'Device-based',
    description: 'Known devices skip extra auth; new devices verify.', ruleCount: 2,
    author: 'Mehak Garg', when: '1 week ago',
    rules: [
      { name: 'Trusted device', ifText: 'Recognised by Corporate managed', decision: '1fa' },
      { name: 'New or expired device', ifText: 'New, unrecognized, or expired device', decision: '2fa' },
    ],
  },
  {
    id: 't-anon', name: 'Block anonymized traffic', category: 'Risk-based',
    description: 'Deny Tor, VPN, and proxy traffic.', ruleCount: 1,
    author: 'System', when: '—',
    rules: [{ name: 'Block anonymizers', ifText: 'Source is Tor, VPN or a known proxy', decision: 'deny' }],
  },
  {
    id: 't-baseline', name: 'Baseline MFA', category: 'Quick Protection',
    description: 'Second factor for every user. A safe org-wide default.', ruleCount: 1,
    author: 'Xecurify', when: '—', provided: true, reviewed: { by: 'miniOrange Security', on: '2026-01' },
    rules: [{ name: 'Require MFA', ifText: 'All users, every sign-in', decision: '2fa' }],
  },
  {
    id: 't-zerotrust', name: 'Zero-Trust starter', category: 'Device-based',
    description: 'Device fingerprint + network + risk gating for sensitive apps.', ruleCount: 2,
    author: 'Xecurify', when: '—', provided: true, reviewed: { by: 'miniOrange Security', on: '2026-01' },
    rules: [
      { name: 'Block unrecognised devices', ifText: 'Device not recognised by Corporate managed', decision: 'deny' },
      { name: 'Step up off-network', ifText: 'Outside Office Network', decision: '2fa' },
    ],
  },
]

export interface Scenario {
  id: string
  name: string
  description: string
  category: 'Quick Protection' | 'Device-based' | 'Risk-based' | 'Compliance' | 'Uncategorized'
  tag?: string
  badge?: string
  /** Shipped by Xecurify. Absent means this tenant authored it. */
  provided?: boolean
  /* When miniOrange last reviewed this template, and who signed it off.

     Deliberately a dated attribution rather than a rating. A star average on a
     security template makes popularity a proxy for appropriateness, and in this
     catalogue those rank in opposite directions — the one-rule "Require MFA for
     all users" is the easiest thing here to adopt, and "Regulated data access"
     with five ordered rules is the hardest. A review record is falsifiable, has
     a name against it, and decays honestly: an old date tells you the template
     may predate the current threat model, where a rating only ever rises. */
  reviewed?: { by: string; on: string }
  /** Who wrote it, on the tenant's own templates. */
  author?: string
  when?: string
  /** On a tenant's own template added from the Xecurify store: the shipped template it is a copy of (30 Oct 2026). */
  addedFrom?: string
  /** On a tenant's own template saved from one of its policies with the card's bookmark: that policy (10 Nov 2026). */
  fromPolicy?: string
  /* Who the policy this template builds should govern.

     It used to be stamped on each built rule, which meant a two-rule template
     could produce a policy whose rules disagreed about their own scope. One
     audience per template, applied to the policy it creates. */
  audience: Audience
  rules: { name: string; ifText: string; decision: AccessDecision; build: () => Rule }[]
}

export const scenarios: Scenario[] = [
  {
    id: 's-mfa', provided: true, reviewed: { by: 'miniOrange Security', on: '2025-09' }, name: 'Require MFA for all users', category: 'Quick Protection', tag: 'Identity',
    description: 'Every user must verify with a second factor on every sign-in.',
    audience: EVERYONE,
    rules: [{
      name: 'Require MFA', ifText: 'All users, every sign-in', decision: '2fa',
      build: () => rule({ name: 'Require MFA',decision: '2fa', matchEstimate: 1240 }),
    }],
  },
  {
    id: 's-office', provided: true, name: 'Block access outside office network', category: 'Quick Protection', tag: 'Network',
    description: 'Deny sign-ins from IPs outside your network zones.',
    audience: EVERYONE,
    rules: [{
      name: 'Outside office network', ifText: 'Not in Office Network', decision: 'deny',
      build: () => rule({ name: 'Outside office network',when: when(card(cond('zone', 'not in zone', ['office']))), decision: 'deny', matchEstimate: 340 }),
    }],
  },
  {
    id: 's-contractor', provided: true, name: 'Stricter auth for contractors', category: 'Quick Protection', tag: 'Identity',
    description: 'Contractors face stronger authentication requirements than employees.',
    audience: audienceOf(['contractors']),
    rules: [{
      name: 'Contractor step-up', ifText: 'User type is Contractor', decision: '2fa',
      build: () => rule({ name: 'Contractor step-up',when: anySignIn(), decision: '2fa', matchEstimate: 154 }),
    }],
  },
  {
    id: 's-passwordless', provided: true, name: 'Passwordless for executives', category: 'Quick Protection', tag: 'Identity',
    description: 'Executives with miniOrange App can sign in with a push notification.',
    audience: audienceOf(['executives']),
    rules: [{
      name: 'Executive passwordless', ifText: 'For Executives, any sign-in', decision: '1fa',
      build: () => rule({ name: 'Executive passwordless', who: { groupIds: ['executives'], userIds: [] }, when: anySignIn(), decision: '1fa', firstFactor: 'Any', matchEstimate: 12 }),
    }],
  },
  {
    id: 's-trust', provided: true, reviewed: { by: 'miniOrange Security', on: '2026-01' }, name: 'Adaptive device trust', category: 'Device-based', tag: 'Device', badge: 'Recommended for SIB/HRS',
    description: 'Known devices skip extra auth. New or expired devices require full verification.',
    audience: EVERYONE,
    rules: [
      {
        name: 'Trusted device', ifText: 'Recognised by Corporate managed', decision: '1fa',
        build: () => rule({ name: 'Trusted device',when: when(card(cond('fingerprint', 'matches', ['fp-corp']))), decision: '1fa', matchEstimate: 980 }),
      },
      {
        name: 'New or expired device', ifText: 'New, unrecognized, or expired device', decision: '2fa',
        build: () => rule({ name: 'New or expired device',when: when(card(cond('fingerprint', 'does not match', ['fp-corp']))), decision: '2fa', matchEstimate: 260 }),
      },
    ],
  },
  {
    id: 's-compromised', provided: true, reviewed: { by: 'miniOrange Security', on: '2025-11' }, name: 'Block compromised devices', category: 'Device-based', tag: 'Device',
    description: 'Deny access from jailbroken, rooted, or unrecognised devices.',
    audience: EVERYONE,
    rules: [{
      name: 'Block compromised devices', ifText: 'Not recognised by Corporate managed', decision: 'deny',
      build: () => rule({ name: 'Block compromised devices',when: when(card(cond('fingerprint', 'does not match', ['fp-corp']))), decision: 'deny', matchEstimate: 108 }),
    }],
  },
  {
    id: 's-managed', provided: true, name: 'Managed devices only', category: 'Device-based', tag: 'Device',
    description: 'Restrict access to devices enrolled in your MDM.',
    audience: EVERYONE,
    rules: [{
      name: 'MDM enrolled only', ifText: 'MDM Managed is Not enrolled', decision: 'deny',
      build: () => rule({ name: 'MDM enrolled only',when: when(card(cond('fingerprint', 'does not match', ['fp-managed']))), decision: 'deny', matchEstimate: 210 }),
    }],
  },
  {
    id: 's-suspicious', provided: true, name: 'Step up on suspicious login', category: 'Risk-based', tag: 'Risk',
    description: 'Challenge users when behavioral signals indicate elevated risk.',
    audience: EVERYONE,
    rules: [{
      name: 'Elevated risk', ifText: 'Device risk score above 69', decision: '2fa',
      build: () => rule({ name: 'Elevated risk',when: when(card(cond('device-risk', 'above', ['69']))), decision: '2fa', matchEstimate: 64 }),
    }],
  },
  {
    id: 's-anon', provided: true, reviewed: { by: 'miniOrange Security', on: '2025-06' }, name: 'Block anonymized traffic', category: 'Risk-based', tag: 'Network',
    description: 'Deny access from Tor, VPNs, and known proxies.',
    audience: EVERYONE,
    rules: [{
      name: 'Anonymized source', ifText: 'In zone Anonymizers', decision: 'deny',
      build: () => rule({ name: 'Anonymized source',when: when(card(cond('zone', 'in zone', ['anon']))), decision: 'deny', matchEstimate: 31 }),
    }],
  },
  {
    id: 's-country', provided: true, name: 'New country detection', category: 'Risk-based', tag: 'Risk',
    description: 'Require additional verification from a new country.',
    audience: EVERYONE,
    rules: [{
      name: 'Unfamiliar country', ifText: 'Country is not India', decision: '2fa',
      build: () => rule({ name: 'Unfamiliar country',when: when(card(cond('zone', 'not in zone', ['india'], 'location'))), decision: '2fa', matchEstimate: 88 }),
    }],
  },
  {
    id: 's-session', provided: true, name: 'Session limits for contractors', category: 'Compliance', tag: 'Identity',
    description: 'Cap session duration and require re-authentication for contractors.',
    audience: audienceOf(['contractors']),
    rules: [{
      name: 'Contractor session cap', ifText: 'User type is Contractor', decision: '2fa',
      build: () => rule({ name: 'Contractor session cap',when: anySignIn(), decision: '2fa', matchEstimate: 154 }),
    }],
  },

  // --- Multi-rule templates -------------------------------------------------
  // Real policies are rarely one rule. These exercise the ordered-evaluation
  // model properly, and they are what the card back has to stay legible with.
  {
    id: 's-zerotrust', provided: true, reviewed: { by: 'miniOrange Security', on: '2026-01' }, name: 'Zero-Trust baseline', category: 'Device-based', tag: 'Device', badge: 'Recommended',
    description: 'Layered checks in order — block the broken, trust the known, verify everything in between.',
    audience: EVERYONE,
    rules: [
      { name: 'Block unrecognised devices', ifText: 'Device not recognised by Corporate managed', decision: 'deny',
        build: () => rule({ name: 'Block unrecognised devices',when: when(card(cond('fingerprint', 'does not match', ['fp-corp']))), decision: 'deny', matchEstimate: 108 }) },
      { name: 'Block anonymised sources', ifText: 'Connection is Tor, VPN or a known proxy', decision: 'deny',
        build: () => rule({ name: 'Block anonymised sources',when: when(card(cond('zone', 'in zone', ['anon']))), decision: 'deny', matchEstimate: 31 }) },
      { name: 'Trusted office device', ifText: 'On Office Network', decision: '1fa',
        build: () => rule({ name: 'Trusted office device',when: when(card(cond('zone', 'in zone', ['office']))), decision: '1fa', matchEstimate: 820 }) },
      { name: 'Off-network step-up', ifText: 'Outside Office Network', decision: '2fa',
        build: () => rule({ name: 'Off-network step-up',when: when(card(cond('zone', 'not in zone', ['office']))), decision: '2fa', matchEstimate: 340 }) },
      { name: 'Elevated risk', ifText: 'Device risk score above 69', decision: '2fa',
        build: () => rule({ name: 'Elevated risk',when: when(card(cond('device-risk', 'above', ['69']))), decision: '2fa', matchEstimate: 64 }) },
    ],
  },
  {
    id: 's-regulated', author: 'Mehak Garg', when: '3 days ago', name: 'Regulated data access', category: 'Compliance', tag: 'Identity', badge: 'SIB/HRS',
    description: 'For apps holding regulated records: managed devices, approved geography, working hours, and a phishing-resistant factor.',
    audience: audienceOf(['finance']),
    rules: [
      { name: 'Deny unmanaged devices', ifText: 'MDM Managed is Not enrolled', decision: 'deny',
        build: () => rule({ name: 'Deny unmanaged devices',when: when(card(cond('fingerprint', 'does not match', ['fp-managed']))), decision: 'deny', matchEstimate: 42 }) },
      { name: 'Deny outside approved countries', ifText: 'Country is not India', decision: 'deny',
        build: () => rule({ name: 'Deny outside approved countries',when: when(card(cond('zone', 'not in zone', ['india'], 'location'))), decision: 'deny', matchEstimate: 18 }) },
      { name: 'Out-of-hours verification', ifText: 'Outside 09:00–18:00', decision: '2fa',
        build: () => rule({ name: 'Out-of-hours verification',when: when(card(cond('time', 'not between', ['09:00', '18:00']))), decision: '2fa', matchEstimate: 51 }) },
      { name: 'New device verification', ifText: 'Device trust age under 30 days', decision: '2fa',
        build: () => rule({ name: 'New device verification',when: when(card(cond('fingerprint', 'does not match', ['fp-corp']))), decision: '2fa', matchEstimate: 26 }) },
      { name: 'Everything else in-office', ifText: 'On Office Network', decision: '1fa',
        build: () => rule({ name: 'Everything else in-office',when: when(card(cond('zone', 'in zone', ['office']))), decision: '1fa', matchEstimate: 86 }) },
    ],
  },
  {
    id: 's-contractor-life', author: 'Jaspreet T.', when: '2 weeks ago', name: 'Contractor lifecycle', category: 'Compliance', tag: 'Identity',
    description: 'Tighter treatment for non-employees across first sign-in, device state, hours and session length.',
    audience: audienceOf(['contractors']),
    rules: [
      { name: 'Unregistered device', ifText: 'Device Registration is Unregistered', decision: 'deny',
        build: () => rule({ name: 'Unregistered device',when: when(card(cond('fingerprint', 'does not match', ['fp-corp']))), decision: 'deny', matchEstimate: 37 }) },
      { name: 'Outside contract hours', ifText: 'Outside 09:00–18:00 Mon–Fri', decision: '2fa',
        build: () => rule({ name: 'Outside contract hours',when: when(card(cond('time', 'not between', ['09:00', '18:00']))), decision: '2fa', matchEstimate: 64 }) },
      { name: 'Standard contractor access', ifText: 'User type is Contractor', decision: '2fa',
        build: () => rule({ name: 'Standard contractor access',when: anySignIn(), decision: '2fa', matchEstimate: 154 }) },
    ],
  },
]

export function blankRule(name = 'New rule'): Rule {
  return { ...rule({ name, decision: '2fa', matchEstimate: 1240 }), pristine: true }
}

/** The one name the terminal rule is allowed to have. */
export const FALLBACK_NAME = 'Nothing else matched'

/* The terminal rule.

   Its `when` is the always-true predicate and the builder never offers to edit
   it — "everything above missed" is a position in the list, not a condition you
   could write in a card, and drawing an empty WHEN section on it would invite
   somebody to try. */
export function fallbackRule(decision: AccessDecision = '1fa'): Rule {
  /* Never a who, for the same reason it never has conditions: it decides for
     everyone the rules above missed. `rule()` sets none, and nothing reads one. */
  return rule({ name: FALLBACK_NAME, decision, matchEstimate: 0 })
}

export function blankPolicy(name: string, appIds: string[] = []): Policy {
  return {
    id: `p${Date.now()}`,
    name,
    type: 'App Access',
    appIds,
    /* A policy nobody has published yet is a DRAFT, not something switched
       off. It has never been on. */
    status: 'draft',
    lastModified: 'Just now',
    modifiedBy: 'You',
    /* A new policy governs everyone until somebody narrows it. The opposite
       default — nobody — makes a policy that silently does nothing, which is
       the one failure an access console must never ship quietly. */
    audience: EVERYONE,
    fallback: fallbackRule('1fa'),
    rules: [],
  }
}
