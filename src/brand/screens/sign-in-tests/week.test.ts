import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
/* These scenes are the September showcase's (Compliant devices, the office readers, its saved sign-ins): pinned to the
   seed before the data sweep (rollout `seedSweep`), which seed-sweep.test.ts covers on its own. */
vi.mock('../../rollout', async (o) => {
  const actual = await o<typeof import('../../rollout')>()
  return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
})

import type { Policy } from '../../data'
import type { Tenant } from '../../fixtures'
import { blockedReason, mergeOffers, planMove, type MoveContext } from '../../migrate/plan'
import { scaleApps, scaleLegacy } from '../../migrate/scale-seed'
import { withSavedDraft } from '../../policy-draft'
import { designEnv, designTenant } from './check-fixture'
import { weekOf, type WeekReport } from './week'

/* -----------------------------------------------------------------------------
   This week (spec 5 Dec, 5.8, K1–K3) on the Design tenant: what the stored drafts would change over the modelled
   week. The day is a literal, because SAMPLE_DAY is `new Date()`.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const MONDAY = new Date('2026-12-07T09:00:00')

/** The rows as the view says them: kind, person, application, policy, when and from where. */
const said = (week: WeekReport) => week.rows.map((r) => [r.kind, r.word, r.personId, r.appId, r.policyName, r.when, r.from])

const K1_ROWS = [
  ['newly-allowed', 'Newly allowed', 'u-hr-1', 'workday', 'Workday for HR', 'Sun 09:30', 'Office network'],
  ['newly-allowed', 'Newly allowed', 'u-sales-2', 'salesforce', 'Salesforce for Sales', 'Mon 11:20', 'Frankfurt, Germany'],
  ['cant-tell', "Can't tell", 'u-sales-1', 'salesforce', 'Salesforce for Sales', 'Tue 02:40', 'Tor exit'],
]
const K1_TILES = [
  ['newly-blocked', 'Newly blocked', 0],
  ['newly-allowed', 'Newly allowed', 218 + 12],
  ['mfa-changes', 'MFA changes', 0],
  ['cant-tell', "Can't tell", 3],
]
const tilesOf = (week: WeekReport) => week.tiles.map((x) => [x.kind, x.word, x.n])

describe('this week', () => {
  it('K1: Kavya on Workday and Rahul on Salesforce newly allowed, Aisha on Salesforce can’t tell, no one newly blocked', () => {
    const week = weekOf(t.policies, env, MONDAY)
    expect(tilesOf(week)).toEqual(K1_TILES)
    expect(said(week)).toEqual(K1_ROWS)
    /* The post sign-in draft (Collaboration tools) and the draft with no application (Zoom meetings) change no
       sign-in, so nothing of theirs is replayed. */
    for (const r of week.rows) expect(['workday', 'salesforce']).toContain(r.facts.appId)
    expect(new Set(week.rows.map((r) => r.key)).size).toBe(week.rows.length)
  })

  it('K1: the seven days before Monday, oldest first, refused today and with the drafts', () => {
    const { days } = weekOf(t.policies, env, MONDAY)
    expect(days).toEqual([
      { day: 'Mon', today: 31, drafts: 31 - 12 },
      { day: 'Tue', today: 4, drafts: 4 },
      { day: 'Wed', today: 54, drafts: 54 },
      { day: 'Thu', today: 213, drafts: 213 },
      { day: 'Fri', today: 161, drafts: 161 },
      { day: 'Sat', today: 146, drafts: 146 },
      { day: 'Sun', today: 310, drafts: 310 - 218 },
    ])
  })

  it('K2: with no drafts nothing moves, and the two lines are one', () => {
    const live = t.policies.filter((p) => p.status !== 'draft').map((p) => ({ ...p, pendingDraft: undefined }))
    const week = weekOf(live, env, MONDAY)
    expect(week.tiles.map((x) => x.n)).toEqual([0, 0, 0, 0])
    expect(week.rows).toEqual([])
    expect(week.days).toHaveLength(7)
    for (const d of week.days) expect(d.drafts).toBe(d.today)
  })

  it('K3: no tile or row says "If turned on"', () => {
    const week = weekOf(t.policies, env, MONDAY)
    for (const w of [...week.tiles.map((x) => x.word), ...week.rows.map((r) => r.word)]) expect(w).not.toMatch(/if turned on/i)
  })

  it('each row carries the sign-ins it stands for, and a kind’s rows add up to its tile', () => {
    const week = weekOf(t.policies, env, MONDAY)
    expect(week.rows.map((r) => r.weight)).toEqual([218, 12, 3])
    for (const tile of week.tiles) expect(week.rows.filter((r) => r.kind === tile.kind).reduce((n, r) => n + r.weight, 0)).toBe(tile.n)
  })

  it('keys a row by the sign-in: person, application, day and time', () => {
    expect(weekOf(t.policies, env, MONDAY).rows.map((r) => r.key)).toEqual(['u-hr-1|workday|2026-12-06 09:30', 'u-sales-2|salesforce|2026-11-30 11:20', 'u-sales-1|salesforce|2026-12-01 02:40'])
  })
})

/* -----------------------------------------------------------------------------
   The tenant the app shows: the Design tenant after the on-load move, which check-fixture leaves out (round 1's
   walk: 479 rows, mostly "Newly allowed · Sanjay Bhatt · <app>", and Newly allowed at 44,938).
   -------------------------------------------------------------------------- */

/** The Design tenant after the on-load move (start-after.tsx): every old policy that can move is moved at once
 *  (store.tsx `migrateAtOnce`, the plan use-move-plan.ts makes) and approved into Policies (finale.tsx AutoAdd). A new
 *  policy arrives first in the list as a draft that names what it moved from; rows for an application that already
 *  has a policy join it, into its rules while it is a draft, into its saved draft once it decides sign-ins. */
function migratedTenant(): Tenant {
  const d = designTenant()
  const apps = [...d.apps, ...scaleApps.filter((a) => !d.apps.some((x) => x.id === a.id))]
  const ctx: MoveContext = { apps, groups: d.groups, users: d.directory.people, zones: d.zones, policies: d.policies, staged: [], methods: d.methods.map((m) => m.name), fingerprints: d.fingerprints }
  const movable = scaleLegacy.policies.filter((lp) => !blockedReason(lp, ctx))
  const plan = planMove(movable, scaleLegacy, ctx, mergeOffers(movable, ctx).map((o) => o.key))
  const join = (p: Policy, add: Policy['rules']): Policy =>
    p.status === 'monitor' || p.status === 'draft' ? { ...p, rules: [...p.rules, ...add] } : withSavedDraft(p, { rules: [...(p.pendingDraft?.rules ?? p.rules), ...add], fallback: p.pendingDraft?.fallback ?? p.fallback })
  let policies = [...d.policies]
  for (const pp of plan.policies) {
    const into = pp.into?.id
    policies = into && policies.some((p) => p.id === into) ? policies.map((p) => (p.id === into ? join(p, pp.policy.rules) : p)) : [pp.policy, ...policies]
  }
  return {
    ...d,
    apps,
    policies,
    zones: [...d.zones, ...plan.zones.filter((z) => !d.zones.some((x) => x.id === z.id))],
    fingerprints: [...d.fingerprints, ...plan.profiles.filter((f) => !d.fingerprints.some((x) => x.id === f.id))],
  }
}

const waitingMoved = (p: Policy) => !!p.movedFrom?.length && p.status === 'draft'

describe('this week on the tenant after the move', () => {
  const m = migratedTenant()
  const week = weekOf(m.policies, designEnv(m), MONDAY)

  it('has the moved policies the app opens with, each a draft on an application', () => {
    const moved = m.policies.filter(waitingMoved)
    expect(moved.length).toBeGreaterThan(40)
    for (const p of moved) expect(p.appIds.length).toBeGreaterThan(0)
  })

  it('replays none of them: the same handful of rows and the same tiles as the seed', () => {
    expect(said(week)).toEqual(K1_ROWS)
    expect(tilesOf(week)).toEqual(K1_TILES)
    const moved = new Set(m.policies.filter(waitingMoved).map((p) => p.name))
    for (const r of week.rows) expect(moved.has(r.policyName)).toBe(false)
  })

  it('so the door’s Drafts box (its first two rows) is Kavya on Workday and Rahul on Salesforce', () => {
    expect(week.rows.slice(0, 2).map((r) => [r.personId, r.appId])).toEqual([
      ['u-hr-1', 'workday'],
      ['u-sales-2', 'salesforce'],
    ])
  })
})

describe('this week: two drafts on one application', () => {
  const workday = t.policies.find((p) => p.id === 'sc-workday-hr')!
  const seed = weekOf(t.policies, env, MONDAY)

  it('counts a sign-in once in the tiles, the days and the rows', () => {
    const copy: Policy = { ...workday, id: 'sc-workday-hr-copy', name: 'Workday for HR, copy' }
    const week = weekOf([...t.policies, copy], env, MONDAY)
    expect(said(week)).toEqual(K1_ROWS)
    expect(tilesOf(week)).toEqual(K1_TILES)
    expect(week.days).toEqual(seed.days)
  })

  it('keeps the replay that moves the sign-in, whichever draft comes first', () => {
    /* A second Workday draft that refuses everyone moves no one; it is listed first, and Kavya's row still shows. */
    const strict: Policy = { ...workday, id: 'sc-workday-strict', name: 'Workday, no one', rules: [] }
    const week = weekOf([strict, ...t.policies], env, MONDAY)
    expect(said(week)).toEqual(K1_ROWS)
    expect(tilesOf(week)).toEqual(K1_TILES)
  })
})
