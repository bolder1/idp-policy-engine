import { describe, expect, it } from 'vitest'

import { REJECT_REASONS, REVIEW_MIX_KEEP, reviewFactsNow, seedReviewMix } from './experience'

/* The showcase's review under way (rollout.ts `reviewMixSeed`): twelve To review, the rest approved or rejected. */
describe('the review mix', () => {
  const ids = Array.from({ length: 53 }, (_, i) => `moved-${i + 1}`)
  const approved: string[] = []
  seedReviewMix(ids, (id) => approved.push(id))
  const facts = reviewFactsNow()
  const rejected = ids.filter((id) => facts[id]?.rejected)

  it('leaves the first twelve To review', () => {
    const untouched = ids.slice(0, REVIEW_MIX_KEEP)
    expect(untouched.some((id) => approved.includes(id) || rejected.includes(id))).toBe(false)
  })
  it('splits the rest: two approved for each one rejected', () => {
    expect(approved).toHaveLength(28)
    expect(rejected).toHaveLength(13)
    expect(approved.some((id) => rejected.includes(id))).toBe(false)
  })
  it('gives every rejection a reason and its own request number', () => {
    const refs = rejected.map((id) => facts[id].rejected!.ref)
    expect(new Set(refs).size).toBe(rejected.length)
    expect(refs.every((r) => /^MO-\d+$/.test(r))).toBe(true)
    expect(rejected.every((id) => REJECT_REASONS.includes(facts[id].rejected!.reason))).toBe(true)
  })
  it('says nothing banned in a reason', () => {
    expect(REJECT_REASONS.join(' ')).not.toMatch(/\blog ?in\b|\bAI\b|assistant/i)
  })
})
