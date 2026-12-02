// The stops the package-switch rig (rig.mjs) reads, the configurations it reads them in, and the step language that
// walks to each one. Plan 2B, Task 3 (2 Dec 2026).
//
// The rail pages and the 33 scenes are copied from the dark-sweep rig (tools/rigs/dark-sweep/audit.cjs and scenes.cjs,
// 26 Nov 2026), step language included. They are copied, not imported, so a later edit to the dark sweep cannot move
// the baseline. The additions after them are the ones Plan 2B proposes.
//
// A stop is a list of steps, each a string:
//   rail:<group>><item> | rail:<item>   open a rail page
//   click:<text>                        click the first visible element whose own text is exactly <text>
//   role:<role>:<name>                  click by accessible role and name (Playwright getByRole)
//   css:<selector>                      click the first match
//   key:<key>                           press a key
//   type:<text>                         type text into whatever has focus
//   wait:<ms>
//   ready[:<ms>]                        (added) wait for a reload to finish and the app to draw, then <ms> (1000)
//   shot:<name>                         read the page here (computed styles, hover pass) and screenshot it
// Every shot name is unique across all stops; it names the files the rig writes (out/<label>/<config>/<shot>.json).

/* ---- What is read --------------------------------------------------------------------------------------------- */

const SIDES = ['top', 'right', 'bottom', 'left']
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left']

/** The Bootstrap harness's 38 (idp-design-system tools/bootstrap/harness.test.mjs, PROPERTIES), in its order. */
export const HARNESS_PROPS = [
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'color',
  '-webkit-font-smoothing',
  'font-variant-numeric',
  'background-color',
  ...SIDES.map((s) => `border-${s}-width`),
  ...SIDES.map((s) => `border-${s}-style`),
  ...SIDES.map((s) => `border-${s}-color`),
  ...CORNERS.map((c) => `border-${c}-radius`),
  ...SIDES.map((s) => `padding-${s}`),
  ...SIDES.map((s) => `margin-${s}`),
  'height',
  'box-sizing',
  'transform-origin',
  'vertical-align',
  'caption-side',
  'border-collapse',
]

/** Every property the rig reads on every element: the harness's 38, then Plan 2B's additions (height is already in),
    then fix round 1's layout and type (2 Dec: a gap, a justify-content, a popover's offset or a reordered flex child of
    the same size changed nothing the first set read). */
export const PROPS = [
  ...HARNESS_PROPS,
  'display',
  'position',
  'width',
  'opacity',
  'box-shadow',
  'outline-color',
  'outline-style',
  'outline-width',
  'outline-offset',
  'text-decoration-line',
  'fill',
  'stroke',
  'transform',
  'left',
  'top',
  'z-index',
  'overflow-x',
  'overflow-y',
  'gap',
  'flex-direction',
  'flex-wrap',
  'justify-content',
  'align-items',
  'text-align',
  'letter-spacing',
  'white-space',
  'cursor',
]

/** Read beside the properties: where the element's box sits in the viewport (getBoundingClientRect x and y), rounded to
    whole pixels, so a reordered child, a moved popover or a changed gap shows even where every size is the same, while
    a Motion spring that comes to rest a fraction of a pixel apart does not. Pseudo-elements have no box: ''. */
export const GEOMETRY = ['@x', '@y']

/** The parts the hover pass hovers, when visible and actually under the pointer. */
export const HOVER_SELECTOR = '.bx-btn, .bx-picker__trigger, .bx-menu__item, .bx-tabs__tab'

/* ---- Configurations ------------------------------------------------------------------------------------------- */

/* Keys every configuration sets: the two first-visit tours stay closed, as in the dark sweep. */
const QUIET = { 'idp.board-tour.seen': '1', 'idp.tour.seen': '1' }

const DESIGN = { ...QUIET, 'idp.line-email': 'design@prototype.test', 'idp.line': 'design' }

/**
 * The line comes from localStorage, read once at load (src/brand/lines.ts: `idp.line-email` decides who signed in,
 * `idp.line` the view). `attrs` are held on <html> from the first script on (null removes the attribute): the current
 * look is the rebrand's `data-brand` taken away (main.tsx sets it before the first render), dark is
 * `data-theme="dark"`, and the tone is Ash, the first non-default mode and dark tone in src/brand/appearance.ts
 * (`MODES`, `DARK_TONES`), which appearance.css draws on `data-theme="dark"` with `data-tone="ash"`. On the Today
 * console the app itself paints neither (dark and Appearance are Proposed only, console/proposed-only.ts), so the rig
 * holds the attributes rather than storing `idp.theme` or `idp.appearance`.
 */
export const CONFIGS = {
  design: { line: 'design', storage: DESIGN, attrs: {} },
  handoff: { line: 'handoff', storage: { ...QUIET, 'idp.line-email': 'dev@prototype.test', 'idp.line': 'handoff' }, attrs: {} },
  tester: { line: 'tester', storage: { ...QUIET, 'idp.line-email': 'tester@prototype.test', 'idp.line': 'tester' }, attrs: {} },
  current: { line: 'design', storage: DESIGN, attrs: { 'data-brand': null } },
  dark: { line: 'design', storage: DESIGN, attrs: { 'data-theme': 'dark' } },
  tone: { line: 'design', storage: DESIGN, attrs: { 'data-theme': 'dark', 'data-tone': 'ash' } },
}

/* ---- Stops ---------------------------------------------------------------------------------------------------- */

/* [rail group, rail item]: the dark sweep's rail pages (audit.cjs RAIL), the pages with a screen behind them. */
const RAIL = [
  [null, 'Dashboard'],
  [null, 'Apps'],
  ['Policy', 'All Policies'],
  ['Policy', 'Zones'],
  ['Policy', 'Device profiles'],
  ['Policy', 'Risk signal profile'],
  ['Policy', 'External Hooks'],
  [null, 'Authentication methods'],
  ['Users', 'User List'],
  ['Users', 'User Roles'],
  ['Groups', 'Manage Groups'],
]

const slug = (text) => text.replace(/\W+/g, '-').toLowerCase()

/* Changed from the dark sweep: since 1 Dec the Design rail locks Risk signal profile and External Hooks (rail-lock.ts
   `DESIGN_RAIL_LOCK`, rollout `designRailLock`), so their rows have no page and a click on them does nothing. The pages
   are untouched and still open from search (rail-lock.ts), so these stops reach them there, by the hit's data-hit. */
const search = (text, hit) => ['key:Control+k', 'wait:600', `type:${text}`, 'wait:600', `css:[data-hit^="${hit}"]`, 'wait:1200']
const OPENED_FROM_SEARCH = {
  'Risk signal profile': search('Risk signal profile', 'page:risk-signals:'),
  'External Hooks': search('External Hooks', 'page:hooks:'),
}

/* The rail pages, as stops: one shot each, named as the dark sweep named its screenshots. */
const RAIL_STOPS = Object.fromEntries(
  RAIL.map(([group, item], i) => [
    `rail-${slug(item)}`,
    [...(OPENED_FROM_SEARCH[item] ?? [group ? `rail:${group}>${item}` : `rail:${item}`]), `shot:${String(i + 1).padStart(2, '0')}-${slug(item)}`],
  ]),
)

/* The account menu, as the dark sweep opens it. */
const PROFILE = 'css:.bshell__avatar, [aria-label*="ccount"], .bprofile__trigger'

/* The dark sweep's 33 scenes (scenes.cjs SCENES), verbatim but for the steps the app has moved past since 26 Nov, each
   changed so the scene still reaches its screen, or its shot skipped where the screen is gone (SKIPS):
   - riskOpen, hooks: their page opens from search (above).
   - dashboardNew, dashNew: the top bar's Console picker now comes first, so `css:.bx-picker__trigger` opened it; the
     Dashboard's own picker is picked by name, and `click:New` (which hit the rail's New badge) is its option. The New
     dashboard now opens "Choose a starting point" first: dashboard-new reads it, and dashNew closes it (Escape).
   - checkRun: Kavya Menon is no longer in the seed and the form runs from a recently blocked sign-in; its Why is
     "Why, and how to get in".
   - bringBack, empty: Bring back old policies and Show empty states reload the page; `ready` waits for it. Before the
     move the rail's Policy group holds the old pages, with no All Policies: policies-before-move opens it from the
     Dashboard's Open Policies, which every line that has Bring back draws.
   - builderGoogle: the builder now opens editable under the default draft model (Simple), with no Edit policy button,
     so builder-google reads Simple's editor and the Edit policy step moved to builderEdit (added, below), which runs
     the View and edit model where Edit policy and edit mode still are.
   - newPolicy: Enter on the empty name now shows the name's error, which is what new-policy-start reads (templates
     reads the start chooser).
   rowMenu is the open RowMenu Plan 2B asks for (All Policies' row kebab, .bx-rowmenu). */
const SCENES = {
  drawer: ['rail:Policy>All Policies', 'click:HRMS access from corporate offices', 'wait:700', 'shot:policy-drawer'],
  builder: ['rail:Policy>All Policies', 'click:HRMS access from corporate offices', 'wait:600', 'click:Open in builder', 'wait:1800', 'shot:builder', 'click:In a corporate office', 'wait:900', 'shot:builder-rule'],
  builderGoogle: ['rail:Policy>All Policies', 'click:Access the app through corporate devices only', 'wait:600', 'click:Open in builder', 'wait:1800', 'shot:builder-google'],
  newPolicy: ['rail:Policy>All Policies', 'click:New policy', 'wait:700', 'shot:new-policy-name', 'key:Enter', 'wait:1500', 'shot:new-policy-start'],
  checkAccess: ['rail:Policy>All Policies', 'role:button:Check access', 'wait:1500', 'shot:check-access'],
  activity: ['rail:Policy>All Policies', 'role:button:Sign-in activity', 'wait:1200', 'shot:sign-in-activity'],
  oldPolicies: ['rail:Policy>All Policies', 'role:tab:Old policies', 'wait:1000', 'shot:old-policies'],
  review: ['rail:Policy>All Policies', 'click:Under review', 'wait:900', 'shot:under-review'],
  filters: ['rail:Policy>All Policies', 'click:More filters', 'wait:600', 'shot:more-filters'],
  rowMenu: ['rail:Policy>All Policies', 'css:tbody tr:nth-child(2) td:last-child button', 'wait:500', 'shot:row-menu'],
  zoneNew: ['rail:Policy>Zones', 'role:button:New zone', 'wait:900', 'shot:zone-new'],
  zoneOpen: ['rail:Policy>Zones', 'click:Corporate offices', 'wait:900', 'shot:zone-open'],
  deviceNew: ['rail:Policy>Device profiles', 'role:button:Create new profile', 'wait:900', 'shot:device-new'],
  deviceOpen: ['rail:Policy>Device profiles', 'click:Corporate devices', 'wait:900', 'shot:device-open'],
  riskOpen: [...OPENED_FROM_SEARCH['Risk signal profile'], 'click:Shipped priorities', 'wait:900', 'shot:risk-open'],
  hooks: [...OPENED_FROM_SEARCH['External Hooks'], 'wait:600', 'shot:hooks'],
  appOpen: ['rail:Apps', 'css:tbody tr td button, tbody tr td a', 'wait:1200', 'shot:app-open', 'role:tab:Policies', 'wait:900', 'shot:app-policies', 'role:tab:Users', 'wait:700', 'shot:app-users'],
  appNew: ['rail:Apps', 'role:button:Add application', 'wait:1000', 'shot:app-new'],
  authGeneral: ['rail:Authentication methods', 'role:tab:General settings', 'wait:800', 'shot:auth-general', 'role:tab:Recovery', 'wait:800', 'shot:auth-recovery'],
  authSms: ['rail:Authentication methods', 'click:SMS', 'wait:1000', 'shot:auth-sms'],
  userOpen: ['rail:Users>User List', 'css:tbody tr td button, tbody tr td a', 'wait:1000', 'shot:user-open'],
  groupOpen: ['rail:Groups>Manage Groups', 'css:tbody tr td button, tbody tr td a', 'wait:1000', 'shot:group-open'],
  dashboardNew: ['rail:Dashboard', 'role:combobox:Dashboard', 'wait:500', 'shot:dashboard-picker', 'role:option:New', 'wait:1500', 'shot:dashboard-new'],
  profileMenu: ['rail:Dashboard', 'css:.bshell__avatar, [aria-label*="ccount"], .bprofile__trigger', 'wait:600', 'shot:profile-menu'],
  search: ['rail:Dashboard', 'key:Control+k', 'wait:600', 'shot:search'],
  templates: ['rail:Policy>All Policies', 'click:New policy', 'wait:700', 'type:Dark sweep', 'click:Create policy', 'wait:1800', 'shot:start-chooser'],
  dashNew: ['rail:Dashboard', 'role:combobox:Dashboard', 'wait:500', 'role:option:New', 'wait:1800', 'key:Escape', 'wait:800', 'shot:dashboard-v2', 'click:Customize', 'wait:1200', 'shot:dashboard-customize'],
  seeSteps: ['rail:Dashboard', 'click:See all steps', 'wait:1000', 'shot:see-all-steps'],
  checkClassic: ['rail:Policy>All Policies', 'click:Check access', 'wait:1500', 'click:Classic', 'wait:1200', 'shot:check-classic'],
  checkRun: ['rail:Policy>All Policies', 'click:Check access', 'wait:1500', 'css:.hiw__blockedrow', 'wait:7000', 'shot:check-run', 'css:.rl-c2__why', 'wait:1200', 'shot:check-why'],
  bringBack: ['rail:Dashboard', 'css:.bshell__avatar, [aria-label*="ccount"], .bprofile__trigger', 'wait:500', 'click:Bring back old policies', 'wait:1500', 'ready', 'shot:bring-back', 'rail:Dashboard', 'wait:900', 'role:button:Open Policies', 'wait:1500', 'shot:policies-before-move'],
  tour: ['rail:Authentication methods', 'click:Take the tour', 'wait:1500', 'shot:tour'],
  empty: ['rail:Dashboard', 'css:.bshell__avatar, [aria-label*="ccount"], .bprofile__trigger', 'wait:500', 'click:Show empty states', 'wait:3500', 'ready', 'shot:empty-landing', 'rail:Policy>Zones', 'wait:900', 'shot:empty-zones', 'rail:Policy>Device profiles', 'wait:900', 'shot:empty-devices', 'rail:Apps', 'wait:900', 'shot:empty-apps', 'rail:Dashboard', 'wait:900', 'shot:empty-dashboard'],
}

/* Plan 2B's proposed additions, each a short step list. Three cannot be reached at eb7f307 and are skipped on every
   configuration (SKIPS): the Templates page, the Policies Handbook and Super admin. */
const ADDED = {
  /* The builder's edit mode (fix round 1). The default draft model, Simple, always edits and has no Edit policy; the
     View and edit model (draft-model.ts, rollout viewEdit) opens a published policy view-only and Edit policy enters
     edit mode, which is what the dark sweep's builder-edit read on 26 Nov. That model is chosen in the builder's Draft
     model dropdown, drawn on the Design line once the builder is unlocked (builder-version.ts `idp.builder.unlocked`).
     `idp.builder.switchesHidden` puts the bar's switches away with every pick kept (rollout hideSwitches), so the bar
     reads as it does for a walkthrough. */
  builderEdit: {
    storage: { 'idp.builder.unlocked': '1', 'idp.builder.switchesHidden': '1', 'idp.builder.draft-model.2': 'view' },
    steps: [
      'rail:Policy>All Policies',
      'click:Access the app through corporate devices only',
      'wait:600',
      'click:Open in builder',
      'wait:1800',
      'shot:builder-view',
      'click:Edit policy',
      'wait:1000',
      'shot:builder-edit',
    ],
  },
  /* The migration intro (after Bring back old policies), its last slide's "How your policies move", and the consent. */
  migration: [
    PROFILE,
    'wait:500',
    'click:Bring back old policies',
    'wait:1500',
    'ready',
    'css:.bnbb',
    'wait:1200',
    'shot:migration-intro',
    'role:button:Go to Bring your old policies over',
    'wait:800',
    'css:[role="dialog"] .bnbb',
    'wait:4500',
    'shot:migration-move',
    'css:[role="dialog"] .bnbb',
    'wait:1000',
    'shot:migration-consent',
  ],
  /* The migrated policies under review, and Contact support from the Reject card. */
  contactSupport: ['rail:Policy>All Policies', 'click:Under review', 'wait:900', 'role:button:Contact support', 'wait:900', 'shot:contact-support'],
  /* Authentication methods → General settings, with a typed change, so its save bar (Cancel, Save) shows. */
  generalSettings: [
    'rail:Authentication methods',
    'role:tab:General settings',
    'wait:800',
    'css:input[aria-label="Mobile issuer name"]',
    'key:End',
    'type: Corp',
    'wait:600',
    'shot:general-settings-changed',
  ],
  signInMessages: ['rail:Policy>Sign-in Messages', 'wait:900', 'shot:sign-in-messages'],
  /* Post sign-in policies live on an application's Post sign-in tab (All Policies keeps Sign-in only while migration
     comes first, migrate/phase.ts). Salesforce holds the seed's Data export protection; it is found with the Apps
     page's own search, since the top bar's Search is Design only. */
  postSignIn: [
    'rail:Apps',
    'css:input[placeholder*="Search applications"]',
    'type:Salesforce',
    'wait:800',
    'click:Salesforce',
    'wait:1500',
    'role:tab:Post sign-in',
    'wait:900',
    'shot:post-sign-in',
    'css:.bapr__name',
    'wait:1800',
    /* The board fits itself once, when it mounts, so where the chain sits depended on when the canvas was measured
       (left of centre in one run, centred in the next: the same computed styles, a different screenshot). Its own Fit
       to width gives the same view every run. */
    'role:button:Fit to width',
    'wait:600',
    'shot:post-sign-in-builder',
  ],
  /* Template management is on hold (template-phase.ts TEMPLATES_MANAGED), so there is no Templates page; the store
     pop-up is the gallery a new policy's "Use a template" opens, with Xecurify's and My templates. */
  templatesPage: ['shot:templates-page'],
  templateStore: [
    'rail:Policy>All Policies',
    'click:New policy',
    'wait:700',
    'type:Template store',
    'click:Create policy',
    'wait:1800',
    'css:.bb__start2.is-template',
    'wait:1200',
    'shot:template-store',
    'role:tab:My templates',
    'wait:800',
    'shot:template-store-mine',
  ],
  /* The application page's tabs the dark sweep's appOpen does not read (it reads Policies and Users). */
  appTabs: [
    'rail:Apps',
    'css:tbody tr td button, tbody tr td a',
    'wait:1200',
    ...['Basic', 'Advanced', 'Sign-in options', 'Attributes', 'Post sign-in', 'Groups', 'Endpoints'].flatMap((tab) => [
      `role:tab:${tab}`,
      'wait:700',
      `shot:app-tab-${slug(tab)}`,
    ]),
  ],
  handbook: { url: '?guide=handbook', steps: ['wait:1000', 'shot:handbook'] },
  /* The Proposed console (rollout consoleProposed, Design only): its Home, and the proposed User Dashboard. */
  proposedHome: { storage: { 'idp.console': 'proposed' }, steps: ['rail:Home', 'wait:900', 'shot:proposed-home'] },
  proposedUserDashboard: {
    storage: { 'idp.console': 'proposed', 'idp.userDash': 'proposed' },
    steps: [PROFILE, 'wait:500', 'click:User Dashboard', 'wait:1500', 'shot:proposed-user-dashboard'],
  },
  /* Today's User Dashboard, from the account menu. */
  userDashboard: [PROFILE, 'wait:500', 'click:User Dashboard', 'wait:1500', 'shot:user-dashboard'],
  /* The sign-in page: no one signed in. */
  signIn: { storage: { 'idp.line-email': null, 'idp.line': null }, steps: ['wait:500', 'shot:sign-in'] },
  superAdmin: ['shot:super-admin'],
  /* One open MenuButton (Authentication methods' filter) and one open SplitButton (an application's head). */
  menuButton: ['rail:Authentication methods', 'css:.bm8__bar .bx-menu__trigger', 'wait:500', 'shot:menu-button-open'],
  splitButton: ['rail:Apps', 'css:tbody tr td button, tbody tr td a', 'wait:1200', 'css:.bx-split .bx-menu__trigger', 'wait:500', 'shot:split-button-open'],
}

/**
 * Every stop, by name: { steps, url?, storage? }. `url` is appended to the base (a query); `storage` adds keys to the
 * configuration's (null removes one).
 */
export const STOPS = Object.fromEntries(
  Object.entries({ ...RAIL_STOPS, ...SCENES, ...ADDED }).map(([name, s]) => [name, Array.isArray(s) ? { steps: s } : s]),
)

/** The shot names a stop writes, in order. */
export const shotsOf = (stop) => STOPS[stop].steps.filter((s) => s.startsWith('shot:')).map((s) => s.slice(5))

{
  const seen = new Set()
  for (const shot of Object.keys(STOPS).flatMap(shotsOf)) {
    if (seen.has(shot)) throw new Error(`stops.mjs: shot name used twice: ${shot}`)
    seen.add(shot)
  }
}

/* ---- Skips ---------------------------------------------------------------------------------------------------- */

const NOT_DEV_TESTER = (reason) => ({ handoff: reason, tester: reason })
const TESTER = (reason) => ({ tester: reason })

/* Why the tester line lacks a screen (tester.ts; migrate/phase.ts `MIGRATION_FIRST` is off on Tester). */
const T_EMPTY = 'the tester tenant starts empty (tester.ts): no seeded policies, zones or device profiles'
const T_NO_BAR = 'All Policies is an empty state on this line, with no bar: the tester tenant starts empty (tester.ts)'
const T_NO_MIGRATION = 'migration does not come first on this line (migrate/phase.ts MIGRATION_FIRST), so there are no policy tabs, no Under review and no Bring back old policies'
const T_APPS = 'Apps is locked on this line (rollout lockApps)'
const RISK_HOOKS = NOT_DEV_TESTER('Risk signal profile and External Hooks are withheld on this line (rollout riskAndHooks: Design only)')
const ACCESS_CHECKS = {
  handoff: 'Access checks and Sign-in activity are withheld on this line (Policies.tsx: screenOffered sign-in-tests)',
  tester: T_NO_BAR,
}
const DASHBOARD_PICKER = NOT_DEV_TESTER('the Dashboard has no Classic / New picker on this line (rollout dashboardV2: Design only)')

/**
 * Stops and shots not read on some configurations, and why: `{ <stop or shot>: { <config> | '*': reason } }`. A key
 * naming a stop skips all its shots, and the stop is never walked; a key naming a shot skips that shot, and the walk
 * stops once no shot is left to read. Skipped shots are written with the reason, the same before and after. A shot
 * that fails on a run without being listed here is written as failed, and compare.mjs counts a failed shot as a
 * difference.
 */
export const SKIPS = {
  builderEdit: {
    handoff: 'the View and edit draft model is Design only (rollout draftModels; the builder is locked to Simple, which always edits): builder-google reads the editor',
    tester: T_EMPTY,
  },
  templatesPage: { '*': 'no Templates page at eb7f307: template management is on hold (template-phase.ts TEMPLATES_MANAGED), so the rail has no Templates row and no route opens it; templateStore reads the store pop-up' },
  handbook: { '*': 'not in this tree at eb7f307: no src/brand/handbook/ and no ?guide=handbook route (the Handbook is not on main)' },
  superAdmin: { '*': 'not built at eb7f307: no super admin screen in src/brand' },
  proposedHome: NOT_DEV_TESTER('the Proposed console is Design only (rollout consoleProposed)'),
  proposedUserDashboard: NOT_DEV_TESTER('the proposed User Dashboard is Design only (rollout userDashboard, Proposed console)'),
  signIn: NOT_DEV_TESTER('the sign-in page comes before any line is chosen; it is read on design, current, dark and tone'),
  /* The lines. Each was seen failing on its line in a trial run, and the reason checked in the code. */
  'rail-risk-signal-profile': RISK_HOOKS,
  'rail-external-hooks': RISK_HOOKS,
  riskOpen: RISK_HOOKS,
  hooks: RISK_HOOKS,
  checkAccess: ACCESS_CHECKS,
  activity: ACCESS_CHECKS,
  checkClassic: ACCESS_CHECKS,
  checkRun: ACCESS_CHECKS,
  dashboardNew: DASHBOARD_PICKER,
  dashNew: DASHBOARD_PICKER,
  empty: NOT_DEV_TESTER('Show empty states is Design only (rollout emptyTenant)'),
  search: NOT_DEV_TESTER('no Search in the top bar on this line (rollout topBarTools: Design only); Control+K opens nothing'),
  contactSupport: {
    handoff: 'Contact support is disabled on this line: nothing is rejected, as the review mix is Design only (rollout reviewMixSeed)',
    tester: T_NO_MIGRATION,
  },
  'rail-apps': TESTER(T_APPS),
  appOpen: TESTER(T_APPS),
  appNew: TESTER(T_APPS),
  appTabs: TESTER(T_APPS),
  splitButton: TESTER(T_APPS),
  postSignIn: TESTER(T_APPS),
  drawer: TESTER(T_EMPTY),
  builder: TESTER(T_EMPTY),
  builderGoogle: TESTER(T_EMPTY),
  filters: TESTER(T_NO_BAR),
  rowMenu: TESTER(T_EMPTY),
  zoneOpen: TESTER(T_EMPTY),
  deviceOpen: TESTER(T_EMPTY),
  oldPolicies: TESTER(T_NO_MIGRATION),
  review: TESTER(T_NO_MIGRATION),
  bringBack: TESTER(T_NO_MIGRATION),
  migration: TESTER(T_NO_MIGRATION),
  seeSteps: TESTER('the Dashboard has no setup steps on this line: its card follows the migration, which does not come first here (migrate/phase.ts MIGRATION_FIRST)'),
}

/** Why the stop or shot `name` is skipped on `config`, or null. */
export function skipReason(name, config) {
  const s = SKIPS[name]
  return (s && (s[config] ?? s['*'])) || null
}

/** Why `shot` of `stop` is skipped on `config`: the stop's reason, else the shot's, else null. */
export const shotSkip = (stop, shot, config) => skipReason(stop, config) ?? skipReason(shot, config)

/* ---- Exclusions ----------------------------------------------------------------------------------------------- */

/**
 * Elements that differ between two identical runs, so their values are not compared. Each entry: `{ stop?, shot?,
 * config?, selector, why }`; the element matching `selector` and everything inside it is written as excluded (its
 * path only) wherever the entry applies. Never a property: every property is read on every other element.
 *
 * Empty at eb7f307: two full runs (out/before, out/steady, 2 Dec 2026) compared with 0 differences on all 504 shots.
 * What did differ between the first trial runs came from the run, not from an element, and rig.mjs holds it still:
 * the clock and Math.random, the web fonts, the dev server's reloads, lazy screens still loading, and (stops above)
 * the post sign-in board's first fit.
 */
export const EXCLUDE = []

/** The exclusion selectors that apply to a shot. */
export function excludesFor({ stop, shot, config }) {
  return EXCLUDE.filter((e) => (!e.stop || e.stop === stop) && (!e.shot || e.shot === shot) && (!e.config || e.config === config)).map((e) => e.selector)
}

/* ---- The step language (dark-sweep scenes.cjs `step`, copied) ------------------------------------------------- */

/** Runs one step on `page`. Throws when the step cannot be done (an element not found, a click timed out). */
export async function step(page, s) {
  const [kind, ...rest] = s.split(':')
  const arg = rest.join(':')
  if (kind === 'rail') {
    const [group, item] = arg.includes('>') ? arg.split('>') : [null, arg]
    return page.evaluate(
      async ([group, item]) => {
        const wait = (t) => new Promise((r) => setTimeout(r, t))
        const find = (l) => [...document.querySelectorAll('nav button, nav a')].find((b) => b.textContent.trim().replace(/New$/, '').trim() === l)
        /* Added for this rig: wait up to 5 s for the rail to draw (a busy dev server), as Playwright's own clicks do. */
        const until = async (f) => {
          for (let t = 0; t < 5000 && !f(); t += 100) await wait(100)
          return f()
        }
        await until(() => (group && find(group)) || find(item))
        const g = group && find(group)
        if (g && g.getAttribute('aria-expanded') === 'false') {
          g.click()
          await wait(350)
        }
        const el = await until(() => find(item))
        if (!el) throw new Error('rail item not found: ' + item)
        /* Added for this rig: a row with no page (locked, or not built) is drawn `is-inert` and a click on it does
           nothing, so the stop would read whatever page was open. Say so instead. */
        if (el.classList.contains('is-inert')) throw new Error('rail item has no page on this line: ' + item)
        el.click()
        await wait(1200)
      },
      [group, item],
    )
  }
  if (kind === 'click') {
    const ok = await page.evaluate(async (text) => {
      const find = () =>
        [...document.querySelectorAll('body *')].find((e) => {
          const r = e.getBoundingClientRect()
          return r.width > 0 && r.height > 0 && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() === text)
        })
      /* Added for this rig: wait up to 5 s for the element (a lazy screen still loading), as Playwright's clicks do. */
      for (let t = 0; t < 5000 && !find(); t += 100) await new Promise((r) => setTimeout(r, 100))
      const el = find()
      if (!el) return false
      ;(el.closest('button, a, [role="button"], [role="tab"], tr, li') || el).click()
      return true
    }, arg)
    if (!ok) throw new Error('no element with text: ' + arg)
    return
  }
  /* Playwright waits up to 6 s for the target (the dark sweep's 4 s, raised for a busy dev server). */
  if (kind === 'role') {
    const [role, ...name] = arg.split(':')
    return page.getByRole(role, { name: name.join(':'), exact: false }).first().click({ timeout: 6000 })
  }
  if (kind === 'css') return page.locator(arg).first().click({ timeout: 6000 })
  if (kind === 'key') return page.keyboard.press(arg)
  if (kind === 'type') return page.keyboard.type(arg)
  if (kind === 'wait') return page.waitForTimeout(Number(arg))
  /* Added for this rig: after a step that reloads the page, wait for the reload to finish and the app to draw. */
  if (kind === 'ready') {
    await page.waitForLoadState('load', { timeout: 30_000 })
    await page.waitForFunction(() => (document.getElementById('root')?.children.length ?? 0) > 0, null, { timeout: 30_000 })
    return page.waitForTimeout(Number(arg) || 1000)
  }
  throw new Error('unknown step ' + s)
}
