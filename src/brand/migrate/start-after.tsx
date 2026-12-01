import { useEffect, useLayoutEffect, useRef } from 'react'

import { useBrand } from '../store'
import { OPENS_AFTER_MIGRATION } from './phase'
import { useMovePlan } from './use-move-plan'
import { seedReviewMix } from './experience'
import { shows } from '../rollout'

/* The showcase opens on a review already under way: twelve To review, the rest approved or rejected (rollout.ts
   `reviewMixSeed`, experience.ts `seedReviewMix`). */
const REVIEW_MIX: boolean = shows('reviewMixSeed')

/* The showcase opens after the migration (owner, 18 Nov 2026; migrate/phase.ts START_AFTER_MIGRATION). On the first
   render, before the first paint, every old policy that can move is moved at once: the same plan Migrate would run, with
   no stage, toast or tour, so the console opens on Policies with New and Old policies side by side. Once per load; the
   profile menu's Bring back old policies reloads into the console before the move. Mounted once, beside AutoAdd. */
export function StartAfterMigration() {
  const store = useBrand()
  const { plan } = useMovePlan()
  const done = useRef(false)
  useLayoutEffect(() => {
    if (done.current || !OPENS_AFTER_MIGRATION || store.migrationStarted) return
    done.current = true
    if (plan.policies.length) store.migrateAtOnce(plan)
  }, [plan, store])
  /* Once the moved drafts are in the list, and once per load. */
  const mixed = useRef(false)
  useEffect(() => {
    if (!REVIEW_MIX || mixed.current || !OPENS_AFTER_MIGRATION || !store.migrationStarted) return
    const drafts = store.policies.filter((p) => p.movedFrom?.length && p.status === 'draft' && p.appIds.length > 0)
    if (drafts.length === 0) return
    mixed.current = true
    seedReviewMix(
      drafts.map((p) => p.id),
      (id) => store.reviewMoved(id, true),
    )
  }, [store])
  return null
}
