# Handoff: start here

For Surajit (the owner) and for the next Claude Code session. State as of **20 Oct 2026**. Everything to 20 Oct is committed: `main` = `origin/main` = the day branch `2026-10-20-app-glance-guided-setup-check-access` (see [16-20 Oct](#16-20-oct-2026-full-view-canvases-guided-setup-the-apps-policies-tab-at-a-glance-and-check-access-for-one-policy-per-app); the 13-15 Oct sections below are in the same commit). No worktree holds work that `main` lacks (see [Git](#git)).

## What this is

This is a clickable prototype of the **Policies** section of the miniOrange / Xecurify IdP admin console. It is React 19 + Vite + TypeScript, with no backend, and every tenant is seed data in memory. It is presented as a **showcase** of the chosen designs: one flag hides every A/B and preview switch (see [Flags](#flags-what-is-hidden-and-why)).

This folder is the home of the work. Until 30 Sep, work was spread over a dozen `.claude/worktrees/*` trees and several session scratchpads. On 1 Oct everything was brought into this checkout on `main`. Since then, the Access checks work has again been built in one worktree (`okta-device-policy-walkthrough-cea5b7`, :5181) and brought to `main` by fast-forward; see [Git](#git). Rigs, specs, research, the film pipeline and local copies of the claude.ai pages were carried in beside it (the [folder map](#where-things-are) below). Don't copy `src/` from any old worktree: a survey showed d03d761 supersedes all of it.

## Run it

```
npm install
npm run dev        # http://localhost:5173  (.claude/launch.json: "policy-prototype")
npm test           # vitest run, ~4400 tests in ~151 files
npm run build      # tsc -b && vite build
npm run preview    # serve the build; record films against this, never the dev server
```

Vite listens on `::1` only, so use `localhost:5173`, not `127.0.0.1`. The dev server is the owner's. Don't kill or restart it while he is using it.

## Verify a change

There is no CI. Run all four commands from the repo root before calling anything done:

| Command | Pass |
|---|---|
| `npx tsc -p tsconfig.app.json --noEmit` | 0 errors |
| `npx oxlint` | warning count no higher than **27**. It exits 0 on warnings, so count them. |
| `npx vitest run` | all pass. Under load, five files can time out with no assertion failing: ui-copy, engine-run, impact-arena, board-views-ui and player-ui. Rerun them alone before you call a failure. player-ui "never an orange button" can run past its own 30 s cap even alone on a busy machine; it is synchronous, so its checks did pass. |
| `npm run build` | green |

**Then open it in the browser. This step is mandatory.** The UI tests render static markup only (`renderToStaticMarkup`, no jsdom), so nothing in the suite clicks, drags or animates. The board and the Access checks canvas are proven only by looking at them. Playwright 1.63 is in the repo's `node_modules`, and the drivers in [`tools/rigs/`](../tools/rigs/) can script a check.

Two traps:
- While the Browser pane is hidden, `requestAnimationFrame` delivers no frames. Motion animations then freeze, and closed dialogs stay mounted. That is not a product bug.
- Test in a tab you open yourself. The owner's tabs share localStorage (view, skin and theme keys).

## Where things are

| Path | What |
|---|---|
| `src/brand/` | The product: the console shell, store, seed data and every screen |
| `src/brand/screens/board/` | The policy builder (the board) |
| `src/brand/screens/SignInTests.tsx`, `screens/sign-in-tests/` | The Access checks page |
| `src/brand/showcase.ts`, `showcase-seed.ts` | The showcase flag and the presentation tenant |
| `CLAUDE.md` | Working rules for Claude Code sessions here |
| `docs/HANDOFF.md` | This file |
| `docs/memory/` | Snapshot of Claude's memory notes: the owner's rulings, one per note. The live copy is in `~/.claude/projects/C--New-folder-IDP-Policy-Engine/memory`. |
| `docs/specs/` | `TESTING-V4.md` (the Policy testing / Access checks spec), `section11.md` to `section14.md`, and the 5 to 6 Oct specs `DENIAL-REASONS.md`, `DENIAL-NEXT.md`, `CHECK-ACCESS-INSPECTOR.md`. `history/` holds the 26 to 28 Sep testing specs. |
| `docs/research/` | `refs.json`; `policy-testing-24-sep/` (the research doc's sources); `team-deck-28-sep/`; `scenario-sheet-22-sep/` (the manager's 16 use cases, audit, film briefs); `device-compliance/`; `notes/`; `competitors/` (Entra, Okta, Duo docs) |
| `docs/artifacts/` | `README.md` lists every claude.ai artifact with its link and status, plus local copies of the four walkthrough pages. Their videos are `media/*.mp4`, which is gitignored. |
| `docs/archive/` | Superseded docs (old builders, early audits). Its README says what replaced each. |
| `docs/rebrand-guideline.md` | The visual language the showcase uses |
| `docs/v0-policy-flow.md`, `docs/v5-mfa-experience.md` | Captures of the old deployed prototype. Code comments cite them as the Lite scope and the Recovery spec. |
| `tools/rigs/` | Playwright verification drivers and walkthrough / film recording rigs (text only), with a README |
| `video/` | The marketing-film pipeline source (capture, render, storyboard, audio). Run `npm install` inside it first. |
| `scripts/` | `fetch-logos.mjs` (`npm run logos`) and `record-demo.mjs` (`npm run demo:record`) |
| `local-archive/` | Gitignored, on disk only: the final walkthrough MP4s, the last marketing cut (cut 7, light, with .srt) and other big files |

## The product on 6 Oct 2026

**What is built.** The console runs in the live-console rebrand, light theme, Lite edition plus the testing features (`store.tsx` `features`). The rail's Policies section holds:

- **All Policies.** A table filtered All · Active · Draft · Inactive.
  - Statuses are Draft, Active, Inactive and Monitor (report-only), plus Always on for the Global Default.
  - New policy opens an *Untitled policy* draft straight into the builder, with no dialog.
  - The page's **Check access** button opens Access checks, and **Sign-in activity** beside it opens the week's sign-ins (owner, 5 Oct: "move the sign-in activities in the main policy screen").
- **The builder (the board, "version 2").** A centred chain of rule cards (Centred skin) that opens like an accordion, one card at a time.
  - The right panel edits Who / If / Then, with condition dropdowns.
  - The bar has **Save policy** and the panel has **Save rule**. Saving an Active policy runs the checks first ("Before saving").
  - **Check access** in the bar runs the page's experience against the policy's *draft* (it draws the column layout, with the Why panel, but not the inspector or Focus). Past sign-ins is a bar button.
- **Access checks** (`SignInTests.tsx`): see the next section. The form follows Entra's What If: Identity (a user or a group), Application, then Sign-in conditions.
- **Libraries:** Templates, Zones (one Add location, a range per city), Device profiles (Device health / Trusted device), Risk signal profile (List version), Authentication methods (gear for one page, chevron for a panel), Display tokens (own page) and External hooks.
- **The showcase tenant** (`showcase-seed.ts`) has four scenario policies: HRMS from the offices, corporate devices, device compliance, dev tools. It adds Box for engineering / Box for design for the multi-group case, plus their zones, profiles and templates. The older estate in `data.ts` / `fixtures.ts` is the test estate only.
- **One evaluator** for every screen that says what a policy would do: `screens/simulate.ts`, `tenant-resolver.ts`, `sign-in-tests/engine-run.ts` and `conflicts.ts`.

### Access checks, 3 to 6 Oct 2026

Committed in 5575ce7 and 306f64e (3 to 6 Oct), plus the uncommitted 6 Oct fixes marked below. Specs: `docs/specs/DENIAL-REASONS.md`, `DENIAL-NEXT.md`, `CHECK-ACCESS-INSPECTOR.md`.

- **The presented view is Focus** (`MAIN_VIEW = 'focus2'`). One view, no pickers: the Canvas switch, the Show shelves and the floating Ask Aruna are hidden behind flags (`CANVAS_PICKER`, `ARUNA_ENTRY`). The other layouts (Line, Tree, Gates, Marble, Chat, Deck, Depth, Aruna, Mission, Synapse and the rest) stay in the code.
  - Focus draws its run as **Classic v2**: four cards in the policy builder's own style (sign-in, policy selection, rules, outcome), Vertical by default and Horizontal as the second arrangement (owner, 5 Oct).
  - The **Brief** is on after every run and **Questions** is a panel; both sit in the canvas's foot bar. The walkthrough bar is off (`TRAIL_BAR`).
  - The sign-in row holds the form (Who, Application, conditions, Replay). Identity is **one user or one group** (`MULTI_IDENTITY = false`, owner 5 Oct); the several-at-once field is kept.
- **Denial reasons, admin only** (`DENIAL_REASONS`). The cause of a refusal is said in plain words in the outcome, Why and the blocked list. The Ref code and the reason never reach the end user's deny page, which shows the rule's message, next step and contact (owner, 5 Oct). A Deny rule's editor suggests a next step per reason; one press fills it, never automatically.
- **How to get in** (inside Why): the what-if chips that flip a refusal, run by the same evaluator.
- **Temporary access** (`TEMP_ACCESS`): Let in for a while, from a refusal's Why. It puts a first rule on the refusing policy that switches itself off after an end date (up to 30 days, with a reason). Not offered when the Global Default decided. Fixed 6 Oct (uncommitted): the date now counts on its own, so a grant that has ended no longer lets the person in when the time is cleared. A grant brings up the When row, and a date-only sign-in is shown as the date.
- **Sign-in activity** (`SignInActivity.tsx`, route `sign-in-activity`): the week's sign-ins across every application, with result, reason, deciding policy and rule. Filters (search, result, reason, application), the reasons report, Export CSV, and the **Policy changes** tab (who changed which policy). A row opens in place with Open in Access checks and Copy summary. It is a modelled sample and says so.
- **The change log** (`change-log.ts`, `store.changeLog`): every save and status change of a policy, with who and when. It feeds **What changed** in Why and the Policy changes tab. The showcase tenant starts with four seeded entries (dummy data).
- **Accept as expected** on a break-in attempt (`ACCEPT_ATTEMPTS`): a reason, who and when are recorded; Restore undoes it.
- **The details panel (the inspector)** (`INSPECTOR`; `InspectPanel.tsx`, `PeekViews.tsx`, `inspect-model.ts`, `peek-model.ts`, `inspect-facts.ts`, `inspect.css`). A read-only view of a policy, rule, zone, device profile, risk profile, hook, person or application, as it was at this sign-in, with **Edit in builder** as the one way out. Rulings: it opens **only from names inside the cards**, with no button in the canvas bar (`DETAILS_IN_BAR = false`) and no icon on a card's head; the policy view is its details only, with no Read as text tab (`READ_AS_TEXT_TAB = false`); Pin, Compare, Copy, Draft changes and Related are in. Fixed 6 Oct (uncommitted): on a Depends run the policy and rule views now say Depends, the rule it waits on, and "If not" for the rule the definite reading walks on to; the person's and the application's policy lists end with the Global Default, marked Default; a group check no longer shows the stand-in member as the person.
- **Why in Focus** (`WHY_IN_FOCUS`, 6 Oct, uncommitted; `layouts/focus2-why.tsx`). The outcome card ends in one quiet link ("Why, and how to get in", "Review conflict" or "Why") that opens the Why panel on the right, as the column's answer does. It is offered by the same rule as the column (a title plus a finding or a refusal reason) and only once the run has landed. The Why and the details panel are never open together. The builder's Check access and Classic v2 on its own are unchanged.
- **Page keys and focus** (`page-keys.ts`, 6 Oct, uncommitted). Escape closes the latest panel even after an attempt row is open (a plain disclosure does not hold Escape; a popup trigger does); when a panel closes, focus returns to the name or button that opened it.
- **Blocked sign-ins panel** (`BlockedDrawer.tsx`, a right-hand panel): find a person's refusal and open it in Why. It reads the same activity model as Sign-in activity.
- **Break-in panel** (`BreakInPanel.tsx`): the fifteen scripted sign-ins on the run's application, grouped by result, and pressing one plays it on the canvas. Fix in policy opens the builder with the fix in its draft, with an Undo toast.
- **Zone notes:** the zone page's Note style now has a **Blue** option beside Classic, Sticky note, Clipboard and Pointer (`zone-notes-model.ts`).

### Flags: what is hidden and why

Hidden means kept, not deleted. Flip the flag and the door comes back with everything behind it.

| Flag | File | Value | Effect | Why |
|---|---|---|---|---|
| `SHOWCASE` | `src/brand/showcase.ts` | `true` | Hides every A/B, preview and prototype control and pins the chosen value: rebrand on, light theme, compact width, Centred skin, Review list view, risk page List, persona Security IT Manager, no trail builder | Owner, 21 Sep: "only showcase the selected and final things" |
| `SAVED_SIGN_INS` | `screens/sign-in-tests/phase.ts` | `false` | Hides the Saved sign-ins panel, "Use a saved sign-in" and "Save sign-in" | Owner, 1 Oct: focus on Check access; saved sign-ins are a later phase |
| `BREAK_IN_ATTEMPTS` | `screens/sign-in-tests/phase.ts` | `true` | Break-in attempts on Access checks (also needs `features.breakInTest`) | Owner, 1 Oct: the test belongs in the access check, not the builder |
| `PEOPLE_AND_BREAK_IN` | `screens/board/test-mode.ts` | `false` | Hides People and the Break-in test inside the builder's Check access | Owner, 1 Oct: "hide people and break-in test as of now" |
| `BAR_DEMO`, `BAR_TOUR`, `BAR_READ` | `screens/board/bar-tools.ts` | `false` | Hides the builder bar's Demo · 1:16, Learn the board (and the first-visit walkthrough), and Read as text | Owner, 1 Oct: "hide this 3 as of now" |
| `ACCESS_CHECK`, `ACCESS_CHECKS` | `screens/sign-in-tests/names.ts` | `'Check access'`, `'Access checks'` | The names of the button and the page. The code still says sign-in-tests. | Owner, 1 Oct: "something related to access" |
| `features` | `src/brand/store.tsx` | lite + `policyTesting`, `breakInTest`, `draftChecks`; `describePolicy: false` | Describe it (the plain-English builder) is hidden | Owner, 30 Sep: "hide this, not needed as of now" |
| `CANVAS_OPTIONS` | `screens/sign-in-tests/phase.ts` | `true` | Master switch for the run's layouts. On, the page draws `shownLayout()`: Focus. Off, the original column. Not a product control; it reads its own flag, not `SHOWCASE`. | Owner, 1 Oct: "give me a fresh approach"; it now selects Focus |
| `DENIAL_REASONS` | `phase.ts` | `true` | The cause of a refusal in plain words, admin only (outcome, Why, blocked list, Sign-in activity) | Owner, 5 Oct: the reason is admin only |
| `TEMP_ACCESS` | `phase.ts` | `true` | Let in for a while in Why; a first rule that ends by itself | Overnight build, 5 to 6 Oct |
| `ACCEPT_ATTEMPTS` | `phase.ts` | `true` | Accept this result and Restore on a break-in attempt | Overnight build, 5 to 6 Oct |
| `MULTI_IDENTITY` | `phase.ts` | `false` | The several-at-once Identity field (`IdentityField.tsx`). Off: one user or one group (`IdentityFieldSingle.tsx`) | Owner, 5 Oct |
| `INSPECTOR` | `phase.ts` | `true` | The details panel: names in the cards open a read-only view | Owner, 6 Oct |
| `READ_AS_TEXT_TAB` | `phase.ts` | `false` | A Read as text tab in the policy's details | Owner, 6 Oct: "only the details view, no tabs" |
| `DETAILS_IN_BAR` | `phase.ts` | `false` | A Details button in the canvas bar | Owner, 6 Oct: "remove this button" |
| `WHY_IN_FOCUS` | `phase.ts` | `true` | The Why link at the end of Focus's outcome card, and the Why panel from it | Owner, 6 Oct; Focus is the one view he presents |
| `CANVAS_PICKER` | `screens/sign-in-tests/run-layout.ts` | `false` | The Show (Favourites / Archive) and Canvas pickers in the page head | Owner, 5 Oct: one view, hide the rest |
| `ARUNA_ENTRY` | `run-layout.ts` | `false` | The floating Ask Aruna on the canvas and her entrance | Owner, 5 Oct: one view, nothing else to choose |
| `MAIN_VIEW` | `run-layout.ts` | `'focus2'` | The layout drawn when the pickers are off | Owner, 5 Oct: Focus (Classic v2 cards) |
| `TRAIL_BAR`, `OUTCOME_EXTRAS` | `layouts/Focus2Layout.tsx` (file-local) | `false` | Focus's walkthrough bar; the v2 outcome extras (question links, group box, thumbnail) | Owner, 5 Oct: remove the bar; "the older version is good for this card" |
| `VERIFICATION_RULES_DRAWER` | `screens/auth-general.ts` | `false` | The Verification rules button beside the Authentication methods heading, and the slide-over it opens. Off, the General settings tab is the only way in | Owner, 21 Oct: "hide this for now" |
| `MORE_GENERAL_SETTINGS` | `screens/auth-general.ts` | `false` | On General settings, everything but who two-step verification is required of: the Sign-in section, the Changes to methods section, and the Me row. Gated inside `GeneralSettings`, so the slide-over loses them too | Owner, 22 Oct: "Hide this two", then "hide this as well … The me" |
| `HEAD_READS` | `screens/app-policy-view.tsx` | `false` | Whether Sign-in activity and Check access open from the app Policies head's ⋯ menu. Off, neither is on the menu (since 23 Oct it lists only what can be done; on 22 Oct both were listed, disabled, with "Coming soon"); `check()` and the activity panel stay wired | Owner, 22 Oct: "for the rest we can tell coming soon, will work on this two later"; 23 Oct: "remove this sub heading … show only Inactive" |
| `REPLACE_MAKES_DRAFT` | `screens/app-policies.ts` | `false` | Whether Replace policy copies the pick onto this application as a draft instead of swapping the live policy. Off (since 24 Oct), Replace is the live swap: pick in the slider, one confirm (`replace-dialog.tsx`), then `replaceOnApp` writes both halves with one Undo. On, the 22 Oct draft copy returns as it was: the slider's primary reads "Add as a draft", no checks run, and the tab shows a "Draft waiting" note (`draftCopy` in `ApplicationPage.tsx` is kept) | Owner, 22 Oct: "the pick becomes a draft copy on this app alone, nothing changes until I activate it"; turned off 24 Oct: "Go with option A for Replace: pick a policy in a slider, one confirm that swaps it live on this app, with Undo. No copy, no draft." |
| `REPLACE_RUNS_CHECKS` | `screens/app-policies.ts` | `false` | Whether the Replace confirm's press runs "Before saving: applications" first. Off, the confirm is the whole of it: it names the policy coming off and the one going on, what becomes of the old one, the applications the new one is on already, and where sign-ins go while the new one decides nothing. On, a swap where either policy decides here (the one coming off or the one going on) opens the checks with both halves applied (`alsoOff`, guard.ts `alsoAfter`), primary "Replace on {app}". Only used while `REPLACE_MAKES_DRAFT` is off | Owner, 24 Oct: option A, "one confirm" (the same choice as `REMOVE_RUNS_CHECKS`) |
| `HEAD_SPLIT_EDIT` | `screens/app-policies.ts` | `true` | The app Policies tab's head. On, it is one split button and the ⋯. The split's action is Edit for this app (orange; Edit policy when the policy is on this application alone); its chevron menu holds Edit all (only on a shared policy) above Replace policy. Edit for this app opens the "Edit for {app} only?" popup (a copy for this application, opened in the builder; verb Copy and edit); Edit all opens "Edit shared policy?" (verb Edit all). Off, the three buttons of `HEAD_THREE_BUTTONS` return untouched | Owner, 27 Oct: "instead of three buttons, we need two … add a split button by default … a single Edit All button" |
| `HEAD_REPLACE_ON_HOLD` | `screens/app-policies.ts` | `true` | Whether Replace policy, now a row in the split's chevron menu, is on hold: drawn disabled with an "On hold" pill, and it does nothing. Off, the row opens the Replace popup (`REPLACE_IN_POPUP`) as the button did. Read only while `HEAD_SPLIT_EDIT` draws the head | Owner, 27 Oct: "the replace policy option will be on hold … indicate that it's On hold (add pill) inside the split button" |
| `REMOVE_RUNS_CHECKS` | `screens/app-policies.ts` | `false` | Whether taking a policy off an application runs "Before saving: applications" first. Off, the remove confirm is the whole of it — it already names what becomes of the policy and, from the engine, every group and person who moves and to which policy. Gates the Policies tab and the protection panel; the builder's own Applications pane is a different gesture and still runs the checks | Owner, 23 Oct: "take the Before saving page off Remove as well, so the two paths are consistent" |
| `MONITOR_MODE` | `screens/status-options.ts` | `false` | Whether Monitoring is a real status switch. Off, no screen offers the switch or View monitoring. `statusMenu` (`app-policy-model.ts`) still announces it as a disabled Monitoring row with "Coming soon", but the app Policies tab's ⋯ menu drops disabled rows since 23 Oct, so it is not drawn there | Owner, 22 Oct: "Monitor should go to coming soon … just add coming soon and hide the function", then "move it down with the other coming soon items"; 23 Oct: the ⋯ menu shows only what can be done |
| `RULE_ON_OFF` | `screens/board/bar-tools.ts` | `false` | The rule on/off switch on the rule card and in the panel's rule head, the E key that switched the selected rule, and E's row in the ? sheet. The card still reads `rule.enabled` | Owner, 23 Oct: "Hide the toggle and remove this active inactive rule function as of now" |
| `PANEL_WIDTH_BUTTON` | `screens/board/bar-tools.ts` | `false` | The rule panel's Narrow / Widen button. The panel is 600 wide to start and at most, and the grip drags it between 480 and 600; back on, the button steps between those two (`NARROW` in `BoardBuilder.tsx`) | Owner, 23 Oct: "Remove this function as well, hide it … a better, bigger, single-stack form size" |
| `CONFIRM_LISTS` | `src/brand/kit.tsx` (file-local) | `false` | Whether a kit `Confirm` draws its lists of rows. Off, every confirm is the hero card: the sentence, then each section's heading, short caption and `more` with up to three of its names as pills (a name that opens its thing stays a button) | Owner, 23 Oct: "discard this style of popup where we showcase the full list — keep it but hide, and replace with … simple card with context" |
| `MOVES_LIST` | `screens/AppProtection.tsx` (file-local) | `false` | The per-group and per-person "Sign-ins move to" list in the Remove dialog (`RemoveDialog`). Off, the card says where the sign-ins go in one line and shows the applications that keep the policy as logos | Owner, 23 Oct: "make it more readable … add logos and icons … simple card with context" |
| Builder versions (`SINCE`, `useShows`) | `screens/board/builder-version.ts` | V0, locked | Which build of the builder is on screen, V0 to Full, behind a lock. See [Builder versions](#builder-versions) | Owner, 23 Oct: "a switch from V0 to Vn with the current build, so I can give the developer a good walkthrough of what to build when" |

### Waiting on the owner's pick (2 Oct 2026, updated 6 Oct)

One switch stays on screen even in the showcase build until he chooses; then pin the choice and delete the switch and the losing styles.

- **Toggle style — DECIDED 5 Oct 2026: Blue.** The switch and the five other styles are deleted; Blue is the plain `.bx-toggle` rules in `kit.css` (off = white with a dark edge and knob, disabled off = the grey pill), pinned by `src/brand/toggle.test.tsx`.
- **Note style** — on a zone's page head: Classic (the original card, as at d03d761), **Blue**, Sticky note, Clipboard, Pointer (`screens/zone-notes.tsx`, `zone-notes-model.ts`, `zones-final.css`). He cut Colours, Example rows, Inline tip, Note pile and Index card.
- Small open calls from the last review: Classic's example descriptions measure 3.93:1 (the original styling; `opacity: 0.78` on `.bz7__sidelist em` would pass); the Clipboard's top padding and the Pointer's notch were sized up from the research spec in the browser.

### Pending phases

- **Saved sign-ins:** the panel, saving from the form, and using one. Built and tested, but off.
- **People** inside a policy (`PEOPLE_AND_BREAK_IN`). Built, but off.
- **Accept as expected** for Break-in attempts is built (`ACCEPT_ATTEMPTS`, on). The builder's own Break-in test stays hidden.
- Also parked: Describe it; the review dialog on the bar (the bar saves directly); the device-profile Live builder (component exists, not wired); the trail builder.

## 7 to 9 Oct 2026: Access checks, Authentication methods, the condition menu (in `main`)

**Where it lives now.** This was built uncommitted in the `keen-goldwasser-ce39db` worktree (7 to 9 Oct), while `main` held an older partial copy. On 10 Oct, on the owner's word ("combine all the changes into this localhost"), it was merged into the main checkout and committed with the 10 Oct work: worktree-only files copied, files where `main` held an older copy took the worktree's, and the seven files both sides had changed were three-way merged against `main` as it stood before 10 Oct. The 9 Oct condition attribute menu was built on `main` directly. The worktree still has its own uncommitted copy; `main` supersedes it, so don't copy from it.

- **Authentication methods** is its own rail item (owner, 7 Oct: "move it outside Policies as a specific tab"), with the collapsed "What's new" card and the hands-on tour (`tour/MethodsTour.tsx`, `methods-tour.ts`). Display tokens lights it (`UNDER_ITEM`).
- **Fixes in the builder.** A Why finding's Fix opens the builder with the run's whole list in a Fixes panel (`board/FixesPanel.tsx`); the board route's `fix` is `{ conflicts, pressed }`.
- **Condition attribute menu (9 Oct).** See `docs/memory/condition-attribute-menu-9-oct.md`.

### Access checks

- **Why panel, group rows.** "As each group" no longer draws the person's own row ("As Maya (both)") when a group alone already gets her answer. That group's row is highlighted instead (`follows` on `GroupRowView`, `journey.ts`; `WhyCard.tsx`). The person's row stays only when no single group matches (the "Can't tell" case, a person whose groups together decide otherwise).
- **Open rule** sits right after Fix on a finding card, not pushed to the card's edge (`journey.css`, `.tj-find:is(.tj-why__att, .has-art)`).
- **Check access form footer.** "Changes not run yet" is gone (`TryPanel.tsx`); "Not run" on the sign-in card stays.
- **Policy details slider** (from Policies, `policy-details-drawer.tsx`): Rules is the builder's own chain, read only, at its own size, no pan, zoom or dock; a card unfolds to read its rule (`ReadOnlyCanvas` in `InspectPanel.tsx`, CSS at the end of `board/board.css`). The board's wheel handler is stopped so the slider scrolls. Applications and Audience: one value shows its name; several show the Policies table's logo stack and list under the pointer (`apps-peek.tsx`). **Past sign-ins is hidden** behind `PAST_IN_DETAILS = false` (kept, not deleted).
- **Tried and reverted:** (1) the canvas in the Access checks details panel. The accordion carries the run's per-rule states (Depends, "If not", "Not matched"), which a canvas cannot show, and 7 tests pin them. The panel keeps its accordion. (2) A single "Fix policy" button that steps through the fixes in the builder. Reverted on the owner's word; each finding keeps its own Fix and the builder's Fixes panel is still the list with Apply all. `tools/rigs/access-checks/s11.cjs` drives that old idea and is stale.

### Authentication methods (admin)

- The "All methods" filter menu is **admin only** (restored after it was removed for both sides). `USES` is a plain const again.

### Authentication methods (user dashboard: "Setup 2FA")

- No filter on the user side.
- **Row controls.** A family with one method is named for the method and carries its own controls on the row (`FamilyListRow`, `me` prop): not set up = blue **Configure** link; set up = gear (edit) + toggle (use). "Configured" sits beside the name, not at the row's end. Configure opens the slider with that method's form already open.
- **Security Questions and the other single-method sliders** are the method's own page: no card around the form, each question and each answer on its own row, **Cancel and Save in the slider footer** (`soloOpen`, `EnrolForm bare`, `.bmu__form--bare`).
- **SMS, call and email are not configured in the methods.** They send to the person's profile, which is not built, so there is dummy data: `PROFILE` in `user-methods.ts` (phone, email, **no alternate email**, so OTP over Alternate Email shows "Not on your profile"). The panel gets a read-only "From your profile" card (`ProfileFacts`); the cards have a toggle only; a single-method row shows the value as its line. `readyFor` and `configuredIds` treat these as ready when the profile holds what they send to.
- **Setup flows recreated from the live end-user page** (read 7 Oct 2026, nothing saved or switched on there):
  - Google, Microsoft, Authy Authenticator: 1 install (Android, iOS), 2 scan the QR or use the secret, 3 enter the passcode, Save or Cancel.
  - miniOrange OTP, Push, QR Verify: banner "update to 4.0.0 or higher", 1 install (Android, iOS, Windows), 2 scan the QR. No passcode, so the prototype has a **Confirm registration** button (the live page detects the scan itself). Modelled with `EnrolShape.setup: 'scan'` so the sign-in side keeps its kinds.
  - Microsoft Push: "MFA configuration not provided by the administrator…" (`setup: 'unavailable'`).
  - Yubikey: three text steps and an OTP field. RSA: three steps and a test link. Passkey: Platform vs Cross-platform authenticators, pick one, **Add device**. Security Questions use the live list of ten questions (`SECURITY_QUESTIONS`).
  - The Android/iOS/Windows buttons only show a toast (no store links found). The secret is a fixed dummy.

### Not verified in the browser

Yubikey, RSA, passkey and Security Questions forms, Save on any user form, the gear and toggle on a row, the Why-panel group rows after the last edit, and the 560px read-only canvas at phone width. Unit and render tests cover the markup, not the clicks.

### Open questions for the owner

- The "Fix policy" stepper idea was dropped, not decided against for good: say if you want it back.
- Does the Call family (voice code) also come from the profile? It does now, because it shares the phone shape.
- A profile page does not exist; `PROFILE` is a constant. Where should "change it in your profile" lead?

## 10 Oct 2026: Applications, Users, Groups and sounds

Product owners say most admins add policies from the application, right after creating it, so the app got a page of its own. Built from a design-panel spec, the live console's own pages (read in the owner's Chrome) and Mobbin research; the spec and the live-console notes are local only in `docs/research/` (`app-users-groups-spec-10-oct.md`, `live-console-apps-users-groups-10-oct.md`).

- **Application page** (`screens/ApplicationPage.tsx`, route `application`): the name in Apps opens it. Zone head with the rename pencil; line tabs Basic, Policies (default), Users, Groups. The Protection cell on Apps still opens the AppProtection drawer as the quick add.
  - **Policies:** earned-number rows (`PolicyRow`) and the ⌄ fallback row. **New policy** = an Untitled draft straight into the board; the board's back link returns to the app and the row flashes. **Add existing policy** (`AddExistingPolicy.tsx`) previews where it lands ("Position 3 · takes over from …", "Never decides"), flags a policy shared with other apps and one that names another app, and offers Add a copy. **Remove** says who moves where ("Sign-ins move to"), people in two groups included. Attaching or removing a live policy runs the board's Before saving checks (`board/apps-guard.ts`).
  - **Users / Groups** (`app-people-tabs.tsx`, `UserDrawer.tsx`): everyone in the directory with the policy that decides for them on this app.
  - **Basic:** Description; App secret (reveal, copy, Regenerate) on OIDC apps, saved through the SaveBar.
- **The model** (`screens/app-standing.ts`): `deciderFor` (in `tenant-resolver.ts`) is pinned by test to the engine's `governingPolicy` for every person on every app; row states, the remove prediction, membership effects, the Policies delete confirm and the Apps-list notes all read it.
- **Users** (`UsersPage.tsx`): User list (search, Group and Role filters, user drawer) and User roles. **Groups** (`GroupsPage.tsx`): the list and a group page with Basic, Assignment (live words: "Filter data by text or value", Assign users, Unassign user) and Applications. Unassign asks first only when someone's sign-in would change; every write has Undo.
- **Sounds** (`sound.ts`): synthesised Web Audio cues, no audio files. Every toast sounds by its tone; attach, publish, a Check access outcome, the first deciding policy on an app and a toggle have their own cues; a press never silences a warning or error. Speaker button in the top bar, `localStorage` `brand-sound`, on by default.
- **Fixed in shared code:** Escape now closes a drawer when focus is on a closed picker (`picker.tsx`); a bold word in a callout body no longer breaks onto its own line (`kit.css`); a toast's action runs once (`toast-action.ts`).
- **Gate on 10 Oct:** tsc 0, oxlint 27, vitest 5114 pass (`ui-copy` and `player-ui` pass alone), build ok. Browser-checked in the owner's :5173 and with `tools/rigs/app-pages/check.cjs` (screens, sound counts, phone width).
- **Open questions for the owner:** (1) the live console's add-from-app flow is group-first ("Assign Group": groups, then First factor / MFA / Adaptive); ours keeps the audience on the policy. Ask for groups when adding from an app? (2) Should a template set the policy's audience? (3) These pages count directory members while the Who picker uses each group's stated size: keep both? (4) What should a group's "Make Default" change?
- **Not built (toasts say so):** add, edit or delete users, roles and groups; group and membership custom fields; deleting an app; App Access Configuration; reordering policies from the app page.

## 21-23 Oct 2026: builder versions, the shared-policy slider, and two-button popups

Committed on 23 Oct as bb57bd8, f8bc83b and 3248a84, on `main` and the day branch `2026-10-23-popups-check-versions-auth-general`. The review fixes made after 3248a84 the same evening are uncommitted. The owner's rulings for the day are the memory note `rulings-23-oct-versions-popups-savebar.md`. The new flags are in the [table above](#flags-what-is-hidden-and-why).

### Builder versions

The builder is drawn as one of five builds, each the one before plus a named piece, so the developer can be walked through what to build first (`screens/board/builder-version.ts`).

| Version | Adds |
|---|---|
| V0 | Build a policy: the name and status, Save draft and Save policy, the start node, rules and the places to insert one, folding a card and Expand all, the panel's Who, If and Then with Duplicate and Delete. A deny has its message only. |
| V1 | Arrange it: reorder (the grip, Move up and Move down), undo and redo, fit and zoom, Copy who, and who the policy is narrowed to in the start node's sentence |
| V2 | A deny's Next step and Contact, and Discard in the bar |
| V3 | Check access and Past sign-ins |
| Full | Guide me on the canvas |

- `SINCE` names the first version of each piece, and `useShows(feature)` reads it where the piece's door is. Nothing is removed from the code: a higher version brings the piece back as it was.
- **Locked, it is V0.** Whatever was stored, a locked builder is V0 and the switch is not drawn, so nothing on screen says there are versions (owner: "don't let the developer know what the current version is").
- **Ctrl+P** asks for a password. Once it is right, a Builder version dropdown sits in the bar (`BuilderVersionSwitch.tsx`, mounted in `BoardBar.tsx`). Its last row, **Lock again**, goes back to V0 and hides the switch, and Ctrl+P does the same.
- **Hide** (Design only, rollout.ts `hideSwitches`), the row above Lock again, puts the Draft model and Builder version switches away together and keeps every pick in force. **Ctrl+Shift+P** hides them and brings them back. Locking clears it, so the next unlock shows the switches.
- Only the password's SHA-256 is in the repository, which is public. Never write the password into a tracked file. It is a door for a walkthrough, not security.
- The choice, the lock and Hide are kept in localStorage (`idp.builder.version`, `idp.builder.unlocked`, `idp.builder.switchesHidden`). Restore all three after a browser check.
- **The server render is Full, unlocked**, so the tests (static markup) see the whole builder and the switch.

### Screens and popups

- **Shared-policy slider** (`shared-policy-fork.tsx`). On an application's Policies tab, Edit policy on a policy more than one application uses opens a right slider, "Edit shared policy", with the policy named under the title.
  - Two option cards, one picked, in blue: **Edit for all** (picked first) and **Duplicate for** the application, with its logo.
  - Under them, the applications using it, this one first. Each says what the pick does to it: Changes, or Gets the copy and Keeps this policy. A search appears past six.
  - Foot: Cancel and one brand button named for the pick. The earlier fork dialog's hover previews were removed ("remove the whole hover").
- **The builder's sticky note** (`board/PolicyNotice.tsx`). A sticky note on the canvas, left of the rules beside the start node, with the applications as logos.
  - "Shared policy": a save reaches every application the policy is on, and everyone it covers there.
  - "A copy of …", on a draft copy: only the application it was copied for is on it, and the original keeps its other applications. A rename takes the note away.
  - Not drawn for post sign-in policies.
- **Turn off a shared policy** (`status-scope-dialog.tsx`). The app tab's ⋯ menu has one Inactive row. On a shared policy it asks "Turn off this policy?", with the applications as logos and two answers of equal width: **Only** the application (with its logo), which is Remove, and **Everywhere**, which makes the policy Inactive on all of them. The × is the way out. The answer is the confirmation, so no second confirm follows; Everywhere still runs the Before turning off checks when somebody would be newly let in, and Only here has Remove's Undo.
- **Popups have two buttons at most**, of equal width on the hero card. A kit `Confirm` given `alt` drops its Cancel. Titles are short and never hold a long policy name; applications carry their logos (`app-facts.tsx`). The Remove dialog (`AppProtection.tsx` `RemoveDialog`) is the model.

### 24 Oct 2026: Replace policy is the live swap again (option A)

Committed 27 Oct on `2026-10-27-replace-popups-app-transfer` (it sat uncommitted in the worktree `unruffled-haslett-aca2da` from 24 to 26 Oct). Owner: "Go with option A for Replace: pick a policy in a slider, one confirm that swaps it live on this app, with Undo. No copy, no draft."

- **The slider** is Add existing policy in replace mode, titled "Replace policy", captioned "On {app}, in place of {old}" (the old policy's one mention there). The policy being replaced is never offered. A draft already on this application (the copy Duplicate for {app} parks there) is offered first, under "On {app}", and can be picked; anything else already here stays greyed. The line under the pick says what it will do on this application: "Decides · Takes effect on the next sign-in", or, for a draft, inactive or monitoring pick, "Sign-ins go to {Global Default} until it is turned on". The foot is Cancel and Replace. With nothing picked, Replace is blocked (in the tab order, `aria-disabled`, reason "Pick a policy" announced), not natively disabled; Add existing's "Add this policy" does the same. While the confirm is up the slider's Replace drops to secondary, so the confirm's is the one orange button. A pick moves focus to Change policy; Change policy moves it to the search.
- **The pick's preview** is the Policy details page with `preview` (`InspectPanel.tsx` `PolicyPage`): no Edit beside its applications, the canvas drawn `still` (`ReadOnlyCanvas`, `Board` `still`) so the start pill is its sentence and not a button, rule cards fold on a press, and every id carries `preview-` (`Board` `idPrefix`), so `bb-start` and `bb-terminal-*` are not repeated from the page canvas under the drawer.
- **One confirm** (`replace-dialog.tsx` `ReplaceDialog`, the kit `Confirm` as a hero card): "Replace on {app}?". The body reads from → to, each policy named once in bold, the application with its logo. Line one says what becomes of the old policy (it stays on its other applications, as logos; or it becomes a draft, and when its saved draft will replace its published rules it says so). Line two says the new one takes its place, and that its other applications keep it unchanged. A third line appears only when the new one decides nothing yet: why, and which policy decides here meanwhile ("It never decides here: X decides first." only when a policy does stand in front of it; otherwise "It never decides here, so X decides."). When the new one decides for only some of the people the old one did, a line says where the rest go: "Everyone else here goes to {next}." (`replaceFacts` `rest`, read with `deciderChanges` and `visibleMoves` as the Remove confirm reads its targets).
- **Tone**: the red Replace only when the swap leaves the application with nothing of its own deciding (as Turn off is red); a warning when it changes who is let in; information when it moves nobody (`replaceTone`).
- **The press** runs `replaceOnApp` (one toast, one Undo that restores both policies, the old one's status, published rules and saved draft included), closes the confirm and the slider, plays the attach cue and focuses the new policy's heading. Cancel returns to the slider with the pick kept. The toast is short, with one explicit tone (`REPLACE_TOAST_TONE`, success): "{new} now decides sign-ins on {app}." ("{new} is now the policy on {app}." when it decides nobody yet), plus " {old} is now a draft." only when it became one. After Undo, focus goes to the restored policy's heading.
- **The truth at the press** (review, 24 Oct). What Replace replaces is the policy on the application now, read from the tab on every render, not held from the press that opened the slider. The confirm stands only while the policy it names is still the application's; an Undo of an earlier toast that changes it closes the confirm and leaves the slider, recaptioned, with the pick. `replaceOnApp` refuses (false, nothing written, no toast) unless the old policy is still on this application and the new one exists and is not the system policy, and the confirm's press runs once (`spent` in `ApplicationPage.tsx`), so a second press of a closing confirm is a no-op and the first toast's Undo stands. After any swap the application holds one live sign-in policy.
- No "Before saving: applications" page (`REPLACE_RUNS_CHECKS`, off; the wiring is kept). On, it runs when either policy decides here, the one coming off as much as the one going on. "Draft waiting" (`TabNotice` `waiting`) is no longer made by a replace; a draft copy made by Duplicate for {app} still lands as one, and Replace with that copy is how it is put in charge.
- **Toasts wait** (global): the clock and the bar stop while the pointer is over a toast or focus is inside it, and run on with the time left (`holdToast` in `store.tsx`, `Toast` in `Shell.tsx`).
- **Dialog containers draw no focus ring** (global, `kit.css`): a dialog or drawer focused on open (`[role=dialog][tabindex=-1]`) no longer shows the ring that read as a blue border round the hero card; the controls keep theirs. The hero confirm's body is `text-wrap: balance`.
- **The save bar has no words**: Discard and the save, nothing else. A blocked save's reason is under its field.

## 16-20 Oct 2026: full-view canvases, Guided setup, the app's Policies tab at a glance, and Check access for one policy per app

Committed and pushed on 20 Oct, on the owner's word, as the day branch `2026-10-20-app-glance-guided-setup-check-access`; `main` was moved to it. The 13 to 19 Oct work is in the same commit: it was never committed day by day, and multi-day uncommitted work can't be split into commits that build (the 6 Oct finding, in [Git](#git)).

- **16 Oct: one Note for every note.** The kit `Note` is the What's new card. A zone's note can be shown as a Note or a Sticky.
- **19 Oct: canvases in full view** (`CANVAS_FULL_VIEW`, `Shell.tsx`). The builder and Access checks open without the rail or the top bar, with an open animation and Back in the screen's bar.
- **19 Oct: the app's Policies tab** shows the rules as the builder's read-only canvas (`RULES_CANVAS`). Changes is gone, and the app page is full width.
- **19 Oct: Guided setup**, which was Describe it (`GUIDED_SETUP`; spec `docs/specs/GUIDED-SETUP.md`).
  - It works with picks and forms only, on any draft or edit, from one door on the canvas.
  - The New rule form has four section rows: Applications, What happens, Who, Conditions.
  - A guided rule lands in the safest place automatically.
- **19 Oct: builder fixes.**
  - There is no Check access on an empty policy, and Past sign-ins is a separate control.
  - Save rule is a grey slate button.
  - Rule states read Complete (blue), Incomplete, a named warning (magenta) and Not set up.
  - Who's empty state reads "Applies to everyone by default".
- **20 Oct: the app's Policies tab at a glance** (`APP_POLICY_GLANCE`, `app-policy-view.tsx` + `app-activity.tsx` `GlanceActivity`).
  - Two panels share one fixed height, with their heads and feet aligned. The canvas scrolls inside its panel, and the Global Default sits in the rules panel's foot.
  - Sign-in activity has Find a person, Result and Rule filters and the console pager. Each row ends in a ⋯ menu (Open in Check access, Copy details). The columns read When · Person · From · Result · Rule.
  - A picked row rings the rule that decided it.
  - Who it covers shows one chip per group, a face beside its name.
- **20 Oct: Check access for one policy per app** (`ONE_POLICY_CARD`, `sign-in-tests/phase.ts`).
  - The run is the sign-in pill, then one Policy card, then the Outcome.
  - The Policy card lists its rules, each with an outcome badge. The Global Default is its foot, or a "why" line when it decides. The policy's Details button sits on the card's head; rows carry none.
  - The Outcome head says what the person goes through.
- **20 Oct: past and blocked sign-ins open at once** (`OPEN_AT_ONCE`). The run plays with no form showcase. This overrides "Only Run runs" for those entry points only.
- **20 Oct: Edit in builder** from the details panel now opens the policy builder, not its Check access.
- **In progress, not in this commit:** the run's motion, always animated (`RUN_MOTION`), the mega card (`MEGA_CARD`), and a Classic / Modern switch for Check access.
- **Gate, 20 Oct:** tsc 0, oxlint 27, vitest 5,555 pass in 225 files (`player-ui` and `focus2-layout` timed out under load and pass alone), build ok.

## 13 Oct 2026: Add application, the app's setup tabs, and Who at the start node

Owner, 13 Oct: "go through the app part, check how an app is created and try to mimic that with our use case, and fix the policy attachment and groups and users in that part." Spec: `docs/specs/APP-CREATE-AND-ACCESS.md` (v2, after an adversarial review on the rulings, the engine and admin UX). The live create flow was read in the owner's Chrome, read only and with nothing saved: local note `docs/research/live-console-app-create-13-oct.md`.

- **What the live console does.** Choose Application (a catalogue) leads to one tabbed form (Basic · Advanced · Login Options · Attributes · Policies · Provisioning/Metadata or Endpoints) with Cancel · Back · Next · Save. Policies, Metadata and Endpoints stay **locked until the app is saved**. Assign Group then makes one App Login Policy per group.
- **Choose application** (`screens/AppCatalog.tsx`, `app-catalog.ts`, route `application-new`):
  - search, a Type filter (All apps · SAML/WS-FED · OAuth/OpenID) and a Show filter (All apps · Custom apps)
  - "Submit new app request" (a toast)
  - Featured apps (AWS, Google Apps, Office 365, Salesforce), shown only while nothing narrows the page
  - All apps as button tiles: logo, name and protocol only (the "Added" pill was removed, owner 13 Oct)
- **The unsaved application** (`NewApplicationPage` in `ApplicationPage.tsx`) is the application page in a "new" mode, so create and edit are one form.
  - Tabs: Basic · Advanced · Sign-in options · Attributes · Policies · Metadata or Endpoints, with the live fields and defaults (`app-setup.ts`, `app-setup-forms.tsx`).
  - Footer: Cancel · Back · Next · Save, with Save on every tab and nothing disabled. A refused Save opens Basic with each problem under its field.
  - The Policies tab is usable before saving: New policy and Add existing policy save the app first, then carry on (Untitled draft into the board; or the app's page with the Add existing drawer open, `open: 'add-existing'`).
  - Metadata and Endpoints are readable before saving.
- **The saved application page** has the same tabs plus Users and Groups. Basic, Advanced, Sign-in options and Attributes share one draft and the SaveBar, blocked while Basic has a problem. "App secret" is now **Client secret**. Seed apps get made-up setup values (`setupOf`).
- **G1 answered (owner, 13 Oct): no group picking from an application.** No Assign groups door. Instead, **a policy's groups are seen and changed at the builder's start node**.
  - The sentence reads "A sign-in from **Finance** arrives at **Confluence**".
  - Its pane is "Who and applications": a Who section (Groups and People rows, the rule Who dialog worded for a policy) above Applications.
  - One Save stores both. A live policy runs Before saving through the apps guard, which now carries the audience (`apps-guard.ts`, `policy-details-review.ts` Who row).
- **Users tab:** the Deciding policy cell says how it reaches the person ("Through Finance", "By name", "For everyone"; nothing for the Global Default) (`reachOf`).
- **Elsewhere:**
  - The Protection drawer's Edit opens the board with `from`.
  - The end user's Apps page hides an app whose "Show on end user dashboard" is off.
  - Sign-in activity, Blocked and Past sign-ins leave out an app added this session (`App.addedAt`).
  - Change-log lines name applications rather than ids.
  - `SENT_TO_BOARD` (board-return.ts) is shared, so a first deciding policy is celebrated whichever door sent it.
- **Gate, 13 Oct:**
  - tsc 0 errors, oxlint 27 warnings, build ok.
  - vitest 5214 pass. Nine tests timed out under load and passed alone: ui-copy, engine-run, impact-arena, board-views-ui, player-ui, sign-in-tests-ui, focus2-ask, focus2-layout.
  - Browser-checked in my own tab: the catalogue, a refused Save, New policy from the unsaved app into the board, Who at the start node, the Users line, and Slack's Advanced tab.
- **Not built:**
  - deleting an application (needs ConfirmDelete's refuse-while-live, saved sign-ins and retired ids)
  - Provisioning, Import SP metadata, Upload app logo, Primary identity provider, SSO flows, WS-Fed and other app types
  - unassigning from the app page
- **Open for the owner:**
  1. A New policy still starts empty (last row Allow on 1 factor), so turning it on can loosen an app compared with the Global Default. The turn-on checks catch it. Should a new policy start from the Global Default's rules?
  2. Featured apps swap the live BigCommerce (JWT) and Cisco-ASA VPN (RADIUS) for types the prototype can create.

- **Later the same day (owner's picks):**
  - **Add existing policy** (`AddExistingPolicy.tsx`, 680 wide): a searchable list of policies instead of a dropdown. After a pick it shows "Selected policy" with Change policy, the line that says where it lands (logo, name, position pill), the two callouts (also on other apps, names another app), then the policy's own details page (`PolicyPage`, the same component as Policy details). Footer: **Duplicate and add** · **Add this policy**.
  - **The app's Policies tab** fills the height (`.bapr__frame`) with the Global Default pinned at the foot. Its buttons read **Create new policy** and Add existing policy.
  - **Risk signals:** each row has a Toggle ("Collected") instead of a checkbox.

## 14-15 Oct 2026: one policy per app, the app's Policies tab, and footers

All uncommitted on `main`. The gate on 15 Oct is in the last bullet.

- **One sign-in policy per application (owner, 14 Oct).**
  - `ownerOf()` in `app-policies.ts` is the test, and pickers show an app held by another policy as "In use".
  - Who belongs to rules only. A sign-in policy's start-node pane is "Applications", and each rule's Who has "Copy from another rule".
  - The application picker has three drawings behind `APP_PICKER_COMPARE` (`app-picker-view.ts`): Two lists, One list and Chips. The owner has not picked one yet.
  - Memory: `one-app-one-policy-14-oct.md`.
- **The app's Policies tab, rebuilt on 15 Oct.** Spec: `docs/specs/APP-POLICY-TAB.md`, from Mobbin research (local: `docs/research/app-policy-tab-15-oct.md`). It replaces the morning's bento, which is archived in `local-archive/2026-10-15-app-bento/`.
  - **Head:** two buttons, Replace policy and Edit (the one orange button). Status, Remove from {app} and Delete draft sit in the status pill's menu.
  - **Fact line:** "Who it covers" (faces and the number of people the policy decides for). "Other applications" appears only when the policy is shared.
  - **State line:** only for a draft, inactive, monitoring (with the plan line) or unpublished draft changes.
  - **Rules:** the policy's rules in place, at full width, one row open at a time. The rows end with "Nothing else matched", then "Outside {policy}", then the Global Default. Each row has its sign-ins over the last 7 days.
  - **Sign-in activity:** Find a person, a Rule link back to the row, and View all filtered to the app. Changes sit in a rail beside it.
  - **No policy:** the Global Default's own rules, read only.
  - **Code:** `app-policy-view.tsx`, `app-policy-model.ts` (pure, tested), `app-activity.tsx` and `sign-in-tests/activity-row.tsx` (shared with the Sign-in activity page).
  - **Data fix:** an app's sample sign-ins are drawn from its own policy's people (`appReport`). Before, Box's own rules decided none of them.
  - **Access checks:** `session.prefill` fills Access checks without running.
  - **Replace:** `replaceOnApp` makes Replace one write with one Undo. Since 24 Oct (option A) the flow is: Replace policy → the slider (`AddExistingPolicy` with `replacing`; foot Cancel + Replace) → one confirm, "Replace on {app}?" (`replace-dialog.tsx`, facts from `replaceFacts` in `applications-model.ts`) → the swap, its toast and Undo. The 22–23 Oct draft copy is behind `REPLACE_MAKES_DRAFT` (off).
  - Break-in stays behind `BREAK_IN_ON_APP = false`.
- **Footers end with the form (owner, 15 Oct).** Every `.bx-savebar` puts its words and buttons inside the form column (since 23 Oct it has no words, only Discard and the save; see [21-23 Oct](#21-23-oct-2026-builder-versions-the-shared-policy-slider-and-two-button-popups)). `footer-edge.ts` measures `.bz7__cols > :first-child`, else a `data-footer-edge` element, else `.bpage` inside its padding. The device profile wizard's progress bar is the form's width above 1120px. This supersedes the 16 Sep full-width stepper.
- **Open for the owner:**
  1. The picker drawing.
  2. The kit's face overlap clips two-letter initials such as "MB" (a kit-wide −5px).
  3. Active → Monitor has no Undo by design.
- **Gate, 15 Oct (evening):** tsc 0 errors, oxlint 27 warnings, vitest 5,380 pass in 216 files, build ok. Browser-checked in a headless rig (acceptance checks 5-23 in the spec) and in my own tab (Box, Salesforce, the wizard and four save footers at 1686, 1000 and 375px).

## 13 Oct 2026: Post sign-in policies

Owner's brief, 13 Oct: a second policy type that acts after sign-in, during the session. Spec: `docs/specs/POST-SIGN-IN-POLICIES.md`. Model: `src/brand/post-sign-in.ts`. MoM: https://claude.ai/artifact/9ymzcs2Ndd9y8CyQbXAYhu (private). Research (local): `docs/research/post-login-13-oct/`.

- **Rulings:**
  - The names are "Sign-in policy" and "Post sign-in policy" ("login" never appears).
  - The two types are kept apart, with no Monitoring.
  - Actions: Allow · Deny · Step up · Terminate session · Block device. Block device applies to that app only.
  - **The policy is independent of applications.** Apps are linked from the app's page, each link carrying that app's events. An event belongs to one policy at most.
  - **It uses the same board as sign-in policies**, with no new builder "until needed".
- **Model:**
  - `type: 'Session'`, `session: { links: [{ appId, eventIds }] }`, `appIds` mirrors the links.
  - Rules are `Policy.rules` with `Rule.action`. "Nothing else matched" is `fallback.action`.
  - `turnOnIssue` names the first rule, or the last row, with no action. The store's guards (`refusesStatus`, `settled`) keep an incomplete one a draft.
- **Policies page:**
  - Line tabs Sign-in · Post sign-in. The chosen tab is remembered in `brand-policies-type`.
  - New policy on Post sign-in opens an Untitled draft in the board.
  - The row menu has Edit, the status switch and Delete only.
- **The board** (`board/post-board.ts`, `PostThen.tsx`):
  - The start node reads "An event in Slack and 1 more". Its pane is Who plus the linked apps, read only, with their events.
  - The If menu has the 16 post conditions and drops the risk scores. Number conditions carry a unit, and Sign-in hours and days read Event hours and days.
  - Then has five action cards, and "Not set" until one is chosen. A refused save or Turn on marks the card and says why under its Then.
  - Left out for this type: Check access, Past sign-ins, Read as text, Describe it, the template chooser and the deny message.
- **App page:**
  - A Post sign-in tab (saved apps only) lists the linked policies with their events.
  - **Link policy** is a two-step slider: first the policy or Create new policy, then the events. Events another policy holds are disabled and named, and "Reported after" events are tagged. With nothing ticked, the reason appears under the list.
  - Each row has Edit events and Unlink (with Undo). Back from the board returns to this tab.
- **Seed:** "Data export protection" (Active, Salesforce + Microsoft 365) and "Collaboration tools" (Draft, Slack + GitHub Enterprise; its last row has no action).
- **Fence:** `post-sign-in-fence.test.tsx` keeps them out of the sign-in engine, `deciderFor`, app standing, Add existing, Protection, Access checks and Sign-in activity. Count tests count sign-in policies only.
- **Gate, 13 Oct (evening):**
  - tsc 0 errors, oxlint 27 warnings, build ok.
  - vitest 5316 pass. ui-copy and player-ui timed out under load and passed alone.
  - Browser-checked in my own tab: both tabs on Policies; a refused Turn on (toast, then the card marked on the board); the If menu; a number condition; the five actions; the start pane; save to Inactive; Back to the right tab; Salesforce's Post sign-in tab with Link policy (refusal, link, Undo toast, Back from the board); the sign-in tab leaving them out; the catalogue; a sign-in board unchanged.
- **Open for the owner:**
  1. Deny has no message for an event yet, because the sign-in default talks about signing in.
  2. Check access for events.
  3. Step up method and duration.
  4. Post sign-in on an unsaved application.
  5. Hide the Advanced, Sign-in options, Attributes and Metadata tabs behind a flag? (Asked 13 Oct: "don't need all forms.")

## 10 Dec 2026: Test sign-in, Additional conditions and passkeys (temporary account, Design only)

Built on a temporary account: commits `e056977` and `ff1eb07`, pushed to `origin/main` on 10 Dec. Every
item is a `ROLLOUT` entry set to `['design']` (`src/brand/rollout.ts`, search the entry name).

- Moved to every line before this round, on the owner's picks: osMarkInPicker, healthAddRemove, healthCheckIcons,
  profilePeekAccordion, runGlow, testButtonRing, previewBanner, changeClearsRun, runPillsSaid, personPickBlank,
  tryCondQuickAdd, testOnSavedRules, testModeLoud.
- Device profiles: `healthFixedChecks` (no Add / Remove on Windows' fixed checks), `healthLockLook` (locks at the row end,
  as Trusted device draws them), `geLabel` (the ≥ says "That version or newer").
- Test mode: `runInTestFlag` (the rule being read sits in the Test mode tag; the start line is a static one-liner),
  `testFlagBlue` (the tag one blue face). `TEST_CARD_ON_CANVAS` (`screens/board/test-card-phase.ts`) is OFF: the owner asked for Test sign-in back in the
  bar; the start-line button is kept in `StartTest.tsx`.
- Seed: `stressSeed` adds "Stress test, 20 rules" (`src/brand/stress-seed.ts`) to the policy table.
- Additional conditions (`try-cond-direct.tsx`): `zoneSourceIcons`, `sourcePicked` (From zones / From profiles say what is
  picked), `formNote` (one note for the whole form; the section's icon is sliders), `condsOpen` (no empty state, the
  parts listed from the start), `runWithoutConds` (superseded by `formNote`).
- Several values: `multiNetwork` (IP and Location take pills), `multiDevice` (From profiles is an accordion that picks
  several; each profile, or Add device, is its own device form), `networkApart` (a range or CIDR, from a zone or typed,
  adds one address inside it, tagged and editable, checked against the range; each IP pill says its looked-up place;
  each IP and each location is its own sign-in, never crossed; a zone's head ticks the whole zone; duplicates and bad
  input are refused). Run tests each value; at most 12 sign-ins (`use-basic-form.ts` `pairingsOf`).
- Results: `variantsCompact` (`RunVariants.tsx`): "Sign-in 2 of 5", back / forward and a dropdown grouped by IP
  addresses / Locations / Devices.
- Follow-up polish (same day): profile rows pick with a box first and show their checks from a Details link; a device
  form's head shows its platform as a pill with the logo; device forms and the result header have more room.
- Play sign-in: `playOwnLook` (a soft blue pill with a play badge, not Test sign-in's ring).
- Passkeys (`user-config.tsx`): `passkeyTiles` (view-only icon tiles in the console's words; Add device opens the
  console's form in the card; Proceed lists the device in a table with Remove).

Open, asked by the owner as this round ended (not built):
- Keep zones organised so zones, IPs and locations read apart; manage a zone's IP range inside the form; treat an IP
  apart from a location even when the IP carries a place (today the pill shows the looked-up place and the IP runs
  alone, never crossed with a stated location).
- The single result card is right; showing several results is still not clear enough. Rethink the multi-result view.

Checks at commit: tsc 0, oxlint 27, the sign-in / board / testing suites pass but for `tree-complete` and `aruna-door`
(failing on main before this round); build passes.

## 10 Dec 2026: the phase 1 base Dashboard (`dashboardBase`, Dev handoff and Tester)

The owner asked for one plain Dashboard for the developers and testers ("push one dashboard only … no rename, no
changes, no add template … design carries the full view"). Plan and four picks agreed with him first, 10 Dec.

- **Who sees it.** `dashboardBase: ['handoff', 'tester']` in `rollout.ts`, on his word for this variant. Design keeps
  the full Dashboard and previews the base through Roles. `src/brand/dashboard/base.ts` holds `BASE` and the two lists.
- **One board.** Overview only, kept under its own key `idp.dashboard.base`, so the full Dashboard's boards in the same
  browser are untouched. Gone on the base: the tabs and New dashboard, the board's ⋮ (Rename, Duplicate, Save as
  template, Wall mode, Share, Email report, Delete), the first-visit gallery, Layouts, the theme picker and each
  widget's colour, the arrange icons, and the Classic / New switch. Customize keeps Add widgets, remove, move and
  resize, Undo, Reset and Done.
- **Placed at first** (round 2, his review the same day: "not rich enough … 4 cards at the top and the rest at the
  bottom"): four cards (Sign-ins, Blocked sign-ins, MFA coverage, Active sign-in policies); Sign-ins over time and Top
  apps by sign-ins; Apps by type; Users by status, License and Quick actions; How people sign in, Pending approvals and
  Admin activity; Recent sign-ins at the foot. Layout in `templates.ts` `BASE_OVERVIEW`; stored under
  `idp.dashboard.base-2`.
- **In Add widgets:** Identity providers, Trusted devices, MFA delivery, Sign-in success rate, When people sign in, Why
  sign-ins were blocked, Where sign-ins come from, New users, Dormant users, Locked-out users, Expiring soon, Directory.
  `withheld.ts` offers nothing else on the base, and the library shows no topic chip with nothing in it.
- **The bar:** Range and an App filter (the board's own filter: every widget that reads the week narrows to the app),
  then Live and Customize.
- **Round 3 (his review, same day):** Live is gone from the bar; Apps by type and Pending approvals moved from the board
  to Add widgets (stored under `idp.dashboard.base-3`). No widget scrolls: Users by status shows the whole rows it has room
  for, and Quick actions is two columns ("Add IdP" and "Set up MFA" carry the full name as their label). Customize keeps
  the tidy-up icons; the row's + is a small round button that shows while the pointer is over that row (`Board.tsx`
  tracks the row, since bands take no pointer); Add widgets lies over the board instead of narrowing it, and widgets
  already placed gather under "On this dashboard" at the end of the list.
- **Round 4 (same day):** the App filter is gone; Range and Customize sit at the page head's right edge, so the bar row is
  gone too. In Customize the head carries the controls (Add widgets, arrange, undo, redo, reset, Cancel, Done) and stays
  at the top on the page's solid ground (`.is-base-editing`); the glass dock is not drawn on the base ("not readable").
  Add widgets opens over a `.bx-scrim` overlay that closes it.
- **Round 5 (same day):**
  - Add widgets is now the kit `Drawer`, the console's own slider: 780 wide (the work width), over its overlay, with
    the search on top and the cards two to a row (`.bdash-wdrawer`, `Library.tsx`).
  - The three arrange icons are one named **Arrange** menu (the kit `MenuButton`): Tidy up, Group by type, Group by
    topic. Design tools name these actions rather than draw them (Linear's Display options, Notion's Group, Figma's
    Tidy up).
  - The pinned head has room above and below it, without moving the board.
  - A widget carried near the top or bottom of the window scrolls the page, faster the nearer the edge
    (`EDGE_SCROLL` in `Board.tsx`).
  - Widget revamp, base only (`BASE` picks the new layout; Design keeps the old one until the owner moves it):
    - **License:** each limit a soft card with its icon, its name over the count against the limit, and a meter.
    - **Quick actions:** each action a soft tile with its icon on a tinted square.
    - **Users by status, Apps by type, Directory:** one shared card look (`.bdw-tiles`), with an icon, the count and the
      name. Users by status leads with all users as the big number. Apps by type's three cards sit in one row, each
      ending in its share of the apps in the bar's colour.
    - Users by status is a grid, not the sideways scroll he floated, because no widget scrolls.
    - On a tile 320px or narrower, the cards and actions drop their icon squares so the words stay whole.
  - The Arrange menu options have no icons (his call).
  - Design keeps its own panel, icons, drag and widgets.
- **Users by status** is one row a state with its icon at every size.
- **New widgets** (`widgets-base.tsx`): Apps by type, Users by status, Identity providers, Trusted devices. Also in
  Design's Add widgets on his pick (`dashboardPhase1Widgets: ['design']`), placed on no Design board.
- **Quick actions on the base:** New policy (the one orange button), then Add user, Add application, Add identity
  provider, Add group, Set up MFA methods, Add zone, Add device profile, in a list that scrolls.
  Dev handoff and Tester don't have the admin pages (`adminPages: ['design']`), so Add identity provider shows there
  but does not open, and the two new list widgets have no "Identity providers" / "Trusted devices" link.
- **Close, not exact:** MFA coverage counts users with a second method, not devices; MFA delivery has delivered and
  failed, not accepted and denied; Recent sign-ins is the sign-in log, not an audit of every failure. Each is the
  nearest widget we have; say if any should be built as its own.
- **Where the numbers live** in the real product is his widget sheet's "Stored" column, kept out of this public repo.

## House rules

These are the owner's rulings, and the details are in `docs/memory/`.

- **Tokens only.** Colours, spaces and radii come from `tokens.css` / `console-theme.css` / `rebrand.css` variables. Never restate a value in a screen sheet. `--accent` is slate and `--brand` is orange.
- **One orange (brand) button per view.** Selection is never orange. Destructive triggers are neutral, and red appears only inside the confirm.
- **Numbers once.** Tabs never carry counts, and each number appears in one useful place per view.
- **12px type floor**, one pill family, no decorative dots, light mode only.
- **Copy:** sentence case everywhere, and plain IdP admin language (buttons are verbs, labels are nouns, no storytelling). Never say AI, assistant, login / log in (say sign-in / sign in), gauntlet, blast radius or rehearse. `ui-copy.test.ts` enforces part of this.
- **Motion:** animate with Motion props only. Never set a CSS `transform` on a `motion.*` element, because Motion overwrites it. Honour reduced motion.
- **Product parity** means the live console's fields, words and order, never its control types.
- **Hide, don't delete.** New A/B or preview controls are gated on `SHOWCASE`. Later phases go behind a named flag.
- **Design only by default** (19 Nov 2026).
  - The sign-in's line (`lines.ts`) decides what shows, and `rollout.ts` lists which lines see each change.
  - A new change ships with `['design']` only. That covers fixes to screens the other lines already see.
  - Adding `'handoff'` or `'tester'`, or changing anything those two lines see, waits for the owner's check.

## How the owner works

- **Research first.** Validate against primary sources and say what is verified and what is assumed. For docs, write the content only after the research is done.
- **Build my best, then he iterates.** At a fork, pick the recommended option, note it, and keep going. Ask only when a choice is irreversible or contradicts a ruling.
- **He reviews in the browser himself.** No videos, filmstrips or contact sheets as deliverables. Tell him the URL. (Competitor walkthrough films were the exception, because he asked for them.)
- **Fewer stages, faster.** Build, then one review-and-fix pass. Commit or push only when he asks.

## Artifacts

`docs/artifacts/README.md` lists every claude.ai artifact made for this work, with its link and status: the four policy walkthroughs (Entra, Okta, Duo, ours), the policy-testing research doc, the team deck and others. The artifacts belong to the old Claude account. **Six docs and the four walkthrough pages need re-sharing** with the new account (the pages link to each other by their claude.ai URLs); the README lists them. The walkthrough pages have local copies in `docs/artifacts/*-walkthrough/`. Each plays `media/<slug>.mp4` beside it (gitignored), and `local-archive/media/walkthroughs/` holds the same films under their recording names.

Test objects were left in the vendor tenants (Entra, Okta, Duo), all named "Claude test …". The owner chose to keep them, so don't delete them without asking. See `docs/memory/competitor-policy-walkthroughs.md`.

## 27 Oct 2026: the template flow, audited

Owner: "audit the whole template flow … check all endpoints where we can save as a template, and decide how it will be saved." Committed with the head change above it (Git, below); not pushed.

**How a template works.** A template is a `Scenario` in `store.scenarios`: the ones Xecurify ships (`provided`) and the ones this tenant saved. The board's gallery (`create/TemplateSheet.tsx`, from an empty board) and the Templates page (`screens/Library.tsx`) read the same list. Using one builds fresh rules narrowed to its audience (`board/apply-template.ts`) and drops a zone or device profile the tenant lacks. (The old `Template` type and `store.templates` have no reader any more; the September note that said the page "has no Use" is out of date.)

**What a saved template keeps** (`template-from-policy.ts`, the contract): the policy's rules, each with its decision and everything under it, and the policy's audience. It keeps no application, no status and no "Nothing else matched": that decision belongs to the policy the template is used on, and the card shows that policy's default under the rules. The version saved is what a builder would open (a saved draft if there is one, else the live rules); the board hands over what its canvas holds, edits included, with no saved draft under them, so the template is what the admin sees.

**Where a policy can be saved as one** (`canSaveAsTemplate`: a sign-in policy with at least one rule; never a post sign-in policy). All three share `useSaveAsTemplate` (`screens/save-template.tsx`) and the one dialog:
- the Policies list's row menu (it had it already; `Policies.tsx` keeps its own copy of the call);
- **new:** the builder's bar, a ⋯ after Save policy (`BAR_TEMPLATE`, on; shown at every builder version);
- **new:** an application's Policies tab, in the ⋯ between the switches and the red Remove.

Copy rules from a policy (2 Nov 2026; `screens/board/copy-rules.ts`, flag `COPY_RULES` in `bar-tools.ts`): a card on the empty board. Its row in the builder's ⋯ is hidden (`BAR_COPY_RULES`, off), and with Save as template on hold the ⋯ is gone. It is a one-time copy into the canvas, sign-in policies only, and nothing links the copy to its source. The team has asked for "inherit from another policy"; whether later changes should reach the copy is open with them.

New policy, the final shape (2 Nov 2026): New policy opens a centred popup that asks for the name and nothing else (`create/NewPolicyDialog.tsx`, `create/use-new-policy.tsx`; replaces 23 Sep's "Untitled draft, no dialog"). Every door uses it: both Policies tabs, an application's page, the unsaved application's page, an application's Post sign-in tab, the Applications list's Protection panel (its name page is gone), and a template's Use. A new sign-in policy opens in the builder under "Decide who gets in, and how" / "Each rule allows a sign-in, asks for a second factor, or stops it. Start with ready-made rules or your own." (no policy name: the bar shows it) on three cards (Reuse only once the tenant has a policy of its own, the Global Default alone does not count): **Use a Xecurify template**, **Reuse an existing policy**, **Start from scratch** (`board/BoardEmpty.tsx`). The rules of an existing policy are copied once; nothing links them back. Each is a gallery card: a tinted, dotted stage on top holding a picture in one shared 264×176 frame, and a footer with an icon tile, the heading and its line. The first two carry a tab cut out of the card's top-right corner, over its border, in the board's own ground ("By miniOrange" with its logo, "Your organization"); scratch has none. Pictures: a template sheet; the tenant's policy, an arrow and the new policy; an empty policy with a place for its first rule. Hover is quiet ("subtle and silent"): the stage's wash deepens, the template's header and the scratch place and plus take the colour, and reuse's rules fade into the empty places (the only Motion). No lift, no drift. Colours are their own tokens (`--start-*` in tokens.css), a retro set: terracotta for the template, faded teal for reuse, mustard ochre for scratch. Both open the Xecurify store's centred popup of cards (`create/TemplateSheet.tsx`): no rail when there is one shelf, the categories in a dropdown over a full-width grid. A policy or template is taken whole, no rule ticks.

**The store's cards** (2 Nov 2026): one card type per shelf, each with its colour and its picture. Grey at rest, the shelf's retro colour washing in on hover (`--tpl-*` in tokens.css: terracotta Quick protection, teal Device-based, ochre Risk-based, plum Compliance). In the reuse picker a tenant's policy takes the type its rules are most like (`TemplateSheet.tsx` `policyKind`: risk, device, a zone or place = Compliance, else Quick protection). The category is a tab cut out of the card's top-right corner, over the card's own border. A policy's card says "Used by" with its applications' logos (one logo with its name; several, logos only), here and in its preview. The face is a small product panel per type (`create/CardPicture.tsx`), the same for every card of that type: a "Verify it's you" code screen, a device check, a risk gauge, sign-in locations, a sign-in policy's rules. On hover the panel lifts a little and plays its use (digits arrive, checks tick, the gauge fills, rows reveal). The live rule stack is kept behind `CARD_PICTURES` in `template-phase.ts` (on). The popup's header band takes the opening card's colour (terracotta for templates, teal for reuse). At most three cards a row, fewer share it; a card wider than 600px (alone in its row) goes side by side (a container query). One full-width button, **Preview and use** (the eye and Use merged), grey on card hover and a soft orange on its own hover. It does not open a dialog: the popup's body becomes the preview (`create/TemplateDetail.tsx`, a plain fade): a full-width header (shelf, name, what it does; **Change template** and **Use this template** on the right) over the rules on the read-only canvas, every card open, each showing its outcome. Escape steps back before it closes. The slider and list looks (`board/RulePicker.tsx`) are kept behind `PICKER_LOOK` in `bar-tools.ts`. The day's other versions (a slider form, form vs builder, copy inside templates, list vs cards switches) were tried and removed on the owner's word.

**No empty policies:** a new policy is held with `Policy.provisional` (`policy-draft.ts` `newPolicy`) only while its board is open; the store drops it on any way out, and a save with a rule keeps it. A policy with no rules cannot be saved (`hasNoRules`, the Global Default excepted). The back end needs the same: no create call before the first save, and refuse a policy with no name or no rules.

**Template management is on hold** (`template-phase.ts` `TEMPLATES_MANAGED`, off): the Templates rail item, Save as template everywhere (row menu, builder ⋯, application tab) and the Your templates shelf are hidden. Admins only pick Xecurify's templates. Hidden, not deleted.
Not offered: the policy details drawer and the Groups page (they only read), and the hidden trail builder keeps its own copy.

**Fixed in the audit.**
- A saved template's card said "You · Just now" for ever: it now says the day it was saved ("You · 27 Oct 2026", `savedOn`).
- A tenant could save a template and never remove it: its card has a ⋯ with Delete template, through the shared `ConfirmDelete` (short title, the name as a Template tag, "Policies already made from it are not changed."), with Undo on the toast (`store.removeScenario`; a shipped template cannot be removed).
- The Templates page's empty state said "from its menu on the Policies page"; it now names the three places.
- A policy or template named in a popup is a tag (`PolicyFact`, `TemplateFact`), cut to one line when long.

**Left open (the owner's call).** Rename or edit a saved template (it can only be deleted and saved again). A template cannot carry its own "Nothing else matched". Saving from the Policies list or an application uses the saved draft if there is one, where the board uses the canvas: the dialog does not say which. The rail still tags Templates "In progress" outside the showcase.

## 29 Oct 2026: the template flow, phases 1, 3 and 4 (phase 2 dropped)

The owner agreed a four-phase plan for the use side of templates: one way in, templates on the application page, the path to live, then the Templates page's order. Phases 1, 4 and 3 are built, in that order, phase 2 was dropped, and phase 4 became the Xecurify store. None of it is committed. Phases 1 and 4 started in the worktree `elegant-borg-e335f9`. They were carried into `phase-4-continuation-21d396` as a patch, and phase 3 and the store were added there, so that worktree holds all of it; `elegant-borg-e335f9` is now behind it.

- **The Templates page no longer asks for a name.** Use, on a card or in the preview, makes a draft named after the template (numbered when a policy has the name), with its rules, and opens the builder, as New policy does (23 Sep: "a new file, not a form"). No toast unless rules were left out or a zone or device profile needs choosing. `NewPolicyDialog` has no caller now; the file is kept.
- **A template applied on the builder names an Untitled draft.** New policy → Use a template ends where the Templates page's Use does: "Untitled policy" becomes the template's name (`templateName` in `board/apply-template.ts`), saved straight to the policy as the bar's rename is. A name the admin typed stays. A name a template gave on this visit counts as the product's, so a second template renames again. Undo past the apply gives "Untitled policy" back and Redo the template's name (`templateNames` in `BoardBuilder`, read by `moveHistory`). Undo is shown from V1, behind the lock, so that step has no browser check yet.
- The toast tail ("1 rule left out. Choose the missing zone or device profile.") is one helper for both places (`templateGaps`).

**Phase 4, then the store (owner, 29 Oct: "start phase 4 now"; 30 Oct: "move this Xecurify template to a dedicated popup … as a store … how Figma Community works, treat it like that").** The first version of phase 4 kept both shelves on the page, with Your templates on top; the store replaced that the next day.
- **The Templates page** (`screens/Library.tsx`) lists only this tenant's own templates: those saved from a policy and those added from the store. With none, the whole page is one empty state, "No templates yet", with **Browse Xecurify templates** (the one orange button) and **Go to policies**. With some, the toolbar is search, the category filter (only when two or more categories are in use) and Browse Xecurify templates.
- **The store** (`create/TemplateStore.tsx`) is a large popup using the gallery's own sheet, band and grid (`.bmarket`): "Xecurify templates", "By miniOrange", search, categories down a rail, cards. A card's one action is **Add**, which copies the template into Your templates and then reads **Added**. The toast offers Undo, and the store stays open so several can be added. The eye opens the preview, whose action is **Add to your templates**. Use is not offered in the store: a Xecurify template reaches a policy by Add then Use on the page, or directly from the builder's gallery.
- **The copy** (`scenarioFromStore` in `template-from-policy.ts`) belongs to the tenant: it keeps the rules, audience, words and category, drops the review stamp and badge, and is dated. It remembers where it came from (`addedFrom`), which is what makes the store say Added, and its preview shows "From: Xecurify templates". Deleting it brings Add back. A later change to the shipped template does not reach it.
- **From the Figma Community, verified in Figma's help pages ("Duplicate Community files", "Guide to the file browser"):** the Community is a place apart from your Drafts, a resource page shows the file and a preview, "Open in Figma" puts a copy in your drafts, and later changes to the original do not reach the copy. **Changed on purpose:** Figma appends "(Community)" to the copy's name; ours keeps the name, because a policy made from a template takes its name, and says where it came from in the preview instead. Figma lets you duplicate a file again; ours adds once, so the shelf does not fill with repeats.
- **The builder's gallery** (`create/TemplateSheet.tsx`) keeps both shelves, for picking a template to apply. It opens on the shelf that has templates (`yoursFirst`): Your templates once the tenant has one, Xecurify's while it has none, and lists that shelf first in its rail. Before, it always opened on Xecurify's.
- **Browser check (headless, installed Chrome):** empty state; open; Add, Added and Undo; a category; a search with no match; Escape closing the preview, then the store; a template added from the empty state moves focus to the page's search on close, since the button that opened the store has gone; a second Add from the toolbar brings the category filter; preview, Use and Delete; the toast above the store; at 375px the store fills the screen, the × works and nothing scrolls sideways. No console errors.
- **Playwright's own browser is not installed for the repo's version.** Launch a rig with `channel: 'chrome'` or `'msedge'`, or run `npx playwright install`.

**Phase 3, the path to live.** The toast after a first Save policy that leaves the policy off ("{name} saved. It is off.") now carries **Turn on**.
- **What it opens.** The press asks the bar's status pill for its own Turn on, so the same Before turning on page or one-line confirm opens, with the same refusals. Nothing is written until that page's Make active (`turnOnAsk`: `BoardBuilder` → `BoardBar` → `StatusControl`).
- **When it is offered.** Only on the save that takes a draft out of draft and leaves it off, and only where the pill's menu offers Turn on (`offersTurnOnAfterSave` in `status-options.ts`, tested). A policy with no application saves as a draft, so its toast has no button. Where Monitoring is a real status (`MONITOR_MODE`, off), Monitor keeps the toast's one button, as ruled on 25 Sep.
- **Leaving the board.** Leaving the board within the toast's 6 seconds takes the toast with it, because its button needs the board's pill.
- **Browser check (own tab on :5174).** Walked Salesforce → Create new policy → Use a template → "Require MFA for everyone" → Save policy → Turn on → Before turning on → Make active, which ends Active. Leaving the board 0.6 s after the save, the toast was gone. A policy with no application gave "saved as a draft" and no button.

**Phase 2 dropped (owner, 29 Oct).** "Use a template" on an application's empty Policies tab is not built. Create new policy already lands on the empty board, whose first choice is Use a template or Start from scratch. Since phase 1, a template picked there names the draft and keeps it on the application, so a second door would only duplicate it. It would also have put a third button back in the head that 27 Oct cut to one split button. The cost is that the application page itself never says "template"; the admin meets the word one click later, on the board.

## 18-19 Nov 2026: the customizable Dashboard (`DASHBOARD_V2`)

A second Dashboard behind the head switch **Dashboard: Classic / New**. Classic (`migrate/HomeHub.tsx`) stays the default. Everything is in `src/brand/dashboard/`, and the flags are in its `phase.ts`.

**Design only.** The rollout entry `dashboardV2` (`rollout.ts`) is `['design']`, and BrandApp's `home` route reads it. Dev handoff and Tester get Classic with no switch until the owner has checked it (19 Nov: "the dashboard is for design only").

- **What it is.**
  - Several named dashboards, as line tabs, with a time range every widget follows.
  - 39 widgets in five needs (`catalog.ts`), drawn from seed data (`seed.ts`, `sources.ts`).
  - Nine starting layouts (`templates.ts`), and your own layouts via Save as template.
  - Storage is `localStorage` `idp.dashboard` v3. Older shapes are read and converted.
- **The layout model** (`layout.ts`, tested).
  - Rows, then columns in twelfths that always fill the row, then up to three stacked widgets.
  - Every widget has a minimum and maximum width and height.
  - Arrange (Tidy up, By type, By need) repacks the board.
- **Drawing** (`geometry.ts`, `Board.tsx`).
  - Every widget is placed by a transform in ONE flat layer, keyed by id, so a widget that moves never mounts again.
  - A move is a transform glide on the compositor.
  - A drag writes the lifted copy, the drop line and the tip to the page once per animation frame, with no React work.
  - Charts stretch while their tile changes size and redraw once it settles.
  - This is the owner's 19 Nov "laggy, heavy, jittery" fix. Don't bring back nested row and column markup, Motion `layout` on tiles, or CSS height transitions.
- **Customize.**
  - Bars sit in every gap: drag them, use the arrow keys, or press Enter to even out.
  - A grip in the margin moves a row or opens its menu.
  - Widgets drop beside, stacked, swapped or on a new row.
  - Customize's controls sit in a dock stuck to the foot of the window. Left to right:
    - Add widgets (soft orange);
    - Layouts (the Store icon);
    - Tidy up, Group by type and Group by need as icon buttons;
    - Undo, Redo, Reset;
    - Cancel, and Done (the one solid orange).
  - Add widgets and Layouts open popups in the template store's own classes (`Market.tsx`, create.css `.bmarket`/`.bgcard`). Each widget card's picture (`pictures.tsx`) plays its use on hover.
- **Themes** (`themes.ts`, `ThemeMenus.tsx`) are built but off (`DASHBOARD_THEMES`, owner 19 Nov: "deprioritize").
- **`sound.ts` gained `primeSound()`.** The first toast's `new AudioContext()` froze the frame it came with, so the context is now made at idle after the press that opens Customize.
- **Gaps.**
  - Data is a seeded sample.
  - Dragging a widget in from the library went away with the popup; `startNew` in `Board.tsx` is kept for it.
  - No interaction tests: the browser checks were Playwright rigs against a local server.

## 2-3 Dec 2026: the new Dashboard, rounds 1 to 3 (Design only)

The New side of the Dashboard's Classic / New switch, made ready to show outside the team. Every part has its own entry in `rollout.ts`. All 16 were Design only until 3 Dec, when the owner widened them to Dev handoff ("Yes, widen all"). Tester sees none of them.

- **One story with Sign-in activity** (`dashboardOneStory`, `dashboard/week.ts`). The board's sign-in widgets read the engine's modelled week, the one Sign-in activity lists, weighted up to a week's volume, so a number on the board is the number one click away. A blocked reason opens the page on that reason, and the page shows the weighted totals beside its sample. The seed now only gives what the engine does not model (the time-of-day shape, methods, deliveries), scaled to the engine's totals.
- **A believable week** (`oldPoliciesDecide`, `weightedWeek`). An app whose only new policy is a moved draft is still decided by its old policy, and the six spare apps are unused, so both are left out of the week (`sign-in-tests/activity.ts` `onOldPolicy`, `unused`). Each sample sign-in stands for as many as its kind really makes: office common, a Tor exit rare, outsiders a tenth (`testing/test-dock.ts` `realWeight`). The showcase reads about 9,700 sign-ins a week, 20% blocked; Workday, with no policy, is most of the rest.
- **Pictures** (`dashboardPictures`, `dashboardUseCases`; `pictures-live.tsx`). A widget card in Add widgets shows the widget itself, whole, on a quiet canvas, lifting 3px on hover. A layout card shows the layout's own first screen. The owner rejected layered collages, a ghost card and a cursor as "very busy", and a layout card showing one widget as "a widget, not a dashboard".
- **Layouts by use case** (`dashboardUseCases`, `templates.ts` `USE_CASES`). Executive summary, Threat watch, MFA rollout, Migration progress, App coverage, Joiners/movers/leavers, Contractor and partner access, Help desk, Service health and Audit evidence, beside Overview, First steps and Start blank. Each card opens a preview in the store's own detail (`LayoutPreview.tsx`), and only then Use this layout.
- **Alive** (`dashboardAlive`). A Live switch replays the engine's sample sign-ins on a beat (`live.ts`; switching off clears them, so the numbers match Sign-in activity again). Widgets wait as loading until scrolled into view, so charts draw where they can be seen. The beat itself (`arrivalsFor`) is left as a `TODO(human)` for the owner.
- **Two in one row** (`dashboardCombine`). A widget alone in its row splits into two halves, left and right, and dropping onto either half puts the carried widget beside it. It has no stack bands, because a stack band crossed on the way previewed a stack that stuck. The row menu has Join with the row below (`layout.ts` `joinRows`).
- **Round 2** (`dashboardFilter`, `dashboardTileMenu`, `dashboardMarkers`, `dashboardMoreWidgets`). Press an app, a country, a reason or a person and the board narrows to it, and the kit's removable chip clears it (`filter.ts`). A ⋯ in each widget's head offers Expand (the tile owns the dialog) and Download CSV (`widget-csv.ts`). Policy changes are dashed marks on Sign-ins over time. Four new widgets live in `widgets-more.tsx`: Identity score with its top fixes, Attack detections, Locked-out users and Sign-ins on a map. `withheld.ts` keeps them off every other line.
- **Round 3** (`dashboardWall`, `dashboardShare`, `dashboardReport`), all opened from a dashboard's ⋮.
  - Wall mode (`Wall.tsx`): full window and Live on. Its strip hides once the mouse rests, a tall board scrolls slowly, and Rotate turns through every dashboard.
  - Share (`ShareDialog.tsx`): Can view or Can edit, stored as `Board.shared`.
  - Email report (`ReportDialog.tsx`): stored as `Board.report`, with a preview of the email. The prototype sends nothing.
- **Demo readiness** (`dashboardNewFirst`, `dashboardDrills`). On Design, a visit with no Dashboard stored opens on New, with the layout gallery; a pick already made is kept. The round 2 widgets lead somewhere:
  - an attack opens the refusals it matches in Sign-in activity, searched by origin (`q`), or Authentication methods for MFA fatigue;
  - a locked-out person opens the user list searched to them (the `users` route takes a `q` that only this drill sets);
  - each Identity score fix opens its screen: Under review, the first app with no policy, or Authentication methods.

  Every Dashboard surface was swept at 1366×768, 1440×900 and 1920×1080, and with reduced motion: nothing scrolls sideways or is cut. A local demo script lives in `docs/artifacts/dashboard-demo/` (gitignored).
- **Checks.** The pane was hidden for most of this work, so drags, Live and the round 2 and 3 flows were checked with Playwright scripts against :5173 in a session scratchpad, not in `tools/rigs/`.
- **Dev handoff** has no Sign-in activity or Check access (`HIDE_CHECKS`). There, an attack that would open Sign-in activity does nothing (only MFA fatigue, which opens Authentication methods, can be pressed). A blocked reason still narrows the board, because the filter goes nowhere. Check access is withheld from every layout.
- **Not done.** Live's beat is still a placeholder, and none of these entries has reached Tester.

## 5 Dec 2026: Check access in three phases, v2 (`checkPhases`, `checkTruth`, `checkCases`, Design only)

The redo of the 4 Dec build, which the owner rejected on 5 Dec ("Phase 2 and Phase 3 are the same"). Spec: `docs/superpowers/specs/2026-12-05-check-access-phases-v2-design.md`.

- **Where it lives.** Only in the worktree `.claude/worktrees/lucid-solomon-7087a1`, on its branch `claude/lucid-solomon-7087a1`, served by its own dev server at **http://localhost:5189** (sign in on the Design line, then Access checks). The owner's :5173 serves `main`, which does not have it. **Nothing is committed**: every file below is uncommitted in that worktree, and it reaches `main` only when the owner asks.
- **The Phase switch** (`sign-in-tests/PhaseSwitch.tsx`, `check-phase.ts`, stored in `idp.check-phase`): Basics · Explore · All in, first on the Access checks bar, each segment titled Phase 1, 2 or 3. The chosen segment's thumb slides between them. A **View** switch follows it in Explore and All in (`views/ViewSwitch.tsx`), and Version shows only while Focus is drawn. What each view and lens draws is `check-view.ts` `targetOf`. The lens is kept per phase in `idp.check-lens`; the view is never stored.
- **Basics** (`views/BasicsView.tsx`): the question and its reply, then one row of four steps (Sign-in, Policies, Rule or Zone, Outcome) joined by one line; the Outcome is the larger step, with What they see under it. A step opens its detail (Classic v2's card body) in one panel under the row, one at a time, the Outcome's at landing. One way onward, Explore this sign-in. The form opens wide.
- **Explore** lands on a shelf of 12 example sign-ins in five groups: Zones, Device profiles, Device risk, People and groups, No policy (`views/CaseShelf.tsx`, `check-cases.ts`). A card's body loads the form and only its Run runs it; the card then flies into the sign-in pill (`views/PillMorph.tsx`). It answers on Focus v3, with the lenses Focus · Brief · Tree · Depth · Directions in Focus's own foot bar (`views/LensSwitch.tsx`), and adds the Zones and Devices views (`views/ZonesView.tsx`, `views/DevicesView.tsx`; distance, score and OS floor tracks in `views/tracks/`). What-ifs come from the tenant (`testing/tenant-variations.ts`) and preview before Run with ….
- **All in is hidden** (owner, 6 Dec: "remove all in, we don't continue with this"): `ALL_IN_PHASE = false` in `check-phase.ts` drops it from the switch and reads a stored 3 as Explore. Everything below is kept; flip the flag to bring it back.
- **All in** (hidden) lands on Aruna's door (`views/ArunaDoor.tsx`): her dark stage under the entrance film, four Run chips, Noticed lines (`noticed.ts`), at most two Drafts, and Leave Aruna. It answers on Aruna alone (no lens switch; `check-view.ts` ALL_IN_LENSES) and adds Everyone (`views/EveryoneView.tsx` on `WhoList.tsx` and `who-gets-in.ts`; Mark as reviewed is kept in `store.policyReviews`) and This week (`views/WeekView.tsx` on `week.ts`; its modelled numbers say Sample).
- **The Brief view** (`views/BriefView.tsx`) takes the Brief canvas's place: the question and the reply at display size, and at most two What would change it rows.
- **Truth first** (`src/brand/check-truth.ts`): a refusal by a zone's deny list reads "Denied by <zone> · Before any rule"; v2 device health is graded; a step-up rule keeps the risk score ("Score <n> · Ask for MFA", never Low, Medium or High); and a sign-in no policy covers reads "No policy covers <person> on <app>".
- **The host** (`screens/SignInTests.tsx`, `sign-in-tests/TryJourney.tsx`). A phase view draws through TryJourney's one canvas, with every prop a canvas gets (`views/phase-views.ts`, loaded when drawn). A phase change crossfades the stage; Explore carries the run over; Aruna's film plays into and out of All in, and a change made while it plays starts it again (one take per change, `filmTake`); reduced motion cuts every change. A why left open shuts beside any view or lens that draws nothing into the why panel: only Focus and the Brief view do (`phase-views.ts` `drawsWhy`). The 4 Dec build's front door, Phase 1 page, Aruna's bar, walkthrough, reader and Who panels, builder lenses, Changes panel and policy review page are retired to `local-archive/retired-2026-12-05/` (gitignored).
- **Rollout entries**, all `['design']` (`rollout.ts`): `checkPhases` (`CHECK_PHASES`: the switches, the views and the host), `checkTruth` (`CHECK_TRUTH`: the run's words) and `checkCases` (`CHECK_CASES_ON`: the case shelf, Aruna's Run chips and Drafts, and This week). With them off, Dev handoff and Tester see Access checks as it was.
- **Cut order**, if time runs short before the review (spec section 7): 1. This week and the door's Drafts; 2. the Noticed lines' animation; 3. the OS floor track; 4. the Depth lens; 5. assumeOn, which was never built and stays deferred. Nothing else is cut.
- **Tests.** `check-phase`, `check-view`, `check-cases`, `check-agree` (a case answers the same however it runs, a preview is what Run gives, every view draws something the page has), `check-truth-words` and `check-truth-off`, `device-truth` and `device-truth-off`, `check-rollout`, the views' `*-ui` tests, and pins in `sign-in-tests-ui.test.tsx`.

## 6 Dec 2026: Check access v1 panel, v2 Simulator (Design only, same worktree, uncommitted)

Owner, 6 Dec: v1 is "a basic one inside the policy builder, just a right side panel where we first add and then the same panel shows the result"; v2 is "Check access 2.0", named **Simulator**, a dedicated function that works better everywhere (Under review included). Spec: `docs/superpowers/specs/2026-12-06-check-access-v1-panel-v2-simulator.md` (local).

- **Switches hidden, kept** (`check-phase.ts`, `check-view.ts`): `ALL_IN_PHASE`, `PHASE_SWITCH` (the page reads the default phase, Explore), `VERSION_ON_PAGE` (no Classic / v3 switch; v3 is drawn) and `DEPTH_DIRECTIONS_LENSES` (lenses are Focus · Brief · Tree). All `false`; flip one to bring its piece back.
- **v1 panel** (`board/check-basic.ts` `BUILDER_CHECK_PANEL`, `CheckBasicPanel.tsx`, `CheckBasicResult.tsx`, `check-basic.css`): the builder bar's Check access (T) opens TryPanel on the right; Run swaps the form for the result in the same panel (answer, Decided by, Live/Today line, Asked for, the rule rows), with Change sign-in and Open in Simulator in the foot. A migrated draft the old policy still decides says "Old policy decides" (`OldPolicyStage`).
- **v2 Simulator**: the name comes from `names.ts` (`SIMULATOR`, `SIMULATOR_OPEN`, `SIMULATOR_DOOR`; `ACCESS_CHECKS` reads "Simulator" on Design; `ui-copy.test.ts` allows the word only through names.ts). Views are Examples · Result · Zones · Devices with captions (`check-view.ts` `SIMULATOR_VIEWS`, `ViewCaption.tsx`, `simulator.css`); a Live · Draft compare (`sim-compare.ts`) carries over from the builder. Doors say "Open in Simulator" on the app policy view, app activity, activity rows, people tabs, Users and the user drawer, and the admin widgets; the Policies bar and row menu say "Open Simulator".
- **Under review**: the moved-policy confirm adds an "Example sign-ins" fact and the review runs the examples (`review-sim.ts`, `ReviewCases.tsx`, `review-cases.css`). A moved draft with no app runs them as if on its first app: kept by the owner (6 Dec, "Keep it").
- **Rollout entries**, all `['design']`: `builderCheckPanel`, `simulatorName`, `simulatorViews`, `simulatorCompare`, `simulatorReview`, `simulatorBuilder`. Tests: `names.test.ts`, `simulator-rollout.test.ts`, `check-basic*.test.*`, `sign-in-row-truth.test.ts`.
- **Missed-rule lines, 7 Dec** (`checkMissNeeds`, `['design']`; `check-basic.ts` `missLine`): a missed rule whose fact reads like a match adds what it needs ("Network · Office network is in Corporate offices · Needs not in Corporate offices"); a rule that can't tell says "Can't tell · Network not stated" (no repeated rule number). Test: `check-basic-miss.test.ts`.
- **7 Dec rounds (all `['design']`, uncommitted, waiting on his check):**
  - `breakInLast`: Break-in attempts left the front of the canvas bar (he said "move it"); `barToolsAfterResult`: Questions, like Break-in, shows only once the run lands.
  - `signInSimulator` (names.ts): the page is **Sign-in simulator** ("what simulator?"), the verb **Simulate sign-in** replaces Check access, Policies' button **Simulate a sign-in**, doors **Open in sign-in simulator**. Other lines keep Simulator / Check access. Dashboard widget and intro film still say Check access (not touched).
  - `checkModeBar` (BoardBar `CHECK_MODE_BAR`): while the builder's test panel is open the bar holds only **Exit simulation**; Discard, Save draft, Save and publish and the ⋯ come back on close.
  - `checkPanelLook`: the builder panel's result, redone twice ("AI generic", then "can't tell the result, the preview and the rules apart"). It now uses the rule panel's own section grammar (bb__sec: brand icon, heading, inset guide line, hairlines), in the order Result -> Rules -> What X sees. Result leads with the decision in words in its tone and a 2 px tone mark; the facts are label beside value; Decided by names the rule, and its number shows only in Rules. Rules: the check is only on the deciding row, misses with the same reason share a line, and the deciding row carries Then. Deny with no policy says it once and plays a default deny page (the copy "You are not permitted to sign in..." is unverified: the console's real text says "log in"). When stale, the marks go grey and Run again closes Result.
  - `simulatorSlim` (check-view.ts `SIMULATOR_SLIM`): one starting point (form over an empty canvas; Examples no longer the landing); **Steps · Brief · Map** toggles in the page head after a run (views/ShowToggles.tsx; Steps and Brief can both be on, Steps alone by default, Brief alone centres the sentence and its "How it was decided" brings Steps back; Map is the Tree lens); Result · Examples · Zones · Devices as a small **canvas tool rail** on the right after a run (views/CanvasTools.tsx; the page tabs `simulatorTabs` are superseded); canvas bar reads Questions · Break-in attempts · Expand/Collapse all; a picked blocked sign-in closes its list; side panels lose Narrow/Widen and Copy and get the builder's drag grip (panel-grip.ts, 440 px, 380–640); InspectPanel's Edit in builder is the view's orange; Back asks "Leave the sign-in simulator?" once there is a run or a filled form, and the next visit starts fresh unless a door carried a sign-in in.
  - `treeComplete` (Map lens, TreeLayout.tsx + tree-words.ts): one card height and one wire line on the route; the root reads Sign-in over the group; each fact once; Depends draws every rule that could still decide as an equal amber branch; the no-policy card says "Not in any policy" / "No policy on this app"; a risk-decided run gets a Risk row. **Fold:** two or more not-reached rules after the deciding rule fold into one card from the first frame; two or more misses above it fold once the run lands; pressing a fold opens it. The map refits around the canvas tool rail (found by `.sim-tools`) and the side panel. Open: at 1280 px with the panel open, wide maps zoom to 0.83 (under the 12 px floor); the red wires on misses in an Allow run, Deny said twice in Depends, and raw px in tree.css are still to do.
  - Brief completion (`briefComplete`) was stopped: the Brief lens is gone on Design, and its partial files are inert there.
  - `simulatorFlow` (check-view.ts `SIMULATOR_FLOW`, on top of `simulatorSlim`; views/ResultFlow.tsx + result-flow.css): **the result is one guided flow on one canvas** (owner: "we don't need 3 different toggles at the top… loader in brief state, then expand to how it decided… steps and map… hide the brief"; then "result is the main view and the rest of 3 can be added in a sub function… one single canvas"). Supersedes, on Design, the Steps · Brief · Map head toggles (ShowToggles.tsx kept, off) and the canvas tool rail (CanvasTools.tsx kept, off).
    - **Run → loader → brief.** After Run, the brief's card sits centred on the canvas, and its sentence fills in as the engine reads: the brief's own grey blanks, with the working one in blue, so the loader is the sentence being written. Once the run lands, one control sits under it: **How it was decided**.
    - **Expand.** The card glides to the top as a headline (Motion `layout="position"`, the font size between two registered lengths) and the decision fades in under it, in **Steps**. The card's foot holds the in-place switch **Steps · Map**, then **Zones · Devices**, each shown only when this app's policy reads a zone or a device profile for the run (`zoneCheck` / `deviceCheck` `readHere`). If a new run's policy reads neither, the canvas goes back to Steps. **Hide brief** folds the sentence away and gives the canvas the room; **Show brief** brings it back. Pressing How it was decided again collapses to the brief.
    - **Behaviour.** The canvas under the card is always mounted, so a run plays and fits while the brief is read. A new sign-in (a new form) brings the brief back and keeps the decision open if it was open. A change of body replays the run (the 4 Oct rule), but the sentence stays said: it is latched per form, not per run id. Reduced motion places everything at once. Steps' own brief is off (`show` `{ steps: true, brief: false }`), and the Map has none.
    - **Examples** left the result. On the empty canvas it is a block beside **Recently blocked**, in the same grammar, so the empty canvas still holds no button (the 5 Oct ruling). It has three rows (In the office, From a Tor exit, Registered laptop), each filling the form as a blocked row does, so only Run runs. **View all** opens the example shelf, which has a **Back** (HowItWorks `examples` / `ExamplesOffer`, `hiw__pair`). Zones and Devices live only inside the result switch.
    - **The extra scroll** had two causes. (1) Focus2Layout's `roomHeld` kept the brief's headline room (~130 px) over the chain whenever its own `briefOn` was set, even with the page's `show` saying no brief. That drew an empty band over the cards and a world taller than the canvas, and it also hit `simulatorSlim`'s Steps-alone view. It now reads `show.brief` when `show` is given (only Design passes `show`). (2) Under the card, the board-run chain's own 48 / 64 px padding plus Focus2's bar room ran a three-card run 22 px past the canvas at 1280 × 800. result-flow.css trims it inside `.sim-flow` only. The canvas's top fade (`.tj-canvas::after`) is off under the card, because it washed the card's first line out on Map.
    - **Checked** at 1440 × 900 and 1280 × 800 (local-archive/qa-v2/sim-flow.cjs, screenshots in local-archive/qa-v2/sim-flow/): Kavya Menon on HRMS, Mehak Garg on HRMS (no policy), Thomas Byrne on AWS Console, and the "From a Tor exit" example. There is no scroll before a run, on the brief, on Steps or Map for a short run, or with the brief hidden, with the form panel open or shut. A scroll is left only where the content really is taller: four-rule chains (Thomas, Tor) and the example shelf.
    - **Open:** Zones and Devices still draw their own answer strip under the card (the decision said twice there). The lens choice is still stored (`idp.check-lens`), so someone who left on Map reopens on Map. The run caption ("Kavya Menon · HRMS") still stands over the card.
- **Known leftovers**: section icons are brand-tinted; the empty canvases before a run look alike; the caption shows even when no policy covers the app.

## 28 Nov 2026: the Proposed console, round 1 (`consoleProposed`, Design only)

The start of the whole-console revamp. A **Console: Today / Proposed** picker in the admin top bar flips the left rail; Today is untouched on every line.

- **Where:** `src/brand/console/`: `version.ts` (the pick and the folded sections), `phase.ts` (`CONSOLE_PICKERS`, shows in the showcase build), `proposed-nav.ts` (the tree, the hub tabs, which row lights, search entries), `ProposedRail.tsx`, `HubTabs.tsx`, `console.css`. `Shell.tsx` draws them when Proposed is on. Rollout entry `consoleProposed: ['design']`.
- **Storage:** `idp.console` ('today' | 'proposed') and `idp.consoleRail.folds` (folded section ids), both per browser.
- **The rail:** labelled sections, every page one click, no accordions: Home · Directory · Access · Libraries · Branding · Automation · Monitoring · Settings (owner's pick, option B). Sections fold; the one holding the current page always draws open. Customize sidebar is off in Proposed.
- **Hub tabs:** Home, Users, Groups, Devices, Hooks, Email and SMS, Settings (and Old policies before migration) draw a strip of page links above the page, so every page that lost its rail row stays one click away.
- **One page edit:** in Proposed, Sign-in activity's own Sign-ins / Policy changes tab updates the route so the rail follows (Sign-in activity ↔ Audit log); Today keeps its local switch.
- **Not yet (later rounds):** page titles still carry today's names in places ("Manage shared identity", "SIEM management"); Sign-in activity's back crumb still says Policies; the merged pages (Home with setup and health, one Settings, Email and SMS, Profile fields, Requests, Audit log, Hooks, Password policy into Authentication methods) are not built: rows open today's closest page.
- **Spec and plan** are local only (`docs/superpowers/`, kept out of the public repos).

## 28 Nov 2026: the Proposed console, round 2a: one home per setting (`consoleProposed`, Design only)

Settings that today live in two or three places get one home each, inside Proposed. Today is unchanged on every line.

- **One Settings page:** `console/settings/ConsoleSettingsPage.tsx`, route `{ name: 'console-settings', section?, field? }`, the Settings rail row's page. Six sections: General · Sign-in and sessions · User lifecycle · Notifications · Developer · Billing. Today's Settings fields, Admin console, Licenses, Saved cards and Custom scopes draw inside it from extracted bodies (`admin/settings-data.ts`, `AdminConsoleForm`, `LicensesBody`, a `head` prop on the cards and scopes pages; `extractions.test.tsx` pins Today's markup). One draft across sections, one save bar and one toast ("Settings saved.") for every section. Review & save lists each change before and after: the tenant settings under the section that draws them, the Admin console's under its own two groups, Console identity and Defaults for admins. A row moving to another home carried a tag (`placement.ts`); round 2b removed those rows and their tags once the settings had arrived at their new homes.
  - **One leave guard.** The page's guard is `PageGuard`. Embedded there (an `embedded` prop), the Custom scopes and Saved cards sliders guard only while open and hand the guard back when they shut (`LeaveGuardHost` and `active` in `leave-guard.tsx`), so leaving with changes asks after Developer or Billing too. Today's pages pass nothing and keep their behaviour.
  - **One orange button.** Embedded, Add scope, Add card and Make payment are secondary; the save bar holds the orange. Today's pages keep theirs.
  - **Moving between sections never asks.** A Ctrl+K result for another section of the page open now moves the page and keeps the draft (`staysOnSettingsPage` in `arrive.ts`, used by `go` in `store.tsx`). Opening the page afresh from the rail or the gear still asks, as every other move does.
- **Authentication methods, Proposed:** four tabs, Methods · Recovery · General settings · Password. General settings holds the two-step settings (additional admins, mobile issuer, device profile expiry as one value, 90 days), Require setup at first sign-in and Passkey sign-in (`auth-store.ts`). Password copies the live Password Policy page's fields, words and order (complexity, similarity, history, locked-account options, change after an admin reset) in sentence case, "sign-in" for "login" (`password-store.ts`; the reason replaces the hint under the field). Its Password reset section also holds Today's four options under recovery by email (reset link or OTP, to the registered or the alternate email), in Today's words and order, shown while recovery by email is on and seeded from Today's values. The Proposed Settings page does not draw them. A tab switch with changes asks first. So does the Console switch on this page, since a flip swaps the General settings tab and adds or drops Password; a tab the console no longer offers falls back to Methods.
- **Ctrl+K finds each setting:** a new `setting` hit kind, built from the pages' exported field lists (`settings-catalogue.ts`, with keywords for common words such as "timeout" and "2fa"). The Admin console's fields are found one by one under the form's own labels (Environment, Label, Colour, Defaults reach and each default, such as Time zone and Rows per page; `CONSOLE_FIELDS` in `screens/console-draft.ts`). Label and Colour show only for some environments, so a hit while hidden lands on the Admin console block. Licenses, Saved cards and Custom scopes are found as settings, and the Admin console page is listed once under Pages, so no place is listed twice. A pick opens the home at its section or tab, opens a method family's drawer when the setting lives there (the first family in `FAMILIES` that holds it), and focuses the control once per navigation (`arrive.ts` `firstFocus`, whose teardown hands the turn back during React StrictMode's dev rehearsal, so a drawer torn down and rebuilt there still ends on the field): coming back to that section or tab later leaves focus alone. Picking the same hit again re-focuses it. Rows carry `data-setting` only on the lines that see Proposed (`SEARCH_TARGETS` in `setting-field.tsx`, `auth-general-settings.tsx` and `OrganisationPages.tsx`).
- **The rail before migration:** Old policies' Password policy tab opens Authentication methods' Password tab, and only that route (`{ name: 'methods', tab: 'password' }`, a Ctrl+K hit on that tab included) lights Old policies, with Password policy as its tab. Every other Authentication methods screen lights its own row (`sameScreen` in `proposed-nav.ts`).
- **Values** live for the session, in memory, like Today's settings: a reload returns to the seed. No new storage keys.
- **Not yet:** round 2c (an admin-only account page).

## 29 Nov 2026: the Proposed console, round 2b: sign-in pages, one sender, one dashboard header (`consoleProposed`, Design only)

Registration moves onto each sign-in page. The email sender and the end-user dashboard header each get one tenant default that a sign-in page may override. Today is unchanged on every line.

- **Quick wins first (from the metrics, research E2):**
  - The Proposed rail folds Automation and Libraries by default (`DEFAULT_FOLDS`, `console/version.ts`). This applies only when nothing is stored, and a stored choice wins.
  - Sign-in pages, Sign-in activity and Zones carry search keywords (`PAGE_KEYWORDS`, `proposed-nav.ts`), so "logo", "denied", "blocked", "why" and "country" find them.
- **Sign-in pages (the brand editor, `admin/branding-page.tsx`), Proposed:**
  - Tabs: Theme · Labels · Registration · Domains · Endpoints · Settings.
  - Registration holds Allow users to register, Show IdPs based on user groups, and Today's 10 onboarding options in Today's words and order.
  - Settings → Email options and Labels → User dashboard header text offer "Use the default …" or "Use own …" on every page but the default one. The default page shows the default read-only, with a link to where it is set.
  - One draft per page covers the brand and its Proposed values (`console/sign-in-pages/stores.ts`, in memory). A new page copies the default page's registration once.
- **Email and SMS:**
  - Providers has a Default sender section above the gateway choice, used whichever gateway is picked. The custom primary server no longer asks for a sender; the secondary keeps its own.
  - Each email template's From shows which sender applies. A customized template may set its own From name. Order: template, then page, then default.
- **End-user dashboard:**
  - "Look and feel" (Modern / Classic) moves here.
  - The page's Heading is the default header text, so the brand's separate Cloud apps header became the page override and the setting exists once.
  - The preview has a sign-in page picker.
  - The page gains a leave guard in Proposed only, and Cancel resets the look too.
- **Settings (2a)** loses its "Moving to …" rows: onboarding, Show IdPs based on user groups, and the look have arrived.
- **Ctrl+K** opens each moved field at its new home with the field focused: Sign-in pages · Registration, Email and SMS · Providers, End-user dashboard.
  - A hit into the page already open keeps its unsaved draft: the sign-in page switches tab in place, Custom providers opens its Email tab for the default sender, the End-user dashboard moves to the field. The guard owner declares what it can absorb: `LeaveGuardOptions.keeps` (the predicates in `console/sign-in-pages/brand-arrival.ts`), `keepsWithoutAsking` in `store.go`, which never keeps a move `go` would remount the screen for.
  - A hit to another page asks first, as before.
- **The Console switch** asks first on Sign-in pages, Custom providers and the End-user dashboard too, since a flip there changes what the page's draft covers (`console/flip-asks.ts`); after the flip the draft starts again from what is saved. A tab that console does not offer falls back to Theme.
- **The IdP page's group-mapping note** points to the sign-in page's Registration tab in Proposed.
- **Product change for developers:** live keeps onboarding tenant-wide, so per-page onboarding needs back-end support. With one sign-in page, nothing changes for a tenant.
- **Spec and plan** are local only (`docs/superpowers/`).

## Git

- `main` is the line of work. The old worktree branches (`claude/*`, the dated `2026-09-*` branches) are kept as archive backups. Don't merge them.
- **6 Oct 2026.** `main` was fast-forwarded to **306f64e** ("Specs: denial reasons, the troubleshooting plan, the Check access details panel"), on top of **5575ce7** ("Access checks, 3-6 Oct 2026: Focus and Classic v2, denial troubleshooting, the details panel") and 38dfd7e (2 Oct). The day's branch is `2026-10-06-check-access-troubleshooting`, at the same commit. Both were pushed to `origin` the same day with his OK (bolder1, then switched back), and Vercel production built 306f64e. The Why panel in Focus, the five Check access fixes and this handoff follow as the next commit on the same day branch.
- **Saved on a branch, not lost.** The main checkout's old reason-line draft was archived on `archive/2026-10-06-main-reason-line-draft` (00b4fff) and cleared. It is a backup, not a line of work.
- **12 Oct 2026.** One commit on the day branch `2026-10-12-applications-users-groups` carries the 7 to 9 Oct work (brought in from `keen-goldwasser-ce39db`), the 9 Oct condition menu and the 10 Oct Applications, Users, Groups and sounds build, with this handoff. `main` was fast-forwarded to it and both were pushed to `origin` on the owner's word. It is one commit, not one per day, because the days were never committed separately and their snapshots do not build on their own. Local backups of `src/` from before the 10 Oct build and before the merge are in `local-archive/snapshots/`.
- **27 Oct 2026.** One commit on the day branch `2026-10-27-replace-popups-app-transfer` carries the 24 to 26 Oct work that had sat uncommitted in `unruffled-haslett-aca2da`: Replace as the live swap (option A, `replace-dialog.tsx`), Edit, Duplicate and Replace as popups (`FORK_IN_POPUP`, `REPLACE_IN_POPUP`), the applications field as chips with search (`app-tokens.ts`, `app-transfer.tsx`, `FOLD_IN_USE`), Push and Magic link options on the rule, and toasts that wait under the pointer. `main` was fast-forwarded to it and both were pushed to `origin` on the owner's word, after the six local branches that were missing on origin (`claude/build-yesterdays-changes-a69336`, `claude/confident-matsumoto-ed6530`, `claude/continue-previous-task-74fe0a`, `claude/dark-mode-fix`, `claude/review-test-latest-45f5b9`, `claude/run-current-build-7ec8ab`). The gate before the commit: tsc 0 errors, oxlint 27 warnings, vitest all pass (a full run timed out on ten tests under load; the six files they sit in pass alone), `tsc -b` and `vite build` clean. The other dirty worktrees (`dark-mode-fix` 118, `keen-goldwasser-ce39db` 92, `classic-mode-v2-551abb` 6, okta 1) hold nothing `main` lacks, bar 21 lines of dark-mode CSS in `dark-mode-fix` that the owner ruled to leave (23 Oct, light mode only), and were not committed.
- **27 Oct 2026, later: one commit on top of 2aae447, not pushed.** Made in the worktree `elastic-hertz-8863ca` on `claude/run-current-build-7ec8ab`, then `main` was fast-forwarded to it locally on the owner's word ("don't push"); `origin/main` is still 2aae447, so Vercel does not have it. It holds, in this order: the app head as one split button, the policy and template tags in popups, the popup ring fix, the check rows in the rule panel, and Save as template from the builder's bar and an application's tab with the template audit (section above). The three head buttons became one split button (`HEAD_SPLIT_EDIT`): Edit for this app, with a row that says who the change reaches ("Edit for all 3 apps on this policy", "both" when there are two) and Replace policy in its menu, Replace on hold (`HEAD_REPLACE_ON_HOLD`, the kit's menu rows gained a `pill`). Two changes rode with it. **A policy named in a popup is a tag** — the shield, the word Policy, then its name (`PolicyFact`/`PolicyFacts` in `app-facts.tsx`, `.bx-confirm__fact--policy`) — in the shared-policy, Replace, Remove, unlink, turn-off and status popups and the Applications dialog, so a long name wraps inside the tag and not into the sentence; use it wherever a popup says a policy. **The popup header ring was drawn as a quarter arc** on the info, success and error marks: `tone-mark.tsx` offset the dash (`pathOffset`), which shows one quarter of a full-length stroke; the ring is now turned a quarter back with a plain SVG `transform` on a group, and ends whole. See the two flag rows above.- The `okta-device-policy-walkthrough-cea5b7` tree's 6 Oct fixes are in `main` (ebb547f and later); it differs only by its local `.claude/launch.json` :5181 config.
- Remotes:
  - `origin` = github.com/bolder1/idp-policy-engine. Vercel production (https://idp-policy-engine-zrhl.vercel.app) follows `origin/main`. Last pushed 27 Oct (`main` and `2026-10-27-replace-popups-app-transfer`). Pushing needs the `bolder1` account; check `gh auth status` for which account is active before a push.
  - `origin` (bolder1) is the only repo to manage (owner, 6 Oct 2026). The `creator` remote is not kept up to date and is not pushed to.
- Worktrees on disk (`git worktree list`): `okta-device-policy-walkthrough-cea5b7` (above), `sweet-blackwell-b5bb79` (at 306f64e on `claude/created-videos-list-eefb36`), `classic-mode-v2-551abb` (38dfd7e), `charming-banach-5e7569` and `unruffled-haslett-aca2da` (both e76b901), and `keen-goldwasser-ce39db` (at 90828b2 on `claude/background-tasks-account-switch-3e5f28`, with its own uncommitted copy of the 7 to 9 Oct work, which `main` supersedes). Before removing ANY worktree: `git -C <tree> status`, and check that no session or dev server is working in it. A clean status at an earlier survey is not enough.
- **Both remotes are public** (`gh repo view`, 1 Oct). So the internal material is **local only — on this disk, never in git** (owner's choice, 1 Oct 2026): `docs/memory/`, `docs/research/`, `docs/artifacts/` and `tools/rigs/walkthroughs/` are in `.gitignore`. They hold tenant identifiers (the Okta integrator org and its admin URL, the Entra test user, a miniOrange test address, the Vercel project and team ids) and internal material (the manager's scenario sheet, the audits, the team deck, the memory notes). Everything else in the repo carries none of these; there are no passwords, tokens or cookies anywhere. Back the four folders up yourself if this disk is ever replaced.
- **25 Nov 2026: branches cleaned up (owner's OK).** GitHub keeps only `main`. Every old dated branch is now a tag `day/YYYY-MM-DD-<topic>` (27 of them) at the same commit. The snapshots `main` never took are `archive/…` tags (7 pushed, plus `archive/2026-11-25-designer-empty-state-setup`, which is local only). 76 GitHub branches and 29 local ones were deleted after a check that each tip was in `main` or a tag.
- The routine from 25 Nov: work on `main` and commit each finished change. When the owner says push, push `main` and tag the day `day/YYYY-MM-DD-<topic>` (push the tag too). Delete a worktree branch once its work is in `main`. Don't make day branches any more.
- **19 Nov 2026.** Two commits carry the 18-19 Nov Dashboard (section above), built in the worktree `suspicious-cray-61588b` on `claude/suspicious-cray-61588b`.
  - The first sits on top of 8a25ebd (sign-in by line), which had committed an older copy of `src/brand/dashboard/` from the main checkout. It replaces that copy with the latest and drops the @dnd-kit packages that came with it; nothing uses them.
  - The second makes the Dashboard Design only (`dashboardV2`) and writes the Design-only rule into CLAUDE.md and House rules. Until it, the switch to the older copy showed on every line.
  - The day branch is `2026-11-19-dashboard-flat-board-dock`.

## Known gaps

- No interaction tests for the board or the Access checks canvas. The browser check is the only proof.
- 17 files still import deprecated lucide aliases (AlertTriangle, HelpCircle, MoreHorizontal …). They draw the same glyph, so this is hygiene only.
- The manager's scenario sheet (22 Sep) still has no answer for #10 (admin-dashboard step-up), #13 to #15 (UEM posture, registration quarantine, UEM providers), or #16 (plain-English authoring, built as Describe it but hidden).
- Access checks, as of 6 Oct 2026:
  - The zone, device, risk and hook views in the details panel do not read the sign-in: they show the object, not which entry matched or failed.
  - Nothing says why each *other* policy on the application did not apply, only that it did not decide.
  - Rows in Sign-in activity cannot open the details panel; they open in place and into Access checks.
  - The builder's Check access has no details panel and no Why in Focus (it draws the column).
  - There is no showcase hook, so a hook condition cannot be tested in the showcase tenant.
  - The change log records policies only: not zones, device profiles, risk profiles or hooks, and not full snapshots, so there is no "in place on a date" evidence view.
  - Not built: alerts when refusals jump after a change; more reasons (no method enrolled, account off) because the evaluator does not read that state; a tenant default-contact setting (`TENANT_DENY_CONTACT` in `data.ts` is one constant); real remediation links.
  - Sign-in activity is a modelled sample, not a log.
  - The 6 Oct fixes are proven by tests and, for Why in Focus, a browser check in the owner's :5181 tab; the rest of the 6 Oct fixes have not had a full browser pass.
- The public Vercel showcase builds `origin/main`, so it shows whatever was last pushed (see Git).
- **Preview link (15 Dec 2026).** https://idp-policy-preview.vercel.app is a second Vercel project with no GitHub link. `npm run preview:vercel` (`tools/rigs/preview/deploy.mjs`) builds the main checkout as localhost runs it, uncommitted work included, and deploys it with the Vercel CLI; its `/version.json` names the commit. The deploy folder and its project link are `local-archive/idp-policy-preview` (gitignored). The CLI needs `NODE_OPTIONS=--use-system-ca` on this machine, because the network re-signs HTTPS with a certificate only the Windows store trusts; the script sets it. The live link moves only on the owner's push, with his picks of changes and lines (CLAUDE.md, Two links).
