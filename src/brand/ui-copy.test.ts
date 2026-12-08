/// <reference types="vite/client" />
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { ACCESS_CHECK, ACCESS_CHECKS, SIMULATOR } from './screens/sign-in-tests/names'

import decisionWordsSrc from './decision-words.ts?raw'
import proposedNavSrc from './console/proposed-nav.ts?raw'
import decisionBadgeSrc from './decision-badge.tsx?raw'
import savedSignInsSrc from './saved-sign-ins.ts?raw'
import simEnvSrc from './screens/sim-env.ts?raw'
import statusOptionsSrc from './screens/status-options.ts?raw'
import tenantResolverSrc from './screens/tenant-resolver.ts?raw'
import watchingLineSrc from './screens/watching-line.tsx?raw'
import watchingWordsSrc from './screens/watching-words.ts?raw'
import appsPaneSrc from './screens/board/AppsPane.tsx?raw'
import builderDialogsSrc from './screens/builder-dialogs.tsx?raw'
import policyDetailsSrc from './screens/PolicyDetails.tsx?raw'
import boardSrc from './screens/board/Board.tsx?raw'
import boardEmptySrc from './screens/board/BoardEmpty.tsx?raw'
import ifBlockSrc from './screens/board/IfBlock.tsx?raw'
import ruleCardSrc from './screens/board/RuleCard.tsx?raw'
import whenEditorSrc from './screens/board/WhenEditor.tsx?raw'
import overviewSrc from './screens/overview.tsx?raw'
import proseSrc from './screens/predicate-prose.ts?raw'
import trySignInSrc from './screens/board/try-sign-in.ts?raw'
import trySignInRunSrc from './screens/board/try-sign-in-run.ts?raw'
import testModeSrc from './screens/board/test-mode.ts?raw'
import signInTestsSrc from './screens/SignInTests.tsx?raw'
import routeGateSrc from './screens/board/RouteGate.tsx?raw'
import boardBarSrc from './screens/board/BoardBar.tsx?raw'
import boardBuilderSrc from './screens/board/BoardBuilder.tsx?raw'
import statusChangeSrc from './screens/use-status-change.tsx?raw'
import templateFromPolicySrc from './template-from-policy.ts?raw'
import breakInModelSrc from './screens/break-in-model.ts?raw'
import breakInViewSrc from './screens/break-in-view.tsx?raw'
import whatChangesSrc from './screens/what-changes.ts?raw'
import originWordsSrc from './screens/origin-words.ts?raw'
import guardSrc from './screens/guard.ts?raw'
import guardPageSrc from './screens/guard-page.tsx?raw'
import ruleChangesSrc from './screens/rule-changes.ts?raw'
import monitorSampleSrc from './screens/monitor-sample.ts?raw'
import monitoringModelSrc from './screens/monitoring-model.ts?raw'
import monitoringPageSrc from './screens/monitoring-page.tsx?raw'
import statusControlSrc from './screens/status-control.tsx?raw'
import libraryGuardSrc from './screens/library-guard.ts?raw'
import libraryReviewSrc from './screens/library-review.tsx?raw'
import describePanelSrc from './screens/board/DescribePanel.tsx?raw'
import describeStageSrc from './screens/board/DescribeStage.tsx?raw'
import describeStageLogicSrc from './screens/board/describe-stage.ts?raw'
import describeMagicSrc from './screens/board/DescribeMagic.tsx?raw'
import describeSessionSrc from './screens/board/describe-session.ts?raw'
import describeQuickSrc from './screens/board/DescribeQuick.tsx?raw'
import guidedRuleFormSrc from './screens/board/GuidedRuleForm.tsx?raw'
import pickComboSrc from './screens/pick-combo.tsx?raw'
import guidedSetupSrc from './screens/board/GuidedSetup.tsx?raw'
import guidedSetupModelSrc from './screens/board/guided-setup.ts?raw'
import describeSaidSrc from './screens/board/describe-said.ts?raw'
import whoComboSrc from './screens/who-combo.tsx?raw'
import whoOptionsSrc from './screens/who-options.ts?raw'
import describeModelSrc from './create/describe-model.ts?raw'
import describeChecksSrc from './create/describe-checks.ts?raw'
import draftChecksSrc from './draft-checks.ts?raw'
import readAsTextPanelSrc from './screens/board/ReadAsTextPanel.tsx?raw'
import readAsTextSrc from './screens/board/read-as-text.ts?raw'
import ruleFormSrc from './screens/rule-form.tsx?raw'
import flowRailSrc from './screens/flow-rail.tsx?raw'
import builderTestSrc from './screens/builder-test.tsx?raw'
import reviewStepSrc from './screens/review-step.tsx?raw'
import commandBarSrc from './screens/command-bar.tsx?raw'
import gauntletDialogSrc from './screens/gauntlet-dialog.tsx?raw'
import impactArenaDialogSrc from './screens/impact-arena-dialog.tsx?raw'
import whoEditorSrc from './screens/board/WhoEditor.tsx?raw'
import templateCardSrc from './create/TemplateCard.tsx?raw'
import tutorialsSrc from './tour/tutorials.ts?raw'
import tourStopsSrc from './tour/tour-stops.ts?raw'
import tutorialFigureSrc from './tour/TutorialFigure.tsx?raw'
import boardTourSrc from './tour/board-tour.ts?raw'
import boardTourViewSrc from './tour/BoardTour.tsx?raw'
import boardTourArtSrc from './tour/BoardTourArt.tsx?raw'
import applicationPageSrc from './screens/ApplicationPage.tsx?raw'
import appPolicyViewSrc from './screens/app-policy-view.tsx?raw'
import appActivitySrc from './screens/app-activity.tsx?raw'
import activityRowSrc from './screens/sign-in-tests/activity-row.tsx?raw'
import addExistingPolicySrc from './screens/AddExistingPolicy.tsx?raw'
import replaceDialogSrc from './screens/replace-dialog.tsx?raw'
import appPeopleTabsSrc from './screens/app-people-tabs.tsx?raw'
import userDrawerSrc from './screens/UserDrawer.tsx?raw'
import usersPageSrc from './screens/UsersPage.tsx?raw'
import groupsPageSrc from './screens/GroupsPage.tsx?raw'
import appCatalogPageSrc from './screens/AppCatalog.tsx?raw'
import appSetupFormsSrc from './screens/app-setup-forms.tsx?raw'
import appSetupSrc from './app-setup.ts?raw'
import appCatalogSrc from './screens/app-catalog.ts?raw'
import appPageModelSrc from './screens/app-page-model.ts?raw'
import postSignInSrc from './post-sign-in.ts?raw'
import policiesPageSrc from './screens/Policies.tsx?raw'
import flipAccessSrc from './screens/FlipAccess.tsx?raw'
import flipAccessModelSrc from './screens/flip-access.ts?raw'
/* Check access's merged Policy card (20 Oct 2026, phase.ts ONE_POLICY_CARD): sign-in-tests/layouts/* is not globbed, so
   its two new files are named. */
import classic2OneModelSrc from './screens/sign-in-tests/layouts/classic2-one-model.ts?raw'
import classic2OneSrc from './screens/sign-in-tests/layouts/classic2-one.tsx?raw'
/* Check access v3, the run on the builder's own canvas (20 Oct 2026, phase.ts BUILDER_CANVAS_CHECK), and the version
   switch beside it: named for the same reason. */
import boardRunSrc from './screens/sign-in-tests/layouts/board-run.tsx?raw'
import boardRunModelSrc from './screens/sign-in-tests/layouts/board-run-model.ts?raw'
import checkVersionSrc from './screens/sign-in-tests/check-version.ts?raw'
import checkVersionSwitchSrc from './screens/sign-in-tests/CheckVersionSwitch.tsx?raw'
/* Check access in three phases (5 Dec 2026, check-phase.ts, Design only): its switches, the phase views and their
   tracks, the example sign-ins, Aruna's door, This week, Everyone's list and the truth fix's flag. sign-in-tests/ is
   not globbed, so each file is named. */
import answerStripSrc from './screens/sign-in-tests/views/AnswerStrip.tsx?raw'
import arunaDoorSrc from './screens/sign-in-tests/views/ArunaDoor.tsx?raw'
import basicsViewSrc from './screens/sign-in-tests/views/BasicsView.tsx?raw'
import briefViewSrc from './screens/sign-in-tests/views/BriefView.tsx?raw'
import caseShelfSrc from './screens/sign-in-tests/views/CaseShelf.tsx?raw'
import caseGlyphsSrc from './screens/sign-in-tests/views/case-glyphs.tsx?raw'
import devicesViewSrc from './screens/sign-in-tests/views/DevicesView.tsx?raw'
import everyoneViewSrc from './screens/sign-in-tests/views/EveryoneView.tsx?raw'
import lensSwitchSrc from './screens/sign-in-tests/views/LensSwitch.tsx?raw'
import phaseViewsSrc from './screens/sign-in-tests/views/phase-views.ts?raw'
import pillMorphSrc from './screens/sign-in-tests/views/PillMorph.tsx?raw'
import thisSignInSrc from './screens/sign-in-tests/views/ThisSignIn.tsx?raw'
import viewTypesSrc from './screens/sign-in-tests/views/types.ts?raw'
import phaseViewSwitchSrc from './screens/sign-in-tests/views/ViewSwitch.tsx?raw'
import weekViewSrc from './screens/sign-in-tests/views/WeekView.tsx?raw'
import whatIfStripSrc from './screens/sign-in-tests/views/WhatIfStrip.tsx?raw'
import zonesViewSrc from './screens/sign-in-tests/views/ZonesView.tsx?raw'
import distanceTrackSrc from './screens/sign-in-tests/views/tracks/DistanceTrack.tsx?raw'
import osFloorTrackSrc from './screens/sign-in-tests/views/tracks/OsFloorTrack.tsx?raw'
import riskTrackSrc from './screens/sign-in-tests/views/tracks/RiskTrack.tsx?raw'
import checkCasesSrc from './screens/sign-in-tests/check-cases.ts?raw'
import checkFixtureSrc from './screens/sign-in-tests/check-fixture.ts?raw'
import checkPhaseSrc from './screens/sign-in-tests/check-phase.ts?raw'
import checkViewSrc from './screens/sign-in-tests/check-view.ts?raw'
import phaseSwitchSrc from './screens/sign-in-tests/PhaseSwitch.tsx?raw'
import noticedSrc from './screens/sign-in-tests/noticed.ts?raw'
import weekSrc from './screens/sign-in-tests/week.ts?raw'
import whoListSrc from './screens/sign-in-tests/WhoList.tsx?raw'
import whoGetsInSrc from './screens/sign-in-tests/who-gets-in.ts?raw'
import jarvisGreetingSrc from './screens/sign-in-tests/layouts/jarvis-greeting.ts?raw'
import checkTruthSrc from './check-truth.ts?raw'
import { CONDITION_CATALOGUE, scenarios, templates } from './data'
import { TYPED_DECK } from './screens/gauntlet'

/* -----------------------------------------------------------------------------
   The words the testing surfaces may not say.

   Four, from the owner's copy rules: "gauntlet", "blast radius", "rehearse" and
   "try a login". They were this prototype's own names for its ideas, and the
   testing work replaces the ideas; a surface that still said them would be
   teaching the old model under the new one's buttons.

   Only what a person can read is scanned: string literals, template text and
   JSX text. Comments and import paths are not copy — `import … from
   './gauntlet'` is where the Break-in engine still lives, and a comment may
   name the thing it replaced. Identifiers are not copy either, so the `LogIn`
   icon is not "log in". One string is allowed by name: the route value
   'gauntlet', which a caller passes and nobody reads.

   A new testing file joins by living in screens/testing/ (picked up by the
   glob) or by being added to NAMED.
   -------------------------------------------------------------------------- */

const BANNED = ['gauntlet', 'blast radius', 'rehearse', 'try a login']
const ALLOWED = new Set(['gauntlet'])

const TESTING = import.meta.glob<string>(['./screens/testing/**/*.{ts,tsx}', '!./screens/testing/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const NAMED: Record<string, string> = {
  './decision-words.ts': decisionWordsSrc,
  './console/proposed-nav.ts': proposedNavSrc,
  './decision-badge.tsx': decisionBadgeSrc,
  './saved-sign-ins.ts': savedSignInsSrc,
  './screens/sim-env.ts': simEnvSrc,
  /* The status switches and the resolver's standing reasons ("Monitoring:
     would allow with 2FA"), which every testing surface reads out. */
  './screens/status-options.ts': statusOptionsSrc,
  './screens/tenant-resolver.ts': tenantResolverSrc,
  /* A monitor's would-be decision, drawn by Try a sign-in, Policy testing and
     the guard pages alike. */
  './screens/watching-line.tsx': watchingLineSrc,
  './screens/watching-words.ts': watchingWordsSrc,
  /* Try a sign-in on the board: its model, its run, the words and choices of
     test mode (the why-line, the tab a route opens), and the gate it still
     draws on the chain. The sentence, the trace and the dock's views live in
     screens/testing/, and the glob picks them up. */
  './screens/board/try-sign-in.ts': trySignInSrc,
  './screens/board/try-sign-in-run.ts': trySignInRunSrc,
  './screens/board/test-mode.ts': testModeSrc,
  './screens/board/RouteGate.tsx': routeGateSrc,
  /* The tenant's Sign-in tests page (V4 §3); its views live in screens/testing/. */
  './screens/SignInTests.tsx': signInTestsSrc,
  /* The Break-in test: its model, its view, and the What changes line its fix
     preview prints (and the guard pages will). */
  './screens/break-in-model.ts': breakInModelSrc,
  './screens/break-in-view.tsx': breakInViewSrc,
  './screens/what-changes.ts': whatChangesSrc,
  /* The places What changes names the people who moved from. */
  './screens/origin-words.ts': originWordsSrc,
  /* The guard pages: their model, their drawer, What you changed rule by rule,
     and the plan line the While monitoring row prints. */
  './screens/guard.ts': guardSrc,
  './screens/guard-page.tsx': guardPageSrc,
  './screens/rule-changes.ts': ruleChangesSrc,
  './screens/monitor-sample.ts': monitorSampleSrc,
  /* The Monitoring page: its table in words, the page, and the status control
     that opens it from the board. */
  './screens/monitoring-model.ts': monitoringModelSrc,
  './screens/monitoring-page.tsx': monitoringPageSrc,
  './screens/status-control.tsx': statusControlSrc,
  /* The library guard: the rows a zone, a device profile or the risk profile
     in use adds to Review changes, and the stop beside a failing one. */
  './screens/library-guard.ts': libraryGuardSrc,
  './screens/library-review.tsx': libraryReviewSrc,
  /* Describe it: the panel, its session, and the reader and composer whose
     reasons and summaries the panel prints. The reader's word tables
     (describe-words.ts) are NOT here: they are what an admin types, not what
     the console says, and they have to hold "login" to read past it. */
  './screens/board/DescribePanel.tsx': describePanelSrc,
  './screens/board/DescribeStage.tsx': describeStageSrc,
  './screens/board/describe-stage.ts': describeStageLogicSrc,
  './screens/board/DescribeMagic.tsx': describeMagicSrc,
  './screens/board/describe-session.ts': describeSessionSrc,
  /* Guided setup (19 Oct 2026): its panel, model and plain lines, the New rule form, and the Who field it asks with. */
  './screens/board/DescribeQuick.tsx': describeQuickSrc,
  './screens/board/GuidedRuleForm.tsx': guidedRuleFormSrc,
  './screens/pick-combo.tsx': pickComboSrc,
  './screens/board/GuidedSetup.tsx': guidedSetupSrc,
  './screens/board/guided-setup.ts': guidedSetupModelSrc,
  './screens/board/describe-said.ts': describeSaidSrc,
  './screens/who-combo.tsx': whoComboSrc,
  './screens/who-options.ts': whoOptionsSrc,
  './create/describe-model.ts': describeModelSrc,
  /* Its checks: the rows under the answers, and the names the guard lists
     them by once the policy keeps them. */
  './create/describe-checks.ts': describeChecksSrc,
  './draft-checks.ts': draftChecksSrc,
  /* Read as text: the panel and drawer, and the line under the sentences.
     The sentences are predicate-prose.ts, scanned below with the rest. */
  './screens/board/ReadAsTextPanel.tsx': readAsTextPanelSrc,
  './screens/board/read-as-text.ts': readAsTextSrc,
  /* Check access's merged Policy card (20 Oct 2026): its words and its two new pieces. */
  './screens/sign-in-tests/layouts/classic2-one-model.ts': classic2OneModelSrc,
  './screens/sign-in-tests/layouts/classic2-one.tsx': classic2OneSrc,
  /* Check access v3 (20 Oct 2026): the run's words on the builder's cards, and the version switch. */
  './screens/sign-in-tests/layouts/board-run.tsx': boardRunSrc,
  './screens/sign-in-tests/layouts/board-run-model.ts': boardRunModelSrc,
  './screens/sign-in-tests/check-version.ts': checkVersionSrc,
  './screens/sign-in-tests/CheckVersionSwitch.tsx': checkVersionSwitchSrc,
  /* Check access in three phases (5 Dec 2026): the switches, the phase views and their tracks, the example sign-ins,
     Aruna's door, This week, Everyone's list, and the truth fix's flag. */
  './screens/sign-in-tests/views/AnswerStrip.tsx': answerStripSrc,
  './screens/sign-in-tests/views/ArunaDoor.tsx': arunaDoorSrc,
  './screens/sign-in-tests/views/BasicsView.tsx': basicsViewSrc,
  './screens/sign-in-tests/views/BriefView.tsx': briefViewSrc,
  './screens/sign-in-tests/views/CaseShelf.tsx': caseShelfSrc,
  './screens/sign-in-tests/views/case-glyphs.tsx': caseGlyphsSrc,
  './screens/sign-in-tests/views/DevicesView.tsx': devicesViewSrc,
  './screens/sign-in-tests/views/EveryoneView.tsx': everyoneViewSrc,
  './screens/sign-in-tests/views/LensSwitch.tsx': lensSwitchSrc,
  './screens/sign-in-tests/views/phase-views.ts': phaseViewsSrc,
  './screens/sign-in-tests/views/PillMorph.tsx': pillMorphSrc,
  './screens/sign-in-tests/views/ThisSignIn.tsx': thisSignInSrc,
  './screens/sign-in-tests/views/types.ts': viewTypesSrc,
  './screens/sign-in-tests/views/ViewSwitch.tsx': phaseViewSwitchSrc,
  './screens/sign-in-tests/views/WeekView.tsx': weekViewSrc,
  './screens/sign-in-tests/views/WhatIfStrip.tsx': whatIfStripSrc,
  './screens/sign-in-tests/views/ZonesView.tsx': zonesViewSrc,
  './screens/sign-in-tests/views/tracks/DistanceTrack.tsx': distanceTrackSrc,
  './screens/sign-in-tests/views/tracks/OsFloorTrack.tsx': osFloorTrackSrc,
  './screens/sign-in-tests/views/tracks/RiskTrack.tsx': riskTrackSrc,
  './screens/sign-in-tests/check-cases.ts': checkCasesSrc,
  './screens/sign-in-tests/check-fixture.ts': checkFixtureSrc,
  './screens/sign-in-tests/check-phase.ts': checkPhaseSrc,
  './screens/sign-in-tests/check-view.ts': checkViewSrc,
  './screens/sign-in-tests/PhaseSwitch.tsx': phaseSwitchSrc,
  './screens/sign-in-tests/noticed.ts': noticedSrc,
  './screens/sign-in-tests/week.ts': weekSrc,
  './screens/sign-in-tests/WhoList.tsx': whoListSrc,
  './screens/sign-in-tests/who-gets-in.ts': whoGetsInSrc,
  './screens/sign-in-tests/layouts/jarvis-greeting.ts': jarvisGreetingSrc,
  './check-truth.ts': checkTruthSrc,
}

/** Every piece of text a file could put on screen. */
function uiStrings(src: string, file = 'x.tsx'): string[] {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const out: string[] = []
  const visit = (node: ts.Node) => {
    /* Where a module comes from is not something anybody reads. */
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) return
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) return
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) out.push(node.text)
    else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) out.push(node.text)
    else if (ts.isJsxText(node) && node.text.trim()) out.push(node.text.trim())
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

const offences = (src: string, file: string) =>
  uiStrings(src, file).filter((s) => !ALLOWED.has(s) && BANNED.some((w) => s.toLowerCase().includes(w)))

/* "login", "logins", "log-in", the spaced forms "log in" and "logged in",
   which the first pass let through ("A user attempts to log in" headed the
   trail's overview after it), and the verb's other forms, "logs in" and
   "logging in", which the second let through: the trail's catch-all row read
   "logs in on one factor", and the board tour "Allow logs them in". */
const LOGIN = /\blog(?:s|ged|ging)?(?:-|\s)?(?:(?:me|you|him|her|them|us)\s)?ins?\b/i

describe('the scanner', () => {
  it('reads strings, template text and JSX text, and nothing else', () => {
    const src = [
      "import { run } from './gauntlet'",
      "import { LogIn } from 'lucide-react'",
      '// the gauntlet this replaces',
      "const a = 'Allow on 1 factor'",
      'const b = `Rule ${n} · rehearse`',
      "const c = () => <p title=\"Try a sign-in\">Blast radius <LogIn /></p>",
      "const d = import('./gauntlet-dialog')",
    ].join('\n')
    expect(uiStrings(src)).toEqual(['Allow on 1 factor', 'Rule ', ' · rehearse', 'Try a sign-in', 'Blast radius'])
    expect(offences(src, 'x.tsx')).toEqual([' · rehearse', 'Blast radius'])
  })

  it('reads login in all its spellings, and not in words that merely contain it', () => {
    for (const s of ['A login', 'Logins fall through', 'log-in page', 'A user attempts to log in', 'Logged in', 'logs in on one factor', 'Logging in', 'a logged-in user', 'Allow logs them in']) {
      expect(LOGIN.test(s), s).toBe(true)
    }
    for (const s of ['Sign in', 'the catalog', 'a dialog in the board', 'log into', 'Blogging', 'catalogs in the console', 'dialogs in a row']) expect(LOGIN.test(s), s).toBe(false)
  })

  it('lets the route value through, and only it', () => {
    expect(offences("go({ name: 'board', open: 'gauntlet' })", 'x.ts')).toEqual([])
    expect(offences("const t = 'Open the gauntlet'", 'x.ts')).toEqual(['Open the gauntlet'])
  })
})

describe('the testing surfaces', () => {
  const files = { ...NAMED, ...TESTING }

  it('finds the files it is meant to scan', () => {
    /* A glob that matched nothing would make the next test vacuous. */
    expect(Object.keys(TESTING)).toEqual(
      expect.arrayContaining(['./screens/testing/sign-in-form.ts', './screens/testing/session.tsx', './screens/testing/SignInFields.tsx', './screens/testing/evidence.ts']),
    )
  })

  it('say none of the banned words', () => {
    for (const [file, src] of Object.entries(files)) {
      expect(`${file}: ${offences(src, file).join(' | ')}`).toBe(`${file}: `)
    }
  })

  /* The board's own entry to it. The bar's pips said "Check" and graded a
     deck; Check's first section was "Try a login", which Try a sign-in retired
     (final spec, A.8) — and Try a sign-in became Check access (owner, 1 Oct
     2026: "can we call it something related to access"), said once in
     names.ts, so the bar names it by the constant. */
  it('reach the board by Check access', () => {
    expect(offences(boardBarSrc, 'BoardBar.tsx')).toEqual([])
    expect(uiStrings(boardBarSrc, 'BoardBar.tsx')).not.toContain('Try a sign-in')
    /* BUILDER_CHECK is ACCESS_CHECK off the Design line, and "Test sign-in" on it (testSignIn, 7 Dec 2026). */
    expect(boardBarSrc).toContain('{BUILDER_CHECK}')
    expect(boardBarSrc).toContain('`${BUILDER_CHECK} (T)`')
    expect(ACCESS_CHECK).toBe('Check access')
  })

  /* And the two sheets the pips opened, which the palette reached until M4:
     the Break-in test counts in Saved sign-ins now, and What changes is a row
     of the checks before saving, so Check and What changes over the stage had
     nothing left to say that is not said where it is acted on. */
  it('leave no Check or What changes sheet on the board, and no palette command to one', () => {
    expect(Object.keys(import.meta.glob('./screens/board/{BoardSheet,CheckTab,ImpactTab}.tsx'))).toEqual([])
    const said = uiStrings(boardBuilderSrc, 'BoardBuilder.tsx')
    expect(said).not.toContain('Open Check')
    expect(said).not.toContain('Open What changes')
  })

  /* The trail kept the old names on its own copies of the two tools — the
     review step's buttons said "Gauntlet" and "Blast radius", and its guides
     taught them. Its sweep says the testing work's name, What changes. Its
     deck is the Attempt deck and never the Break-in test: it deals the chip
     cards and grades them, the Break-in test deals the typed deck and counts,
     and one name on both put two numbers on the same rules. The guided build
     that ended on the real Break-in test is retired for Describe it. */
  it('are named the Attempt deck and What changes on the trail and in its guides as well', () => {
    const TRAIL: Record<string, string> = {
      'review-step.tsx': reviewStepSrc,
      'command-bar.tsx': commandBarSrc,
      'gauntlet-dialog.tsx': gauntletDialogSrc,
      'impact-arena-dialog.tsx': impactArenaDialogSrc,
      'tutorials.ts': tutorialsSrc,
      'tour-stops.ts': tourStopsSrc,
      'TutorialFigure.tsx': tutorialFigureSrc,
    }
    for (const [file, src] of Object.entries(TRAIL)) {
      expect(`${file}: ${offences(src, file).join(' | ')}`).toBe(`${file}: `)
    }
    expect(uiStrings(reviewStepSrc, 'review-step.tsx')).toEqual(expect.arrayContaining(['Attempt deck', 'What changes']))
    const DECK_SAYERS: Record<string, string> = {
      'review-step.tsx': reviewStepSrc,
      'command-bar.tsx': commandBarSrc,
      'gauntlet-dialog.tsx': gauntletDialogSrc,
      'tutorials.ts': tutorialsSrc,
      'tour-stops.ts': tourStopsSrc,
    }
    for (const [file, src] of Object.entries(DECK_SAYERS)) {
      const said = uiStrings(src, file).filter((s) => /break-in/i.test(s))
      expect(`${file}: ${said.join(' | ')}`).toBe(`${file}: `)
    }
  })
})

/* The login → sign-in pass (25 Sep 2026). A sign-in is the product's word for
   what a policy decides; "login" was the prototype's, and it had crept back
   into the prose renderer, which every rule line in the console goes through.
   These files carried it and carry none of it now. */
describe('sign-in, not login', () => {
  const PASSED: Record<string, string> = {
    'Board.tsx': boardSrc,
    /* One rule card, folded and open, and the board without one: the card's
       summary, its unfolded IF and the empty board all name the catch-all, and
       one card saying two words for one thing is how the pair drifts. */
    'RuleCard.tsx': ruleCardSrc,
    'IfBlock.tsx': ifBlockSrc,
    'BoardEmpty.tsx': boardEmptySrc,
    'overview.tsx': overviewSrc,
    'WhenEditor.tsx': whenEditorSrc,
    'predicate-prose.ts': proseSrc,
    'use-status-change.tsx': statusChangeSrc,
    /* The switch confirmations' words, moved out of use-status-change.tsx. */
    'status-options.ts': statusOptionsSrc,
    'template-from-policy.ts': templateFromPolicySrc,
    /* The notes on losing the last application, which say what stops: deciding
       sign-ins, or monitoring (Monitor, 25 Sep 2026). */
    'AppsPane.tsx': appsPaneSrc,
    'builder-dialogs.tsx': builderDialogsSrc,
    'PolicyDetails.tsx': policyDetailsSrc,
    /* The pass finished (M4): the rule form, the trail's flow and its test
       dialog, the rule's who, the template preview, and every guide — the
       tutorials, both tours and their figures. */
    'rule-form.tsx': ruleFormSrc,
    'flow-rail.tsx': flowRailSrc,
    'builder-test.tsx': builderTestSrc,
    'review-step.tsx': reviewStepSrc,
    'command-bar.tsx': commandBarSrc,
    'gauntlet-dialog.tsx': gauntletDialogSrc,
    'impact-arena-dialog.tsx': impactArenaDialogSrc,
    'WhoEditor.tsx': whoEditorSrc,
    'TemplateCard.tsx': templateCardSrc,
    'tutorials.ts': tutorialsSrc,
    'tour-stops.ts': tourStopsSrc,
    'TutorialFigure.tsx': tutorialFigureSrc,
    'board-tour.ts': boardTourSrc,
    /* The board tour's own view and figures: the Then figure's form said
       "Log in" over a result that said "Signed in". */
    'BoardTour.tsx': boardTourViewSrc,
    'BoardTourArt.tsx': boardTourArtSrc,
  }

  it('says sign-in wherever these files put words on screen', () => {
    /* Every testing surface too: they were written after the pass, in its words. */
    for (const [file, src] of Object.entries({ ...PASSED, ...NAMED, ...TESTING })) {
      /* A screen id is a route name, not a word on screen: the old console's page is 'old-login'. */
      const said = uiStrings(src, file).filter((s) => LOGIN.test(s) && s !== 'old-login')
      expect(`${file}: ${said.join(' | ')}`).toBe(`${file}: `)
    }
  })

  /* data.ts is the tenant as well as the catalogue, so it is read as data:
     the hint under each condition, and every template's description and rule
     lines. Template NAMES are left alone — "Step up on suspicious login" is
     the product's own catalogue entry (docs/v0-policy-flow.md), and product
     parity keeps the console's words. */
  /* The application page, its Add existing policy drawer and its Users and
     Groups tabs, the User list with its drawer, and the Groups pages (10 Oct
     2026). They name policies, people and sign-ins on every row, so they are
     held to both lists: sign-in, and none of the banned words. */
  it('says sign-in and none of the banned words on the application, user and group pages', () => {
    const PEOPLE: Record<string, string> = {
      'ApplicationPage.tsx': applicationPageSrc,
      /* Its Policies tab (15 Oct 2026, spec APP-POLICY-TAB.md): the policy read in the page, the application's
         sign-ins and the policy's changes, and the sign-in row it shares with Sign-in activity. */
      'app-policy-view.tsx': appPolicyViewSrc,
      'app-activity.tsx': appActivitySrc,
      'activity-row.tsx': activityRowSrc,
      'AddExistingPolicy.tsx': addExistingPolicySrc,
      /* Replace policy's one confirm (24 Oct 2026), opened over that drawer. */
      'replace-dialog.tsx': replaceDialogSrc,
      'app-people-tabs.tsx': appPeopleTabsSrc,
      'UserDrawer.tsx': userDrawerSrc,
      'UsersPage.tsx': usersPageSrc,
      'GroupsPage.tsx': groupsPageSrc,
    }
    for (const [file, src] of Object.entries(PEOPLE)) {
      expect(uiStrings(src, file).length, file).toBeGreaterThan(10)
      const said = uiStrings(src, file).filter((s) => LOGIN.test(s))
      expect(`${file}: ${said.join(' | ')}`).toBe(`${file}: `)
      expect(`${file}: ${offences(src, file).join(' | ')}`).toBe(`${file}: `)
    }
  })

  /* Add application (13 Oct 2026, spec APP-CREATE-AND-ACCESS.md §5): Choose
     application, the unsaved application's set-up tabs, and the setup and
     catalogue models whose labels they print. Their words are copied from the
     live console's forms, which say "Login Options" and "each login attempt",
     so they are held to both lists as the application pages are.

     A URL is not a word: the values an admin pastes into the service provider
     are the IdP's own addresses, and its host is login.xecurify.com
     (app-setup.ts `idpValues`). Only a whole string that is a URL is passed
     over; a sentence with one inside is still read. */
  it('says sign-in and none of the banned words on Add application', () => {
    const ADD: Record<string, string> = {
      'AppCatalog.tsx': appCatalogPageSrc,
      'app-setup-forms.tsx': appSetupFormsSrc,
      'app-setup.ts': appSetupSrc,
      'app-catalog.ts': appCatalogSrc,
      'app-page-model.ts': appPageModelSrc,
    }
    const url = /^https?:\/\/\S+$/
    for (const [file, src] of Object.entries(ADD)) {
      expect(uiStrings(src, file).length, file).toBeGreaterThan(10)
      const said = uiStrings(src, file).filter((s) => !url.test(s) && LOGIN.test(s))
      expect(`${file}: ${said.join(' | ')}`).toBe(`${file}: `)
      expect(`${file}: ${offences(src, file).join(' | ')}`).toBe(`${file}: `)
    }
  })

  /* Post sign-in policies (13 Oct 2026, spec POST-SIGN-IN-POLICIES.md): the
     owner named the two types "Sign-in policy" and "Post sign-in policy", and
     the word "login" never appears on screen — the research called them
     post-login, and the model's catalogue copies vendors' event names, so
     both are where it could creep in. The Policies page holds both tabs; an
     application's Post sign-in tab (AppPostSignIn.tsx) links them, with their
     events. Their rules are built in the board, which the board's own scans
     cover (owner, 13 Oct 2026: no builder of their own).

     That tab is read through a glob, so the rest of this file runs while it is
     being written; the first assertion below still requires it. "AI" and
     "assistant" are held here too, as the copy rules ban them everywhere. */
  const APP_POST_SIGN_IN = import.meta.glob<string>('./screens/AppPostSignIn.tsx', { query: '?raw', import: 'default', eager: true })

  it('says sign-in and none of the banned words on post sign-in policies and the Policies page', () => {
    expect(Object.keys(APP_POST_SIGN_IN)).toEqual(['./screens/AppPostSignIn.tsx'])
    const POST: Record<string, string> = {
      'post-sign-in.ts': postSignInSrc,
      'AppPostSignIn.tsx': APP_POST_SIGN_IN['./screens/AppPostSignIn.tsx'] ?? '',
      'Policies.tsx': policiesPageSrc,
      /* Flip access, the Policies page's Access view (rollout `flipAccess`, 7 Dec 2026). */
      'FlipAccess.tsx': flipAccessSrc,
      'flip-access.ts': flipAccessModelSrc,
    }
    for (const [file, src] of Object.entries(POST)) {
      expect(uiStrings(src, file).length, file).toBeGreaterThan(10)
      const said = uiStrings(src, file).filter((s) => LOGIN.test(s))
      expect(`${file}: ${said.join(' | ')}`).toBe(`${file}: `)
      expect(`${file}: ${offences(src, file).join(' | ')}`).toBe(`${file}: `)
      const machine = uiStrings(src, file).filter((s) => /\bAI\b/.test(s) || /\bassistant\b/i.test(s))
      expect(`${file}: ${machine.join(' | ')}`).toBe(`${file}: `)
    }
  })

  it('says sign-in in the condition hints and the template texts', () => {
    const said = [
      ...CONDITION_CATALOGUE.map((c) => c.hint),
      ...templates.flatMap((t) => [t.description, ...t.rules.map((r) => r.ifText)]),
      ...scenarios.flatMap((s) => [s.description, ...s.rules.map((r) => r.ifText)]),
    ]
    expect(said.length).toBeGreaterThan(20)
    expect(said.filter((s) => LOGIN.test(s))).toEqual([])
  })

  /* The Break-in test prints its cards' names and the rules their fixes add.
     They live in gauntlet.ts, beside the chip deck's older words, so they are
     read from the deck itself rather than from the file. And their stories
     and whys: Access checks prints each attempt's story on its row (owner,
     1 Oct 2026), and seven of them said "logs in" or "logs back in". */
  it('names every Break-in card and fix in sign-ins', () => {
    const shown = TYPED_DECK.flatMap((c) => [c.name, c.story, c.why, ...(c.fix ? [c.fix.name, c.fix.why] : [])])
    expect(shown.filter((s) => LOGIN.test(s) || /\blogs back in\b/i.test(s))).toEqual([])
  })
})

/* SIMULATOR (owner, 6 Dec 2026: "a dedicated name called simulator"). The page is called Simulator on Design, and the
   name is said only through names.ts, so one constant moves it. Two catalogue names keep the word with its device
   meaning, an iOS emulator: the risk signal "iOS Simulator" and the device check "Not a simulator". The house ban on
   "simulator" in the device run's text stays (device-truth.test.ts), and BANNED above is unchanged. */
describe('the Simulator name', () => {
  const CATALOGUE = ['iOS Simulator', 'Not a simulator']
  const SOURCES = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../**/*.d.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  })
  const NAMES = './screens/sign-in-tests/names.ts'
  /** A string that says the product's name somewhere other than inside a catalogue name. */
  /** The capitalised name, or a door to the page in any case ("Open simulator"); lowercase prose about the engine's
   *  own simulator ("this simulator can construct") is another meaning and passes. */
  const DOOR = /\b(?:open(?: in)?|back to|go to)\s+(?:the\s+)?simulator\b/i
  const saysName = (s: string) => {
    const t = CATALOGUE.reduce((r, c) => r.split(c).join(''), s)
    return /Simulator/.test(t) || DOOR.test(t)
  }

  it('is pinned, and the page keeps Access checks with no line', () => {
    expect(SIMULATOR).toBe('Simulator')
    expect(ACCESS_CHECKS).toBe('Access checks')
    expect(ACCESS_CHECK).toBe('Check access')
  })

  it('lets the catalogue names through and catches the product name', () => {
    expect(saysName('iOS Simulator')).toBe(false)
    expect(saysName('Not a simulator')).toBe(false)
    expect(saysName('Open Simulator')).toBe(true)
    expect(saysName('Back to Simulator')).toBe(true)
    expect(saysName('Open in simulator')).toBe(true)
    expect(saysName('every situation this simulator can construct')).toBe(false)
  })

  it('is said only through names.ts', () => {
    /* A glob that matched nothing, or missed the catalogue, would make the next check vacuous. */
    expect(Object.keys(SOURCES)).toEqual(expect.arrayContaining(['./risk-signals.ts', './device-health-v2.ts', NAMES, '../main.tsx']))
    /* Only a file whose text holds the word can say it; parsing the rest would only cost time. */
    const said = Object.entries(SOURCES)
      .filter(([file, src]) => file !== NAMES && /simulator/i.test(src))
      .flatMap(([file, src]) => uiStrings(src, file).filter(saysName).map((s) => `${file}: ${s}`))
    expect(said).toEqual([])
  })
})
