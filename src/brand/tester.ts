import type { Features } from './edition'
import type { BrandScreen } from './store'
import { LINE } from './lines'
import { shows } from './rollout'

/* -----------------------------------------------------------------------------
   The phase 1 tester build (owner, 18 Nov 2026: "provide a link for our testers ... with a completely empty
   state ... we will only keep those things that we are planning to ship in phase 1").

   On only when Vite runs in the `tester` mode (`npm run dev:tester`, `npm run build:tester`); every other build,
   the showcase included, is unchanged. While it is on:
     - the tenant starts empty: the Global Default only (its catch-all rule), no zones, device profiles, post sign-in
       policies or saved sign-ins; applications, people, groups and methods stay (fixtures.ts `testerTenant`);
     - Check access, Access checks and Sign-in activity are withheld (store.tsx features, screenOffered);
     - Post sign-in, Risk signal profile and External hooks are withheld, with the two rule conditions that read
       them (Device risk score, External hook).
   Finished work, hidden for this build, not deleted.
   -------------------------------------------------------------------------- */
/* 19 Nov 2026: the line the sign-in chose (lines.ts); the tester deploy is always this line. */
export const TESTER: boolean = LINE === 'tester'

/* Sign-in activity and Check access (Access checks, the builder's Check access, Break-in) are withheld on Tester, as
   above, and on any line the rollout table's `activityAndChecks` entry leaves out: Dev handoff since 23 Nov 2026 (owner:
   "For dev hide sign-in activity and hide check access completely. they dont need it now"). Every way in reads this. */
/* Only where a line is open: with none (the sign-in screen, the test suite) nothing is withheld. */
export const HIDE_CHECKS: boolean = LINE !== null && !shows('activityAndChecks')
/* The tester build lets them through where the rollout table's `testerChecks` entry says (owner, 9 Dec 2026: "let the
   dev and tester experience this"). */
export const TESTER_CHECKS: boolean = shows('testerChecks')
/** Tester withholding Check access and Sign-in activity: only while `testerChecks` leaves it out. */
export const TESTER_NO_CHECKS: boolean = TESTER && !TESTER_CHECKS
export const CHECKS_WITHHELD: boolean = TESTER_NO_CHECKS || HIDE_CHECKS
/* Places that read HIDE_CHECKS rather than CHECKS_WITHHELD (the Dashboard's links, the app page's, the All Policies bar)
   were never withheld on Tester, and Tester changes only on the owner's check. */

/* -----------------------------------------------------------------------------
   Promoted from the tester build to every build (owner, 18 Nov 2026: "we made some necessary changes in the testing
   part … make sure those changes are reflected on our dev server as well"). Each was born behind TESTER; the owner
   picked these six for dev and the handoff too. Each keeps its own switch, so one can be taken back alone.
   -------------------------------------------------------------------------- */

/** Favorites, not templates ("call it Mark as favorite"). The words only: the star, the flag and the shelf are the same.
 *  Templates again where the rollout table's `templateBookmark` entry says (owner, 20 Nov: "change favorites text to
 *  templates"). */
export const FAVORITES: boolean = !shows('templateBookmark')
export const MARK_LABEL = FAVORITES ? 'Mark as favorite' : 'Mark as template'
export const UNMARK_LABEL = FAVORITES ? 'Remove from favorites' : 'Remove from templates'
/* "My templates" where the rollout table's `myTemplates` entry says (owner, 20 Nov 2026: "rename Your templates as My
   templates"). */
export const MY_TEMPLATES: boolean = shows('myTemplates')
export const YOURS_LABEL = FAVORITES ? 'Your favorites' : MY_TEMPLATES ? 'My templates' : 'Your templates'
export const YOURS_LINE = FAVORITES ? 'Marked by your team' : 'Built by your team'

/** Save rule: a rule stays Unsaved on its card until the rule panel's Save rule stores it. */
export const RULE_SAVE = true

/** Before saving, turning on or off as a critical popup with details on click, not the side drawer (guard-page.tsx). */
export const CRITICAL_GUARD = true

/** Move up and Move down, fit and zoom, undo and redo, whatever builder version is on screen (builder-version.ts). */
export const ARRANGE_TOOLS = true

/** The migration Approve card publishes the approved drafts only; there is no Publish all. */
export const NO_PUBLISH_ALL = true

/** The rail marks Authentication methods New, and Devices no longer (Shell.tsx). */
export const METHODS_NEW = true

/** How long Save rule's call to the API takes, so the admin sees it work. */
export const RULE_SAVE_MS = 900

/** The builder's Test sign-in stays where the pages are withheld (owner, 9 Dec 2026 review: Test sign-in in the builder
 *  on every line, the Sign-in simulator and Sign-in activity Design only). rollout.ts `testSignIn`. */
export const TEST_IN_BUILDER: boolean = shows('testSignIn')

/** The build's features with the testing surfaces off: Access checks and Break-in, and the builder's own test unless
 *  `TEST_IN_BUILDER` keeps it. */
export const testerFeatures = (f: Features): Features => ({ ...f, policyTesting: false, trySignIn: TEST_IN_BUILDER && f.trySignIn, breakInTest: false })

/** Pages the tester build withholds on top of the edition's (edition-screens.ts reads this). */
export const TESTER_WITHHELD: ReadonlyArray<BrandScreen['name']> = TESTER_CHECKS ? ['risk-signals', 'hooks'] : ['sign-in-activity', 'risk-signals', 'hooks']

/** Rule conditions the tester build withholds: they read the withheld Risk signal profile and External hooks. */
export const TESTER_WITHHELD_CONDITIONS: readonly string[] = ['device-risk', 'ml-risk', 'webhook']
