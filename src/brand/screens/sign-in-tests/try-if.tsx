/* -----------------------------------------------------------------------------
   Test sign-in's Sign-in conditions as the builder's own If part (rollout
   `tryIfConditions`, Design only).

   Owner, 8 Dec 2026: "in condition, remove the form a rule … So the user first
   has an empty state with Add condition option, same like how we have when we
   add a rule — the If part, use the same If part, as it is … if the user
   selects zones, in that dropdown the user can have the zones added to this
   policy, or in which rule, as a pill."

   So the section is WhenEditor itself, fed a rule that lives only in this
   panel: its empty state, its condition rows, its attribute menu and value
   menus. Two things differ, both through ConditionPopover's optional host
   (try-if-host.ts `ConditionHostContext`), and neither touches a rule on the board:

     - the attribute menu offers only what a test can state (Network zone,
       Device health, Trusted device, Sign-in time, the attributes);
     - a value list opens with the values this policy's rules already use for
       that attribute, as pills naming the rules that use them
       ("Corporate offices · Rule 1, 3"), above the full list.

   What the admin builds becomes the sign-in the same way a rule's conditions
   always have here (condition-picks.ts `rulePreset`): an address inside the
   zone, a sample device that meets the profile, a day and time inside the
   hours, the attribute's own value. A condition asked the other way round
   ("not in", "is not") states nothing, and a rule on it reads "not stated".
   -------------------------------------------------------------------------- */
import { useMemo, useState } from 'react'

import { anySignIn, conditionType, type Predicate, type Rule } from '../../data'
import { leaves } from '../../predicate'
import { useBrand } from '../../store'
import { Info, Plus } from 'lucide-react'
import * as ops from '../../when-ops'
import { conditionIcon } from '../board/tones'
import { ConditionHostContext, testOffers, valuesInRules, type ConditionHost } from './try-if-host'
import { WhenEditor } from '../board/WhenEditor'
import { appPolicyOf } from '../testing/zone-check'
import { todayIn, type FormField, type SignInForm } from '../testing/sign-in-form'
import { rulePreset } from './condition-picks'
import './try-if.css'

/** What the form states with no condition: nothing at all. */
const STATES_NOTHING: Partial<SignInForm> = {
  origin: null,
  address: '',
  addressSource: 'typed',
  place: { kind: 'from-address' },
  device: { kind: 'none' },
  risk: '',
  date: '',
  time: '',
  attributes: {},
  added: [],
}

const leafCount = (p: Predicate) => p.cards.reduce((n, k) => n + k.conditions.length, 0)

/* The conditions as last built, with the rows they stated: the panel folds after a run and opens again on Change, and
   the conditions come back as long as the form still states what they did. */
let kept: { when: Predicate; added: string } | null = null
/* Keyed on the application too, so another policy's test never opens on this one's conditions. */
const addedKey = (f: Pick<SignInForm, 'added' | 'appId'>) => `${f.appId ?? ''}|${JSON.stringify(f.added ?? [])}`

export function TryIfConditions({
  form,
  rules: given,
  onPatch,
}: {
  form: SignInForm
  /** The policy's rules, for the pills. Absent, the application's live policy's. */
  rules?: readonly Rule[]
  onPatch: (p: Partial<SignInForm>, field: FormField) => void
}) {
  const { zones, fingerprints, policies } = useBrand()
  const [when, setWhen] = useState<Predicate>(() => (kept && (form.added?.length ?? 0) > 0 && kept.added === addedKey(form) ? kept.when : anySignIn()))

  /* The form taken back from outside (Reset): the conditions go with it. */
  const statesSome = (form.added?.length ?? 0) > 0
  if (!statesSome && leafCount(when) > 0) setWhen(anySignIn())

  const rule = useMemo<Rule>(
    () => ({ id: 'try-if', name: 'Sign-in conditions', enabled: true, when, decision: '1fa', firstFactor: 'Password', secondFactor: 'any', rememberMfa: false, allowDisable2fa: false, matchEstimate: 0 }),
    [when],
  )

  const write = (next: Predicate) => {
    setWhen(next)
    const change = leafCount(next) > 0 ? rulePreset({ when: next }, { zones, profiles: fingerprints, today: todayIn() }) : null
    const patch = change ? change.patch : STATES_NOTHING
    kept = { when: next, added: `${form.appId ?? ''}|${JSON.stringify(patch.added ?? [])}` }
    onPatch(patch, change ? change.field : 'device')
  }

  const rules = given ?? appPolicyOf(policies, form.appId)?.rules ?? []
  const modeOf = (id: string) => fingerprints.find((p) => p.id === id)?.mode
  /* What this policy's rules check that a test can state, once each, in the rules' order: said under the empty state so
     the admin knows a test without them may read differently (owner, 8 Dec 2026: "some attributes are added to this
     policy, so if you don't add those the result may differ… let the user know if they want to add they can"). */
  const checked = [...new Set(rules.flatMap((r) => leaves(r.when).filter((l) => testOffers(`${l.typeId}:`)).map((l) => l.typeId)))]
  /* Quick add (owner, 8 Dec 2026: "pills with icons… with quick add"): a condition of that kind, its value still to
     pick — the value menu opens on this policy's own values first. */
  const quickAdd = (typeId: string) => {
    const t = conditionType(typeId)
    const c = ops.freshCondition(typeId, t.operators[0])
    /* Into the last card, as Add condition does: a new card of its own would draw as "Group A". */
    const last = when.cards[when.cards.length - 1]
    write(last ? ops.addCondition(when, last.id, c) : ops.addCondition(when, 'new', c))
  }

  const host: ConditionHost = {
    offers: testOffers,
    tag: (c, v) => {
      /* Generic (owner, 8 Dec 2026: "no need to add in which rule… just a generic pill"): the value is in use here. */
      if (!valuesInRules(c, rules, modeOf).get(v)) return null
      return <span className="try-if__rulepill">In this policy</span>
    },
  }

  return (
    <ConditionHostContext.Provider value={host}>
      <div className="try-if">
        <WhenEditor rule={rule} onPatch={(p) => p.when && write(p.when)} />
        {leafCount(when) === 0 && checked.length > 0 && (
          <>
            {/* Generic on purpose (owner, 8 Dec 2026): the note says the policy checks more; the quick adds sit outside it. */}
            <div className="try-if__note" role="note">
              <Info className="try-if__noteicon" size={14} strokeWidth={2} aria-hidden />
              <p>This policy checks conditions your test leaves out, so the result may differ. Add them for an exact result.</p>
            </div>
            <div className="try-if__quick">
              <span className="try-if__quicklabel">Quick add</span>
              {checked.map((typeId) => {
                const t = conditionType(typeId)
                const Icon = conditionIcon(typeId, t.group)
                return (
                  <button key={typeId} type="button" className="try-if__add" onClick={() => quickAdd(typeId)} aria-label={`Add ${t.label}`}>
                    <Plus className="try-if__addplus" size={12} strokeWidth={2.2} aria-hidden />
                    <Icon size={13} strokeWidth={2} aria-hidden />
                    {t.label}
                  </button>
                )
              })}
            </div>
          </>
        )}
      </div>
    </ConditionHostContext.Provider>
  )
}
