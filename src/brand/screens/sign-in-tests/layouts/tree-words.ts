import { shows } from '../../../rollout'

/* The Tree's words that differ by line (TreeLayout.tsx). rollout.ts `treeComplete`, Design only: off it, the words the
   Tree always had. */
const TREE_COMPLETE: boolean = shows('treeComplete')

/** The last row's why title, when the walk landed on it: "If no rule matches" / "No rule matched". */
export function lastRowTitle(possible: boolean): string {
  if (TREE_COMPLETE) return possible ? 'If no rule matches' : 'No rule matched'
  return possible ? 'If no rule above matches' : 'No rule above matched'
}
