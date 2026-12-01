import { isRevisit } from './revisit'
import type { BrandScreen, LeaveGuard } from './store'

/* What `useLeaveGuard` (leave-guard.tsx) does with the store's one guard, as a plain function so a test can run it
   without a DOM. A module of its own because leave-guard.tsx exports components (fast refresh).

   `g` is registered while `active`. The cleanup releases exactly that object and then hands the guard back to a host
   page when there is one: the Proposed Settings page, whose embedded sliders guard only while open. */
export function holdLeaveGuard(
  g: LeaveGuard,
  active: boolean,
  register: (g: LeaveGuard) => void,
  release: (g: LeaveGuard) => void,
  handBack: (() => void) | null,
): (() => void) | undefined {
  if (!active) return undefined
  register(g)
  return () => {
    release(g)
    handBack?.()
  }
}

/** True when the screen holding `g` can take `to` without leaving (its `keeps`): `go` then navigates without asking. A
    guard that names no `keeps`, which is every screen on Today, never keeps. Nor does a move from `from` that `go` treats
    as a revisit (revisit.ts): that remounts the screen, so its draft would go without the dialog. */
export function keepsWithoutAsking(g: LeaveGuard | null, from: BrandScreen, to: BrandScreen): boolean {
  return !!g?.keeps?.(to) && !isRevisit(from, to)
}
