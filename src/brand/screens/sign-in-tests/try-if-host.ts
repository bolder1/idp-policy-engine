import { shows } from '../../rollout'
/* Test sign-in's If part (rollout `tryIfConditions`, Design only): what try-if.tsx hands ConditionPopover, and the reads
   behind its pills. Its own file so ConditionPopover can read the host without importing the panel. */
import { createContext, type ReactNode } from 'react'

import type { Condition, Rule } from '../../data'
import { kindFrom } from '../../condition-trim'
import { leaves } from '../../predicate'

/** A host of the If part that is not a rule (try-if.tsx). `offers` narrows the attribute menu to what a test can state;
    `tag` draws a small pill beside a value's name in its list (owner, 8 Dec 2026: "instead of having a separate, we can
    just have a basic pill beside all the options in the list"). Absent, as on every rule, the menus are unchanged. */
export interface ConditionHost {
  offers?: (menuValue: string) => boolean
  tag?: (c: Condition, value: string) => ReactNode
  /** Drawn at the top of a value list, under its search (Test sign-in: "Enter an IP or place", "Describe a device"). */
  lead?: (c: Condition) => ReactNode
  /** An attribute (its menu value) that already has a row and cannot be added again. */
  taken?: (menuValue: string) => boolean
  /** The heading a value is listed under ("In this policy", "Other zones"), groups in the order first met once sorted
      by `groupRank`. Absent, the list is one run. */
  groupOf?: (c: Condition, value: string) => { label: string; rank: number } | null
}
export const ConditionHostContext = createContext<ConditionHost | null>(null)

/** The menu rows a test can state: the ones condition-picks.ts `rulePreset` turns into the sign-in. */
export function testOffers(menuValue: string): boolean {
  const type = menuValue.split(':')[0]
  return type === 'zone' || type === 'schedule' || type === 'fingerprint' || type === 'user-attr' || type === 'custom-attr'
}

const NEGATED = /not|outside/

/** Each value the rules use for this condition's attribute, asked the affirmative way, and the numbers (as on the
    canvas) of the rules that use it. A Device profile condition counts only profiles of its own kind. */
export function valuesInRules(
  c: Pick<Condition, 'typeId' | 'key' | 'values'>,
  rules: readonly Pick<Rule, 'when'>[],
  modeOf: Parameters<typeof kindFrom>[1],
): Map<string, number[]> {
  const out = new Map<string, number[]>()
  const kind = kindFrom(c, modeOf)
  rules.forEach((r, i) => {
    for (const l of leaves(r.when)) {
      if (l.typeId !== c.typeId || NEGATED.test(l.operator)) continue
      if (c.typeId === 'fingerprint' && kind && kindFrom(l, modeOf) !== kind) continue
      if (c.key && l.key && c.typeId !== 'fingerprint' && l.key !== c.key) continue
      for (const v of l.values) {
        if (!v) continue
        const at = out.get(v) ?? []
        if (!at.includes(i + 1)) out.set(v, [...at, i + 1])
      }
    }
  })
  return out
}

/** Additional conditions: the If part opening on the policy's own conditions, empty (rollout `tryConditionsAll`, Design only; try-if.tsx). */
export const TRY_COND_ALL: boolean = shows('tryConditionsAll')
