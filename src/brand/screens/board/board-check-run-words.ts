/* The run canvas's words (BoardCheckRun.tsx), in a file of their own so the component file exports components only.
   rollout.ts `runMissingBadge` and `runWhoClear`, Design only. */
import type { EngineRule } from '../sign-in-tests/engine-run'

/* Short and generic (owner, 8 Dec 2026: "make it short, simple and generic… just tell something is missing… let the
   user find their problem"). The badge's title still names what the test left out. */
export const MISSING_IN_TEST = 'Missing details'
export const NOT_IN_TEST = 'Missing from your test'
/** The badge's words: the same for any rule the test left something out of. */
export function missingBadgeWords(_r: Pick<EngineRule, 'checks'>): string {
  return MISSING_IN_TEST
}
/** The who row's finding by name, or null when the test did not say who (the row keeps its value). A test run as a
    group is said by the group: "Anyone in Engineering is in the rule", "Anyone in Engineering is not in the rule". */
export function whoClearLine(r: Pick<EngineRule, 'checks'>, asGroup: string | null = null): string | null {
  const c = r.checks.find((x) => x.category === 'who')
  if (!c || c.status === 'unknown' || !c.line) return null
  /* Said as the audience first, the group after (owner, 8 Dec 2026: "go generic like Maya is in the audience… maybe
     with the group's name is also fine"): "Maya Iyer is in the audience, through Engineering", "Maya Iyer isn't in the
     audience". A test run as a group says the group. */
  if (asGroup) return c.status === 'pass' ? `The ${asGroup} group is in the audience` : `The ${asGroup} group isn't in the audience`
  const said = /^(.+?) is (not )?in (.+)$/.exec(c.line)
  if (!said) return c.line
  const [, who, not, via] = said
  return not || c.status !== 'pass' ? `${who} isn't in the audience` : `${who} is in the audience, through the ${via} group`
}
