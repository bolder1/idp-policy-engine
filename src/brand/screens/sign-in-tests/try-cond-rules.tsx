/* -----------------------------------------------------------------------------
   Test sign-in's "Add from a rule" (rollout `tryCondRows`, Design only).

   Owner, 9 Dec 2026: "show a list of rules in a better way, use colours, easy
   for the user to go through and find"; then, after a page in the form: "open
   it as we open the add condition, same way… keep the colours". So it is the
   dropdown of a draft row, as Add condition's is (`ConditionDraft`'s `menu`):
   search, the rules as cards with each condition a chip in its family colour
   (as on the canvas), tick one or several, Add. Add is neutral: Run stays the
   view's one orange button.
   -------------------------------------------------------------------------- */
import { useState } from 'react'
import { Check, RefreshCw } from 'lucide-react'

import { Button, SearchBox } from '../../kit'
import { NoMatches } from '../../empty'
import type { Entry } from './rule-entries'

export function RulePick({
  entries,
  replaces,
  onAdd,
  onBack,
}: {
  entries: readonly Entry[]
  /** The rows this rule's values would replace, by name. */
  replaces: (e: Entry) => string[]
  onAdd: (picked: Entry[]) => void
  onBack: () => void
}) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<readonly string[]>([])
  const n = q.trim().toLowerCase()
  const shown = entries.filter((e) => !n || e.name.toLowerCase().includes(n) || e.pills.some((p) => p.label.toLowerCase().includes(n)))
  const toggle = (id: string) => setPicked((x) => (x.includes(id) ? x.filter((v) => v !== id) : [...x, id]))

  return (
    <div className="tcrp" role="group" aria-label="Add from a rule">
      <div className="tcrp__search">
        <SearchBox value={q} onChange={setQ} placeholder="Search rules or conditions" label="Search rules" block />
      </div>

      <div className="tcrp__list" role="group" aria-label="Rules in this policy">
        {shown.length === 0 ? (
          <NoMatches noun="rules" query={q} onClear={() => setQ('')} compact />
        ) : (
          shown.map((e) => {
            const on = picked.includes(e.id)
            const swaps = replaces(e)
            return (
              <button
                key={e.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                className={`tcrp__card${on ? ' is-on' : ''}`}
                aria-label={`Rule ${e.num}: ${e.name}. ${e.pills.map((p) => (p.not ? `not ${p.label}` : p.label)).join(', ')}`}
                onClick={() => toggle(e.id)}
              >
                <span className="tcrp__head">
                  <span className="bx-tick" aria-hidden>
                    <Check size={11} strokeWidth={3.2} />
                  </span>
                  <span className="tcrp__num" aria-hidden>
                    {e.num}
                  </span>
                  <span className="tcrp__name">{e.name}</span>
                </span>
                <span className="tcrp__chips">
                  {e.pills.map((p) => {
                    const Icon = p.icon
                    return (
                      <span key={p.key} className={`tcrp__chip is-tone-${p.not ? 'negative' : (p.tone ?? 'neutral')}`}>
                        <Icon size={13} strokeWidth={2} aria-hidden />
                        {p.not && <b>Not</b>}
                        <span className="tcrp__chiptext">{p.label}</span>
                      </span>
                    )
                  })}
                </span>
                {swaps.length > 0 && (
                  <span className="tcrp__swap">
                    <RefreshCw size={12} strokeWidth={2} aria-hidden />
                    Replaces {swaps.join(', ')}
                  </span>
                )}
              </button>
            )
          })
        )}
      </div>

      <footer className="tcrp__foot">
        <Button variant="ghost" onClick={onBack}>
          Cancel
        </Button>
        <Button variant="neutral" disabled={picked.length === 0} onClick={() => onAdd(entries.filter((e) => picked.includes(e.id)))}>
          Add
        </Button>
      </footer>
    </div>
  )
}
