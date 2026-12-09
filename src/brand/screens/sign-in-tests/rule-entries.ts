/* The policy's rules a test can be filled from, as rows: Fill from a rule (try-cond-fill.tsx) and Additional
   conditions' Add (try-cond-pick.tsx, rollout `tryConditionsAll`). Only network, device and sign-in time count, and
   with `attrs` the attributes too, since only those have fields. */
import type { LucideIcon } from 'lucide-react'

import { kindFrom } from '../../condition-trim'
import { conditionName, conditionType, type Condition, type Rule } from '../../data'
import { leaves } from '../../predicate'
import { useBrand } from '../../store'
import { conditionIcon, conditionTone, profileKindIcon } from '../board/tones'

const TESTABLE = new Set(['zone', 'fingerprint', 'schedule'])
const NEGATED = /not|outside/

export interface Pill {
  key: string
  label: string
  icon: LucideIcon
  not: boolean
  /** The condition's family colour, as its field and the canvas wear it (`.is-tone-*`). */
  tone?: string
}

export interface Entry {
  id: string
  num: number
  name: string
  pills: Pill[]
  rule: Rule
}

/** The policy's rules a test can be filled from: number, name and what each checks as pills. With `attrs`, rules that
    check attributes count too (Additional conditions, rollout `tryConditionsAll`, where attributes have fields). */
export function useRuleEntries(rules: readonly Rule[], attrs = false): Entry[] {
  const { zones, fingerprints } = useBrand()
  const modeOf = (id: string) => fingerprints.find((p) => p.id === id)?.mode
  const pillsOf = (c: Condition, at: string): Pill[] => {
    const tone = conditionTone(c.typeId, conditionType(c.typeId).group)
    return bare(c, at).map((p) => ({ ...p, tone }))
  }
  const bare = (c: Condition, at: string): Pill[] => {
    const not = NEGATED.test(c.operator)
    if (c.typeId === 'zone') {
      const icon = conditionIcon('zone', 'Library')
      const names = c.values.map((id) => zones.find((z) => z.id === id)?.name).filter((n): n is string => !!n)
      return (names.length ? names : [conditionName(c)]).map((label, i) => ({ key: `${at}-${i}`, label, icon, not }))
    }
    if (c.typeId === 'fingerprint') {
      const icon = profileKindIcon(kindFrom(c, modeOf)) ?? conditionIcon('fingerprint', 'Device')
      const names = c.values.map((id) => fingerprints.find((p) => p.id === id)?.name).filter((n): n is string => !!n)
      return (names.length ? names : [conditionName(c)]).map((label, i) => ({ key: `${at}-${i}`, label, icon, not }))
    }
    if (c.typeId === 'schedule') return [{ key: at, label: 'Sign-in time', icon: conditionIcon('schedule', 'Access time'), not }]
    return [{ key: at, label: conditionName(c), icon: conditionIcon(c.typeId, 'Attributes'), not }]
  }

  const entries: Entry[] = rules.flatMap((rule, i) => {
    if (!rule.enabled) return []
    const testable = leaves(rule.when).filter((c) => (TESTABLE.has(c.typeId) || (attrs && (c.typeId === 'user-attr' || c.typeId === 'custom-attr'))))
    if (testable.length === 0) return []
    return [{ id: rule.id, num: i + 1, name: rule.name, pills: testable.flatMap((c, j) => pillsOf(c, `${rule.id}-${j}`)), rule }]
  })
  return entries
}
