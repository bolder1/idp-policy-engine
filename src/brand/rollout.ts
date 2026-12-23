import { LINE, type Line } from './lines'

/* -----------------------------------------------------------------------------
   ROLLOUT: which line sees which change (owner, 19 Nov 2026: "might not need multiple GitHub and Vercel ... based on
   login we can showcase ... push things in a subtle way").

   One repo, one deploy. The sign-in picks the line (lines.ts); this table decides what each line sees. A change ships
   to main with ['design'] only, so it is live but only the owner sees it. When he approves it, add 'handoff' and/or
   'tester' to its entry and push once. Taking a change back is removing a line, nothing else.

   Entries are named for the change, newest last. A change every line has had for a while can leave the table: drop
   the entry and its `shows()` calls.
   -------------------------------------------------------------------------- */

const ALL: readonly Line[] = ['design', 'handoff', 'tester']

export const ROLLOUT = {
  /** Authentication methods → General settings: Users row hidden, Mobile issuer name added (19 Nov). */
  mobileIssuer: ALL,
  /** Rail items with no page are locked (19 Nov). Design keeps every row open. */
  railLock: ['handoff', 'tester'],
  /** The customizable Dashboard and its Classic / New switch (18-19 Nov, dashboard/phase.ts). Design only on
   *  19 Nov ("the dashboard is for design only"); every line after the owner's check on 20 Nov; back to Design only
   *  on 26 Nov (owner: "hide the new dashboard from dev handoff and tester"). Those lines get Classic (HomeHub).
   *  Design and Dev handoff on 2 Dec, with its Classic / New switch (owner: "move the toggle in dev mode as well …
   *  inside the dashboard we have a classic and a new, add that toggle and move the dashboard part to dev"). Tester
   *  keeps Classic. Every line on 2 Dec, Tester included (owner's picks). */
  dashboardV2: ALL,
  /** Phase 1 base Dashboard for the developers and testers (owner, 10 Dec 2026: "for the developers' role, phase 1:
   *  push one dashboard only … no rename, no changes, no add template … design carries the full view, but developers
   *  and testers see this base variant"). One board, Overview, with his five default widgets placed and his eight in
   *  Add widgets; no tabs, ⋮, Layouts, themes or Classic / New switch. dashboard/base.ts. Dev handoff and Tester on his
   *  word for this variant (10 Dec); Design keeps the full Dashboard and previews this through Roles. */
  dashboardBase: ['handoff', 'tester'],
  /** The four widgets the base brought (10 Dec): Apps by type, Users by status, Identity providers, Trusted devices.
   *  In Design's Add widgets too, on the owner's pick ("Also in Design's library"); placed on no Design board.
   *  The base lines get them through dashboardBase. dashboard/widgets-base.tsx.  Every line on the owner's pick, 11 Dec 2026. */
  dashboardPhase1Widgets: ALL,
  /** The team's three widgets (owner, 15 Dec 2026: "Service health (for on-premise), Most logged in users, Suspicious
   *  login activity monitoring … add this inside the first draft first and also add it in the main dashboard that we have in
   *  design"): placed on the phase 1 base's board, above Recent sign-ins, and in Design's Add widgets on no board (his
   *  picks, same day). Every line on his word, since the base is only Dev handoff's and Tester's. dashboard/widgets-ops.tsx. */
  dashboardOpsWidgets: ALL,
  /** All Policies → More filters, its one chip and its button (19 Nov: 25b0bd7, 7c29103, c76c28a). Pushed to every
   *  line before the Design-only rule; taken back to Design on the owner's word ("Move to Design only"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  moreFilters: ALL,
  /** All Policies' bar on one line: its buttons drop to icons as it narrows (19 Nov). Every line on the owner's
   *  check (20 Nov). */
  oneLineBar: ALL,
  /** The top bar's Search, theme switch and sound switch (20 Nov). Tester never had them; the owner took them off
   *  Dev handoff ("Search, dark theme, sound, hide this from dev"). Where they are hidden the page is light and silent. Back to Design only in the owner's 9 Dec review of the day's push. */
  topBarTools: ['design'],
  /** Policies → Risk signal profile and External Hooks in the rail (20 Nov). Tester never had them (tester.ts
   *  TESTER_WITHHELD); the owner took them off Dev handoff ("hide these 2 from dev as well"). Back to Design only in the owner's 9 Dec review of the day's push. */
  riskAndHooks: ['design'],
  /** Apps in the rail is locked, like an item with no page (20 Nov). A lock, so it lists the lines that GET it, as
   *  railLock does: Tester only (owner: "lock this for tester as of now"). Its Dashboard shortcut goes with it. */
  lockApps: ['tester'],
  /** The account menu names the line's role (Designer, Developer, Tester) with the sign-in's email, and shows the
   *  line's own 3D badge (20 Nov, role-avatar.tsx). Every line, on the owner's word ("for all 3"). */
  roleIdentity: ALL,
  /** Templates drawn with a bookmark, and called templates again rather than favorites (20 Nov, owner: "change icon of
   *  templates to bookmark icon, change favorites text to templates"). Every line, on the owner's word ("push all 3
   *  changes to all 3 roles, these are global changes"). */
  templateBookmark: ALL,
  /** Authentication methods → General settings: a Device profile expiry field, a number of days (20 Nov). Every line, as above. */
  deviceProfileExpiry: ALL,
  /** All Policies and Post sign-in tables: every policy name one width, cut with an ellipsis (full name on hover), and
   *  fixed columns so they sit in the same place on every tab (20 Nov). Every line, as above. */
  policyNameFit: ALL,
  /** The empty tenant, from `npm run dev:empty` or the profile menu's Show / Hide empty states (20 and 23 Nov, empty-tenant.ts): every page's
   *  empty state. A review tool, not product (owner: "will remove it eventually"). Back to Design only in the owner's 9 Dec review of the day's push. */
  emptyTenant: ['design'],
  /** Every page-level empty state drawn like Zones and Device profiles (20 Nov, empty-art.tsx). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  emptyArt: ALL,
  /** An application's Policies tab with no policy and no Global Default to show draws the page empty state (drawing,
   *  "No policy on <app>", Create new policy orange + Add existing policy), not a heading over a blank page (26 Nov,
   *  app-policy-view.tsx `AppNoPolicyView`). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  appPoliciesEmpty: ALL,
  /** Authentication methods: Make default on all seven methods the live console's default list names (OTP over SMS,
   *  Email, Alternate Email, Display Token, SMS Link, Email Link, OTP over SMS and Email), whatever their SMS balance
   *  (20 Nov, auth-panel.ts `LIVE_DEFAULT_METHODS`). Every line, on the owner's word ("push this directly to all 3"). */
  allDefaults: ALL,
  /** Mark as template on every draft: a never-published policy, an unsaved one on the canvas, even with no rule yet
   *  (20 Nov, owner: "draft policy should also be saved as template"). Migrated drafts in review stay without it.
   *  Every line after the owner's check (20 Nov). */
  draftTemplates: ALL,
  /** "Your templates" is called "My templates" (20 Nov). Every line after the owner's check. */
  myTemplates: ALL,
  /** Leaving a canvas that holds no rule asks first: No rule added, Discard or Continue (20 Nov). Every line after
   *  the owner's check. */
  noRuleAlert: ALL,
  /** The start chooser ("How should this policy start?") has Back and the name in its bar, nothing else; Save draft,
   *  Save policy and the ⋯ menu come once a path is picked (20 Nov). Every line after the owner's check. */
  emptyStartBar: ALL,
  /** Dashboard Customize: a drop previews live (the board makes room before the widget is let go), a refused drop or a
   *  locked bar says why, and the colour themes and a dark board are back (20 Nov). Every line, with the Dashboard. */
  dashboardGrid: ALL,
  /** Dashboard audit fixes (22 Nov): the dark board no longer shifts the page when it turns on, Customize's row tools
   *  stay in reach below 1120px instead of slipping under the rail, and initials on the board meet the 12px floor.
   *  Design only until the owner has checked it. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  dashboardPolish: ALL,
  /** The widget picked up in Customize stays dark on the night board (26 Nov, owner: "when I pick any widget it turns
   *  into white in dark mode"). The lifted copy and its name chip open outside the page, so they take the night tokens
   *  from the document mark. Design only until the owner has checked it. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  dashboardNightLift: ALL,
  /** Dashboard interface review, the four HIGH findings (25 Nov): a visible focus ring on every board control, the
   *  full text of a cut-off row or label on hover and to screen readers, words beside colour-only states, and the
   *  row menu and remove button kept when the board stacks at narrow widths. Then the MEDIUM ones: Add widgets is
   *  neutral (Done is the dock's one orange), warning amber and sky/teal series 3:1 on white, Cancel offers Undo, the
   *  widget and layout popups hold focus, Customize tags' reasons reach screen readers, the row-layout picker is
   *  pressed buttons, and the two sentences explaining Customize are gone. Design only until the owner checks. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  dashboardA11y: ALL,
  /** Deny in the policy builder carries the live console's email alerts: send to administrators and end users, the
   *  administrator address, and the four events, above the Deny message (23 Nov). Every line, on the owner's word
   *  ("change this globally ... update all 3 roles"). */
  denyAlerts: ALL,
  /** Every table pages: one footer (pager.tsx) with Rows per page, the range and page numbers, stuck to the bottom of
   *  the window (23 Nov, owner: "add pagination ... globally for all the tabs and tables ... static at the bottom").
   *  The fit-to-window lists take rows per page too. Every line on the owner's word (23 Nov: "pagination for all 3"). */
  pagination: ALL,
  /** Sign-in activity and Check access, every way in: the All Policies bar, the rail and search, Home and Dashboard
   *  shortcuts, the app page's links, the user drawer and the builder (tester.ts `CHECKS_WITHHELD`). Taken off Dev
   *  handoff on the owner's word (23 Nov: "For dev hide sign-in activity and hide check access completely"). Tester
   *  withholds them on its own (TESTER) unless `testerChecks` says otherwise, so this entry only decides Dev handoff.
   * Back to Design only in the owner's 9 Dec review of the day's push. */
  activityAndChecks: ['design'],
  /** The tester build stops withholding Check access and Sign-in activity (tester.ts `TESTER_CHECKS`): the owner, 9 Dec
   *  2026, "let the dev and tester experience this". Post sign-in, Risk signal profile and External hooks stay out of
   *  the tester build. Back to Design only in the owner's 9 Dec review of the day's push. */
  testerChecks: ['design'],
  /** 9 Dec 2026, owner, on the New device profile wizard: "70 for the left side… for both trusted devices and device
   *  health"; the Checks list "the same UI as we have in trusted device… one for attribute, one for requirement, utilize
   *  the space wisely… make both profile making experiences feel similar"; and the nested "App must be recognized by
   *  Google Play" "not clear". The form takes 70% and the note 30%; the checks are the signals' own row (tick, icon,
   *  name, who reports it) with the requirement at the end; every check is its own row, and ticking one that needs
   *  another ticks that one too. screens/device-profile-wizard.tsx, device-health-v2-checks.tsx, device-profile-wizard.css. Every line on the owner's word (9 Dec push). */
  profilesAlike: ALL,
  /** 9 Dec 2026, owner, on a profile's own page (trusted device and device health): not 70/30 ("it doesn't fit for both
   *  of them"); "make things as consistent as you can for both… all the list items are important, so prioritize that".
   *  Then "why not use the same as we have in create… same to same": the wizard's own grid (`.bdpw__cols.is-wide`), the
   *  form or list 70% and filling it, the note 30%. One column where `.bz7__cols` folds. screens/DeviceFingerprintV2.tsx, device-fingerprint-v2.css. Every
   *  line on the owner's word. */
  profilePagesFit: ALL,
  /** 9 Dec 2026, owner, on a device health check list: the OS version check's icon "generic based on os version", and
   *  the OS's own logo "here" in its version dropdown. The row shows a phone (Android, iOS), a monitor (Windows) or a
   *  laptop (macOS); the version picker shows the OS logo before the release. screens/device-health-v2-checks.tsx,
   *  device-profile-parts.tsx. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  osMarkInPicker: ALL,
  /** 9 Dec 2026, owner, on the two profile pages: the trusted device's Signals as they were ("change it to the old way"),
   *  and the health page's Checks "the same": "I'm talking about the add and remove things… those should be in both
   *  details parts". A health profile lists the checks it holds, Add checks opens the drawer with its platform's checks,
   *  and each row has its Remove, as a trusted device's Signals do. Supersedes the ticked list of `healthProfilePage` on
   *  this line. screens/DeviceFingerprintV2.tsx. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  healthAddRemove: ALL,
  /** 9 Dec 2026, owner, on a health profile's checks and its Edit checks drawer, all one shield: "why change icons… we
   *  don't have category here, so [they] can have different icons". Each check wears the glyph its ticked list gave it:
   *  root and jailbreak a crossed shield, emulator a phone and screen, debugger a bug, screen lock a lock, biometrics a
   *  fingerprint (a face on an iPhone), attestation a badge or package, OS version the platform's device.
   *  screens/device-profile-parts.tsx `CheckMark`. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  healthCheckIcons: ALL,
  /** 10 Dec 2026, owner, on a Windows health profile holding its one check (OS version): "here we don't want this add
   *  [and] remove, cause we have one only". A health profile shows no Add checks once its platform has nothing left to
   *  add, and no Remove on its last check (an empty health profile cannot be saved). screens/device-profile-parts.tsx
   *  `ChosenList`. Every line on the owner's pick, 10 Dec 2026 evening. */
  healthFixedChecks: ALL,
  /** 10 Dec 2026, owner, on a version floor's "≥": "add the label as well". The mark says its words on hover: That
   *  version or newer. screens/device-profile-parts.tsx. Every line on the owner's pick, 10 Dec 2026 evening. */
  geLabel: ALL,
  /** 10 Dec 2026, owner, on a health profile's checks with a set answer (rooted, emulator, debugger): "change this like
   *  trusted device, since we have some locked options… things should be consistent". The answer is a dimmed field and the
   *  lock stands at the row's end, in the list's lock column, as a trusted device's always-on signal does.
   *  screens/device-health-v2-checks.tsx, device-profile-wizard.tsx `InlineRow`. Every line on the owner's pick, 10 Dec 2026 evening. */
  healthLockLook: ALL,
  /** 10 Dec 2026, owner, on Test sign-in's run: "instead of using the heading to show which rule is testing, add this to
   *  the Test mode button… and make the top head static and one line". The Test mode tag says what the run is doing
   *  (Starting, Reading rule 4, Rule 4 decided); the canvas's head is the sign-in, one line, unchanging.
   *  screens/board/run-line.ts, BoardCheckRun.tsx, BoardBuilder.tsx. Every line on the owner's pick, 10 Dec 2026 evening. */
  runInTestFlag: ALL,
  /** 10 Dec 2026, owner, after the 20-rule policy built to test Test sign-in: "add that stress rule permanently inside the
   *  table". Seeded as a draft on Trello and BambooHR, with the data sweep (it names the sweep's zones and profiles).
   *  stress-seed.ts, showcase-seed.ts. Every line on the owner's pick, 10 Dec 2026 evening. */
  stressSeed: ALL,
  /** 10 Dec 2026, owner, on Test sign-in's From zones list: "here can add icons". Each zone has an icon for what it
   *  holds (addresses, countries, cities, or both). screens/sign-in-tests/try-cond-direct.tsx `zoneIconOf`. Every line on the owner's pick, 10 Dec 2026 evening. */
  zoneSourceIcons: ALL,
  /** 10 Dec 2026, owner, on Additional conditions' empty state: "add a note… the run is still possible, these are for a
   *  more defined answer". screens/sign-in-tests/try-cond-direct.tsx. Every line on the owner's pick, 10 Dec 2026 evening. */
  runWithoutConds: ALL,
  /** 10 Dec 2026, owner, on Test sign-in's Network: "you can add pills inside it, multiple… remove From IP address from
   *  the list and make it multiselect like zones as well". Several IP addresses and places; Run tests each pairing, the
   *  canvas plays the first and the result lists each, to open. screens/board/use-basic-form.ts `pairingsOf`,
   *  BoardCheck.tsx, sign-in-tests/try-cond-direct.tsx. Every line on the owner's pick, 10 Dec 2026 evening. */
  multiNetwork: ALL,
  /** 10 Dec 2026, owner, on From zones: "while selecting something inside it's still same, can't tell is it selected or
   *  not". The button says what is picked and is tinted while it is. sign-in-tests/try-cond-direct.tsx `SourcePick`. Every line on the owner's pick, 10 Dec 2026 evening. */
  sourcePicked: ALL,
  /** 10 Dec 2026, owner, on the Test mode tag: "why don't make the whole background blue, half gray looks weird".
   *  screens/board/BoardBuilder.tsx, board.css `.is-allblue`. Every line on the owner's pick, 10 Dec 2026 evening. */
  testFlagBlue: ALL,
  /** 10 Dec 2026, owner, on the run-without-conditions note: "make this a common note in a smart way for the whole
   *  form, not part of additional conditions", and on the section's pin: "change the icon". One note at the form's top,
   *  its words following what the form states; Additional conditions wears a sliders mark. sign-in-tests/TryPanel.tsx. Every line on the owner's pick, 10 Dec 2026 evening. */
  formNote: ALL,
  /** 10 Dec 2026, owner, on Play sign-in: "add something else for this button, something different from the test sign
   *  in". board/CheckBasicResult.tsx `PreviewBanner`, check-on-board.css. Every line on the owner's pick, 10 Dec 2026 evening. */
  playOwnLook: ALL,
  /** 9 Dec 2026, owner: "just like while hover we can see the whole zones beautifully, create the same for device health
   *  and trusted device while hover in the left cards". A device profile condition's peek is the zone peek's accordion: one
   *  fold per profile, its platform logo and name in the head, its checks with their icons and values inside, the risk
   *  under them, and Before this rule after. screens/board/card-peek-content.tsx `ProfileAccordion`. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  profilePeekAccordion: ALL,
  /** 9 Dec 2026, owner, on Test sign-in's run: "add some gradient around the background, the whole run… something cool
   *  and not generic; during the run the run should be pleasing, smooth, and the user should watch… and understand
   *  slowly what happens". Then "the border with gradient should be inside each card… not all the
   *  time": the card being read wears a turning blue-and-orange ring, passed card to card, gone once the run lands; the run's beats are spaced 2.2× (was 1.5×). The ring is gone since 15 Dec 2026 (owner: remove the gradient border after Run, every line); the slower pace and the reading band stay. check-on-board.css, BoardCheckRun.tsx. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  runGlow: ALL,
  /** The run flows down the chain (14 Dec 2026, owner: "that animated part should flow through the vein… from that top
   *  bar to the whole line, then the next rectangle… it should feel like the animations are connected"): while the run
   *  plays, each line the walk takes fills top to bottom, a soft slate light drifting down it into the card being read;
   *  landed or cleared, the lines go grey. Made subtle the same day ("they don't want the gradient border"): no ring on
   *  the head pill, no orange or glow on the line.
   *  check-on-board.css `.bcr.is-vein`, BoardCheckRun.tsx. Every line on the owner's pick, 15 Dec 2026. */
  runVeinFlow: ALL,
  /** A rule that did not match goes grey but for what did not match (14 Dec 2026, owner: "gray out these whole
   *  not-matched cards… only the [part that is not matching] can be showcased with colors"): its rows, chips and Then
   *  in grey; the failing row's pill (or the one the test can't tell) keeps its colour. check-on-board.css
   *  `.bcr.is-miss-grey`, BoardCheckRun.tsx. Every line on the owner's pick, 15 Dec 2026. */
  runMissGrey: ALL,
  /** Icons on the check lists, shown or hidden by one switch (14 Dec 2026, owner: "give me a toggle that helps me to hide and show the icons from the list"). Only the check lists in the profile form and the create wizard, with their category filter and rail (owner, same day: "No need to hide this icons, only the list inside form and while creation"); the profiles list, risk signals and the board's peek keep theirs. attr-icons.ts, page-bar.tsx `IconSwitch`. Every line on the owner's pick, 15 Dec 2026. */
  attrIconSwitch: ALL,
  /** No icons on the check lists (15 Dec 2026, owner: "they are planning to go with no icons… hide the tab from all
   *  three roles… by default make it with no icon"). The Icons switch is not drawn, and the check lists in the device
   *  health and trusted device pages and the create wizard draw no icons, whatever an earlier visit stored.
   *  attr-icons.ts `ATTR_ICONS_OFF`. Every line on the owner's word, 15 Dec 2026. */
  attrIconsOff: ALL,
  /** Grid pattern clickable as one card with a switch inside, an open note under it, and the tip on its label
   *  (14 Dec 2026, owner: "toggle inside of this card and a note for this setting, an open note, and a tooltip with
   *  explanation"). setting-field.tsx `asToggle` (a plain switch, owner 14 Dec), mfa-settings.ts `openNote`. Every line on the owner's pick, 15 Dec 2026. */
  gridClickToggle: ALL,
  /** One Download menu in place of a page's bare PDF and CSV icons, each file named, with coloured format icons and
   *  the agent installer in the same menu (owner, 14 Dec 2026). admin/download-menu.tsx. Every line on the owner's pick, 15 Dec 2026. */
  downloadMenu: ALL,
  /** An application's Policies tab: one Edit policy button and a popup of every way to change the policy, each card
   *  saying what it does, picked then confirmed (14 Dec 2026, owner: "add an Edit policy button. When clicked, it should
   *  first open a popup with complete information for each option"). app-edit-choice.tsx, app-policy-view.tsx. Every line on the owner's pick, 15 Dec 2026. */
  appEditChoice: ALL,
  /** Opened from an application's page, the builder keeps the application fixed: the start pill is locked (14 Dec 2026,
   *  owner: "while creating or doing anything from app flow … we can lock the top part. So user come for something and we
   *  have focus on those parts only. For other things we have a dedicated policy part"). BoardBuilder.tsx, Board.tsx. Every line on the owner's pick, 15 Dec 2026. */
  appFlowLock: ALL,
  /** The person's sign-in methods: each card's live links (Setup guide, Contact us) shown on the card, read from the live
   *  Setup 2FA page, and the app-store buttons wearing the platform's own mark (14 Dec 2026). method-guides.ts,
   *  user-config.tsx. Every line on the owner's pick, 15 Dec 2026. */
  userMethodGuides: ALL,
  /** Those links are the admin's (15 Dec 2026, owner: "all this are for admin side, so move to admin side and remove from
   *  here"): Setup guide, Contact us and Set up provider leave the person's Setup 2FA page and sit on the admin's
   *  Authentication methods rows instead. user-config.tsx `MethodLinks`, AuthMethods.tsx. Every line on the owner's pick, 15 Dec 2026. */
  methodLinksAdmin: ALL,
  /** A method that cannot send says so at its card's foot (15 Dec 2026, owner: "this can be moved to the footer for each
   *  card, as we did for the policy builder"): "No SMS transactions left…" leaves the text column for one red line
   *  across the card's foot, with its mark. AuthMethods.tsx `MethodCard`, auth-methods.css `.bm8__nobalfoot`. Every line on the owner's pick, 15 Dec 2026. */
  noBalanceFoot: ALL,
  /** A scratch policy opens on its default, already Deny (15 Dec 2026, owner: "remove the Allow to Deny switch, and by
   *  default the rule can be Deny", then "no need to add a rule by default; make the global policy card expanded and
   *  the right-side form open"): no turn of the default and no note about one (default-flip.ts), and "Nothing else
   *  matched" open with its form. BoardBuilder.tsx. Every line on the owner's pick, 15 Dec 2026. */
  scratchStartsDeny: ALL,
  /** The method card in a family's panel, rebuilt to take more (15 Dec 2026, owner: "redo the card design as needed… make
   *  things scalable; if needed increase the popup's width"): the name, its line and the switch on top; a foot strip with
   *  the links on the left and the actions on the right; the panel 640 wide. AuthMethods.tsx `MethodCard`. Every line on the owner's pick, 15 Dec 2026. */
  methodCardV2: ALL,
  /** Grid Pattern's switch after its two dropdowns (15 Dec 2026, owner: "move it at the end, so first two dropdowns then
   *  this toggle, in the form"): size, OTP length, then Grid pattern clickable. mfa-settings.ts. Every line on the owner's pick, 15 Dec 2026. */
  gridClickLast: ALL,
  /** 9 Dec 2026, owner: "the test sign-in button can be like the add condition [button], and add condition can be a simple
   *  button". The builder bar's Test sign-in wears the blue-to-orange ring with a turn and a sheen on hover; Test
   *  sign-in's Add conditions is the plain secondary button. screens/board/BoardBar.tsx, board.css `.bbtop__try.is-ring`. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  testButtonRing: ALL,
  /** 9 Dec 2026, owner: "[Sign-in preview] can be added as a cool banner with a glow button… which opens in a pop-up".
   *  The result's Sign-in preview fold becomes a banner with a ringed Open preview; the screens open in a dialog.
   *  screens/board/CheckBasicResult.tsx, check-on-board.css `.bbchk-seebanner`. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  previewBanner: ALL,
  /** 9 Dec 2026, owner: Change sign-in resets the canvas to the blue test canvas, the run dropped, the form kept.
   *  screens/board/BoardCheck.tsx. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  changeClearsRun: ALL,
  /** 9 Dec 2026, owner: "add better colourful pills with good content". The run's value pills are tinted by the finding
   *  (amber for can't tell) and say Matches / No match / Can't tell after the value. BoardCheckRun.tsx `PILLS_SAID`. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  runPillsSaid: ALL,
  /** 9 Dec 2026, owner: Test sign-in's person list opens with the search focused and no row lit. picker.tsx `startBlank`,
   *  screens/sign-in-tests/IdentityFieldSingle.tsx. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  personPickBlank: ALL,
  /** 9 Dec 2026, owner, on the board's Test sign-in: "you don't have to save draft to test a policy, saving the rule is
   *  enough… just one thing, no unsaved rules". The test waits only for every rule saved with Save rule (and whole), not
   *  for "Nothing else matched" or a draft save; the test reads the canvas as it stands. screens/board/test-availability.ts,
   *  BoardBuilder.tsx. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  testOnSavedRules: ALL,
  /** 9 Dec 2026, owner, on the canvas's Test mode tag: "not enough and easy to miss… add an interaction when [you] click
   *  on Test… make something more evident so the user knows this is a test environment". While the test is open the
   *  canvas is framed in blue and washed light blue, drawn in with one pulse, and a banner drops in at its top: Test
   *  mode, Edits are off, Nothing is saved. screens/board/BoardBuilder.tsx, board.css `.is-test-loud`. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  testModeLoud: ALL,
  /** 9 Dec 2026, owner, on a device health profile's page: "device health is kind of platform based, so each device
   *  health can only hold one of the platforms… show the user what type of device health profile this is… the edit will
   *  be different as well". A one-platform profile says its platform in a pill beside "Device health" (the page head
   *  and the list's Type), and its checks are the wizard's list for that platform, ticked and set in place, with no
   *  Add checks drawer. screens/DeviceFingerprintV2.tsx, device-health-v2-checks.tsx. Every line on the owner's word (9 Dec push). */
  healthProfilePage: ALL,
  /** 9 Dec 2026, owner: "give me 20 zones, 10 device profiles for each device profile type, some of them device health,
   *  some trusted devices… create some new policies around it… some of the policies are old, those hold the old type of
   *  policy behaviour, same for zones and profiles, so fix those… give it a full data sweep based on the current
   *  scenario". The showcase tenant gets 17 more zones (20 in all), ten device health profiles in the v2 one-OS shape
   *  (Compliant devices split into one per OS) and ten trusted device profiles, six new policies built on them, and the
   *  older rules brought to today's builder; Test sign-in gets four more sample devices. seed-sweep.ts, showcase-seed.ts,
   *  screens/testing/device-presets.ts. Every line on the owner's word (9 Dec push). */
  seedSweep: ALL,
  /* Sign-in preview back in Test sign-in's result, open by default (owner, 9 Dec 2026: "add the preview part in the right
     panel for quick preview"). Every line on the owner's word (9 Dec push). */
  /* Back to Design only, 11 Dec 2026 (owner: "for dev and for tester hide the sign-in preview… will not push in this
     phase"): CheckBoardResult.tsx and CheckBasicResult.tsx. */
  resultSeePreview: ['design'],
  /** The default rule ("Nothing else matched") counts as a rule, so a policy whose only change is its default can be
   *  saved, as a draft or a policy (23 Nov, owner: "by default rule is the first rule"). Every line on the owner's word
   *  (23 Nov: "change this to all 3 roles"), as are the six below. */
  defaultRuleSaves: ALL,
  /** Save policy decides the status (23 Nov, owner: "when the user saves a policy it says draft but it should be
   *  active"): a draft saved with an application goes active, after the Before turning on checks; with none it is
   *  stored inactive, not draft. Draft comes only from Save draft. */
  saveMakesActive: ALL,
  /** The Global Default's "Nothing else matched" panel shows Who, read-only: Everyone (23 Nov). */
  globalWho: ALL,
  /** The builder's ⋯ marks and unmarks a template, the way the Policies row does (23 Nov). */
  builderTemplateToggle: ALL,
  /** A new policy is stored only by a save from the builder, never by Create policy (23 Nov, owner). Until then it has
   *  no status pill, Save draft is ready, the pill says Unsaved changes and leaving asks. */
  newPolicyUnsaved: ALL,
  /** Trusted device → Device registration: "Registration MFA method", one dropdown: the user's active MFA or a method
   *  the admin picks, each with its mark (23 Nov, the dev's `registration_mfa_method`). */
  registrationMfa: ALL,
  /** Device profiles: an always-on signal's priority is locked like its tick, and Review does not list the always-on
   *  signals (23 Nov). */
  lockedSignals: ALL,
  /** Six applications no policy protects, on every tenant from the start, so a new policy has one to take
   *  (spare-apps.ts; 23 Nov, owner: "add some more apps which are not used … for all 3 roles"). */
  spareApps: ALL,
  /** The builder bar's status is a plain pill, and Make active / Make inactive / Monitor / View monitoring move into
   *  the bar's ⋯ (23 Nov, owner: "move it to the three dots … a static active and inactive pill only"). Design only
   *  since 24 Nov: it had reached every line without his word for the other two (owner: "Design only, fix wording"). Every line
   *  again on his word (25 Nov: "Groups A and B"), as are activeWords, templateNeedsRules, barOverPager and
   *  zonesHitsOverBar. */
  statusInMenu: ALL,
  /** The builder's Draft model switch, Today / Fix (23 Nov, owner: "only for me … inside the policy builder, I need a
   *  dropdown"; draft-model.ts). Fix: status kept apart from saving, Live / Draft view, a confirm before live changes.
   *  V3: publish, review and versions. Back to Design only in the owner's 9 Dec review of the day's push. */
  draftModels: ['design'],
  /** Fix's Live / Draft moves off the bar onto the canvas (24 Nov, owner: remove "Unsaved changes", put Live / Draft on
   *  the canvas, and drop the blue Live look). The bar's change pill goes; once the policy differs from live, the
   *  canvas's top-left chip is the switch ("Draft ▾" / "Live ▾", no app name: the start node says it), and Live keeps the board's own ground with
   *  the dots off. Fix only; V3 keeps its bar switch (draft-fix.tsx `CanvasViewPick`). Back to Design only in the owner's 9 Dec review of the day's push. */
  fixViewOnCanvas: ['design'],
  /** Fix's save is "Save and publish", not "Save policy" (24 Nov, owner: "change the button name to save and publish"):
   *  the bar's orange button, ⌘↵ in the command menu and the shortcuts sheet, the checks page's button and the "Update
   *  live policy?" confirm. Fix only; Today keeps Save policy, V3 its Publish. Back to Design only in the owner's 9 Dec review of the day's push. */
  saveAndPublish: ['design'],
  /** Fix's bar follows the version on screen (24 Nov, owner: "draft can't be active inactive but published can"; chose
   *  option A). The draft has no status: on it the status pill and Make active / inactive / Monitor leave the bar and
   *  the ⋯, and a never-published policy shows none. Published (the canvas chip's word for Live, with its status beside
   *  it in the menu) is read only: the pill and status rows, no saves, no Copy rules. "Update live policy?" reads
   *  "Publish this draft?" and the toasts say published. A first publish stays inactive; Discard stays out. With
   *  `fixViewOnCanvas`, Fix only. Back to Design only in the owner's 9 Dec review of the day's push. */
  versionBar: ['design'],
  /** The Draft model switch's fourth choice, "View and edit" (24 Nov, the stakeholders through the owner; artifact
   *  "Policy lifecycle states", round 2). A published policy, or a saved draft, opens view-only and Edit enters draft
   *  mode. Make active / inactive live only outside draft mode: the view, the Policies row and the application's head,
   *  where Make active sits beside Open policy until the policy is active. Applications join the draft. A policy with
   *  no application can only be saved as a draft. A first publish arrives Inactive. Show published policy opens the
   *  live version in a right-hand panel. Removing the only application, or deleting, is refused while active. Built on
   *  Fix (draft-model.ts `useViewEdit`). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  viewEdit: ALL,
  /** A rule with an empty part cannot be saved (board/rule-gaps.ts): Save policy and Save rule refuse and say why under
   *  the field; a new rule's Then starts unanswered. Every line, on the owner's word (23 Nov: "this specific part is for
   *  everywhere, for all three roles … a global change"). */
  ruleGaps: ALL,
  /** Migration makes one policy per application, never one shared by applications whose old settings match: the merge
   *  offer is gone (migrate/plan.ts). The admin adds or removes applications afterwards. Every line, on the owner's word
   *  (23 Nov: "in the migration policy, there cannot be two applications coupled … every policy should be coupled with
   *  only one … a global change for all three roles"). */
  oneAppMoves: ALL,
  /** The status confirms in active / inactive words: "Make this policy active?" / "Make active", "Make this policy
   *  inactive?", "Can't make this policy active", "Before making it active" (status-options.ts `ACTIVE_WORDS`), never Turn on
   *  / Turn off (5 Nov ruling). Design only (24 Nov, owner: "Design only, fix wording"). */
  activeWords: ALL,
  /** All Policies → More filters, compact: = / ≠ (is / is not) per field, app logos, faces and outcome marks in the
   *  lists, and the operator in the chip (23 Nov 2026, owner: "just like Jira … = and ≠ … in a dropdown"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  moreFiltersCompact: ALL,
  /** All Policies: the one-line bar sits one layer above the table's sticky footer, so the More filters dropdown opens
   *  over the footer rather than under it (24 Nov, screens.css `.is-bar-over`). The Status menu portals out and was never
   *  under it. Design only. */
  barOverPager: ALL,
  /** Sign-in hours and Sign-in days as one condition, Sign-in time (Event time after sign-in): a summary line that opens
   *  a picker with each day's hours and the time zone; an overnight window belongs to the day it starts; seeded pairs
   *  read as one where that is exact (24 Nov, owner: "combine this together as one thing", schedule.ts). Design, and
   *  Dev handoff and Tester since 30 Nov (owner: "quick add the new item condition and update in the artifact", then
   *  "no change the tester as well"). Every line. */
  signInTime: ALL,
  /** The builder bar's preview switches (Draft model and Builder version) hide and come back together, with every pick
   *  kept in force: Hide in the version dropdown, and Ctrl+Shift+P both ways (25 Nov, owner: "add a option to hide we
   *  only have lock … a shortcut for hide and show", "should hide and reveal together"; builder-version.ts). Back to Design only in the owner's 9 Dec review of the day's push. */
  hideSwitches: ['design'],
  /** View and edit's Show published policy wears the published colour: the Active pill's green drifting between its two
   *  tints, a broadcast mark for the eye, and on hover a light across it and the signal going out (25 Nov, owner: "make it
   *  color animated, should feel like published, add a better icon, give the hover a cool interaction"). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  publishedLook: ALL,
  /** Mark as template only for a policy with something to hand on: no rule yet, or a rule not finished, greys the row in
   *  every ⋯ (builder, Policies row, application's Policies tab) with why in its pill, and the row's star stays away
   *  (25 Nov, owner: "this cannot be a template … maybe disable it … let the user know"). Narrows `draftTemplates` on
   *  Design. Design only. */
  templateNeedsRules: ALL,
  /** View and edit's mode buttons: "Edit policy" in the view, always secondary, and "Exit edit mode" in place of Done
   *  (25 Nov, owner: "don't call it Edit, call it something related to mode … Edit should be secondary in both ways",
   *  then "we can call it Edit Policy"; Make active unchanged). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  modeButtons: ALL,
  /** Show published policy opens on the left, in the board's leading track, and stays open while a rule's editor opens
   *  on the right: read the live version while editing the draft (25 Nov, owner: "this live policy should come from the
   *  left … the user can edit while checking the previous policy"). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  publishedLeft: ALL,
  /** All Policies: a policy's name opens the builder directly, with no Policy details slider, and the details card moves
   *  onto the builder bar's name, shown on hover or focus (25 Nov, owner: "I don't think we need this any more, go
   *  inside directly, and the policy card should move inside with the top bar, where on hover on the name we can see
   *  the card details"; BoardBar.tsx `PolicyCard`). The slider stays for an application's page. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  directOpen: ALL,
  /** "Nothing else matched" turns with the first rule: Allow while a policy has no rules, Deny once it has one, Allow
   *  again when the last is deleted, only while nobody has chosen it by hand. The card's colour changes in place, a ring
   *  runs round it, and a note beside it says what changed and why, with Allow instead (25 Nov, owner: "whenever I add my
   *  first rule … goes to Deny by default … the user should know why it's happening and how the transition works";
   *  board/default-flip.ts). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  defaultFlips: ALL,
  /** View and edit: a policy never published opens in draft mode; Active and the other published policies open in their
   *  view with Edit policy (25 Nov, owner: "Draft policy should open in draft mode. Active policy should open in view only
   *  with edit button"). Migrated drafts keep their review. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  draftOpensEditing: ALL,
  /** Zones → Locations: the Add location results open over the sticky Discard / Review & save bar, not under it
   *  (25 Nov, zones-final.css `.is-over-bar`). Every line, on the owner's word (25 Nov: "Groups A and B"). */
  zonesHitsOverBar: ALL,
  /** Authentication methods → General settings: Mobile issuer name and Device profile expiry wait for a footer's Cancel
   *  and Save; the switches still save as they are flicked (25 Nov, owner: "to store this two value we need a footer
   *  with save and cancel button"). Every line, on his word ("for all designers devs and testers"). */
  generalSave: ALL,
  /** Device profiles → Download agent opens a centred pop-up with three large cards, Windows, macOS and Linux, and no
   *  mobile agents (25 Nov, owner: "We only have three options, so give it a big pop-up", "Remove the mobile part";
   *  agent-download.tsx). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  agentDownloadDialog: ALL,
  /** Device profile wizard, step 4 Review: the always-on signals (Device type and the rest) are listed with the chosen
   *  ones; the live preview beside the other steps still leaves them out (25 Nov, owner: "This should also showcase in
   *  review. the disabled one as well. not every time but here only in step 4"). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  reviewAlwaysOn: ALL,
  /** Zones → IP addresses → What you can add: IPv4 and IPv6 each get their own row and example, for an address and for
   *  a network, rather than one "IPv4 or IPv6" row (25 Nov, owner: "IPv4 and IPv6 can have their own examples, don't
   *  merge"; zone-notes-model.ts). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  zoneIpExamples: ALL,
  /** Zones → Locations: a city's Range is 1 or more, never 0, and a city added without one reads 1; a city range also
   *  matches a sign-in from that city by name, so 1 km never matches less than the city did (25 Nov, owner: "This
   *  should be one by default. can't have zero. for cities"; zone-entries.ts `CITY_RANGE_ONE`). Supersedes the 22 Sep
   *  "set to zero by default". Every line on the owner's word (26 Nov, "update all 3 roles"). */
  cityRangeOne: ALL,
  /** Zones: the page head's Note style switch (Note / Sticky note) is gone, and the Note is the one drawn (25 Nov,
   *  owner: "Hide this completely, this is not the part of the build"; zone-notes-model.ts). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  hideNoteStyle: ALL,
  /** Every free-text field (names, descriptions, messages, reasons) has a character limit and shows its count under
   *  it, "12/50" (25 Nov, owner: "Add character limit to all of the needed places"; char-limits.ts, CharCount.tsx).
   *  Every line on the owner's word (26 Nov, "update all 3 roles"). */
  charCounts: ALL,
  /** Trusted device signals: every attribute in the product's risk parameter list (42, from the dev's payload) is in
   *  the catalogue; the ones it lacked are added with the payload's category, priority and description, off until
   *  picked. Existing signals keep their values (25 Nov, owner: "don't need to change any values. Just check the name
   *  and add all of this"; fingerprint.ts). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  allRiskParameters: ALL,
  /** The toast after a status switch says "… is active" / "… is inactive", never "is on" / "is off", in the words of
   *  `activeWords`' confirms (25 Nov, owner: yes to fixing "… is off" after Make inactive; status-options.ts
   *  `statusToast`). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  activeToasts: ALL,
  /** Builder: saving the policy saves its rules too, so a rule card's "Unsaved" tag goes with Save policy / Save and
   *  publish, and with Save draft for every rule that has no empty part (25 Nov, noticed in the morning's builder
   *  review: the tag stayed after Save and publish; BoardBuilder.tsx `markRulesSaved`). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  rulesSaveWithPolicy: ALL,
  /** The Draft model switch's fifth choice, "Simple" (25 Nov evening, owner: "the goal is to make things short and
   *  simple"; draft-model.ts `useSimpleDraft`). View and edit with two saves only: Save draft keeps a draft and changes
   *  nothing live; Save policy makes the policy active, an Inactive one too, through Before making it active. With no
   *  application Save policy stores it inactive (reverses the 24 Nov "draft only" for Simple). Show live version, the
   *  green button, is in every edit state, greyed while nothing is live. No "publish" on its buttons or toasts. Later the
   *  same evening (owner): no Edit policy / Exit edit mode, the builder always edits; no Make active / Make inactive
   *  anywhere ("save means active"; Inactive is only a policy saved with no application), so removing the last
   *  application makes it inactive and delete needs no step first; Show live version waits for a change as the saves
   *  do; no Draft chip on the canvas. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  simpleDraft: ALL,
  /** Policies: a policy's name opens the Policy details drawer again, with the status in its head (not again on its
   *  card) and Open in builder as its one button, no ⋯ (25 Nov evening, owner: "Bring back the drawer … include a
   *  dedicated status and button", then "3 dot can be removed"). Reverses `directOpen`'s row for the list; the builder
   *  bar's name card stays. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  policyDrawer: ALL,
  /** Builder: the rule panel's Save rule in the solid accent (blue in the rebrand look, slate in the console look),
   *  where the light grey read as disabled (25 Nov evening, owner: "looks disabled … add another type of button here,
   *  not active because Save policy is"). Filled (23 Sep), never a second orange (board.css `.bb__inspfoot.is-slate`).
   *  Every line on the owner's word (26 Nov, "update all 3 roles"). */
  saveRuleLook: ALL,
  /** Builder: one filled button at a time. While the rule panel is open on a rule (or "Nothing else matched") with
   *  unsaved changes, the bar's primary (Activate policy in Simple) drops to secondary and its solid Save rule leads;
   *  the orange returns once the rule is saved. Save rule then closes the panel and focus goes back to the card
   *  (26 Nov 2026, owner: "two different types of active buttons … Both try to draw attention", chose "Bar quiets while
   *  editing"; then "after saving the rule, the right side panel should be automatically closed"). BoardBuilder.tsx
   *  `RULE_SAVE_FOCUS`. Same day, owner: with the bar muted, Save rule is the view's one orange while it has something to
   *  save (Inspector.tsx `saveLeads`; quiet grey when there is nothing), and in Simple a Save rule stores the policy's
   *  draft without leaving, so the head reads Active + Draft ("after saving rule I can't see any draft state").
   *  Every line on the owner's word (26 Nov, "update all 3 roles"). */
  ruleSaveFocus: ALL,
  /** More filters: no summary chip beside the button; the button itself lights in the active chip's colours while a
   *  filter is applied, and its title names them (25 Nov evening, owner: "can remove, and just make the More filters
   *  button active somehow with color"; more-filters.tsx). Clearing stays in the dropdown. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  filtersOnButton: ALL,
  /** Builder: "Nothing else matched"'s Save rule saves that row only, as every rule's does, never the whole policy
   *  (25 Nov evening, owner: changing it and pressing Save rule opened the make-active popup). A policy save marks it
   *  saved with the rules (`rulesSaveWithPolicy`). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  fallbackSavesRule: ALL,
  /** Builder, a rule's Who: a "Default" group stands for everyone the policy covers, in place of the "Applies to everyone
   *  by default" empty state. It starts ticked; ticking another group unticks it and the rule covers just those;
   *  unticking every group brings it back (25 Nov evening, owner: "Default, or pick groups"; WhoEditor.tsx). Stored as
   *  it always was: no groups named means everyone. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  whoDefaultGroup: ALL,
  /** A big action ends on its list, with its toast: the builder's Save draft and main save go back to where the board
   *  was opened from (Policies, or the application's page); library pages' create and save close back to their list
   *  (25 Nov evening, owner: "don't let the user stay in the details page, they should be redirected to its main page
   *  with a toast"). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  backAfterSave: ALL,
  /** The Global Default Policy is no longer a concept: not seeded, not listed, not named; a sign-in to an application
   *  no policy covers is Blocked, said "No policy · Blocked" (25 Nov evening, owner: "remove global policy, completely
   *  not a concept any more", then "Blocked", "everywhere on Design"). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  noGlobalDefault: ALL,
  /** Policy details drawer: a policy with a saved draft gets a Draft / Live switch on its Rules, Draft picked first, and
   *  a Draft tag in the head while Draft shows (25 Nov night, owner: the drawer showed only the live rules of an active
   *  policy with a draft; kit Tabs, rules only, the card keeps the live applications and audience). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  drawerDraftRules: ALL,
  /** Simple's Activate policy says what it does after the press too: the confirm reads "Activate this policy?" (was "Save
   *  this policy?" above an Activate policy button) and the toast "<name> is active" (was "<name> saved"). Found in the
   *  26 Nov capture run; owner: "fix both". Every line on the owner's word (26 Nov, "update all 3 roles"). */
  simpleActivateWords: ALL,
  /** No policy goes live, or is saved as a policy, with no rule of its own: a policy whose only row is "Nothing else
   *  matched" as the product left it is refused with "Add a rule first" by the builder's main save (Save policy,
   *  Activate policy, Save and publish, Publish) and by every Make active. Save draft still works. An admin-edited last
   *  row still counts as a rule (23 Nov ruling). Found in the 26 Nov Tester run: Save policy put a policy with no rules
   *  live, "Now allowed 288" of 360 sign-ins. Owner: "Yes, block it". Every line on the owner's word (26 Nov, "update all 3 roles"). */
  noEmptyLive: ALL,
  /** A saved draft is no longer a pill beside Active (26 Nov, owner: "active and draft feels confusing", on the builder
   *  bar, the Policy details drawer and the Policies row). The status pill is the only pill: the builder's disabled Save
   *  draft reads "Draft saved" with a check, the row's Last activity reads "Draft saved <when>", and the drawer's head
   *  drops it (its Rules Draft / Live switch and Continue editing already say so). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  draftOffPill: ALL,
  /** Simple is the Draft model from now on: a first landing finds Simple picked in the Draft model dropdown (the pick is
   *  kept under a new key, so an older pick doesn't hold it), and a locked builder is Simple rather than Today (26 Nov,
   *  owner: "the simple will be the version that we are going for now on", and Simple while locked too). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  simpleFirst: ALL,
  /** A saved draft has its own tag again, "Has draft" with a pencil, beside the status pill rather than in its place:
   *  the status says what is live, the tag says a draft waits (26 Nov, owner: "I cannot see the draft part anywhere …
   *  active but also have draft"). On the Policies and Post sign-in tables, wherever PolicyStatus draws (application
   *  page, dialogs, Used by), the Policy details drawer's head and the builder's bar. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  draftTag: ALL,
  /** Simple's Save rule saves the rule on the board only, never a draft: Save draft is the one way to store a draft, and
   *  leaving with rules saved this way asks Keep editing / Discard (26 Nov, owner: "when I click Save rule you save as
   *  draft automatically, that shouldn't happen … just save the rule and then let it be"). Reverses that part of
   *  `ruleSaveFocus`. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  ruleSaveOnly: ALL,
  /** Sign-in time's picker opens on Per day: a row per day, Monday to Sunday, each with its tick, its own hours and All
   *  day, under the Every day / Weekdays / Weekends picks. The week strip is gone and the picker scrolls inside its
   *  popover when the screen is short (26 Nov, owner: "Monday … Sunday should have their own time-based hours … by
   *  default activate the per day … the widget cannot be scrolled … simplify"). Design, and Dev handoff with Sign-in time (30 Nov). */
  perDayFirst: ALL,
  /** Simple's builder says by its look which version is on the board (26 Nov, owner: "Active … and Show live version
   *  both serve the same purpose … whatever you can see is in draft mode … distinguish it by the top bar"). Draft mode
   *  (a saved draft, edits not saved, or a policy never active): the canvas takes a cool tint (owner, the same day:
   *  "instead of changing the color of the top header … change the color of the canvas"), the bar's status pill gives
   *  way to a Draft tag, and "Show live version" is "Show active version". The active version with nothing changed: the
   *  plain canvas, the status pill and no version button. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  draftLook: ALL,
  /** An application's Policies tab with no policy draws the application's own logo, a broken link and the outline of a
   *  policy, titled "No policy attached to <app>" (26 Nov, owner: "something related to the logo … the logo is not
   *  attached to any policy … think in a creative way"). Replaces `appPoliciesEmpty`'s generic drawing. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  appEmptyLogo: ALL,
  /** All Policies rows: no Read as text in the row's ⋯ (26 Nov, owner: "No need"). The drawer it opened stays in the
   *  code for the other lines. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  noRowReadText: ALL,
  /** Add existing policy lists Active and Inactive sign-in policies only, as cards: the applications' logos (or the
   *  unlinked mark), the name and status, and "where · rules · who" (26 Nov, owner: "only showcase the Active and
   *  Inactive part … headless policies with no application and the policies which have some applications … redo the
   *  card layout and the content"). Drafts and Monitoring are not offered. Replace keeps its list. Every line on the owner's word (26 Nov, "update all 3 roles"). */
  addExistingCards: ALL,
  /** The "Nothing else matched is now Deny" note, in colour: a band in the new outcome's tint with the old outcome struck
   *  and the new one arriving with its shield and a ping, the word coloured in the title, and one primary — Keep Deny in
   *  the solid accent — over Allow instead (26 Nov, owner: "add some colors … focus on the allow and deny part … both
   *  have the same hierarchy"). Every line on the owner's word (26 Nov, "update all 3 roles"). */
  flipNoteLook: ALL,
  /** The canvas's sticky notes as pinned cards, coloured by purpose (26 Nov, owner: "the note should have some purpose
   *  … distinguished by color based on need … some of them have shared policies, and some of them have some issues", with
   *  pinned-card references): a white card with a glossy pin and a tinted panel. Shared policy peach, a copy lavender, an
   *  issue rose — a new note, "No application yet", with Add application — and the template preview's note blue.
   *  Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  stickyKinds: ALL,
  /** Who, as counts: the panel's Groups and People rows say "1 group", "3 people" in link blue, and a press on the count
   *  opens the chosen list (the review) — the eye goes, the pencil stays; a rule card's who reads the same counts
   *  (26 Nov, owner: "just showcase the number … in blue text. On click, they showcase the review … the same goes
   *  inside the card … for both user and group"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  whoCount: ALL,
  /** The Unsaved changes ask has a subheading, as the no-application ask does: "Your changes here are not saved yet.
   *  Save as draft to keep them, or discard them." (the save's own label in it). 26 Nov, owner: "add the subheading as
   *  we have for when we have no application and try to activate". Every screen that asks; Every line on the owner's word (26 Nov, "update all 3 roles"). */
  leaveSubhead: ALL,
  /** All Policies → Live policies: the selection bar offers Mark as template and Delete for the ticked rows, where it
   *  offered the review tab's Approve and Publish, greyed (26 Nov, owner: "we don't have any bulk option in live policy …
   *  they can bulk mark as template, and they can bulk delete"). One toast with Undo for the marks; one typed-DELETE
   *  dialog naming the policies for the delete. Under review keeps Approve and Publish. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  bulkLive: ALL,
  /** Five more seed policies for the edge cases (26 Nov, owner: "some should be inactive with no application, and some
   *  should be in draft"): two Inactive with no application, a never-active Draft on Workday, one with no application,
   *  and an Active policy on Salesforce with a saved draft (showcase-seed.ts `varietyPolicies`). Every line on the owner's word (9 Dec push: "they want all the changes"). */
  seedVariety: ALL,
  /** The Policies table's checkboxes, drawn: an 18px rounded box, a blue fill with a white tick that scales in, a dash for
   *  a partial select-all, a hover halo and a focus ring; still the native input underneath (26 Nov, owner: "change the
   *  experience for the check box component, give me a better new one which looks pretty"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  checkLook: ALL,
  /** Device profile reads "is" (no operator to pick) and carries one risk level, Any / Low / Medium / High, picked in its
   *  value menu: "Device profile is Corporate devices · High risk". The engine ANDs the profile with the device's risk
   *  score band (Low < 40, Medium 40–69, High ≥ 70). Device risk score leaves the attribute menu; conditions already
   *  written with it still read and run (26 Nov, owner: "device profile … =", "high, medium, low … together", "One level
   *  only", "is"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  profileRisk: ALL,
  /** Then: Deny keeps the rule's factors and asks them before it denies — First factor, Second factor and its methods,
   *  then the deny message and email alerts — and switching Allow ↔ Deny clears nothing, so each side comes back as it
   *  was left. A Deny's step count is `Rule.denyAfter` (26 Nov, owner: "the allow configuration should be as it is and
   *  switch to deny … the same configuration for first factor and second factor in deny as well", then "Sign in, then
   *  deny"). Remember MFA stays with Allow. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  denyFactors: ALL,
  /** Card peeks: a rule card's who, each condition's values and its outcome open a small read-only peek on the canvas —
   *  the groups with their sizes and the people with their emails; a zone's entries, a device profile's checks and risk
   *  level, the days and hours; the steps in order and a Deny's message and alerts. Hover previews after a beat, a click
   *  pins it until Esc or a click elsewhere, Enter pins from the keyboard, one at a time (26 Nov, owner: "a small widget
   *  will open in the canvas and showcase what's inside", "Hover previews, click pins"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  cardPeeks: ALL,
  /** The Dashboard's own Dark board / Light board button goes: the top bar's theme switch is the one dark-mode control
   *  (26 Nov, owner: "no need this any more, one dark mode button is enough"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  noDashDarkButton: ALL,
  /** The checks before a save or an activation ("Save your edits?") take the hero shape of the Discard and "No
   *  application chosen" asks: rings and badge, a title, one line, two buttons. A failed check no longer stops it: the
   *  title says "Some checks did not pass", the line says which, and the admin picks Keep editing or "<Activate policy>
   *  anyway" (26 Nov, owner: "make this similar like we did for discard and application popups … let the user know
   *  something might go wrong … if he wants he can go, up to user"). Show details and the fixes wait for a later round.
   *  Every line on the owner's word (26 Nov, "update all 3 roles"). */
  guardHero: ALL,
  /** Manage columns on the list tables: a Columns button on the bar opens a tick per column — the name always there,
   *  the defaults on, and extras to add (Policies: Who, Rules, Modified by) — kept per table in the browser, with Reset
   *  to default (26 Nov, owner: "for every table … add Manage columns so the user can select what the user wanted to
   *  showcase in the table"; columns.ts, manage-columns.tsx). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  manageColumns: ALL,
  /** Empty states and their lines for a console with no Global Default (`noGlobalDefault`): no policy means sign-ins
   *  are blocked, never "fall through to the tenant default". All Policies' "No policies yet", the Applications list's
   *  "No policy" (was "Default only"), the protection slider's empty list and its callout, and the replace flow's
   *  meanwhile line say so; the slider's "tenant default isn't listed" note goes. Post sign-in gets the full page empty
   *  state with its drawing, as every policy page has (26 Nov, owner: "update the empty states … now we don't have any
   *  global default policies … all policies can have their own empty state"). Every line on the owner's word the same
   *  day ("Yes, all lines"), to match `noGlobalDefault`, which reached every line in cbbfaab. */
  emptyNoDefault: ALL,
  /** Sign-in time's picker, plainer: no Every day / Weekdays / Weekends, more space between the parts, larger day ticks
   *  and labels (27 Nov, owner relaying the team: "very cluttered … overwhelming … they don't want the every day,
   *  weekdays, weekends … easy to use, easy to understand … add more space, make things easily readable"). Design, and Dev handoff with Sign-in time (30 Nov). */
  schedulePlain: ALL,
  /** Sign-in time without Per day: one range for the chosen days, Mon to Fri 09:00 to 18:00 to start; a schedule whose
   *  days already differ still shows its rows (30 Nov, owner: "hide the per day and by default select this one only",
   *  with Tester on Sign-in time too: "no change the tester as well"). Every line on the owner's word. */
  noPerDay: ALL,
  /** The whole console in dark, the Dashboard night board's way (26 Nov, owner: "go through the whole product and fix
   *  the dark mode, just like we did for the dashboard"). dark-theme.css says every token again in the `--night-*`
   *  palette, over the light-only rebrand, plus the screens that hard-code a light colour. Dark is reachable only where
   *  this and `topBarTools` both show (theme-mode.ts); everywhere else the page is light. Design only. */
  /* Proposed only since 1 Dec 2026: drawn while the Console switch says Proposed (console/proposed-only.ts). Back to Design only in the owner's 9 Dec review of the day's push. */
  darkSweep: ['design'],
  /** The proposed User Dashboard (26 Nov, owner's demo for his manager; spec 2026-11-26-user-dashboard-design.md): a
   *  Today / Proposed switch on the end-user site, Apps + My account, Travel notice, and the admin's Requests. */
  /* Proposed only since 1 Dec 2026: drawn while the Console switch says Proposed (console/proposed-only.ts). Back to Design only in the owner's 9 Dec review of the day's push. Sent to every line on 11 Dec and taken back the same day (owner: "just the change we did for sign-in methods, the rest hide … this is for the proposed part, nothing related to today's dashboard"); Sign-in methods is today's Setup 2FA, whose changes ride their own entries. */
  userDashboard: ['design'],
  /** The live console's admin pages the prototype lacked, copied for parity and working on seed data (26 Nov, owner:
   *  "in design role only try to replicate all the pages that we have in our current product first for admin").
   *  The rail items open them (src/brand/admin/), and the rail follows the live tree: Custom Providers as one item,
   *  Provisioning and MDM Configuration added, Impersonation gone. Back to Design only in the owner's 9 Dec review of the day's push. */
  adminPages: ['design'],
  /** The Classic Dashboard (HomeHub) in the live console's card style, measured on login.xecurify.com's Dashboard on
   *  26 Nov: borderless #f8f9fa cards, radius 6, a 38px orange outline icon beside a bold name, a muted line, a navy
   *  button and Guide / Video links (inert: guides are not built). The hub card takes the same shell (26 Nov, owner:
   *  "change the classic dashboard similar to how we have in our current product, the card style"). Design only. */
  /* Proposed only since 1 Dec 2026: drawn while the Console switch says Proposed (console/proposed-only.ts). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  liveCards: ALL,
  /** The console revamp, round 1 (owner, 27-28 Nov): a Console Today / Proposed switch, the Proposed left rail and
   *  its hub tabs (spec 2026-11-28-console-proposed-rail-design.md). Today is the live console, untouched. Back to Design only in the owner's 9 Dec review of the day's push. */
  consoleProposed: ['design'],
  /** The Appearance page, from the account menu (26 Nov, owner: "add some theming for the whole admin product in the
   *  settings part … just like Discord", then "only those colors which go well with the orange" and "a good sweep for
   *  the entire customization part"; appearance.ts, AppearancePage.tsx). The account menu's Preferences, eight tabs:
   *  Theme (mode, themes made for the orange, accent, background, sidebar), Display (density, rows, text size, font),
   *  Accessibility (colour-blind status colours, contrast, saturation, motion, toast timing, focus ring, spacing, links),
   *  Home and navigation (start page, sidebar), Dashboard (style, board, range, auto-refresh), Tables (rows per page,
   *  library view, relative or exact times), Sounds (volume, kinds) and Region and time (zone, clock, date format,
   *  first day; how times are shown, never what a policy stores). Remembered in this browser; the top bar's theme
   *  switch picks a mode through it. The dark modes need `darkSweep` too (theme-mode.ts `CAN_BE_DARK`). Design only. */
  /* Proposed only since 1 Dec 2026: drawn while the Console switch says Proposed (console/proposed-only.ts). Back to Design only in the owner's 9 Dec review of the day's push. */
  appearance: ['design'],
  /** Organisation settings, in the rail's Customization section (26 Nov, owner: "the admin as well … a good sweep for
   *  the entire customization part"; plan agreed the same day; organisation.ts, OrganisationPages.tsx). Admin console:
   *  the environment label and colour band on every admin's top bar and tab title, and defaults for admins (soft, or
   *  locked per setting, "Set by your organisation" in Preferences). End-user dashboard: the User Dashboard's layout,
   *  labels, sort, featured apps, Recently used, heading. Announcements: banners for end users, admins or both, drafted
   *  then published to an audience. What end users may change waits for the super admin plan. Design only. */
  /* Proposed only since 1 Dec 2026: drawn while the Console switch says Proposed (console/proposed-only.ts). Back to Design only in the owner's 9 Dec review of the day's push. */
  organisation: ['design'],
  /** The User Dashboard's apps as cards or a list, each person's choice (26 Nov, owner: "Add both card and list views,
   *  and provide good cards and lists based on need, with strong content and useful functions"; plan agreed the same
   *  day; user-launcher.ts, screens/app-launcher.tsx). Cards and rows carry the description, when you last opened the
   *  app, a New mark and the sign-in type; a star, and a menu with Open, favourites, Copy link, Details and Hide.
   *  Sections: Featured, Favourites, Recently used, All apps (sorted), Hidden apps. Back to Design only in the owner's 9 Dec review of the day's push. Sent to every line on 11 Dec and taken back the same day with userDashboard. */
  appLauncher: ['design'],
  /** Decide by device risk (risk-ladder.ts; 27 Nov, owner: "remove the high, medium, low … low score allow, high score
   *  deny, the medium band is a grey zone"). The device profile condition loses its risk pick and reads "Device profile is
   *  X"; an Allow whose If names a profile gets "Device risk" in Then, set up in the rule panel itself (28 Nov: "remove the
   *  popup, use the right panel only"): a band bar with springy grips (snap 5, Reset), then below 40 Allow, 40–69 Ask for
   *  MFA / Give time to fix / Limited access / Allow and alert, 70 and up Deny. Done folds it to a line per band with
   *  Edit. Access checks says the score and the step. Rules already stored with a level still read and run. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  riskLadder: ALL,
  /** Device risk as an add-on card in Then, the Email card's shape (28 Nov, owner: "the very big button and the setup
   *  don't look good … doesn't feel like it's an optional part … it doesn't feel like it's a part of the then part").
   *  A switch adds it; on, the slider and only the scores that change the rule's result (the Allow row is the Then
   *  above, so it is not said again). No Done, Edit or folded summary: edited in place, removed by the switch. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  riskCard: ALL,
  /** Then's two add-ons, Device risk and Email, as flat settings rows rather than outlined boxes, each with a name
   *  that says what it does ("Device risk check", "Email notification") and an ⓘ saying what it does and why it is
   *  there (28 Nov, owner: "a better name and tooltip … I don't like the box style"). then-addons.ts. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  thenAddons: ALL,
  /** A zone or device profile condition holds one pick, not a list: the menu is a single-select with a check, and a
   *  new pick replaces the old (28 Nov, owner: "they cannot add multiple device profiles in one condition … zones and
   *  all, the same"). Rules that already hold several still read and run. Where `libraryEquals` shows (30 Nov), it gives
   *  way: zones and Device health take several, a Trusted device stays alone. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  singleLibraryPick: ALL,
  /** External hook and ML risk score are not offered in the If menu for now (28 Nov, owner: "hide these two as of
   *  now"). Rules that already hold one still read and run. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  hideHookAndMl: ALL,
  /** While the rule open in the panel has unsaved changes, the bar's Save draft and Activate policy are off (the
   *  blocked look) and say on hover to save the rule first (28 Nov, owner: "deactivate this until the user saves the
   *  rule"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  ruleFirst: ALL,
  /** The Policies list says draft one way: "Has draft" wears the Draft status pill's look, with no icon or blue (28
   *  Nov, owner: "we don't need two types of draft … pills. Make it once only"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  oneDraftPill: ALL,
  /** Tooltips wait less: an ⓘ mark opens after 250 ms, a control's name after 0.8 s, where both waited 2 s (28 Nov,
   *  owner: "all the tooltips are not working … I hover, I can't see anything" — they worked, the wait read as broken).
   *  kit.tsx TIP_DELAY / TIP_MARK_DELAY. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  quickTips: ALL,
  /** The email editor: More options is a toggle in the head beside Show preview and opens under the message, and
   *  without the preview the dialog is as tall as its form (28 Nov, owner: "because the More option is down, we have
   *  to give it a lot of empty space … make a better option for this layout"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  emailEditorCompact: ALL,
  /** The showcase policies rewritten for today's builder (28 Nov, owner: "rewrite all the policies … based on whatever
   *  changes have been implemented till now"). "Access the app through corporate devices only" is one rule on a
   *  corporate device with its Device risk check (0–39 password, 40–69 adds an OTP, 70+ denied) where three rules used
   *  the hidden score condition, and so is the "Step up as device risk rises" template; HRMS's office rule and the
   *  corporate-device rule send the default email; AWS's contractor refusal emails the admins. Every condition
   *  already held one zone or one device profile, and none used External hook or ML risk score. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  seedToday: ALL,
  /** Between the intro's last Continue and the Start migration consent, one step: "How your policies move" — each
   *  application's App Login and Adaptive Access fold into one draft policy, and the zones, device profiles and risk
   *  signals inside them break out into the library, animated once with Replay (30 Nov, owner: "the old policies, and
   *  the adaptive are actually now breaking apart … that thing is missing in between these two transitions").
   *  migrate/move-breakdown.tsx. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  moveBreakdown: ALL,
  /** A rule's Who is chosen in the rule panel itself: the picker (chosen list, all list, search, Select all, Cancel /
   *  Save) takes the Groups / People rows' place instead of opening a pop-up (28 Nov, owner: "Yes, both" to moving the
   *  Who picker into the panel). Its Save is not orange; the panel's Save rule is. The policy audience keeps its
   *  pop-up. Since 28 Nov evening (owner: "get back to the popup … a dropdown for testing, by default the popup") it is
   *  a choice: the bar's Who dropdown (who-place.ts), Pop-up by default, Panel to try this. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  whoInPanel: ALL,
  /** Simple's Show active version opens the side panel the other draft models use (view-edit.tsx `PublishedPanel`,
   *  on the left by `publishedLeft`) instead of a pop-up over the board, so the active rules sit beside the draft being
   *  edited (28 Nov, owner: "Show the active version can have a side panel", then "Yes, both"). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  liveInPanel: ALL,
  /** Email on a rule's result, in place of Deny's Email alerts card (27 Nov, owner: "an email alert is an optional
   *  action in a rule's Then … default email per outcome … saved and reused as templates … Gmail-like preview … only the
   *  intended recipient"). Every Then (Allow, MFA, Deny) gets an Email card: the events of that result, the person and
   *  administrators each with their own template, and how often it repeats. Templates are a library under Policies
   *  (Email templates), edited in a centred popup with a mail preview; a template other rules use asks "Update for all"
   *  or "Save as a new template". policy-email.ts. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  emailOnThen: ALL,
  /** A rule's email opens in the rule panel itself, taking the whole panel like the Who picker (Back arrow, title,
   *  Cancel / Save), instead of a centred pop-up (28 Nov, owner: "why not this also in a right side tab only like
   *  groups"). The preview starts hidden there and stacks under the form. Save is not orange; the panel's Save rule
   *  is. The Sign-in Messages page keeps its pop-up. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  emailInPanel: ALL,
  /** Device step-up on the Trusted device profile (30 Nov, owner: "the user not only can set up the device profile but
   *  also set up … the step-up … reuse the device profile"): under Registration MFA method, "Medium risk device" (Ask for
   *  MFA / Deny) and "High risk device" (Deny / Ask for MFA); low continues. A rule whose If names the profile shows it
   *  read-only in Then ("Step-up from <profile>", Edit in profile) in place of the Device risk field, and the engine
   *  applies it before the rule's Then. device-step-up.ts. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  deviceStepUp: ALL,

  /* The testers' sheet, 28 Nov 2026 ("Missing Test Cases, Attributes, settings (Policy Engine)"). Each entry is one fix
     from it. All Design only until the owner has checked them. */

  /** Zones → IP networks: an address already inside a range or network in the list is refused ("Already covered by
   *  …"), as a place inside a listed country is; a wider range added later keeps the narrower rows, each with a quiet
   *  "In …" pill (the 23 Sep locations ruling). Sheet: Zones #23. Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  ipCoveredByRange: ALL,
  /** Zones copy: the list's search says "networks or locations" (the tab's word), and the page and the IP note say how
   *  a zone matches (a network AND a location; an empty half matches any). Sheet: Zones #18, #25. Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  zonesCopy: ALL,
  /** Search matches names only: Authentication methods (not a method's description) and templates (not the line under
   *  the name), on the Templates page, the store and the builder's gallery. Sheet: MFA search, template search. Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  searchByName: ALL,
  /** A number condition (device risk score, user risk score …) set twice in one rule is a gap: the rule is not
   *  Complete and says "Device risk score is set twice. Keep one." Sheet: "above 70 AND above 69". Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  numberTwiceGap: ALL,
  /** Remember MFA takes a number and a unit (Minutes / Hours / Days) in one box, like the zone Range (owner, 28 Nov:
   *  "Number + unit"). Old rules stored in days read as days. Sheet: Remember MFA in days only. Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  rememberUnits: ALL,
  /** The Device Agent runs on Windows, macOS and Linux (owner, 28 Nov): the agent-based note says so, and a Linux OS
   *  version signal joins the device attributes. Sheet: agent download, "Linux agent not visible". Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  agentAllPlatforms: ALL,
  /** Device profile roster: "Download sample CSV" beside Upload CSV. Sheet: "sample csv". Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  rosterSampleCsv: ALL,
  /** All Policies → More filters gains "Two-step" (a rule asks for a second factor) and "Conditions" (a rule has a
   *  zone, device, risk or time condition: the old adaptive authentication). Sheet: 2FA / Adaptive filters. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  mfaConditionFilters: ALL,
  /** The builder's template gallery: a card on My templates has Remove from templates. Sheet: "remove from template
   *  option is not present in my templates". Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  galleryRemoveTemplate: ALL,
  /** Migration: an Adaptive Access policy no App Login policy uses is said to stay behind. Sheet: time restriction
   *  policy assigned to no App Login policy. Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  migrationUnattached: ALL,
  /** Authentication methods, from the sheet's Authentication Methods Issues: one OTP length and validity for every
   *  OTP method (SMS and Email families share it, as the old console did); the transactions chip names its pool and a
   *  method with none left says so on its card; "Configured" on the user's set-up methods; RSA named "RSA Authenticator
   *  (SecurID)" everywhere, its Base URL required; Device profile expiry 1 to 365 days with the range in the hint;
   *  wording fixes; Manage tokens leads back to Authentication methods. Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  methodsSheetFixes: ALL,
  /** Passkeys and FIDO2 / Passkey told apart (owner, 28 Nov: "keep both, make it clear"): Passkeys signs in without a
   *  password and has its own icon; FIDO2 / Passkey is a second step after the password. Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  passkeysApart: ALL,
  /** End users may turn two-step verification on or off for themselves, if the admin allows it (owner, 28 Nov: "Yes,
   *  if the admin allows it"): a General settings switch, and the switch on the user's Two-step verification page.
   *  Every line on the owner's word (1 Dec, "push the testers sheet fixes to all lines too"). */
  userTwoStepSwitch: ALL,
  /** Whitelist and blacklist inside each zone (30 Nov, owner: "based on the IP or location, they can add it to the
   *  whitelist and blacklist inside each and every zone"; then: deny before any rule, the console's words, a pick on each
   *  row). Every IP and Locations row of a zone gets an Access pick, Allow (Whitelist) or Deny (Blacklist), stored in
   *  `Zone.deny`. A blacklisted entry is no part of the zone's match, and Access checks refuses a sign-in on it in any
   *  policy that names the zone before a rule runs (simulate.ts `blacklistOf`). Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  zoneBlacklist: ALL,
  /** Network zone and Device profile conditions read "=" (30 Nov, owner: "the operator can be just like zones = this.
   *  Same goes for device"). The operator is a fixed "=" with no menu; a rule stored with "not in zone" / "does not
   *  match" reads "≠" and keeps its menu so it can be put right. Zones are a multi-select; device profiles are too for
   *  Device health, but a Trusted device is picked alone ("for trusted device it has to be a single selector").
   *  Reverses the 28 Nov one-zone/profile-per-condition pick for zones and device health. library-equals.ts. Every line on the owner's word (1 Dec, "update the developer and the tester"). */
  libraryEquals: ALL,
  /** The If menu trimmed to seven rows (1 Dec, owner: "we only get … network zone, and … two types of device profile …
   *  an option of time, email as a user attribute, username as a user attribute, one custom attribute. That's it.
   *  Remove all the rest"): Network zone, Device health, Trusted device, Sign-in time, Email, Username, one custom
   *  attribute. Device profile is two rows over the one stored type, each offering only its own profiles: Device
   *  health is ticked, several at once; a Trusted device is picked alone. A rule that already holds a withheld
   *  condition still reads and runs. condition-trim.ts. Every line on the owner's word (2 Dec, his picks of what to move). */
  conditionTrim: ALL,
  /** Device health's operator is a dropdown of Compliant · Not compliant (16 Dec 2026, owner, on the If row's fixed
   *  "Equals": "add a dropdown with two options… change this part for device health"). The words only: the stored
   *  operator stays `matches` / `does not match`. Trusted device and zones keep "Equals". library-equals.ts
   *  `HEALTH_COMPLIANT`, ConditionPopover.tsx. Design only until he checks. */
  healthCompliantOp: ALL, // every line on the owner's word, 17 Dec 2026
  /** A note under a Network zone, Trusted device or Device health condition saying what is checked before the rule,
   *  from how the zone or profile is set up now (1 Dec, owner: "an IP address that can be blocklisted in any network
   *  zones … the user should know that if this IP address ever hits, no matter what, it will go into deny"): a zone's
   *  blacklisted entries by name, a Trusted device profile's step-up by level, a health profile's fix period. With it
   *  the Device step-up card leaves Then (owner: "remove the warning for the device risk score … in the then part,
   *  because we already added the information part"). It was an ⓘ at the end of the row at first; he asked for "a good
   *  note that the user should read", so it is the common Note, shown only where there is something to read, with the
   *  list behind Read more. checked-first.ts. Every line on the owner's word (2 Dec, his picks of what to move). */
  checkedFirst: ALL,
  /** The email on a rule's Then is the default, to look at and not to change (1 Dec, owner: "this is a view-only
   *  default. The user can't edit, only see"): its row says View and opens the mail as it will land, with Close. The
   *  words are changed on the Sign-in Messages page. board/email-on-then.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  emailViewOnly: ALL,
  /** Replace policy works again in the application page's split button, where it was drawn disabled with an "On hold"
   *  pill since 27 Oct (1 Dec, owner, on that row: "make this active"). It opens the Replace popup, as before the hold.
   *  app-policies.ts `HEAD_REPLACE_ON_HOLD`. Every line on the owner's word (2 Dec, his picks of what to move). */
  replaceActive: ALL,
  /** The Trusted device profile asks one thing about MFA, "Step-up MFA method": the method a person completes to
   *  register a new device, and again when the device's risk is medium; a high risk device is denied (1 Dec, owner, on
   *  High risk device: "Hide this, they don't need this", then on Registration MFA method and Medium risk device:
   *  "Combine both into one and give it a good heading"). The Medium and High fields are not drawn, and the step-up is
   *  read from the one answer. device-step-up.ts. Every line on the owner's word (2 Dec, his picks of what to move). */
  stepUpOneField: ALL,
  /** A rule a save or an activate was refused over says why on its card: that it cannot be saved or activated, and the
   *  least it needs (1 Dec, owner: "add a note with a card at the bottom of the card … the red thing is not enough").
   *  Never on a rule nobody has tried to save (same day: "every time, I can see this thing … add it while only
   *  activate policy. It will showcase for a few times and then can hide"): the full note stands at the open card's
   *  foot for a few seconds after each refusal, then folds away, and one small pill in the head ("Needs Who and Then")
   *  stays until the rule is fixed. rule-gaps.ts `cardGapNote`, `noteRefusedSave`. Every line on the owner's word (2 Dec, his picks of what to move). */
  cardGapNote: ALL,
  /** "Nothing else matched" carries what it decides on its head, in the card's own colour, so the folded card says it
   *  too (1 Dec, owner: "if nothing is matched, add the deny in this state anyway"). RuleCard.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  terminalOutcome: ALL,
  /** A new rule's Who starts empty and has to be answered: the panel asks "Choose who this rule is for", the card says
   *  "Not chosen yet", and a save is refused until the admin picks groups, people or Default (1 Dec, owner: "by default,
   *  make this empty … not like by default we are assuming", then "only the if part can be empty. The rest … the user
   *  will fill it by himself"). If stays optional. `Rule.whoOpen`, board/rule-gaps.ts. Every line on the owner's word (2 Dec, his picks of what to move). */
  whoStartsEmpty: ALL,
  /** "Nothing else matched is now Deny" sits in the canvas's bottom left corner as a plain card, over no rule, and
   *  without its tinted band and rings (1 Dec, owner: "move it somewhere else, maybe on the left or at the bottom.
   *  Don't disturb the card", and of the rings: "this feels broken"). board/default-flip-note.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  flipNoteDocked: ALL,
  /** The rule panel's empty states say their two sentences on two lines: the fact, then what to do (1 Dec, owner, of
   *  Who's: "make it two liner. Move the default part down", then of If's: "same for this"). board/WhenEditor.tsx;
   *  Who's is already Design only by `whoStartsEmpty`. Every line on the owner's word (2 Dec, his picks of what to move). */
  blankTwoLines: ALL,
  /** While the open rule has unsaved changes and the bar is held back, Activate policy stays the primary button,
   *  dimmed, as it is when there is nothing to save, where it turned into a grey outline beside Save draft (1 Dec,
   *  owner: "don't make all those deactivate. Just make it like a disabled mode, as we used to have in the normal
   *  state"). board/BoardBar.tsx. Every line on the owner's word (2 Dec, his second round of picks). */
  stoppedKeepsLook: ALL,
  /** The showcase opens on a migration review under way: twelve moved policies To review, and of the rest two approved
   *  for each one rejected, every rejection with a reason an admin would give and a request number (1 Dec, owner:
   *  "maybe 12 of them can be in review. The rest … divided into approved and rejected … add some rejected with some
   *  good details for why they are rejected"). migrate/experience.ts `seedReviewMix`. Every line on the owner's word (2 Dec, his second round of picks). */
  reviewMixSeed: ALL,
  /** Contact support on the migration's Reject card opens a pop-up, "Send rejected policies to support": the
   *  rejected policies as a read-only list (policy, the reason given at the rejection, status and request number),
   *  each row opening in place to preview the old policies it came from and the rules it became, then one optional
   *  message and Send to support, which makes one request for every rejected policy not yet sent. They then read
   *  "With support" with the request number until a fix returns them to To review (1 Dec, owner: "a showcase of …
   *  rejected policies … add an option to send it to our contact support"; round one had ticks, a Reply to address
   *  and a detail panel, and he cut it back the same day: "Simplify it, make it read-only … just any message will
   *  be enough … maybe as an accordion"). migrate/contact-support.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  contactSupport: ALL,
  /** A refused Save or Activate says why in ONE place, by whether the rule panel is open. Open: the reasons are
   *  under the panel's fields and nowhere else, so no card wears a red edge, a pill or a note. Closed: every card
   *  with something missing says so itself, and the panel stays shut. It used to open the panel on the first
   *  unfinished rule and mark the cards as well (2 Dec, owner, for the team: "separate the behavior based on whether
   *  the right-hand panel is open. When the panel is open, the message should appear only there. When the panel is
   *  closed and the user tries to activate the policy, we throw the error on each card"). board/rule-gaps.ts
   *  `GAPS_BY_PANEL`, board/BoardBuilder.tsx `refuseGaps`. Every line on the owner's word (2 Dec, his second round of picks). */
  gapsByPanel: ALL,
  /** An empty part of a rule asks for attention where it is. In the panel, a section with something missing turns red
   *  at its heading, its guide rule and its empty box or choice cards, and the reason under it is red with a mark. On
   *  the canvas, a card says it in one red line at its foot, and the head's second pill ("Needs Who and Then") and
   *  the timed note are gone (2 Dec, owner, for the team: "this is not enough … they want immediate attention that
   *  those specific fields are empty", then "instead of adding a new pill, just trim and minimize the bottom with a
   *  one liner … two pills feel unnecessary"). board/rule-gaps.css, board/RuleCard.tsx `GAP_ONE_LINE`. Every line on the owner's word (2 Dec, his second round of picks). */
  gapsLoud: ALL,
  /** Choose groups on a rule whose Who has not been chosen yet opens with nothing ticked, Default included, and its
   *  button says Save, held until a group or Default is picked. It opened with Default ticked and "Apply to everyone" as
   *  the one way on, which assumed everyone for the admin (2 Dec, owner: "don't force the user to apply to everyone. We
   *  changed the default policy attached by default"). Default is still there to tick. board/WhoEditor.tsx. Every line on the owner's word (2 Dec, his second round of picks). */
  whoNoForcedDefault: ALL,
  /** The If menu's one custom attribute is the row "Custom attribute", with no family tag under it, and the condition
   *  is named so in its field. It read "Clearance" with a "Custom attribute" tag (2 Dec, owner: "we can call it custom
   *  attribute directly without any tag"). screens/ConditionPopover.tsx. Every line on the owner's word (2 Dec, his second round of picks). */
  customAttrPlain: ALL,
  /** Sign-in time has Per day again: the tick is back under Days, and ticking it gives each day its own hours. It
   *  opens as one range unless the days already differ. `noPerDay` hid it on every line on 30 Nov (2 Dec, owner:
   *  "bring back the per day part here as well, used to have"). screens/schedule-picker.tsx. Every line on the owner's word (2 Dec, his second round of picks). */
  perDayBack: ALL,
  /** Remember MFA and Force MFA on each login are exclusive: ticking one unticks the other. Both could be on, and
   *  Force then quietly won (2 Dec, owner: "both … can be enabled simultaneously. We should enforce a mutual
   *  exclusivity restriction on the frontend so that enabling one option automatically disables the other").
   *  screens/board/WhatEditor.tsx. Every line on the owner's word (2 Dec, his second round of picks). */
  mfaExclusive: ALL,
  /** Policy › Sign-in Messages is locked in the side nav on every line, like a row with no page: not needed for now
   *  (2 Dec, owner: "hide this or lock this for 3 roles, not needed as of now"). The page is kept. rail-lock.ts
   *  `LOCKED_EVERYWHERE`. Every line on the owner's word. */
  lockSignInMessages: ALL,
  /** Force MFA's two options, the live console's "On Every Login Attempt" and "Once per Session", as choices of "Ask
   *  for the second factor": Every sign-in, Once per session, or Once, then remember this device for. Stored on the rule
   *  as `forceMfaScope` beside `forceMfaEachLogin` (2 Dec, owner: "force MFA sub-options are missing", with the
   *  console's dropdown: "Control how often users are asked to complete MFA when accessing this application").
   *  screens/board/WhatEditor.tsx `MfaAsk`. Every line (2 Dec, owner: "Move to all lines"). */
  forceMfaSession: ALL,
  /** The second factor's settings in the live console's own names, helper sentences and order (Policies › App Login
   *  Policy › Edit Login Policy, read 2 Dec): Allow end users to enable/disable 2-Factor Authentication (MFA) with its
   *  warning, Remember MFA Verification in days, hours and minutes, Force MFA with On every sign-in attempt / Once per
   *  session, and Allow MDM-managed devices, which the builder did not have. Remember and Force stay one or the other
   *  (`mfaExclusive`). "login" in the console's words is said "sign-in" (copy rule). The console shows no settings of
   *  its own inside any of its 21 MFA methods. (2 Dec, owner: "pick the name and subheading from our product, no need to
   *  change anything, just fit this inside the 2FA part".) screens/board/WhatEditor.tsx `MfaConsole`. Every line (2 Dec, owner: "Move to all lines"). */
  mfaConsoleWords: ALL,
  /** Remember MFA is set in three fields, days, hours and minutes, as the live console's "Remember MFA Verification"
   *  is. It was one number and a unit (2 Dec, owner: "remember MFA only provides support for days input, there should
   *  be three input fields: days, hours and minutes"). Stored as one window (remember.ts `spanPatch`), so every reader
   *  still reads it. Every line on the owner's word (2 Dec, his second round of picks). */
  rememberDhm: ALL,
  /** The three MFA options under the second factor, made one short block: "Ask for the second factor" with two
   *  choices, Every sign-in (Force MFA on each login) or Once, then remember this device for [days] [hours] [minutes]
   *  (Remember MFA), and Allow end users to disable 2FA as one plain row. No sentence under any of them; each keeps its
   *  explanation behind its ⓘ (2 Dec, owner on the three checkboxes with their sentences: "fix the whole experience
   *  for this part, feels very confusing and complicated and too much content"). The rule keeps its fields
   *  (`rememberMfa`, `forceMfaEachLogin`). screens/board/WhatEditor.tsx `MfaAsk`. Every line on the owner's word (2 Dec, his second round of picks). */
  mfaAskSimple: ALL,
  /** Contact support on the Reject card opens one small confirm that previews the rejected policies going (name,
   *  application, the reason given at the rejection), each with Move to review, which takes it off the request and
   *  back to To review; then Send to support makes one request. The list pop-up (`contactSupport`) is not opened
   *  where this is on. 2 Dec, owner: ideas A and D of four sketches first (a Send to support tick in Reject and a
   *  tracker strip); the same day the team dropped both ("they don't want this", "remove or hide") and asked for the
   *  list in the confirm ("a list of the policies they want to send as a preview … the user can remove some … move
   *  back to review"). migrate/support-tracker.tsx. Every line on the owner's word (2 Dec, his second round of picks). */
  supportAtReject: ALL,
  /** Device health and Trusted device each draw their own mark in the builder: the monitor with a tick and the
   *  fingerprint, the same two the Device profiles page gives its two kinds (`MODE_ICON`). Both rows drew the one
   *  Device profile mark, because they are two rows over one stored type (1 Dec, owner: "Is the icon based on device
   *  and the trusted device?", then "Yes, separate icons"). On the If menu's rows, the condition's own field, the
   *  rule card and the profiles offered as values; the family pill keeps the shared mark. board/tones.ts
   *  `profileKindIcon`. Every line on the owner's word (2 Dec, his picks of what to move). */
  profileKindIcons: ALL,
  /** Add existing policy, with an inactive policy picked: the footer offers Add as inactive and Add and activate,
   *  where it had Add this policy alone. Adding an inactive policy left the application with a policy that decides
   *  nothing, and making it active was a second trip (1 Dec, owner: "this policy is inactive, right … you need an
   *  option … like 'Add and activate'"). Add and activate puts the policy on the application and makes it active in
   *  one write with one Undo, after the same checks an active policy's add runs. Not offered on a replace, nor for
   *  a policy already on other applications, where activating would start it deciding there too.
   *  screens/AddExistingPolicy.tsx, app-policies.ts `ADD_AND_ACTIVATE`. Every line on the owner's word (2 Dec, his picks of what to move). */
  addAndActivate: ALL,
  /** Replace policy opens as the side slider again, drawn like Add existing policy: the same cards (applications as
   *  logos, name and status, where it is, rules, audience) under the same search, the pick's details and rules, and
   *  Replace in the footer, which asks its one confirm over the slider. It was one centred popup since 26 Oct
   *  (`REPLACE_IN_POPUP`); that is kept for the other lines (1 Dec, owner, on the popup: "This should open as a slider
   *  as well", then, on the Add slider, "Like this"). app-policies.ts `REPLACE_IN_POPUP`,
   *  screens/AddExistingPolicy.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  replaceAsSlider: ALL,
  /** One pop-up at a time, everywhere: while a newer pop-up or slider is open over another, the one underneath is
   *  not drawn, and it comes back as it was when the newer one closes. A confirm over a slider showed both at once,
   *  with two orange buttons in view (1 Dec, owner, on "Save the applications?" over Add existing policy: "the
   *  background should be closed … this is a global change. Can't showcase two types of pop-up together. Close the
   *  last one and only show the latest one"). Hidden, not unmounted, so the slider keeps its pick for Keep editing.
   *  dialog-chrome.ts `ONE_OVERLAY`, kit.css `[data-overlay-covered]`. Every line on the owner's word (2 Dec, his picks of what to move). */
  oneOverlay: ALL,
  /** An application's Policies tab shows the builder's Shared policy note on its read-only canvas when the policy
   *  is on more than one application: the same card, with the applications as logos, saying a change reaches all of
   *  them. The tab only said "and 1 more" in the start node (1 Dec, owner: "here we can showcase the shared policy
   *  easily because of view-only mode … the sticky note that can be added here"). board/PolicyNotice.tsx
   *  `SharedPolicyNote`, screens/app-policy-view.tsx. Moved to every line on 2 Dec; back to Design only on 8 Dec (owner:
   *  "hide it on the app page too", after the builder canvas's note, `sharedNoteOnCanvas`). Back to Design only in the owner's 9 Dec review of the day's push. */
  sharedNoteOnApp: ['design'],
  /** Discard is back in the builder's bar while a policy is being edited, beside Save draft. It was kept out of
   *  "View and edit" since 24 Nov; a saved draft then had no way to be thrown away from the bar (1 Dec, owner: "add a
   *  discard button, we had one before, add that"). Unsaved edits are rolled back with Undo; a saved draft asks its
   *  confirm first, as before. screens/board/BoardBuilder.tsx `DISCARD_IN_EDIT`. Every line on the owner's word (2 Dec, his picks of what to move). */
  discardInEdit: ALL,
  /** The application head's two status pills, Active and Has draft, stand a small gap apart; they touched (1 Dec,
   *  owner: "fix this, two pills stick together"). screens/app-policy-view.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  statusPillGap: ALL,
  /** The application head's "Draft changes not published" note is general: one sentence that the policy has saved
   *  changes that are not active yet, and Review in builder as the note's own button at its end. It listed each
   *  added and removed rule, with the link on a line of its own under them (1 Dec, owner: "this should have general
   *  info, not detailed, no need to add what's inside, just a general message with Review, and move the button,
   *  utilize the space well"). The detail is in the builder. screens/app-policy-view.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  draftNoteGeneral: ALL,
  /** The Design line's side nav is locked the way Dev handoff's is: a row whose page only Design has (the admin
   *  pages, Risk signal profile, External Hooks) is greyed with a lock, as a row with no page is for the other
   *  lines. What is being worked on stays open: Dashboard, Apps, All Policies, Zones, Device profiles, Sign-in
   *  Messages, Authentication methods, Users and Groups, as on Dev handoff (1 Dec, owner: "lock all the other screens and only keep the
   *  screens like All Policies … Zones, Device Profile, whatever we are currently working on in dev mode … for the
   *  side nav for design same like developer, will unlock when needed"). Unlock one by adding it to rail-lock.ts
   *  `DESIGN_OPEN`. The pages are kept; only the rail's way in is locked. Design only. */
  designRailLock: ['design'],
  /** A template card keeps a third of the row in every template popup, however few cards there are. One card alone
   *  was stretched across the whole popup, and past 600px turned into a wide two-column card (the 2 Nov rule, "fewer
   *  share the row rather than leave a gap"). Now the empty places stay empty and a lone card is the size of any
   *  other (1 Dec, owner: "I don't like this idea, remove it globally. I don't want one card to be stretched like
   *  this. Add a max width"). create/create.css `.bmarket.is-even`, template-phase.ts `CARDS_EVEN_WIDTH`. Every line on the owner's word (2 Dec, his picks of what to move). */
  cardsEvenWidth: ALL,
  /** Step-up MFA method, on a Trusted device profile, shows its info mark and a fuller tip: what step-up is, when it
   *  is asked, what happens at the other two risk levels and what the pick means. The device profile pages hide every
   *  info mark (device-fingerprint-v2.css), so the tip this field already had could not be reached; this one field
   *  is let through (1 Dec, owner: "add tooltip with explanation, with context, what it does and all").
   *  device-step-up.ts `STEP_UP_TIP_SHOWN`, screens/device-profile-parts.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  stepUpTip: ALL,
  /** "Some checks did not pass" says it in one general sentence, with no person, device or outcome named. It named
   *  the first failed check in full and counted the rest (1 Dec, owner: "give a generic one, same like what we did
   *  for zone and trusted device, they don't want all this details"). The checks themselves are read in Access
   *  checks. screens/guard-page.tsx `GUARD_GENERIC`. Every line on the owner's word (2 Dec, his picks of what to move). */
  guardGeneric: ALL,
  /** A Deny's Then is the Deny tile and its Deny message box, as it was before the previewed Deny screen card (1 Dec,
   *  owner: "give me the old version for this Deny … the Deny and the Deny message box, that much only. This we can
   *  propose later in the discussion when we try to improve the whole app, or maybe in later phases"). The Deny screen
   *  card and its editor are kept for that phase. board/WhatEditor.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  denyMessageOnly: ALL,
  /** Then's setups each under its own head, in the add-on row the email already has: Sign-in factors, Deny message
   *  and Email notification (1 Dec, owner, on the Deny message box: "redesign this part similarly to how we have the
   *  email … segregate all three … three actually different setups"). An Allow has the first and the last.
   *  board/WhatEditor.tsx `FactorsSetup`. Every line on the owner's word (2 Dec, his picks of what to move). */
  thenSetups: ALL,
  /** Email notification as one checkbox, "Send an email notification"; ticked, who gets it and a View email button,
   *  and nothing else (1 Dec, owner: "a checkbox … on click on the checkbox, you can just add a basic 'View email' …
   *  this can be simplified"). The events, admin addresses and daily summary follow the default setup; their fold is
   *  kept for the fuller version. board/email-on-then.tsx. Every line on the owner's word (2 Dec, his picks of what to move). */
  emailSimple: ALL,
  /** The Dashboard's sign-in widgets read the engine's modelled week, the one Sign-in activity lists, weighted up to a
   *  week's volume: every total, reason, app, place and person on the board matches the page one click away, a
   *  blocked reason opens the page filtered by it, and the page says the week's weighted totals beside its sample
   *  (2 Dec, owner: "Board follows the engine"). dashboard/week.ts, sources.ts `useSignIns`. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardOneStory: ALL,
  /** Add widgets' pictures are the widget itself, whole, on a quiet canvas, in its own colours and numbers, lifting a
   *  little on hover (2 Dec, owner: "for the widget, I need better illustrations"; the layered first round was "very
   *  busy … something is hidden"). dashboard/pictures-live.tsx. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardPictures: ALL,
  /** Layouts by use case, each with its own picture built from real widget faces, and a preview before a layout
   *  replaces the board (2 Dec, owner: "better templates in terms of their use cases … their own"; "the SVGs … look
   *  very nested and very flat"). dashboard/templates.ts `USE_CASES`, Gallery.tsx. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardUseCases: ALL,
  /** The board arrives widget by widget, charts draw as they come into view, and a Live switch lets new sign-ins
   *  arrive while it is on (2 Dec, owner: "more alive … more animation, more interaction"). Dashboard.tsx, live.ts.
   *  Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardAlive: ALL,
  /** Customize: two widgets are easy to put in one row. Over a widget alone in its row, its left half drops beside it on
   *  the left and its right half on the right (thin bands top and bottom still stack); in a row of several, the sides
   *  are wider. A row's menu gains Join with the row below (2 Dec, owner: "whenever I try to add something, both take up
   *  two full rows … I wanted to combine into one, but I cannot … it goes up or down"). Board.tsx, layout.ts joinRows.
   *  Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardCombine: ALL,
  /** While the move runs, an app whose only new policy is a moved draft is still decided by its old policy (the
   *  countdown's promise), so the new engine's modelled week leaves its sign-ins out: Sign-in activity and the Dashboard
   *  say the sign-ins the new policies decide. The spare apps, "apps which are not used" (spare-apps.ts), have no
   *  sign-ins until a policy takes one. Any other app with no policy is still Blocked (noGlobalDefault). Apps
   *  without a sign-in policy says "Old policy decides" on those apps (3 Dec, owner: "Yes, start" on the demo story:
   *  the board read 92% blocked because every moved draft blocked its app). sign-in-tests/activity.ts onOldPolicy.
   *  Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  oldPoliciesDecide: ALL,
  /** Each modelled sign-in stands for as many of the week's as that kind of sign-in really makes: one from the office on
   *  a managed device is common, one from a Tor exit at 02:40 is rare, and someone outside an application's audience
   *  seldom tries it. The engine's decisions are unchanged; only how much of the week each one is. Sign-in activity, the
   *  Dashboard, an application's Policies tab and Past sign-ins all read these weights, so they still agree (3 Dec,
   *  owner: "Yes, weight it"). testing/test-dock.ts realWeight. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  weightedWeek: ALL,
  /** Dashboard round 2 (3 Dec, owner: "Yes, Round 2"; "more useful functions"). Press an app, a country, a reason or a
   *  person on the board and every widget that reads the week narrows to it; a chip in the bar clears it. dashboard/
   *  filter.ts. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardFilter: ALL,
  /** A ⋯ in each widget's head, shown on hover or focus: Expand (the widget large, in a dialog) and Download CSV where
   *  it has rows to give. dashboard/widget-csv.ts. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardTileMenu: ALL,
  /** Policy changes as thin marks on Sign-ins over time; the readout names the change at its moment. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardMarkers: ALL,
  /** Four more widgets in the library: Identity score with its top fixes, Attack detections, Locked-out users and
   *  Sign-ins on a map. dashboard/widgets-more.tsx. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardMoreWidgets: ALL,
  /** Dashboard round 3 (3 Dec, owner: "Yes, Round 3"). Wall mode, from a dashboard's ⋮: the board on the whole window,
   *  Live on, a strip that hides when the mouse rests, a slow scroll when the board is taller than the window, and an
   *  optional turn through every dashboard. dashboard/Wall.tsx. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardWall: ALL,
  /** Share, from a dashboard's ⋮: people from the directory, each Can view or Can edit. dashboard/ShareDialog.tsx.
   *  Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardShare: ALL,
  /** Email report, from a dashboard's ⋮: who gets it, how often, when and as what, beside a preview of the email
   *  with the dashboard's own first screen. dashboard/ReportDialog.tsx. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardReport: ALL,
  /** A visit with no Dashboard of its own yet opens on the New one, not Classic: the version shown outside the team
   *  is the one people meet first (3 Dec, owner: "Yes, start" on the demo-readiness pass). A pick already made is
   *  kept. dashboard/model.ts defaultPrefs. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardNewFirst: ALL,
  /** The round 2 widgets lead somewhere (3 Dec, owner: "Yes, build them"): an attack opens the refusals it matches in
   *  Sign-in activity (or Authentication methods, for MFA fatigue), a locked-out person opens the user list searched
   *  to them, and each Identity score fix opens the screen that fixes it (the moved drafts, the first app with no
   *  policy, Authentication methods). dashboard/widgets-more.tsx. Design and Dev handoff on the owner’s word (3 Dec, "Yes, widen all"). Every line on the owner's word (7 Dec push). */
  dashboardDrills: ALL,
  /** Apps without a sign-in policy lists only the apps nothing decides: an app whose only new policy is a moved draft
   *  is left out, its old policy still deciding (oldPoliciesDecide), and Policy coverage names those apart as "Old
   *  policy decides". The list's count is then coverage's Policy not active plus No policy, where it read 57 against
   *  coverage's 6 (3 Dec, owner: "Yes, fix it"). dashboard/sources.ts policyFacts. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  appsWithoutCount: ALL,
  /** Apps without a sign-in policy lists the apps whose sign-ins were refused most first, then the rest in their old
   *  order. Workday, the one app behind the week's refusals, was 7th, under the fold, after four apps nobody signs in
   *  to (3 Dec, his "keep building"). dashboard/widgets-activity.tsx `AppsWithout`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  appsWithoutOrder: ALL,
  /** Apps without a sign-in policy: an app whose policy is not active yet says Open policy and opens that policy in
   *  the builder, where Activate policy is. Add policy took it to the app's Policies tab, though it had one (3 Dec, his
   *  "keep building"). dashboard/widgets-activity.tsx `AppsWithout`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  appsWithoutOpen: ALL,
  /** Why sign-ins were blocked, when every refusal has one reason: the reason is said once, as the caption, and the
   *  bars say where the refusals happened, by app, most first, "No active policy" beside an app none decides. One bar
   *  at 100% said nothing new and repeated the Blocked sign-ins total. A bar narrows the board to its app; Download
   *  CSV gives the same rows (3 Dec, his "keep building"). dashboard/week.ts `refusedByApp`, widgets-activity.tsx
   *  `Blocked`, widget-csv.ts. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  blockedWhere: ALL,
  /** A refusal by Nothing else matched names what the person missed, not "No rule let this person in": of the rules
   *  that would have let them in and were for them, the one they came closest to (fewest failing conditions on its
   *  closest card, the earlier on a tie) names its first failing condition, so "Device does not meet the requirement"
   *  where only a corporate device was let in. Only rules for other people says "This group is not allowed". No policy,
   *  or no rule that lets anyone in, keeps "No rule let this person in". A zone blacklist refusal says the network or
   *  place. Sign-in activity, the Dashboard and Check access's Why read it alike (3 Dec, owner: "Yes, try it", against
   *  DENIAL-REASONS.md's default-deny). testing/deny-reason.ts `nearestMiss`, sign-in-tests/activity.ts,
   *  sign-in-tests/deny-reason.ts. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  nearestMiss: ALL,
  /** Risk signals counts the engine's week, not a share of a made-up total: the signals the modelled sign-ins raised,
   *  read off their own facts (an unregistered device, a country that is not the tenant's, an anonymiser, a time outside
   *  working hours). The place signals add up from the same split Where sign-ins come from and the map show, so
   *  "Anonymous network" says one number on Threat watch. Impossible travel goes: no single sign-in shows it. week.ts
   *  `signalsOf` / `signalsFor`, widgets-activity.tsx `RiskSignals`, widget-csv.ts (3 Dec, his "keep building").
   *  Every line on the owner's word (9 Dec push: "they want all the changes"). */
  dashboardSignals: ALL,
  /** The Dashboard's Check access widget answers Help desk's "Why can this person not sign in?": Run also says the
   *  person's last sign-in to the app this week as Sign-in activity lists it (its result, the reason it was refused,
   *  when and from where), and the widget's Access checks link opens Check access on that sign-in, where Why says the
   *  same reason. A run with only a person and an app mostly says "Depends". Run still runs it, nothing on a pick.
   *  week.ts `lastSignInOf`, sources.ts `wholeRowsOf`, widgets-admin.tsx `CheckAccess` (3 Dec, his "keep building").
   *  Every line on the owner's word (9 Dec push: "they want all the changes"). */
  checkLastSignIn: ALL,
  /** A layout card's picture is a simple animated illustration of that layout's own job, one per layout, rather than
   *  the layout's first screen scaled down (3 Dec, owner: "looks very much content, can't see anything"; he picked one
   *  per layout). It plays when the card is pointed at or focused. dashboard/layout-art.tsx, Gallery.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  layoutArt: ALL,
  /** A layout's preview fills the window: the board drawn at the size it will have, scrolling, under a sticky bar with
   *  Back and the one button that uses it (3 Dec, owner: "a full preview with scroll"). The gallery stays open under it,
   *  so Back lands where you were. LayoutPreview.tsx `FullPreview`, Gallery.tsx, Market.tsx `covered`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  layoutPreviewFull: ALL,
  /** Add widgets is a panel on the right with the board beside it, not a popup over it (3 Dec, owner: "the whole popup
   *  stays so can't see any"; he picked side panel, board visible). Add puts the widget on the board at once,
   *  highlighted and scrolled to, and its card says Added. WidgetPanel.tsx, Dashboard.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  widgetPanel: ALL,
  /** In Customize the board shows where a widget can go: a dashed slot at the end of a row with room, "Add a row here"
   *  between rows, and a dashed "Add a widget" at the foot. Pressing one opens Add widgets for that spot, and what is
   *  added lands there (3 Dec, owner: all three). Board.tsx, Dashboard.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  boardSpots: ALL,
  /** A widget card in the Add widgets panel can be dragged onto the board and let go where it should go: a line shows
   *  the place, letting go over the panel or off the board puts it back, and what lands is marked New with Undo (3 Dec,
   *  owner picked "Drag from the panel"). Add stays for the keyboard. Library.tsx, Board.tsx `startNew`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  panelDrag: ALL,
  /** A widget carried in from the Add widgets panel makes room live, as moving a widget does: once the pointer rests on
   *  a place the board opens a slot there and the widgets beside it move aside, and letting go lands it in that slot. Over
   *  the panel or off the board the board goes back as it was (4 Dec, owner: "Yes, add it"). Board.tsx `carry`. Design
   *  only. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  panelDragLive: ALL,
  /** The simple email's body in the console's plain controls, in the grey panel Second factor settings uses: "Send to"
   *  as two ticks, then one line per recipient with the subject and a Preview link. It replaces the two icon cards and
   *  the inbox rows with avatars (2 Dec, owner: "feels very AI generic"). board/email-on-then.tsx `EMAIL_PLAIN`. Every line on the owner's word (7 Dec push). */
  emailPlain: ALL,
  /** Remember MFA Verification and Force MFA as one choice of three radios (Neither / Remember / Force) in place of
   *  two switches that could look like both can be on (2 Dec, owner: "the user may think both can be done together").
   *  The console's headings stay word for word. board/WhatEditor.tsx `MFA_ONE_CHOICE`. Every line on the owner's word (7 Dec push). */
  mfaOneChoice: ALL,
  /** A refused save's reason in the rule panel as a small card: white, a red edge and mark, the reason as its heading
   *  and, for Who and Then, one line on what the rule needs (2 Dec, owner, of the bare red lines: "add a good card …
   *  a little color … the user didn't get it properly"). No red fill (2 Dec ruling, gapsLoud). board/BoardBuilder.tsx
   *  `is-gap-cards`, WhoEditor.tsx, WhatEditor.tsx `GAP_CARDS`, rule-gaps.css. Every line on the owner's word (7 Dec push). */
  gapCards: ALL,
  /** Zones list: "From old policy" as a quiet caption with a history mark, not a grey chip that reads like the
   *  Networks / Locations values beside it (3 Dec, owner: "it's actually the same as the networks and locations").
   *  ZonesFinal.tsx `ZONE_OLD_TAG`, zones-final.css `.bz7__old`. */
  zoneOldTag: ALL,
  /** Nothing else matched: the decision chip on the head shows only while the card is folded; open, the body's
   *  "then Deny" says it (3 Dec, owner: "don't want 2 deny when open"). board/RuleCard.tsx `TERMINAL_CHIP_FOLDED`. */
  terminalChipFolded: ALL,
  /** Allow MDM-managed devices out of Second factor settings: a Then field of its own under the panel (3 Dec, owner:
   *  "Allow MDM-managed devices is not a part of" it). board/WhatEditor.tsx `MDM_OUTSIDE`. */
  mdmOutside: ALL,
  /** A zone or profile condition's fixed operator reads one word, "Equals", in place of "= is any of" (3 Dec, owner:
   *  "simplify the text and call it equals straight"). ConditionPopover.tsx `OP_EQUALS`. */
  opEquals: ALL,
  /** Email is the policy's, not the rule's: the rule's email tick and recipients give way to one Note (an email
   *  by the policy's decision; who gets it is in Settings > Notifications) (3 Dec, owner). board/email-on-then.tsx
   *  `EMAIL_NOTE_ONLY`. */
  emailNoteOnly: ALL,
  /** Second factor settings without the grey panel or heading: the rows sit under the Second factor field, shown only
   *  with a method (3 Dec, owner). board/WhatEditor.tsx `MFA_FLAT`, remember-units.css `.bb-mfa.is-flat`. */
  mfaFlat: ALL,
  /** 2FA tick first, then Remember / Force, each heading + line, set in under Second factor; MDM level with it (3 Dec). */
  mfaNested: ALL,
  /** Second factor → None confirms when settings would go, and keeps them for when a method is picked again (3 Dec). */
  noneKeeps: ALL,
  /** "Configure the Remember time period" heading over the Remember MFA days / hours / minutes fields (3 Dec, owner).
   *  board/WhatEditor.tsx `REMEMBER_SPAN_HEAD`. */
  rememberSpanHead: ALL,
  /** Nothing else matched's turn shown inside its card: an Allow | Deny switch whose thumb slides to the new outcome,
   *  one line and Done, in place of the note in the canvas corner (3 Dec, owner). board/flip-in-card.tsx. */
  flipInCard: ALL,
  /** The default's turn back as its note card, beside the Nothing else matched card on the left, top lined up, with a
   *  small pointer to it; it takes the place of the in-card strip (3 Dec, owner). board/default-flip-note.tsx
   *  `LinkedFlip`, default-flip.css `.bdfd.is-linked`, flip-in-card-store.ts `FLIP_IN_CARD`. */
  flipNoteBeside: ALL,
  /** A Trusted device condition's peek says the profile's one answer, "Step-up MFA method", and one line on when it
   *  is asked, in place of four risk-level rows the profile no longer lets anyone change (3 Dec, owner: "we have only
   *  one thing to show … only showcase a note"). Every line on his word the same day. checked-first.ts `setting`,
   *  board/card-peek-content.tsx `FirstSection`, checked-first.css `.cfn__setting`. */
  stepUpPeekNote: ALL,
  /** Settings > Notification: the events table takes the page's full width, not the 720px form column (3 Dec, owner:
   *  "Take full space man go full width"). admin/settings-page.tsx `NOTIFY_FULL`, admin-ops.css `.badm-ops__form.is-full`. Every line on his word
   *  the same day ("push the notification full width to all 3 roles"). */
  notifyFullWidth: ALL,
  /** The top bar's gear opens the Settings page (Account, Users, Security, Notification) on every line, though the
   *  other admin pages stay Design only (`adminPages`). Before this, Dev handoff's and Tester's gear was locked (3 Dec,
   *  owner: "Open Settings there"). Shell.tsx `SETTINGS_SCREEN`. */
  settingsEveryLine: ALL,
  /** Policy health splits its drafts: the admin's own unfinished drafts, and the policies moved from the old system
   *  that are not active yet, where the old policy still decides (3 Dec, owner: "Do 1, 2, 3, 5"). Every line on the owner's word (7 Dec push).
   *  dashboard/widgets-activity.tsx `Health`. */
  healthMovedDrafts: ALL,
  /** Needs attention: two or three lines worked out from the tenant, each with its own Fix, at the top of the
   *  Overview board (3 Dec, owner: "Do 1, 2, 3, 5"). Every line on the owner's word (7 Dec push). dashboard/attention.tsx. */
  dashboardAttention: ALL,
  /** Device health v2: a Stable / v2 dropdown on the Device profiles head; v2 is one operating system per device health,
   *  picked beside the name, with the dev team's app and Google / Apple checks (4 Dec, owner: "dropdown for both").
   *  Every line on the owner's word (7 Dec push). device-health-v2.ts, screens/device-health-v2-checks.tsx. */
  deviceHealthV2: ALL,
  /** Device health v2 in Okta's words: the operating system as a dropdown with no line under each option, and the
   *  checks named with Okta's own requirement sentences from its Admin Console ("Device must not be rooted", "Screen lock
   *  must be enabled", "OS version must be at least"), each `?` saying when access is denied (8 Dec, owner: "Make it a
   *  dropdown with no subheading", "Rename the attributes with context, check Okta how they did", "go through Okta …
   *  replace the attributes"). device-health-v2.ts `HEALTH_OKTA_WORDS`, screens/device-health-v2-checks.tsx `OsPick`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  deviceHealthOkta: ALL,
  /** Method switches say their state beside them: Allow / Deny on the admin's Authentication methods, Active / Inactive
   *  on the person's own Setup 2FA (4 Dec, owner: "for admin its allow deny, and for end users means active inactive").
   *  All three lines (4 Dec, owner: "add it to … 3 roles"). toggle-words.ts, kit.tsx Toggle `words`, screens/AuthMethods.tsx, screens/user-config.tsx. */
  toggleWords: ALL,
  /** The note under a zone or device condition (Trusted device, Device health, Network zone) at 14px in the body
   *  colour, not the 12px grey helper line (4 Dec, owner: "adjust the font size for trust device info. make it bigger
   *  and readable"). All three lines (4 Dec, owner: "add it to … 3 roles"). screens/checked-first-mark.tsx `READABLE`, checked-first.css `.cfn.is-readable`. */
  noteReadable: ALL,
  /** "Step-up MFA method" on a Trusted device profile is named "Registration and step-up MFA method", and its tip leads
   *  with the two cases it is asked in: a new device's registration and a medium risk device (4 Dec, owner: "rename to
   *  registrations and step up … for both registered and medium risk"). The Trusted device peek reads the same name.
   *  All three lines (4 Dec, owner: "add it to … 3 roles"). device-step-up.ts `STEP_UP_FIELD`. */
  stepUpRename: ALL,
  /** Ticking Force MFA while Remember MFA Verification is on asks first: "Turn off “Remember MFA”?", Cancel / Enable
   *  Force MFA, the owner's words (4 Dec, owner: "add this here specifically … a popup"). All three lines (4 Dec, owner: "add it to … 3 roles").
   *  screens/board/WhatEditor.tsx `MfaConsole`, `FORCE_CONFIRM`. */
  forceMfaConfirm: ALL,
  /** Email alerts on every Then, from a pop-up with the live console's "Email Alerts and Custom Error Message" fields in
   *  its order (to, when, and the deny message on a deny rule), in place of the note. One setup for the policy that
   *  every rule follows, the first rule saved sets it, and a rule can keep its own (4 Dec, owner: "add a button with a
   *  card and on click open a popup … first rule … flow through other rules … then they can change in each level").
   *  All three lines (4 Dec, owner: "add it to … 3 roles"). email-alerts.ts, screens/board/email-alerts-card.tsx, email-alerts-scope.ts. */
  emailAlerts: ALL,
  /** Add existing policy, trimmed: no application name under the title and no "lands" strip, and the shared-policy
   *  and names-another-application notes said inside the policy card, so the card comes first and the rules after
   *  it (4 Dec, owner: "no need … these two can merge inside the policy card"). All three lines (4 Dec, owner: "add it to … 3 roles").
   *  screens/AddExistingPolicy.tsx `TRIM`, sign-in-tests/PeekViews.tsx `Hero` notes. */
  addExistingTrim: ALL,
  /** Check access in three phases, redone 5 Dec ('Can you redo both the phases … Phase 2 and Phase 3 are the same'):
   *  Basics is Classic v2's cards under the Brief sentence; Explore is example sign-ins, Focus with lenses, Zones and
   *  Devices; All in is Aruna, Everyone and This week. With this off, every line sees the page exactly as it was.
   *  sign-in-tests/check-phase.ts `CHECK_PHASES`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  checkPhases: ['design'],
  /** The run says what really happened (5 Dec: 'the zone changes, the device profile changes, and the things we can
   *  actually implement'): a blacklist refusal named before any rule, v2 device health graded, step-up keeps the
   *  score, 'No policy covers …'. check-truth.ts `CHECK_TRUTH`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. Every line on the owner's pick, 11 Dec 2026 evening (Test sign-in's platform rows need it). */
  checkTruth: ALL,
  /** Example sign-ins on Check access (5 Dec: 'some recently added things to check the zones, check device profile,
   *  and some of the use cases'): the case shelf, Aruna's Run chips, This week. sign-in-tests/check-cases.ts
   *  `CHECK_CASES_ON`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  checkCases: ['design'],
  /** Check access v1 in the builder (6 Dec: 'a basic one inside policy builder … just a right side panel where we first
   *  add and then the same panel showcase the result'): the bar's Check access opens a form in the one right panel,
   *  Run swaps it for the result, at every builder version. Off: the canvas run as today. board/check-basic.ts
   *  `BUILDER_CHECK_PANEL`. Design only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  builderCheckPanel: ALL,
  /** The testing surface is called Simulator (6 Dec: 'they want a dedicated name called simulator'): the page, its crumb
   *  and search say Simulator; doors to it say Open Simulator / Open in Simulator. Check access stays the verb.
   *  sign-in-tests/names.ts `SIMULATOR_NAME`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  simulatorName: ['design'],
  /** "Sign-in simulator" for the page, "Simulate sign-in" for the verb that was "Check access" (owner, 7 Dec 2026: "this
   *  name is no use… what simulator"; "change the name of the check access to something as well"). names.ts. Back to Design only in the owner's 9 Dec review of the day's push. */
  signInSimulator: ['design'],
  /** While the builder's test panel is open the bar holds only "Exit simulation"; Discard, Save draft, Save and publish
   *  and the ⋯ return when it closes (owner, 7 Dec 2026: "inside check access we might not need all this… 3 dot also
   *  might not need"). board/BoardBar.tsx `CHECK_MODE_BAR`. Off on every line since later the same day (owner: "revert
   *  this change, just showcase all the buttons as we used to have and Test sign-in in active"): the full bar stays,
   *  Test sign-in pressed. Kept for a later phase: BoardBar's `CHECK_MODE_BAR` is pinned off, this entry stays. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  checkModeBar: ALL,
  /** The canvas bar's Questions waits for the run's answer, as Break-in attempts already did (owner, 7 Dec 2026: "until we
   *  get the result inside the canvas then only both buttons should visible"). layouts/focus2-canvasbar.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  barToolsAfterResult: ALL,
  /** The Sign-in simulator, slimmed (owner, 7 Dec 2026): two lenses, Steps and Map ("focus and tree only two types of view,
   *  and brief is what we have in focus"; "change the name for Focus and Tree to something else"); Examples · Result ·
   *  Zones · Devices as small tools on the canvas, not page tabs ("small tools inside the canvas … like Magnific,
   *  Freepik Spaces or Figma"); a blocked sign-in, once picked, takes its list off the screen ("only the canvas will be
   *  on focus"). check-view.ts `SIMULATOR_SLIM`, views/CanvasTools.tsx. Back to Design only in the owner's 9 Dec review of the day's push. */
  simulatorSlim: ['design'],
  /** The Simulator's views read Examples · Result · Zones · Devices, each with a caption under the bar, and the inner
   *  headings that repeated them drop (6 Dec, ruling d). sign-in-tests/check-view.ts `SIMULATOR_VIEWS`. Back to Design only in the owner's 9 Dec review of the day's push. */
  simulatorViews: ['design'],
  /** Live · Draft on the Simulator's Result when the deciding policy has a draft, with Same / Differs; a migrated draft
   *  reads "Old policy decides" (6 Dec). sign-in-tests/sim-compare.ts `SIMULATOR_COMPARE`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  simulatorCompare: ['design'],
  /** Example sign-ins in Approve and publish for migrated drafts, each case run with the policy as its substitute, and
   *  the Under review row menu naming Check access from names.ts (6 Dec). sign-in-tests/review-sim.ts
   *  `SIMULATOR_REVIEW`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  simulatorReview: ['design'],
  /** The builder's Check access result grows into the Simulator: Open in Simulator carries the sign-in to the page, and
   *  a Live / Today line compares the stored policy (6 Dec: 'we can expand the check access inside builder as well').
   *  board/check-basic.ts `SIMULATOR_BUILDER`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  simulatorBuilder: ['design'],
  /** 7 Dec 2026, owner ("go"): a missed rule's line in the v1 panel adds what the rule needs when its fact reads like a
   *  match ("Office network is in Corporate offices · Needs not in Corporate offices"). board/check-basic.ts `missLine`.
   *  Design only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  checkMissNeeds: ALL,
  /** 7 Dec 2026, owner ("add some animation and the preview of that sign-in here … the main problem is can't distinguish
   *  the hierarchy"): the v1 panel's result gets a tinted answer head, quiet section labels, the rules as one connected
   *  list with the deciding rule raised, a "What <name> sees" preview (brief-see.tsx `SeeScreens`) in place of Asked
   *  for, and a staged entrance. board/CheckBasicResult.tsx `PANEL_LOOK`. Design only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  checkPanelLook: ALL,
  /** 7 Dec 2026, owner ("move it"): in the Simulator's Result bar, Break-in attempts moves to the end as a quiet
   *  function button instead of first and filled (supersedes the 5 Oct "first and prominent" for this bar, Design only).
   *  sign-in-tests/layouts/focus2-canvasbar.tsx `BREAK_IN_LAST`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  breakInLast: ['design'],
  /** 7 Dec 2026, owner ("both of the views doesn't feel very complete … fix the alignment, functions, complete the whole
   *  view"): the Simulator's Brief lens made whole — aligned marks, the evidence under the answer, every outcome filled.
   *  sign-in-tests/views/BriefView.tsx `BRIEF_COMPLETE`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  briefComplete: ['design'],
  /** 7 Dec 2026, owner (same message): the Simulator's Tree lens made whole — one row, wired end to end, no repeated
   *  sign-in, cards aligned. sign-in-tests/layouts/TreeLayout.tsx `TREE_COMPLETE`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  treeComplete: ['design'],
  /** 7 Dec 2026, owner ("make this part of the simulator, not an option"): Examples · Result · Zones · Devices become the
   *  Simulator page's own tabs under its title, not a "View" picker in the bar. sign-in-tests/views/ViewSwitch.tsx
   *  `SIMULATOR_TABS`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  simulatorTabs: ['design'],
  /** 7 Dec 2026, owner ("Test sign-in they want to call this as of now"): the builder's own button, its panel heading,
   *  its T command and its exit say Test sign-in / Exit test; the Sign-in simulator page keeps Simulate sign-in.
   *  sign-in-tests/names.ts `BUILDER_CHECK`. Design only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  testSignIn: ALL,
  /** 7 Dec 2026, owner ("no need as of now, hide it… a later phase where we launch the full simulation can add this
   *  button then"): the builder test panel's "Open in sign-in simulator" door is hidden. board/CheckBasicResult.tsx
   *  `DOOR_LATER`. Design only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  checkPanelNoDoor: ALL,
  /** 7 Dec 2026, owner ("test sign-ins should have some limitation… in the middle of a rule create they can't test,
   *  they have to at least save the rule"): Test sign-in waits until every rule is whole and saved, and says which.
   *  board/test-availability.ts `TEST_SIGN_IN_GATE`. Design only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  testSignInGate: ALL,
  /** 7 Dec 2026, from the owner's ask to test the conditions the builder offers today: the test form's "Sign-in
   *  conditions" follow the If menu (condition-trim.ts) in its words and order. Network zone; the Device row named by the
   *  profile kind its rules check (Device health / Trusted device), the Trusted device step-up's risk score inside it
   *  rather than a row of its own; Sign-in time; and one row per attribute a rule reads (Email, Username, Clearance),
   *  which the run reads (sign-in-facts.ts `attributes`). Every surface that draws the form (sign-in-tests/TryPanel.tsx).
   *  Design only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  signInConditions: ALL,
  /** 8 Dec 2026, owner ("This should be added only if the user want so, by default this can be empty", and "select
   *  created zones and device profile, and can add all the type of attributes possible"): the test form's Sign-in
   *  conditions start empty; Add condition offers the builder's If menu, a row per pick with its Remove; a Network zone
   *  takes a created zone or a custom origin, a Device health or Trusted device one of the tenant's profiles of that
   *  kind or a custom device. sign-in-tests/condition-picks.ts, TryPanel.tsx `OnDemandConditions`. Design only until
   *  he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  conditionsOnDemand: ALL,
  /** 7 Dec 2026, owner ("a popup, then the user fills the form, then the animation, then the right side result with
   *  details… go through the whole rule one by one, check all the conditions inside it"): Test sign-in opens the form in
   *  a centred popup; Run plays the check on the board's own rule cards, rule by rule and condition by condition; the
   *  right panel then shows the detailed result. board/check-basic.ts `CHECK_ON_BOARD`, board/BoardCheck.tsx. Design
   *  only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  checkOnBoard: ALL,
  /** 8 Dec 2026, owner ("add a note here that application can't be selected, view only, and why"): Test sign-in's
   *  fixed Applications field gets a one-line note under it. sign-in-tests/TryPanel.tsx `APPS_FIXED_NOTE`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  appsFixedNote: ALL,
  /** 8 Dec 2026, owner ("here can add part of which group as well"): Test sign-in's Sign-in summary gets a Groups row
   *  under Person, every group the person is in. sign-in-tests/TryPanel.tsx `SUMMARY_GROUPS`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  summaryGroups: ALL,
  /** 8 Dec 2026, owner: the device profile's Checks rows get a second look, the builder's condition row (attribute ·
   *  operator picker · version picker), beside today's, with a switch to view both. device-profile-parts.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  profileRowB: ALL,
  /** 8 Dec 2026, owner: Test sign-in's Sign-in conditions drop the "from a rule" form for an empty state with Add
   *  condition and the builder's own If part, its value menus offering what this policy's rules already use as pills. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  tryIfConditions: ALL,
  /** 8 Dec 2026, owner: on the run canvas, a rule that matched in part but checks something the test left out wears a
   *  badge saying so, and the "Not stated" pill gets a plainer name. board/BoardCheckRun.tsx, RuleCard.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  runMissingBadge: ALL,
  /** 8 Dec 2026, owner: on the run canvas, the Who part says plainly that the tested person is (or isn't) in the rule's
   *  audience, by name. board/BoardCheckRun.tsx, RuleCard.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  runWhoClear: ALL,
  /** 8 Dec 2026, owner ("sign-in also has multiple phases… phase 1 is where we don't have this why this decided and why
   *  this result… give me a dropdown and give me the phase 1 now"): a Phase dropdown in Test sign-in's bar; Phase 1 (the
   *  default) shows the sign-in and the result only, Phase 2 today's result. board/test-phase.tsx `TEST_PHASES`. Every line on the owner's word, 9 Dec evening ("push this test sign in to main for all 3 roles"), Phase 1 by default. */
  testPhases: ALL,
  /** Test sign-in's Phase dropdown, Design only (owner, 11 Dec 2026: "I can still see the phase 1 dropdown in dev and
   *  tester… that is for design only"). Dev handoff and Tester stay on Phase 1 with no pick. board/test-phase.ts
   *  `TEST_PHASE_PICK`, test-phase-pick.tsx. */
  testPhasePick: ['design'],
  /** 8 Dec 2026, owner (picked "Pick or type" of five looks: "the user either selects their zones or can add a custom
   *  one… a custom IP… we can also add the quick add option… the user selects the condition or can fetch from the
   *  rules inside the policy"): Test sign-in's Sign-in conditions as one field per attribute (pick a zone or profile,
   *  or type an IP or describe a device), Quick add for the rest, and Fill from a rule in the head.
   *  sign-in-tests/try-cond-pick.tsx, try-cond-fill.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  tryConditionsPick: ALL,
  /** 8 Dec 2026, owner, after a List · Table and then the If part were turned down ("don't treat the additional
   *  condition like the If part… no AND/OR, no operators… one Add with two options, Add custom conditions and Add
   *  conditions from a rule… a basic, watered-down version where the user can just select… just a basic 'in this
   *  policy' pill"): the section is "Additional conditions" and starts empty; one Add offers Custom condition (Network,
   *  Device, Sign-in time, Email, Username, Clearance, each a label-over-field row to pick or type) or From a rule
   *  (the rule's rows, with values that meet it). Rows have Remove; a run with none states nothing.
   *  sign-in-tests/try-cond-pick.tsx, rule-entries.ts, TryPanel.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  tryConditionsAll: ALL,
  /** 9 Dec 2026, owner ("reuse the button we already use… the after-select part is also very bad, redo that… just like
   *  the If part, things can hold multiple values at once"; with the If part's "+ Add" menu: "can use this, only in a
   *  better way"): Additional conditions are the If part's own rows without an operator, added from its Add menu (Add
   *  condition, Add from a rule); zones and device profiles take several values, all holding for the one sign-in.
   *  sign-in-tests/try-cond-rows.tsx, try-cond-state.ts; ConditionPopover `noOp` / `valueSlot`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  tryCondRows: ALL,
  /** 9 Dec 2026, owner ("go one liner… or 2 pills for the groups", pointing at Identity's "Member of" pills): the
   *  Sign-in summary's Person row is one line, the name then the groups as neutral pills, two at most and "+N" for the
   *  rest (all named on hover). sign-in-tests/TryPanel.tsx `SUMMARY_GROUP_PILLS`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  summaryGroupPills: ALL,
  /** 9 Dec 2026, owner ("fix the whole device health part based on the new, so v2 will be the permanent solution…
   *  don't like this background and colours, only icons are enough like other page… add the logos before the app name,
   *  not together, or can hide the app names"): device health is v2 only (the Stable / v2 picker goes); each check's
   *  mark is its icon alone, no tinted tile; Reported by shows one source as its logo then its name, and two sources as
   *  their two logos only, named on hover, as the policy table shows several applications.
   *  screens/DeviceFingerprintV2.tsx, device-health-v2-checks.tsx, device-health-v2.css (`.dh3.is-final`). Every line on the owner's word (9 Dec push: "they want all the changes"). */
  healthV2Final: ALL,
  /** 9 Dec 2026, owner, on General settings' "Let users turn off two-step verification" row: "hide this, no need".
   *  The row goes; with no way to allow it, users keep two-step verification on. screens/auth-general-settings.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  hideUserTwoStepRow: ALL,
  /** 9 Dec 2026, owner ("two more variants… only show the raw values directly: IP, location, device health and type,
   *  and an attribute to select or add; the user just wants to test directly"): Additional conditions gets a look
   *  picker in its head: Rows (the If part's rows), Direct (the raw fields), Direct + fill (the raw fields, each group
   *  filled from a zone or a device profile). screens/sign-in-tests/try-cond-direct.tsx, TryPanel.tsx. Every line on the owner's word, 9 Dec evening ("push this test sign in to main for all 3 roles"): with SHOWCASE on, Direct + fill and no picker. */
  tryCondLooks: ALL,
  /** 9 Dec 2026, owner, Test sign-in's Additional conditions, a version 2: "by default it showcases an empty state… Fetch
   *  additional conditions from rules… create these zones, device health and trusted device parts based on need… showcase
   *  one by one… the additional conditions are not needed, but if the user wants they can"; and "I don't want zone as a
   *  pick… custom option, and we fetch all the IPs and zones and device profile things as a quick add… they can add the
   *  IP address they want from the zones applied to the policy"; labels "one liner, add some space". The `quick` look:
   *  empty first, Fetch from rules or Add manually; raw fields only, each group with a Quick add of this policy's zone
   *  addresses or profiles. screens/sign-in-tests/try-cond-direct.tsx, TryPanel.tsx, try-cond-rows.css. */
  /* Every line on the owner's pick, 10 Dec 2026. */
  tryCondQuickAdd: ALL,
  /** 8 Dec 2026, owner ("show what the user adds in the test form, so if they select a user only show user, and
   *  application by default will be shown; inside user can show the groups the user is associated with"): the
   *  result's Sign-in summary lists the person with their groups under the name, the application, and only the
   *  conditions the test states. sign-in-tests/TryPanel.tsx `SignInSummary`. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  summaryStatedOnly: ALL,
  /** 8 Dec 2026, owner ("instead of the generic icon… the real logos of Windows… and the device health icon beside the
   *  device profile"): in a device profile's hover peek, each check wears its brand's logo (logos/check-brands.ts), the
   *  rest the profile kind's own mark. board/card-peek-content.tsx. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  peekCheckLogos: ALL,
  /** 7 Dec 2026, owner ("we don't need 3 different toggles at the top… fills the form, the loader in brief state, then
   *  expand to how it decided… change how it decided into steps and map view… hide the brief"; and "result is the main
   *  view and the rest of 3 can be added in a sub function inside result… give me one single canvas"): the Sign-in
   *  simulator's result is one guided flow on one canvas. The brief fills in as the run plays, "How it was decided"
   *  opens Steps under it with an in-place Steps · Map switch (Zones · Devices beside them only when the app's policy
   *  reads one), and the brief can be hidden. No head toggles, no canvas tool rail; Examples is a button on the empty
   *  canvas. sign-in-tests/views/ResultFlow.tsx, check-view.ts `SIMULATOR_FLOW`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. */
  simulatorFlow: ['design'],
  /** 7 Dec 2026, owner ("Yes, build it"; plan docs/superpowers/plans/2026-12-07-flip-access.md): the All policies
   *  page's Access view, a standing overview of who gets in and how. The head's view switch reads Table · Access, shown
   *  whatever the edition; inside, a By application · All applications flip. By application lists the answers for one
   *  application, groups first and users on demand, with Depends and its reason by default and an optional conditions
   *  bar (network zone, device, sign-in time). All applications is the Coverage matrix, a cell opening By application.
   *  Replaces the full edition's Coverage view on this line only. screens/FlipAccess.tsx, flip-access.ts. Design only
   *  until he checks. Back to Design only in the owner's 9 Dec review of the day's push. Every line on the owner's pick, 15 Dec 2026; back to Design only the same day (owner: "remove this from the dev and tester role… only for design as of now"). */
  flipAccess: ['design'],
  /** 7 Dec 2026, owner ("organise the buttons … distinguish the difference between the filters and the other
   *  buttons"): the All policies bar in three groups, left to right. View (Table · Access, in words), then Find (search,
   *  Status, More filters, and Columns as an icon button on the table), then the page's actions on the right: Sign-in
   *  activity and the simulator as icon buttons with tooltips, then New policy, the one orange button. A thin rule
   *  splits View from Find, another Find from Act. With the bar under about 1040px (a window under about 1340px with
   *  the rail open, so a 1280 window) Find takes its own line under View and Act rather than overlap. Policies.tsx,
   *  screens.css `.bpol__tidy`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. Every line on the owner's pick, 15 Dec 2026. */
  policyBarTidy: ALL,
  /** 7 Dec 2026, owner, on the builder's Test sign-in board ("this looks sucks… the execution is not there, the colour
   *  and all, redo it") and its result ("can add icons and logos here as well"): "Graphite frame, marked cards". The
   *  canvas stays the builder's (its dots, its column, nothing moves), framed by one graphite hairline; the start pill
   *  carries the test's sign-in and a neutral progress line, no verdict; the deciding card alone takes the decision's
   *  tone (head, edge bar, the link into it); each row reads the rule's value against the sign-in's with one aligned
   *  column of marks; rules not reached go sunken and dashed with a plain "Not reached". The result's reason lines carry
   *  the builder's own icons, faces and logos. board/BoardCheckRun.tsx, CheckBoardResult.tsx, BoardCheck.tsx
   *  `TEST_GRAPHITE`, check-on-board.css `.is-graphite`. Design only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  testModeGraphite: ALL,
  /** Test sign-in's right panel in looks (owner, 7 Dec 2026: "first we show the whole form, then the form should
   *  collapse… show the user his sign-in attributes there… I need multiple variations for the right side panel, add a
   *  dropdown"). After Run the form folds into a summary of the sign-in (card, chips or list) with Change to open it
   *  again; the loader and the result sit under it; the hero loses its circle. A Panel look dropdown in the panel's bar
   *  switches looks, Form then result (the old swap) among them. board/test-panel-look.ts, TryPanel `stack`,
   *  CheckBoardResult `look`. Design only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  testPanelLooks: ALL,
  /** First factor / Multifactor in place of "1 factor" / "2 factors" (owner, 7 Dec 2026: "1 factor is nothing,
      don't use this anywhere"): decision-words.ts, data.ts DECISION_LABEL, diagnostics.ts. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  factorWords: ALL,
  /* Test sign-in's canvas read only before a run (no + inserts, no state pills, no editor on a press), and the bar a
     test-mode bar (its label; the panel's close exits) in place of Discard / Save / Activate (owner, 7 Dec 2026). Every line on the owner's word (9 Dec push: "they want all the changes"). */
  testModeCanvas: ALL,
  /** 7 Dec 2026, owner, on the All policies Access view ("here we want more info, like regarding the who, policy name,
   *  rules, zones added… when I try to add a policy on an empty cell, we can add it with the app and groups added by
   *  default, and let the user know why this happened"). A press on a cell opens a peek: the application and group, the
   *  outcome in words, the deciding policy and every rule that can reach the group with its Who and conditions, what
   *  happens when none match, and Open policy. A `+` on an application with no policy opens New policy with the name,
   *  the application and a first rule for the group filled in, and a Note saying they came from the cell; a `+` on an
   *  application that already has its one policy says why the group is uncovered there and opens that policy. Also a
   *  Rows switch (Groups as rows · Applications as rows) in place of the corner Flip, sticky heads kept opaque when lit, a worded legend. The Covered applications filter was tried and removed (owner: "no use"). screens/access-cell.ts,
   *  access-cell-peek.tsx, Coverage.tsx, coverage.css `.bacp`. Design only until he checks. Back to Design only in the owner's 9 Dec review of the day's push. Every line on the owner's pick, 15 Dec 2026; back to Design only the same day (owner: "remove this from the dev and tester role… only for design as of now"). */
  accessCells: ['design'],
  /** Device health values, said where they are read (8 Dec, owner: "when i hover I can see the list of compliance
   *  checks and all but not their values", then "add a greater then before the select so its easy to read"). The
   *  card peek of a device profile condition gives each check its value ("Windows · ≥ Windows 10", "Device integrity ·
   *  Not rooted or jailbroken") and lists up to eight before "N more"; the profile page's and wizard's version rows
   *  stored as "at least" get a fixed "≥" token before the version select. card-peek-content.tsx, card-peek.css
   *  `.bpeek__row.is-valued`, device-profile-parts.tsx `AttrControl`, device-fingerprint-v2.css `.bfp2__ge`. Design
   *  only until he checks. Every line on the owner's word (9 Dec push: "they want all the changes"). */
  profileValues: ALL,
  /** The Trusted device chip's hover card as a heading, one quiet line and one Note on what runs before the rule, in
   *  place of the checks list and the Checked first block (owner, 7 Dec 2026: "lot of text, no hierarchy … this can be
   *  a note only"). Every line on the owner's word (7 Dec push). */
  trustedPeekNote: ALL,
  /** The three challenge alerts (completed and registered, completed but not registered, failed) move from the policy's
   *  Email alerts pop-up to the Trusted device profile, under its step-up method; the pop-up keeps the sign-in from an
   *  unknown place, tagged as an open question, and the device-count one (4 Dec, owner: "these three options can go
   *  inside the trusted device profile under the step-up part … add a tag … to ask an open question"). Every line on the owner's word (7 Dec push).
   *  step-up-alerts.ts, screens/device-profile-parts.tsx, screens/board/email-alerts-card.tsx. */
  alertsSplit: ALL,
  /** Add existing policy's cards, plain: the policy mark on every card in place of the application logos (one call per
   *  logo would load the API), and one line, its applications, the full list on hover (4 Dec, owner: "replace all the
   *  logos with the default policy logo … only applications … on hover … the list of applications"). Every line on the owner's word (7 Dec push).
   *  screens/add-existing-cards.tsx `PLAIN`. */
  pickCardsPlain: ALL,
  /** Email alerts' recipients as three cards side by side, each with its mark, name and who it reaches, the Second
   *  factor panel's card; what a picked one needs opens under the row (4 Dec, owner: "utilize the space well, add icon,
   *  make the card bigger"). Every line on the owner's word (7 Dec push). screens/board/email-alerts-card.tsx `RECIPIENT_CARDS`. */
  recipientCards: ALL,
  /** Add existing policy: what adding it means as the policy card's foot strip, a mark, a title and one line each, in
   *  place of the two lines under its name (owner, 4 Dec 2026: "use the card in a better way"). Every line on the owner's word (7 Dec push). */
  heroNotesStrip: ALL,
  /** The generic application mark, wherever an application has no logo of its own: four squares in place of the
   *  window (owner, 4 Dec 2026: "a 4 square type of common application logo … wherever we don't have logo"). Every line on the owner's word (7 Dec push). */
  appMarkGrid: ALL,
  /** Add existing policy and Replace policy as a centred popup over the application page, not a slider (owner, 7 Dec
   *  2026: "use a popup instead of slider"). The list, the preview and the buttons are the slider's. Every line on the owner's word (7 Dec push). */
  pickerPopup: ALL,
  /** Email alerts only on a Deny rule's Then for phase one; Allow and MFA get it later (owner, 7 Dec 2026: "in phase
   *  one we don't have email for allow, only for deny, so hide it"). Every line on the owner's word (7 Dec push). */
  emailDenyOnly: ALL,
  /** The Policies list: resting on a policy's name a moment opens a quick look at it, its status, applications and rules
   *  (owner, 7 Dec 2026: "while hover, a quick peek of the policy … add a small timer delay"). Back to Design only in the owner's 9 Dec review of the day's push. Every line on the owner's pick, 15 Dec 2026. */
  policyHoverPeek: ALL,
  /** Every field of a condition row in one size, 14px, whether or not the row has a Checked first note (owner, 7 Dec
   *  2026: "two types of font size … 14 is good for all … all the selects in a condition should feel the same"). Every line on the owner's word (7 Dec push). */
  conditionType14: ALL,
  /** The Deny message box starts with the default message in it, and one line under it says so (owner, 7 Dec 2026:
   *  "don't make the message box empty … so the user knows that, by default, we already have one deny message"). Every line on the owner's word (7 Dec push). */
  denyDefaultFilled: ALL,
  /** The Email alerts card says Configured in a green pill once the policy sends alerts (owner, 7 Dec 2026). Every line on the owner's word (7 Dec push). */
  emailAlertsPill: ALL,
  /** The pop-up's policy line is a kit Note at its bottom, above the footer (owner, 7 Dec 2026: "make this a prominent
   *  note"; "move it to the bottom of the card above footer"). Every line on the owner's word (7 Dec push). */
  emailAlertsNote: ALL,
  /** The purple Shared policy note on the builder canvas, for a policy on more than one application: Design only
   *  (owner, 8 Dec 2026: "hide it from developers and tester, they don't want that"). board/PolicyNotice.tsx. Back to Design only in the owner's 9 Dec review of the day's push. */
  sharedNoteOnCanvas: ['design'],
  /** 10 Dec 2026, owner, on FIDO2 / Passkey's Add device: "too much text and no icon, so hard to distinguish". Each
   *  authenticator a tile with its icon over its name, as the live console draws them; each group's long blurb behind
   *  an info dot beside its heading, one short line under it. screens/user-config.tsx, auth-methods.css. Every line on the owner's pick, 10 Dec 2026 evening. */
  passkeyTiles: ALL,
  /** 10 Dec 2026, owner, on Grid Pattern's step 2 hint: "make this a note". A kit Note in the live console's words.
   *  screens/user-config.tsx `GRID_NOTE`. Every line on the owner's pick, 10 Dec 2026 evening. */
  gridNote: ALL,
  /** 10 Dec 2026, owner, on the FIDO2 / Passkey card, after the first redo: "in CAC card ... first we have an option to
   *  configure, on click it changes the slide ... on Add click a new form, the user fills it and hits Save, and a list
   *  appears with the added devices ... revert and redo". Configure slides a Passkeys panel over the methods: the list,
   *  Add passkey as its second page, Save back to the list. screens/user-config.tsx `PasskeyDrawer`. Every line on the owner's pick, 10 Dec 2026 night (replaces passkeyList). */
  passkeySlider: ALL,
  /** A layout card's picture is the two widgets the layout is for, drawn as themselves (the board's numbers and
   *  colours), over the layout's first screen as a faint skeleton tilted back in perspective (10 Dec, owner: "something
   *  real, with real dashboard widgets combined together, but with a skeleton … a mix of realism and amazing", after
   *  the mini board read as cartoonish). The cards lift apart when pointed at. dashboard/composed-art.tsx, board-art.tsx. */
  layoutBoardArt: ['design'],
  /** Grid Pattern's settings in the live console's words and order: Grid pattern size, Grid pattern clickable (was
   *  missing) and Grid pattern OTP length, each size and length with the console's line that users already set up
   *  keep their setup (11 Dec, owner: "check the content we have in the screenshot and add it the same way, also add
   *  the missing option"). mfa-settings.ts, setting-field.tsx `note`.  Every line on the owner's pick, 11 Dec 2026. */
  gridConsoleFields: ALL,
  /** OTP over WhatsApp, the live console's method, in the SMS family beside OTP over SMS (11 Dec, owner: "in SMS add
   *  the WhatsApp option"). methods.ts, mfa-settings.ts and the maps that name each method.  Every line on the owner's pick, 11 Dec 2026. */
  whatsappOtp: ALL,
  /** Display Token's Manage tokens sits under its description, so the right end keeps Make default and the switch in
   *  the place every other row has them (11 Dec, owner: "move this button down to make things scalable … not both,
   *  only one; mark as default can be same place like other"). AuthMethods.tsx MethodCard.  Every line on the owner's pick, 11 Dec 2026. */
  methodActionsBelow: ALL,
  /** A vendor logo on a method card (WhatsApp, Google, Microsoft) stands on its own, without the grey tile, and fills the
   *  tile's room (11 Dec, owner: "we might not need background for logos, just make the logo bigger"). AuthMethods.tsx.  Every line on the owner's pick, 11 Dec 2026. */
  bareMethodLogos: ALL,
  /** "Was in Advanced Options" beside a setting's name goes (11 Dec, owner: "no need any more, can remove").  Every line on the owner's pick, 11 Dec 2026. */
  noSettingWas: ALL,
  /** The Add passkey page with the live console's two authenticator groups (Platform: fingerprint, face, device PIN;
   *  Cross-platform: security key, phone or tablet) as icon tiles, and Device name / Device type in the product's own
   *  field and dropdown, stacked label over field (11 Dec, owner: "add this info part there with icons … change the input
   *  box and dropdown like we use in our product"). user-config.tsx PasskeyDrawer.  Every line on the owner's pick, 11 Dec 2026. */
  passkeyAddLook: ALL,
  /** 10 Dec 2026, owner, on Test sign-in's canvas: "use the top part as a test mode, and edits are off… remove this, and
   *  remove the blue background as well". Test mode and Edits are off ride in the start pill at the head of the chain,
   *  with the flask and the turning ring; the separate banner and the canvas's blue wash go. screens/board/Board.tsx
   *  `testWord`, board.css `.bb__start.is-test`. Every line on the owner's pick, 11 Dec 2026. */
  testInStart: ALL,
  /** 10 Dec 2026, owner, on Test sign-in's IP addresses: "I don't need the subheadings… remove that", "on click, expand
   *  that IP and showcase all the IP around this range or this zone, so the user can select", "move the accordion to the
   *  right side". The pill is the address alone; a range or CIDR, typed or from a zone, opens its addresses to pick; From
   *  zones' chevron at the row's end. screens/sign-in-tests/network-pills.tsx `RangeList`. Every line on the owner's pick, 11 Dec 2026. */
  rangeAddresses: ALL,
  /** 10 Dec 2026, owner, on device health: "remove this [Row look], this is the current version", "add the name [of
   *  the ≥]", "they don't want this [miniOrange app pill] inside… add a static note to the right side", "this lock is
   *  misleading… a generic pill like enabled / disabled", and the side note "based on how device health works". The
   *  profile page and the wizard's checks read alike. screens/device-profile-parts.tsx, device-health-v2-checks.tsx,
   *  profile-notes.ts `HEALTH_NOTE`. Every line on the owner's pick, 11 Dec 2026. */
  healthTidy: ALL,
  /** 10 Dec 2026, owner, on Test sign-in's Sign-in card: "by default only show person and application… the additional
   *  conditions part should be designed beautifully, scalable… icons on every IP or range… stack one by one". Person
   *  and Application, then Additional conditions folded, each value its own row. sign-in-tests/TryPanel.tsx. Every line on the owner's pick, 11 Dec 2026. */
  summaryStack: ALL,
  /** 10 Dec 2026, owner, on Test sign-in's Additional conditions: "they don't want this empty state, start the form
   *  directly with the additional conditions list". The parts are there from the start, each empty; no Add conditions
   *  step. screens/sign-in-tests/try-cond-direct.tsx. Every line on the owner's pick, 10 Dec 2026 evening. */
  condsOpen: ALL,
  /** 10 Dec 2026, owner, on Each sign-in: "not scalable at all, if the user adds more the scroll keeps increasing". One
   *  fixed-height block however many pairings: a strip of one cell per pairing coloured by its answer, a key with each
   *  answer's count, and a picker with previous / next for the one on the canvas. screens/board/RunVariants.tsx. */
  /* Then (owner, same day): no colours, no answer words; "Sign-in 2 of 12" and a dropdown with back and forth. Every line on the owner's pick, 10 Dec 2026 evening. */
  variantsCompact: ALL,
  /** 10 Dec 2026, owner, on Test sign-in's Device health: "treat it like zones… an accordion to see what's inside the
   *  device profile, but select the profile directly, and select multiple… maybe multiple forms for device health".
   *  From profiles lists each profile as an accordion row (its checks inside) that picks on its own and several at a
   *  time; each picked profile, or Add device, is its own device form; Run tests each device with each network.
   *  Trusted device unchanged. screens/sign-in-tests/try-cond-direct.tsx, use-basic-form.ts. Every line on the owner's pick, 10 Dec 2026 evening. */
  multiDevice: ALL,
  /** 10 Dec 2026, owner, on Additional conditions' Network: "the user added a range but they want to pick values from
   *  this range… only show results based on IPs and locations, don't mix… the result part is not very clear… pick the
   *  whole zone as well", then "think the edge cases and solutions inside the additional conditions, please fix".
   *  A range in a zone (or typed) adds one address from it, tagged with its range and editable, checked against it;
   *  each IP pill says the place its lookup gives. Each IP and each location is its own sign-in, never crossed; Run's
   *  list names each by kind and groups them. A zone's head ticks the whole zone in or out. Every line on the owner's pick, 10 Dec 2026 evening. */
  networkApart: ALL,
  /** Two Dashboard fixes (10 Dec 2026, owner: "Yes, fix both", found while recording the walkthroughs). A rename saved
   *  with Enter left the ⋮ menu open, because the same keypress then pressed the button focus came back to; and Rename
   *  took a name another dashboard already had. It is numbered now, as New and Duplicate number theirs.
   *  dashboard/model.ts `RENAME_FIX`. Design only until the owner checks.  Every line on the owner's pick, 11 Dec 2026. */
  dashboardRenameFix: ALL,
  /** Test sign-in's Additional conditions in phases (11 Dec 2026, owner: "hide those behind phase 2… in the phase,
   *  showcase the condition attribute by default, whatever we have inside that policy, so no more that dropdown"; on
   *  From zones, From profiles and Corporate devices: "this 3 should be hidden in phase 1"; then "add all the other
   *  options in phase one… don't remove those"). Phase 1, the Phase pick's default: no zone or device profile pulls;
   *  every other option, Add attribute among them, stays.
   *  sign-in-tests/try-cond-direct.tsx `phase`. Dev handoff gets Phase 1 only (owner: "in dev push the phase 1 only"). Every line on the owner's pick, 11 Dec 2026 evening. */
  testCondPhase1: ALL,
  /** Phase 2 of the above: the Phase pick's Phase 2 brings the three pulls back. Design only. */
  testCondPhase2: ['design'],
  /** Test sign-in's Device health is Platform only (11 Dec 2026, owner, asked how Device differs from Platform and
   *  where its values come from, picked "Platform only"): the sample-device Device picker goes, and picking a
   *  Platform opens the check rows to state by hand. testing/SignInFields.tsx DeviceRows `platformFirst`. Every line on the owner's pick, 11 Dec 2026 evening. */
  platformOnly: ALL,
  /** The folded sign-in in Test sign-in ("Maya Iyer · AWS Console") shows the application's logo before its name (11 Dec
   *  2026, owner: "should showcase the logo of the apps here as well"). sign-in-tests/TryPanel.tsx SignInPeek. Every line on the owner's pick, 11 Dec 2026 evening. */
  peekAppLogo: ALL,
  /** Under Test sign-in's Platform, only the checks this policy's device health profiles make for that platform (11 Dec
   *  2026, owner: "based on platform the rest of the things should appear; check the device health profile and what
   *  things it provides under which platform"). A profile covers its `os` (v2) or the platforms its os- checks name.
   *  sign-in-tests/try-cond-direct.tsx `platformRows`, testing/SignInFields.tsx DeviceRows. Every line on the owner's pick, 11 Dec 2026 evening. */
  platformRows: ALL,
  /** Test sign-in's OS version is a dropdown of the chosen platform's versions, from the device health catalogue
   *  (11 Dec 2026, owner: "this can be a dropdown instead of an input box, so we can fetch the details of the OS
   *  version from there"). device-health-v2.ts `min_os_version` versions; testing/SignInFields.tsx DetailRow. Every line on the owner's pick, 11 Dec 2026 evening. */
  osVersionPick: ALL,
  /** Trusted device signals are the dev team's two tables: seven agentless risk checks, and the 42-row agent
   *  fingerprint table (11 Dec 2026, owner: "change the whole list ... the new attributes everywhere, inner pages
   *  of any agentless profile or the builder"). device-signals-v3.ts; fingerprint.ts CATALOGUE; store seed. Every line on the owner's pick, 11 Dec 2026 evening. */
  signalsV3: ALL,
  /** Phase 1 Test sign-in drops the Trusted device "Registration only" note: no profile fills these fields in
   *  Phase 1, and the two labels say the rest (11 Dec 2026, owner). sign-in-tests/try-cond-direct.tsx. Every line on the owner's pick, 11 Dec 2026 evening. */
  phase1NoRegNote: ALL,
  /** Devices, unlocked in the Design rail and copied from the live console as it reads on 14 Dec 2026 (owner, 14 Dec:
   *  "just unlock the part … derive inner page as well"), then revamped the same day (team notes and owner: "they want
   *  device-based things", "Trusted devices, now we cannot call it"). Trusted Devices becomes All Devices with three
   *  tabs, Devices (agent), Browsers (agentless) and Mobile; each list shows OS, user identifier and device ID, the rest
   *  under Columns (Okta's model). A device's own page (Hardware, Software, Network, Location) keeps the console's
   *  design. User audit and Agent audit move to Reports as two cards, opened filtered from a device's menu. MFA Agents
   *  takes the live columns, Device details and Event details. Reports is unlocked in the rail with them
   *  (rail-lock.ts `DESIGN_OPEN`). admin/devices-live.tsx, admin/devices-live-seed.ts, admin/devices-live.css,
   *  admin/reports-page.tsx. Design only. Every line on the owner's pick, 15 Dec 2026. */
  devicesLive: ALL,
  /** Send to support's list folds each rejected policy's reason away: one row open at a time, opened by Show reason
   *  beside Move to review (owner, 14 Dec 2026: "make this accordion … give a option to show reason and on click open
   *  the reason"). migrate/support-tracker.tsx SupportPreviewList. Design only. Every line on the owner's pick, 15 Dec 2026. */
  supportReasonFold: ALL,
  /** A rule card says what is checked before it (a zone's blacklist, a Trusted device step-up), so it is read on the
   *  canvas without opening the rule (12 Dec 2026, owner: "Show it on rules"). checked-first-mark.tsx
   *  `CheckedFirstOnRule`. Every line on the owner's pick, 15 Dec 2026. */
  checkedFirstOnRule: ALL,
  /** That line moves off the head (15 Dec 2026, owner: "don't show directly… while open add this note… the same way
   *  [as the card's foot note] and highlight, cause it's important and it's an action"): on an open card only, an amber
   *  note at the card's foot, inside its fold. checked-first-mark.tsx `CheckedFirstFoot`, RuleCard.tsx. Every line on the owner's pick, 15 Dec 2026. */
  checkedFirstInFoot: ALL,
  /** All devices' tabs are its registration methods, Agent based, Authenticator based and Agentless (16 Dec 2026, owner
   *  relaying the team). A device can be in several tabs and belong to several users; each tab has one row per device,
   *  its users listed in the row and its other tabs in Also in. The device page lists every method under Registered
   *  by. admin/devices-live.tsx, admin/device-page.tsx, devices-live-seed.ts `methodsOf` / `usersOf`. Design only. */
  deviceMethods: ALL, // every line on the owner's word, 17 Dec 2026
  /** An authenticator device's page follows the team's Device details mockup (16 Dec 2026, dap-device-details-ui.html):
   *  Overview holds Device specifications and Security signals (iOS and Android sets), a new Associated users tab lists
   *  each user's status and when they enrolled, and the head offers Suspend / Resume and Deactivate (a confirm with a
   *  reason). A deactivated device shows no signals. admin/device-page.tsx `AuthOverview`, devices-live-seed.ts
   *  `mobileSignals`. Design only. */
  authDevicePage: ALL, // every line on the owner's word, 17 Dec 2026
  /** Biometrics' FIDO2 / Passkey gets a Settings tab like SMS's, holding the live console's "Allowed FIDO2/WebAuthn
   *  Authenticator Type" (Platform, Cross-platform, Both) with a note that it is FIDO2's alone (owner, 17 Dec 2026).
   *  mfa-settings.ts. Design only. */
  fido2Settings: ALL, // every line on the owner's word, 17 Dec 2026
  /** All devices' Device column carries the Device ID, under the name or in its place when a device has no name, and a
   *  row with more than two users shows a count that opens a slider of them, each with actions (owner, 17 Dec 2026).
   *  admin/devices-live.tsx. Design only. */
  deviceColumnMerge: ALL, // every line on the owner's word, 17 Dec 2026
  /** A device's page head, redone after the team's UEM device page (17 Dec 2026): the table's device icon in place of the
   *  photo, status and last seen, what the device is, who uses it, and a strip of its key facts; the depth stays in the
   *  tabs. admin/device-page.tsx `DeviceHero`. Design only. */
  deviceHeroV2: ALL, // every line on the owner's word, 17 Dec 2026
  /** Device health's Checks step as a form (17 Dec 2026): the OS, then each check as a tick and its name, a value's
   *  control under the name, no Requirement column or Enabled pills. screens/device-health-v2-checks.tsx
   *  `HealthCheckForm`. Design only. */
  healthChecksForm: ALL, // every line on the owner's word, 17 Dec 2026
  /** Every device profile, Device health or Trusted device, draws one mark: the Devices menu's device icon
   *  (owner, 17 Dec 2026). screens/device-profile-choices.ts `MODE_ICON`. Design only. */
  profileOneIcon: ALL, // every line on the owner's word, 17 Dec 2026
  /** Dates and times on one line, "Nov 13, 2026, 07:00", with no calendar or clock icons, on every page; and the
   *  device users list's Suspend / Resume as text buttons (owner, 17 Dec 2026). admin/device-parts.tsx `DateTime`,
   *  `DeviceUserList`; dashboard/widgets-admin.tsx License. Design only. */
  /** The device card's facts row (Device ID, MAC address, Location, Last check-in, Registration) is hidden for now
   *  (owner, 17 Dec 2026: "hide this as of now"). admin/device-page.tsx `DeviceHero`. Design only. */
  deviceFactsHidden: ALL, // every line on the owner's word, 17 Dec 2026
  /** A Look picker over the Device health Checks form, Vertical or Horizontal (owner, 17 Dec 2026).
   *  screens/device-health-v2-checks.tsx `HealthCheckForm`. Design only. */
  /** Nested checks on the Checks form hang off their check on a guide line, closer in (owner, 17 Dec 2026). screens/device-health-v2-checks.tsx. Design only. */
  healthKidsLine: ALL, // every line on the owner's word, 17 Dec 2026
  /** The device page head as every IDP detail page's: back link, mark + name + status with the actions on the right,
   *  the Device ID and MAC address as copy chips under the name; no card (owner, 17 Dec 2026). admin/device-page.tsx
   *  `DeviceHead`. Design only. */
  deviceHeadIdp: ALL, // every line on the owner's word, 17 Dec 2026
  /** Authenticator devices (owner, 17 Dec 2026): Suspend / Resume and Deactivate, and Delete only once deactivated, on
   *  the device page and in the authenticator tab's row menu; the device head's icon bigger and its IDs as plain text;
   *  the users list's Delete as an icon button. admin/device-page.tsx, devices-live.tsx, device-parts.tsx. Design only. */
  authLifecycle: ALL, // every line on the owner's word, 17 Dec 2026
  /** Devices as they really are (owner, 17 Dec 2026): every device has a name; an agent or agentless device has one or
   *  two users, an authenticator device up to about twelve; a count from two users up; each user's designation in the
   *  users list. admin/devices-live-seed.ts, devices-live.tsx, device-parts.tsx. Design only. */
  deviceUsersReal: ALL, // every line on the owner's word, 17 Dec 2026
  /** Agent and app versions read as a SaaS device list does (owner, 17 Dec 2026: "think how we can do it in a better
   *  way"): the number as plain text with a state icon, "Latest" or "2.2.0 available" beside it, "Not installed"
   *  quiet; no pills. And the users list's Suspend / Resume as icon buttons. admin/device-parts.tsx. Design only. */
  deviceVersionV2: ALL, // every line on the owner's word, 17 Dec 2026
  /** The Users column with the console's user icon: a person beside one email, a group beside "N users" (owner,
   *  17 Dec 2026: "add the user icons here"). admin/devices-live.tsx `UsersCell`. Design only. */
  deviceUserFaces: ALL, // every line on the owner's word, 17 Dec 2026
  /** All devices round 3 (owner, 17 Dec 2026): a row's actions as icon buttons, no ⋯; a version behind reads as the
   *  number and one tag ("Version 2.2.0 available"), like Latest; one user icon before "N users"; the device head's IDs
   *  larger and darker than their labels. admin/devices-live.tsx, device-parts.tsx, devices-live.css. Design only. */
  devicesRound3: ALL, // every line on the owner's word, 17 Dec 2026
  /** Icons on inner pages are always shown, never only on hover (owner, 17 Dec 2026: "those should be visible by
   *  default … in a list or a table those are okay"). Sets `data-icons-on` on <html>; each sheet scopes its rule to it.
   *  icons-on.ts. Design only. */
  iconsAlwaysOn: ALL, // every line on the owner's word, 17 Dec 2026
  /** Filters on All devices, one per column the table shows (owner, 17 Dec 2026: "add filter based on the table for
   *  all 3 tabs"): OS; Agent version, App version or Browser; Status; Users (one or shared). admin/devices-live.tsx
   *  `DeviceFilters`. Design only. */
  deviceFilters: ALL, // every line on the owner's word, 17 Dec 2026
  /** All devices round 4 (owner, 17 Dec 2026): the count tiles are read-only now that the filters do the narrowing;
   *  the device head's IDs as one quiet meta line, label then value, no icons, a rule between them.
   *  admin/devices-live.tsx, device-page.tsx, devices-live.css. Design only. */
  devicesRound4: ALL, // every line on the owner's word, 17 Dec 2026
  healthChecksLooks: ['design'], // the picker itself is off on every line: LOOKS_PICKER in device-health-v2-checks.tsx (owner, 17 Dec 2026)
  /** Device page trims (owner, 17 Dec 2026): no user line on the card, no Status row in the authenticator Overview,
   *  and agent based devices Delete a user in place of Suspend / Resume. admin/device-page.tsx, device-parts.tsx
   *  `DeviceUserList`. Design only. */
  devicePageTrim: ALL, // every line on the owner's word, 17 Dec 2026
  dateOneLine: ALL, // every line on the owner's word, 17 Dec 2026
  /** Tabs show no icons on any page (owner, 17 Dec 2026: "we are going iconless as of now"). kit.tsx `Tabs`, plus the
   *  pages that draw their own tab strips. Design only. */
  tabsIconless: ALL, // every line on the owner's word, 17 Dec 2026
  /** The device icon in the All devices table without the OS badge in its corner (17 Dec 2026): the OS has its own
   *  column. admin/device-parts.tsx `DeviceMark`. Design only. */
  deviceMarkPlain: ALL, // every line on the owner's word, 17 Dec 2026
  /** People and groups as an icon, never initials, everywhere an avatar is drawn (owner, 17 Dec 2026: "we don't keep
   *  initials, we only have user icon for user list … change this globally"). faces.tsx `FaceGlyph`. Design only. */
  userIconFaces: ALL, // every line on the owner's word, 17 Dec 2026
  /** The ⋯ row menu back on the All devices table, all three tabs (owner, 18 Dec 2026: "bring back the 3 dots in
   *  table, at least the outer one"); the device page's own lists keep their icon buttons. admin/devices-live.tsx. Design only. */
  deviceRowMenuBack: ALL, // every line on the owner's word, 18 Dec 2026
  /** No Sign-ins tab on the device page (owner, 18 Dec 2026: "no need this tab"); the rows stay in Reports.
   *  admin/device-page.tsx. Design only. */
  deviceNoSignInsTab: ALL, // every line on the owner's word, 18 Dec 2026
  /** A version as the number alone, no Latest or "Version N available" tag (owner, 18 Dec 2026: "no need as of
   *  now"); Not installed stays. admin/device-parts.tsx `VersionPill`. Design only. */
  deviceVersionPlain: ALL, // every line on the owner's word, 18 Dec 2026
  /** All devices without the Agent version / App version filter and the Users filter (owner, 18 Dec 2026: "remove");
   *  OS, Browser and Status stay. admin/devices-live.tsx `DeviceList`. Design only. */
  deviceFiltersTrim: ALL, // every line on the owner's word, 18 Dec 2026
  /** The device page head shows Device ID only, no MAC address (owner, 18 Dec 2026: "can remove this"); the MAC stays
   *  in the page's own details. admin/device-page.tsx `DeviceHead`. Design only. */
  deviceHeadNoMac: ALL, // every line on the owner's word, 18 Dec 2026
  /** One spec list across the device page (owner, 18 Dec 2026: "use the one we have in overview every place … left
   *  aligned … the right side content pushed towards left"): every card full width, two fields a row, each column's
   *  labels as wide as its longest, values left-aligned right after them. admin/device-page.tsx, devices-live.css.
   *  Design only. */
  deviceSpecSheet: ALL, // every line on the owner's word, 18 Dec 2026
  /** A device with one user (Agent based and Agentless) has no Associated users tab: its one user can't be removed, so
   *  the user sits in the head's meta line instead (owner, 18 Dec 2026). Authenticator devices keep the tab.
   *  admin/device-page.tsx. Design only. */
  deviceSingleUserHead: ALL, // every line on the owner's word, 18 Dec 2026
  /** A V2 of the device page after the team's UEM device page, in two versions picked from a Version dropdown on the
   *  page (owner, 18 Dec 2026: "give me 2 versions with a dropdown"): V2 Tabs (a hero with key facts, then System
   *  details as a section list, a property search and one section's rows) and V2 One page (a lighter hero, then a
   *  section index beside every section stacked). Current stays the default. Agent based and Agentless devices.
   *  admin/device-page.tsx, devices-live.css. Design only. */
  devicePageV2: ALL, // every line on the owner's word, 18 Dec 2026
  /** The MFA agent installer off the All devices toolbar (owner, 18 Dec 2026: "move the MFA agent installer button
   *  from the top … one version that adds only a button, one that adds a banner"). On Agent based, an Installer
   *  dropdown in the head picks Banner (a hero after the self-service portal's) or Button (one Download MFA agent
   *  button in the head). admin/agent-installer.tsx, devices-live.tsx. Design only. */
  mfaInstallerMove: ALL, // every line on the owner's word, 18 Dec 2026
  /** The device page head shows the whole Device ID, not its first 12 characters (owner, 18 Dec 2026: "here we have
   *  a lot of space, so no need to truncate anything; show the full device ID"). admin/device-page.tsx. Design only. */
  deviceHeadFullId: ALL, // every line on the owner's word, 18 Dec 2026
  /** The Associated users table names its last column "Actions" (owner, 18 Dec 2026: "can add action label here").
   *  admin/device-parts.tsx `DeviceUserList`. Design only. */
  deviceUsersActionsLabel: ALL, // every line on the owner's word, 18 Dec 2026
  /** The MFA agent installer on Devices › MFA agents too, as on All devices: the Installer pick in the head, the head
   *  button (default) or the banner, both opening the Download the Device Agent pop-up (owner, 18 Dec 2026: "add the
   *  installer to MFA agents page too"). admin/devices-live.tsx `MfaAgentsLive`. Design only. */
  mfaInstallerOnAgents: ALL, // every line on the owner's pick, 21 Dec 2026
  /** An authenticator device with one user reads as an agent device with one user does (owner, 21 Dec 2026: "treat
   *  the one user same like agent based inside authenticator as well"): no Associated users tab, the user in the head,
   *  and Suspend / Resume / Deactivate act on the device. admin/device-page.tsx `singleUser`. Design only. */
  authSingleUser: ALL, // every line on the owner's pick, 21 Dec 2026
  /** Five layouts for V2 › System details, picked beside Version; the tab names stay as they are (owner, 21 Dec 2026:
   *  "give me 5 options for the inner page view… tab copy is locked, but inside it how we can show"). Side list (as
   *  today), Section pills, Scroll with index, Folded sections, Card grid. Kept per browser. admin/device-page.tsx
   *  `V2Details`. Design only. */
  devicePageLayouts: ALL, // every line on the owner's pick, 21 Dec 2026
  /** The device head's identifiers each lead with their icon again, a hash for Device ID and a person for User, on the
   *  quiet meta line (owner, 21 Dec 2026: "add the user icon and device ID icon here, properly"). admin/device-page.tsx
   *  `DeviceHead`, devices-live.css `.bdx-head__icon`. Design only. */
  deviceHeadIcons: ALL, // every line on the owner's pick, 21 Dec 2026
  /** The MFA agent installer is the head button only (owner, 21 Dec 2026: "remove the banner, we will go with button"):
   *  no Installer pick and no banner, on All devices and MFA agents. admin/agent-installer-look.ts `BUTTON_ONLY`,
   *  agent-installer.tsx `InstallerLookPicker`. Design only. */
  mfaInstallerButtonOnly: ALL, // every line on the owner's pick, 21 Dec 2026
  /** The default Deny message says "sign in", not "log in", wherever it shows: the rule's form, its placeholder and
   *  suggestion, Check access and the deny screen (owner, 21 Dec 2026: "fix the log in copy too"). data.ts
   *  `DEFAULT_DENY_MESSAGE`. Design only. */
  denySignInCopy: ALL, // every line on the owner's pick, 22 Dec 2026
  /** The device page has one view: V2 with System details as Scroll with index; the Layout and Version pickers go
   *  (owner, 22 Dec 2026: "version 2 with scrolling by index will be the only option we keep"). Polished with it: the
   *  Overview's Registered by card sits apart from the spec card, its rows lead with an icon as every other row does,
   *  an authenticator device's Device ID is said once (the head's, in full), the index marks the right section on a page
   *  too short to scroll, and a jump from the index works while a search is open. admin/device-page.tsx `INDEX_ONLY`,
   *  devices-live.css `.bdx-v2d--final`. Design only. */
  devicePageIndexOnly: ALL, // every line on the owner's pick, 23 Dec 2026
  /** No Note at the top of an Authentication methods drawer's Settings (owner, 22 Dec 2026: "remove").
   *  screens/AuthMethods.tsx `SettingsPane`. Design only. */
  authSettingsNoNote: ALL, // every line on the owner's pick, 23 Dec 2026
} as const satisfies Record<string, readonly Line[]>

export type Change = keyof typeof ROLLOUT

/** Whether the line open now shows this change. On the sign-in screen (no line) nothing is shown. */
export function shows(change: Change): boolean {
  return LINE !== null && (ROLLOUT[change] as readonly Line[]).includes(LINE)
}
