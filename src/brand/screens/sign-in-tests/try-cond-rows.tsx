/* -----------------------------------------------------------------------------
   Test sign-in's Additional conditions as the If part's own rows (rollout
   `tryCondRows`, Design only).

   Owner, 9 Dec 2026, on the label-over-field rows: "reuse the button we already
   use, the same way… the after-select part is also very bad, redo that… just
   like the If part, things can hold multiple values at once". With a screenshot
   of the builder's If part and its "+ Add" menu: "can use this, only in a
   better way".

   So the parts are the builder's, used flatter (the 8 Dec ruling still holds: no
   operators, no AND/OR, no groups):

     Add        the If part's MenuButton, "Add condition" and "Add from a rule".
     A row      ConditionPopover `stacked`, the attribute then its values, with
                no operator cell (`noOp`). Zones and device profiles are the If
                part's multi-pick lists, the policy's own values wearing the
                generic "In this policy" pill (try-if-host.ts). Sign-in time is a
                date and a time; an attribute, a typed value.
     Adding     the If part's empty row (ConditionDraft) with its attribute menu
                open, narrowed to what a test can state; choosing opens values.

   The values of a row all hold for the one sign-in (try-cond-state.ts).
   -------------------------------------------------------------------------- */
import { useMemo, useRef, useState } from 'react'
import { Import, Keyboard, Plus, SquarePen, type LucideIcon } from 'lucide-react'

import { conditionType, type Condition, type Rule, type ZoneScope } from '../../data'
import { kindFrom, profileKindLabel, type ProfileKind } from '../../condition-trim'
import { MenuButton, type MenuItem } from '../../kit'
import { leaves } from '../../predicate'
import { useBrand, useNameLookup } from '../../store'
import * as ops from '../../when-ops'
import { AnchoredPop, ConditionDraft, ConditionPopover, summarise, valueSource } from '../ConditionPopover'
import { factsOf, todayIn, typedAddressPatch, type FormField, type SignInForm } from '../testing/sign-in-form'
import { AddressRow, DeviceRows, PlaceRow } from '../testing/SignInFields'
import { DEVICE_PRESETS } from '../testing/device-presets'
import { DEVICE_ROWS } from '../testing/rows-read'
import { rulePreset } from './condition-picks'
import { RulePick } from './try-cond-rules'
import { ConditionHostContext, testOffers, valuesInRules, type ConditionHost } from './try-if-host'
import { rowOf, statedBy, type Custom } from './try-cond-state'
import { useRuleEntries, type Entry } from './rule-entries'
import './try-cond-rows.css'

const NEGATED = /not|outside/

/* The rows as last built: the panel folds after a run and opens again on Change, and the rows come back while the form
   still states what they did. Keyed on the application too, so another policy's test never opens on these. */
let kept: { conds: readonly Condition[]; customs: Readonly<Record<string, Custom>>; key: string } | null = null
const keyOf = (f: Pick<SignInForm, 'added' | 'appId'>) => `${f.appId ?? ''}|${JSON.stringify(f.added ?? [])}`

const nowTime = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/* A new row of the menu value picked, its values still to choose. Sign-in time starts on now, which a test can state
   as it is. */
function freshRow(menuValue: string): Condition {
  const c = ops.freshCondition(menuValue, conditionType(menuValue.split(':')[0]).operators[0])
  return c.typeId === 'schedule' ? { ...c, values: [todayIn(), nowTime()] } : c
}

const ALL_DEVICE_ROWS = new Set(DEVICE_ROWS)
const TYPED_PLACE: Custom = { origin: null, address: '', addressSource: 'typed', place: { kind: 'from-address' } }

/* The way to state a row by hand, first in its value list (owner, 9 Dec 2026: "first a custom button… then this
   policy, then other zones"). */
function LeadButton({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <div className="tcr-lead">
      <button type="button" className="bx-menu__item tcr-lead__btn" onClick={onClick}>
        <Icon size={14} strokeWidth={1.9} aria-hidden />
        <span>{label}</span>
      </button>
    </div>
  )
}

/* Which half of a zone a row asks, as `when-ops` `setScope` writes it: "both" leaves no trace. */
function withScope(c: Condition, zoneId: string, s: ZoneScope | 'both'): Condition {
  const scopes = { ...c.scopes }
  if (s === 'both') delete scopes[zoneId]
  else scopes[zoneId] = s
  const next = { ...c }
  if (Object.keys(scopes).length === 0) delete next.scopes
  else next.scopes = scopes
  return next
}

export function TryCondRows({
  form,
  rules = [],
  onPatch,
}: {
  form: SignInForm
  rules?: readonly Rule[]
  onPatch: (p: Partial<SignInForm>, field: FormField) => void
}) {
  const store = useBrand()
  const resolve = useNameLookup()
  const { zones, fingerprints } = store
  const restore = !!kept && (form.added?.length ?? 0) > 0 && kept.key === keyOf(form)
  const [conds, setConds] = useState<readonly Condition[]>(() => (restore && kept ? kept.conds : []))
  /* Rows stated by hand, by row id: Network's address and place, Device's described device. */
  const [customs, setCustoms] = useState<Readonly<Record<string, Custom>>>(() => (restore && kept ? kept.customs : {}))
  const [drafting, setDrafting] = useState<number | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [rulesOpen, setRulesOpen] = useState(false)
  const box = useRef<HTMLDivElement | null>(null)
  const addRef = useRef<HTMLButtonElement | null>(null)

  /* The form taken back from outside (Reset, a saved sign-in): the rows go with it. */
  if ((form.added?.length ?? 0) === 0 && conds.length > 0) {
    setConds([])
    setCustoms({})
  }

  const stated = useMemo(() => statedBy(conds, { zones, profiles: fingerprints }, customs), [conds, zones, fingerprints, customs])

  const write = (next: readonly Condition[], field: FormField, nextCustoms: Readonly<Record<string, Custom>> = customs) => {
    /* A custom of a row that went goes with it. */
    const live = Object.fromEntries(Object.entries(nextCustoms).filter(([id]) => next.some((c) => c.id === id)))
    setConds(next)
    setCustoms(live)
    const { patch } = statedBy(next, { zones, profiles: fingerprints }, live)
    kept = { conds: next, customs: live, key: `${form.appId ?? ''}|${JSON.stringify(patch.added ?? [])}` }
    onPatch(patch, field)
  }
  /* State a row by hand, or go back to the library: the row's picks are cleared either way. */
  const setCustom = (c: Condition, next: Custom | null) => {
    setFresh(null)
    const others = Object.fromEntries(Object.entries(customs).filter(([id]) => id !== c.id))
    write(conds.map((x) => (x.id === c.id ? { ...x, values: [] } : x)), fieldOf(c), next ? { ...others, [c.id]: next } : others)
  }
  const patchCustom = (c: Condition, p: Custom) => write(conds, fieldOf(c), { ...customs, [c.id]: { ...customs[c.id], ...p } })
  const fieldOf = (c: Pick<Condition, 'typeId'>): FormField =>
    c.typeId === 'zone' ? 'address' : c.typeId === 'fingerprint' ? 'device' : c.typeId === 'schedule' ? 'when' : 'attribute'

  /* One row per attribute: picking one already here opens that row instead of adding a second. */
  const pick = (menuValue: string) => {
    setDrafting(null)
    const there = conds.find((c) => rowOf(c) === menuValue)
    if (there) return setFresh(`${there.id}:${Date.now()}`)
    const c = freshRow(menuValue)
    setFresh(c.id)
    write([...conds, c], fieldOf(c))
  }
  const change = (id: string, next: Condition) => write(conds.map((c) => (c.id === id ? next : c)), fieldOf(next))
  const retype = (id: string, menuValue: string) => {
    const c = freshRow(menuValue)
    setFresh(c.id)
    write(conds.map((x) => (x.id === id ? c : x)).filter((x, i, all) => x.id === c.id || rowOf(x) !== rowOf(c) || all.indexOf(x) === i), fieldOf(c))
  }
  const remove = (id: string) => {
    const gone = conds.find((c) => c.id === id)
    write(conds.filter((c) => c.id !== id), gone ? fieldOf(gone) : 'device')
  }

  /* From a rule: the rows it checks join these, with values that meet it. A row already here takes the rule's values
     beside its own; one asked the other way round ("not in") arrives with nothing chosen. */
  const entries = useRuleEntries(rules, true)
  const modeOf = (id: string) => fingerprints.find((p) => p.id === id)?.mode
  const fromRules = (picked: readonly Entry[]) => {
    setRulesOpen(false)
    let next = [...conds]
    for (const e of picked) next = withRule(next, e)
    write(next, 'device')
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.tcr-foot button')?.focus())
  }
  const withRule = (start: readonly Condition[], e: Entry): Condition[] => {
    const preset = rulePreset({ when: e.rule.when }, { zones, profiles: fingerprints, today: todayIn() })?.patch
    let next = [...start]
    for (const l of leaves(e.rule.when)) {
      if (!testOffers(`${l.typeId}:`)) continue
      const negated = NEGATED.test(l.operator)
      const row = freshRow(rowOf({ typeId: l.typeId, key: l.typeId === 'fingerprint' ? kindFrom(l, modeOf) : l.key }))
      const c: Condition =
        l.typeId === 'fingerprint'
          ? { ...row, key: kindFrom(l, modeOf) ?? 'health', values: negated ? [] : l.values.filter((id) => fingerprints.some((p) => p.id === id)) }
          : l.typeId === 'zone'
            ? { ...row, values: negated ? [] : l.values.filter((id) => zones.some((z) => z.id === id)) }
            : l.typeId === 'schedule'
              ? { ...row, values: negated || !preset?.date ? row.values : [preset.date, preset.time ?? ''] }
              : { ...row, key: l.key, values: negated || !l.key || !preset?.attributes?.[l.key] ? [] : [preset.attributes[l.key]] }
      const at = next.findIndex((x) => rowOf(x) === rowOf(c))
      if (at < 0) next = [...next, c]
      else {
        const old = next[at]
        /* The rule's values replace the row's (owner, 9 Dec 2026: "it will anyway replace the current one"); the card says so. */
        next = next.map((x, i) => (i === at ? { ...old, values: c.values.length > 0 || c.typeId === 'zone' || c.typeId === 'fingerprint' ? c.values : old.values } : x))
      }
    }
    return next
  }

  /* The rows a rule would change, by their attribute's name. */
  const replaces = (e: Entry): string[] => {
    const have = new Set(conds.map(rowOf))
    const out = new Set<string>()
    for (const l of leaves(e.rule.when)) {
      if (!testOffers(`${l.typeId}:`)) continue
      const key = l.typeId === 'fingerprint' ? (kindFrom(l, modeOf) ?? 'health') : l.key
      if (!have.has(rowOf({ typeId: l.typeId, key }))) continue
      out.add(l.typeId === 'fingerprint' ? (profileKindLabel(key as ProfileKind) ?? conditionType(l.typeId).label) : conditionType(l.typeId).label)
    }
    return [...out]
  }

  const host: ConditionHost = {
    offers: testOffers,
    taken: (v) => conds.some((c) => rowOf(c) === v),
    lead: (c) =>
      c.typeId === 'zone' ? (
        <LeadButton icon={Keyboard} label="Enter an IP or place" onClick={() => setCustom(c, TYPED_PLACE)} />
      ) : c.typeId === 'fingerprint' ? (
        <LeadButton icon={SquarePen} label="Describe a device" onClick={() => setCustom(c, { device: { kind: 'none' } })} />
      ) : null,
    /* This policy's values first, under their own heading, then the rest (owner, 9 Dec 2026: "categorise there"). */
    groupOf: (c, v) => {
      if (c.typeId !== 'zone' && c.typeId !== 'fingerprint') return null
      const used = valuesInRules(c, rules, modeOf)
      const rest = c.typeId === 'zone' ? 'Zones' : 'Device profiles'
      if (used.has(v)) return { label: 'In this policy', rank: 0 }
      return { label: used.size > 0 ? `Other ${rest.toLowerCase()}` : rest, rank: 1 }
    },
  }

  const items: MenuItem[] = [
    { id: 'cond', label: 'Add condition', icon: Plus },
    ...(entries.length > 0 ? [{ id: 'rule', label: 'Add from a rule', icon: Import }] : []),
  ]

  return (
    <ConditionHostContext.Provider value={host}>
      <div className="tcr" ref={box}>
        {conds.map((c) => {
          const t = conditionType(c.typeId)
          const values = c.values.filter(Boolean)
          const { options, names, single, profileKind, footer, onFooter } = valueSource(t, values, store, resolve, c.key)
          const issue = stated.issues[c.id]
          const custom = customs[c.id]
          const pseudo: SignInForm = { ...form, ...custom }
          const addressIssue = custom && c.typeId === 'zone' ? factsOf(pseudo, zones).issues.find((i) => i.field === 'address')?.message : undefined
          const typed =
            custom && c.typeId === 'zone' ? (
              <span className={`tcr-typed${custom.address || custom.place?.kind === 'custom' ? '' : ' is-empty'}`}>
                {[custom.address, custom.place?.kind === 'custom' ? (custom.place.facts.city ?? custom.place.facts.state ?? custom.place.facts.country) : null].filter(Boolean).join(' · ') || 'IP or place, below'}
              </span>
            ) : custom && c.typeId === 'fingerprint' ? (
              <span className={`tcr-typed${custom.device?.kind === 'none' ? ' is-empty' : ''}`}>
                {custom.device?.kind === 'preset' ? (DEVICE_PRESETS.find((d) => d.id === (custom.device as { id: string }).id)?.label ?? 'Device') : custom.device?.kind === 'custom' ? 'Custom device' : 'Device, below'}
              </span>
            ) : undefined
          const when =
            c.typeId === 'schedule' ? (
              <>
                <input type="date" className="cp__fldinput tcr-date" aria-label="Date" value={c.values[0] ?? ''} onChange={(e) => change(c.id, { ...c, values: [e.target.value, c.values[1] ?? ''] })} />
                <input type="time" className="cp__fldinput tcr-time" aria-label="Time" value={c.values[1] ?? ''} onChange={(e) => change(c.id, { ...c, values: [c.values[0] ?? '', e.target.value] })} />
              </>
            ) : undefined
          return (
            <div key={c.id} className="tcr-row bb__cond">
              <span className="bb__cond__body">
                <ConditionPopover
                  key={`${fresh?.startsWith(c.id) ? fresh : c.id}${custom ? ':typed' : ''}`}
                  stacked
                  noOp
                  c={c}
                  summary={summarise(names.length ? names : values, 'Choose…')}
                  options={options}
                  names={names}
                  single={single}
                  profileKind={profileKind}
                  unset={values.length === 0 && !custom}
                  autoOpen={!!fresh?.startsWith(c.id)}
                  valueSlot={when ?? typed}
                  onRetype={(id) => retype(c.id, id)}
                  onOperator={() => {}}
                  onValues={(v) => change(c.id, { ...c, values: v })}
                  onScope={(zoneId, s) => change(c.id, withScope(c, zoneId, s))}
                  onKey={(k) => change(c.id, { ...c, key: k })}
                  onTz={() => {}}
                  onRemove={() => remove(c.id)}
                  footer={footer}
                  onFooter={onFooter}
                />
                {issue && (
                  <span className="bb__gap" role="status">
                    {issue}
                  </span>
                )}
                {/* Stated by hand: the sign-in form's own fields, in a box under the row. */}
                {custom && (
                  <div className="tcr-widget">
                    {c.typeId === 'zone' ? (
                      <>
                        <AddressRow id={`${c.id}-ip`} form={pseudo} error={addressIssue} onCommit={(v) => patchCustom(c, typedAddressPatch(v))} />
                        <PlaceRow id={`${c.id}-place`} form={pseudo} facts={factsOf(pseudo, zones).facts} size="sm" onPatch={(p) => patchCustom(c, { place: p.place })} />
                      </>
                    ) : (
                      <DeviceRows id={`${c.id}-device`} form={pseudo} rows={ALL_DEVICE_ROWS} size="sm" onPatch={(p) => p.device && patchCustom(c, { device: p.device })} />
                    )}
                    <button type="button" className="tcr-widget__back" onClick={() => setCustom(c, null)}>
                      {c.typeId === 'zone' ? 'Choose a zone instead' : 'Choose a device profile instead'}
                    </button>
                  </div>
                )}
              </span>
            </div>
          )
        })}

        {drafting !== null && <ConditionDraft key={drafting} noOp label="New condition" onPick={pick} onCancel={() => setDrafting(null)} />}

        {drafting === null && (
          <div className="tcr-foot">
            <MenuButton
              label="Add"
              icon={Plus}
              size="sm"
              align="start"
              items={items}
              onSelect={(id) => {
                if (id !== 'rule') return setDrafting(Date.now())
                addRef.current = box.current?.querySelector<HTMLButtonElement>('.tcr-foot button') ?? null
                setRulesOpen(true)
              }}
            />
          </div>
        )}
        {/* A popup under Add, as the Add menu itself opens (owner, 9 Dec 2026). */}
        {rulesOpen && (
          <AnchoredPop anchor={addRef} menu label="Add from a rule" watch="rules" onClose={() => setRulesOpen(false)}>
            <RulePick entries={entries} replaces={replaces} onAdd={fromRules} onBack={() => setRulesOpen(false)} />
          </AnchoredPop>
        )}
      </div>
    </ConditionHostContext.Provider>
  )
}
