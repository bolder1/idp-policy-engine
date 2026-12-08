/* -----------------------------------------------------------------------------
   Test sign-in's Sign-in conditions: pick or type (rollout `tryConditionsPick`,
   Design only; owner, 8 Dec 2026: "the user either selects their zones or can
   add a custom one… or a custom IP… we can also add the quick add option").
   Fill from a rule sits in the section's head (try-cond-fill.tsx).

   One label-over-field row per thing a test can state: Network, Device, and
   Sign-in time. A row shows when the policy's rules check it (with the
   "In this policy" pill), when a value is stated, or when Quick add put it
   there; the rest are Quick add pills under the rows.

     Network   one field: pick a zone (this policy's first, then the rest), or
               Enter an IP address, which turns the field into a text input
               and says which zone the address lands in.
     Device    the same: pick a device profile (this policy's first), or
               Describe a device, which offers the sample devices.
     Time      a date and a time.

   Every change goes through `onPatch`; `added` keeps the rows stated, the
   other entries left as they were.
   -------------------------------------------------------------------------- */
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ArrowLeft, CalendarClock, ChevronDown, Import, Keyboard, MonitorSmartphone, Plus, SlidersHorizontal, SquarePen, X, type LucideIcon } from 'lucide-react'

import { attrLabel, denyKey, isDenied, type Condition, type Rule, type Zone } from '../../data'
import type { FingerprintProfile, ProfileMode } from '../../fingerprint'
import { PROFILE_KIND, kindFrom, type ProfileKind } from '../../condition-trim'
import { leaves } from '../../predicate'
import { Picker } from '../../picker'
import { useBrand } from '../../store'
import { conditionIcon, profileModeIcon } from '../board/tones'
import { AnchoredPopover } from '../testing/AnchoredPopover'
import { DEVICE_PRESETS, type DevicePresetId } from '../testing/device-presets'
import type { Boundaries } from '../testing/boundaries'
import type { RowsRead } from '../testing/rows-read'
import type { FormField, FormIssue, SignInForm } from '../testing/sign-in-form'
import type { SentenceScope, TokenId } from '../testing/sign-in-sentence'
import { ipInEntry } from '../zone-validation'
import { attrOfRow, inMenuOrder, pickedZone, profileSample, rulePreset, shownConditions, zonePick } from './condition-picks'
import { todayIn } from '../testing/sign-in-form'
import { TRY_COND_ALL } from './try-if-host'
import { RuleChoices } from './try-cond-fill'
import { useRuleEntries, type Entry } from './rule-entries'
import { valuesInRules } from './try-if-host'
import './try-cond-pick.css'

/** What the section is given: the form, what it reads, and the one way to change it. */
export interface TryCondProps {
  form: SignInForm
  rows: RowsRead
  issues: readonly FormIssue[]
  boundaries: Boundaries
  tips: Partial<Record<TokenId, string>>
  scope: SentenceScope
  reduced: boolean
  /** The policy's rules (the draft's), for what they check. */
  rules?: readonly Rule[]
  onPatch: (p: Partial<SignInForm>, field: FormField) => void
}

type RowId = 'zone' | 'device' | 'schedule'

const ZoneIcon = conditionIcon('zone', 'Library')
const EASE = [0.2, 0, 0, 1] as const

const kindOfMode = (mode: ProfileMode): ProfileKind => (mode === 'device' ? 'trusted' : 'health')

/* Generic, never the rule numbers (owner, 8 Dec 2026: "no need to add in which rule… just a generic pill"). */
const ruleWord = (_nums: readonly number[]) => 'In this policy'

function RulePill({ nums }: { nums: readonly number[] | undefined }) {
  if (!nums || nums.length === 0) return null
  return <span className="tcp-pill">{ruleWord(nums)}</span>
}

/* The zones a typed address falls inside: an IP entry that holds it and is not on the zone's blacklist. */
function zonesHolding(address: string, zones: readonly Zone[]): Zone[] {
  const a = address.trim()
  if (!a) return []
  return zones.filter((z) => z.ip.some((entry) => !isDenied(z, denyKey.net(entry)) && ipInEntry(a, entry) === true))
}

interface Choice {
  id: string
  label: string
  meta?: string
  icon: LucideIcon
  nums?: readonly number[]
  /** Why it cannot be picked; absent, it can. */
  blocked?: string
}

/* One field's menu: the policy's own values, the rest, then the other way to state it. */
function ChoiceMenu({
  ours,
  others,
  oursTitle,
  othersTitle,
  picked,
  onPick,
  action,
}: {
  ours: readonly Choice[]
  others: readonly Choice[]
  oursTitle: string
  othersTitle: string
  picked: string | null
  onPick: (id: string) => void
  action: { label: string; icon: LucideIcon; onPick: () => void }
}) {
  const group = (title: string, list: readonly Choice[]) =>
    list.length > 0 && (
      <div className="tcp-menu__group" role="group" aria-label={title}>
        <div className="tcp-menu__head">{title}</div>
        {list.map((c) => {
          const Ico = c.icon
          const on = c.id === picked
          return (
            <button
              key={c.id}
              type="button"
              className={`tcp-menu__item${on ? ' is-on' : ''}`}
              aria-pressed={on}
              disabled={!!c.blocked}
              onClick={() => onPick(c.id)}
            >
              <Ico size={14} strokeWidth={1.9} aria-hidden className="tcp-menu__mark" />
              <span className="tcp-menu__text">
                <span className="tcp-menu__label">{c.label}</span>
                {(c.blocked ?? c.meta) && <span className="tcp-menu__meta">{c.blocked ?? c.meta}</span>}
              </span>
              <RulePill nums={c.nums} />
            </button>
          )
        })}
      </div>
    )
  const ActIcon = action.icon
  return (
    <div className="tcp-menu">
      {group(oursTitle, ours)}
      {group(othersTitle, others)}
      <div className="tcp-menu__foot">
        <button type="button" className="tcp-menu__item tcp-menu__action" onClick={action.onPick}>
          <ActIcon size={14} strokeWidth={1.9} aria-hidden className="tcp-menu__mark" />
          <span className="tcp-menu__label">{action.label}</span>
        </button>
      </div>
    </div>
  )
}

/* The closed field: what is stated now, or a placeholder; opens the menu. */
function FieldTrigger({
  label,
  icon: Ico,
  text,
  meta,
  placeholder,
  open,
  onOpen,
  anchor,
}: {
  label: string
  icon: LucideIcon
  text: string | null
  meta?: string
  placeholder: string
  open: boolean
  onOpen: () => void
  anchor: RefObject<HTMLButtonElement | null>
}) {
  return (
    <button ref={anchor} type="button" className="tcp-trigger" aria-label={text ? `${label}: ${text}` : label} aria-haspopup="dialog" aria-expanded={open} onClick={onOpen}>
      <Ico size={14} strokeWidth={1.9} aria-hidden className="tcp-trigger__mark" />
      {text ? (
        <span className="tcp-trigger__text">
          <span className="tcp-trigger__value">{text}</span>
          {meta && <span className="tcp-trigger__meta">{meta}</span>}
        </span>
      ) : (
        <span className="tcp-trigger__text tcp-trigger__placeholder">{placeholder}</span>
      )}
      <ChevronDown size={14} strokeWidth={1.9} aria-hidden className="tcp-trigger__chev" />
    </button>
  )
}

function ClearButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="tcp-clear" aria-label={label} title={label} onClick={onClick}>
      <X size={14} strokeWidth={1.9} aria-hidden />
    </button>
  )
}

function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="tcp-back" onClick={onClick}>
      <ArrowLeft size={13} strokeWidth={2} aria-hidden />
      {label}
    </button>
  )
}

/* One row: the label (with the rules that check it) over the field. */
function Row({
  id,
  label,
  icon: Ico,
  nums,
  onRemove,
  children,
}: {
  id: string
  label: string
  icon: LucideIcon
  nums?: readonly number[]
  /** A row the policy does not check can go again. */
  onRemove?: () => void
  children: ReactNode
}) {
  return (
    <div className="tcp-row" role="group" aria-labelledby={id}>
      <div className="tcp-row__label">
        <Ico size={14} strokeWidth={1.9} aria-hidden className="tcp-row__mark" />
        <span id={id}>{label}</span>
        <RulePill nums={nums} />
        {onRemove && (
          <button type="button" className="tcp-remove" aria-label={`Remove ${label.toLowerCase()}`} title={`Remove ${label.toLowerCase()}`} onClick={onRemove}>
            <X size={13} strokeWidth={2} aria-hidden />
          </button>
        )}
      </div>
      {children}
    </div>
  )
}

/* ---------------------------------------------------------------------------
   Additional conditions (rollout `tryConditionsAll`, Design only; owner, 8 Dec
   2026: "don't treat the additional condition like the If part… no AND/OR, no
   operators… one Add with two options, Add custom conditions and Add conditions
   from a rule… a basic, watered-down version where the user can just select…
   just a basic 'in this policy' pill").

   Nothing shows until added. Add opens two choices: Custom condition, the
   conditions not shown yet (Network, Device, Sign-in time, and the trimmed If
   menu's attributes), each one picked becoming a row; and From a rule, the
   policy's rules, each picked bringing in the rows that rule checks with values
   that meet it. Each row has Remove; a run with none states nothing.
   --------------------------------------------------------------------------- */

/* The attributes a test can state: the trimmed If menu's (condition-trim.ts, 1 Dec 2026). */
const ATTR_ROWS: readonly string[] = ['user-attr:email', 'user-attr:username', 'custom-attr:clearance']

/* A rule condition's row: zone, device, schedule, or an attribute's own ("user-attr:email"). */
const rowOfLeaf = (l: Condition): string | null =>
  l.typeId === 'zone' ? 'zone' : l.typeId === 'fingerprint' ? 'device' : l.typeId === 'schedule' ? 'schedule' : (l.typeId === 'user-attr' || l.typeId === 'custom-attr') && l.key ? `${l.typeId}:${l.key}` : null

interface AddChoice {
  id: string
  label: string
  icon: LucideIcon
  ours: boolean
}

/* Add: Custom condition or From a rule, then the list for the one picked. */
function AddMenu({ choices, entries, onOpen, onCustom, onRule }: { choices: readonly AddChoice[]; entries: readonly Entry[]; onOpen: () => void; onCustom: (id: string) => void; onRule: (e: Entry) => void }) {
  const anchor = useRef<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'pick' | 'custom' | 'rule'>('pick')
  if (choices.length === 0 && entries.length === 0) return null
  const close = () => {
    setOpen(false)
    setView('pick')
  }
  const back = <BackButton label="Back" onClick={() => setView('pick')} />
  return (
    <div className="tcp-addbar">
      <button ref={anchor} type="button" className="tcp-add tcp-add--main" aria-haspopup="dialog" aria-expanded={open} onClick={() => {
          if (open) return close()
          onOpen()
          setOpen(true)
        }}>
        <Plus size={13} strokeWidth={2.2} aria-hidden className="tcp-add__plus" />
        Add
        <ChevronDown size={12} strokeWidth={2.1} aria-hidden />
      </button>
      <AnchoredPopover anchor={anchor} open={open} onClose={close} label={view === 'rule' ? 'Add from a rule' : view === 'custom' ? 'Add a condition' : 'Add'} width={view === 'rule' ? 360 : 280} className="tcp-pop tcf-pop">
        {view === 'pick' && (
          <div className="tcp-menu">
            {choices.length > 0 && (
              <button type="button" className="tcp-menu__item" onClick={() => setView('custom')}>
                <SlidersHorizontal size={14} strokeWidth={1.9} aria-hidden className="tcp-menu__mark" />
                <span className="tcp-menu__label">Custom condition</span>
              </button>
            )}
            {entries.length > 0 && (
              <button type="button" className="tcp-menu__item" onClick={() => setView('rule')}>
                <Import size={14} strokeWidth={1.9} aria-hidden className="tcp-menu__mark" />
                <span className="tcp-menu__label">From a rule</span>
              </button>
            )}
          </div>
        )}
        {view === 'custom' && (
          <div className="tcp-menu">
            <div className="tcp-menu__top">{back}</div>
            {choices.map((c) => {
              const Ico = c.icon
              return (
                <button
                  key={c.id}
                  type="button"
                  className="tcp-menu__item"
                  data-row={c.id}
                  onClick={() => {
                    close()
                    onCustom(c.id)
                  }}
                >
                  <Ico size={14} strokeWidth={1.9} aria-hidden className="tcp-menu__mark" />
                  <span className="tcp-menu__text">
                    <span className="tcp-menu__label">{c.label}</span>
                  </span>
                  {c.ours && <span className="tcp-pill">In this policy</span>}
                </button>
              )
            })}
          </div>
        )}
        {view === 'rule' && (
          <div className="tcf-menu" role="group" aria-label="Rules in this policy">
            <div className="tcp-menu__top">{back}</div>
            <RuleChoices
              entries={entries}
              onPick={(e) => {
                close()
                onRule(e)
                anchor.current?.focus()
              }}
            />
          </div>
        )}
      </AnchoredPopover>
    </div>
  )
}

const NO_RULES: NonNullable<TryCondProps['rules']> = []

const CLEAR_ADDRESS: Partial<SignInForm> = { origin: null, address: '', addressSource: 'typed', place: { kind: 'from-address' } }

export function TryCondPick({ form, rows, issues, reduced, rules = NO_RULES, onPatch }: TryCondProps) {
  const { zones, fingerprints } = useBrand()
  const zoneAnchor = useRef<HTMLButtonElement | null>(null)
  const deviceAnchor = useRef<HTMLButtonElement | null>(null)
  const [zoneOpen, setZoneOpen] = useState(false)
  const [deviceOpen, setDeviceOpen] = useState(false)
  const [typing, setTyping] = useState(false)
  const [describing, setDescribing] = useState(false)
  const [profileId, setProfileId] = useState<string | null>(null)
  /* Rows Quick add put here, before a value is stated. */
  const [extra, setExtra] = useState<readonly RowId[]>([])
  const uid = useId()

  /* A control that unmounts when pressed (Remove, Clear, a Quick add pill) hands focus to what takes its place. */
  const box = useRef<HTMLDivElement | null>(null)
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    const at = focusNext.current
    if (!at) return
    focusNext.current = null
    box.current?.querySelector<HTMLElement>(at)?.focus()
  })

  /* Every patch here carries an `added` list made here. A form whose list is another one was changed from outside
     (Fill from a rule, Reset, a saved sign-in): the modes picked here (typing an IP, describing a device, the profile,
     rows added by hand) go, so the fields show what it states. */
  const own = useRef<readonly string[] | undefined>(undefined)
  const patch = (p: Partial<SignInForm>, field: FormField) => {
    own.current = p.added
    onPatch(p, field)
  }
  const [seen, setSeen] = useState(form)
  if (form !== seen) {
    setSeen(form)
    if (form.added !== seen.added && form.added !== own.current) {
      setTyping(false)
      setDescribing(false)
      setProfileId(null)
      setZoneOpen(false)
      setDeviceOpen(false)
      setExtra([])
    }
  }

  /* What the rules check, by row, and which rules use which value. */
  const read = useMemo(() => {
    const modeOf = (id: string) => fingerprints.find((p) => p.id === id)?.mode
    const checks = { zone: [] as number[], fingerprint: [] as number[], schedule: [] as number[] }
    const kinds = new Set<ProfileKind>()
    rules.forEach((r, i) => {
      for (const l of leaves(r.when)) {
        if (l.typeId === 'zone' || l.typeId === 'fingerprint' || l.typeId === 'schedule') {
          const at = checks[l.typeId]
          if (!at.includes(i + 1)) at.push(i + 1)
        }
        const k = kindFrom(l, modeOf)
        if (k) kinds.add(k)
      }
    })
    const zoneUse = valuesInRules({ typeId: 'zone', values: [] }, rules, modeOf)
    const profileUse = valuesInRules({ typeId: 'fingerprint', values: [] }, rules, modeOf)
    const checkedRows = new Set(rules.flatMap((r) => leaves(r.when).map(rowOfLeaf)).filter((v): v is string => !!v))
    return { checks, kinds, zoneUse, profileUse, checkedRows }
  }, [rules, fingerprints])

  /* The rows the form shows now, others kept; `on` adds these, `off` takes away what matches. */
  const addedWith = (on: readonly string[], off: (v: string) => boolean): string[] => {
    const shown = shownConditions(form, rows)
    /* Additional conditions: a row cleared stays; only its Remove takes it away. */
    if (TRY_COND_ALL && on.length === 0) return inMenuOrder(shown)
    return inMenuOrder([...shown.filter((v) => !off(v)), ...on])
  }

  // --- Network ---------------------------------------------------------------------------------------

  const typed = form.addressSource === 'typed' && form.address !== ''
  const ipMode = typing || typed
  const zoneId = ipMode ? null : pickedZone(form, zones)
  const zone = zones.find((z) => z.id === zoneId)
  const zonePickOf = zone ? zonePick(zone) : null
  const addressIssue = issues.find((i) => i.field === 'address')?.message
  const lands = typed && !addressIssue ? zonesHolding(form.address, zones) : []

  const zoneChoice = (z: Zone): Choice => {
    const p = zonePick(z)
    return { id: z.id, label: z.name, meta: p?.said, icon: ZoneIcon, nums: read.zoneUse.get(z.id), blocked: p ? undefined : 'No address or place to test' }
  }
  const zonesOurs = zones.filter((z) => read.zoneUse.has(z.id)).map(zoneChoice)
  const zonesOthers = zones.filter((z) => !read.zoneUse.has(z.id)).map(zoneChoice)

  const pickZone = (id: string) => {
    const z = zones.find((x) => x.id === id)
    const p = z && zonePick(z)
    if (!p) return
    setZoneOpen(false)
    setTyping(false)
    patch({ ...p.patch, added: addedWith(['zone'], (v) => v === 'zone') }, 'address')
    zoneAnchor.current?.focus()
  }
  const typeAddress = (v: string) =>
    patch({ ...CLEAR_ADDRESS, address: v, added: addedWith(v.trim() ? ['zone'] : [], (x) => x === 'zone') }, 'address')
  const clearAddress = () => patch({ ...CLEAR_ADDRESS, added: addedWith([], (v) => v === 'zone') }, 'address')
  const startTyping = () => {
    setZoneOpen(false)
    setTyping(true)
    if (zoneId || form.place.kind !== 'from-address') clearAddress()
  }
  const backToZones = () => {
    setTyping(false)
    if (form.address || form.place.kind !== 'from-address') clearAddress()
  }
  /* A place stated another way (a saved sign-in): said, and cleared like the rest. */
  const otherPlace = !ipMode && !zone && (form.address !== '' || form.place.kind !== 'from-address')

  // --- Device ----------------------------------------------------------------------------------------

  const presetId = form.device.kind === 'preset' ? form.device.id : null
  const profileOf = (p: FingerprintProfile | undefined) => (p && presetId && profileSample(p) === presetId ? p : undefined)
  const devProfile = describing
    ? undefined
    : profileOf(fingerprints.find((p) => p.id === profileId)) ??
      profileOf(fingerprints.find((p) => read.profileUse.has(p.id) && profileSample(p) === presetId))
  const describeMode = describing || (form.device.kind !== 'none' && !devProfile)

  const profileChoice = (p: FingerprintProfile): Choice => ({
    id: p.id,
    label: p.name,
    meta: PROFILE_KIND[kindOfMode(p.mode)].label,
    icon: profileModeIcon(p.mode, MonitorSmartphone),
    nums: read.profileUse.get(p.id),
    blocked: profileSample(p) ? undefined : 'No sample device meets it',
  })
  const profilesOurs = fingerprints.filter((p) => read.profileUse.has(p.id)).map(profileChoice)
  const profilesOthers = fingerprints.filter((p) => !read.profileUse.has(p.id)).map(profileChoice)

  const isDeviceRow = (v: string) => v.startsWith('fingerprint:')
  const pickProfile = (id: string) => {
    const p = fingerprints.find((x) => x.id === id)
    const sample = p && profileSample(p)
    if (!p || !sample) return
    setDeviceOpen(false)
    setDescribing(false)
    setProfileId(p.id)
    patch({ device: { kind: 'preset', id: sample }, added: addedWith([`fingerprint:${kindOfMode(p.mode)}`], isDeviceRow) }, 'device')
    deviceAnchor.current?.focus()
  }
  /* A described device keeps the device rows already shown, else the kinds the policy checks (Device health if none). */
  const pickPreset = (id: string) => {
    const shown = shownConditions(form, rows).filter(isDeviceRow)
    const on = shown.length > 0 ? shown : read.kinds.size > 0 ? [...read.kinds].map((k) => `fingerprint:${k}`) : ['fingerprint:health']
    setProfileId(null)
    patch({ device: { kind: 'preset', id: id as DevicePresetId }, added: addedWith(on, isDeviceRow) }, 'device')
  }
  const clearDevice = () => {
    setProfileId(null)
    patch({ device: { kind: 'none' }, risk: '', added: addedWith([], isDeviceRow) }, 'device')
  }
  const startDescribing = () => {
    setDeviceOpen(false)
    setDescribing(true)
    if (devProfile) clearDevice()
  }
  const backToProfiles = () => {
    setDescribing(false)
    if (form.device.kind !== 'none') clearDevice()
  }

  // --- Sign-in time ----------------------------------------------------------------------------------

  const writeWhen = (date: string, time: string) =>
    patch({ date, time, added: addedWith(date || time ? ['schedule'] : [], (v) => v === 'schedule') }, 'when')

  // --- Which rows show, Quick add and Remove ---------------------------------------------------------

  const zoneStated = ipMode || !!zone || otherPlace
  const deviceStated = describeMode || !!devProfile
  const whenStated = !!(form.date || form.time)
  const checkedRow = (id: RowId) =>
    (id === 'zone' ? read.checks.zone : id === 'device' ? read.checks.fingerprint : read.checks.schedule).length > 0
  const removable = (id: RowId) => TRY_COND_ALL || !checkedRow(id)

  /* Added, the row's menu opens at once (a zone or a profile); Sign-in time shows its date and time. */
  const deviceRowOf = () => `fingerprint:${[...read.kinds][0] ?? 'health'}`
  const addRow = (id: RowId) => {
    if (TRY_COND_ALL) patch({ added: inMenuOrder([...shownConditions(form, rows), id === 'device' ? deviceRowOf() : id]) }, id === 'zone' ? 'address' : id === 'device' ? 'device' : 'when')
    setExtra((x) => (x.includes(id) ? x : [...x, id]))
    if (id === 'schedule') focusNext.current = '.tcp-input--date'
    if (id === 'zone') setZoneOpen(true)
    if (id === 'device') setDeviceOpen(true)
  }
  const removeRow = (id: RowId) => {
    setExtra((x) => x.filter((v) => v !== id))
    if (TRY_COND_ALL) {
      focusNext.current = '.tcp-add--main'
      const added = shownConditions(form, rows).filter((v) => (id === 'device' ? !isDeviceRow(v) : v !== id))
      if (id === 'zone') {
        setTyping(false)
        setZoneOpen(false)
        patch({ ...CLEAR_ADDRESS, added }, 'address')
      } else if (id === 'device') {
        setDescribing(false)
        setDeviceOpen(false)
        setProfileId(null)
        patch({ device: { kind: 'none' }, risk: '', added }, 'device')
      } else patch({ date: '', time: '', added }, 'when')
      return
    }
    focusNext.current = `.tcp-add[data-row="${id}"]`
    if (id === 'zone') {
      setTyping(false)
      setZoneOpen(false)
      if (zoneStated) clearAddress()
    } else if (id === 'device') {
      setDescribing(false)
      setDeviceOpen(false)
      if (form.device.kind !== 'none') clearDevice()
    } else if (whenStated) {
      writeWhen('', '')
    }
  }

  // --- Additional conditions: attribute rows, and From a rule (rollout `tryConditionsAll`) ---------------

  const ruleEntries = useRuleEntries(rules, true)
  const addAttr = (v: string) => {
    focusNext.current = `input[data-attr="${v}"]`
    patch({ added: inMenuOrder([...shownConditions(form, rows), v]) }, 'attribute')
  }
  const removeAttr = (v: string) => {
    const key = attrOfRow(v)?.key
    focusNext.current = '.tcp-add--main'
    patch({ attributes: Object.fromEntries(Object.entries(form.attributes ?? {}).filter(([k]) => k !== key)), added: shownConditions(form, rows).filter((x) => x !== v) }, 'attribute')
  }
  const attrNode = (v: string) => {
    const a = attrOfRow(v)
    if (!a) return null
    const label = attrLabel(a.key)
    const value = form.attributes?.[a.key] ?? ''
    const write = (x: string) => patch({ attributes: { ...form.attributes, [a.key]: x }, added: inMenuOrder([...shownConditions(form, rows), v]) }, 'attribute')
    return (
      <Row key={v} id={`${uid}-${v}`} label={label} icon={conditionIcon(a.typeId, 'Attributes')} nums={read.checkedRows.has(v) ? [1] : undefined} onRemove={() => removeAttr(v)}>
        <div className="tcp-field">
          <div className="tcp-line">
            <input className="tcp-input" type="text" data-attr={v} aria-label={label} placeholder="Value" spellCheck={false} autoComplete="off" value={value} onChange={(e) => write(e.target.value)} />
            {value && (
              <ClearButton
                label={`Clear ${label.toLowerCase()}`}
                onClick={() => {
                  focusNext.current = `input[data-attr="${v}"]`
                  write('')
                }}
              />
            )}
          </div>
        </div>
      </Row>
    )
  }
  /* From a rule: the rows it checks join the ones shown, with values that meet it; the rest stay as they are. */
  /* One pop-up at a time (dialog-chrome.ts): Add, and a rule filled, close the fields' menus. */
  const closeMenus = () => {
    setZoneOpen(false)
    setDeviceOpen(false)
  }
  const fromRule = (e: Entry) => {
    closeMenus()
    const change = rulePreset({ when: e.rule.when }, { zones, profiles: fingerprints, today: todayIn() })
    if (!change) return
    const p = change.patch
    const on = p.added ?? []
    const next: Partial<SignInForm> = { added: inMenuOrder([...shownConditions(form, rows), ...on]) }
    if (on.includes('zone')) {
      setTyping(false)
      Object.assign(next, { origin: p.origin ?? null, address: p.address ?? '', addressSource: p.addressSource ?? 'typed', place: p.place ?? { kind: 'from-address' } })
    }
    if (on.some(isDeviceRow)) {
      setDescribing(false)
      setProfileId(leaves(e.rule.when).find((l) => l.typeId === 'fingerprint')?.values.find((id) => fingerprints.some((f) => f.id === id)) ?? null)
      Object.assign(next, { device: p.device ?? { kind: 'none' }, risk: '' })
    }
    if (on.includes('schedule')) Object.assign(next, { date: p.date ?? '', time: p.time ?? '', ...(p.timeZone ? { timeZone: p.timeZone } : null) })
    if (on.some((v) => attrOfRow(v))) next.attributes = { ...form.attributes, ...p.attributes }
    patch(next, change.field)
  }

  // --- Rows, the policy's checks first ---------------------------------------------------------------

  const network = (
    <Row key="zone" id={`${uid}-network`} label="Network" icon={ZoneIcon} nums={read.checks.zone} onRemove={removable('zone') ? () => removeRow('zone') : undefined}>
      {ipMode ? (
        <div className="tcp-field">
          <div className="tcp-line">
            <input
              className={`tcp-input${addressIssue ? ' is-invalid' : ''}`}
              type="text"
              inputMode="text"
              spellCheck={false}
              autoComplete="off"
              aria-label="IP address"
              aria-invalid={!!addressIssue}
              aria-describedby={addressIssue || lands.length > 0 ? `${uid}-hint` : undefined}
              placeholder="IPv4 or IPv6 address"
              value={form.address}
              autoFocus={typing && !typed}
              onChange={(e) => {
                setTyping(true)
                typeAddress(e.target.value)
              }}
            />
            {form.address && (
              <ClearButton
                label="Clear IP address"
                onClick={() => {
                  focusNext.current = '.tcp-input'
                  typeAddress('')
                }}
              />
            )}
          </div>
          <AnimatePresence initial={false}>
            {(addressIssue || lands.length > 0) && (
              <motion.p
                key={addressIssue ? 'issue' : 'lands'}
                id={`${uid}-hint`}
                className={`tcp-hint${addressIssue ? ' is-invalid' : ''}`}
                initial={reduced ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0 }}
                transition={{ duration: 0.18, ease: EASE }}
              >
                {addressIssue ?? `In ${lands.map((z) => z.name).join(', ')}`}
              </motion.p>
            )}
          </AnimatePresence>
          <BackButton label="Zones" onClick={backToZones} />
        </div>
      ) : (
        <div className="tcp-field">
          <div className="tcp-line">
            <FieldTrigger
              label="Network"
              icon={ZoneIcon}
              text={zone ? zone.name : otherPlace ? form.address || 'Stated place' : null}
              meta={zone ? zonePickOf?.said : undefined}
              placeholder="Choose a zone"
              open={zoneOpen}
              onOpen={() => setZoneOpen((o) => !o)}
              anchor={zoneAnchor}
            />
            {(zone || otherPlace) && (
              <ClearButton
                label="Clear network"
                onClick={() => {
                  focusNext.current = '.tcp-trigger[aria-label^="Network"]'
                  clearAddress()
                }}
              />
            )}
          </div>
          <AnchoredPopover anchor={zoneAnchor} open={zoneOpen} onClose={() => setZoneOpen(false)} label="Network" width={340} className="tcp-pop">
            <ChoiceMenu
              ours={zonesOurs}
              others={zonesOthers}
              oursTitle="In this policy"
              othersTitle={zonesOurs.length > 0 ? 'Other zones' : 'Zones'}
              picked={zoneId}
              onPick={pickZone}
              action={{ label: 'Enter an IP address', icon: Keyboard, onPick: startTyping }}
            />
          </AnchoredPopover>
        </div>
      )}
    </Row>
  )

  const device = (
    <Row key="device" id={`${uid}-device`} label="Device" icon={MonitorSmartphone} nums={read.checks.fingerprint} onRemove={removable('device') ? () => removeRow('device') : undefined}>
      {describeMode ? (
        <div className="tcp-field">
          <div className="tcp-line">
            <div className="tcp-grow">
              <Picker
                label="Device"
                value={presetId}
                options={DEVICE_PRESETS.map((d) => ({ value: d.id, label: d.label, icon: MonitorSmartphone }))}
                onChange={pickPreset}
                placeholder="Choose a device"
                summary={form.device.kind === 'custom' ? 'Custom device' : undefined}
                width="fill"
                noun="devices"
                autoOpen={describing && form.device.kind === 'none'}
              />
            </div>
            {form.device.kind !== 'none' && (
              <ClearButton
                label="Clear device"
                onClick={() => {
                  focusNext.current = '.tcp-trigger[aria-label^="Device"], .tcp-row button[aria-label="Device"]'
                  clearDevice()
                }}
              />
            )}
          </div>
          <BackButton label="Device profiles" onClick={backToProfiles} />
        </div>
      ) : (
        <div className="tcp-field">
          <div className="tcp-line">
            <FieldTrigger
              label="Device"
              icon={devProfile ? profileModeIcon(devProfile.mode, MonitorSmartphone) : MonitorSmartphone}
              text={devProfile ? devProfile.name : null}
              meta={devProfile ? PROFILE_KIND[kindOfMode(devProfile.mode)].label : undefined}
              placeholder="Choose a device profile"
              open={deviceOpen}
              onOpen={() => setDeviceOpen((o) => !o)}
              anchor={deviceAnchor}
            />
            {devProfile && (
              <ClearButton
                label="Clear device"
                onClick={() => {
                  focusNext.current = '.tcp-trigger[aria-label^="Device"]'
                  clearDevice()
                }}
              />
            )}
          </div>
          <AnchoredPopover anchor={deviceAnchor} open={deviceOpen} onClose={() => setDeviceOpen(false)} label="Device" width={340} className="tcp-pop">
            <ChoiceMenu
              ours={profilesOurs}
              others={profilesOthers}
              oursTitle="In this policy"
              othersTitle={profilesOurs.length > 0 ? 'Other profiles' : 'Device profiles'}
              picked={devProfile?.id ?? null}
              onPick={pickProfile}
              action={{ label: 'Describe a device', icon: SquarePen, onPick: startDescribing }}
            />
          </AnchoredPopover>
        </div>
      )}
    </Row>
  )

  const when = (
    <Row key="schedule" id={`${uid}-when`} label="Sign-in time" icon={CalendarClock} nums={read.checks.schedule} onRemove={removable('schedule') ? () => removeRow('schedule') : undefined}>
      <div className="tcp-field">
        <div className="tcp-line">
          <input className="tcp-input tcp-input--date" type="date" aria-label="Date" value={form.date} onChange={(e) => writeWhen(e.target.value, form.time)} />
          <input className="tcp-input tcp-input--time" type="time" aria-label="Time" value={form.time} onChange={(e) => writeWhen(form.date, e.target.value)} />
          {(form.date || form.time) && (
            <ClearButton
              label="Clear sign-in time"
              onClick={() => {
                focusNext.current = '.tcp-input--date'
                writeWhen('', '')
              }}
            />
          )}
        </div>
      </div>
    </Row>
  )

  const ordered: { id: RowId; label: string; icon: LucideIcon; checked: boolean; shown: boolean; node: ReactNode }[] = [
    { id: 'zone', label: 'Network', icon: ZoneIcon, checked: read.checks.zone.length > 0, shown: zoneStated, node: network },
    { id: 'device', label: 'Device', icon: MonitorSmartphone, checked: read.checks.fingerprint.length > 0, shown: deviceStated, node: device },
    { id: 'schedule', label: 'Sign-in time', icon: CalendarClock, checked: read.checks.schedule.length > 0, shown: whenStated, node: when },
  ]
  if (TRY_COND_ALL) {
    const shown = shownConditions(form, rows)
    const isOn = (id: RowId) => (id === 'device' ? shown.some(isDeviceRow) : shown.includes(id))
    const fixed = ordered.filter((r) => isOn(r.id) || r.shown || extra.includes(r.id))
    const attrsOn = shown.filter((v) => attrOfRow(v))
    const allAttrs = [...ATTR_ROWS, ...[...read.checkedRows].filter((v) => attrOfRow(v) && !ATTR_ROWS.includes(v))]
    const choices: AddChoice[] = [
      ...ordered.filter((r) => !fixed.includes(r)).map((r) => ({ id: r.id, label: r.label, icon: r.icon, ours: read.checkedRows.has(r.id) })),
      ...allAttrs.filter((v) => !attrsOn.includes(v)).map((v) => {
        const a = attrOfRow(v)
        return { id: v, label: attrLabel(a?.key ?? v), icon: conditionIcon(a?.typeId ?? 'user-attr', 'Attributes'), ours: read.checkedRows.has(v) }
      }),
    ]
    const sorted = [...choices.filter((c) => c.ours), ...choices.filter((c) => !c.ours)]
    return (
      <div className="tcp is-additional" ref={box}>
        {fixed.map((r) => r.node)}
        {attrsOn.map(attrNode)}
        <AddMenu choices={sorted} entries={ruleEntries} onOpen={closeMenus} onCustom={(id) => (attrOfRow(id) ? addAttr(id) : addRow(id as RowId))} onRule={fromRule} />
      </div>
    )
  }

  const visible = ordered.filter((r) => r.checked || r.shown || extra.includes(r.id))
  const hidden = ordered.filter((r) => !visible.includes(r))
  const first = visible.filter((r) => r.checked)
  const rest = visible.filter((r) => !r.checked)

  return (
    <div className="tcp" ref={box}>
      {[...first, ...rest].map((r) => r.node)}
      {hidden.length > 0 && (
        <div className="tcp-quick" role="group" aria-label="Quick add">
          <span className="tcp-quick__label">Quick add</span>
          {hidden.map((r) => {
            const Ico = r.icon
            return (
              <button key={r.id} type="button" className="tcp-add" data-row={r.id} aria-label={`Add ${r.label.toLowerCase()}`} onClick={() => addRow(r.id)}>
                <Plus size={12} strokeWidth={2.2} aria-hidden className="tcp-add__plus" />
                <Ico size={13} strokeWidth={1.9} aria-hidden />
                {r.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
