import { shows } from '../../rollout'

/* Test sign-in's "Graphite frame, marked cards" look (rollout.ts `testModeGraphite`, Design only; owner, 7 Dec 2026:
   "this looks sucks… the execution is not there, the colour and all, redo it"). One switch, read once, for the three
   files that draw the test: BoardCheck.tsx (the frame), BoardCheckRun.tsx (the pill and the cards) and
   CheckBoardResult.tsx (the result). Off, each keeps the look it had. */
export const TEST_GRAPHITE: boolean = shows('testModeGraphite')
