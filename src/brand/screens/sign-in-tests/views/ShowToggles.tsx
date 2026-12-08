import { ListOrdered, Network, TextQuote, type LucideIcon } from 'lucide-react'
import type { JSX } from 'react'

import './canvas-tools.css'

/* -----------------------------------------------------------------------------
   HOW THE RESULT IS SHOWN, IN THE PAGE HEAD (owner, 7 Dec 2026: "Steps and Map can move to a dedicated place for the
   change toggle"; "an option where the user can toggle, show one at a time or both together — by default only show the
   steps; if the user wants they can access the brief, and can hide the steps completely and check the brief").

   Steps and Brief are toggles that can both be on, never both off (the last one on holds). Map is the other way of
   drawing the run, so it stands apart after a rule: pressing it leaves Steps and Brief; pressing either of them leaves
   Map. Pressed reads in the selection blue, never orange. Rollout `simulatorSlim`, Design only.
   -------------------------------------------------------------------------- */

export interface ShowState {
  map: boolean
  steps: boolean
  brief: boolean
}

export function ShowToggles(p: { value: ShowState; onChange: (next: ShowState) => void }): JSX.Element {
  const { value: v, onChange } = p
  const press = (key: 'steps' | 'brief') => {
    if (v.map) return onChange({ map: false, steps: key === 'steps', brief: key === 'brief' })
    const next = { ...v, [key]: !v[key] }
    if (!next.steps && !next.brief) return
    onChange(next)
  }
  const one = (key: string, word: string, Icon: LucideIcon, on: boolean, act: () => void) => (
    <button key={key} type="button" className={`sim-show__btn${on ? ' is-on' : ''}`} data-show={key} aria-pressed={on} onClick={act}>
      <Icon size={14} strokeWidth={2} aria-hidden />
      {word}
    </button>
  )
  return (
    <div className="sim-show" role="group" aria-label="Show the result as">
      {one('steps', 'Steps', ListOrdered, !v.map && v.steps, () => press('steps'))}
      {one('brief', 'Brief', TextQuote, !v.map && v.brief, () => press('brief'))}
      <span className="sim-show__div" aria-hidden />
      {one('map', 'Map', Network, v.map, () => onChange({ ...v, map: true }))}
    </div>
  )
}
