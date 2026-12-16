import { Fragment, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
/* Design only (rollout `tryIfConditions`): Test sign-in's If part narrows the attribute menu and adds pills over a value
   list through this host; absent, as on every rule, nothing changes. */
import { ConditionHostContext } from './sign-in-tests/try-if-host'
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Ban,
  Check,
  ChevronDown,
  CircleCheck,
  CircleX,
  Equal,
  EqualNot,
  Fingerprint,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarX,
  FileText,
  Globe,
  Hourglass,
  Laptop,
  Layers,
  ListX,
  type LucideIcon,
  MapPin,
  MapPinCheck,
  MapPinX,
  MonitorSmartphone,
  Network,
  Plug,
  Search,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  TextSearch,
  UnfoldHorizontal,
  UserRound,
  Users,
  Webhook,
  X,
} from 'lucide-react'

/* What an operator does, as its own glyph (owner, 22 Sep 2026: "add different
   icons for different use cases" — it was three marks for nine operators, a
   tick for every assertion and a ban for every negation, so "is", "contains"
   and "above" looked like one choice). Each operator has a mark of its own,
   and a negation is its assertion's mark crossed out where the set has one
   (= and ≠, pin and crossed pin, shield and crossed shield), so the pair still
   reads as a pair.

   An operator missing from the map falls back to the old three-way reading,
   with `includes('not')` — the same substring test the evaluator uses, so the
   glyph and the decision cannot disagree about which operator is a negation. */
const OPERATOR_ICON: Record<string, LucideIcon> = {
  is: Equal,
  'is not': EqualNot,
  contains: TextSearch,
  above: ArrowUp,
  below: ArrowDown,
  between: ArrowLeftRight,
  'not between': UnfoldHorizontal,
  'in zone': MapPinCheck,
  'not in zone': MapPinX,
  matches: ShieldCheck,
  'does not match': ShieldX,
  'returns true': CircleCheck,
  'returns false': CircleX,
  in: Equal,
  'not in': EqualNot,
  /* Sign-in time (schedule.ts): inside the week or outside it. */
  within: CalendarCheck,
  outside: CalendarX,
}
const operatorIcon = (o: string): LucideIcon =>
  OPERATOR_ICON[o] ?? (o.includes('not') ? Ban : o === 'between' ? ArrowLeftRight : CircleCheck)

/* A colour for the glyph in the inspector's operator dropdown (owner, 22 Sep
   2026: "I need color in each icon"): a negation red, a comparison against a
   number or a window blue, every other assertion green. "returns false" is the
   hook's negative answer without the word "not" in it, so it is named (owner,
   the same day: "why are both the same colour?"). */
const operatorTone = (o: string): string =>
  o.includes('not') || o === 'returns false' || o === 'outside'
    ? 'negative'
    : o === 'between' || o === 'above' || o === 'below' || o === 'within'
      ? 'info'
      : 'positive'

import { Button } from '../kit'
import { FOCUSABLE, appRoot } from '../dialog-chrome'
import { EmptyState, NoMatches } from '../empty'
import { modeLabel } from '../fingerprint'
import { conditionIcon, conditionTone, profileKindIcon, profileModeIcon } from './board/tones'
import { usePostBoard } from './board/post-board'
import { Picker } from '../picker'
import { useBrand, type BrandStore } from '../store'
import type { NameLookup } from './predicate-prose'
import {
  TIMEZONES,
  ZONE_SCOPE_LABEL,
  zoneScopeOf,
  WHEN_CONDITIONS,
  conditionType,
  typeLabel,
  whenConditionsFor,
  ipSectionEmpty,
  locationEmpty,
  type Condition,
  type ConditionType,
  type Zone,
  type ZoneScope,
  attrLabel,
} from '../data'
import { SIGN_IN_TIME, scheduleSummary } from '../schedule'
import { PROFILE_RISK, RISK_LEVELS, RISK_PICK, riskOf, riskWords, sharedRisk, type RiskLevel } from '../risk-level'
import { shows } from '../rollout'

/* One zone or one device profile per condition (rollout `singleLibraryPick`), except where `libraryEquals` shows: its
   30 Nov ruling reverses that for zones and Device health, and picks a Trusted device alone row by row. */
const SINGLE_LIBRARY_PICK: boolean = shows('singleLibraryPick') && !LIBRARY_EQUALS
/* External hook and ML risk score are left out of the menu for now (rollout `hideHookAndMl`; owner, 28 Nov 2026:
   "hide these two as of now"). A rule that already holds one still reads and runs. */
const HIDE_HOOK_AND_ML: boolean = shows('hideHookAndMl')
/* Every field of a condition row at 14px (rollout `conditionType14`). */
const EVEN_TYPE: boolean = shows('conditionType14')
const OP_EQUALS: boolean = shows('opEquals')
/* The one custom attribute, named for what it is (rollout `customAttrPlain`; owner, 2 Dec 2026). */
const CUSTOM_ATTR_PLAIN: boolean = shows('customAttrPlain')
const CUSTOM_ATTR_NAME = 'Custom attribute'
import { SchedulePicker } from './schedule-picker'
import { HEALTH_COMPLIANT, LIBRARY_EQUALS, equalsKind, fixedEquals, healthWord, opWord, pickMixed } from './library-equals'
import { CONDITION_TRIM, PROFILE_KIND, PROFILE_KINDS, profileKindLabel, profileKindOf, trimKeys, trimOffers, type ProfileKind } from '../condition-trim'

import './condition-popover.css'

/* -----------------------------------------------------------------------------
   A condition: one pill, three parts, three menus.

   The pill reads as the sentence — `Group Membership · in · Finance` — and each
   of the three parts is its own hit target opening its own menu. Jira's filter
   chip is the reference, and this is the half of it that matters: pressing the
   operator gives you the operators, pressing the values gives you the values,
   and neither makes you walk past the other.

   It was one panel holding all three stacked, which is the version you reach
   for when you think of a condition as a form. It is not a form, it is a
   sentence, and a sentence is edited a word at a time: somebody changing `in`
   to `not in` had to open a panel containing the attribute they did not want to
   change and a list of groups they did not want to change, and find the middle
   row of it.

   Three menus also make the FIRST pass progressive, which one panel could not.
   A new condition has nothing in it, so choosing the attribute opens the
   operators and choosing an operator opens the values — the order they depend
   on each other in, one decision at a time, without the next two sitting there
   waiting on a choice that has not been made.

   Only one is ever open. The three sit on one line and drop into the same space
   below it, so two at once would be two panels fighting over one anchor.

   The positioning is `Picker`'s, deliberately — portalled to `document.body`
   and `position: fixed`, this codebase's proven un-clippable pattern: flip only
   when the near side genuinely lacks room, clamp horizontally, follow scroll
   with `capture: true` so a nested scroller moves it too, cap the height to the
   room there is, and stay hidden until measured so nothing is ever seen at 0,0.
   The inspector body IS a nested scroller, so none of that is theoretical.
   -------------------------------------------------------------------------- */

const GAP = 6
const MARGIN = 8
/** The least room under a field a dropdown will open into before it flips. */
const MENU_MIN = 200

export interface ValueOption {
  value: string
  label: string
  /** A second line — "1,240 people", "IP networks only", "Corporate managed". */
  meta?: string
  /** A third, quieter line: what this option would actually match on. */
  note?: string
  icon?: LucideIcon
  /* Which family this belongs to, for the tint on its mark.

     Only the attribute list sets it, and only the attribute list has families:
     an operator list is four words about one attribute and a value list is one
     library. Optional rather than required for that reason — a tint on a list
     where everything is the same family is a colour that distinguishes
     nothing. */
  tone?: string
  /* The family a row belongs to, drawn as a pill under its name — the way a
     Jira field list says "Select list" under each field (owner, 9 Oct 2026).
     Only the attribute menu sets it. `tone` colours the pill's mark, per
     family, so every "User attribute" pill is the same pill. */
  kind?: { label: string; icon: LucideIcon; tone: string }
  /** Said on hover and matched by the search, not drawn. */
  tip?: string
  /** Picked alone in a list whose other rows are ticked: a Trusted device among Device health profiles (library-equals.ts). */
  single?: boolean
  /* Shown, and not choosable.

     Only one thing uses it today — the ML risk row, which is listed so the
     risk section reads as a section that is going to grow. `disabled` on the
     button rather than `aria-disabled`: there is no explanation to announce on
     press and nothing happens if you try, so the control that is dead is dead
     to the keyboard too. */
  disabled?: boolean
}

/* The two halves of a zone.

   A zone is an AND of a network section and a geographic section, and until
   this existed a rule could only ask about the conjunction. "Both" is first
   because it is what the zone already means — narrowing is the deliberate act,
   so it is the one you have to choose. `undefined` on the model is `both` here;
   see `Condition.scope`. */
const SCOPES: { id: 'both' | ZoneScope; icon: LucideIcon; hint: string }[] = [
  { id: 'both', icon: Layers, hint: 'The zone as written — the address AND the place must both match.' },
  { id: 'ip', icon: Network, hint: 'Only where the request comes from on the network. Ignores the zone’s countries and cities.' },
  { id: 'location', icon: MapPin, hint: 'Only where the request comes from on the map. Ignores the zone’s addresses and ASNs.' },
]

/** Which half or halves a zone actually constrains. Derived, never stored. */
export function zoneShape(z: Zone): string {
  const net = !ipSectionEmpty(z)
  const loc = !locationEmpty(z.location)
  if (net && loc) return 'IP networks and locations'
  if (net) return 'IP networks only'
  if (loc) return 'Locations only'
  return 'Constrains nothing — this zone matches everything'
}

/* What the pill says for its values: one name, or one name and a count.

   Never a run of names. "Finance, Engineering, Contractors" in a 200px segment
   elides to "Finance, Engi…", which reads as a truncated single value rather
   than as three. "Finance +2" is the same information and cannot be misread. */
export function summarise(names: string[], placeholder: string): string {
  if (names.length === 0) return placeholder
  if (names.length === 1) return names[0]
  return `${names[0]} +${names.length - 1}`
}

/* The same summary, split so the COUNT survives truncation.

   `summarise` returns one string, and one string ellipsizes as one string: a
   field holding `Phones and tablets with a screen lock +2` in 190px came out as
   `Phones and tablets wi…`, which loses the only part a reader cannot
   reconstruct. A clipped name is still recognisably that name; a missing `+2`
   is a rule that looks like it names one thing.

   So the lead elides and the count does not — see `.cp__fldmore`. */
export function summariseParts(names: string[], placeholder: string): { lead: string; more: number } {
  if (names.length === 0) return { lead: placeholder, more: 0 }
  return { lead: names[0], more: names.length - 1 }
}

/* Every value, spoken. `or`, because the evaluator is `vals.some(…)` — see the
   argument on `conditionSentence` in predicate-prose.ts, which this follows so
   the field and the prose read a condition the same way. */
function spoken(ns: string[]): string {
  if (ns.length === 0) return ''
  if (ns.length <= 2) return ns.join(' or ')
  return `${ns.slice(0, -1).join(', ')} or ${ns[ns.length - 1]}`
}

/* How many chips fit on one line, and how many are left over.

   Measured from the DOM rather than derived from React state, and that is not a
   preference. The panel's width is written straight to a custom property during
   a grip drag — `--bb-insp`, set on the shell, committed to state only when the
   pointer comes up — and the panel's grid track is `min(var(--bb-insp), 46%)`,
   so a WINDOW resize moves this field too. Both of those change the row's width
   with no render in between, which a width-derived count would sleep through:
   the chips would freeze mid-drag and snap once on release, and never react to
   the window at all.

   The measurement comes off a RULER — a copy of the full chip list, out of flow
   and invisible, that is never cut. Measuring the visible row instead would
   read the widths of whatever survived the last cut, so the row could shrink
   and never grow back.

   It cannot loop. The row is `flex: 1` inside a fixed-width button with
   `min-width: 0`, so its own box is a function of the panel and not of what is
   in it — hiding a chip physically cannot re-fire the observer that hid it. The
   ruler is absolutely positioned and contributes nothing to that box either.

   `offsetWidth`, not `getBoundingClientRect()`: the panel is never scaled today,
   but the canvas beside it is, and the unscaled read is the one that stays
   correct if this is ever drawn on the world. */
function useFitCount(row: RefObject<HTMLElement | null>, ruler: RefObject<HTMLElement | null>, n: number, key: string) {
  const [shown, setShown] = useState(n)
  useLayoutEffect(() => {
    const el = row.current
    const rl = ruler.current
    if (!el || !rl) return
    const fit = () => {
      const room = el.clientWidth
      const kids = [...rl.children] as HTMLElement[]
      /* The last child of the ruler is the counter at its widest plausible
         value. Reserving the CURRENT counter's width instead would let dropping
         a chip widen `+9` to `+10` and re-overflow the row just fitted. */
      const more = kids.length ? kids[kids.length - 1].offsetWidth + CHIP_GAP : 0
      const ws = kids.slice(0, -1).map((c) => c.offsetWidth)
      if (!room || ws.length === 0) return
      let used = 0
      let k = 0
      for (let i = 0; i < ws.length; i++) {
        const w = ws[i] + (i ? CHIP_GAP : 0)
        if (used + w + (i < ws.length - 1 ? more : 0) > room) break
        used += w
        k++
      }
      /* At least one, always. A field showing `+3` and no name says less than
         the text it replaced; the one chip ellipsizes inside itself instead. */
      const next = Math.max(1, k)
      setShown((p) => (p === next ? p : next))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    /* A webfont swapping in widens every chip inside a box whose own size never
       changes, so the observer would never hear about it. */
    void document.fonts?.ready.then(fit).catch(() => {})
    return () => ro.disconnect()
  }, [row, ruler, n, key])
  return Math.min(shown, n)
}

/** The gap between two chips, and it has to agree with `.cp__vchips`. */
const CHIP_GAP = 4

function ValueChips({ names, keys }: { names: string[]; keys: string[] }) {
  const row = useRef<HTMLSpanElement | null>(null)
  const ruler = useRef<HTMLSpanElement | null>(null)
  const shown = useFitCount(row, ruler, names.length, keys.join('\u0000'))
  const rest = names.length - shown
  /* Keyed by the VALUE, not by the name. Two groups can be called the same
     thing, and the id is what the row is actually about. */
  const chip = (i: number) => (
    <i className="cp__vchip" key={keys[i] ?? i} title={names[i]}>
      <span>{names[i]}</span>
    </i>
  )
  return (
    <span className="cp__vchips" ref={row}>
      {names.slice(0, shown).map((_, i) => chip(i))}
      {rest > 0 && <i className="cp__vchip is-more">+{rest}</i>}
      {/* The ruler. Never cut, never seen, never in flow — it is the only place
          a whole chip's width can be read once the row is showing fewer than it
          holds. `+99` stands in for the counter at its widest. */}
      <span className="cp__vruler" ref={ruler} aria-hidden>
        {names.map((_, i) => chip(i))}
        <i className="cp__vchip is-more">+99</i>
      </span>
    </span>
  )
}

/** Which of the three menus is open. Never two: they share one anchor line. */
type Part = 'what' | 'op' | 'val'

export function ConditionPopover({
  c,
  summary,
  options,
  names,
  single,
  profileKind,
  unset,
  onRetype,
  onOperator,
  onValues,
  onScope,
  onKey,
  onTz,
  onRisk,
  onRemove,
  footer,
  onFooter,
  autoOpen,
  stacked,
  noOp,
  valueSlot,
}: {
  /** Device profile's risk level (risk-level.ts, rollout `profileRisk`); undefined is any risk. */
  onRisk?: (profileId: string, r: RiskLevel | undefined) => void
  c: Condition
  /** The chosen values, summarised for the pill's third segment. */
  summary: string
  /** The pickable values, when the kind has any. Empty for text/time/range. */
  options: ValueOption[]
  /** Resolved names of the chosen values, for the accessible name. */
  names: string[]
  /** Hooks hold exactly one — `diagnostics` reads `values[0]` for them. */
  single?: boolean
  /** Which kind of Device profile condition this is (condition-trim.ts): it names the row and the menu row it came from. */
  profileKind?: ProfileKind
  unset: boolean
  onRetype: (typeId: string) => void
  onOperator: (op: string) => void
  onValues: (v: string[]) => void
  onScope: (zoneId: string, s: 'both' | ZoneScope) => void
  /** Which attribute — `user-attr` and `custom-attr` only. */
  onKey: (k: string) => void
  /** Which timezone the window is read in — `time` only. `''` is the tenant's. */
  onTz: (tz: string) => void
  onRemove: () => void
  footer?: string
  onFooter?: () => void
  /** A row that was just added: start it at the first UNANSWERED decision. */
  autoOpen?: boolean
  /* One condition as three stacked full-width rows rather than one pill.

     The pill is right where there is room for a sentence: `Device profile ·
     matches · Corporate managed` reads left to right and takes one line. The
     inspector is 400px, and at that width three segments share the space by
     truncating the one that carries the answer — a zone condition naming two
     zones came out as `Office Netw…`, which is the part you were reading.

     Stacked, every control gets the full width and none of them truncate. It
     costs three lines per condition instead of one, and that is the trade: the
     panel scrolls, and nothing in it is unreadable. The trail builder is wide
     and keeps the pill.

     One component either way. The menus, the value sources, the summary and
     every keyboard path are shared — what differs is how the three triggers are
     arranged, which is the only thing that should differ. */
  stacked?: boolean
  /** No operator cell: the attribute, then its values (Test sign-in's Additional conditions, rollout `tryCondRows`). */
  noOp?: boolean
  /** Drawn in the value cell in place of the type's own (Test sign-in's Sign-in time: a date and a time). */
  valueSlot?: ReactNode
}) {
  const t = conditionType(c.typeId)
  /* On a post sign-in policy an attribute is called by its post sign-in name
     ("Event hours"), and its If offers that type's attributes (post-board.ts). */
  const post = usePostBoard().on
  const tLabel = typeLabel(t, post)
  /* An attribute condition is named by its attribute — "Email", not "User
     attribute" — and the menu row it came from is `typeId:key`. */
  const keyed = !!t.keys?.length && !!c.key
  /* A Device profile condition is named by its kind, "Device health" or "Trusted device", and its menu row is
     `fingerprint:<kind>` (condition-trim.ts). */
  const pickedWhat = keyed ? `${c.typeId}:${c.key}` : profileKind ? `${c.typeId}:${profileKind}` : c.typeId
  const whatLabel = keyed ? (CUSTOM_ATTR_PLAIN && c.typeId === 'custom-attr' ? CUSTOM_ATTR_NAME : attrLabel(c.key!)) : (profileKindLabel(profileKind) ?? tLabel)
  /* `'op'`, not `'what'`.

     A row is only ever added by choosing an attribute in the catalogue dialog —
     that is the whole content of that dialog — so a fresh condition arrives
     with its attribute already decided. Opening the attribute menu on top of it
     asked the same question twice, and answered by the same dialog the person
     had just closed.

     The first UNANSWERED decision is the operator, so that is where it lands,
     and picking one carries on to the values. Nothing else opens by itself:
     this is the one moment the next step is certain. */
  /* An operator with nothing to choose ("=" for a zone or a profile, library-equals.ts; or a profile's "is",
     rollout `profileRisk`) is drawn as text, so a fresh row starts at its values instead. */
  /* Device health's operator is Compliant · Not compliant, a dropdown (rollout `healthCompliantOp`). */
  const healthOp = HEALTH_COMPLIANT && profileKind === 'health'
  const opText = (typeId: string, op: string) => (healthOp && typeId === 'fingerprint' ? healthWord(op) : opWord(typeId, op))
  const fixedOp = (typeId: string, op: string) =>
    !(healthOp && typeId === 'fingerprint') &&
    (fixedEquals(typeId, op) || (!LIBRARY_EQUALS && PROFILE_RISK && conditionType(typeId).valueKind === 'fingerprint' && op === 'matches'))
  const [open, setOpen] = useState<Part | null>(autoOpen ? (noOp || fixedOp(c.typeId, c.operator) ? 'val' : 'op') : null)
  const values = c.values.filter(Boolean)
  const rowRef = useRef<HTMLDivElement | null>(null)

  const whatRef = useRef<HTMLButtonElement | null>(null)
  const opRef = useRef<HTMLButtonElement | null>(null)
  const valRef = useRef<HTMLButtonElement | null>(null)
  const anchorFor: Record<Part, RefObject<HTMLButtonElement | null>> = { what: whatRef, op: opRef, val: valRef }

  /* A row picked alone among ticked rows (a Trusted device among Device health profiles, library-equals.ts). */
  const alone = (v: string) => !!options.find((o) => o.value === v)?.single
  const toggle = (v: string) =>
    onValues(
      single
        ? [v]
        : options.some((o) => o.single)
          ? pickMixed(values, v, alone)
          : values.includes(v)
            ? values.filter((x) => x !== v)
            : [...values, v],
    )

  /* A pick that finishes the value (a one-value kind) closes the dropdown and
     puts focus back on the value field, as Escape does — a bare close left it
     on the page. */
  const close = useCallback(() => {
    setOpen(null)
    valRef.current?.focus()
  }, [])

  /* Every value, joined the way the evaluator reads them.

     `or`, never commas alone: a condition holds when ANY of its values match —
     the evaluator is `vals.some(…)` — and a comma-separated list reads as a
     conjunction. The argument is written out in full on `conditionSentence`.

     And EVERY name, where this said the first one and a count. The field draws
     as many chips as its width allows and hides the remainder behind a `+N`, so
     a label that stopped at the first name would leave a screen-reader user
     knowing strictly less than the chips already say to everybody else — and
     what the label announces would depend on how wide the panel happened to be,
     which is not a thing an accessible name may depend on. */
  /* Sign-in time is one answer however many days it holds, and its summary already says all of it (schedule.ts). */
  const scheduled = t.valueKind === 'schedule'
  const valueLabel = `Change what ${tLabel} is compared against. Currently ${
    scheduled ? summary : unset && !names.length ? 'nothing chosen' : spoken(names.length ? names : values) || summary
  }.`

  /* The same summary the pill prints, split so the count can outlive the
     truncation — see `summariseParts`. */
  const summaryParts = scheduled ? { lead: summary, more: 0 } : summariseParts(names.length ? names : values.filter(Boolean), summary)

  /* Which half of a zone, when it is narrower than the zone as written. Absent
     for "both", because that is what the zone means already. */
  /* Only when narrowed: "Both" is the zone as written, and says nothing a chip
     needs to repeat. "IP only" rather than the menu's bare "IP" — on a chip it
     stands alone, and "only" is what says it is a narrowing. */
  /* Per zone since 22 Sep 2026: a tag only when every named zone asks the same
     narrowed half. Different halves are said in the menu, zone by zone, and on
     the card beside each name. */
  const halves = t.valueKind === 'zone' ? values.filter(Boolean).map((v) => zoneScopeOf(c, v)) : []
  const shared = halves.length > 0 && halves.every((h) => h === halves[0]) ? halves[0] : 'both'
  const scopeTag =
    shared !== 'both' ? (
      <i className="cp__scopetag">{shared === 'ip' ? 'IP only' : 'Location only'}</i>
    ) : PROFILE_RISK && t.valueKind === 'fingerprint' && sharedRisk(c) ? (
      /* The risk level every chosen profile shares, beside them on the field (rollout `profileRisk`). Levels that differ
         are said profile by profile, in the menu and on the card. */
      <i className={`cp__scopetag cp__risktag is-${sharedRisk(c)}`}>{riskWords(sharedRisk(c)!)}</i>
    ) : null

  /* A window and a threshold are TYPED, not chosen from a list, and stacked
     there is room to type them where they belong. The pill has to send them to
     a popover — three segments on one line cannot hold two time inputs — so
     this is the one behaviour the two arrangements do differently, and it is
     the arrangement with room doing less work rather than more. */
  const typedValue =
    valueSlot !== undefined ? (
      <div className="cp__inline">{valueSlot}</div>
    ) : t.valueKind === 'time' ? (
      <div className="cp__inline">
        <input
          type="time"
          className="cp__fldinput"
          aria-label={`${tLabel} from`}
          value={c.values[0] ?? '09:00'}
          onChange={(e) => onValues([e.target.value, c.values[1] ?? '17:00'])}
        />
        <span className="cp__to">to</span>
        <input
          type="time"
          className="cp__fldinput"
          aria-label={`${tLabel} to`}
          value={c.values[1] ?? '17:00'}
          onChange={(e) => onValues([c.values[0] ?? '09:00', e.target.value])}
        />
      </div>
    ) : t.valueKind === 'range' ? (
      <div className="cp__inline">
        <input
          type="number"
          className="cp__fldinput is-num"
          aria-label={tLabel}
          placeholder="0"
          value={values[0] ?? ''}
          onChange={(e) => onValues([e.target.value])}
        />
        <span className="cp__unit">score</span>
      </div>
    ) : t.valueKind === 'number' ? (
      /* A post sign-in number, with what it counts after it: "8 hours". */
      <div className="cp__inline">
        <input
          type="number"
          className="cp__fldinput is-num"
          aria-label={tLabel}
          min={0}
          placeholder="0"
          value={values[0] ?? ''}
          onChange={(e) => onValues(e.target.value === '' ? [] : [e.target.value])}
        />
        {t.unit && <span className="cp__unit">{t.unit}</span>}
      </div>
    ) : t.valueKind === 'text' ? (
      <input
        className="cp__fldinput is-text"
        aria-label={`What ${c.key || tLabel} is compared against`}
        placeholder="Value…"
        value={values[0] ?? ''}
        onChange={(e) => onValues([e.target.value])}
      />
    ) : null

  /* The subject, when the type does not fix it.

     "User attribute is FTE" is not a question until it says WHICH attribute, so
     the row goes ABOVE the operator — it is the other half of the noun, not a
     setting on the comparison. A known field is a list and cannot be
     misspelled; a tenant's own is typed, because a list cannot hold a key this
     product has never heard of. */
  /* The attribute is chosen in the menu itself now; a key row is only left
     for an older condition that never named one. */
  const keyRow =
    t.valueKind !== 'text' || keyed ? null : t.keys?.length ? (
      <Picker
        label="Which attribute"
        width="fill"
        prefix="Attribute"
        value={c.key ?? ''}
        placeholder="Choose an attribute…"
        options={t.keys.map((k) => ({ value: k, label: k }))}
        onChange={onKey}
      />
    ) : (
      <input
        className="cp__fldinput is-text"
        aria-label="Which attribute"
        placeholder="Attribute name…"
        value={c.key ?? ''}
        onChange={(e) => onKey(e.target.value)}
      />
    )

  /* The zone the window is read in, under the window.

     Below rather than above, because it narrows an answer already given: the
     hours are the decision and the timezone is what they are measured against.
     "Tenant timezone" is the empty value and the default, which is what every
     window meant before this control existed. */
  const tzRow =
    t.valueKind !== 'time' ? null : (
      <Picker
        label="Timezone"
        width="fill"
        prefix="Timezone"
        value={c.tz ?? ''}
        summary={c.tz || 'Tenant timezone'}
        options={[{ value: '', label: 'Tenant timezone' }, ...TIMEZONES.map((z) => ({ value: z, label: z }))]}
        onChange={onTz}
      />
    )

  /* A typed value has no menu to open, so the forward step from the operator
     lands IN it: the first input of the row takes the focus the operator
     menu had. Without this, picking an operator for a time window closed the
     menu and dropped focus on the page. */
  const typedNext = stacked && open === 'val' && typedValue !== null
  useEffect(() => {
    if (!typedNext) return
    setOpen(null)
    rowRef.current?.querySelector<HTMLInputElement>('.cp__stackrow input')?.focus()
  }, [typedNext])

  const triggers = stacked ? (
    /* The frame, and its remove BESIDE it rather than inside it (owner, 22 Sep
       2026: "the cross should always be visible — a dedicated button, not merged
       inside the condition container; that fixes the space issue as well"). It
       was a hover-only × in the frame's last 44px, which the value field had to
       give up on every row whether the × was showing or not. */
    <div className="cp__stackline">
    {/* Three rows, top to bottom, in the order they depend on each other:
       what is checked, how it is compared, what it is compared against. */}
    <div ref={rowRef} className={`cp__stack${EVEN_TYPE ? ' is-even' : ''} ${unset ? 'is-unset' : ''}`}>
      {/* All three on ONE line: what is checked, how, and against what.

          This has been two shapes and both were wrong for the panel. Three
          full-width rows made one condition into three stacked boxes, so four
          conditions drew twelve rectangles with nothing saying which three
          belonged together. Putting the attribute on its own line above the
          other two fixed the counting and broke the alignment: the operator and
          value lined up down the column while the attribute did not, so a list
          of conditions had two left edges and no grid.

          One row is the sentence — "Network zone · in zone · Office egress" —
          and it is the only arrangement in which four conditions have four
          identical shapes. The widths are proportional rather than equal: the
          attribute and the value are names and take the room, the operator is a
          closed set of two or three words and takes what it needs. */}
      <div className="cp__stackrow">
        <Field
          ref={whatRef}
          kind="what"
          icon={profileKindIcon(profileKind) ?? conditionIcon(t.id, t.group)}
          tone={conditionTone(t.id, t.group)}
          open={open === 'what'}
          label={`Change what is checked. Currently ${whatLabel}.`}
          onOpen={() => setOpen((o) => (o === 'what' ? null : 'what'))}
        >
          {whatLabel}
        </Field>

        {/* Device profile reads "is", with nothing to pick (rollout `profileRisk`). A rule stored with "does not match"
            keeps its dropdown, so it can be put right. */}
        {/* A zone or a profile reads "=" with nothing to pick (library-equals.ts); a stored negation reads "≠" and keeps
            its dropdown. */}
        {noOp ? null : fixedOp(c.typeId, c.operator) ? (
          <span className="cp__fld is-op is-idle is-fixed">
            {/* One word (owner, 3 Dec 2026: "simplify the text and call it equals straight"), rollout `opEquals`. */}
            {OP_EQUALS ? (
              <span className="cp__opeq">
                <Equal size={14} strokeWidth={2.2} aria-hidden />
                Equals
              </span>
            ) : LIBRARY_EQUALS ? (
              '='
            ) : (
              'is'
            )}
            {/* The cell is wide and held one character (owner, 1 Dec 2026: "add text here as well, utilize the space"):
                the words say whether the values are any of several, or the one. */}
            {LIBRARY_EQUALS && !OP_EQUALS && <span className="cp__opword">{single ? 'is' : 'is any of'}</span>}
          </span>
        ) : (
          <Field
            ref={opRef}
            kind="op"
            open={open === 'op'}
            label={`Change how ${tLabel} is compared. Currently ${c.operator}.`}
            onOpen={() => setOpen((o) => (o === 'op' ? null : 'op'))}
          >
            {opText(c.typeId, c.operator)}
          </Field>
        )}

        {typedValue ?? (
          <Field
            ref={valRef}
            kind="val"
            open={open === 'val'}
            unset={unset}
            label={valueLabel}
            onOpen={() => setOpen((o) => (o === 'val' ? null : 'val'))}
          >
            <span className="cp__fldlead">{summaryParts.lead}</span>
            {summaryParts.more > 0 && <i className="cp__fldmore">+{summaryParts.more}</i>}
            {scopeTag}
          </Field>
        )}

      </div>

      {/* The two conditions that need a second line get one: an attribute's key
          and a time window's zone. Both are qualifiers on the row above rather
          than parts of the sentence, so they sit under it at full width. */}
      {keyRow}
      {tzRow}
    </div>
    <button type="button" className="cp__del is-solo" aria-label={`Remove ${tLabel}`} title="Remove" onClick={onRemove}>
      <X size={18} strokeWidth={1.9} />
    </button>
    </div>
  ) : (
    <span className="cp__pill">
      <Seg
        ref={whatRef}
        kind="what"
        open={open === 'what'}
        label={`Change what is checked. Currently ${whatLabel}.`}
        onOpen={() => setOpen((o) => (o === 'what' ? null : 'what'))}
      >
        {whatLabel}
      </Seg>

      {!healthOp && fixedEquals(c.typeId, c.operator) ? (
        <span className="cp__seg is-op">
          <span className="cp__seg__text">=</span>
        </span>
      ) : (
        <Seg
          ref={opRef}
          kind="op"
          open={open === 'op'}
          label={`Change how ${tLabel} is compared. Currently ${c.operator}.`}
          onOpen={() => setOpen((o) => (o === 'op' ? null : 'op'))}
        >
          {opText(c.typeId, c.operator)}
        </Seg>
      )}

      <Seg
        ref={valRef}
        kind="val"
        open={open === 'val'}
        unset={unset}
        label={valueLabel}
        onOpen={() => setOpen((o) => (o === 'val' ? null : 'val'))}
      >
        {/* Chips here and a summary string in the stacked layout, and the
            difference is width rather than taste.

            `ValueChips` measures the field and draws as many names as fit,
            hiding the rest behind a `+N`. That works in the pill, which lays a
            condition across a wide row. The stacked layout is the inspector's,
            where the three parts of a condition share a 340px line — the value
            gets about 130px of it, which is one chip and a `+3`, and a chip
            that is always alone is a border around a word. There it stays the
            summary string, which ellipsizes honestly.

            The accessible name does not vary either way: `valueLabel` spells
            out every value in both, so what a screen reader hears never depends
            on how wide the panel happens to be. */}
        {names.length > 0 ? <ValueChips names={names} keys={values} /> : summary}
        {scopeTag}
      </Seg>

      <button type="button" className="cp__pill__x" aria-label={`Remove ${tLabel}`} title="Remove" onClick={onRemove}>
        <X size={12} strokeWidth={2.4} />
      </button>
    </span>
  )

  return (
    <>
      {triggers}

      {open && !(stacked && open === 'val' && typedValue) && (
        <Holder
          stacked={stacked}
          title={open === 'what' ? 'Change what is checked' : open === 'op' ? `How ${tLabel} is compared` : tLabel}
          anchor={anchorFor[open]}
          onClose={() => {
            setOpen(null)
            anchorFor[open].current?.focus()
          }}
          /* Re-measure whenever what is inside can change size — a retype swaps
             the whole body, an operator change can swap it too — or the field
             can move: ticking the first value clears the panel's "no value"
             banner above, and the row moves up with it. */
          watch={`${open}:${c.typeId}:${c.operator}:${values.join(',')}:${JSON.stringify(c.scopes ?? {})}`}
        >
          {open === 'what' && (
            <AttributeMenu
              /* Searchable since every user and custom attribute is a row of
                 its own (9 Oct 2026). See `attributeOptions`. */
              picked={[pickedWhat]}
              menu={stacked}
              /* Progressive, and only forwards. Choosing an attribute opens the
                 operators; choosing an operator opens the values. It does not
                 run backwards: re-opening the operator menu on a finished
                 condition to change `in` to `not in` should leave you where you
                 were, not drag you into a list of groups you did not ask about. */
              onPick={(id) => {
                /* The attribute it already is: keep it, as a select does. A
                   retype rebuilds the condition from nothing, so re-choosing the
                   same row wiped its operator and every value. */
                if (id === pickedWhat) {
                  setOpen(null)
                  whatRef.current?.focus()
                  return
                }
                onRetype(id)
                /* A retype takes the type's first operator, the affirmative one. */
                const nextType = id.split(':')[0]
                setOpen(noOp || fixedOp(nextType, conditionType(nextType).operators[0]) ? 'val' : 'op')
              }}
            />
          )}

          {open === 'op' && (
            <OptionList
              /* Two marks, not nine. An operator list is `in` / `not in`, or
                 `is` / `is not` — a pair whose whole content is whether it is
                 the affirmative or the negation, so that is what the glyph
                 says. `between` is the one worth drawing separately: it is
                 neither, it is a range. */
              items={t.operators.map((o) => ({ value: o, label: opText(c.typeId, o), icon: operatorIcon(o), tone: stacked ? operatorTone(o) : undefined }))}
              picked={[c.operator]}
              single
              menu={stacked}
              /* No search over two to four words. */
              onPick={(o) => {
                onOperator(o)
                setOpen('val')
              }}
            />
          )}

          {open === 'val' && (
            <ValueBody
              c={c}
              name={profileKindLabel(profileKind)}
              options={options}
              single={single}
              values={values}
              toggle={toggle}
              onValues={onValues}
              onScope={onScope}
              onTz={onTz}
              onRisk={onRisk}
              footer={footer}
              onFooter={onFooter}
              close={close}
              menu={stacked}
            />
          )}
        </Holder>
      )}
    </>
  )
}

/* --- Where a menu opens ----------------------------------------------------------

   In the inspector (`stacked`), every part of a condition opens a DROPDOWN
   under the part you pressed: the "+ Add ▾" menu's own frame and rows, anchored
   to the segment's left edge (owner, 21 Sep 2026: "for each section make it
   like the Add dropdown — the kind of dropdowns they expect"; and, on adding,
   "the empty condition row, and under that open the condition dropdown").

   It was a card in the flow — a titled head, a close, and hairline rows, the
   width of the panel — which pushed every row below it down by a screen and
   read as a second panel inside the first rather than as the choices of the
   field above it. A dropdown sits OVER what is below, is the width of what it
   lists, and goes away without moving anything. The earlier floating version
   was rejected for opening to the LEFT of the panel, at three different x
   positions; this one opens under its own segment, like every select.

   The pill (the card on the canvas) keeps its plain `Pop`. */
function Holder({
  stacked,
  title,
  anchor,
  onClose,
  watch,
  children,
}: {
  stacked?: boolean
  title: string
  anchor: RefObject<HTMLButtonElement | null>
  onClose: () => void
  watch: string
  children: ReactNode
}) {
  return (
    <Pop anchor={anchor} onClose={onClose} watch={watch} menu={stacked} label={title}>
      {children}
    </Pop>
  )
}

/* `InlineCard` stood here — every inspector menu as a titled card in the flow
   under the row. Replaced by the dropdown above (21 Sep 2026). */

/* The attribute menu's rows: every condition a rule can ask, by its own name,
   with its family as a pill underneath. `WHEN_CONDITIONS` and not the
   catalogue: `group` and `user` stay in the catalogue only to label leftover
   conditions — people are the rule's `who`.

   User and custom attributes are FAMILIES, not rows (owner, 9 Oct 2026): a
   rule picks "Email" or "Clearance" itself, never "User attribute" and then
   which one. Each key is a row of its own, valued `typeId:key`, and the
   family is the pill under it rather than a heading over a run of rows — the
   list reads as one list, and a search for "region" still says where Region
   comes from.

   The row keeps its own mark in front (the attribute's glyph, `tones.ts`);
   the pill's mark is the FAMILY's, so the two never draw the same glyph twice
   on one row. A family says where the value comes from — the request's
   location, the device, your own endpoint, the clock, the directory, your
   organization's own fields, the risk engine — rather than one word for all
   of the first five (owner, 9 Oct 2026: "give these a better name").
   "Location" is Entra's word for the same thing: its Locations condition
   holds both IP ranges and countries, as a zone does. "Access time" is the
   live console's "Time Based Access Restriction", and its two rows are named
   for the sign-in they read — "Sign-in hours", "Sign-in days" — the way a
   directory admin already knows logon hours (owner, 9 Oct 2026: IdP names
   for the family and both rows).

   Order (owner, 9 Oct 2026): what the request comes from first — location,
   device, your endpoint, then the risk read from them — then when, then who
   the user is. `MENU_ORDER` sorts the menu only; the catalogue keeps its own
   order for every other list.

   The one-line hint (22 Sep 2026) moved to the row's tooltip when the pill
   took its place under the name; the search still matches it. */
const KINDS = {
  location: { label: 'Location', icon: MapPin, tone: 'info' },
  device: { label: 'Device', icon: Laptop, tone: 'accent' },
  integration: { label: 'Integration', icon: Plug, tone: 'magenta' },
  time: { label: 'Access time', icon: CalendarClock, tone: 'notice' },
  user: { label: 'User attribute', icon: UserRound, tone: 'lime' },
  custom: { label: 'Custom attribute', icon: Building2, tone: 'lime' },
  risk: { label: 'Risk', icon: ShieldAlert, tone: 'positive' },
  /* A post sign-in policy's own families (post-sign-in.ts, 13 Oct 2026): the
     session itself, the network as it changes in the session, and the
     event's own details. Its device rows are the Device family, its risk
     rows the Risk family. */
  session: { label: 'Session', icon: Hourglass, tone: 'notice' },
  network: { label: 'Network', icon: Network, tone: 'info' },
  event: { label: 'Event', icon: FileText, tone: 'magenta' },
} satisfies Record<string, NonNullable<ValueOption['kind']>>

/* No pill on the three library rows (owner, 9 Oct 2026): each is its own
   family, so a pill under it only restated its name. `null` = no pill. */
const KIND_OF: Record<string, NonNullable<ValueOption['kind']> | null> = {
  zone: null,
  fingerprint: null,
  webhook: null,
  time: KINDS.time,
  day: KINDS.time,
  schedule: KINDS.time,
  'user-attr': KINDS.user,
  'custom-attr': KINDS.custom,
  'device-risk': KINDS.risk,
  'ml-risk': KINDS.risk,
  'session-age': KINDS.session,
  'idle-time': KINDS.session,
  'mfa-age': KINDS.session,
  'device-compliance': KINDS.device,
  'device-managed': KINDS.device,
  'device-changed': KINDS.device,
  'ip-changed': KINDS.network,
  'impossible-travel': KINDS.network,
  anonymous: KINDS.network,
  'user-risk': KINDS.risk,
  'risk-detection': KINDS.risk,
  records: KINDS.event,
  label: KINDS.event,
  destination: KINDS.event,
  amount: KINDS.event,
  volume: KINDS.event,
}

/* A condition added to the catalogue later gets its group as its family until
   somebody names one, rather than no pill. */
const kindOf = (id: string, group: string): ValueOption['kind'] =>
  id in KIND_OF ? (KIND_OF[id] ?? undefined) : { label: group, icon: conditionIcon(id, group), tone: conditionTone(id, group) }

/* One order for both types; each menu holds only its own type's rows, so a
   sign-in policy's reads as it did (13 Oct 2026). A post sign-in policy's
   follows the same reading: the three sub policies, then the session, the
   device and the network as they change in it, the risk raised about the
   person, the event's own details, then when, then who the user is. */
const MENU_ORDER = [
  'zone',
  'fingerprint',
  'webhook',
  'session-age',
  'idle-time',
  'mfa-age',
  'device-compliance',
  'device-managed',
  'device-changed',
  'ip-changed',
  'impossible-travel',
  'anonymous',
  'device-risk',
  'ml-risk',
  'user-risk',
  'risk-detection',
  'records',
  'label',
  'destination',
  'amount',
  'volume',
  'schedule',
  'time',
  'day',
  'user-attr',
  'custom-attr',
]
const menuRank = (id: string) => {
  const i = MENU_ORDER.indexOf(id)
  return i < 0 ? MENU_ORDER.length : i
}

/* --- v2 of the menu (owner, 9 Oct 2026) -------------------------------------
   v1 draws no pill on the three library rows; v2 gives them one, "Sub
   policies": a zone, a device profile and a hook are each a policy object of
   their own that a rule points at. A preview switch in the menu flips between
   them; `ATTR_MENU_SWITCH` hides it and pins the stored version. */
/* Owner, 9 Oct 2026: "go with v2". Off = no switch, v2 pinned. */
export const ATTR_MENU_SWITCH = false
const ATTR_MENU_KEY = 'idp.attrMenu'
const ATTR_MENU_EVENT = 'idp:attr-menu'
type AttrMenuVersion = 'v1' | 'v2'
const SUB_POLICIES: NonNullable<ValueOption['kind']> = { label: 'Sub policies', icon: Layers, tone: 'neutral' }
/* The family the two Device profile rows share (condition-trim.ts; owner, 1 Dec 2026: "both can be a group of device
   profiles"). */
const DEVICE_PROFILE: NonNullable<ValueOption['kind']> = { label: 'Device profile', icon: MonitorSmartphone, tone: 'neutral' }

const readAttrMenu = (): AttrMenuVersion => {
  try {
    return localStorage.getItem(ATTR_MENU_KEY) === 'v2' ? 'v2' : 'v1'
  } catch {
    return 'v1'
  }
}

function useAttrMenuVersion(): [AttrMenuVersion, (v: AttrMenuVersion) => void] {
  const [v, setV] = useState<AttrMenuVersion>(readAttrMenu)
  useEffect(() => {
    const on = () => setV(readAttrMenu())
    window.addEventListener(ATTR_MENU_EVENT, on)
    return () => window.removeEventListener(ATTR_MENU_EVENT, on)
  }, [])
  const set = (next: AttrMenuVersion) => {
    try {
      localStorage.setItem(ATTR_MENU_KEY, next)
    } catch {
      /* Private window: the switch still works for this menu. */
    }
    setV(next)
    window.dispatchEvent(new Event(ATTR_MENU_EVENT))
  }
  return [v, set]
}

function AttrMenuSwitch({ value, onChange }: { value: AttrMenuVersion; onChange: (v: AttrMenuVersion) => void }) {
  if (!ATTR_MENU_SWITCH) return null
  const all: AttrMenuVersion[] = ['v1', 'v2']
  return (
    <div className="cp__zscope cp__attrver">
      <span className="cp__zscope__label" aria-hidden>
        Version
      </span>
      <div className="cp__zscope__opts" role="radiogroup" aria-label="Menu version">
        {all.map((id, i) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === value}
            tabIndex={id === value ? 0 : -1}
            className={id === value ? 'is-on' : ''}
            onClick={() => onChange(id)}
            onKeyDown={(e) => {
              const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key as 'ArrowRight']
              if (!d) return
              e.preventDefault()
              onChange(all[(i + d + all.length) % all.length])
            }}
          >
            {id.toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  )
}

/** The attribute menu: the version switch over the searchable list. */
function AttributeMenu({ picked, menu, onPick }: { picked: string[]; menu?: boolean; onPick: (v: string) => void }) {
  const [stored, setVersion] = useAttrMenuVersion()
  const version: AttrMenuVersion = ATTR_MENU_SWITCH ? stored : 'v2'
  /* A post sign-in policy's If offers its own attributes and the shared
     ones; a sign-in policy's never offers those (data.ts `phase`). */
  const post = usePostBoard().on
  const host = useContext(ConditionHostContext)
  const offers = host?.offers
  /* One row per attribute where the host says so (Test sign-in): one already added is shown and not choosable. */
  const items = attributeOptions(version, post).map((o) =>
    host?.taken?.(o.value) && !picked.includes(o.value) ? { ...o, disabled: true, meta: 'Added' } : o,
  )
  return (
    <>
      <AttrMenuSwitch value={version} onChange={setVersion} />
      <OptionList key={version} items={offers ? items.filter((o) => offers(o.value)) : items} searchLabel="Search attributes" picked={picked} single menu={menu} onPick={onPick} />
    </>
  )
}

/** The sign-in If menu as a list, for another surface to offer the same conditions in the same words and order (the test
    form's Add condition, sign-in-tests/TryPanel.tsx). Rows in `omit` are left out. */
export function ConditionMenu({ omit, onPick }: { omit: readonly string[]; onPick: (v: string) => void }) {
  const items = attributeOptions(ATTR_MENU_SWITCH ? 'v1' : 'v2').filter((o) => !omit.includes(o.value))
  return <OptionList items={items} searchLabel="Search attributes" picked={[]} single menu onPick={onPick} />
}

function attributeOptions(version: AttrMenuVersion = 'v1', post = false): ValueOption[] {
  /* Device risk score is asked through Device profile's risk level now (rollout `profileRisk`), so it is not offered. */
  const offered = whenConditionsFor(post).filter(
    (x) => !(PROFILE_RISK && x.id === 'device-risk') && !(HIDE_HOOK_AND_ML && (x.id === 'webhook' || x.id === 'ml-risk')) && trimOffers(x.id),
  )
  return [...offered].sort((a, b) => menuRank(a.id) - menuRank(b.id)).flatMap((x): ValueOption[] => {
    const kind = version === 'v2' && KIND_OF[x.id] === null ? SUB_POLICIES : kindOf(x.id, x.group)
    const tone = conditionTone(x.id, x.group)
    const icon = conditionIcon(x.id, x.group)
    const tip = (post && x.postHint) || x.hint
    /* Device profile is two rows, one per kind, under one family (condition-trim.ts). */
    if (CONDITION_TRIM && x.id === 'fingerprint')
      return PROFILE_KINDS.map((k) => ({ value: `${x.id}:${k}`, label: PROFILE_KIND[k].label, icon: profileKindIcon(k) ?? icon, kind: DEVICE_PROFILE, tone, tip: PROFILE_KIND[k].hint }))
    return x.keys?.length
      ? trimKeys(x.id, x.keys).map((k) =>
          /* The one custom attribute is named for what it is, with no family tag (rollout `customAttrPlain`). */
          CUSTOM_ATTR_PLAIN && x.id === 'custom-attr'
            ? { value: `${x.id}:${k}`, label: CUSTOM_ATTR_NAME, icon, tone, tip }
            : { value: `${x.id}:${k}`, label: attrLabel(k), icon, kind, tone, tip },
        )
      : [{
          value: x.id,
          label: typeLabel(x, post),
          icon,
          kind,
          tone,
          tip,
          note: x.soon ? 'Coming soon' : undefined,
          disabled: x.soon,
        }]
  })
}

/* --- A condition that is about to exist ---------------------------------------------

   What "Add condition" draws in the inspector: an EMPTY ROW, the same frame and
   the same three parts as every condition above it, with the attribute
   dropdown open under its first part (owner, 21 Sep 2026: "it should feel like
   it's a part of the other added conditions … the empty condition row, and
   under that open the condition dropdown").

   Nothing is written to the rule until an attribute is chosen — a condition
   with no attribute is not one the model can hold — so this row lives on the
   screen only, like a pending group. Choosing writes the real condition in its
   place, and that row opens its operator dropdown, so the three choices are
   made in one place, in order. Closing the dropdown leaves the empty row where
   it is, to be pressed again; its × discards it. */
export function ConditionDraft({
  label,
  onPick,
  onCancel,
  noOp,
  placeholder = 'Choose attribute',
  menu,
}: {
  /** What is being added, and to where — the row's accessible name. */
  label: string
  /** No operator cell, as `ConditionPopover`'s `noOp`. */
  noOp?: boolean
  /** The field's word before a pick. */
  placeholder?: string
  /** Another list in the same dropdown, in place of the attributes (Test sign-in's "Add from a rule"); the row is
      then one field, with no operator or value cells. */
  menu?: ReactNode
  onPick: (typeId: string) => void
  onCancel: () => void
}) {
  const [open, setOpen] = useState(true)
  const whatRef = useRef<HTMLButtonElement | null>(null)
  const rowRef = useRef<HTMLDivElement | null>(null)
  /* Into view inside the panel's own scroller before the dropdown measures
     where it can open: "Add condition" is pressed at the foot of a long rule. */
  useLayoutEffect(() => {
    rowRef.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  return (
    <>
      <div className="cp__stackline">
      <div ref={rowRef} className={`cp__stack is-draft${EVEN_TYPE ? ' is-even' : ''}`} role="group" aria-label={label}>
        <div className="cp__stackrow">
          <Field
            ref={whatRef}
            kind="what"
            open={open}
            label="Choose what is checked"
            onOpen={() => setOpen((o) => !o)}
          >
            <span className="cp__fldph">{placeholder}</span>
          </Field>
          {/* The two parts that depend on the first, shown and not yet
              pressable — so the row has the shape it is about to have. */}
          {!noOp && !menu && (
            <span className="cp__fld is-op is-idle" aria-hidden>
              <span className="cp__fldtext">Operator</span>
              <ChevronDown size={13} strokeWidth={2} />
            </span>
          )}
          {!menu && (
            <span className="cp__fld is-val is-idle" aria-hidden>
              <span className="cp__fldtext">Value</span>
              <ChevronDown size={13} strokeWidth={2} />
            </span>
          )}
        </div>
      </div>
      <button type="button" className="cp__del is-solo" aria-label="Discard this condition" title="Discard" onClick={onCancel}>
        <X size={18} strokeWidth={1.9} />
      </button>
      </div>
      {open && (
        <Pop
          anchor={whatRef}
          menu
          label="Choose what is checked"
          watch="draft"
          onClose={() => {
            setOpen(false)
            whatRef.current?.focus()
          }}
        >
          {menu ?? <AttributeMenu picked={[]} menu onPick={onPick} />}
        </Pop>
      )}
    </>
  )
}

/* --- One segment of the pill --------------------------------------------------

   A button, not a span. Each of the three is its own access point, and what
   makes that legible is that each highlights on hover and each carries its own
   caret; `aria-haspopup="dialog"` and `aria-expanded` say the rest. */
function Seg({
  ref,
  kind,
  open,
  unset,
  label,
  onOpen,
  children,
}: {
  ref: RefObject<HTMLButtonElement | null>
  kind: Part
  open: boolean
  unset?: boolean
  label: string
  onOpen: () => void
  children: ReactNode
}) {
  return (
    <button
      ref={ref}
      type="button"
      className={`cp__seg is-${kind} ${open ? 'is-open' : ''} ${unset ? 'is-unset' : ''}`}
      aria-haspopup="dialog"
      aria-expanded={open}
      /* The whole state of this part, because `aria-label` REPLACES a button's
         text — naming it after the field alone would announce the control and
         hide the value it is showing. */
      aria-label={label}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' && !open) {
          e.preventDefault()
          onOpen()
        }
      }}
    >
      <span className="cp__seg__text">{children}</span>
      <ChevronDown size={11} strokeWidth={2.2} aria-hidden />
    </button>
  )
}

/* --- The anchored panel -------------------------------------------------------
   One implementation, used by all three menus, and by Test sign-in's "Add from
   a rule" under its Add button (`AnchoredPop`). */
export { Pop as AnchoredPop }
function Pop({
  anchor,
  onClose,
  watch,
  menu,
  label,
  children,
}: {
  anchor: RefObject<HTMLButtonElement | null>
  onClose: () => void
  /** Anything that changes the panel's size, so it re-measures. */
  watch: string
  /* `beside` stood here — open to the LEFT of the anchor, for the inspector.
     This panel only ever opens under or over the part it belongs to. */
  /** The inspector's dropdown: the kit menu's frame and rows, focus moved into
      it, arrow keys between its rows. See `Holder`. */
  menu?: boolean
  /** The dropdown's accessible name. */
  label?: string
  children: ReactNode
}) {
  const pop = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxH: number } | null>(null)
  /* A dropdown makes room under its field once, before it would flip: it
     scrolls the panel the field is in up by what it lacks, as far as the field
     itself stays in view. Flipping above covered the conditions the new one
     was being added under — the row you are filling in should keep its menu
     below it wherever the panel can move to allow it. */
  const roomMade = useRef(false)

  const place = useCallback(() => {
    let a = anchor.current?.getBoundingClientRect()
    if (!a) return
    const p = pop.current?.getBoundingClientRect()
    const h = p?.height ?? 0
    if (menu && !roomMade.current && h > 0) {
      roomMade.current = true
      const lack = a.bottom + GAP + h + MARGIN - window.innerHeight
      const sc = lack > 0 ? scrollerOf(anchor.current) : null
      if (sc) {
        const top = sc.getBoundingClientRect().top
        const by = Math.min(lack, sc.scrollHeight - sc.clientHeight - sc.scrollTop, Math.max(0, a.top - top - MARGIN))
        if (by > 0) {
          sc.scrollTop += by
          a = anchor.current?.getBoundingClientRect() ?? a
        }
      }
    }
    /* Anchor-derived, never self-derived. Feeding the panel's own measured
       border-box width back as a content-box `minWidth` widened it by its
       border on every placement, and placement runs on every scroll event —
       see the long note in `picker.tsx`, which had the identical bug. The
       measurement is still read below, to keep the right edge on screen. */
    const w = Math.max(a.width, 240)
    const shown = Math.max(w, p?.width ?? 0)
    const below = window.innerHeight - a.bottom
    const above = a.top
    /* Flip only when below genuinely lacks room AND above has more — the rule
       that stops a panel jumping sides as its own list is filtered. */
    /* A dropdown stays under its field whenever a useful amount of it fits
       there — its list scrolls inside the cap below — and flips only when
       under the field is too tight to choose from at all. Opening above
       covered the very conditions a new one was being added beneath. */
    const up = menu
      ? below < MENU_MIN + GAP + MARGIN && above > below
      : below < h + GAP + MARGIN && above > below
    /* Cap to the room on the side it opened and let the LIST scroll. Without
       this a tall panel from a segment low in the inspector had nowhere to fit
       and clamped to the viewport edge, covering the console header to show six
       options. */
    const room = (up ? above : below) - GAP - MARGIN
    const maxH = Math.max(200, room)

    setPos({
      top: up ? Math.max(MARGIN, a.top - Math.min(h, maxH) - GAP) : a.bottom + GAP,
      left: Math.max(MARGIN, Math.min(a.left, window.innerWidth - shown - MARGIN)),
      width: w,
      maxH,
    })
  }, [anchor, menu])

  // Before paint, so the panel is never seen at its unplaced position.
  useLayoutEffect(place, [place, watch])
  /* Once more after the first placement, with the width it has now. Unplaced,
     it was measured before its min-width applied — wider than it ends up — and
     the right-edge clamp used that width, so a dropdown opened well to the
     left of its field until the next scroll re-placed it. */
  const isPlaced = pos !== null
  useLayoutEffect(() => {
    if (isPlaced) place()
  }, [isPlaced, place])

  useEffect(() => {
    // A scroll of the panel's own list does not move the panel.
    const onScroll = (e: Event) => {
      if (pop.current?.contains(e.target as Node)) return
      place()
    }
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', place)
    const onDown = (e: MouseEvent) => {
      const n = e.target as Node
      if (anchor.current?.contains(n) || pop.current?.contains(n)) return
      /* A kit Picker opened from inside the panel (Sign-in time's time zone) portals its list to the app root, so a
         pick in it is not a click away from the panel. */
      if (SIGN_IN_TIME && (n as Element).closest?.('.bx-picker__pop')) return
      onClose()
    }
    document.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', place)
      document.removeEventListener('mousedown', onDown)
    }
  }, [place, anchor, onClose])

  /* A dropdown takes the focus once it is placed, the way the kit's menus do:
     the chosen row if there is one, else the first. A value list with a search
     field has already focused that field, and keeps it. */
  /* Again whenever the content changes in place — attribute to operator,
     operator to value — which keeps this panel mounted and unmounts the row that
     had the focus. With no rows to land on (an empty library), the first thing
     that takes focus does. */
  const placed = pos !== null
  useEffect(() => {
    if (!menu || !placed) return
    const box = pop.current
    if (!box || box.contains(document.activeElement)) return
    const rows = menuRows(box)
    const target = rows.find((r) => r.classList.contains('is-on')) ?? rows[0] ?? box.querySelector<HTMLElement>(FOCUSABLE)
    target?.focus({ preventScroll: true })
  }, [menu, placed, watch])

  return createPortal(
    <div
      ref={pop}
      className={`cp__pop${menu ? ' bx-menu__pop cp__menu' : ''}`}
      role="dialog"
      aria-label={label}
      style={pos ? { top: pos.top, left: pos.left, minWidth: pos.width, maxHeight: pos.maxH } : { opacity: 0, pointerEvents: 'none' }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
          return
        }
        if (!menu || e.defaultPrevented) return
        /* Tab walks what is in the dropdown — the search, the rows, a zone's
           "Match on" and the footer — and only closes it on the way OUT, past
           either end. The anchor takes focus back and Tab carries on from it. */
        if (e.key === 'Tab') {
          const all = pop.current ? [...pop.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.tabIndex !== -1) : []
          const edge = e.shiftKey ? all[0] : all[all.length - 1]
          if (!all.length || document.activeElement === edge) onClose()
          return
        }
        /* The zone halves are a radio group with arrow keys of their own; so are Sign-in time's time fields. */
        if ((e.target as HTMLElement).closest?.('[role="radiogroup"], .sp')) return
        /* The arrows walk the rows. Prevented, so the board's own arrow keys
           (which select the next rule) stay out of it. Not from the search
           field's caret keys — only up, down, Home and End. */
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key as 'ArrowDown']
        const edge = e.key === 'Home' ? 'first' : e.key === 'End' ? 'last' : null
        if (!step && !edge) return
        if (edge && (e.target as HTMLElement).tagName === 'INPUT') return
        const rows = pop.current ? menuRows(pop.current) : []
        if (!rows.length) return
        e.preventDefault()
        const at = rows.indexOf(document.activeElement as HTMLButtonElement)
        const next = edge === 'first' ? 0 : edge === 'last' ? rows.length - 1 : at < 0 ? (step === 1 ? 0 : rows.length - 1) : (at + step! + rows.length) % rows.length
        rows[next]?.focus({ preventScroll: false })
      }}
    >
      {children}
    </div>,
    /* The dropdown goes where the kit's menus go — the app root — so the kit's
       button reset and the rebrand reach its rows. The pill's panel keeps
       `document.body`, which its own box-sizing rules are written for. */
    menu ? appRoot() : document.body,
  )
}

/** The nearest ancestor that scrolls vertically: the inspector body, here. */
function scrollerOf(el: HTMLElement | null): HTMLElement | null {
  for (let n = el?.parentElement; n; n = n.parentElement) {
    const y = getComputedStyle(n).overflowY
    if ((y === 'auto' || y === 'scroll') && n.scrollHeight > n.clientHeight) return n
  }
  return null
}

/** The pressable rows of a dropdown, in order. */
const menuRows = (box: HTMLElement) => [...box.querySelectorAll<HTMLButtonElement>('.bx-menu__item:not(:disabled)')]

/* --- A list of options ---------------------------------------------------------
   The attribute menu and the operator menu are the same shape; only the
   attribute menu is long enough to want a search field. */
function OptionList({
  items,
  picked,
  single,
  searchLabel,
  menu,
  onPick,
}: {
  items: ValueOption[]
  picked: string[]
  single?: boolean
  /** Present when the list is long enough to want searching. */
  searchLabel?: string
  /** Drawn as the kit menu's rows — see `List`. */
  menu?: boolean
  onPick: (v: string) => void
}) {
  const [q, setQ] = useState('')
  const search = useRef<HTMLInputElement | null>(null)
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase()
    if (!n) return items
    return items.filter((o) => `${o.label} ${o.meta ?? ''} ${o.note ?? ''} ${o.kind?.label ?? ''} ${o.tip ?? ''}`.toLowerCase().includes(n))
  }, [items, q])

  /* No "3 of 24" under the list: the rows are the count. */
  return (
    <>
      {searchLabel && <SearchField value={q} onChange={setQ} label={searchLabel} inputRef={search} />}
      <List
        items={shown}
        picked={picked}
        single={single}
        onPick={onPick}
        q={q}
        noun="options"
        menu={menu}
        onClear={() => {
          setQ('')
          search.current?.focus()
        }}
      />
    </>
  )
}

/* The search field, focused through a callback ref rather than `autoFocus` or
   an effect: the panel is portalled and mounts in the same commit the state
   flips, so the ref callback is the one moment the node is certainly in the
   document. `armed` stops it grabbing focus back on every later re-render,
   which mid-typing is worse than never having taken it. */
function SearchField({
  value,
  onChange,
  label,
  inputRef,
}: {
  value: string
  onChange: (v: string) => void
  label: string
  /** The input, so clearing a search that matched nothing can put focus back in it. */
  inputRef?: { current: HTMLInputElement | null }
}) {
  const armed = useRef(false)
  return (
    <div className="cp__search">
      <Search size={14} strokeWidth={2} aria-hidden />
      <input
        ref={(el) => {
          if (inputRef) inputRef.current = el
          if (!el || armed.current) return
          armed.current = true
          el.focus()
        }}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
      />
    </div>
  )
}

/* One full-width trigger: a mark, a value, a chevron.

   It looks like a select and is not one — the menu behind it is `Pop`, the same
   portalled, flip-and-clamp panel the pill opens, because the choices are
   multi-select lists with search and a footer that navigates. What is borrowed
   from a select is the SHAPE, which is what makes a column of three of them
   read as one form rather than three chips that happen to be stacked. */
function GroupIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon size={14} strokeWidth={1.9} className="cp__fldicon" aria-hidden />
}

function Field({
  ref,
  kind,
  icon,
  tone,
  open,
  unset,
  label,
  onOpen,
  children,
}: {
  ref: RefObject<HTMLButtonElement | null>
  kind: Part
  icon?: LucideIcon
  /* The condition's family colour, for the MARK only.

     The tone class sets `--cond-bg` as well as `--cond-fg`, and nothing here
     reads the background on purpose: the card is a readout and wears the pill,
     this is a control and stays a control. Three tinted boxes in a row would
     fight the chevron that says they open. But the glyph is the same glyph the
     card draws, so it takes the same colour — otherwise one condition is violet
     on the canvas and grey in the panel beside it, which is the disagreement
     `tones.ts` exists to prevent. */
  tone?: string
  open: boolean
  unset?: boolean
  label: string
  onOpen: () => void
  children: ReactNode
}) {
  return (
    <button
      ref={ref}
      type="button"
      className={`cp__fld is-${kind} ${tone ? `is-tone-${tone}` : ''} ${open ? 'is-open' : ''} ${unset ? 'is-unset' : ''}`}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={label}
      onClick={onOpen}
    >
      {icon && <GroupIcon icon={icon} />}
      <span className="cp__fldtext">{children}</span>
      <ChevronDown size={13} strokeWidth={2} aria-hidden />
    </button>
  )
}

function List({
  items,
  picked,
  single,
  onPick,
  q,
  noun,
  menu,
  onClear,
  rowExtra,
  rowTag,
  groupOf,
}: {
  /** The heading a row is listed under; a heading is drawn where it changes (Test sign-in's host). */
  groupOf?: (o: ValueOption) => string | null
  items: ValueOption[]
  picked: string[]
  single?: boolean
  onPick: (v: string) => void
  /** Drawn under a row, as its own line of the list — a chosen zone's Match on. */
  rowExtra?: (o: ValueOption, on: boolean) => ReactNode
  /** Drawn beside a row's name (Test sign-in's host: the rules that use it). Absent on every rule. */
  rowTag?: (o: ValueOption) => ReactNode
  q: string
  /** Plural, lower case, for the no-match state: 'zones', 'groups'. */
  noun: string
  /* The inspector's dropdown: each row is the kit's menu row (`.bx-menu__item`)
     — the "+ Add ▾" menu's icon, label, padding and highlight — with a check at
     the end of the chosen one in a pick-one list and the kit's tick box at the
     start of each row in a pick-many one. */
  menu?: boolean
  onClear: () => void
}) {
  return (
    <div className={`cp__list${menu ? ' is-menu' : ''}`} role={single ? 'listbox' : 'group'}>
      {items.length === 0 ? (
        /* The full no-match state, with the way back, rather than a bare line. */
        <NoMatches compact noun={noun} query={q} onClear={onClear} />
      ) : menu ? (
        items.map((o, i) => {
          const g = groupOf?.(o) ?? null
          const head = g && (i === 0 || groupOf?.(items[i - 1]) !== g) ? <div className="tcp-menu__head" role="presentation">{g}</div> : null
          const on = picked.includes(o.value)
          /* This row is picked alone: the whole list, or just it (a Trusted device, library-equals.ts). */
          const one = single || !!o.single
          const Ico = o.icon
          const extra = rowExtra?.(o, on)
          return (
            <Fragment key={o.value}>
            {head}
            <button
              type="button"
              className={`bx-menu__item cp__mrow ${on ? 'is-on' : ''} ${o.tone ? `is-tone-${o.tone}` : ''}`}
              role={single ? 'option' : 'checkbox'}
              aria-selected={single ? on : undefined}
              aria-checked={single ? undefined : on}
              disabled={o.disabled}
              title={o.tip}
              onClick={() => onPick(o.value)}
              /* The kit menu's contract: the pointer moves the focus, so the
                 highlight is on one row — never a focused row and a hovered one. */
              onMouseEnter={(e) => {
                if (!o.disabled) e.currentTarget.focus({ preventScroll: true })
              }}
            >
              {!one && (
                <span className="bx-tick" aria-hidden>
                  <Check size={11} strokeWidth={3} />
                </span>
              )}
              {Ico && <Ico size={14} strokeWidth={1.9} aria-hidden />}
              <span>
                <strong>
                  {o.label}
                  {rowTag?.(o)}
                </strong>
                {o.meta && <em>{o.meta}</em>}
                {o.kind && (
                  <span className={`bx-badge bx-badge--neutral cp__mkind is-tone-${o.kind.tone}`}>
                    <o.kind.icon size={12} strokeWidth={2} aria-hidden />
                    {o.kind.label}
                  </span>
                )}
              </span>
              {o.note && <i className="cp__msoon">{o.note}</i>}
              {one && on && <Check className="cp__mcheck" size={14} strokeWidth={2.4} aria-hidden />}
            </button>
            {extra}
            </Fragment>
          )
        })
      ) : (
        items.map((o) => {
          const on = picked.includes(o.value)
          /* This row is picked alone: the whole list, or just it (a Trusted device, library-equals.ts). */
          const one = single || !!o.single
          const Ico = o.icon
          const extra = rowExtra?.(o, on)
          return (
            <Fragment key={o.value}>
            <button
              type="button"
              className={`cp__opt ${on ? 'is-on' : ''} ${one ? 'is-single' : ''} ${o.disabled ? 'is-soon' : ''} ${o.tone ? `is-tone-${o.tone}` : ''}`}
              role={single ? 'option' : 'checkbox'}
              aria-selected={single ? on : undefined}
              aria-checked={single ? undefined : on}
              disabled={o.disabled}
              onClick={() => onPick(o.value)}
            >
              {/* A tick box for a multi-select, a bare check for a single one.
                  The shape is what says whether choosing this unchooses the
                  last — which is the difference between picking an operator and
                  picking a fourth group. */}
              {/* The ICON is the selected mark, when there is an icon.

                  A single-select row carried a 15px tick column that was empty
                  on every row but one — so nine rows were indented past a gutter
                  that existed for the tenth. The icon is already in that
                  position, already one per row, and already the thing the eye
                  lands on: filling it when the row is chosen says the same thing
                  in a column that is never empty.

                  The tick column survives for lists with no icons — operators
                  are four words with no marks, and those genuinely need
                  somewhere to put the answer. */}
              {one && !Ico && (
                <span className="cp__pickmark" aria-hidden>
                  {on && <Check size={12} strokeWidth={3} />}
                </span>
              )}
              {!one && (
                <span className="bx-tick" aria-hidden>
                  {on && <Check size={11} strokeWidth={3} />}
                </span>
              )}
              {Ico && (
                <i className="cp__icon" aria-hidden>
                  <Ico size={13} strokeWidth={2} />
                </i>
              )}
              <span className="cp__text">
                <b>{o.label}</b>
                {o.meta && <em>{o.meta}</em>}
                {o.note && <small>{o.note}</small>}
              </span>
            </button>
            {extra}
            </Fragment>
          )
        })
      )}
    </div>
  )
}

/* One chosen zone's Match on: Both, IP or Location, as a compact switch on its
   own line under the zone (22 Sep 2026). It was one switch under the whole list
   that answered for every zone at once. Arrows move within it, as a radio group
   does; the list's own arrows skip it. */
/** A chosen device profile's risk level: Any, Low, Medium or High, in ZoneScopePick's shape (rollout `profileRisk`). */
function RiskPick({ profile, value, onChange }: { profile: string; value: RiskLevel | undefined; onChange: (l: RiskLevel | undefined) => void }) {
  const opts: { value: RiskLevel | undefined; label: string }[] = [{ value: undefined, label: 'Any' }, ...RISK_LEVELS]
  return (
    <div className="cp__zscope cp__riskpick">
      <span className="cp__zscope__label" aria-hidden>
        Risk
      </span>
      <div className="cp__zscope__opts" role="radiogroup" aria-label={`Risk level for ${profile}`}>
        {opts.map((o) => {
          const on = o.value === value
          return (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={on}
              className={`${on ? 'is-on' : ''}${o.value ? ` is-${o.value}` : ''}`}
              /* Inside the profile's row: a pick here sets the level, never the row's tick. */
              onClick={(e) => {
                e.stopPropagation()
                onChange(o.value)
              }}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function ZoneScopePick({
  zone,
  value,
  onChange,
}: {
  zone: string
  value: 'both' | ZoneScope
  onChange: (h: 'both' | ZoneScope) => void
}) {
  return (
    <div className="cp__zscope">
      <span className="cp__zscope__label" aria-hidden>
        Match on
      </span>
      <div className="cp__zscope__opts" role="radiogroup" aria-label={`Match ${zone} on`}>
        {SCOPES.map((sc, i) => {
          const on = sc.id === value
          const Ico = sc.icon
          return (
            <button
              key={sc.id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              className={on ? 'is-on' : ''}
              title={sc.hint}
              onClick={() => onChange(sc.id)}
              onKeyDown={(e) => {
                const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key as 'ArrowRight']
                if (!d) return
                e.preventDefault()
                onChange(SCOPES[(i + d + SCOPES.length) % SCOPES.length].id)
                const group = e.currentTarget.parentElement
                requestAnimationFrame(() => group?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus())
              }}
            >
              <Ico size={12} strokeWidth={2} aria-hidden />
              {ZONE_SCOPE_LABEL[sc.id]}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* --- The value menu -------------------------------------------------------------
   Everything that can hold more than one thing is a searchable checkbox list;
   the three that are genuinely one control — a time window, a number with a
   unit, a line of text — are that control. */
function ValueBody({
  c,
  name,
  options,
  single,
  values,
  toggle,
  onValues,
  onScope,
  onTz,
  onRisk,
  footer,
  onFooter,
  close,
  menu,
}: {
  c: Condition
  /** What the list is called when it is not the type's own name: "Device health", "Trusted device" (condition-trim.ts). */
  name?: string
  options: ValueOption[]
  single?: boolean
  values: string[]
  toggle: (v: string) => void
  onValues: (v: string[]) => void
  onScope: (zoneId: string, s: 'both' | ZoneScope) => void
  /** The zone a Sign-in time is read in; `''` is the tenant's. */
  onTz?: (tz: string) => void
  /** Device profile's one risk level (rollout `profileRisk`). */
  onRisk?: (profileId: string, r: RiskLevel | undefined) => void
  footer?: string
  onFooter?: () => void
  close: () => void
  /** Rows as the kit menu's — see `List`. */
  menu?: boolean
}) {
  const t = conditionType(c.typeId)
  /* Every hook, not only the ones offered: a library of attribute-sync hooks is
     not an empty library, and "No hooks yet" would be wrong about it. */
  const { hooks, zones } = useBrand()
  const hookCount = hooks.length
  const host = useContext(ConditionHostContext)
  const tag = host?.tag
  const [q, setQ] = useState('')
  const search = useRef<HTMLInputElement | null>(null)
  const armed = useRef(false)
  const take = (el: HTMLInputElement | null) => {
    if (!el || armed.current) return
    armed.current = true
    el.focus()
  }

  /* Sign-in time: each day's hours and the time zone, in one picker (schedule-picker.tsx). */
  if (t.valueKind === 'schedule') {
    return <SchedulePicker values={c.values} tz={c.tz} onValues={onValues} onTz={(tz) => onTz?.(tz)} />
  }

  if (t.valueKind === 'time') {
    return (
      <div className="cp__body cp__body--inline">
        <input ref={take} type="time" className="cp__input" aria-label="From" value={c.values[0] ?? '09:00'} onChange={(e) => onValues([e.target.value, c.values[1] ?? '17:00'])} />
        <span className="cp__to">to</span>
        <input type="time" className="cp__input" aria-label="To" value={c.values[1] ?? '17:00'} onChange={(e) => onValues([c.values[0] ?? '09:00', e.target.value])} />
      </div>
    )
  }

  if (t.valueKind === 'range') {
    return (
      <div className="cp__body cp__body--inline">
        <input ref={take} type="number" className="cp__input is-num" aria-label={t.label} value={values[0] ?? ''} placeholder="0" onChange={(e) => onValues([e.target.value])} />
        <span className="cp__to">{t.id === 'trust-age' ? 'days' : t.id === 'coords' ? 'km' : 'score'}</span>
      </div>
    )
  }

  /* A post sign-in number (data.ts `unit`): typed, with what it counts after it. */
  if (t.valueKind === 'number') {
    return (
      <div className="cp__body cp__body--inline">
        <input ref={take} type="number" min={0} className="cp__input is-num" aria-label={t.label} value={values[0] ?? ''} placeholder="0" onChange={(e) => onValues(e.target.value === '' ? [] : [e.target.value])} />
        {t.unit && <span className="cp__to">{t.unit}</span>}
      </div>
    )
  }

  /* An empty list is an empty LIBRARY now, and that changes what belongs here.

     This was a free-text box, and the guard is `options.length === 0` rather
     than `valueKind === 'text'` — which was fine while `ip`, `mac` and
     `user-attr` existed, because those kinds genuinely had no list and a typed
     value was the whole point of them.

     Those kinds are gone. The only way to reach this branch now is a tenant
     with no zones or no device profiles, and the box would let somebody type a
     raw string into a zone condition's `values` — the exact capability the
     catalogue was shrunk to remove, surviving through the back door, and
     producing a condition that names a zone that does not exist and therefore
     never matches.

     It is not hypothetical: the `first-run` persona boots at depth `none`, and
     `zonesAt('none')` returns `[]`.

     So: the empty state, and the way out of it. The footer's "Manage zones →"
     already exists and already navigates — it just never rendered in the one
     case where it is the only useful control on the panel. */
  if (options.length === 0) {
    const empty = emptyLibrary(t.valueKind, hookCount)
    return (
      <div className="cp__body">
        <EmptyState
          compact
          icon={empty.icon}
          title={empty.title}
          blurb={empty.blurb}
          action={
            onFooter ? (
              <Button variant="secondary" onClick={onFooter}>
                {footer}
              </Button>
            ) : undefined
          }
        />
      </div>
    )
  }

  const found = q.trim()
    ? options.filter((o) => `${o.label} ${o.meta ?? ''} ${o.note ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))
    : options
  /* A host's groups (Test sign-in: this policy's values first): stable within a group. */
  const groupOf = host?.groupOf
  const shown = groupOf ? [...found].sort((a, b) => (groupOf(c, a.value)?.rank ?? 0) - (groupOf(c, b.value)?.rank ?? 0)) : found

  return (
    <>
      {/* The same menu every other value has — search, then the list. The zone's
          halves used to be asked ABOVE the list, before anything was chosen,
          where a setting of the condition read as a filter on which zones to
          show. It is asked below now, once there is a zone to ask it about. */}
      <SearchField value={q} onChange={setQ} label={`Search ${name ?? t.label}`} inputRef={search} />
      {host?.lead?.(c)}
      <List
        items={shown}
        rowTag={tag ? (o) => tag(c, o.value) : undefined}
        groupOf={groupOf ? (o) => groupOf(c, o.value)?.label ?? null : undefined}
        picked={values}
        single={single}
        q={q}
        noun={NOUN[t.valueKind] ?? 'values'}
        menu={menu}
        onClear={() => {
          setQ('')
          search.current?.focus()
        }}
        onPick={(v) => {
          toggle(v)
          /* A single-value kind is finished the moment it is chosen; a
             multi-value one is not, and closing under somebody about to tick a
             second group is the whole reason a multi-select stays open. */
          if (single || options.find((o) => o.value === v)?.single) close()
        }}
        rowExtra={
          t.valueKind === 'zone'
            ? (o, on) => {
                /* Under each CHOSEN zone that has both halves to choose between
                   (owner, 22 Sep 2026: "an individual Match on for each one").
                   A zone that holds only addresses or only places has nothing
                   to choose — its line already says "IP networks only" — so it
                   gets none, unless a stored answer needs a way back to Both. */
                if (!on) return null
                const z = zones.find((x) => x.id === o.value)
                const both = !!z && !ipSectionEmpty(z) && !locationEmpty(z.location)
                const now = zoneScopeOf(c, o.value)
                if (!both && now === 'both') return null
                return <ZoneScopePick zone={o.label} value={now} onChange={(h) => onScope(o.value, h)} />
              }
            : RISK_PICK && t.valueKind === 'fingerprint' && onRisk
              ? (o, on) =>
                  /* Under each CHOSEN profile, its own risk level (rollout `profileRisk`; owner, 26 Nov 2026: "multiple
                     risk levels for multiple device profiles"), as a zone has its own Match on. Any is the profile alone. */
                  on ? <RiskPick profile={o.label} value={riskOf(c, o.value)} onChange={(l) => onRisk(o.value, l)} /> : null
              : undefined
        }
      />

      {/* The footer only. No "3 of 24" beside it: the rows are the count. */}
      {footer && (
        <div className="cp__foot">
          {footer &&
            (onFooter ? (
              <button type="button" className="cp__manage" onClick={onFooter}>
                {footer} →
              </button>
            ) : (
              <span className="cp__hint">{footer}</span>
            ))}
        </div>
      )}
    </>
  )
}
/* What a value list is called in its no-match state. */
const NOUN: Partial<Record<ConditionType['valueKind'], string>> = {
  zone: 'zones',
  fingerprint: 'device profiles',
  hook: 'hooks',
  group: 'groups',
  user: 'people',
}

/* The empty library, said once, in one line. */
function emptyLibrary(kind: ConditionType['valueKind'], hookCount: number): { icon: LucideIcon; title: string; blurb: string } {
  if (kind === 'zone') return { icon: Globe, title: 'No zones yet', blurb: 'Create a zone, then choose it here.' }
  if (kind === 'fingerprint') return { icon: Fingerprint, title: 'No device profiles yet', blurb: 'Create a device profile, then choose it here.' }
  if (kind === 'hook')
    return hookCount > 0
      ? { icon: Webhook, title: 'No synchronous hooks', blurb: 'Rules can only call synchronous hooks.' }
      : { icon: Webhook, title: 'No hooks yet', blurb: 'Create a synchronous hook, then choose it here.' }
  return { icon: ListX, title: 'Nothing to choose', blurb: 'This attribute has no values.' }
}

export function condSummary(t: ConditionType, c: Condition, names: string[]): string {
  const values = c.values.filter(Boolean)
  if (t.valueKind === 'schedule') return scheduleSummary(values, c.tz)
  if (t.valueKind === 'time') return `${c.values[0] ?? '09:00'} – ${c.values[1] ?? '17:00'}`
  if (t.valueKind === 'range')
    return values[0] ? `${values[0]} ${t.id === 'trust-age' ? 'days' : t.id === 'coords' ? 'km' : ''}`.trim() : 'Choose…'
  if (t.valueKind === 'number') return values[0] ? `${values[0]} ${t.unit ?? ''}`.trim() : 'Choose…'
  /* "Corporate devices · High risk" (rollout `profileRisk`). */
  if (PROFILE_RISK && t.valueKind === 'fingerprint' && sharedRisk(c) && values.length > 0) return `${summarise(names.length ? names : values, 'Choose…')} · ${riskWords(sharedRisk(c)!)}`
  return summarise(names.length ? names : values, 'Choose…')
}

/* Where a condition's choices come from, by kind — one place, so the pill's
   summary and the panel's list can never be built from different lists.

   The three kinds that have no list (a time window, a number, a line of text)
   return none, and the panel renders the control they need instead. */
export function valueSource(
  t: ConditionType,
  values: string[],
  store: BrandStore,
  resolve: NameLookup,
  /** The condition's own key: which kind of Device profile row it is (condition-trim.ts). */
  key?: string,
): { options: ValueOption[]; names: string[]; single?: boolean; profileKind?: ProfileKind; footer?: string; onFooter?: () => void } {
  /* Sign-in time is set in its own picker and named by its summary, never by its stored day strings. */
  if (t.valueKind === 'schedule') return { options: [], names: [] }
  /* The two library kinds, and they are the only way to say what they say.

     A zone and a device profile are no longer one option among several for
     describing a network or a device — since the inline attributes went, they
     are the ONLY way. Which raises the stakes on the footer: a tenant with no
     zones cannot write a network rule at all, so "Manage zones →" is not a
     convenience link here, it is the route out of a dead end. `EMPTY` below is
     what the list says when it has nothing to offer. */
  if (t.valueKind === 'zone' || t.valueKind === 'fingerprint' || t.valueKind === 'hook') {
    const kind = t.valueKind
    /* A Device profile condition offers only its own kind's profiles: Device health is ticked, several at once, and a
       Trusted device is picked alone (condition-trim.ts). A profile of the other kind an older rule still holds stays
       listed, so it can be taken off. */
    const pk = kind === 'fingerprint' ? profileKindOf({ typeId: t.id, key, values }, (id) => store.fingerprints.find((p) => p.id === id)?.mode) : undefined
    const options: ValueOption[] =
      kind === 'zone'
        ? /* One line under the name, as a device profile has — what the zone
             holds. "Used by 6 rules" came off: it was a second line only zones
             carried, it answers a question about the zone rather than about this
             rule, and it made this the one value menu that read differently. */
          store.zones.map((z) => ({
            value: z.id,
            label: z.name,
            meta: zoneShape(z),
            icon: Globe,
          }))
        : kind === 'fingerprint'
          ? pk
            ? store.fingerprints
                .filter((p) => p.mode === PROFILE_KIND[pk].mode || values.includes(p.id))
                .map((p) => ({ value: p.id, label: p.name, meta: modeLabel(p), icon: profileModeIcon(p.mode, MonitorSmartphone) }))
            : equalsKind('fingerprint')
            ? /* Device health is ticked, several at once; a Trusted device is picked alone (library-equals.ts). The
                 ticked rows first, so the two kinds of row are not interleaved. */
              [...store.fingerprints]
                .sort((a, b) => Number(a.mode === 'device') - Number(b.mode === 'device'))
                .map((p) => ({ value: p.id, label: p.name, meta: modeLabel(p), icon: profileModeIcon(p.mode, MonitorSmartphone), single: p.mode === 'device' }))
            : store.fingerprints.map((p) => ({ value: p.id, label: p.name, meta: modeLabel(p), icon: profileModeIcon(p.mode, MonitorSmartphone) }))
          : /* Sync hooks only. An attribute-sync hook writes values onto the
               user out of band; it has no answer to give a rule that is waiting
               on it, and offering one here would be offering a condition that
               can never resolve. */
            store.hooks
              .filter((h) => h.mode === 'sync')
              .map((h) => ({ value: h.id, label: h.name, meta: `Answers within ${h.timeoutMs}ms`, icon: Webhook }))
    return {
      options,
      names: values.map((id) => resolve(kind, id) ?? 'Deleted'),
      /* A hook holds one. `diagnostics` reads `values[0]` to check the endpoint
         still exists, and a rule consulting two services would have to say what
         happens when they disagree. */
      /* A zone and a device profile are one pick too (rollout `singleLibraryPick`; owner, 28 Nov 2026: "they cannot
         add multiple device profiles in one condition. It's a pick-one … zones and all, the same"). */
      /* Reversed for zones and Device health (rollout `libraryEquals`, 30 Nov): they are ticked again, and only a
         Trusted device is picked alone, by its row or, once the kinds are two conditions, by the whole list. */
      single: kind === 'hook' || pk === 'trusted' || (SINGLE_LIBRARY_PICK && !LIBRARY_EQUALS && !pk && (kind === 'zone' || kind === 'fingerprint')),
      profileKind: pk,
      footer: kind === 'zone' ? 'Manage zones' : kind === 'fingerprint' ? 'Manage device profiles' : 'Manage hooks',
      onFooter: () => store.go({ name: kind === 'zone' ? 'zones' : kind === 'fingerprint' ? 'fingerprint' : 'hooks' } as never),
    }
  }

  if (t.valueKind === 'group' || t.valueKind === 'user') {
    const kind = t.valueKind
    const options: ValueOption[] =
      kind === 'group'
        ? store.groups.map((g) => ({ value: g.id, label: g.name, meta: `${g.memberCount.toLocaleString()} people`, icon: Users }))
        : store.users.map((u) => ({ value: u.id, label: u.name, meta: u.email, icon: UserRound }))
    return {
      options,
      names: values.map((id) => resolve(kind, id) ?? `deleted · ${id}`),
      footer: kind === 'user' && store.unlistedUsers > 0 ? `${store.unlistedUsers.toLocaleString()} more in the directory` : undefined,
    }
  }

  if (t.options?.length) return { options: t.options.map((o) => ({ value: o, label: o })), names: values }

  return { options: [], names: values }
}


/* -----------------------------------------------------------------------------
   The catalogue, as a list and nothing else.

   Six rows. That is the whole reason this replaces an 800px two-column dialog
   with a category rail down the left, a search field that spanned every
   component, an arrow-key cursor and a per-category count.

   Each of those existed to solve a problem twenty-four attributes across nine
   components had. You searched because you could not see the row you wanted;
   the rail existed because nine components do not fit above a list; the lead
   order existed because the taxonomy scattered the seven rows people actually
   reached for; the cursor existed because a list you search is a list you
   navigate. None of those problems survive at six rows, and each control that
   outlives its problem is a thing to operate before you can do the thing you
   came to do.

   Inline, not a dialog and not a popover — and there is a scar here worth
   naming, because the trail's own header records it. An inline catalogue was
   tried before and was reverted: "an inline panel inside the only scroller on
   the screen is clipped by it, so the list opened a few rows tall at the bottom
   of a rule and the rest of it could only be reached by scrolling the thing the
   list was pinned to."

   That was true, and it was true of twenty-four rows. Six rows is roughly
   200px; if the bottom of it is below the fold, the thing you scroll to reach
   it is the panel it is already part of, and it does not move under you while
   you do — which is exactly what the portalled version could not promise. So
   the flip-and-clamp machinery in `Pop` above is not used here at all: nothing
   to flip, nothing to clamp, nothing to re-measure on scroll.
   -------------------------------------------------------------------------- */

/* `ConditionSelect` stood here for one commit: the nine as a native `<select>`,
   for the empty state. It was the wrong answer to a real complaint — the list
   there was 250px wide under a wider sentence, which reads as something that
   failed to load. The fix for a width is a width. A select also drops the
   marks, and at nine rows the mark is most of what tells them apart.

   One catalogue, one component. */
export function ConditionList({
  label,
  onPick,
  onCancel,
}: {
  /** What is being added, and to where. The heading, and the group's name. */
  label: string
  onPick: (typeId: string) => void
  onCancel: () => void
}) {
  return (
    <div className="cp__cat" role="group" aria-label={label}>
      <p className="cp__cathead">
        <span>{label}</span>
        <button type="button" className="cp__catx" onClick={onCancel} aria-label="Cancel">
          <X size={13} strokeWidth={2.2} />
        </button>
      </p>

      {WHEN_CONDITIONS.filter((t) => trimOffers(t.id)).map((t) => {
        const Ico = conditionIcon(t.id, t.group)
        return (
          <button
            key={t.id}
            type="button"
            className={`cp__catrow is-tone-${conditionTone(t.id, t.group)} ${t.soon ? 'is-soon' : ''}`}
            disabled={t.soon}
            onClick={() => onPick(t.id)}
          >
            {/* The mark on its tinted tile, the same one the attribute menu
                draws and the same tone the card carries — `tones.ts` is the one
                source for both. It was a bare grey glyph here, so the list that
                INTRODUCES the eleven conditions was the only one of the three
                surfaces showing them uncoloured. */}
            <i className="cp__icon" aria-hidden>
              <Ico size={13} strokeWidth={2} />
            </i>
            <span className="cp__catname">
              {t.label}
              {/* The one placeholder, and it says which. `WhatEditor` deleted a
                  "Coming soon" tile on the argument that a promise is not a
                  control — the difference is that this one is a row in a list
                  rather than a third of the width of the only control on a
                  pane, and the section it is in would otherwise read as
                  finished at one row. */}
              {t.soon && <i className="cp__catsoon">Coming soon</i>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
