import {
  EVERYONE,
  apps as seedApps,
  audienceOf,
  card,
  cond,
  fallbackRule,
  users as seedUsers,
  rule,
  when,
  type App,
  type Group,
  type Policy,
  type Rule,
  type Scenario,
  type User,
  type Zone,
} from './data'
import { type FingerprintProfile } from './fingerprint'
import { linkApp, type PostAction } from './post-sign-in'
import { shows } from './rollout'
import { SEED_SWEEP, sweepHealthProfiles, sweepPolicies, sweepPolicy, sweepSavedSignIns, sweepScenario, sweepTrustedProfiles, sweepZones, usedInOf } from './seed-sweep'
import type { SavedSignIn } from './saved-sign-ins'
import { stressPolicy } from './stress-seed'
import { devicePreset } from './screens/testing/device-presets'
import { TENANT_TZ, type SignInDevice, type SignInFacts } from './screens/sign-in-facts'

/** The seeded blacklist entry (rollout `zoneBlacklist`). */
const ZONE_BLACKLIST_SEED: boolean = shows('zoneBlacklist')

/* -----------------------------------------------------------------------------
   The showcase tenant: what the presentation build loads (24 Sep 2026).

   Owner: "remove all the data … focus on zones, devices, device profiles and
   the policy", then four scenarios to be pre-created as real policies, with
   the zones and device profiles they need and a few simple templates that go
   with them. Everything the showcase shows for those areas comes from here.

   The legacy estate in data.ts and fingerprint.ts is untouched and is still
   what every depth in fixtures.ts returns. It is the test estate now: the
   engine tests read it directly, and none of it reaches the showcase screen.
   The store picks this tenant when SHOWCASE is on (fixtures.showcaseTenant).

   Ids here are new and never collide with the legacy ones, except where an id
   is kept on purpose: `global-default` (the one system policy), the groups and
   people that other surfaces name (`finance` is the board tour's demo group;
   `priya`, `u-it-1` and `u-fin-2` hold the seeded hardware tokens), and the app
   ids that carry a logo.
   -------------------------------------------------------------------------- */

// --- Applications -------------------------------------------------------------

/* The ten well-known apps from the legacy catalogue, minus Microsoft 365 (the
   showcase names Outlook itself), plus the three the scenarios name. The
   sixteen invented internal systems are gone. Catalogue order is display
   order, and a multi-app policy names its FIRST app in catalogue order, so
   Outlook sits before Dropbox and GitHub before Jira. */
const KEEP_APPS = ['salesforce', 'workday', 'github', 'jira', 'slack', 'aws', 'zoom', 'box', 'servicenow', 'google-workspace']

export const showcaseApps: App[] = [
  { id: 'hrms', name: 'HRMS', protocol: 'SAML', glyph: '▤', tint: '#4b6bfb', type: 'SAML/WS-FED', lastUpdated: 'Sep 22, 2026, 10:14:08' },
  { id: 'outlook', name: 'Microsoft Outlook', protocol: 'SAML', glyph: '✉', tint: '#0078d4', type: 'SAML/WS-FED', lastUpdated: 'Sep 18, 2026, 16:02:41' },
  { id: 'dropbox', name: 'Dropbox', protocol: 'SAML', glyph: '◇', tint: '#0061fe', type: 'SAML/WS-FED', lastUpdated: 'Sep 18, 2026, 16:09:55' },
  ...seedApps.filter((a) => KEEP_APPS.includes(a.id)),
]

// --- Groups and people --------------------------------------------------------

/* The groups the four policies name, plus the few every tenant has. Counts are
   stated, as in data.ts, and Employees is the broad population the
   departmental groups sit inside. */
export const showcaseGroups: Group[] = [
  { id: 'employees', name: 'Employees', memberCount: 1180 },
  { id: 'hr', name: 'Human Resources', memberCount: 38 },
  { id: 'finance', name: 'Finance', memberCount: 86 },
  { id: 'sales', name: 'Sales', memberCount: 124 },
  { id: 'engineering', name: 'Engineering', memberCount: 310 },
  { id: 'devops', name: 'DevOps', memberCount: 28 },
  { id: 'executives', name: 'Executives', memberCount: 12 },
  { id: 'contractors', name: 'Contractors', memberCount: 154 },
  { id: 'it-admins', name: 'IT Admins', memberCount: 9 },
  /* The owner's own two-group example (1 Oct 2026): "someone called Tanmay
     is in 2 groups, one is Engineering group and one is Design group". Last,
     so every group the scenarios name keeps the place it had. */
  { id: 'design', name: 'Design', memberCount: 22 },
]

/* The legacy directory, cut to these groups, plus people for the two groups
   the legacy estate never had. FABRICATED, like every name in data.ts. */
const GROUP_IDS = new Set(showcaseGroups.map((g) => g.id))
export const showcaseUsers: User[] = [
  ...seedUsers.filter((u) => GROUP_IDS.has(u.groupId)),
  { id: 'u-hr-1', name: 'Kavya Menon', email: 'kavya.m@mo.com', groupId: 'hr', userType: 'Employee', role: 'Manager' },
  { id: 'u-hr-2', name: 'Neha Kapoor', email: 'neha.k@mo.com', groupId: 'hr', userType: 'Employee', role: 'Member' },
  { id: 'u-hr-3', name: 'James Whitfield', email: 'james.w@mo.com', groupId: 'hr', userType: 'Employee', role: 'Member' },
  { id: 'u-sales-1', name: 'Aisha Khan', email: 'aisha.k@mo.com', groupId: 'sales', userType: 'Employee', role: 'Manager' },
  { id: 'u-sales-2', name: 'Rahul Verma', email: 'rahul.v@mo.com', groupId: 'sales', userType: 'Employee', role: 'Member' },
  { id: 'u-sales-3', name: 'Emily Carter', email: 'emily.c@mo.com', groupId: 'sales', userType: 'Employee', role: 'Member' },
  /* The troubleshooting case (30 Sep 2026, TESTING-V4 §13): one person in BOTH
     Engineering and Finance. On GitHub the Developer tools policy lets
     Engineering in on a password in the office (rule 1) and asks Finance for a
     second factor (rule 3); rule 1 comes first, so Maya gets the password —
     the conflict the Sign-in tests page shows, live. Engineering is her first
     group; Finance is her other one. */
  { id: 'u-maya', name: 'Maya Iyer', email: 'maya.i@mo.com', groupId: 'engineering', alsoGroupIds: ['finance'], userType: 'Employee', role: 'Member' },
  /* The second two-group person (30 Sep 2026, the troubleshooting cases): a
     contract engineer, in Engineering for the work and in Contractors for the
     contract. Rules written for one group meet rules written for the other:
     on Slack an exception for Contractors leaves him out of the Engineering
     rule; on AWS a Deny for contractors away from the office comes before
     the Engineering rule that would let him in. */
  { id: 'u-leo', name: 'Leo Fernandes', email: 'leo.f@ext.com', groupId: 'engineering', alsoGroupIds: ['contractors'], userType: 'Contractor', role: 'Member' },
  /* The Design group (1 Oct 2026), and the owner's own case in it. Owner:
     "for Engineering there is a different policy like sign in with password
     as first factor, but for the Design group it's sign in with 2FA … how do
     we fulfil this kind of use case? One person can be part of multiple
     groups." Two designers in Design alone, so "Anyone in Design" on the
     Person picker is a test of Design alone (sign-in-card `memberOf`), and
     Tanmay Joshi in both: Engineering first, Design his other group. On Box
     the two groups have a policy each, and the one higher in the list
     decides for him (Box for engineering, below). */
  { id: 'u-des-1', name: 'Ishita Banerjee', email: 'ishita.b@mo.com', groupId: 'design', userType: 'Employee', role: 'Manager' },
  { id: 'u-des-2', name: 'Marcus Bell', email: 'marcus.b@mo.com', groupId: 'design', userType: 'Employee', role: 'Member' },
  { id: 'u-tanmay', name: 'Tanmay Joshi', email: 'tanmay.j@mo.com', groupId: 'engineering', alsoGroupIds: ['design'], userType: 'Employee', role: 'Member' },
  /* The admin at the console (store.account), so a sign-in as "you" has a
     person to resolve: Describe it's You check, and the guard's own sign-ins,
     read the admin's id against this directory. Last, so every person the
     scenarios and saved sign-ins name keeps the place it had. */
  { id: 'jaspreet', name: 'Jaspreet Toor', email: 'jaspreet.t@mo.com', groupId: 'it-admins', userType: 'Employee', role: 'Admin' },
]

// --- Zones --------------------------------------------------------------------

/* Scene 1: the office zone, with both halves. A condition that names it with
   no scope asks both, so a sign-in is "in" it when it comes from an office
   address block AND geolocates to an office city. CIDRs only: a single host
   beside locations raises the zone page's exact-vs-location warning.
   Addresses are the RFC 5737 documentation blocks. */
const BASE_ZONES: Zone[] = [
  {
    id: 'corp-offices',
    name: 'Corporate offices',
    kind: 'allowed',
    /* One address inside the office block on the blacklist (rollout `zoneBlacklist`): the shared guest Wi-Fi, refused
       before any rule even though its block is on the whitelist. */
    ip: ['203.0.113.0/24', '198.51.100.0/24', ...(ZONE_BLACKLIST_SEED ? ['203.0.113.66'] : [])],
    ...(ZONE_BLACKLIST_SEED ? { deny: ['net:203.0.113.66'] } : {}),
    asn: [],
    location: {
      countries: [],
      states: [],
      cities: ['Bengaluru', 'Mumbai'],
      /* Exactly as the zone page's `rangeAt` writes a catalogue city. */
      ranges: [{ km: 25, lat: 18.5, lon: 73.9, label: 'Pune', placeId: 'in-maharashtra-pune' }],
    },
    /* HRMS, Developer tools, and AWS for engineering teams. */
    usedIn: 3,
  },
  /* Location only, for the "Sign in from India only" template. */
  {
    id: 'india',
    name: 'India',
    kind: 'allowed',
    ip: [],
    asn: [],
    location: { countries: ['India'], states: [], cities: [], ranges: [] },
    usedIn: 0,
  },
  /* The Global Default's baseline (30 Sep 2026): the countries the company
     works in. India for the offices in Pune, Bengaluru and Mumbai and everyone
     at home near them; the United Kingdom for the engineers who work from
     London (Sofia Marchetti's saved sign-in). Location only, so any network
     inside those countries counts; a sign-in the lookup places elsewhere
     (Austin, the Frankfurt proxy) is outside it, and the Global Default
     refuses it. One the lookup cannot place at all (a Tor exit) can't be
     told until a place is stated, as with every zone that names places. */
  {
    id: 'operating-countries',
    name: 'Operating countries',
    kind: 'allowed',
    ip: [],
    asn: [],
    location: { countries: ['India', 'United Kingdom'], states: [], cities: [], ranges: [] },
    /* The Global Default, both Slack policies and both Box policies. */
    usedIn: 5,
  },
]

// --- Device profiles ----------------------------------------------------------

const BASE_PROFILES: FingerprintProfile[] = [
  /* Scene 2: a trusted-device profile, agent-based, two devices a person.
     The four signals every request carries, plus hardware only the agent can
     read, at a mix of priorities (secure boot and manufacturer Medium, the
     rest of the hardware High) so the Signals tab shows what a priority is. */
  {
    id: 'fp-corp-devices',
    name: 'Corporate devices',
    mode: 'device',
    enabled: ['device-type', 'os', 'browser', 'ip', 'manufacturer', 'mac', 'tpm', 'motherboard', 'disk', 'secure-boot'],
    config: {},
    weights: {},
    reach: 'agent',
    registration: 'self',
    maxDevices: 2,
    roster: null,
    autoRegister: false,
    restrictMobile: false,
    restrictionSet: true,
    /* The corporate-devices policy, the Global Default's first rule, AWS
       production, Slack for contractors, and the Code review draft. */
    usedIn: 5,
  },
  /* Scene 3, the manager's device compliance brief: OS version, integrity
     (rooted, jailbroken, tampered), security (screen lock) and the miniOrange
     Authenticator floor. No device type, so phones and laptops both qualify;
     an OS floor only constrains the platform it names. Every version is a
     listed release, so no row reads "Not a listed release". */
  {
    id: 'fp-compliant',
    name: 'Compliant devices',
    mode: 'os',
    enabled: ['os-windows', 'os-macos', 'os-ios', 'os-android', 'integrity', 'screen-lock', 'mo-authenticator'],
    config: {
      'os-windows': { op: 'gte', value: '11' },
      'os-macos': { op: 'gte', value: '14' },
      'os-ios': { op: 'gte', value: '17' },
      'os-android': { op: 'gte', value: '13' },
      integrity: 'Not rooted, jailbroken or tampered',
      'screen-lock': 'PIN, passcode or password',
      'mo-authenticator': { op: 'gte', value: '6.4' },
    },
    weights: {},
    reach: 'agentless',
    registration: 'self',
    maxDevices: 3,
    roster: null,
    autoRegister: false,
    restrictMobile: false,
    restrictionSet: true,
    /* Device compliance, Developer tools, and the two AWS policies that read it. */
    usedIn: 4,
  },
]

// --- Policies -----------------------------------------------------------------

/* The last row of every scenario policy. Its name is fixed ("Nothing else
   matched") and only the outcome and the message are the author's. */
function denyAll(denyMessage: string): Rule {
  return { ...fallbackRule('deny'), denyMessage }
}

/* Scene 2's three bands. The evaluator compares strictly (above = >, below = <),
   so the bands are 0–39, 40–70 and 71 up, and every one names the device
   profile too — a device that is not a corporate one falls to the last row. */
const onCorporateDevice = () => cond('fingerprint', 'matches', ['fp-corp-devices'])

/* More states for the Live policies list (rollout.ts `seedVariety`; owner, 26 Nov 2026: "some should be inactive with no
   application, and some should be in draft. Have some more variation for the data so I can go better for all the edge
   cases"). Design only, after the seven above:
     Contractor access      Inactive, no application
     Partner sign-in        Inactive, no application, two rules
     Workday for HR         Draft, never active, on Workday
     Zoom meetings          Draft, never active, no application
     Salesforce for Sales   Active, with a saved draft that adds a rule */
const SEED_VARIETY: boolean = shows('seedVariety')
/* The policies rewritten for today's builder (rollout `seedToday`; owner, 28 Nov 2026: "rewrite all the policies that
   we have as of now based on whatever you are providing in the condition and the other things"). */
const SEED_TODAY: boolean = shows('seedToday')
/* Built only when asked for, and only after the seven above: `rule()` numbers rules from one counter, so minting these
   at load moved every later rule's id on every line, and the recorded markup (board-markup.test) with it. */
function varietyPolicies(): Policy[] {
  const SALES_RULE = rule({
    name: 'Sales, where we operate',
    who: { groupIds: ['sales'], userIds: [] },
    when: when(card(cond('zone', 'in zone', ['operating-countries']))),
    decision: '1fa',
    firstFactor: 'Password',
    matchEstimate: 120,
  })
  return [
  {
    id: 'sc-contractor-access',
    name: 'Contractor access',
    type: 'App Access',
    appIds: [],
    audience: audienceOf(['contractors']),
    status: 'inactive',
    lastModified: '5 days ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'Contractors on a corporate device',
        who: { groupIds: ['contractors'], userIds: [] },
        when: when(card(onCorporateDevice())),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['OTP over Email'],
        matchEstimate: 40,
      }),
    ],
    fallback: denyAll('Contractors sign in from a corporate device.'),
  },
  {
    id: 'sc-partner-signin',
    name: 'Partner sign-in',
    type: 'App Access',
    appIds: [],
    audience: EVERYONE,
    status: 'inactive',
    lastModified: '1 week ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'Partners, where we operate',
        who: { groupIds: [], userIds: [], exceptGroupIds: ['employees'] },
        when: when(card(cond('zone', 'in zone', ['operating-countries']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['OTP over Email'],
        matchEstimate: 18,
      }),
      rule({
        name: 'Employees',
        who: { groupIds: ['employees'], userIds: [] },
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 600,
      }),
    ],
    fallback: denyAll('Partner sign-ins come from the countries we work in.'),
  },
  {
    id: 'sc-workday-hr',
    name: 'Workday for HR',
    type: 'App Access',
    appIds: ['workday'],
    audience: audienceOf(['hr']),
    status: 'draft',
    lastModified: 'Yesterday',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'HR on a corporate device',
        who: { groupIds: ['hr'], userIds: [] },
        when: when(card(onCorporateDevice())),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 30,
      }),
    ],
    fallback: denyAll('Workday opens for HR on a corporate device.'),
  },
  {
    id: 'sc-zoom-meetings',
    name: 'Zoom meetings',
    type: 'App Access',
    appIds: [],
    audience: EVERYONE,
    status: 'draft',
    lastModified: '3 hours ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'Everyone, where we operate',
        who: { groupIds: [], userIds: [] },
        when: when(card(cond('zone', 'in zone', ['operating-countries']))),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 900,
      }),
    ],
    fallback: denyAll('Zoom opens from the countries we work in.'),
  },
  {
    id: 'sc-salesforce-sales',
    name: 'Salesforce for Sales',
    type: 'App Access',
    appIds: ['salesforce'],
    audience: audienceOf(['sales']),
    status: 'active',
    lastModified: '2 days ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [SALES_RULE],
    fallback: denyAll('Salesforce opens for Sales from the countries we work in.'),
    /* A draft waits: it adds a rule for Sales on a corporate device, ahead of the live one. */
    pendingDraft: {
      rules: [
        rule({
          name: 'Sales on a corporate device',
          who: { groupIds: ['sales'], userIds: [] },
          when: when(card(onCorporateDevice())),
          decision: '1fa',
          firstFactor: 'Password',
          matchEstimate: 70,
        }),
        SALES_RULE,
      ],
      savedAt: '2026-11-25T17:40:00+05:30',
      savedBy: 'Jaspreet Toor',
    },
  },
  ]
}

const BASE_POLICIES: Policy[] = [
  /* Where a sign-in lands when no application policy covers it, pinned to the
     top of the list by Policies.tsx. Still the one system policy: always on,
     every application, everyone, and it cannot be switched off or deleted.

     No longer "allow everything" (owner, 30 Sep 2026: "I need some
     constraints … make the default rule DENY if not matched"). A baseline a
     real tenant would set: from the countries the company works in, a
     corporate laptop signs in on a password and any other device adds OTP
     over Email (on in Authentication methods); anywhere else is refused by
     the last row. Rule 2 names only the zone, so every sign-in inside it is
     caught there and the last row's message is only ever about the country. */
  {
    id: 'global-default',
    name: 'Global Default Policy',
    type: 'App Access',
    appIds: [],
    status: 'always-on',
    lastModified: 'System',
    /* The day the tenant was set up: the system policy comes with it, and nobody has edited it since. */
    addedOn: '2026-03-04',
    modifiedBy: 'System',
    isSystem: true,
    audience: EVERYONE,
    rules: [
      rule({
        name: 'Corporate device, where we operate',
        when: when(card(cond('zone', 'in zone', ['operating-countries']), onCorporateDevice())),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 930,
      }),
      rule({
        name: 'Any other device, where we operate',
        when: when(card(cond('zone', 'in zone', ['operating-countries']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['OTP over Email'],
        matchEstimate: 290,
      }),
    ],
    fallback: denyAll('Sign-ins from outside the countries we work in are blocked. Contact your IT team.'),
  },

  /* Scene 1 — a zone in a policy. HR and Finance reach HRMS from an office,
     with a password and Google Authenticator; anywhere else is refused. The
     groups are the policy's audience as well as the rule's Who, so everyone
     else keeps falling through to the Global Default rather than being denied
     here.

     Seeded Inactive (Phase 4, 28 Sep 2026): the pitch opens on a policy that
     is built and not yet on, so Try a sign-in reads "Today | Stored version"
     — the Global Default today, this policy's rule 1 once it is turned on —
     and Turn on runs Before turning on. The other three stay Active. */
  {
    id: 'sc-hrms-office',
    name: 'HRMS access from corporate offices',
    type: 'App Access',
    appIds: ['hrms'],
    audience: audienceOf(['hr', 'finance']),
    status: 'inactive',
    lastModified: '2 hours ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'In a corporate office',
        who: { groupIds: ['hr', 'finance'], userIds: [] },
        when: when(card(cond('zone', 'in zone', ['corp-offices']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        /* Email notification on, default setup (rollout `seedToday`). */
        ...(SEED_TODAY ? { email: {} } : {}),
        matchEstimate: 118,
      }),
    ],
    fallback: denyAll('HRMS opens only from a corporate office. Contact IT if you need access from elsewhere.'),
  },

  /* Scene 2 — a trusted device and the device risk score, one rule per band.
     "Access the application through corporate devices only" is 53 characters
     and a policy name holds 50, so the name says "app". */
  {
    id: 'sc-corporate-devices',
    name: 'Access the app through corporate devices only',
    type: 'App Access',
    appIds: ['google-workspace'],
    audience: audienceOf(['sales', 'finance'], ['u-exec-2']),
    status: 'active',
    lastModified: '1 hour ago',
    modifiedBy: 'Jaspreet Toor',
    /* Today's builder (rollout `seedToday`): one rule on a corporate device, its Device risk check doing what three
       rules on the hidden score condition did — 0–39 a password, 40–69 adds an OTP, 70 and up denied. */
    rules: SEED_TODAY
      ? [
          rule({
            name: 'Corporate device, by device risk',
            who: { groupIds: ['sales', 'finance'], userIds: ['u-exec-2'] },
            when: when(card(onCorporateDevice())),
            decision: '1fa',
            firstFactor: 'Password',
            riskLadder: { middle: 'mfa', high: 'deny', mfaMethods: ['OTP over Email'] },
            email: {},
            matchEstimate: 211,
          }),
        ]
      : [
      rule({
        name: 'Low risk — password',
        who: { groupIds: ['sales', 'finance'], userIds: ['u-exec-2'] },
        when: when(card(onCorporateDevice(), cond('device-risk', 'below', ['40']))),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 164,
      }),
      rule({
        name: 'Medium risk — password and OTP',
        who: { groupIds: ['sales', 'finance'], userIds: ['u-exec-2'] },
        when: when(card(onCorporateDevice(), cond('device-risk', 'above', ['39']), cond('device-risk', 'below', ['71']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['OTP over Email'],
        matchEstimate: 38,
      }),
      rule({
        name: 'High risk — deny',
        who: { groupIds: ['sales', 'finance'], userIds: ['u-exec-2'] },
        when: when(card(onCorporateDevice(), cond('device-risk', 'above', ['70']))),
        decision: 'deny',
        denyMessage: 'This sign-in looks risky. Try again later, or contact IT.',
        matchEstimate: 9,
      }),
        ],
    fallback: denyAll('Google Workspace opens only on a registered corporate device.'),
  },

  /* Scene 3 — device health. A compliant device is let in; anything else is
     refused by the last row. Everyone the apps serve, so no Who. */
  {
    id: 'sc-device-compliance',
    name: 'Device compliance for Outlook and Dropbox',
    type: 'App Access',
    appIds: ['outlook', 'dropbox'],
    audience: EVERYONE,
    status: 'active',
    lastModified: '45 minutes ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'Compliant device',
        when: when(card(cond('fingerprint', 'matches', ['fp-compliant']))),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 1090,
      }),
    ],
    fallback: denyAll('Your device does not meet the security requirements. Update it, or contact IT.'),
  },

  /* Scene 4 — scenes 1 and 3 together, as separate rules. The office on a
     compliant device is a password; a compliant device elsewhere adds a push;
     a device that fails the checks is refused. The narrower rule goes first:
     the other order would make it unreachable.

     Finance uses GitHub too (30 Sep 2026, TESTING-V4 §13): on a compliant
     device they are asked for a password and Google Authenticator, in a rule
     of their own AFTER the Engineering ones. Nobody in one group sees the two
     meet; somebody in both (Maya Iyer) lands on rule 1 first and is let in on
     a password — the conflict the troubleshooting run explains. */
  {
    id: 'sc-dev-tools',
    name: 'Developer tools — office and device checks',
    type: 'App Access',
    appIds: ['github', 'jira'],
    audience: audienceOf(['engineering', 'devops', 'finance']),
    status: 'active',
    lastModified: '20 minutes ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'In the office on a compliant device',
        who: { groupIds: ['engineering', 'devops'], userIds: [] },
        when: when(card(cond('zone', 'in zone', ['corp-offices']), cond('fingerprint', 'matches', ['fp-compliant']))),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 214,
      }),
      rule({
        name: 'Compliant device, working remotely',
        who: { groupIds: ['engineering', 'devops'], userIds: [] },
        when: when(card(cond('fingerprint', 'matches', ['fp-compliant']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        matchEstimate: 96,
      }),
      rule({
        name: 'Finance, on a compliant device',
        who: { groupIds: ['finance'], userIds: [] },
        when: when(card(cond('fingerprint', 'matches', ['fp-compliant']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 31,
      }),
    ],
    fallback: denyAll('GitHub and Jira need a compliant device. Update your device, or contact IT.'),
  },

  /* ---------------------------------------------------------------------------
     The troubleshooting estate (30 Sep 2026), made one policy per application
     (owner, 14 Oct 2026: "one application has at most one sign-in policy").
     Owner, 30 Sep: "with this few policies it's hard to fulfil all the use
     cases". Three applications are covered by a policy that holds a rule for
     each team, so that every way a person can get an answer they did not
     expect is one saved sign-in away. Each lints clean; what goes wrong is
     only ever the PERSON (two groups, or named) meeting two of its rules.

       AWS    one policy for Engineering, DevOps, Contractors and Finance.
              Maya Iyer (Engineering and Finance) lands on the Engineering
              rule first; the first rule refuses contractors away from the
              office, above the rule that lets Engineering in, so Leo
              Fernandes (Engineering and a contractor) is refused from
              London; Finance's rule lets Thomas Byrne in, and the rule that
              refuses him by name sits below it. Nobody in IT Admins is
              covered.
       Slack  one policy for everyone; the rules for Engineering and
              Contractors come first, and the Engineering rule takes
              Contractors back out, which leaves Leo out of it.
       Box    one policy for Engineering and Design: Tanmay Joshi (both) meets
              the Engineering rule first.
     ------------------------------------------------------------------------ */

  /* AWS: the three AWS policies merged (14 Oct 2026) into the first, with the
     audience of all three. Rules read in the order the engine ranked the
     policies: Engineering's (the largest audience, highest in the list), then
     Finance's billing rules, then DevOps's production rule, each with its old
     audience as the rule's Who. Last row: Engineering's, the broadest
     audience's (all three said the same thing in other words).

     Contractors reach it from an office only, on a compliant device and with
     Google Authenticator; the contractor Deny is rule 1 so it is read before
     anything that could let a contractor in. Naming Thomas Byrne in a Deny of
     his own sits BELOW the rule that lets Finance in, so on a compliant
     device that rule still lets him in: naming somebody does not move their
     rule up. */
  {
    id: 'sc-aws-engineering',
    name: 'AWS access',
    type: 'App Access',
    appIds: ['aws'],
    audience: audienceOf(['engineering', 'devops', 'contractors', 'finance']),
    status: 'active',
    lastModified: '3 days ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'Contractors away from the office',
        who: { groupIds: ['contractors'], userIds: [] },
        when: when(card(cond('zone', 'not in zone', ['corp-offices']))),
        decision: 'deny',
        denyMessage: 'Contractors reach AWS from a corporate office only.',
        /* The admins hear of each refusal (rollout `seedToday`). */
        ...(SEED_TODAY ? { email: { user: false, admins: true } } : {}),
        matchEstimate: 41,
      }),
      rule({
        name: 'Engineers on a compliant device',
        who: { groupIds: ['engineering', 'devops'], userIds: [] },
        when: when(card(cond('fingerprint', 'matches', ['fp-compliant']))),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 262,
      }),
      rule({
        name: 'Contractors in the office',
        who: { groupIds: ['contractors'], userIds: [] },
        when: when(card(cond('zone', 'in zone', ['corp-offices']), cond('fingerprint', 'matches', ['fp-compliant']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 23,
      }),
      rule({
        name: 'Finance, on a compliant device',
        who: { groupIds: ['finance'], userIds: [] },
        when: when(card(cond('fingerprint', 'matches', ['fp-compliant']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['Google Authenticator'],
        matchEstimate: 72,
      }),
      rule({
        name: 'Thomas Byrne — access ends Friday',
        who: { groupIds: [], userIds: ['u-fin-4'] },
        decision: 'deny',
        denyMessage: 'Your AWS access has ended. Contact IT if you still need it.',
        matchEstimate: 1,
      }),
      rule({
        name: 'DevOps, on a registered corporate device',
        who: { groupIds: ['devops'], userIds: [] },
        when: when(card(onCorporateDevice())),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        matchEstimate: 26,
      }),
    ],
    fallback: denyAll('AWS needs a compliant device. Update your device, or contact IT.'),
  },

  /* Slack: the two Slack policies merged (14 Oct 2026) into the one for
     everyone — the DEFAULT group — keeping EVERYONE as its audience. The
     group rules come first, as the group's policy used to decide before the
     one for everyone: engineers sign in on a password from the countries we
     work in — except contractors, who need a corporate device and an OTP over
     Email. A contract engineer is in Engineering AND Contractors, and the
     exception wins. The last rule is the old everyone rule, which takes the
     contractors out so that one off a corporate device is still refused, as
     it was. Last row: the broadest audience's (everyone's). */
  {
    id: 'sc-slack-everyone',
    name: 'Slack access',
    type: 'App Access',
    appIds: ['slack'],
    audience: EVERYONE,
    status: 'active',
    lastModified: '4 days ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'Engineers, where we operate',
        who: { groupIds: ['engineering'], userIds: [], exceptGroupIds: ['contractors'] },
        when: when(card(cond('zone', 'in zone', ['operating-countries']))),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 296,
      }),
      rule({
        name: 'Contractors on a corporate device',
        who: { groupIds: ['contractors'], userIds: [] },
        when: when(card(onCorporateDevice())),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['OTP over Email'],
        matchEstimate: 58,
      }),
      rule({
        name: 'Everyone else, where we operate',
        who: { groupIds: [], userIds: [], exceptGroupIds: ['contractors'] },
        when: when(card(cond('zone', 'in zone', ['operating-countries']))),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 905,
      }),
    ],
    fallback: denyAll('Slack opens only from the countries we work in.'),
  },

  /* GitHub: "Code review for Finance", a draft, was merged away (14 Oct
     2026). Developer tools already covers Finance on GitHub, and its Finance
     rule decides first, so the draft's one rule (a corporate device on a
     password) could never be reached: it is not carried over. */

  /* Box: one policy for Engineering and Design (owner, 1 Oct 2026: "think
     someone called Tanmay is in 2 groups, one is Engineering group and one is
     Design group. For Engineering there is a different policy like sign in
     with password as first factor, but for the Design group it's sign in with
     2FA"). Box is the one application in the catalogue both teams work in
     every day; there is no Figma here, and no logo for one. Two rules, one per
     group, each from the countries we work in. Engineering's first: somebody
     in both lands on it, so Tanmay Joshi gets a password, and a rule naming
     him above it is the fix if Design's should win. Anyone in Design alone
     gets the push, and nobody else is in both. Last row: the same words
     either old policy ended with. */
  {
    id: 'sc-box-engineering',
    name: 'Box access',
    type: 'App Access',
    appIds: ['box'],
    audience: audienceOf(['engineering', 'design']),
    status: 'active',
    lastModified: '2 days ago',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({
        name: 'Engineers, where we operate',
        who: { groupIds: ['engineering'], userIds: [] },
        when: when(card(cond('zone', 'in zone', ['operating-countries']))),
        decision: '1fa',
        firstFactor: 'Password',
        matchEstimate: 241,
      }),
      rule({
        name: 'Designers, where we operate',
        who: { groupIds: ['design'], userIds: [] },
        when: when(card(cond('zone', 'in zone', ['operating-countries']))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'specific',
        secondFactorMethods: ['miniOrange Push'],
        matchEstimate: 20,
      }),
    ],
    fallback: denyAll('Box opens only from the countries we work in.'),
  },
  /* Design only: the extra states the Live policies list needs to show (`seedVariety`, above). */
  ...(SEED_VARIETY ? varietyPolicies() : []),
]

// --- Post sign-in policies ----------------------------------------------------

/* The second policy type (owner, 13 Oct 2026; post-sign-in.ts): what happens
   during the session, each time an event of a linked application happens.
   Kept apart from the list above on purpose: every sign-in surface reads
   `type === 'App Access'`, and fixtures adds these after the sign-in
   policies, where list order means nothing to them.

   Built in the board, as a sign-in policy is (owner, 13 Oct 2026: "use the
   same sign-in builder for post sign-in"), so the rules are the board's own:
   `rule()` with a Who / If / Then, the If in the catalogue's post sign-in
   conditions (data.ts, `phase: 'post'`) and the Then in `action`. The last
   row is the policy's "Nothing else matched", and its `action` is what
   happens to any other event. The applications are linked from outside, each
   with the events of it the policy decides, through `linkApp`, which keeps
   the catalogue's order and mirrors `appIds` — so a seed can never link an
   event the catalogue does not have.

   Two policies, so the Post sign-in tab opens on both states the owner ruled
   on: one live and complete, linked to two applications, and one draft whose
   last row has no action yet, so the board says what is left. */

/* A post sign-in policy: its rules and last row, then the applications linked
   to it, in the order they were linked, each with its events. Everyone, as a
   new one is (`blankPostSignInPolicy`): a rule's Who narrows it. */
function postSignIn(
  head: Pick<Policy, 'id' | 'name' | 'status' | 'lastModified' | 'modifiedBy'>,
  rules: Rule[],
  last: PostAction | undefined,
  links: [appId: string, eventIds: string[]][],
): Policy {
  const fallback = fallbackRule('1fa')
  const policy: Policy = { ...head, type: 'Session', appIds: [], audience: EVERYONE, rules, fallback: last ? { ...fallback, action: last } : fallback, session: { links: [] } }
  return links.reduce((p, [appId, eventIds]) => linkApp(p, appId, eventIds), policy)
}

export const showcasePostSignInPolicies: Policy[] = [
  /* Live and complete (the store would not let it be turned on otherwise).
     Read top to bottom: a large export is refused, a confidential file asks
     for a second factor, high user risk ends the session, and a device out of
     compliance is blocked on that application; anything else goes ahead.
     Salesforce first, then Workday, as an admin would link them: Salesforce
     with its exports and downloads and two session events, Workday with its
     worker export and bank details. */
  postSignIn(
    { id: 'ps-data-export', name: 'Data export protection', status: 'active', lastModified: '3 days ago', modifiedBy: 'Jaspreet Toor' },
    [
      rule({ name: 'Large export', when: when(card(cond('records', 'above', ['1000']))), action: 'deny' }),
      rule({ name: 'Confidential file', when: when(card(cond('label', 'is', ['Confidential']))), action: 'step-up' }),
      rule({ name: 'High risk', when: when(card(cond('user-risk', 'is', ['High']))), action: 'terminate' }),
      rule({ name: 'Non-compliant device', when: when(card(cond('device-compliance', 'is', ['Not compliant']))), action: 'block-device' }),
    ],
    'allow',
    [
      ['salesforce', ['sf-report-export', 'sf-api-query', 'sf-file-download', 'risk-change', 'device-compliance']],
      ['workday', ['wd-export', 'wd-bank']],
    ],
  ),

  /* A draft: one rule set and the last row's action not chosen yet, so the
     board says "Choose an action for Nothing else matched." and Turn on is
     refused until it is. Outside the corporate offices a second factor is
     asked. Linked to Slack and GitHub already: a draft acts on nothing, so its
     links wait on it. */
  postSignIn(
    { id: 'ps-collab', name: 'Collaboration tools', status: 'draft', lastModified: 'Yesterday', modifiedBy: 'Jaspreet Toor' },
    [rule({ name: 'Outside the office', when: when(card(cond('zone', 'not in zone', ['corp-offices']))), action: 'step-up' })],
    undefined,
    [
      ['slack', ['sl-download', 'sl-external-invite']],
      ['github', ['gh-token']],
    ],
  ),
]

// --- Templates ----------------------------------------------------------------

/* Simple, one idea each, and built on the zones and profiles above so that
   Use never comes back asking for a missing zone or device profile. A
   template has no last row of its own (the policy's is Allow), so every
   refusal here is a rule of its own. All shipped, and every category has at
   least one, because the template sheet always offers all four. */

const BASE_SCENARIOS: Scenario[] = [
  {
    id: 'st-mfa', provided: true, name: 'Require MFA for everyone', category: 'Quick Protection',
    description: 'Every sign-in needs a password and a second factor.',
    audience: EVERYONE,
    rules: [{
      name: 'Every sign-in', ifText: 'Any sign-in', decision: '2fa',
      build: () => rule({ name: 'Every sign-in', decision: '2fa', firstFactor: 'Password', secondFactor: 'any', matchEstimate: 1240 }),
    }],
  },
  {
    id: 'st-office', provided: true, name: 'Block sign-ins outside the office', category: 'Quick Protection',
    description: 'Deny any sign-in that does not come from the Corporate offices zone.',
    audience: EVERYONE,
    rules: [{
      name: 'Outside the office', ifText: 'Not in zone Corporate offices', decision: 'deny',
      build: () => rule({ name: 'Outside the office', when: when(card(cond('zone', 'not in zone', ['corp-offices']))), decision: 'deny', matchEstimate: 310 }),
    }],
  },
  {
    id: 'st-compliant', provided: true, name: 'Compliant devices only', category: 'Device-based',
    description: 'Deny devices that fail the OS, integrity, screen lock or Authenticator checks.',
    audience: EVERYONE,
    rules: [{
      name: 'Device is not compliant', ifText: 'Device does not match Compliant devices', decision: 'deny',
      build: () => rule({ name: 'Device is not compliant', when: when(card(cond('fingerprint', 'does not match', ['fp-compliant']))), decision: 'deny', matchEstimate: 150 }),
    }],
  },
  {
    id: 'st-corporate', provided: true, name: 'Corporate devices only', category: 'Device-based',
    description: 'Deny sign-ins from any device that is not a registered corporate device.',
    audience: EVERYONE,
    rules: [{
      name: 'Not a corporate device', ifText: 'Device does not match Corporate devices', decision: 'deny',
      build: () => rule({ name: 'Not a corporate device', when: when(card(cond('fingerprint', 'does not match', ['fp-corp-devices']))), decision: 'deny', matchEstimate: 260 }),
    }],
  },
  {
    id: 'st-risk', provided: true, name: 'Step up as device risk rises', category: 'Risk-based',
    description: 'High risk is denied, medium risk adds an OTP, low risk signs in with a password.',
    audience: EVERYONE,
    /* Today's builder (rollout `seedToday`): one rule on a corporate device with its Device risk check. */
    rules: SEED_TODAY
      ? [
          {
            name: 'Corporate device, by device risk', ifText: 'Device profile is Corporate devices · device risk check', decision: '1fa',
            build: () =>
              rule({
                name: 'Corporate device, by device risk',
                when: when(card(onCorporateDevice())),
                decision: '1fa',
                firstFactor: 'Password',
                riskLadder: { middle: 'mfa', high: 'deny', mfaMethods: ['OTP over Email'] },
                matchEstimate: 204,
              }),
          },
        ]
      : [
          {
            name: 'High risk', ifText: 'Device risk score above 70', decision: 'deny',
            build: () => rule({ name: 'High risk', when: when(card(cond('device-risk', 'above', ['70']))), decision: 'deny', matchEstimate: 24 }),
          },
          {
            name: 'Medium risk', ifText: 'Device risk score above 39', decision: '2fa',
            build: () => rule({ name: 'Medium risk', when: when(card(cond('device-risk', 'above', ['39']))), decision: '2fa', firstFactor: 'Password', secondFactor: 'specific', secondFactorMethods: ['OTP over Email'], matchEstimate: 180 }),
          },
        ],
  },
  {
    id: 'st-india', provided: true, name: 'Sign in from India only', category: 'Compliance',
    description: 'Keep access inside the country: deny sign-ins located outside India.',
    audience: EVERYONE,
    rules: [{
      name: 'Outside India', ifText: 'Not in zone India', decision: 'deny',
      build: () => rule({ name: 'Outside India', when: when(card(cond('zone', 'not in zone', ['india']))), decision: 'deny', matchEstimate: 42 }),
    }],
  },
]

// --- Saved sign-ins -------------------------------------------------------------

/* Twenty-nine sign-ins somebody on this tenant has promised will keep
   working, or keep being refused: the first six one per thing the four
   policies decide, then ten more so every policy has a few, then Maya Iyer's
   and James Whitfield's, then nine troubleshooting cases, one per way a
   person can get an answer they did not expect (below), then the owner's
   own two-group case on Box (1 Oct 2026): Tanmay Joshi in Engineering and
   Design, and Ishita Banerjee in Design alone. Every one on a live policy passes on load, so the first thing a change can do to them is break one —
   which is what the guard is for. Kavya in the office and Neha at home
   are promises about HRMS as it will decide, and HRMS opens Inactive, so they
   read Fail until it is turned on (or assumed on); turning it on is what makes
   them pass (saved-sign-ins.test.ts).

   A Monday at half past nine in Pune, stated, so a rule about the hour or the
   weekday reads the same on every day the showcase is opened. The office
   address is in the Corporate offices block; the home one is not. */
const MONDAY_0930: NonNullable<SignInFacts['when']> = { date: '2026-09-28', time: '09:30', timeZone: TENANT_TZ, source: 'stated' }
const OFFICE = { address: '203.0.113.24', source: 'stated' } as const
const HOME = { address: '192.0.2.10', source: 'stated' } as const
/* The Bengaluru office block, and a London residential line (RFC 5737). */
const BRANCH = { address: '198.51.100.20', source: 'stated' } as const
const LONDON = { address: '192.0.2.200', source: 'stated' } as const
/* Another London line, for the contract engineer working from there. */
const LONDON_2 = { address: '192.0.2.210', source: 'stated' } as const
/* A hotel line in Austin, Texas (RFC 5737): outside the Operating countries
   zone, so the Global Default refuses it whatever the device. */
const AUSTIN = { address: '192.0.2.140', source: 'stated' } as const
/* The registered corporate laptop the Global Default's rule 1 lets in on a
   password. Stated on every sign-in the Global Default decides, so its first
   rule is graded rather than left undecided for want of a device. */
const CORP_LAPTOP = devicePreset('win11-registered').facts
const SAVED = { savedBy: 'Jaspreet Toor', savedAt: '2026-09-24T16:30:00+05:30' }

/* A personal Mac a year behind: macOS 13 under the Compliant devices floor of
   14, no Device Agent, and — as on every laptop row — the handset-only
   signals stated absent. No preset describes it, so it is stated in full. */
const UNMANAGED_MAC: SignInDevice = {
  source: 'stated',
  platform: 'macos',
  osVersion: '13',
  formFactor: 'Laptop',
  browser: { family: 'safari', version: '17.0' },
  integrity: null,
  screenLock: null,
  authenticatorVersion: null,
  agentInstalled: false,
  agentVersion: null,
  registeredToPerson: false,
  registeredCount: 0,
}

const BASE_SAVED_SIGN_INS: SavedSignIn[] = [
  {
    id: 'ssi-kavya-office',
    name: 'Kavya Menon in the office',
    facts: { personId: 'u-hr-1', appId: 'hrms', network: OFFICE, when: MONDAY_0930, device: CORP_LAPTOP },
    expected: '2fa',
    level: 'must-pass',
    ...SAVED,
  },
  {
    id: 'ssi-neha-home',
    name: 'Neha Kapoor at home',
    facts: { personId: 'u-hr-2', appId: 'hrms', network: HOME, when: MONDAY_0930, device: CORP_LAPTOP },
    expected: 'deny',
    level: 'note',
    ...SAVED,
  },
  {
    id: 'ssi-aisha-hrms',
    name: 'Aisha Khan on HRMS',
    facts: { personId: 'u-sales-1', appId: 'hrms', network: OFFICE, when: MONDAY_0930, device: CORP_LAPTOP },
    expected: '1fa',
    level: 'note',
    ...SAVED,
  },
  {
    id: 'ssi-devon-android',
    name: 'Devon Rao on Android 12',
    facts: { personId: 'devon', appId: 'outlook', when: MONDAY_0930, device: devicePreset('android-12').facts },
    expected: 'deny',
    level: 'must-pass',
    ...SAVED,
  },
  /* IT Admins are outside the HRMS policy's audience, so the Global Default
     decides: the sign-in that proves the policy has not grown past HR and
     Finance. */
  {
    id: 'ssi-ravi-hrms',
    name: 'Ravi Menon on HRMS',
    facts: { personId: 'u-it-1', appId: 'hrms', network: OFFICE, when: MONDAY_0930, device: CORP_LAPTOP },
    expected: '1fa',
    level: 'protected',
    ...SAVED,
  },
  /* The registered corporate laptop, with its second device already
     registered, at low risk: rule 1 of the corporate-devices policy. */
  {
    id: 'ssi-vikram-laptop',
    name: 'Vikram Nair on a corporate laptop',
    facts: {
      personId: 'u-exec-2',
      appId: 'google-workspace',
      when: MONDAY_0930,
      device: { ...devicePreset('win11-registered').facts, agentVersion: '4.2', registeredCount: 2 },
      risk: { score: 12, source: 'stated' },
    },
    expected: '1fa',
    level: 'protected',
    ...SAVED,
  },

  /* ---------------------------------------------------------------------------
     Ten more (28 Sep 2026, Policy testing V4 §5), so that no policy's Tests
     dock opens empty in the demo: every scenario policy's applications now
     have three or four, at a mix of levels, each expecting what the seeded
     policies decide as they stand — a saved sign-in that failed on a clean
     tenant would stop every save the guard reads it on.

     Each is chosen to stay where the guard scenes pin the tenant
     (library-guard.test.ts): the office sign-ins on GitHub and Jira come from
     the Bengaluru office block, so removing the Pune block moves only Kavya;
     the one away from the office is in London, so adding the home block to
     the office zone moves only Neha; and no new device is on Android 12, so
     lowering the Android floor lets in only Devon. Names never repeat one the
     demo saves live ("Hannah Lowe on an iPhone", "Devon Rao on Dropbox").
     ------------------------------------------------------------------------ */

  /* Developer tools (GitHub, Jira): each of its three answers, and a person
     outside its audience. */
  {
    id: 'ssi-arun-office',
    name: 'Arun Patel in the office',
    facts: { personId: 'arun', appId: 'github', network: BRANCH, when: MONDAY_0930, device: devicePreset('win11-registered').facts },
    expected: '1fa',
    level: 'must-pass',
    ...SAVED,
  },
  {
    id: 'ssi-sofia-london',
    name: 'Sofia Marchetti in London on an iPhone',
    facts: { personId: 'u-eng-2', appId: 'jira', network: LONDON, when: MONDAY_0930, device: devicePreset('iphone').facts },
    expected: '2fa',
    level: 'note',
    ...SAVED,
  },
  {
    id: 'ssi-tom-win10',
    name: 'Tom Whelan on Windows 10',
    facts: { personId: 'u-dev-3', appId: 'github', network: BRANCH, when: MONDAY_0930, device: devicePreset('win10').facts },
    expected: 'deny',
    level: 'protected',
    ...SAVED,
  },
  /* Contractors are outside Developer tools' audience, so the Global Default
     decides: the sign-in that proves the policy has not grown past its
     engineers. At home in India on a laptop with no Device Agent, so not a
     corporate device: the Global Default's rule 2, OTP over Email. */
  {
    id: 'ssi-contractor-jira',
    name: 'Contractor at home on Jira',
    facts: { personId: 'u-con-5', appId: 'jira', network: HOME, when: MONDAY_0930, device: devicePreset('win10').facts },
    expected: '2fa',
    level: 'note',
    ...SAVED,
  },

  /* Device compliance (Outlook, Dropbox), beside Devon's Android 12. */
  {
    id: 'ssi-sanjay-iphone',
    name: 'Sanjay Bhatt on Outlook from an iPhone',
    facts: { personId: 'u-emp-1', appId: 'outlook', network: HOME, when: MONDAY_0930, device: devicePreset('iphone').facts },
    expected: '1fa',
    level: 'must-pass',
    ...SAVED,
  },
  {
    id: 'ssi-priya-mac',
    name: 'Priya on an unmanaged Mac',
    facts: { personId: 'priya', appId: 'dropbox', network: HOME, when: MONDAY_0930, device: UNMANAGED_MAC },
    expected: 'deny',
    level: 'note',
    ...SAVED,
  },
  {
    id: 'ssi-ivy-android',
    name: 'Ivy Zhang on an Android 14 phone',
    facts: { personId: 'u-con-2', appId: 'dropbox', network: HOME, when: MONDAY_0930, device: devicePreset('android-14').facts },
    expected: '1fa',
    level: 'note',
    ...SAVED,
  },

  /* Corporate devices (Google Workspace): the other two risk bands, and a
     laptop that is not a corporate one. Each states its score, so no risk
     profile moves it. */
  {
    id: 'ssi-rahul-medium',
    name: 'Rahul Verma at medium risk',
    facts: { personId: 'u-sales-2', appId: 'google-workspace', network: OFFICE, when: MONDAY_0930, device: devicePreset('win11-registered').facts, risk: { score: 55, source: 'stated' } },
    expected: '2fa',
    level: 'must-pass',
    ...SAVED,
  },
  {
    id: 'ssi-emily-high',
    name: 'Emily Carter at high risk',
    facts: { personId: 'u-sales-3', appId: 'google-workspace', network: HOME, when: MONDAY_0930, device: devicePreset('win11-registered').facts, risk: { score: 86, source: 'stated' } },
    expected: 'deny',
    level: 'note',
    ...SAVED,
  },
  {
    id: 'ssi-aisha-laptop',
    name: 'Aisha Khan on a personal laptop',
    facts: { personId: 'u-sales-1', appId: 'google-workspace', network: HOME, when: MONDAY_0930, device: devicePreset('win11-no-agent').facts, risk: { score: 12, source: 'stated' } },
    expected: 'deny',
    level: 'note',
    ...SAVED,
  },

  /* The troubleshooting case (TESTING-V4 §13), one click away: Maya Iyer, in
     Engineering and Finance, in the Bengaluru office on a compliant laptop.
     Rule 1 (Engineering, a password) matches first; rule 3 (Finance, 2FA)
     would match too. Saved as what the policy decides today, so it passes on
     load — the conflict is the story, not a failure. */
  {
    id: 'ssi-maya-github',
    name: 'Maya Iyer on GitHub — Engineering and Finance',
    facts: { personId: 'u-maya', appId: 'github', network: BRANCH, when: MONDAY_0930, device: devicePreset('win11-registered').facts },
    expected: '1fa',
    level: 'note',
    ...SAVED,
  },

  /* The Global Default's refusal, one click away (30 Sep 2026): James Whitfield
     of HR opens Workday from a hotel in Austin. No application policy covers
     Workday, so the Global Default decides, and on his registered corporate
     laptop too — so what refuses him is the country, not the device. A
     must-pass promise that it stays refused. */
  {
    id: 'ssi-james-austin',
    name: 'James Whitfield in Austin on Workday',
    facts: { personId: 'u-hr-3', appId: 'workday', network: AUSTIN, when: MONDAY_0930, device: CORP_LAPTOP },
    expected: 'deny',
    level: 'must-pass',
    ...SAVED,
  },

  /* ---------------------------------------------------------------------------
     The troubleshooting cases (30 Sep 2026), one saved sign-in each, named for
     the case and expecting what the engine really decides — so each passes on
     load, and what it shows is WHY, not a failure. All Notes: they explain,
     they promise nothing a save should stop for. Maya Iyer's first one (above)
     is the headline: two rules for her two groups in one policy.

     Two cases need no sign-in of their own, and have none, because the seed's
     promise is that every saved sign-in on a live policy passes on load (the
     guard's demo beats count on it): a switched-off policy that would change
     the answer is Kavya Menon in the office (HRMS is off, and on it would ask
     her for 2FA — why her promise fails today); a fact not stated is Maya's
     first sign-in with its device taken off (Can't tell: a password, 2FA or a
     refusal).

     None moves in a guard scene (library-guard.test.ts): the office ones are
     in the Bengaluru block, the away ones in London or at home on a policy
     that never reads the office zone, and no device is on Android 12.
     ------------------------------------------------------------------------ */

  /* Maya in London on her compliant laptop: rule 2 (Engineering, a push)
     decides; rule 3 (Finance, Google Authenticator) also applies — the same
     decision with another factor, so it is worth knowing and not a conflict. */
  {
    id: 'ssi-maya-london',
    name: 'Maya Iyer on GitHub from London — same answer',
    facts: { personId: 'u-maya', appId: 'github', network: LONDON, when: MONDAY_0930, device: devicePreset('win11-registered').facts },
    expected: '2fa',
    level: 'note',
    ...SAVED,
  },
  /* Maya is in two groups the AWS policy has a rule for: the Engineering rule
     is above Finance's and lets her in on a password; Finance's would ask for
     Google Authenticator. */
  {
    id: 'ssi-maya-aws',
    name: 'Maya Iyer on AWS — two groups with a rule',
    facts: { personId: 'u-maya', appId: 'aws', network: BRANCH, when: MONDAY_0930, device: devicePreset('win11-registered').facts },
    expected: '1fa',
    level: 'note',
    ...SAVED,
  },
  /* DevOps has two rules in the AWS policy: the production rule made for them
     never decides, because the Engineering rule, which also names DevOps, is
     above it. */
  {
    id: 'ssi-tom-aws',
    name: 'Tom Whelan on AWS — two rules for DevOps',
    facts: { personId: 'u-dev-3', appId: 'aws', network: BRANCH, when: MONDAY_0930, device: CORP_LAPTOP },
    expected: '1fa',
    level: 'note',
    ...SAVED,
  },
  /* Slack is open to everyone, and the policy's group rules come before the
     rule for everyone else, so Devon's group rule decides. */
  {
    id: 'ssi-devon-slack',
    name: 'Devon Rao on Slack — a group rule before Everyone',
    facts: { personId: 'devon', appId: 'slack', network: HOME, when: MONDAY_0930, device: CORP_LAPTOP },
    expected: '2fa',
    level: 'note',
    ...SAVED,
  },
  /* Leo is in Engineering, and rule 1 is for Engineering — except
     Contractors, and he is a contractor too. Rule 2, for contractors on a
     corporate device, decides. */
  {
    id: 'ssi-leo-slack',
    name: 'Leo Fernandes on Slack — left out by an exception',
    facts: { personId: 'u-leo', appId: 'slack', network: HOME, when: MONDAY_0930, device: CORP_LAPTOP },
    expected: '2fa',
    level: 'note',
    ...SAVED,
  },
  /* From London, rule 1 (contractors away from the office) refuses Leo
     before rule 2 (engineers on a compliant device) would let him in. */
  {
    id: 'ssi-leo-aws',
    name: 'Leo Fernandes on AWS from London — a Deny comes first',
    facts: { personId: 'u-leo', appId: 'aws', network: LONDON_2, when: MONDAY_0930, device: devicePreset('win11-registered').facts },
    expected: 'deny',
    level: 'note',
    ...SAVED,
  },
  /* Thomas is named in a Deny, but it is below Finance's rule: on a compliant device rule 1
     (Finance on a compliant device) lets him in first. */
  {
    id: 'ssi-thomas-aws',
    name: 'Thomas Byrne on AWS — named in a later Deny',
    facts: { personId: 'u-fin-4', appId: 'aws', network: BRANCH, when: MONDAY_0930, device: devicePreset('win11-registered').facts },
    expected: '2fa',
    level: 'note',
    ...SAVED,
  },
  /* Finance on GitHub: Developer tools has a rule of its own for them, so the
     sign-in is decided there (the draft policy that once sat beside it is
     gone: one policy per application). */
  {
    id: 'ssi-priya-github',
    name: 'Priya Sharma on GitHub — Finance has its own rule',
    facts: { personId: 'priya', appId: 'github', network: BRANCH, when: MONDAY_0930, device: devicePreset('win11-registered').facts },
    expected: '2fa',
    level: 'note',
    ...SAVED,
  },
  /* The AWS policy does not cover IT Admins: the Global Default decides. */
  {
    id: 'ssi-ravi-aws',
    name: 'Ravi Menon on AWS — no AWS policy covers IT Admins',
    facts: { personId: 'u-it-1', appId: 'aws', network: BRANCH, when: MONDAY_0930, device: CORP_LAPTOP },
    expected: '1fa',
    level: 'note',
    ...SAVED,
  },
  /* The owner's own case (1 Oct 2026), one click away: Tanmay Joshi, in
     Engineering and Design, opens Box from the Bengaluru office. The
     Engineering rule is above the Design one and lets him in on a password;
     the Design rule would ask for a push. Saved as what the engine decides, like
     Maya's, so it passes on load and what it shows is why. */
  {
    id: 'ssi-tanmay-box',
    name: 'Tanmay Joshi on Box — Engineering and Design',
    facts: { personId: 'u-tanmay', appId: 'box', network: BRANCH, when: MONDAY_0930, device: devicePreset('win11-registered').facts },
    expected: '1fa',
    level: 'note',
    ...SAVED,
  },
  /* And the other half of it: Ishita Banerjee, in Design alone, on the same
     line and laptop. The Design rule decides, and asks for a push — what
     Tanmay would get if it were above the Engineering one. It is also the
     second sign-in on Box, so the policy's Saved sign-ins tab does not open
     on just one (saved-sign-ins.test.ts). */
  {
    id: 'ssi-ishita-box',
    name: 'Ishita Banerjee on Box — Design alone',
    facts: { personId: 'u-des-1', appId: 'box', network: BRANCH, when: MONDAY_0930, device: devicePreset('win11-registered').facts },
    expected: '2fa',
    level: 'note',
    ...SAVED,
  },
]

// --- The data sweep (rollout `seedSweep`, Design only) ----------------------------

/* Owner, 9 Dec 2026: "give it a full data sweep based on the current scenario" (seed-sweep.ts). Minted here, after
   every rule above, so no other line's rule, card or condition ids move. On Design the old all-platform Compliant
   devices profile goes: its four one-OS device health profiles stand in for it, and every rule that named it names
   them. Zones and profiles say how many policies name them. */
const SWEPT_POLICIES: Policy[] = SEED_SWEEP ? sweepPolicies() : []

/* The 20-rule stress test, a draft on the spare apps (rollout `stressSeed`, Design only; stress-seed.ts). */
const STRESS_POLICIES: Policy[] = shows('stressSeed') && SEED_SWEEP ? [stressPolicy()] : []

export const showcasePolicies: Policy[] = SEED_SWEEP ? [...BASE_POLICIES.map(sweepPolicy), ...SWEPT_POLICIES, ...STRESS_POLICIES] : BASE_POLICIES

export const showcaseScenarios: Scenario[] = SEED_SWEEP ? BASE_SCENARIOS.map(sweepScenario) : BASE_SCENARIOS

const NAMED_BY: Policy[] = [...showcasePolicies, ...showcasePostSignInPolicies]

export const showcaseZones: Zone[] = SEED_SWEEP
  ? [...BASE_ZONES, ...sweepZones()].map((z) => ({ ...z, usedIn: usedInOf('zone', z.id, NAMED_BY) }))
  : BASE_ZONES

export const showcaseProfiles: FingerprintProfile[] = SEED_SWEEP
  ? [
      ...BASE_PROFILES.filter((p) => p.id !== 'fp-compliant'),
      ...sweepHealthProfiles(),
      ...sweepTrustedProfiles(),
    ].map((p) => ({ ...p, usedIn: usedInOf('fingerprint', p.id, NAMED_BY) }))
  : BASE_PROFILES

export const showcaseSavedSignIns: SavedSignIn[] = SEED_SWEEP ? [...BASE_SAVED_SIGN_INS, ...sweepSavedSignIns()] : BASE_SAVED_SIGN_INS
