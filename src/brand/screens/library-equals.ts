/* Network zone and Device profile conditions read "=" (rollout `libraryEquals`, 30 Nov 2026).

   Owner: "the operator can be just like zones = this. Same goes for device. Also, for zones, it can be a
   multi-selector. For device profile … for trusted device it has to be a single selector, for device health it
   can be a multi-selector."

   Only the WORDS change. The stored operator stays `in zone` / `matches`, so the evaluators, the describe text
   and the migration plans read every rule exactly as before. A rule stored with the negation reads "≠" and keeps
   its menu, so nothing silently changes meaning and it can be put right. */
import { shows } from '../rollout'

export const LIBRARY_EQUALS: boolean = shows('libraryEquals')

/** Device health reads Compliant · Not compliant, a dropdown in place of the fixed "Equals" (rollout `healthCompliantOp`,
    owner 16 Dec 2026). Words only: the stored operator stays `matches` / `does not match`. */
export const HEALTH_COMPLIANT: boolean = shows('healthCompliantOp')

/** The operator as a Device health row says it. */
export const healthWord = (op: string): string => (op === 'matches' ? 'Compliant' : 'Not compliant')

/** The affirmative operator of each library kind, by condition type id. */
const AFFIRM: Record<string, string> = { zone: 'in zone', fingerprint: 'matches' }

/** Whether this condition type reads "=" / "≠". */
export const equalsKind = (typeId: string): boolean => LIBRARY_EQUALS && typeId in AFFIRM

/** The operator as the row says it: "=" or "≠" for the library kinds, the stored words otherwise. */
export const opWord = (typeId: string, op: string): string => (equalsKind(typeId) ? (op === AFFIRM[typeId] ? '=' : '≠') : op)

/** A plain "=": drawn as text, with no menu behind it. */
export const fixedEquals = (typeId: string, op: string): boolean => equalsKind(typeId) && op === AFFIRM[typeId]

/** A value list where some rows are picked alone (a Trusted device) and the rest are ticked (Device health).
    Picking a lone row replaces everything, and picking it again keeps it, as a select does. Ticking any other row
    drops a lone pick first, so a condition holds one trusted device or any number of health profiles, never both. */
export function pickMixed(values: string[], v: string, alone: (id: string) => boolean): string[] {
  if (alone(v)) return [v]
  const kept = values.filter((x) => !alone(x))
  return kept.includes(v) ? kept.filter((x) => x !== v) : [...kept, v]
}
