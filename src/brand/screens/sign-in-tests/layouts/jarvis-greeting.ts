import { COPILOT_NAME } from '../jarvis-mode/copilot-name'

/* -----------------------------------------------------------------------------
   Aruna's greeting, in one place (spec 5 Dec, WP7): the two lines JarvisLayout says once a session as her HUD comes
   up, lifted as they are so her door (views/ArunaDoor.tsx) says the same words. With no run she offers to walk one
   through; with a run on the stage she offers the why. Not time-based. The once-a-session guard (`greeted()` /
   `markGreeted()`, sessionStorage `idp.jarvis.greeted`) stays in JarvisLayout.
   -------------------------------------------------------------------------- */

/** Aruna's self-introduction: `empty` when no run is on the stage (the door passes true). */
export function arunaGreeting(empty: boolean): string {
  return empty ? `I'm ${COPILOT_NAME}. Run a sign-in and I'll walk you through it.` : `I'm ${COPILOT_NAME}. Ask me why, or what would change it.`
}
