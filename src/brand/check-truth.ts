import { shows } from './rollout'

/* -----------------------------------------------------------------------------
   CHECK TRUTH (owner, 5 Dec 2026: "the zone changes, the device profile changes, and the things we can actually
   implement"). rollout.ts `checkTruth`, Design only.

   One module, read once, so every file the fix touches asks the same constant and a test can switch it with
   `vi.mock('<rel>/check-truth', () => ({ CHECK_TRUTH: true }))`. Off, every reader returns exactly what it returns
   today: Dev handoff and Tester see no change.
   -------------------------------------------------------------------------- */

/** The run says what really happened (5 Dec): blacklist named, v2 health graded, step-up keeps the score, no-policy words. */
export const CHECK_TRUTH: boolean = shows('checkTruth')
