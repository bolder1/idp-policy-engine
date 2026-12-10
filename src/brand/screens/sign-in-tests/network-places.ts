/* A place in Test sign-in's Location list (rollout `multiNetwork`): its identity and its words. */
import { PLACES } from '../../places'
import type { FormPlace } from '../testing/sign-in-form'
import { placeName, FROM_ADDRESS } from '../testing/sign-in-fields'

/** A place's identity in a list: two picks of one place are one. */
export function placeKey(p: FormPlace): string {
  if (p.kind === 'stated') return `place:${p.placeId}`
  if (p.kind === 'custom') return `custom:${p.facts.country ?? ''}|${p.facts.state ?? ''}|${p.facts.city ?? ''}`
  if (p.kind === 'distance') return `distance:${p.zoneId}:${p.rangeIndex}:${p.km}`
  return FROM_ADDRESS
}

export function placeLabel(p: FormPlace): string {
  if (p.kind === 'stated') {
    const found = PLACES.find((x) => x.id === p.placeId)
    return found ? placeName(found) : 'Stated place'
  }
  if (p.kind === 'custom') return p.facts.city ?? p.facts.state ?? p.facts.country ?? 'Stated place'
  if (p.kind === 'distance') return `${p.km} km from a zone`
  return 'From IP address'
}

/** An IP address's place, as the lookup gives it (rollout `networkApart`): "Pune, India, from the IP", or that it has
    none. Takes `placeSummary`'s words for a from-address place. */
export function ipPlaceWord(summary: string): string {
  const name = summary.replace(/^From IP address( · )?/, '')
  if (!name || name === 'no place' || name === 'not in the sample table') return 'Location unknown'
  return `${name}, from the IP`
}
