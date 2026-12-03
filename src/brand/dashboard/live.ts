import { useSyncExternalStore } from 'react'
import type { ActivityRow } from '../screens/sign-in-tests/activity'

/* -----------------------------------------------------------------------------
   Live (rollout.ts dashboardAlive; owner, 2 Dec 2026: "make it more alive …
   more interaction"). A switch in the Dashboard's bar: while it is on, new
   sign-ins arrive on a beat. Each is one of the engine's own modelled sign-ins
   from the week (sources.ts useActivity), arriving again now, so who, what,
   from where and what decided it stay true to the tenant's policies.

   The board adds what arrived to its totals and to the newest point of its
   charts, and Recent sign-ins lists them first. Switching Live off clears them,
   so the board reads the week again, the same numbers Sign-in activity says.
   Kept for the visit only, like the sample requests.
   -------------------------------------------------------------------------- */

/** How often a beat comes while Live is on. */
export const BEAT_MS = 2400
/** How many arrivals Recent sign-ins keeps at its head. */
const KEEP = 12

export interface Live {
  on: boolean
  /** Sign-ins that arrived since Live came on, newest first. */
  arrivals: ActivityRow[]
  /** What they add to the board's totals. */
  added: { allowed: number; mfa: number; blocked: number; unclear: number }
  /** When the last beat came. */
  at: Date | null
}

const OFF: Live = { on: false, arrivals: [], added: { allowed: 0, mfa: 0, blocked: 0, unclear: 0 }, at: null }

let live: Live = OFF
let timer: number | null = null
let tick = 0
const listeners = new Set<() => void>()
const emit = (next: Live) => {
  live = next
  listeners.forEach((l) => l())
}

export function useLive(): Live {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => live,
    () => live,
  )
}

/**
 * The sign-ins that arrive on one beat, from the week's modelled ones (newest first).
 *
 * `tick` counts the beats since Live came on (0, 1, 2 …); `week` is the engine's week. Return the rows that arrive now,
 * in the order they arrived (newest first). Return none for a quiet beat.
 */
export function arrivalsFor(tick: number, week: readonly ActivityRow[]): ActivityRow[] {
  // TODO(human): decide how a beat feels. Right now every beat brings exactly one sign-in, taken in turn from the week.
  if (week.length === 0) return []
  return [week[tick % week.length]]
}

/** "Wed 23:05": how the table says when, said for now. */
function whenNow(now: Date): string {
  const day = now.toLocaleDateString('en-GB', { weekday: 'short' })
  return `${day} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function beat(week: () => readonly ActivityRow[]) {
  const now = new Date()
  const came = arrivalsFor(tick, week()).map((r, i) => ({ ...r, id: `live:${tick}:${i}:${r.id}`, when: whenNow(now) }))
  tick++
  if (came.length === 0) {
    emit({ ...live, at: now })
    return
  }
  const added = { ...live.added }
  for (const r of came) {
    if (r.result === 'blocked') added.blocked++
    else if (r.result === 'unclear') added.unclear++
    else if (r.decision === '2fa') added.mfa++
    else added.allowed++
  }
  emit({ on: true, arrivals: [...came, ...live.arrivals].slice(0, KEEP), added, at: now })
}

/** Switch Live on or off. `week` is read on each beat, so a policy changed meanwhile is the one deciding. */
export function setLive(on: boolean, week: () => readonly ActivityRow[]) {
  if (timer !== null) window.clearInterval(timer)
  timer = null
  if (!on) {
    tick = 0
    emit(OFF)
    return
  }
  emit({ ...OFF, on: true, at: new Date() })
  timer = window.setInterval(() => beat(week), BEAT_MS)
}
