import type { FactKey } from '../sign-in-facts'
import type { TenantResolution } from '../tenant-resolver'
import type { TokenId } from '../testing/sign-in-sentence'

/* Test sign-in, Phase 1 (rollout `testPhases`, 8 Dec): always an answer. A rule that checks something the test leaves
   out counts as no match, and the walk goes on — the DEFINITE reading the trace already holds (simulate.ts
   `tracePolicy`: `hitIndex` / `decision`). When that answer could still change, a note says details are missing and
   offers to add each one. */

/** What the test left out, when the answer could change: the form rows to add, in form order, and the rules that check them. */
export interface BasicMissing {
  tokens: TokenId[]
  /** 1-based rule numbers above the deciding rule that could not be read. */
  rules: number[]
}

/** The note: generic, with the fix in it — which detail is missing can't be told reliably, so none is named (owner, 8 Dec). */
export const MISSING_NOTE = 'Some details are missing from your test, so the answer may change. Add sign-in conditions for an exact result.'

const TOKEN_ORDER: readonly TokenId[] = ['person', 'from', 'device', 'when', 'risk']

/** The form row that states a fact. */
export function tokenOfFact(k: FactKey): TokenId | null {
  if (k.startsWith('device.')) return 'device'
  if (k === 'address' || k === 'asn' || k.startsWith('location')) return 'from'
  if (k === 'date' || k === 'time') return 'when'
  if (k === 'risk') return 'risk'
  if (k === 'person') return 'person'
  return null
}

/** The definite reading of a resolution that Depends: decided by what the trace already worked out. Anything else unchanged. */
export function definiteOf(res: TenantResolution): TenantResolution {
  const d = res.trace?.decision ?? null
  if (res.status !== 'depends' || !d) return res
  return { ...res, status: 'decided', decision: d }
}

/** What the note needs, read from the resolution BEFORE `definiteOf`: null unless it Depends. */
export function missingOf(res: TenantResolution): BasicMissing | null {
  const t = res.trace
  if (res.status !== 'depends' || !t) return null
  const above = t.steps.filter((s) => s.match === 'unknown' && (t.hitIndex === null || s.index < t.hitIndex))
  const keys = above.flatMap((s) => s.conditions.flatMap((c) => c.missing))
  const found = new Set(keys.map(tokenOfFact).filter((x): x is TokenId => x !== null))
  return { tokens: TOKEN_ORDER.filter((x) => found.has(x)), rules: above.map((s) => s.index + 1) }
}
