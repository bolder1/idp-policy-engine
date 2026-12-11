/* -----------------------------------------------------------------------------
   Test sign-in's Additional conditions as raw values (rollout `tryCondLooks`,
   Design only).

   Owner, 9 Dec 2026:
     "only show the raw values directly: IP, location, device health and type,
     and an attribute to select or add… the user just wants to test directly";
     "keep Direct + fill";
     "only show those conditions which are added inside the policy, and an
     option for adding additional attributes"; "what about trusted devices?";
     "can add icons"; "call it something else" (Edit details); "treat these two
     buttons as the primary option: fetch from the zones created, or fill
     manually".

   So in the `fill` look each library-backed group starts with a zone or a
   profile (this policy's first) that fills the raw fields under it, which stay
   open to change by hand (owner: "don't hide the options… the form should be
   filled or updated"). A change by hand clears the pick.

   So a group shows only for what this policy's rules check:
     Network         IP address and place.
     Device health   a sample device and the checks the policy's profiles read,
                     shown open (no Edit details).
     Trusted device  whether the device is registered to the person, and how
                     many they already have.
     Sign-in time    a date, a time and the time zone.
     Attributes      the ones the rules read, and Add attribute for others.
   Each label carries its icon. In the `fill` look, Network and the two device
   groups also fill from a zone or a profile, this policy's first.

   Every change goes through `onPatch` with `added` naming what is stated, so
   the summary and the run read it as they read the rows.
   -------------------------------------------------------------------------- */
import { Fragment, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  BadgeCheck,
  Building2,
  RotateCcw,
  ChevronRight,
  ChevronDown,
  Search,
  Ban,
  Check,
  ListPlus,
  Minus,
  CircleHelp,
  Grid3x3,
  Laptop,
  LockOpen,
  ScanFace,
  ShieldAlert,
  ShieldX,
  Tablet,
  Bot,
  Clock,
  Cpu,
  Fingerprint,
  Globe,
  Hash,
  KeyRound,
  Layers,
  PenLine,
  ListOrdered,
  Lock,
  MapPin,
  MonitorSmartphone,
  Network,
  Plus,
  ShieldCheck,
  Smartphone,
  Tag,
  X,
  type LucideIcon,
} from 'lucide-react'

import { USER_ATTR_KEYS, CUSTOM_ATTR_KEYS, attrLabel, denyKey, isDenied, type Rule } from '../../data'
import { EmptyState } from '../../empty'
import { BrandMark } from '../../logos/BrandMark'
import { CHECK_BRAND } from '../../logos/check-brands'
import { addressInside } from '../board/try-sign-in'
import { kindFrom, type ProfileKind } from '../../condition-trim'
import { Button, IconButton, Note, TipDot } from '../../kit'
import { Picker, type PickerOption } from '../../picker'
import { leaves } from '../../predicate'
import { useBrand } from '../../store'
import { shows } from '../../rollout'
import { AddressRow, AttrRow, DetailRow, DeviceRows, PlaceRow, Row, WhenControls } from '../testing/SignInFields'
import { DEVICE_ROWS, deviceRowsOf, type DeviceRowId, type RowsRead } from '../testing/rows-read'
import { DEVICE_ROW_LABEL, deviceFactsOf, withDetail, withDevice } from '../testing/sign-in-fields'
import { HEALTH_OSES } from '../../device-health-v2'
import { FieldIconContext, OptionIconContext } from '../testing/field-icons'
import { devicesTogether } from './try-cond-state'
import { factsOf, typedAddressPatch, type FormField, type SignInForm } from '../testing/sign-in-form'
import { inMenuOrder, zonePick, type ZonePick } from './condition-picks'
import './try-cond-rows.css'
import { AddressPills, PlacePills, RangeList, RangePills } from './network-pills'
import { RANGE_LIST, addressesIn, isIpv4Range, rangeStandIn } from './range-addresses'
import { ipPlaceWord, placeKey } from './network-places'
import { placeSummary } from '../testing/sign-in-fields'
import type { FormPlace, TestDevice } from '../testing/sign-in-form'
import { ProfileBody } from '../board/card-peek-content'

/** Design only (rollout `zoneSourceIcons`): each zone in From zones has an icon for what it holds. */
const ZONE_ICONS: boolean = shows('zoneSourceIcons')
/** Design only (rollout `runWithoutConds`): the empty state's note says a test runs without conditions. */
const RUN_WITHOUT: boolean = shows('runWithoutConds')
/** Design only (rollout `formNote`): the form's own note says it, so the empty state has none. */
const FORM_NOTE: boolean = shows('formNote')
/** Design only (rollout `condsOpen`): no empty state; the parts are listed from the start, each empty. */
const CONDS_OPEN: boolean = shows('condsOpen')
/** Design only (rollout `multiDevice`): several devices in Device health, each its own form, profiles picked several at a time. */
const MULTI_DEV: boolean = shows('multiDevice')
/** Design only (rollout `networkApart`): ranges add an address inside them, IPs say their place, a zone's head ticks the
    whole zone. */
const APART: boolean = shows('networkApart')
/** Design only (rollout `multiNetwork`): several IP addresses and places, as pills. */
const MULTI: boolean = shows('multiNetwork')
/** Design only (rollout `sourcePicked`): From zones / From profiles say what is picked. */
const SOURCE_PICKED: boolean = shows('sourcePicked')
/** Test sign-in's Phase 1 (rollout `testCondPhase1`, Design and Dev handoff): no zone or profile pulls; every other option stays. */
const COND_PHASE1: boolean = shows('testCondPhase1')
/** Its Phase 2 (rollout `testCondPhase2`, Design only): the Phase pick's Phase 2 brings them back. */
const COND_PHASE2: boolean = shows('testCondPhase2')
/** Design only (rollout `platformRows`): under Platform, only that platform's checks. */
const PLATFORM_ROWS: boolean = shows('platformRows')
/* Design only (rollout `phase1NoRegNote`): no Registration only note in Phase 1. */
const NO_REG_NOTE: boolean = shows('phase1NoRegNote')
const PLATFORM_IDS: readonly string[] = ['windows', 'macos', 'ios', 'android', 'linux']

/** A zone's icon, by what it holds: addresses only a network, countries only a globe, cities or states a pin, and
    addresses with places a building (an office has both). */
function zoneIconOf(z: { ip: readonly string[]; location: { countries: readonly string[]; states: readonly string[]; cities: readonly string[] } }): LucideIcon {
  const places = z.location.cities.length + z.location.states.length
  const hasPlace = places + z.location.countries.length > 0
  if (z.ip.length > 0) return hasPlace ? Building2 : Network
  return places > 0 ? MapPin : Globe
}

export type CondLook = 'rows' | 'direct' | 'fill' | 'quick'

const ATTR_KEYS: readonly string[] = [...USER_ATTR_KEYS, ...CUSTOM_ATTR_KEYS]
const attrType = (key: string) => ((USER_ATTR_KEYS as readonly string[]).includes(key) ? 'user-attr' : 'custom-attr')

const ROW_ICON: Record<DeviceRowId, LucideIcon> = {
  platform: Cpu,
  'os-version': Hash,
  'device-type': Smartphone,
  integrity: ShieldCheck,
  'screen-lock': Lock,
  authenticator: KeyRound,
  agent: Bot,
  registered: BadgeCheck,
  'registered-count': ListOrdered,
}
type Source = string | null
/* Each detail's answers with a mark (owner, 9 Dec 2026: "can add icons… here as well"). */
const OPTION_ICONS: Record<string, LucideIcon> = {
  'device-type:Mobile': Smartphone,
  'device-type:Tablet': Tablet,
  'device-type:Laptop': Laptop,
  'integrity:intact': ShieldCheck,
  'integrity:rooted': ShieldAlert,
  'integrity:tampered': ShieldX,
  'integrity:emulated': MonitorSmartphone,
  'integrity:unreported': CircleHelp,
  'screen-lock:none': LockOpen,
  'screen-lock:pattern': Grid3x3,
  'screen-lock:pin': KeyRound,
  'screen-lock:biometric': ScanFace,
  'screen-lock:unreported': CircleHelp,
  'authenticator:installed': BadgeCheck,
  'authenticator:absent': Ban,
  'agent:installed': BadgeCheck,
  'agent:absent': Ban,
  'registered:yes': BadgeCheck,
  'registered:no': Ban,
}
const LABEL_ICONS: Record<string, LucideIcon> = {
  Zone: Globe,
  'Device health profile': Layers,
  'Trusted device profile': Fingerprint,
  'IP address': Network,
  Place: MapPin,
  Location: MapPin,
  Device: MonitorSmartphone,
  When: Clock,
  ...Object.fromEntries(DEVICE_ROWS.map((r) => [DEVICE_ROW_LABEL[r], ROW_ICON[r]])),
  ...Object.fromEntries(ATTR_KEYS.map((k) => [attrLabel(k), Tag])),
}

/* The pickers' first option: the fields are typed by hand, not taken from a zone or profile. */
const CUSTOM = 'custom'
const CUSTOM_OPTION: PickerOption = { value: CUSTOM, label: 'Custom', icon: PenLine }

const TRUSTED_ROWS: readonly DeviceRowId[] = ['registered', 'registered-count']

/* What the form states, as the rows name it. */
function addedOf(f: SignInForm, keys: readonly string[], kinds: { health: boolean; trusted: boolean }): string[] {
  const rows: string[] = []
  if (f.address.trim() || f.place.kind === 'custom') rows.push('zone')
  if (f.device.kind !== 'none') {
    if (kinds.health || !kinds.trusted) rows.push('fingerprint:health')
    if (kinds.trusted) rows.push('fingerprint:trusted')
  }
  if (f.date) rows.push('schedule')
  for (const k of keys) rows.push(`${attrType(k)}:${k}`)
  return inMenuOrder(rows)
}

function Group({
  icon: Icon,
  title,
  tip,
  aside,
  step,
  children,
}: {
  icon: LucideIcon
  title: string
  /** Its place in a fetch: the groups come in one by one. None, or reduced motion, draws it at once. */
  step?: number
  /** How the thing works, behind an info mark beside the title. */
  tip?: string
  aside?: ReactNode
  children?: ReactNode
}) {
  return (
    <motion.section
      className="tcd__group"
      aria-label={title}
      initial={step === undefined ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut', delay: (step ?? 0) * 0.14 }}
    >
      <header className="tcd__head">
        <span className="tcd__title">
          <Icon size={14} strokeWidth={1.9} aria-hidden />
          {title}
          {tip && <TipDot text={tip} label={`How ${title.toLowerCase()}s work`} />}
        </span>
        {aside}
      </header>
      {children && <div className="tfields tcd__fields">{children}</div>}
    </motion.section>
  )
}

interface QuickItem {
  key: string
  /** What it fills: a place, a platform, a profile. */
  label?: string
  /** An address, set in mono. */
  code?: string
  /** A logo before it (a platform's); else `icon`. */
  mark?: ReactNode
  icon?: LucideIcon
  /** The zone or profile it comes from: the list's section. */
  meta?: string
  /** A second line under it. */
  sub?: string
  /** The section's own icon (a zone's, `zoneIconOf`). */
  secIcon?: LucideIcon
  /** What it holds, shown under it in an accordion (rollout `multiDevice`: a profile's checks). */
  body?: ReactNode
  on: boolean
  onAdd: () => void
  /** A range's addresses to pick one by one (rollout `rangeAddresses`): pressing the range opens them. */
  range?: { has: (address: string) => boolean; toggle: (address: string) => void; whole: { on: boolean; toggle: () => void }; total: number }
}

/* Fill from what the policy's rules use (owner, 9 Dec 2026: "take what's inside the zones… do the same for all of them";
   then "don't need this [chips]… add this in a better way… this list as well, add icons"). One picker in the group's
   head, named for where it comes from; its list sectioned by zone or profile, each entry with its icon, the one in use
   ticked. A search once the list is long. */
const KINDS = [
  ['code', 'IP addresses'],
  ['label', 'Locations'],
] as const
function SourcePick({ label, icon: Icon, items, onSection }: { label: string; icon: LucideIcon; items: readonly QuickItem[]; onSection?: (section: string) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  /* The zone open in the list: the one in use, else the first. */
  const [fold, setFold] = useState<string | null>(() => (items.find((x) => x.on) ?? items[0])?.meta ?? null)
  /* The profile open in the list (rollout `multiDevice`): none until its chevron is pressed. */
  const [peek, setPeek] = useState<string | null>(null)
  /* The range open under its zone's addresses (rollout `rangeAddresses`). */
  const [rangeOpen, setRangeOpen] = useState<string | null>(null)
  const wrap = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const id = useId()
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  if (items.length === 0) return null
  /* One to choose from is no choice: the button fills from it (owner, 9 Dec 2026: "single selector, don't need dropdown"). */
  if (items.length === 1) {
    const [x] = items
    const XI = x.icon ?? Icon
    return (
      <button
        type="button"
        className={`bx-btn bx-btn--neutral bx-btn--sm tcd__srcbtn${x.on ? ' is-in' : ''}`}
        aria-pressed={x.on}
        title={x.sub}
        onClick={x.onAdd}
      >
        {x.on ? <Check size={13} strokeWidth={2.4} aria-hidden /> : x.mark ?? <XI size={13} strokeWidth={2} aria-hidden />}
        {x.label ?? x.code}
      </button>
    )
  }
  const needle = q.trim().toLowerCase()
  const shown = needle ? items.filter((x) => `${x.label ?? ''} ${x.code ?? ''} ${x.meta ?? ''}`.toLowerCase().includes(needle)) : items
  const sections = [...new Set(shown.map((x) => x.meta ?? ''))]
  const zoned = items.every((x) => !!x.meta)
  const pick = (x: QuickItem) => {
    x.onAdd()
    /* Several values (rollout `multiNetwork`): the list stays open for the next. */
    if (!MULTI) setOpen(false)
    setQ('')
  }
  /* What is picked, said on the button (rollout `sourcePicked`): the one zone or profile, else how many. */
  const from = [...new Set(items.filter((x) => x.on).map((x) => x.meta ?? x.label ?? ''))].filter(Boolean)
  const pickedWord = !SOURCE_PICKED || from.length === 0 ? null : from.length === 1 ? from[0] : `${from.length} ${label === 'From zones' ? 'zones' : 'profiles'}`
  return (
    <span className="tcd__src" ref={wrap}>
      <button
        type="button"
        className={`bx-btn bx-btn--neutral bx-btn--sm tcd__srcbtn${open ? ' is-open' : ''}${pickedWord ? ' is-in' : ''}`}
        title={pickedWord ? `${label}: ${from.join(', ')}` : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        {pickedWord ? <Check size={13} strokeWidth={2.4} aria-hidden /> : <Icon size={13} strokeWidth={2} aria-hidden />}
        {pickedWord ?? label}
        <ChevronDown size={12} strokeWidth={2.2} aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={id}
            role="dialog"
            aria-label={label}
            className="tcd__srcpop"
            initial={reduce ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4, transition: { duration: 0.1 } }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {items.length > 6 && (
              <label className="bx-search tcd__srcsearch">
                <Search size={14} strokeWidth={2} aria-hidden />
                <input type="search" placeholder="Search" aria-label={`Search ${label.toLowerCase()}`} value={q} autoFocus onChange={(e) => setQ(e.target.value)} />
              </label>
            )}
            <div className="tcd__srclist">
              {sections.length === 0 && <p className="tcd__srcnone">No matches</p>}
              {zoned ? (
                /* By zone, as the canvas's zone peek reads (card-peek-content.tsx `ZoneAccordion`): one open at a time, each
                   zone's addresses and places as pills (owner, 9 Dec 2026: "we can use the accordion based thing"). */
                <div className={`bpz tcd__srcacc${RANGE_LIST ? ' is-chev-end' : ''}`}>
                  {sections.map((sec) => {
                    const on = needle !== '' || fold === sec
                    const of = shown.filter((x) => x.meta === sec)
                    const SecIcon = ZONE_ICONS ? items.find((x) => x.meta === sec)?.secIcon : undefined
                    const all = items.filter((x) => x.meta === sec)
                    const state = all.every((x) => x.on) ? 'all' : all.some((x) => x.on) ? 'some' : 'none'
                    return (
                      <section key={sec} className={`bpz__item${on ? ' is-open' : ''}${onSection ? ' has-whole' : ''}`}>
                        {onSection && (
                          /* The whole zone, ticked when all of it is in, a dash when some is. */
                          <button
                            type="button"
                            role="checkbox"
                            className={`tcd__whole is-${state}`}
                            aria-checked={state === 'all' ? true : state === 'some' ? 'mixed' : false}
                            aria-label={`Whole zone: ${sec}`}
                            title={state === 'all' ? 'Remove the whole zone' : 'Add the whole zone'}
                            onClick={() => onSection(sec)}
                          >
                            {state === 'all' ? <Check size={11} strokeWidth={3} aria-hidden /> : state === 'some' ? <Minus size={11} strokeWidth={3} aria-hidden /> : null}
                          </button>
                        )}
                        <button type="button" className="bpz__head" aria-expanded={on} onClick={() => setFold(fold === sec ? null : sec)}>
                          <ChevronRight className="bpz__chev" size={14} strokeWidth={2} aria-hidden />
                          {SecIcon && <SecIcon className="tcd__secicon" size={14} strokeWidth={1.9} aria-hidden />}
                          <span className="bpz__name">{sec}</span>
                          {!onSection && of.some((x) => x.on) && <Check size={14} strokeWidth={2.4} className="tcd__srcon" aria-label="In use" />}
                        </button>
                        <AnimatePresence initial={false}>
                          {on && (
                            <motion.div
                              key="body"
                              className="bpz__fold"
                              initial={reduce ? false : { height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                              transition={{ duration: reduce ? 0 : 0.2, ease: 'easeOut' }}
                            >
                              <div className="bpz__body">
                                {KINDS.map(([kind, title]) => {
                                  const list = of.filter((x) => (kind === 'code') === !!x.code)
                                  if (list.length === 0) return null
                                  /* Ranges apart from single addresses (owner, 10 Dec 2026: "make it easier to understand what the
                                     range is and what a single IP is"): each range a row, its addresses opening right under it. */
                                  if (RANGE_LIST && kind === 'code' && list.some((x) => x.range)) {
                                    const rangeRows = list.filter((x) => x.range)
                                    const singles = list.filter((x) => !x.range)
                                    return (
                                      <div key={kind} className="tcd__iplists">
                                        <div className="bpz__list">
                                          <span className="bpz__label">IP ranges</span>
                                          <div className="tcd__rangerows">
                                            {rangeRows.map((x) => {
                                              const opened = rangeOpen === x.key
                                              return (
                                                <div key={x.key} className={`tcd__rangeitem${opened ? ' is-open' : ''}${x.on ? ' is-in' : ''}`}>
                                                  <button type="button" className="tcd__rangerow" aria-expanded={opened} onClick={() => setRangeOpen(opened ? null : x.key)}>
                                                    {/* One line, cut short with the whole on hover (owner, 10 Dec 2026: "no counts… one liner…
                                                        truncate… a constant design"). */}
                                                    <code title={x.code}>{x.code}</code>
                                                    {x.on && <Check size={13} strokeWidth={2.6} className="tcd__rangeon" aria-label="In the test" />}
                                                    <ChevronRight size={14} strokeWidth={2} className="tcd__rangechev" aria-hidden />
                                                  </button>
                                                  {opened && <RangeList range={x.code!} has={x.range!.has} onToggle={x.range!.toggle} whole={x.range!.whole} />}
                                                </div>
                                              )
                                            })}
                                          </div>
                                        </div>
                                        {singles.length > 0 && (
                                          <div className="bpz__list">
                                            <span className="bpz__label">Single addresses</span>
                                            <span className="bpz__pills">
                                              {singles.map((x) => (
                                                <button key={x.key} type="button" className={`bz7__quickbtn tcd__chip${x.on ? ' is-in' : ''}`} aria-pressed={x.on} onClick={() => pick(x)}>
                                                  {x.on ? <Check size={12} strokeWidth={2.6} aria-hidden /> : <Plus size={12} strokeWidth={2.4} aria-hidden />}
                                                  <code>{x.code}</code>
                                                </button>
                                              ))}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    )
                                  }
                                  const ranged = list.find((x) => x.key === rangeOpen && x.range)
                                  return (
                                    <div key={kind} className="bpz__list">
                                      <span className="bpz__label">{title}</span>
                                      <span className="bpz__pills">
                                        {list.map((x) =>
                                          x.range ? (
                                            /* A range opens its addresses to pick (rollout `rangeAddresses`). */
                                            <button
                                              key={x.key}
                                              type="button"
                                              className={`bz7__quickbtn tcd__chip${x.on ? ' is-in' : ''}${rangeOpen === x.key ? ' is-open' : ''}`}
                                              aria-expanded={rangeOpen === x.key}
                                              onClick={() => setRangeOpen(rangeOpen === x.key ? null : x.key)}
                                            >
                                              {x.on ? <Check size={12} strokeWidth={2.6} aria-hidden /> : <ChevronDown size={12} strokeWidth={2.4} aria-hidden className="tcd__chipchev" />}
                                              <code>{x.code}</code>
                                            </button>
                                          ) : (
                                          <button
                                            key={x.key}
                                            type="button"
                                            className={`bz7__quickbtn tcd__chip${x.on ? ' is-in' : ''}`}
                                            aria-pressed={x.on}
                                            onClick={() => pick(x)}
                                          >
                                            {x.on ? <Check size={12} strokeWidth={2.6} aria-hidden /> : <Plus size={12} strokeWidth={2.4} aria-hidden />}
                                            {x.code ? <code>{x.code}</code> : x.label}
                                          </button>
                                          ),
                                        )}
                                      </span>
                                      {ranged?.range && ranged.code && <RangeList key={ranged.key} range={ranged.code} has={ranged.range.has} onToggle={ranged.range.toggle} />}
                                    </div>
                                  )
                                })}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </section>
                    )
                  })}
                </div>
              ) : shown.some((x) => x.body) ? (
                /* Profiles as the zones read (owner, 10 Dec 2026: "an accordion to see what's inside the device profile,
                   but select the profile directly, and multiple"): the row picks, the chevron opens its checks. */
                <div className="bpz tcd__srcacc tcd__profacc">
                  {shown.map((x) => {
                    const XI = x.icon
                    const opened = peek === x.key
                    return (
                      <section key={x.key} className={`bpz__item${opened ? ' is-open' : ''}`}>
                        {/* The row picks (its box first, as a multiselect reads); Details, at its end, shows what the profile
                            checks under it (owner, 10 Dec 2026: "an accordion doesn't fit here, view details on click"). */}
                        <div className={`tcd__profhead${x.on ? ' is-on' : ''}`}>
                          <button type="button" className="tcd__srcrow" aria-pressed={x.on} onClick={() => pick(x)}>
                            <span className={`tcd__profbox${x.on ? ' is-on' : ''}`} aria-hidden>
                              {x.on && <Check size={12} strokeWidth={2.8} />}
                            </span>
                            <span className="tcd__srcico" aria-hidden>
                              {x.mark ?? (XI ? <XI size={14} strokeWidth={1.9} /> : null)}
                            </span>
                            <span className="tcd__srctext">
                              <strong>{x.label}</strong>
                              {x.sub && <em>{x.sub}</em>}
                            </span>
                          </button>
                          <button
                            type="button"
                            className="tcd__profmore"
                            aria-expanded={opened}
                            aria-label={`${opened ? 'Hide' : 'View'} details of ${x.label}`}
                            onClick={() => setPeek(opened ? null : x.key)}
                          >
                            {opened ? 'Hide' : 'Details'}
                          </button>
                        </div>
                        <AnimatePresence initial={false}>
                          {opened && (
                            <motion.div
                              key="body"
                              className="bpz__fold"
                              initial={reduce ? false : { height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                              transition={{ duration: reduce ? 0 : 0.2, ease: 'easeOut' }}
                            >
                              {x.body}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </section>
                    )
                  })}
                </div>
              ) : (
                shown.map((x) => {
                  const XI = x.icon
                  return (
                    <button key={x.key} type="button" className={`tcd__srcrow${x.on ? ' is-on' : ''}`} aria-pressed={x.on} onClick={() => pick(x)}>
                      <span className="tcd__srcico" aria-hidden>
                        {x.mark ?? (XI ? <XI size={14} strokeWidth={1.9} /> : null)}
                      </span>
                      <span className="tcd__srctext">
                        {x.code ? <code>{x.code}</code> : <strong>{x.label}</strong>}
                        {x.sub && <em>{x.sub}</em>}
                      </span>
                      {x.on && <Check size={14} strokeWidth={2.4} className="tcd__srcon" aria-hidden />}
                    </button>
                  )
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  )
}

/* A typed value, committed on leaving the box or Enter. */
function AttrValue({ label, value, disabled, onCommit }: { label: string; value: string; disabled?: boolean; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value)
  const flush = () => text !== value && onCommit(text.trim())
  return (
    <input
      type="text"
      className="tcd__value"
      aria-label={label}
      placeholder="Enter a value"
      autoComplete="off"
      spellCheck={false}
      disabled={disabled}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={flush}
      onKeyDown={(e) => e.key === 'Enter' && flush()}
    />
  )
}

export function TryCondDirect({
  look,
  form,
  rows: read,
  rules,
  onPatch,
  phase,
}: {
  look: 'direct' | 'fill' | 'quick'
  /** Test sign-in's Phase pick (board/test-phase.ts); absent elsewhere, where the form is as it was. */
  phase?: 1 | 2
  form: SignInForm
  /** What this policy's rules check (rows-read.ts): which groups and device checks show. */
  rows: RowsRead
  rules?: readonly Rule[]
  onPatch: (p: Partial<SignInForm>, field: FormField) => void
}) {
  const { zones, fingerprints } = useBrand()
  /* Phase 1: no From zones, From profiles or Corporate devices. A line without Phase 2 stays on Phase 1 whatever the pick says. */
  const phase1 = COND_PHASE1 && phase !== undefined && !(COND_PHASE2 && phase === 2)
  const pulls = !phase1

  /* What the rules check, and the library values they name (first in the fill pickers). */
  const checks = useMemo(() => {
    const modeOf = (id: string) => fingerprints.find((p) => p.id === id)?.mode
    const z = new Set<string>()
    const kinds: Record<ProfileKind, Set<string>> = {
      health: new Set(),
      trusted: new Set(),
    }
    let network = false
    for (const r of rules ?? [])
      for (const l of leaves(r.when)) {
        if (l.typeId === 'zone' || l.typeId === 'country' || l.typeId === 'state' || l.typeId === 'city') network = true
        if (l.typeId === 'zone') l.values.forEach((v) => z.add(v))
        if (l.typeId === 'fingerprint') l.values.forEach((v) => kinds[kindFrom(l, modeOf) ?? 'health'].add(v))
      }
    const anyKind = (k: ProfileKind) => kinds[k].size > 0 || (read.kinds?.has(k) ?? false)
    return {
      network: network || read.rows.has('place'),
      z,
      kinds,
      health: anyKind('health'),
      trusted: anyKind('trusted'),
    }
  }, [rules, fingerprints, read])

  const policyAttrs = useMemo(() => (read.attrs ?? []).map((a) => a.key), [read])
  /* Rows added by Add attribute: an attribute picked in the row (empty until then) and its value. */
  const [rowsAdded, setRowsAdded] = useState<readonly { id: number; key: string }[]>(() =>
    Object.keys(form.attributes ?? {})
      .filter((k) => !policyAttrs.includes(k))
      .map((key, i) => ({ id: i, key })),
  )
  /* The form taken back from outside (Reset): what was stated goes to nothing, and the rows and picks go with it. A row
     whose attribute is picked but not yet given a value states nothing, so that alone is not a reset. */
  const statedNow = form.added?.length ?? 0
  const [statedBefore, setStatedBefore] = useState(statedNow)
  const reset = statedBefore > 0 && statedNow === 0
  if (statedBefore !== statedNow) setStatedBefore(statedNow)
  if (reset && rowsAdded.length > 0) setRowsAdded([])
  const extra = rowsAdded.map((x) => x.key).filter(Boolean)
  const keys = [...policyAttrs, ...extra]
  /* The zone, and the device profiles, the fields were last filled from in the `fill` look. */
  const [src, setSrc] = useState<{ zone: Source; trusted: Source }>({ zone: null, trusted: null })
  const [picked, setPicked] = useState<readonly string[]>([])
  /* The picked profiles have no one sample device that meets them all: the first is met, and the row says so. */
  const [apart, setApart] = useState(false)
  /* The device form open in Device health's list (rollout `multiDevice`): one at a time, the last added. */
  const [openDev, setOpenDev] = useState(0)
  /* Version 2 (`quick`): empty until Fetch from rules or Add manually; a form that already states something opens. */
  const quick = look === 'quick'
  const [shown, setShown] = useState<'none' | 'fetched' | 'manual'>(() => (CONDS_OPEN || (form.added?.length ?? 0) > 0 ? 'manual' : 'none'))
  if (quick && reset && !CONDS_OPEN && shown !== 'none') setShown('none')
  const reduce = useReducedMotion()
  if (reset && (src.zone || src.trusted || picked.length > 0)) {
    setSrc({ zone: null, trusted: null })
    setPicked([])
    setApart(false)
  }
  /* A change by hand: the fields no longer say what the picked zone or profiles did. */
  /* A field edited after a pick: the picker says Custom, as the values are no longer the picked one's (owner, 9 Dec
     2026: "whenever I edit something after selecting a zone, make sure that input turns to custom"). */
  const byHand = (k?: 'zone' | 'trusted') => {
    if (k) return src[k] !== null && src[k] !== CUSTOM && setSrc((x) => ({ ...x, [k]: CUSTOM }))
    if (picked.length > 0 && picked[0] !== CUSTOM) setPicked([CUSTOM])
    if (apart) setApart(false)
  }

  const write = (p: Partial<SignInForm>, field: FormField, nextExtra: readonly string[] = extra) => {
    const stated = [...policyAttrs, ...nextExtra].filter((k) => (p.attributes ?? form.attributes)?.[k]?.trim())
    onPatch(
      {
        ...p,
        added: addedOf({ ...form, ...p }, stated, checks),
      },
      field,
    )
  }

  const ordered = (xs: readonly { id: string; name: string }[], on: Set<string>): PickerOption[] =>
    [...xs]
      .sort((a, b) => Number(on.has(b.id)) - Number(on.has(a.id)))
      .map((x) => ({
        value: x.id,
        label: x.name,
        ...(on.has(x.id) ? { pill: 'In this policy' } : null),
      }))
  /* The group's first field in the `fill` look: Enter manually, then the library, this policy's first. */
  const sourcePick = (
    k: 'zone' | 'trusted',
    label: string,
    list: readonly { id: string; name: string }[],
    on: Set<string>,
    onPick: (id: string) => void,
  ) => (
    <Row label={label}>
      <Picker
        label={label}
        placeholder={`Choose a ${label.toLowerCase()}`}
        searchable
        width="fill"
        size="sm"
        noun={`${label.toLowerCase()}s`}
        value={src[k] ?? null}
        options={[CUSTOM_OPTION, ...ordered(list, on)]}
        onChange={(id) => {
          setSrc((x) => ({ ...x, [k]: id }))
          if (id !== CUSTOM) onPick(id)
        }}
      />
    </Row>
  )
  const facts = factsOf(form, zones)
  const addressIssue = facts.issues.find((i) => i.field === 'address')?.message
  /* Several IP addresses and places (rollout `multiNetwork`): the form's first and its others, as one list each. */
  const addrList = [form.address, ...(form.alsoAddresses ?? [])].map((a) => a.trim()).filter(Boolean)
  const setAddrs = (list: readonly string[]) => write({ ...typedAddressPatch(list[0] ?? ''), addressSource: 'stated', alsoAddresses: list.slice(1) }, 'address')
  const placeList: FormPlace[] = [form.place, ...(form.alsoPlaces ?? [])].filter((p) => p.kind !== 'from-address')
  const setPlaces = (list: readonly FormPlace[]) => write({ place: list[0] ?? { kind: 'from-address' }, alsoPlaces: list.slice(1) }, 'address')
  /* Addresses, their ranges and places in one write (rollout `networkApart`), so a whole zone lands at once. */
  const ranges = form.addressRanges ?? {}
  const wholeList = form.wholeRanges ?? []
  const setNetwork = (addrs: readonly string[], rs: Readonly<Record<string, string>>, places: readonly FormPlace[], whole: readonly string[] = wholeList) =>
    write(
      {
        ...typedAddressPatch(addrs[0] ?? ''),
        addressSource: 'stated',
        alsoAddresses: addrs.slice(1),
        addressRanges: Object.keys(rs).length ? rs : undefined,
        wholeRanges: whole.filter((w) => addrs.includes(w)).length ? whole.filter((w) => addrs.includes(w)) : undefined,
        place: places[0] ?? { kind: 'from-address' },
        alsoPlaces: places.slice(1),
      },
      'address',
    )
  /* Each address's place as its lookup gives it. */
  const placeOfIp = (address: string) => ipPlaceWord(placeSummary({ address, place: { kind: 'from-address' } }, factsOf({ ...form, address, place: { kind: 'from-address' } }, zones).facts))
  const deviceFacts = deviceFactsOf(form.device)
  /* A device that holds only Trusted device's answers is no device to Device health: its rows stay Not stated. */
  const onlyRegistration =
    form.device.kind === 'custom' &&
    Object.entries(deviceFacts).every(([k, v]) => v === undefined || k === 'source' || k === 'registeredToPerson' || k === 'registeredCount')
  const healthForm = onlyRegistration ? { ...form, device: { kind: 'none' as const } } : form
  /* The checks the policy's health profiles read; registration is Trusted device's own. */
  const healthRows = new Set(DEVICE_ROWS.filter((r) => read.device.has(r) && !TRUSTED_ROWS.includes(r)))
  /* Each platform's checks: those of this policy's health profiles covering it (a v2 profile's `os`, else its os- checks). */
  const platformRows = new Map<string, Set<DeviceRowId>>()
  if (PLATFORM_ROWS)
    for (const p of fingerprints) {
      if (p.mode === 'device' || !checks.kinds.health.has(p.id)) continue
      const oses = p.os ? [p.os] : p.enabled.filter((id) => id.startsWith('os-')).map((id) => id.slice(3)).filter((o) => PLATFORM_IDS.includes(o))
      for (const os of oses) {
        const at = platformRows.get(os) ?? new Set<DeviceRowId>()
        for (const r of deviceRowsOf(p)) if (healthRows.has(r)) at.add(r)
        platformRows.set(os, at)
      }
    }
  /* A health write keeps the registration answers, so the two groups never undo each other. */
  const keepRegistration = (d: SignInForm['device']) => {
    if (deviceFacts.registeredToPerson === undefined && deviceFacts.registeredCount === undefined) return d
    return withDevice({ ...deviceFactsOf(d), registeredToPerson: deviceFacts.registeredToPerson, registeredCount: deviceFacts.registeredCount })
  }
  /* Health profiles only, this policy's first, each with its platform. */
  const healthOptions: PickerOption[] = fingerprints
    .filter((p) => p.mode !== 'device')
    .sort((a, b) => Number(checks.kinds.health.has(b.id)) - Number(checks.kinds.health.has(a.id)))
    .map((p) => ({
      value: p.id,
      label: p.name,
      ...(p.os ? { meta: HEALTH_OSES.find((o) => o.id === p.os)?.label } : null),
      ...(checks.kinds.health.has(p.id) ? { pill: 'In this policy' } : null),
      icon: MonitorSmartphone,
    }))
  const trustedList = fingerprints.filter((p) => p.mode === 'device')

  /* Quick add from the zones this policy's rules name: what is inside them, an address or a place, each its own. */
  const policyZones = zones.filter((z) => checks.z.has(z.id))
  /* An address in or out (rollout `networkApart`): a range's address carries its range; out takes whatever address came
     from that entry, edited or not. */
  const toggleIp = (x: { address: string; entry: string }, on: boolean, addrs: readonly string[] = addrList, rs: Readonly<Record<string, string>> = ranges): [string[], Record<string, string>] => {
    const ranged = x.entry !== x.address
    if (!on) {
      const gone = addrs.filter((a) => a === x.address || rs[a] === x.entry)
      return [addrs.filter((a) => !gone.includes(a)), Object.fromEntries(Object.entries(rs).filter(([k]) => !gone.includes(k)))]
    }
    if (addrs.includes(x.address) || addrs.some((a) => rs[a] === x.entry)) return [[...addrs], { ...rs }]
    return [[...addrs, x.address], ranged ? { ...rs, [x.address]: x.entry } : { ...rs }]
  }
  const togglePlace = (place: FormPlace, on: boolean, list: readonly FormPlace[]): FormPlace[] => {
    const k = placeKey(place)
    const has = list.some((p) => placeKey(p) === k)
    if (on) return has ? [...list] : [...list, place]
    return list.filter((p) => placeKey(p) !== k)
  }
  const ipItems: (QuickItem & { patch: Partial<SignInForm>; address: string; entry: string })[] = policyZones
    .flatMap((z) =>
      z.ip.flatMap((entry) => {
        const address = isDenied(z, denyKey.net(entry)) ? null : addressInside(entry)
        if (!address) return []
        const patch: ZonePick['patch'] = { origin: null, address, addressSource: 'stated', place: { kind: 'from-address' } }
        return [{ key: `${z.id}:${entry}`, code: entry, icon: Network, meta: z.name, secIcon: zoneIconOf(z), patch, address, entry, on: MULTI ? addrList.includes(address) || (APART && addrList.some((a) => ranges[a] === entry)) : form.address === address }]
      }),
    )
        .map((x) => ({
          ...x,
          onAdd: () => {
            if (APART) return setNetwork(...toggleIp(x, !x.on), placeList)
            return MULTI ? setAddrs(addrList.includes(x.address) ? addrList.filter((v) => v !== x.address) : [...addrList, x.address]) : write(x.patch, 'address')
          },
          /* A range's own addresses, one by one, each tagged with the range (rollout `rangeAddresses`). */
          range:
            RANGE_LIST && APART && isIpv4Range(x.entry)
              ? (() => {
                  /* The whole range stands in one address; a single one picked takes its place, and back. */
                  const stand = wholeList.filter((w) => ranges[w] === x.entry)
                  const drop = (gone: readonly string[]) => Object.fromEntries(Object.entries(ranges).filter(([k]) => !gone.includes(k)))
                  return {
                    total: addressesIn(x.entry, 0).total,
                    has: (a: string) => addrList.includes(a) && !stand.includes(a),
                    toggle: (a: string) => {
                      const keep = addrList.filter((v) => !stand.includes(v))
                      const ws = wholeList.filter((w) => !stand.includes(w))
                      if (keep.includes(a)) setNetwork(keep.filter((v) => v !== a), drop([...stand, a]), placeList, ws)
                      else setNetwork([...keep, a], { ...drop(stand), [a]: x.entry }, placeList, ws)
                    },
                    whole: {
                      on: stand.length > 0,
                      toggle: () => {
                        const mine = addrList.filter((v) => ranges[v] === x.entry)
                        const keep = addrList.filter((v) => !mine.includes(v))
                        const ws = wholeList.filter((w) => !mine.includes(w))
                        if (stand.length > 0) return setNetwork(keep, drop(mine), placeList, ws)
                        const one = rangeStandIn(x.entry)
                        if (one && !keep.includes(one)) setNetwork([...keep, one], { ...drop(mine), [one]: x.entry }, placeList, [...ws, one])
                      },
                    },
                  }
                })()
              : undefined,
        }))
  type Facts = { country: string | null; state: string | null; city: string | null }
  const placeItems: (QuickItem & { patch: Partial<SignInForm> })[] = policyZones
    .flatMap((z) => {
      const l = z.location
      const country = l.countries.find((c) => !isDenied(z, denyKey.place('country', c))) ?? null
      const at = (f: Facts, label: string) => ({
        key: `${z.id}:${label}`,
        label,
        icon: MapPin,
        meta: z.name,
        secIcon: zoneIconOf(z),
        patch: { place: { kind: 'custom' as const, facts: { ...f, lat: null, lon: null, source: 'stated' as const } } },
        on: MULTI
          ? placeList.some((p) => placeKey(p) === placeKey({ kind: 'custom', facts: { ...f, lat: null, lon: null, source: 'stated' } }))
          : form.place.kind === 'custom' &&
          form.place.facts.city === f.city &&
          form.place.facts.state === f.state &&
          form.place.facts.country === f.country,
      })
      return [
        ...l.cities.filter((c) => !isDenied(z, denyKey.place('city', c))).map((c) => at({ country, state: null, city: c }, c)),
        ...l.states.filter((s) => !isDenied(z, denyKey.place('state', s))).map((s) => at({ country, state: s, city: null }, s)),
        ...l.countries.filter((c) => !isDenied(z, denyKey.place('country', c))).map((c) => at({ country: c, state: null, city: null }, c)),
      ]
    })
    .filter((x, i, all) => all.findIndex((y) => y.label === x.label) === i)
        .map((x) => ({
          ...x,
          onAdd: () => {
            if (!MULTI) return write(x.patch, 'address')
            if (APART) return setNetwork(addrList, ranges, togglePlace(x.patch.place as FormPlace, !x.on, placeList))
            const k = placeKey(x.patch.place)
            setPlaces(placeList.some((p) => placeKey(p) === k) ? placeList.filter((p) => placeKey(p) !== k) : [...placeList, x.patch.place])
          },
        }))
  /* A zone whole, in or out (rollout `networkApart`; owner, 10 Dec 2026: "what if I want to pick the whole zone"): all
     of its addresses and places in when any is missing, all out when all are in. One write. */
  const toggleZone = (name: string) => {
    const ips = ipItems.filter((x) => x.meta === name)
    const places = placeItems.filter((x) => x.meta === name)
    const allIn = [...ips, ...places].every((x) => x.on)
    let addrs: string[] = [...addrList]
    let rs: Record<string, string> = { ...ranges }
    let ws: string[] = [...wholeList]
    for (const x of ips) {
      if (x.range) {
        /* A range comes in whole with its zone, in place of any single address picked from it (owner, 10 Dec 2026: "if I
           select the whole zone everything inside it gets selected"), and goes out whole. */
        const mine = addrs.filter((a) => rs[a] === x.entry || a === x.address)
        addrs = addrs.filter((a) => !mine.includes(a))
        rs = Object.fromEntries(Object.entries(rs).filter(([k]) => !mine.includes(k)))
        ws = ws.filter((w) => !mine.includes(w))
        const one = allIn ? null : rangeStandIn(x.entry)
        if (one && !addrs.includes(one)) {
          addrs.push(one)
          rs[one] = x.entry
          ws.push(one)
        }
      } else [addrs, rs] = toggleIp(x, !allIn, addrs, rs)
    }
    let pl: FormPlace[] = [...placeList]
    for (const x of places) pl = togglePlace(x.patch.place as FormPlace, !allIn, pl)
    setNetwork(addrs, rs, pl, ws)
  }
  const healthProfiles = fingerprints.filter((p) => p.mode !== 'device' && checks.kinds.health.has(p.id))
  const fillHealth = (id: string) => {
    const p = fingerprints.find((x) => x.id === id)
    const at = p ? devicesTogether([p]) : null
    setPicked([id])
    setApart(false)
    return keepRegistration(at ? at.device : { kind: 'none' })
  }
  /* Several devices (rollout `multiDevice`): the form's device first, then the others, each with the profile it came
     from. A device with nothing stated is an empty first form, replaced by the first profile picked. */
  const devs: TestDevice[] = [{ from: form.deviceFrom, name: form.deviceName ?? 'Device 1', device: healthForm.device }, ...(form.alsoDevices ?? [])]
  const firstEmpty = healthForm.device.kind === 'none' || (healthForm.device.kind === 'custom' && deviceFacts.platform === undefined)
  const setDevs = (list: readonly TestDevice[]) => {
    const [first, ...rest] = list
    write({ device: keepRegistration(first?.device ?? { kind: 'none' }), deviceFrom: first?.from, deviceName: first?.name, alsoDevices: rest.length ? rest : undefined }, 'device')
  }
  const toggleProfile = (id: string) => {
    const p = fingerprints.find((x) => x.id === id)
    if (!p) return
    const at = devs.findIndex((d) => d.from === id)
    if (at >= 0) {
      const next = devs.filter((_, i) => i !== at)
      setOpenDev(Math.max(0, Math.min(openDev, next.length - 1)))
      return setDevs(next.length ? next : [{ name: 'Device 1', device: { kind: 'none' } }])
    }
    const d: TestDevice = { from: id, name: p.name, device: devicesTogether([p])?.device ?? { kind: 'none' } }
    const next = firstEmpty && devs.length === 1 ? [d] : [...devs, d]
    setOpenDev(next.length - 1)
    setDevs(next)
  }
  /* A health profile is one platform: the chip says the platform, with its logo, and the profile on hover. */
  const healthItems: QuickItem[] = healthProfiles.map((p) => {
    const brand = p.os ? CHECK_BRAND[`os-${p.os}`] : undefined
    return {
      key: p.id,
      label: p.name,
      sub: (p.os && HEALTH_OSES.find((o) => o.id === p.os)?.label) || undefined,
      mark: brand ? <BrandMark brand={brand} size={14} /> : undefined,
      icon: MonitorSmartphone,
      on: MULTI_DEV ? devs.some((d) => d.from === p.id) : picked[0] === p.id,
      onAdd: () => (MULTI_DEV ? toggleProfile(p.id) : write({ device: fillHealth(p.id) }, 'device')),
      body: MULTI_DEV ? <ProfileBody p={p} /> : undefined,
    }
  })
  const trustedProfiles = trustedList.filter((p) => checks.kinds.trusted.has(p.id))
  const registered = (d: SignInForm['device']) => withDevice({ ...deviceFactsOf(d), registeredToPerson: true, registeredCount: 1 })
  const trustedItems: QuickItem[] = trustedProfiles.map((p) => ({
    key: p.id,
    label: p.name,
    icon: Fingerprint,
    sub: 'Registered, one device',
    on: src.trusted === p.id,
    onAdd: () => {
      setSrc((s) => ({ ...s, trusted: p.id }))
      write({ device: registered(form.device) }, 'device')
    },
  }))

  /* Each group's own Reset (owner, 9 Dec 2026: "we can have reset button for each section"): its fields back to unstated,
     shown in the group's head once the group states something. */
  const resetBtn = (what: string, on: boolean, run: () => void) =>
    quick && on ? <IconButton icon={RotateCcw} label={`Reset ${what}`} size="sm" tone="ghost" onClick={run} /> : null
  const head = (reset: ReactNode, pick?: ReactNode) =>
    reset || pick ? (
      <span className="tcd__acts">
        {reset}
        {pick}
      </span>
    ) : undefined
  const networkSet = form.address !== '' || form.origin !== null || form.place.kind !== 'from-address'
  const resetNetwork = () => {
    setSrc((x) => ({ ...x, zone: null }))
    write({ origin: null, address: '', addressSource: 'typed', place: { kind: 'from-address' } }, 'address')
  }
  const healthSet = (form.alsoDevices?.length ?? 0) > 0 || (form.device.kind !== 'none' && (form.device.kind === 'preset' || deviceFacts.platform !== undefined))
  const resetHealth = () => {
    setPicked([])
    setOpenDev(0)
    write({ device: keepRegistration({ kind: 'none' }), deviceFrom: undefined, deviceName: undefined, alsoDevices: undefined }, 'device')
  }
  const trustedSet = deviceFacts.registeredToPerson !== undefined || deviceFacts.registeredCount !== undefined
  const resetTrusted = () => {
    setSrc((x) => ({ ...x, trusted: null }))
    write({ device: withDevice({ ...deviceFacts, registeredToPerson: undefined, registeredCount: undefined }) }, 'device')
  }
  const whenSet = form.date !== '' || form.time !== ''

  if (quick && shown === 'none')
    return (
      <div className="tcd tcd--quick">
        <EmptyState
          compact
          icon={ListPlus}
          title="No additional conditions"
          blurb={
            RUN_WITHOUT
              ? 'Add the network, device or time a sign-in comes from, to see how the rules treat it.'
              : 'Add the network, device or time a sign-in comes from, to see how the rules treat it. Without them, a test checks only the person and the application.'
          }
          action={
            /* One button (owner, 9 Dec 2026: "one… button… for add additional conditions"; then "add condition can be a
               simple button", the ring going to Test sign-in). Then "on click don't add the condition by default, add
               the empty state for each": it opens each part empty, to fill by hand or from its zones and profiles. */
            <Button variant="secondary" size="sm" icon={ListPlus} onClick={() => setShown('fetched')}>
              Add conditions
            </Button>
          }
        />
        {/* Owner, 9 Dec 2026: "this can be a little explained, and a note as a note". */}
        {FORM_NOTE ? null : RUN_WITHOUT ? (
          /* Owner, 10 Dec 2026: "add a note… the run is still possible, these are for a more defined answer". */
          <Note title="Run works without them" as="h4" className="tcd__note">
            A test needs only the person and the application. Conditions make the answer exact: without them, a rule that
            checks a network, device or time reads Can't tell. Each part opens empty, to fill by hand or from the zones
            and device profiles the rules use.
          </Note>
        ) : (
          <Note title="Add conditions" as="h4" className="tcd__note">
            Each part opens empty. Fill it by hand, or from the zones and device profiles the rules use.
          </Note>
        )}
      </div>
    )

  /* The groups' order in a fetch, so they come in one by one. */
  let order = 0
  const step = () => (quick && shown === 'fetched' && !reduce ? order++ : undefined)

  return (
    <FieldIconContext.Provider value={LABEL_ICONS}>
      <OptionIconContext.Provider value={OPTION_ICONS}>
        <div className={`tcd${quick ? ' tcd--quick' : ''}`}>
          {checks.network && (
            <Group
              icon={Globe}
              title="Network"
              step={step()}
              aside={head(
                resetBtn('network', networkSet, resetNetwork),
                quick && pulls && <SourcePick label="From zones" icon={Layers} items={[...ipItems, ...placeItems]} onSection={APART ? toggleZone : undefined} />,
              )}
            >
              {look === 'fill' && pulls &&
                sourcePick('zone', 'Zone', zones, checks.z, (id) => {
                  const z = zones.find((x) => x.id === id)
                  const pick = z && zonePick(z)
                  if (pick) write(pick.patch, 'address')
                })}
              {MULTI ? (
                <>
                  <Row id="tcd-ip" label="IP address" htmlFor="tcd-ip-input">
                    {APART ? (
                      <RangePills
                        id="tcd-ip-input"
                        list={addrList}
                        ranges={ranges}
                        placeOf={placeOfIp}
                        whole={wholeList}
                        onChange={(list, rs, ws) => {
                          byHand('zone')
                          setNetwork(list, rs, placeList, ws ?? wholeList)
                        }}
                      />
                    ) : (
                    <AddressPills
                      id="tcd-ip-input"
                      list={addrList}
                      onChange={(list) => {
                        byHand('zone')
                        setAddrs(list)
                      }}
                    />
                    )}
                  </Row>
                  <Row id="tcd-place" label="Location">
                    <PlacePills
                      list={placeList}
                      lookedUp={APART ? 'Add a location to test on its own' : addrList.length > 0 ? placeSummary({ ...form, place: { kind: 'from-address' } }, facts.facts) : 'From the IP address'}
                      onChange={(list) => {
                        byHand('zone')
                        if (APART) setNetwork(addrList, ranges, list)
                        else setPlaces(list)
                      }}
                    />
                  </Row>
                </>
              ) : (
              <>
              <AddressRow
                id="tcd-ip"
                form={form}
                error={addressIssue}
                onCommit={(v) => {
                  byHand('zone')
                  write(typedAddressPatch(v), 'address')
                }}
              />
              <PlaceRow
                id="tcd-place"
                form={form}
                facts={facts.facts}
                size="sm"
                /* Owner, 9 Dec 2026: "change the name and remove the info". */
                label={quick ? 'Location' : undefined}
                tip={quick ? '' : undefined}
                onPatch={(p) => {
                  byHand('zone')
                  write({ place: p.place }, 'address')
                }}
              />
              </>
              )}
            </Group>
          )}

          {/* Device health and Trusted device apart, nothing shared (owner, 9 Dec 2026: "separate the trusted device and
              device health options, with no connection… trusted device can hold its own settings and device holds its own").
              Health fills the device and its checks; trusted fills the registration answers; each keeps the other's. */}
          {checks.health && (
            <Group
              icon={MonitorSmartphone}
              title="Device health"
              step={step()}
              tip="A device health profile checks the device itself at each sign-in: its OS version, whether it is rooted or jailbroken, its screen lock and the other checks the profile holds. A device that fails a check does not match the rule, and the next rule is tried. A profile covers one platform."
              aside={head(
                resetBtn('device health', healthSet, resetHealth),
                quick && pulls && <SourcePick label="From profiles" icon={MonitorSmartphone} items={healthItems} />,
              )}
            >
              {look === 'fill' && pulls && (
                <Row label="Device health profile">
                  {/* One profile: each covers one platform, and a sign-in is on one device. */}
                  <Picker
                    label="Device health profile"
                    placeholder="Choose a device health profile"
                    searchable
                    width="fill"
                    size="sm"
                    noun="device health profiles"
                    value={picked[0] ?? null}
                    options={[CUSTOM_OPTION, ...healthOptions]}
                    onChange={(id) => {
                      setPicked([id])
                      if (id === CUSTOM) return
                      const p = fingerprints.find((x) => x.id === id)
                      const at = p ? devicesTogether([p]) : null
                      setApart(false)
                      write({ device: keepRegistration(at ? at.device : { kind: 'none' }) }, 'device')
                    }}
                  />
                </Row>
              )}
              {MULTI_DEV ? (
                <DeviceList
                  devs={devs}
                  open={openDev}
                  onOpen={setOpenDev}
                  form={form}
                  rows={healthRows}
                  platformRows={platformRows}
                  onChange={(next) => {
                    byHand()
                    setDevs(next)
                  }}
                />
              ) : (
              <DeviceRows
                  id="tcd-device"
                  form={healthForm}
                  rows={healthRows}
                  platformRows={platformRows}
                  size="sm"
                  alwaysOpen
                  platformFirst
                  /* The checks once there is a device to check: a profile filled it, or a platform or device was chosen (owner,
                     9 Dec 2026: "only show the rest when the user selects something from the parent"). */
                  detailsShown={!onlyRegistration && (form.device.kind === 'preset' || deviceFacts.platform !== undefined)}
                  toggle={['Show device checks', 'Hide device checks']}
                  onPatch={(p) => {
                    if (!p.device) return
                    byHand()
                    write({ device: keepRegistration(p.device) }, 'device')
                  }}
                />
              )}
            </Group>
          )}

          {checks.trusted && (
            <Group
              icon={Fingerprint}
              title="Trusted device"
              step={step()}
              aside={head(
                resetBtn('trusted device', trustedSet, resetTrusted),
                quick && pulls && <SourcePick label="From profiles" icon={Fingerprint} items={trustedItems} />,
              )}
              tip="A device is trusted once the person registers it. At each sign-in its signals, such as device type, OS, browser and IP (and hardware with the Device Agent), are compared with the registered device. What changed adds up by each signal's priority, and the score decides whether the sign-in goes through or is challenged."
            >
              {/* Only what these fields do; how trusted devices work is in the title's tip (owner, 9 Dec 2026: "move the
                  whole how it works into a tooltip and only keep the note that is relevant to this setting"). */}
              {/* Phase 1 has no profile to fill these, and the two labels say the rest: no note (owner, 11 Dec 2026). */}
              {(pulls || !NO_REG_NOTE) && (
                <Note title="Registration only" as="h4" className="tcd__note">
                  State whether the device is registered to this person and how many they have. A profile fills these as one of its
                  registered devices would.
                </Note>
              )}
              {look === 'fill' && pulls &&
                sourcePick('trusted', 'Trusted device profile', trustedList, checks.kinds.trusted, () =>
                  write({ device: withDevice({ ...deviceFacts, registeredToPerson: true, registeredCount: 1 }) }, 'device'),
                )}
              {TRUSTED_ROWS.filter((r) => r === 'registered' || read.device.has(r)).map((r) => (
                <Fragment key={r}>
                <DetailRow
                  row={r}
                  facts={deviceFacts}
                  size="sm"
                  onSet={(v) => {
                    byHand('trusted')
                    write({ device: withDevice(withDetail(deviceFacts, r, v)) }, 'device')
                  }}
                  onVersion={() => undefined}
                />
                </Fragment>
              ))}
            </Group>
          )}

          {read.rows.has('when') && (
            <Group
              icon={Clock}
              title="Sign-in time"
              step={step()}
              aside={head(resetBtn('sign-in time', whenSet, () => write({ date: '', time: '' }, 'when')))}
            >
              <Row label="When">
                <WhenControls form={form} size="sm" onPatch={(p) => write(p, 'when')} />
              </Row>
            </Group>
          )}

          {/* The policy's attributes by name; others in rows of their own, the attribute picked in the row (owner, 9 Dec
            2026: "in Add attribute add a row where the user selects the attribute, and can add more"). */}
          <Group icon={Tag} title="Attributes" step={step()}>
            {policyAttrs.map((k) => (
              <AttrRow
                key={k}
                id={`tcd-attr-${k}`}
                label={attrLabel(k)}
                value={form.attributes?.[k] ?? ''}
                placeholder="Enter a value"
                onCommit={(v) => write({ attributes: { ...form.attributes, [k]: v } }, 'device')}
              />
            ))}
            {rowsAdded.map((row) => (
              <div key={row.id} className="tcd__pair">
                <Picker
                  label="Attribute"
                  placeholder="Attribute"
                  searchable
                  size="sm"
                  width="fill"
                  noun="attributes"
                  value={row.key || null}
                  options={ATTR_KEYS.filter((k) => k === row.key || !keys.includes(k)).map((k) => ({ value: k, label: attrLabel(k), icon: Tag }))}
                  onChange={(k) => {
                    const rest = { ...form.attributes }
                    const was = row.key ? rest[row.key] : undefined
                    if (row.key) delete rest[row.key]
                    if (was) rest[k] = was
                    const next = rowsAdded.map((x) => (x.id === row.id ? { ...x, key: k } : x))
                    setRowsAdded(next)
                    write({ attributes: rest }, 'device', next.map((x) => x.key).filter(Boolean))
                  }}
                />
                <AttrValue
                  key={row.key}
                  label={row.key ? `${attrLabel(row.key)} value` : 'Value'}
                  disabled={!row.key}
                  value={row.key ? (form.attributes?.[row.key] ?? '') : ''}
                  onCommit={(v) => row.key && write({ attributes: { ...form.attributes, [row.key]: v } }, 'device')}
                />
                <button
                  type="button"
                  className="tcd__remove"
                  aria-label={row.key ? `Remove ${attrLabel(row.key)}` : 'Remove this row'}
                  title="Remove"
                  onClick={() => {
                    const rest = { ...form.attributes }
                    if (row.key) delete rest[row.key]
                    const next = rowsAdded.filter((x) => x.id !== row.id)
                    setRowsAdded(next)
                    write({ attributes: rest }, 'device', next.map((x) => x.key).filter(Boolean))
                  }}
                >
                  <X size={14} strokeWidth={2} aria-hidden />
                </button>
              </div>
            ))}
            {keys.length < ATTR_KEYS.length && (
              <div className="tcd__more">
                <Button variant="ghost" size="sm" icon={Plus} onClick={() => setRowsAdded((x) => [...x, { id: Date.now(), key: '' }])}>
                  Add attribute
                </Button>
              </div>
            )}
          </Group>
        </div>
      </OptionIconContext.Provider>
    </FieldIconContext.Provider>
  )
}

/* Device health's devices (rollout `multiDevice`; owner, 10 Dec 2026: "maybe we can have multiple forms for device
   health… think scalable"). One device is the form as it was, with Add device under it. Several are folds, one open at
   a time, each head its name and platform, each body its own checks; Remove on each. Run tests each with each network. */
function DeviceList({
  devs,
  open,
  onOpen,
  form,
  rows,
  platformRows,
  onChange,
}: {
  devs: readonly TestDevice[]
  open: number
  onOpen: (i: number) => void
  form: SignInForm
  rows: Set<DeviceRowId>
  platformRows?: ReadonlyMap<string, ReadonlySet<DeviceRowId>>
  onChange: (next: readonly TestDevice[]) => void
}) {
  const reduce = useReducedMotion()
  const shownOf = (d: TestDevice) => d.device.kind === 'preset' || (d.device.kind === 'custom' && deviceFactsOf(d.device).platform !== undefined)
  const set = (i: number, device: TestDevice['device']) => onChange(devs.map((d, k) => (k === i ? { ...d, device } : d)))
  const rowsOf = (d: TestDevice, i: number) => (
    <DeviceRows
      id={i === 0 ? 'tcd-device' : `tcd-device-${i}`}
      form={{ ...form, device: d.device }}
      rows={rows}
      platformRows={platformRows}
      size="sm"
      alwaysOpen
      platformFirst
      detailsShown={shownOf(d)}
      toggle={['Show device checks', 'Hide device checks']}
      onPatch={(p) => p.device && set(i, p.device)}
    />
  )
  const add = (
    <Button
      variant="ghost"
      size="sm"
      icon={Plus}
      onClick={() => {
        onOpen(devs.length)
        onChange([...devs, { name: `Device ${devs.length + 1}`, device: { kind: 'none' } }])
      }}
    >
      Add device
    </Button>
  )
  if (devs.length === 1)
    return (
      <>
        {rowsOf(devs[0], 0)}
        <div className="tcd__devadd">{add}</div>
      </>
    )
  return (
    <div className="tcd__devs">
      {devs.map((d, i) => {
        const on = open === i
        const os = d.device.kind === 'none' ? undefined : deviceFactsOf(d.device).platform
        const platform = d.device.kind === 'none' ? 'Nothing stated' : os ? HEALTH_OSES.find((o) => o.id === os)?.label ?? 'Stated' : 'Stated'
        const brand = os ? CHECK_BRAND[`os-${os}`] : undefined
        return (
          <section key={`${d.from ?? 'own'}-${i}`} className={`tcd__dev${on ? ' is-open' : ''}`}>
            <header className="tcd__devhead">
              <button type="button" className="tcd__devtoggle" aria-expanded={on} onClick={() => onOpen(on ? -1 : i)}>
                <ChevronRight className="tcd__devchev" size={14} strokeWidth={2} aria-hidden />
                <span className="tcd__devname">{d.name}</span>
                {/* The platform as a pill with its logo (owner, 10 Dec 2026: "add a logo here, or make this a pill"). */}
                <span className={`tcd__devmeta${os ? '' : ' is-unset'}`}>
                  {brand && <BrandMark brand={brand} size={12} />}
                  {platform}
                </span>
              </button>
              <IconButton
                icon={X}
                label={`Remove ${d.name}`}
                size="sm"
                tone="ghost"
                onClick={() => {
                  onOpen(Math.max(0, Math.min(open, devs.length - 2)))
                  onChange(devs.filter((_, k) => k !== i))
                }}
              />
            </header>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div
                  key="body"
                  className="tcd__devbody"
                  initial={reduce ? false : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: reduce ? 0 : 0.2, ease: 'easeOut' }}
                >
                  <div className="tcd__devinner">{rowsOf(d, i)}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        )
      })}
      <div className="tcd__devadd">{add}</div>
    </div>
  )
}
