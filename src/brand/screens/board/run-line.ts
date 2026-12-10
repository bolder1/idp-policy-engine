/* What a Test sign-in run is doing, said once, in the canvas's Test mode tag (rollout `runInTestFlag`; owner, 10 Dec
   2026: "instead of using the heading to show which rule is testing, add this to the Test mode button… and make the top
   head static and one line").

   The run (BoardCheckRun) knows the line; the tag lives in the builder (BoardBuilder). A small store between them
   rather than a prop threaded through BoardCheck, which owns neither. Empty while no run is on the canvas. */
import { useSyncExternalStore } from 'react'

let line = ''
/* Who said the line: a run leaving the canvas (its exit still playing) clears only its own, never the next run's. */
let owner: symbol | null = null
const subs = new Set<() => void>()

export function setRunLine(next: string, by: symbol | null = null): void {
  if (next === '' && by !== null && owner !== by) return
  owner = next === '' ? null : by
  if (next === line) return
  line = next
  for (const s of subs) s()
}

const subscribe = (s: () => void) => {
  subs.add(s)
  return () => {
    subs.delete(s)
  }
}

export function useRunLine(): string {
  return useSyncExternalStore(subscribe, () => line, () => '')
}
