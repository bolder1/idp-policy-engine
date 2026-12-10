import { shows } from '../../rollout'

/* When Test sign-in may run (owner, 7 Dec 2026: "test sign-ins should have some limitation… if the user is in the
   middle of a rule create they can't test, they have to at least save the rule… and other edge cases as well").
   Design only until he checks (rollout `testSignInGate`).

   A test reads the rules as they are saved, so it waits until every rule is whole and saved. One reason shows at a
   time, the first that applies, in this order:
   1. not a sign-in policy (a post sign-in policy, or an edition without testing): the button's existing reason;
   2. no rule yet: nothing to test;
   3. a rule with an empty part: it cannot be saved yet, so finishing comes before saving;
   4. a rule (or "Nothing else matched") not saved. */
export const TEST_SIGN_IN_GATE: boolean = shows('testSignInGate')
/** Design only (rollout `testOnSavedRules`; owner, 9 Dec 2026: "saving the rule is enough… no unsaved rules"): an unsaved
 *  "Nothing else matched" no longer holds the test; only the rules do. */
export const TEST_RULES_ONLY: boolean = shows('testOnSavedRules')

export type TestAvailabilityInput = {
  /** An app access policy, in an edition with testing (BoardBuilder `canTest`). */
  canTest: boolean
  /** How many rules the canvas holds, not counting "Nothing else matched". */
  ruleCount: number
  /** The 1-based numbers of the rules with an empty part (rule-gaps.ts `policyGaps`). */
  gapRules: readonly number[]
  /** "Nothing else matched" has an empty part. */
  fallbackGap: boolean
  /** The 1-based numbers of the rules not saved with Save rule (BoardBuilder `unsavedIds`). */
  unsavedRules: readonly number[]
  /** "Nothing else matched" not saved (BoardBuilder `fallbackUnsaved`). */
  fallbackUnsaved: boolean
}

export type TestAvailability = { on: true } | { on: false; reason: string }

export const NOT_TESTABLE = 'Only app access policies decide sign-ins'
const LAST_ROW = 'Nothing else matched'

/** "rule 2", "rules 2 and 3", "rules 2, 3 and 5": the numbers as the cards show them. */
export function rulesWords(nums: readonly number[]): string {
  const ns = [...nums].sort((a, b) => a - b)
  if (ns.length === 1) return `rule ${ns[0]}`
  return `rules ${ns.slice(0, -1).join(', ')} and ${ns.at(-1)}`
}

/* The rules first, then the last row: "rule 2 and Nothing else matched". */
function whatWords(nums: readonly number[], lastRow: boolean): string {
  if (nums.length === 0) return LAST_ROW
  const r = rulesWords(nums)
  return lastRow ? `${r} and ${LAST_ROW}` : r
}

export function testAvailability(i: TestAvailabilityInput): TestAvailability {
  if (!i.canTest) return { on: false, reason: NOT_TESTABLE }
  if (i.ruleCount === 0) return { on: false, reason: 'Add a rule to test a sign-in' }
  if (i.gapRules.length > 0 || i.fallbackGap) return { on: false, reason: `Finish ${whatWords(i.gapRules, i.fallbackGap)} to test a sign-in` }
  if (i.unsavedRules.length > 0 || i.fallbackUnsaved) return { on: false, reason: `Save ${whatWords(i.unsavedRules, i.fallbackUnsaved)} to test a sign-in` }
  return { on: true }
}
