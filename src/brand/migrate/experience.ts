import { useSyncExternalStore } from 'react'
import { MIGRATION_PICKERS } from './phase'
import type { Policy } from '../data'
import { useBrand } from '../store'

/* -----------------------------------------------------------------------------
   Which migration experience the prototype plays (owner, 16 Nov 2026: "a dropdown where we can change the experience
   based on need, so we can go through all the personas"). Three variations of what happens after the loader:

     Today        the flow as built (A), unchanged
     Assisted     what the stakeholders asked for (B): approve or reject, no editing in review, rejections go to
                  miniOrange; Make active; Roll back for the months old and new run side by side
     Self-serve   what the owner asked for (C): edit in review or from the app, ready-made checks in one click,
                  Approve, Make active, Roll back

   Kept in this browser only. The static render (tests) is always Today, so the default markup does not change.
   Beside it, the review facts the store does not keep: a rejection and its reason, a fix from miniOrange, a roll back.
   ----------------------------------------------------------------------------- */

export type MigrationExperience = 'yesterday' | 'today' | 'assisted' | 'self'

export const EXPERIENCES: { value: MigrationExperience; label: string }[] = [
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'today', label: 'Today' },
  { value: 'assisted', label: 'Assisted' },
  { value: 'self', label: 'Self-serve' },
]

/** Until when an app can roll back to its old policy: the old pages stay for 6 to 8 months. An example date. */
export const ROLL_BACK_UNTIL = '15 Jun 2027'

const KEY = 'idp.migration-experience'

function read(): MigrationExperience {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'assisted' || v === 'self' || v === 'yesterday' ? v : 'today'
  } catch {
    return 'today'
  }
}

let current: MigrationExperience = typeof window === 'undefined' ? 'today' : read()
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}

/** Yesterday (16 Nov 2026) is kept as it was, for comparison (owner, 17 Nov 2026); Today adds Reject, review status,
 *  Roll back and Contact support. Both are the built flow, not the Assisted or Self-serve proposals. */
export const isBuilt = (e: MigrationExperience) => e === 'today' || e === 'yesterday'

export function setExperience(next: MigrationExperience) {
  current = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* private window: the choice lasts until the page closes */
  }
  emit()
}

export function useExperience(): MigrationExperience {
  const picked = useSyncExternalStore(subscribe, () => current, () => 'today' as MigrationExperience)
  return MIGRATION_PICKERS ? picked : 'today'
}

/* --- Review facts the store does not keep ------------------------------------------------ */

export interface ReviewFact {
  /** Assisted: rejected with a reason, waiting on miniOrange. */
  rejected?: { reason: string; ref: string; /** When it was rejected (ms). Older seeds have none. */ at?: number }
  /** Sent to miniOrange support with the rejection: the one request it went in (contact-support.tsx). */
  support?: { request: string }
  /** Assisted: miniOrange fixed it and sent it back to To review. */
  updated?: string
  /** Made active, then rolled back: the old policy decides again. */
  rolledBack?: true
  /** The ready-made checks ran. */
  checked?: true
}

let facts: Record<string, ReviewFact> = {}
let nextRef = 4821
const setFact = (id: string, patch: (f: ReviewFact) => ReviewFact) => {
  facts = { ...facts, [id]: patch(facts[id] ?? {}) }
  emit()
}

/** Assisted: a rejection, with the reason miniOrange works from. Returns the request number. */
export function rejectMoved(id: string, reason: string) {
  const ref = `MO-${nextRef++}`
  setFact(id, (f) => ({ ...f, updated: undefined, rejected: { reason, ref, at: Date.now() } }))
  return ref
}

/** Today: taking a rejection back, by approving after all. */
export function clearRejected(id: string) {
  setFact(id, (f) => ({ ...f, rejected: undefined, support: undefined }))
}

/** The prototype stands in for miniOrange: the rejected draft comes back, fixed, to To review. */
export function fixByMiniOrange(id: string) {
  setFact(id, (f) => ({ ...f, rejected: undefined, support: undefined, updated: f.rejected ? `Fixed as asked: ${f.rejected.reason}` : 'Updated by miniOrange' }))
}

export function markRolledBack(id: string, on: boolean) {
  setFact(id, (f) => ({ ...f, rolledBack: on ? true : undefined }))
}

export function markChecked(ids: readonly string[]) {
  facts = { ...facts, ...Object.fromEntries(ids.map((id) => [id, { ...(facts[id] ?? {}), checked: true as const }])) }
  emit()
}

/* --- A review in progress, for the showcase (rollout.ts `reviewMixSeed`; owner, 1 Dec 2026) -------------------

   "Change the status for some of the things … maybe 12 of them can be in review. The rest of them can be divided into
   approved and rejected … add some rejected with some good details for why they are rejected."

   Every moved draft opened To review, so the Approve and Reject cards read 0 and Contact support had nothing to show.
   The first twelve stay To review; of the rest, every third is rejected with a reason an admin would really give, and
   the others are approved. The reasons are the kinds of thing a move can get wrong: a lost step, a missing range, a
   changed time zone, a merged group, a shortened period. */
export const REVIEW_MIX_KEEP = 12

export const REJECT_REASONS: readonly string[] = [
  'The second factor is missing. The old policy asked for one on every sign-in.',
  'The office range 203.0.113.0/24 is not in the zone this rule checks, so office sign-ins fall through to Deny.',
  'Two groups were merged into one rule. Contractors must stay on password plus OTP, apart from Employees.',
  'Sign-in hours came over as 09:00 to 18:00 UTC. The old policy used India time.',
  'The rule order changed. Executives now match the general rule before their own.',
  'The limit of 2 registered devices per user was left out, and nothing replaces it.',
  'The India location restriction became a zone with no country in it.',
  'Remember this device was 30 days in the old policy and is 7 days here.',
  'The old adaptive policy checked the time of day. No rule here has a Sign-in time condition.',
  'The custom deny message was replaced with the default text.',
  'Admins could turn off their own second factor in the old policy. Here it is forced.',
  'This application was grouped with two others. It needs a policy of its own.',
]

/** Sets the mix on the moved drafts, in the order given: the first few stay To review, then two approved for each one
    rejected. `approve` is the store's own write (`reviewMoved`); the rejections are kept here, each with its request
    number, as a rejection made by hand is. */
export function seedReviewMix(ids: readonly string[], approve: (id: string) => void): void {
  const next: Record<string, ReviewFact> = { ...facts }
  let reason = 0
  /* Seeded rejections a few hours apart, latest first, from a fixed day so a render is the same every time. */
  const day = Date.UTC(2026, 11, 13, 16)
  ids.slice(REVIEW_MIX_KEEP).forEach((id, i) => {
    if (i % 3 === 2) {
      const at = day - reason * 5 * 3_600_000
      next[id] = { ...(next[id] ?? {}), rejected: { reason: REJECT_REASONS[reason++ % REJECT_REASONS.length], ref: `MO-${nextRef++}`, at } }
    } else approve(id)
  })
  facts = next
  emit()
}

/** Sends rejected drafts to support as ONE request, and returns its number. Each keeps its own rejection and reason;
    what they share is the request they travel in (rollout.ts `contactSupport`). */
export function sendToSupport(ids: readonly string[]): string {
  const request = `MO-${nextRef++}`
  facts = { ...facts, ...Object.fromEntries(ids.map((id) => [id, { ...(facts[id] ?? {}), support: { request } }])) }
  emit()
  return request
}

/** Where the rejected drafts stand with support: the ones sent, the requests they went in, and the ones still to
    send. `ids` are the moved drafts, in the list's order (support-tracker.tsx). */
export function supportStanding(ids: readonly string[], f: Readonly<Record<string, ReviewFact>>): { sent: string[]; waiting: string[]; requests: string[] } {
  const rejected = ids.filter((id) => !!f[id]?.rejected)
  const sent = rejected.filter((id) => !!f[id]?.support)
  return { sent, waiting: rejected.filter((id) => !f[id]?.support), requests: [...new Set(sent.map((id) => f[id]!.support!.request))] }
}

/** The policies Contact support previews: the ones asked for that are still rejected and not sent (support-tracker.tsx).
    The facts come in, since a static render reads none of its own. */
export function supportRows<P extends { id: string }>(policies: readonly P[], f: Readonly<Record<string, ReviewFact>>): P[] {
  const { waiting } = supportStanding(
    policies.map((p) => p.id),
    f,
  )
  return policies.filter((p) => waiting.includes(p.id))
}

/** The facts as they stand, outside React (the seed's test, and anything that only reads once). */
export const reviewFactsNow = (): Readonly<Record<string, ReviewFact>> => facts

const EMPTY: Record<string, ReviewFact> = {}
export function useReviewFacts(): Record<string, ReviewFact> {
  return useSyncExternalStore(subscribe, () => facts, () => EMPTY)
}

/* --- A migrated policy's state, for its status everywhere (moved-status.tsx, 18 Nov 2026) --------------------- */

export type MovedReview = 'review' | 'approved' | 'rejected'

export function useMovedState(policy: Policy | undefined) {
  const { moved } = useBrand()
  const facts = useReviewFacts()
  const old = useExperience() === 'yesterday'
  if (!policy || old || !policy.movedFrom?.length) return { migrated: false, review: null as MovedReview | null, rolledBack: false }
  const review: MovedReview | null =
    policy.status !== 'draft' ? null : facts[policy.id]?.rejected ? 'rejected' : moved[policy.id]?.reviewed ? 'approved' : 'review'
  return { migrated: true, review, rolledBack: policy.status === 'inactive' && !!facts[policy.id]?.rolledBack }
}
