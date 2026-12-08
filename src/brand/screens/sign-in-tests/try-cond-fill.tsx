/* Test sign-in's Sign-in conditions: Fill from a rule, in the section's head (rollout `tryConditionsPick`, Design
   only; owner, 8 Dec 2026: "two parts… the user selects the condition, or can fetch from the rules inside the
   policy").

   A small button that opens the policy's rules, one row each: its number as on the canvas, its name, and what it
   checks as pills ("Not" before one asked the other way round). Picking a row states a sign-in that meets the rule
   (condition-picks.ts `rulePreset`), and the fields below show the values to change. Clear conditions empties them.
   Only network, device and sign-in time are filled, as only those have fields here; rules checking none of them are
   left out, and with none left the button is not drawn. */
import { useRef, useState } from 'react'
import { ChevronDown, Eraser, Import } from 'lucide-react'

import { useBrand } from '../../store'
import { AnchoredPopover } from '../testing/AnchoredPopover'
import { todayIn, type SignInForm } from '../testing/sign-in-form'
import { rulePreset } from './condition-picks'
import type { TryCondProps } from './try-cond-pick'
import { useRuleEntries, type Entry } from './rule-entries'
import './try-cond-fill.css'

/* A fresh `added` each time: the fields below tell an outside change by that list's identity (try-cond-pick.tsx). */
const statesNothing = (): Partial<SignInForm> => ({
  origin: null,
  address: '',
  addressSource: 'typed',
  place: { kind: 'from-address' },
  device: { kind: 'none' },
  risk: '',
  date: '',
  time: '',
  timeZone: '',
  attributes: {},
  added: [],
})

/* What the fields below can show: Network, Device and Sign-in time. Attributes are left out, since nothing here states them. */

export function FillFromRule({ rules = [], onPatch }: Pick<TryCondProps, 'rules' | 'onPatch'>) {
  const { zones, fingerprints } = useBrand()
  const anchor = useRef<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const entries = useRuleEntries(rules)
  if (entries.length === 0) return null

  const close = () => {
    setOpen(false)
    anchor.current?.focus()
  }
  const fill = (e: Entry) => {
    const change = rulePreset({ when: e.rule.when }, { zones, profiles: fingerprints, today: todayIn() })
    /* Only what the fields show: no attribute values, and the time zone reset unless this rule's time sets one. */
    if (change) {
      const added = (change.patch.added ?? []).filter((v) => !v.includes('-attr:'))
      onPatch({ timeZone: '', ...change.patch, attributes: {}, added }, change.field)
    }
    close()
  }
  const clear = () => {
    onPatch(statesNothing(), 'device')
    close()
  }

  return (
    <span className="tcf">
      <button ref={anchor} type="button" className="tcf-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Import size={14} strokeWidth={1.9} aria-hidden />
        Fill from a rule
        <ChevronDown size={12} strokeWidth={2.1} aria-hidden className="tcf-trigger__chev" />
      </button>
      <AnchoredPopover anchor={anchor} open={open} onClose={() => setOpen(false)} label="Fill from a rule" width={360} align="end" className="tcf-pop">
        <div className="tcf-menu" role="group" aria-label="Rules in this policy">
          <RuleChoices entries={entries} onPick={fill} />
          <div className="tcf-menu__foot">
            <button type="button" className="tcf-item is-clear" onClick={clear}>
              <span className="tcf-item__head">
                <Eraser size={14} strokeWidth={1.9} aria-hidden className="tcf-item__mark" />
                <span className="tcf-item__name">Clear conditions</span>
              </span>
            </button>
          </div>
        </div>
      </AnchoredPopover>
    </span>
  )
}

/** The rule rows themselves, inside a `.tcf-pop` popover: Fill from a rule's menu, and Additional conditions' Add. */
export function RuleChoices({ entries, onPick }: { entries: readonly Entry[]; onPick: (e: Entry) => void }) {
  return (
    <>
      {entries.map((e) => (
        <button
          key={e.id}
          type="button"
          className="tcf-item"
          aria-label={`Rule ${e.num}: ${e.name}. ${e.pills.map((p) => (p.not ? `not ${p.label}` : p.label)).join(', ')}`}
          onClick={() => onPick(e)}
        >
          <span className="tcf-item__head">
            <span className="tcf-item__num" aria-hidden>
              {e.num}
            </span>
            <span className="tcf-item__name">{e.name}</span>
          </span>
          <span className="tcf-item__pills">
            {e.pills.map((p) => {
              const Icon = p.icon
              return (
                <span key={p.key} className="tcf-pill">
                  <Icon size={12} strokeWidth={2} aria-hidden />
                  {p.not && <span className="tcf-pill__not">Not</span>}
                  <span className="tcf-pill__text">{p.label}</span>
                </span>
              )
            })}
          </span>
        </button>
      ))}
    </>
  )
}
