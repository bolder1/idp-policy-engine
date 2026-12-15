import type { WidgetId } from './catalog'
import { fromBoxes, type Box } from './layout'
import type { DashTemplate, TemplateNeed } from './model'
import { shows } from '../rollout'

/** Needs attention sits under Migration on the Overview (rollout.ts dashboardAttention); off, the board is as it was. */
const ATTENTION = shows('dashboardAttention')
/** The team's three widgets on the base's board (rollout.ts dashboardOpsWidgets). */
const OPS = shows('dashboardOpsWidgets')
/** Moves a box down to make room for Needs attention's two rows. */
const below = (b: Box): Box => (ATTENTION && b.y >= 2 ? { ...b, y: b.y + 2 } : b)

/* -----------------------------------------------------------------------------
   Dashboard templates: Xecurify's starting layouts, each made for one need
   (owner, 18 Nov 2026), after the two personas: the power admin wants detail,
   the basic admin wants few clicks.

   Each is written as boxes on a 12-column grid, row by row: a row of stats,
   then the wide chart beside a narrower breakdown, then the lists, then a
   table. layout.ts reads them as rows, columns and stacks (`fromBoxes`), so a
   box under another in the same columns becomes a stack.
   -------------------------------------------------------------------------- */

const at = (widget: WidgetId, x: number, y: number, w: number, h: number, more: Partial<Box> = {}): Box => ({ widget, x, y, w, h, ...more })

const tpl = (id: string, name: string, blurb: string, need: TemplateNeed, boxes: Box[]): DashTemplate => ({ id, name, blurb, need, rows: fromBoxes(boxes) })

/** Every admin's first dashboard. */
export const OVERVIEW: DashTemplate = tpl('overview', 'Overview', 'Sign-ins, what was blocked and the state of your policies', 'start', [
  at('migration', 0, 0, 12, 2),
  ...(ATTENTION ? [at('attention', 0, 2, 12, 2)] : []),
  ...[
    at('sign-ins-total', 0, 2, 3, 3),
    at('blocked-total', 3, 2, 3, 3),
    at('mfa', 6, 2, 3, 3),
    at('active-policies', 9, 2, 3, 3),
    at('sign-ins', 0, 5, 8, 6),
    at('blocked', 8, 5, 4, 6),
    at('health', 0, 11, 4, 6),
    at('changes', 4, 11, 4, 6),
    at('shortcuts', 8, 11, 4, 6),
    at('heatmap', 0, 17, 8, 5),
    at('top-apps', 8, 17, 4, 5),
    at('recent-sign-ins', 0, 22, 12, 7),
  ].map(below),
])

/** The phase 1 base's one board (base.ts). Four cards on top, then sign-in activity, the tenant (users, license, quick
    actions), methods and admin activity, and the sign-in log at the foot (owner's review, 10 Dec). */
export const BASE_OVERVIEW: DashTemplate = tpl('base-overview', 'Overview', 'Your sign-ins, apps, users and license', 'start', [
  at('sign-ins-total', 0, 0, 3, 3),
  at('blocked-total', 3, 0, 3, 3),
  at('mfa', 6, 0, 3, 3),
  at('active-policies', 9, 0, 3, 3),
  at('sign-ins', 0, 3, 8, 6),
  at('top-apps', 8, 3, 4, 6),
  at('user-status', 0, 9, 4, 6),
  at('license', 4, 9, 4, 6),
  at('shortcuts', 8, 9, 4, 6),
  at('methods', 0, 15, 6, 6),
  at('admin-activity', 6, 15, 6, 6),
  /* The team's three (15 Dec 2026, rollout.ts dashboardOpsWidgets). */
  ...(OPS ? [at('service-health', 0, 21, 4, 6), at('top-users', 4, 21, 4, 6), at('suspicious', 8, 21, 4, 6)] : []),
  at('recent-sign-ins', 0, OPS ? 27 : 21, 12, 7),
])

export const BLANK_ID = 'blank'

export const XECURIFY_TEMPLATES: DashTemplate[] = [
  OVERVIEW,
  tpl('security', 'Security watch', 'Blocked sign-ins, risk and the methods people use', 'security', [
    at('blocked-total', 0, 0, 3, 3),
    at('success-rate', 3, 0, 3, 3),
    at('mfa', 6, 0, 3, 3),
    at('active-policies', 9, 0, 3, 3),
    at('sign-ins', 0, 3, 8, 6),
    at('blocked', 8, 3, 4, 6, { view: 'donut' }),
    at('risky-users', 0, 9, 4, 6),
    at('risk-signals', 4, 9, 4, 6),
    at('locations', 8, 9, 4, 6),
    at('phishing', 0, 15, 3, 6),
    at('methods', 3, 15, 4, 6),
    at('expiring', 7, 15, 5, 6),
    at('recent-sign-ins', 0, 21, 12, 7, { pick: 'blocked' }),
  ]),
  tpl('operations', 'Daily operations', 'Requests to answer and access to check, for the help desk', 'operations', [
    at('sign-ins-total', 0, 0, 3, 3),
    at('blocked-total', 3, 0, 3, 3),
    at('success-rate', 6, 0, 3, 3),
    at('mfa', 9, 0, 3, 3),
    at('approvals', 0, 3, 4, 6),
    at('check', 4, 3, 4, 6),
    at('shortcuts', 8, 3, 4, 6),
    at('recent-sign-ins', 0, 9, 12, 7),
    at('mfa-delivery', 0, 16, 6, 6),
    at('funnel', 6, 16, 3, 6),
    at('license', 9, 16, 3, 6),
  ]),
  tpl('service', 'Service health', 'Connections, delivery and syncs, and what admins changed', 'operations', [
    at('connections', 0, 0, 6, 6),
    at('mfa-delivery', 6, 0, 6, 6),
    at('provisioning', 0, 6, 8, 6),
    at('admin-activity', 8, 6, 4, 6),
    at('license', 0, 12, 12, 2),
  ]),
  tpl('architect', 'Access architect', 'Policies, coverage and the move from the old console', 'policies', [
    at('migration', 0, 0, 12, 2),
    at('active-policies', 0, 2, 3, 3),
    at('coverage', 3, 2, 6, 3),
    at('blocks', 9, 2, 3, 3),
    at('top-rules', 0, 5, 6, 6),
    at('health', 6, 5, 3, 6),
    at('apps-without', 9, 5, 3, 6),
    at('check', 0, 11, 4, 6),
    at('changes', 4, 11, 4, 6),
    at('top-apps', 8, 11, 4, 6, { view: 'grid' }),
  ]),
  tpl('audit', 'Audit ready', 'Who changed what, what is expiring and how people sign in', 'compliance', [
    at('active-policies', 0, 0, 3, 3),
    at('mfa', 3, 0, 3, 3),
    at('user-types', 6, 0, 6, 3),
    at('changes', 0, 3, 4, 6),
    at('admin-activity', 4, 3, 4, 6),
    at('expiring', 8, 3, 4, 6),
    at('license', 0, 9, 4, 5),
    at('directory', 4, 9, 4, 5),
    at('phishing', 8, 9, 4, 5),
    at('recent-sign-ins', 0, 14, 12, 7),
  ]),
  tpl('people', 'People and lifecycle', 'Who joined, who went quiet and what is waiting on you', 'people', [
    at('directory', 0, 0, 4, 4),
    at('user-types', 4, 0, 4, 4),
    at('license', 8, 0, 4, 4),
    at('registrations', 0, 4, 8, 5),
    at('groups', 8, 4, 4, 5),
    at('approvals', 0, 9, 4, 6),
    at('dormant', 4, 9, 4, 6),
    at('risky-users', 8, 9, 4, 6),
    at('provisioning', 0, 15, 12, 6),
  ]),
  tpl('first-steps', 'First steps', 'The few things a new tenant needs, in few clicks', 'start', [
    at('setup', 0, 0, 4, 6),
    at('shortcuts', 4, 0, 4, 6),
    at('whats-new', 8, 0, 4, 3),
    at('directory', 8, 3, 4, 3),
    at('apps-without', 0, 6, 4, 6),
    at('check', 4, 6, 4, 6),
    at('mfa', 8, 6, 4, 3),
    at('active-policies', 8, 9, 4, 3),
  ]),
  tpl(BLANK_ID, 'Start blank', 'An empty dashboard and the widget library', 'start', []),
]

/* -----------------------------------------------------------------------------
   Layouts by use case (rollout.ts dashboardUseCases; owner, 2 Dec 2026:
   "better templates in terms of their use cases … the templates can have their
   own"). Each is a job an admin brings to the console, filed by the need it
   serves, with the questions it answers; its picture is its own first screen
   (pictures-live.tsx LayoutPicture). Overview, First steps and Start blank
   stay as they were.
   -------------------------------------------------------------------------- */

const job = (id: string, name: string, blurb: string, need: TemplateNeed, answers: string[], boxes: Box[]): DashTemplate => ({
  ...tpl(id, name, blurb, need, boxes),
  answers,
})

const xecurify = (id: string): DashTemplate => XECURIFY_TEMPLATES.find((x) => x.id === id)!

export const USE_CASES: DashTemplate[] = [
  { ...OVERVIEW, answers: ['How many sign-ins got in, and how many were blocked?', 'Which policies need a look?', 'What changed lately?'] },
  job('executive', 'Executive summary', 'The tenant on one screen, for a security review', 'security', ['Are fewer sign-ins being blocked?', 'How much of the tenant has MFA?', 'Which apps still have no policy?'], [
    at('sign-ins-total', 0, 0, 3, 3),
    at('blocked-total', 3, 0, 3, 3),
    at('success-rate', 6, 0, 3, 3),
    at('mfa', 9, 0, 3, 3),
    at('sign-ins', 0, 3, 8, 6),
    at('identity-score', 8, 3, 4, 6),
    at('coverage', 0, 9, 6, 3),
    at('license', 6, 9, 6, 3),
    at('health', 0, 12, 4, 6),
    at('changes', 4, 12, 4, 6),
    at('expiring', 8, 12, 4, 6),
  ]),
  job('threats', 'Threat watch', 'Blocked sign-ins, the people and places behind them, and the signals that raised risk', 'security', ['Who is being blocked, and why?', 'Where do refused sign-ins come from?', 'Which signals raise sign-in risk?'], [
    at('blocked-total', 0, 0, 3, 3),
    at('success-rate', 3, 0, 3, 3),
    at('mfa', 6, 0, 3, 3),
    at('sign-ins-total', 9, 0, 3, 3),
    at('sign-ins', 0, 3, 8, 6, { pick: 'blocked' }),
    at('blocked', 8, 3, 4, 6, { view: 'donut' }),
    at('risky-users', 0, 9, 4, 6),
    at('risk-signals', 4, 9, 4, 6),
    at('attacks', 8, 9, 4, 6),
    at('map', 0, 15, 8, 5),
    at('locations', 8, 15, 4, 5),
    at('recent-sign-ins', 0, 20, 12, 7, { pick: 'blocked' }),
  ]),
  job('mfa-rollout', 'MFA and passwordless rollout', 'Who has a second method, which methods people use, and whether codes arrive', 'security', ['How many people have a second method?', 'Are passkeys replacing codes?', 'Are codes reaching people?'], [
    at('mfa', 0, 0, 3, 3),
    at('success-rate', 3, 0, 3, 3),
    at('user-types', 6, 0, 6, 3),
    at('methods', 0, 3, 4, 6),
    at('phishing', 4, 3, 4, 6),
    at('mfa-delivery', 8, 3, 4, 6),
    at('registrations', 0, 9, 8, 6),
    at('dormant', 8, 9, 4, 6),
  ]),
  job('migration', 'Migration progress', 'The move from the old policies: what has moved, what is left, and the apps with no policy', 'policies', ['How much has moved from the old policies?', 'Which drafts still need finishing?', 'Which apps have no active policy?'], [
    at('migration', 0, 0, 12, 2),
    at('active-policies', 0, 2, 3, 3),
    at('coverage', 3, 2, 6, 3),
    at('blocks', 9, 2, 3, 3),
    at('health', 0, 5, 4, 6),
    at('apps-without', 4, 5, 4, 6),
    at('changes', 8, 5, 4, 6),
    at('top-rules', 0, 11, 8, 6),
    at('check', 8, 11, 4, 6),
  ]),
  job('coverage', 'App coverage', 'Which apps a policy protects, which have none, and which people use most', 'policies', ['Which apps does a policy protect?', 'Which apps have no policy yet?', 'Which apps do people use most?'], [
    at('active-policies', 0, 0, 3, 3),
    at('coverage', 3, 0, 9, 3),
    at('apps-without', 0, 3, 4, 6),
    at('top-apps', 4, 3, 8, 6, { view: 'grid' }),
    at('top-rules', 0, 9, 6, 6),
    at('blocks', 6, 9, 6, 6),
  ]),
  job('lifecycle', 'Joiners, movers and leavers', 'Who joined, who went quiet, and whether every sync ran', 'people', ['Who joined this week?', 'Who has gone quiet?', 'Did every sync run?'], [
    at('directory', 0, 0, 4, 4),
    at('user-types', 4, 0, 4, 4),
    at('license', 8, 0, 4, 4),
    at('registrations', 0, 4, 8, 5),
    at('groups', 8, 4, 4, 5),
    at('approvals', 0, 9, 4, 6),
    at('dormant', 4, 9, 4, 6),
    at('admin-activity', 8, 9, 4, 6),
    at('provisioning', 0, 15, 12, 6),
  ]),
  job('partners', 'Contractor and partner access', 'People from outside the company: what they reach, what waits on you, and what expires', 'people', ['How many people from outside have access?', 'Whose access is waiting on you?', 'What expires soon?'], [
    at('user-types', 0, 0, 6, 3),
    at('sign-ins-total', 6, 0, 3, 3),
    at('blocked-total', 9, 0, 3, 3),
    at('approvals', 0, 3, 4, 6),
    at('expiring', 4, 3, 4, 6),
    at('dormant', 8, 3, 4, 6),
    at('risky-users', 0, 9, 4, 6),
    at('top-apps', 4, 9, 8, 6),
    at('recent-sign-ins', 0, 15, 12, 7),
  ]),
  job('help-desk', 'Help desk', 'Why someone cannot sign in, what is waiting on you, and whether codes arrive', 'operations', ['Why can this person not sign in?', 'What is waiting on you?', 'Are codes failing to arrive?'], [
    at('sign-ins-total', 0, 0, 3, 3),
    at('blocked-total', 3, 0, 3, 3),
    at('success-rate', 6, 0, 3, 3),
    at('mfa', 9, 0, 3, 3),
    at('check', 0, 3, 4, 6),
    at('approvals', 4, 3, 4, 6),
    at('shortcuts', 8, 3, 4, 6),
    at('recent-sign-ins', 0, 9, 12, 7),
    at('lockouts', 0, 16, 4, 6),
    at('mfa-delivery', 4, 16, 8, 6),
  ]),
  job('service', 'Service health', 'Connections, delivery and syncs, and what admins changed', 'operations', ['Is every connection up?', 'Are codes and prompts delivered?', 'Did any sync fail?'], [
    at('connections', 0, 0, 6, 6),
    at('mfa-delivery', 6, 0, 6, 6),
    at('provisioning', 0, 6, 8, 6),
    at('admin-activity', 8, 6, 4, 6),
    at('license', 0, 12, 12, 2),
  ]),
  job('audit', 'Audit evidence', 'Who changed what, how people sign in, and what is about to expire', 'compliance', ['Who changed which policy, and when?', 'Is MFA in place for everyone?', 'What is about to expire?'], [
    at('active-policies', 0, 0, 3, 3),
    at('mfa', 3, 0, 3, 3),
    at('user-types', 6, 0, 6, 3),
    at('changes', 0, 3, 4, 6),
    at('admin-activity', 4, 3, 4, 6),
    at('expiring', 8, 3, 4, 6),
    at('license', 0, 9, 4, 5),
    at('directory', 4, 9, 4, 5),
    at('phishing', 8, 9, 4, 5),
    at('recent-sign-ins', 0, 14, 12, 7),
  ]),
  { ...xecurify('first-steps'), answers: ['What is left to set up?', 'Which apps have no policy?', 'Does a sign-in get what you expect?'] },
  xecurify(BLANK_ID),
]

/** The shelves of the use-case gallery, by the need each serves. */
export const USE_CASE_SHELVES: { value: TemplateNeed; label: string }[] = [
  { value: 'security', label: 'Security' },
  { value: 'policies', label: 'Policies and apps' },
  { value: 'people', label: 'People' },
  { value: 'operations', label: 'Operations' },
  { value: 'compliance', label: 'Audit' },
  { value: 'start', label: 'Getting started' },
]

/** What the library offers first on an empty dashboard. */
export const SUGGESTED: WidgetId[] = ['sign-ins-total', 'sign-ins', 'blocked', 'recent-sign-ins']
