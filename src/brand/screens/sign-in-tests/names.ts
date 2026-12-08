import { shows } from '../../rollout'

/* -----------------------------------------------------------------------------
   What the testing surface is called, said once (owner, 1 Oct 2026: "instead
   of calling it Try a sign-in or Sign-in tests, can we call it something
   related to access"). It was "Sign-in tests" as a page and "Try a sign-in"
   as the button that opens it. Now the page is where access checks live,
   and every button that starts one says what it does, verb first: All
   Policies' button, the page's own, and the builder's bar.

   SIMULATOR (owner, 6 Dec 2026: "check access a dedicated function, and they
   want a dedicated name called simulator"). The page, the product, is called
   Simulator; it supersedes "Access checks" as the page name. "Check access"
   stays the verb: the builder's bar button and its in-place panel, the policy
   row menu's item, the page form's title and tab, the dashboard's in-place
   form widget. A button that goes to the page says so, verb first: "Open
   Simulator" when it carries nothing, "Open in Simulator" when it carries a
   sign-in or a person. Design only until he checks (rollout `simulatorName`);
   every other line, and the tests (no line), still read "Access checks".

   The product name is said only here. ui-copy.test.ts holds every other file
   to it. Two catalogue names keep the word with its other meaning, an iOS
   emulator: the risk signal "iOS Simulator" and the device check "Not a
   simulator". The device check's run text still says "an emulator"
   (fingerprint.ts, device-truth.test.ts), since there the word is the device.

   Change them here and every place that names the surface follows.
   -------------------------------------------------------------------------- */

/** Read once at load: the Simulator name is on for this line (rollout `simulatorName`). */
export const SIMULATOR_NAME: boolean = shows('simulatorName')

/* SIGN-IN SIMULATOR (owner, 7 Dec 2026, on "Open Simulator": "this name is no use… what simulator"). A bare
   "Simulator" says nothing about what it simulates, so the page says it: "Sign-in simulator". The team's word stays;
   the noun in front answers "what simulator". The buttons are the verb it does, "Simulate sign-in", and that verb also
   replaces "Check access" on the builder's bar, its panel and the page form (owner, same day: "change the name of the
   check access to something as well"). Design only until he checks (rollout `signInSimulator`). */
export const SIGN_IN_SIMULATOR: boolean = shows('signInSimulator')

/** The product's name (6 Dec 2026; "Sign-in simulator" on Design since 7 Dec). Said only through this file. */
export const SIMULATOR = SIGN_IN_SIMULATOR ? 'Sign-in simulator' : 'Simulator'

/** The button that starts one: the builder's bar, the policy row menu, the page form's title and tab. */
export const ACCESS_CHECK = SIGN_IN_SIMULATOR ? 'Simulate sign-in' : 'Check access'

/** The builder's own name for it on Design (rollout `testSignIn`, owner 7 Dec 2026): Test sign-in. The page keeps
    ACCESS_CHECK. */
export const TEST_SIGN_IN: boolean = shows('testSignIn')
export const BUILDER_CHECK = TEST_SIGN_IN ? 'Test sign-in' : ACCESS_CHECK

/** The builder bar's one button while a test is open (rollout `checkModeBar`): it closes the panel. */
export const CHECK_EXIT = SIGN_IN_SIMULATOR ? 'Exit simulation' : 'Close check access'

/** The page they live on: its title, crumb, bar title and global search, and Fixes' "Back to …". */
export const ACCESS_CHECKS = SIMULATOR_NAME ? SIMULATOR : 'Access checks'

/** A button that goes to the page carrying nothing: the Policies bar, the dashboard's shortcuts. */
export const SIMULATOR_OPEN = SIMULATOR_NAME ? (SIGN_IN_SIMULATOR ? 'Simulate a sign-in' : `Open ${SIMULATOR}`) : ACCESS_CHECK

/** A button that goes to the page carrying a sign-in or a person: app page, activity rows, user drawer, People. */
export const SIMULATOR_DOOR = SIMULATOR_NAME ? (SIGN_IN_SIMULATOR ? `Open in ${SIMULATOR.toLowerCase()}` : `Open in ${SIMULATOR}`) : ACCESS_CHECK
