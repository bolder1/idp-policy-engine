import { shows } from '../../rollout'

/* The Sign-in simulator's side panels take one good width and a grip on their edge, as the builder's panel does, and
   lose the Narrow / Widen and Copy buttons (owner, 7 Dec 2026: "can remove these two, no use, and we can give it a good
   width by default and can drag to resize, as we have inside the builder, same treatment"). Rollout `simulatorSlim`,
   Design only. Read once. */
export const PANEL_GRIP: boolean = shows('simulatorSlim')

/** The panel's opening width and the grip's range (px). */
export const PANEL_GRIP_W = 440
export const PANEL_GRIP_MIN = 380
export const PANEL_GRIP_MAX = 640
