import type { ActivityRow } from '../screens/sign-in-tests/activity'

/* Needs attention (rollout.ts dashboardAttention): at most three lines worked out from the tenant, the one that costs
   the most sign-ins first, each with the one place to fix it. Pure, so the board and its tests read the same lines. */

export type AttentionGo = { to: 'app'; appId: string } | { to: 'user'; name: string }

export interface Attention {
  key: string
  title: string
  sub: string
  fix: string
  go: AttentionGo
  /** The week's sign-ins the line is about: how the lines are ranked. */
  weight: number
}

interface App {
  id: string
  name: string
}

/** Weighted sign-ins of the week, by a key, keeping only rows that pass. */
function tally(rows: readonly ActivityRow[], keep: (r: ActivityRow) => boolean, key: (r: ActivityRow) => string): Map<string, number> {
  const out = new Map<string, number>()
  for (const r of rows) if (keep(r)) out.set(key(r), (out.get(key(r)) ?? 0) + r.weight)
  return out
}

/** The entry with the most, or null when there is none above zero. Ties go to the first seen, so the line is stable. */
function top(counts: Map<string, number>, among?: ReadonlySet<string>): [string, number] | null {
  let best: [string, number] | null = null
  for (const [k, n] of counts) if ((!among || among.has(k)) && n > 0 && (!best || n > best[1])) best = [k, n]
  return best
}

const count = (n: number, one: string, many: string) => `${Math.round(n).toLocaleString('en-US')} ${Math.round(n) === 1 ? one : many}`

/**
 * What needs a look this week:
 * - the app with no policy that the most sign-ins were blocked at (or, when none was blocked, signed in to);
 * - the app whose policy is not active that the most sign-ins went to;
 * - the person blocked most often.
 * A line with nothing behind it is left out; the rest go most sign-ins first, three at most.
 */
export function attentionLines(rows: readonly ActivityRow[], bare: readonly App[], waiting: readonly App[]): Attention[] {
  const lines: Attention[] = []
  const name = (apps: readonly App[], id: string) => apps.find((a) => a.id === id)?.name ?? id
  const byApp = tally(rows, () => true, (r) => r.appId)
  const blockedByApp = tally(rows, (r) => r.result === 'blocked', (r) => r.appId)
  const bareIds = new Set(bare.map((a) => a.id))
  const blockedAt = top(blockedByApp, bareIds)
  const gap = blockedAt ?? top(byApp, bareIds)
  if (gap) {
    const [id, n] = gap
    const signIns = count(n, 'sign-in', 'sign-ins')
    lines.push({
      key: 'no-policy',
      title: `${name(bare, id)} has no policy`,
      sub: blockedAt ? `${signIns} blocked this week` : `${signIns} this week`,
      fix: 'Add policy',
      go: { to: 'app', appId: id },
      weight: n,
    })
  }
  const idle = top(byApp, new Set(waiting.map((a) => a.id)))
  if (idle) {
    const [id, n] = idle
    lines.push({ key: 'not-active', title: `${name(waiting, id)}'s policy is not active`, sub: `${count(n, 'sign-in', 'sign-ins')} this week`, fix: 'Review', go: { to: 'app', appId: id }, weight: n })
  }
  const person = top(tally(rows, (r) => r.result === 'blocked', (r) => r.who))
  if (person) {
    const [who, n] = person
    lines.push({ key: 'blocked-person', title: `${who} was blocked most`, sub: `${count(n, 'time', 'times')} this week`, fix: 'Review', go: { to: 'user', name: who }, weight: n })
  }
  return lines.sort((a, b) => b.weight - a.weight).slice(0, 3)
}
