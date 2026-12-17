import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CirclePlus,
  Copy,
  CopyPlus,
  Globe,
  History,
  Layers,
  Link2,
  MapPin,
  Network,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'

import { Badge, Button, IconButton, Modal, NameField, RowMenu, SaveBar, SearchBox, type MenuItem } from '../kit'
import { PageHead } from '../Shell'
import { Picker } from '../picker'
import {
  ASN_DIRECTORY,
  DISTANCE_UNITS,
  RANGE_MAX,
  unitOf,
  type DistanceUnit,
  emptyLocation,
  ipSectionEmpty,
  locationEmpty,
  nameTaken,
  newId,
  rangeText,
  uniqueName,
  type Zone,
  type ZoneLocation,
  type ZoneRange,
  denyKey,
  isDenied,
  pruneDeny,
  renameDeny,
  withDeny,
} from '../data'
import { PLACES, coveredBy, placeContext, searchPlaces, type Place } from '../places'
import { useBrand } from '../store'
import { ChangeState, useLeaveGuard } from '../leave-guard'
import { EmptyState, NoMatches } from '../empty'
import { coveringEntry, explainBadEntry, validateZone } from './zone-validation'
import {
  CURRENT_IP,
  LIST_OF,
  entryKind,
  hasEntry,
  locationEntries,
  normaliseEntry,
  parseEntries,
  placeAtAddress,
  placeRefusal,
  rangeAt,
  takenZoneIds,
  withCurrentPlace,
  withRange,
  withStoredName,
  zoneChanges,
  zoneReviewRows,
  type PlaceList,
  type Refusal,
  CITY_RANGE_MIN,
  CITY_RANGE_ONE,
} from './zone-entries'
import { NoteStyleSwitch, ZoneNote } from './zone-notes'
import { NOTE_STYLE_SWITCH, useNoteStyle, type ZoneHalf } from './zone-notes-model'
import { deleteImpact, policiesUsing } from './usage'
import { libraryChecked, zoneGuard, zoneRestored } from './library-guard'
import { useLibraryReview } from './library-review'
import { UsedByPanel } from './used-by'
import { ConfirmDelete } from './confirm-delete'
import { ListPager } from './list-pager'
import { usePagedList } from './paged-list'
import { LibraryRows, ViewSwitch, type LibRow } from './library-view'
import { PageBar, WidthSwitch } from './page-bar'
import { compactClass, usePageWidth } from '../page-width'
import { libRowHeight, useLibView, type LibView } from './library-view-state'
import { SHOWCASE } from '../showcase'
import { TESTER } from '../tester'
import { ZonesArt } from '../empty-art'
import { shows } from '../rollout'
import { CharCount } from '../CharCount'
import { MANAGE_COLUMNS, libraryColumns, useColumns } from '../columns'
import { ManageColumns } from '../manage-columns'

/** Tabs go without icons for now (rollout `tabsIconless`, Design only; owner, 17 Dec 2026). */
const TAB_ICONLESS = shows('tabsIconless')

/** The place results open over the sticky save bar (rollout `zonesHitsOverBar`). */
const HITS_OVER_BAR = shows('zonesHitsOverBar')
/* Create and Save end on the Zones list, with their toast (rollout `backAfterSave`). */
const BACK_AFTER_SAVE: boolean = shows('backAfterSave')
/* The list's search names the tab's own word, and the caption says what a zone is for (testers' sheet, 28 Nov). */
const ZONES_COPY: boolean = shows('zonesCopy')
/* Each entry of a zone picks Allow (Whitelist) or Deny (Blacklist) on its own row (rollout `zoneBlacklist`). */
const ZONE_BLACKLIST: boolean = shows('zoneBlacklist')
const ZONE_OLD_TAG: boolean = shows('zoneOldTag')
const ACCESS_OPTIONS = [
  { value: 'allow', label: 'Allow (Whitelist)' },
  { value: 'deny', label: 'Deny (Blacklist)' },
]

/* The pick the next new entry starts with: the last one made on this zone (owner, 1 Dec 2026: "if the user selects
   Deny once, the next one should supposedly be Deny"). Back to Allow each time a zone is opened (`ZoneDetail`). */
let nextDeny = false
const rememberAccess = (deny: boolean) => {
  nextDeny = deny
}
/** The column's state class: each pick wears its own colour (owner, same day: "change the color of each and every state"). */
const accessClass = (deny: boolean) => `bz7__accesscol ${deny ? 'is-deny' : 'is-allow'}`

/* The row's Access pick, in the live console's words (owner, 30 Nov 2026). Deny takes the entry out of the zone's
   match and refuses a sign-in on it before any rule of a policy that names the zone. */
function AccessPick({ draft, entryKey, name, onChange }: { draft: Zone; entryKey: string; name: string; onChange: (z: Zone) => void }) {
  return (
    <span className={accessClass(isDenied(draft, entryKey))}>
      <Picker
        size="md"
        label={`Access for ${name}`}
        value={isDenied(draft, entryKey) ? 'deny' : 'allow'}
        options={ACCESS_OPTIONS}
        onChange={(v) => {
          rememberAccess(v === 'deny')
          onChange(withDeny(draft, entryKey, v === 'deny'))
        }}
      />
    </span>
  )
}
/* The Access column while its row holds no valid entry yet: the pick, shown and off (owner, 1 Dec 2026: "until and
   unless the user adds a valid entry in the input box, the allow and deny list should be disabled, similar to how we
   have it in location"). It shows what the row will keep. Off for real, as the Range beside a place being searched
   is: the mousedown is held so a click on it does not blur the field, and the blur that commits or closes the row
   does not pull it out from under the pointer (`.bz7__accesscol.is-off > *` lets the pointer through to the span). */
const noAccess = () => {}
function AccessOff({ deny = false, why }: { deny?: boolean; why: string }) {
  return (
    <span className={`${accessClass(deny)} is-off`} title={why} onMouseDown={(e) => e.preventDefault()}>
      <Picker size="md" label="Access" value={deny ? 'deny' : 'allow'} options={ACCESS_OPTIONS} onChange={noAccess} disabled />
    </span>
  )
}
/** An entry's deny key from a Locations row: a city's range shares the city's key. */
const placeDenyKey = (c: { kind: string; v: string }) =>
  denyKey.place(c.kind === 'countries' ? 'country' : c.kind === 'states' ? 'state' : 'city', c.v)

/* -----------------------------------------------------------------------------
   Zones.

   A zone has two halves, IP networks and locations, and both must match. An
   empty half matches any value, so a zone with neither matches everything and
   cannot be saved.

   The list pages to fit the window. New zone asks for a name and opens the
   zone's page; nothing is stored until that page's first save, so an empty zone
   never reaches the list or a rule picker. Every edit on the page lands in a
   draft that the save bar commits.
   -------------------------------------------------------------------------- */

type Shape = 'net' | 'loc' | 'both' | 'none'

/* Derived, never stored: which half of the zone actually constrains. */
function shapeOf(z: Zone): Shape {
  const net = !ipSectionEmpty(z)
  const loc = !locationEmpty(z.location)
  if (net && loc) return 'both'
  if (net) return 'net'
  if (loc) return 'loc'
  return 'none'
}

const SHAPE: Record<Shape, { icon: typeof Network; tint: string }> = {
  net: { icon: Network, tint: 'blue' },
  loc: { icon: Globe, tint: 'green' },
  both: { icon: Layers, tint: 'indigo' },
  none: { icon: AlertTriangle, tint: 'warn' },
}

type ZoneShapeFilter = 'all' | 'net' | 'loc'
const ZONE_SHAPE_OPTIONS: { value: ZoneShapeFilter; label: string }[] = [
  { value: 'all', label: 'All zones' },
  { value: 'net', label: 'Networks' },
  { value: 'loc', label: 'Locations' },
]
const SHAPE_FILTER: Record<Exclude<ZoneShapeFilter, 'all'>, Shape[]> = {
  net: ['net', 'both'],
  loc: ['loc', 'both'],
}

/** Longest zone name the dialogs and rename accept. */
const NAME_MAX = 50

/* The paged list's row height is the view's now — `libRowHeight`. */

const NAME_IN_USE = 'A zone with this name already exists.'

const ZONE_MENU: MenuItem[] = [
  { id: 'open', label: 'Edit', icon: Pencil },
    /* CopyPlus, the glyph the policy builder's rule menu uses (owner, 23 Sep
       2026: "use the one we use inside the policy builder"). Two sheets alone
       read as "copy to the clipboard"; the plus says a second one is made. */
  { id: 'duplicate', label: 'Duplicate', icon: CopyPlus },
  { id: 'uses', label: 'Used by', icon: Link2 },
  { id: 'delete', label: 'Delete', icon: Trash2, danger: true, divide: true },
]

/* After a delete the row, its menu and the dialog are all gone. Focus the row
   that took its place, or the search box, or the empty state's button. */
function focusRowOrSearch(rowId: string | undefined, searchRef: RefObject<HTMLElement | null>) {
  window.setTimeout(() => {
    const row = rowId
      ? document.querySelector<HTMLElement>(`[data-zone-id="${CSS.escape(rowId)}"] .blist__open`)
      : null
    const search = searchRef.current
    const target =
      row ?? (search?.isConnected ? search : document.querySelector<HTMLElement>('.bz7 .bempty__action button'))
    target?.focus({ preventScroll: true })
  }, 0)
}

/* The zone page after it replaces the list or remounts on a new id. */
const focusZoneHeading = () =>
  window.setTimeout(
    () => document.querySelector<HTMLElement>('.bz7__pagehead h1')?.focus({ preventScroll: true }),
    0,
  )

export function ZonesFinal() {
  const store = useBrand()
  const [width] = usePageWidth()
  const [q, setQ] = useState('')
  /* Which columns the table draws (rollout `manageColumns`). */
  const zoneCols = useColumns('zones', ZONE_COLUMNS)
  const [openId, setOpenId] = useState<string | null>(null)
  /* A zone that has a name and nothing else yet. Held here, not in the store,
     until the zone page saves it. */
  const [creating, setCreating] = useState<Zone | null>(null)
  const open = openId ? store.zones.find((z) => z.id === openId) ?? null : null
  const detail = creating ?? open
  const searchRef = useRef<HTMLInputElement | null>(null)
  /* The one filter this page exposes: what a zone is made of. */
  const [shape, setShape] = useState<ZoneShapeFilter>('all')

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    /* A zone with both halves is in both filters: it IS a network zone, and a
       location zone. */
    /* A move's zones wait out of the list until a policy using them is approved; arrived, they lead it. */
    /* The phase 1 tester build (tester.ts) lists only the zones the admin makes: a move's zones stay out (owner, 18 Nov 2026). */
    const listed = [...store.zones.filter((z) => z.fromOld === 'added' && !TESTER), ...store.zones.filter((z) => !z.fromOld)]
    const byShape = shape === 'all' ? listed : listed.filter((z) => SHAPE_FILTER[shape].includes(shapeOf(z)))
    if (!needle) return byShape
    const hit = (v: string | undefined) => !!v && v.toLowerCase().includes(needle)
    return byShape.filter(
      (z) =>
        hit(z.name) ||
        z.ip.some(hit) ||
        /* The operator names the row shows, not only the AS numbers. */
        z.asn.some((a) => hit(a) || hit(ASN_DIRECTORY[a])) ||
        [...z.location.countries, ...z.location.states, ...z.location.cities].some(hit) ||
        /* As the row words it, so "25 km" finds a range as well as "Pune". */
        z.location.ranges.some((r) => hit(rangeText(r))),
    )
  }, [store.zones, q, shape])

  /* The showcase presents ONE view (owner, 23 Sep 2026: "keep list view only,
     remove the view selection — make it the default and hide the three").
     Pinned here, at the call site, so a view saved by an earlier visit cannot
     bring a hidden one back; `useLibView` still describes storage, and flipping
     SHOWCASE gives the switch and the saved preference back. */
  const [savedView, setView] = useLibView('zones')
  const view = SHOWCASE ? 'list' : savedView
  const paged = usePagedList(shown, {
    rowHeight: libRowHeight(view),
    grid: view === 'card',
    resetKey: [q, shape, view],
  })

  const [naming, setNaming] = useState(false)
  const [duping, setDuping] = useState<Zone | null>(null)
  const [deleting, setDeleting] = useState<Zone | null>(null)
  /* The zone whose "Used by" panel is open, from its row menu. Up here rather
     than on the zone page: which rules name a zone is a question asked of the
     list, beside Duplicate and Delete, and answering it should not mean opening
     the zone and its draft. Held by id and read from the store, so a rename
     shows and a delete closes the panel. */
  const [usesId, setUsesId] = useState<string | null>(null)
  const usesFor = usesId ? (store.zones.find((z) => z.id === usesId) ?? null) : null

  const allNames = store.zones.map((z) => z.name)
  /* Not only the zones that exist: a deleted zone's id may still be named by a rule. */
  const allIds = takenZoneIds(store.zones, store.policies)

  const remove = (z: Zone) => {
    const at = shown.findIndex((x) => x.id === z.id)
    const next = at === -1 ? undefined : (shown[at + 1] ?? shown[at - 1])?.id
    store.removeZone(z.id)
    setDeleting(null)
    /* Only ever from a list row: the zone page has no Delete, so there is no open
       page or draft to close here. */
    store.showToast(`${z.name} deleted`)
    focusRowOrSearch(next, searchRef)
  }

  const duplicate = (z: Zone, name: string) => {
    const id = store.addZone({
      ...z,
      id: newId('z', allIds, name),
      name,
      /* Copied, not aliased: the copy must not share arrays with the original. */
      ip: [...z.ip],
      asn: [...z.asn],
      location: {
        countries: [...z.location.countries],
        states: [...z.location.states],
        cities: [...z.location.cities],
        ranges: z.location.ranges.map((r) => ({ ...r })),
      },
      kind: 'custom',
      usedIn: 0,
    })
    setDuping(null)
    /* Opened, so the copy is on screen: in a filtered or paged list it could be
       hidden, and "created" would look untrue. */
    setQ('')
    /* Like `openZone`: the list stays mounted behind the detail page, so a
       panel left open for the zone you copied FROM is still open when you come
       back — docked beside a list, marking a row you are no longer looking at. */
    setUsesId(null)
    setOpenId(id)
    store.showToast(`${name} created`)
    focusZoneHeading()
  }

  const startCreate = (name: string) => {
    setUsesId(null)
    setCreating({ ...blank(), id: newId('z', allIds, name), name })
    setNaming(false)
    focusZoneHeading()
  }

  const openZone = (id: string) => {
    setUsesId(null)
    setOpenId(id)
    focusZoneHeading()
  }

  return (
    /* Compact only while the list shows and the width switch says so: the zone
       page keeps the full width. `has-dock` while the Used by panel sits beside
       the list — see `DockPanel`. */
    <div className={detail ? 'bpage bz7' : `bpage${compactClass(width)} bz7${usesFor ? ' has-dock' : ''}`}>
      {detail ? (
        /* Keyed so opening another zone starts from that zone, not the last draft.
           A new zone is stored under the id it was given here, so its first save
           keeps the page, its tab and its focus instead of remounting. */
        <ZoneDetail
          key={detail.id}
          zone={detail}
          isNew={!!creating}
          otherNames={store.zones.filter((z) => z.id !== detail.id).map((z) => z.name)}
          onBack={() => {
            /* Back on the list, on the row this page was about. */
            setCreating(null)
            setOpenId(null)
            focusRowOrSearch(creating ? undefined : detail.id, searchRef)
          }}
          onSave={(z) => {
            if (creating) {
              const id = store.addZone(z)
              setCreating(null)
              store.showToast(`${z.name} created`)
              /* Back on the list, on the new row (rollout.ts `backAfterSave`). */
              if (BACK_AFTER_SAVE) {
                setOpenId(null)
                focusRowOrSearch(id, searchRef)
                return
              }
              setOpenId(id)
              /* Stored under another id only if this one was taken meanwhile; the page then remounts. */
              if (id !== z.id) focusZoneHeading()
            } else {
              store.updateZone(z)
              store.showToast(`${z.name} saved`)
              if (BACK_AFTER_SAVE) {
                setOpenId(null)
                focusRowOrSearch(z.id, searchRef)
              }
            }
          }}
          /* A stored zone's rename is saved at once, and only the name: read
             from the store here, so the page's unsaved draft never rides along
             (see `withStoredName`). A new zone has nothing stored to rename. */
          onRename={
            creating
              ? undefined
              : (name) => {
                  const next = withStoredName(
                    store.zones.find((z) => z.id === detail.id),
                    name,
                  )
                  if (!next) return
                  store.updateZone(next)
                  store.showToast(`${name} saved`)
                }
          }
        />
      ) : (
        <>
          <PageHead
            title="Zones"
            caption={
              ZONES_COPY
                ? 'Named sets of IP networks and locations. A rule uses a zone to check where a sign-in comes from.'
                : 'IP networks and locations that policy rules reference.'
            }
            preview={SHOWCASE ? undefined : <WidthSwitch />}
          />

          {store.zones.length === 0 ? (
            <EmptyState
              icon={Network}
              art={<ZonesArt />}
              title="No zones yet"
              blurb="A zone names IP networks and locations for use in policy rules."
              action={
                <Button variant="brand" icon={Plus} onClick={() => setNaming(true)}>
                  New zone
                </Button>
              }
            />
          ) : (
            <>
              {/* The row every list page has — see `PageBar`: the search box,
                  then the filter; the view and New zone on the right. Hidden
                  with the list: the empty state offers the same New zone. */}
              <PageBar
                left={
                  <>
                    <SearchBox
                      value={q}
                      onChange={setQ}
                      inputRef={searchRef}
                      placeholder={ZONES_COPY ? 'Search zones, networks or locations…' : 'Search zones, networks or places…'}
                      label="Search zones"
                    />
                    <span className={`btoolbar__filter bbar__filter ${shape !== 'all' ? 'is-set' : ''}`}>
                      <Picker
                        label="Filter by what a zone is made of"
                        size="md"
                        prefix="Show"
                        value={shape}
                        options={ZONE_SHAPE_OPTIONS}
                        onChange={(v) => setShape(v as ZoneShapeFilter)}
                      />
                    </span>
                  </>
                }
                right={
                  <>
                    {!SHOWCASE && <ViewSwitch value={view} onChange={setView} label="Zone view" />}
                    {MANAGE_COLUMNS && view === 'table' && <ManageColumns columns={zoneCols} />}
                    <Button variant="brand" icon={Plus} onClick={() => setNaming(true)}>
                      New zone
                    </Button>
                  </>
                }
              />

              {/* Before the rows, not after: the paged-list hook counts
                  everything that follows the rows as room they cannot have. */}
              {usesFor && (
                <UsedByPanel
                  subject={usesFor.id}
                  caption={`Policy rules that use ${usesFor.name}.`}
                  emptyBlurb="No policy rule uses this zone."
                  users={policiesUsing('zone', usesFor.id, store.policies)}
                  onClose={() => setUsesId(null)}
                />
              )}

              {shown.length === 0 ? (
                <NoMatches
                  noun="zones"
                  query={q}
                  filtered={shape !== 'all'}
                  onClear={() => {
                    setQ('')
                    setShape('all')
                  }}
                />
              ) : (
                <>
                  <ZoneList
                    view={view}
                    shownColumn={zoneCols.shown}
                    zones={paged.pageRows}
                    listRef={paged.listRef}
                    onOpen={openZone}
                    onDuplicate={setDuping}
                    usesId={usesFor?.id ?? null}
                    onUses={(u) => setUsesId(u.id)}
                    onDelete={setDeleting}
                  />
                  <ListPager {...paged.pager} label="Zone pages" />
                </>
              )}
            </>
          )}
        </>
      )}

      <NameOnlyModal open={naming} names={allNames} onClose={() => setNaming(false)} onCreate={startCreate} />
      <DuplicateZoneModal
        zone={duping}
        names={allNames}
        onClose={() => setDuping(null)}
        onDuplicate={duplicate}
      />
      <ConfirmDelete
        open={!!deleting}
        name={deleting?.name ?? ''}
        noun="zone"
        impact={deleting ? deleteImpact('zone', deleting.id, store.policies) : undefined}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove(deleting)}
      />
    </div>
  )
}

/* --- Chips and bands -------------------------------------------------------------- */

/* "Any network", "Any location": the half that constrains nothing. Tinted with
   the info tone the validator grades that state as. */
export function AnyBand({ what }: { what: string }) {
  return <span className="bz7__any">Any {what}</span>
}

function addressBits(z: Zone): string[] {
  const out: string[] = []
  /* Addresses are counted; ASNs are named, because an operator name is
     recognisable and an address is not. */
  if (z.ip.length) out.push(`${z.ip.length} network${z.ip.length === 1 ? '' : 's'}`)
  for (const a of z.asn) out.push(ASN_DIRECTORY[a] ?? a)
  return out
}

function placeBits(l: ZoneLocation): string[] {
  return locationEntries(l)
}

export function Chips({ items, max = 3 }: { items: string[]; max?: number }) {
  const rest = items.length - max
  return (
    <>
      {/* Keyed by position too: a state and a city can share a name (Berlin). */}
      {items.slice(0, max).map((v, i) => (
        <i className="bz7__chip" key={`${i}-${v}`}>
          {v}
        </i>
      ))}
      {rest > 0 && <i className="bz7__chip is-more">+{rest}</i>}
    </>
  )
}

/* --- List ------------------------------------------------------------------------- */

function ZoneList({
  view,
  zones,
  listRef,
  onOpen,
  onDuplicate,
  usesId,
  onUses,
  onDelete,
  shownColumn,
}: {
  /** Which columns the table draws (rollout `manageColumns`). */
  shownColumn?: (column: string) => boolean
  view: LibView
  zones: Zone[]
  listRef: (el: HTMLElement | null) => void
  onOpen: (id: string) => void
  onDuplicate: (z: Zone) => void
  /** The zone the Used by panel is about, marked on its row. */
  usesId: string | null
  onUses: (z: Zone) => void
  onDelete: (z: Zone) => void
}) {
  /* Table, list or card — the one shape `LibraryRows` draws for every library. */
  const rows: LibRow[] = zones.map((z): LibRow => {
    const meta = SHAPE[shapeOf(z)]
    return {
      id: z.id,
      name: z.name,
      tile: <meta.icon size={18} strokeWidth={1.8} />,
      tileClass: `bz7__tile is-${meta.tint}`,
      badge:
        z.fromOld !== 'added' ? undefined : ZONE_OLD_TAG ? (
          <span className="bz7__old">
            <History size={12} strokeWidth={2} aria-hidden />
            From old policy
          </span>
        ) : (
          <Badge tone="neutral">From old policy</Badge>
        ),
      attrs: { 'data-zone-id': z.id, ...(usesId === z.id ? { 'data-docked': 'true' } : {}), ...(z.fromOld === 'added' ? { 'data-from-old': 'true' } : {}) },
      onOpen: () => onOpen(z.id),
      facts: [
        {
          label: 'Networks',
          value: ipSectionEmpty(z) ? <AnyBand what="network" /> : <Chips items={addressBits(z)} max={2} />,
        },
        {
          label: 'Locations',
          value: locationEmpty(z.location) ? <AnyBand what="location" /> : <Chips items={placeBits(z.location)} max={2} />,
        },
      ],
      /* No used-by count on the row: the menu's Used by docks the rules beside the list. */
      menu: (
        <RowMenu
          label={`Actions for ${z.name}`}
          items={ZONE_MENU}
          onSelect={(id) => {
            if (id === 'open') onOpen(z.id)
            else if (id === 'duplicate') onDuplicate(z)
            else if (id === 'uses') onUses(z)
            else if (id === 'delete') onDelete(z)
          }}
        />
      ),
    }
  })
  return <LibraryRows view={view} rows={rows} columns={ZONE_COLUMN_HEADS} listRef={listRef} nameColumn="Zone" shownColumn={shownColumn} />
}

/** The Zones table's fact columns, and with the name, what Manage columns lists (rollout `manageColumns`). */
const ZONE_COLUMN_HEADS = ['Networks', 'Locations']
const ZONE_COLUMNS = libraryColumns('Zone', ZONE_COLUMN_HEADS)

/* --- Zone page ---------------------------------------------------------------------- */

/* Why Save is blocked, per validator error. Shown in the save bar and the leave dialog. */
const ZONE_BLOCKED: Record<string, string> = {
  name: 'Enter a zone name.',
  dupname: NAME_IN_USE,
  empty: 'Add an IP network or a location.',
  badip: 'Fix the entries that are not valid.',
  badasn: 'Fix the ASNs that are not valid.',
}

const ROWS_NOT_ADDED = 'Fix or remove the entries that were not added.'

/** Rows still in the IP networks list that are not part of the draft yet. */
type Pending = { typed: number; unread: number }

export function ZoneDetail({
  zone,
  isNew,
  otherNames,
  onBack,
  onSave,
  onRename,
}: {
  zone: Zone
  /** Not stored yet: the first save creates it. */
  isNew: boolean
  /** Every other zone's name, for the duplicate-name check. */
  otherNames: string[]
  onBack: () => void
  onSave: (z: Zone) => void
  /** A stored zone only: saves a usable new name straight to the store. */
  onRename?: (name: string) => void
}) {
  const store = useBrand()
  /* The edit buffer. A zone is what live rules match against, so nothing here
     writes to the store until the save bar commits. */
  const [draft, setDraft] = useState<Zone>(zone)
  /* Each zone starts its new rows on Allow; Deny carries on only within the zone it was picked in. */
  useEffect(() => {
    rememberAccess(false)
  }, [zone.id])
  const [pending, setPending] = useState<Pending>({ typed: 0, unread: 0 })
  /* Bumped by Save and Discard, so the sections drop their half-typed rows,
     filter and notes along with the draft they were typed against. */
  const [resetKey, setResetKey] = useState(0)

  /* Dirty only once something has actually changed. A zone just named in the
     dialog is not stored yet, but it opens clean all the same: an unsaved pill
     and a save footer on a page nobody has touched ask for a review of nothing.
     Leaving it untouched goes straight back, since the name is all there is to
     lose and the dialog is one click away.
     Read off the same comparison the footer describes, which treats each list
     as a set: an entry removed and typed back in lands at the end of its list,
     and an order-sensitive check called that a change with nothing to name. */
  const changes = zoneChanges(zone, draft)
  const dirty = changes.length > 0 || pending.typed > 0

  /* Renaming in place. The input holds a half-typed name that Escape can throw
     away.

     A committed rename on a STORED zone is saved there and then (owner, 1 Oct
     2026: "we already have a save button for the basic details, so no need to
     have it in the review, or save it"): the ✓, Enter or leaving the field
     writes the name to the store through `onRename` — the name alone, never the
     rest of the draft — and the draft's name follows, so the page stays as
     clean or as dirty as it was and Review changes never lists the name. A NEW
     zone is not stored yet, so its name lands in the draft with everything
     else and is reviewed under Basic details. */
  const [renaming, setRenaming] = useState(false)
  /* The name last sent to the store, so a rename that commits twice — Enter,
     then the field's own leave — saves and says so once. */
  const savedName = useRef(zone.name)
  const [draftName, setDraftName] = useState(zone.name)
  const [nameErr, setNameErr] = useState<string | null>(null)
  /* The pencil's wrapper, there so focus can return to it: IconButton takes no ref. */
  const renameSlot = useRef<HTMLSpanElement | null>(null)
  const focusRename = () =>
    window.setTimeout(() => renameSlot.current?.querySelector('button')?.focus({ preventScroll: true }), 0)

  /* Why the typed name cannot be used, or null when it can. Worked out from the
     render rather than the error on show: the field closing after a press asks
     again once the keep has landed, and the error may not have been set yet. */
  const nameProblem = !draftName.trim()
    ? 'Enter a zone name.'
    : nameTaken(draftName.trim(), otherNames)
      ? NAME_IN_USE
      : null

  /* Puts a usable name in the draft, or shows why it is not one and leaves the
     field open to fix it. Does not close the field: that is `commitName` for
     Enter and the tick, and the kit's `onClose` for focus leaving. */
  const keepName = () => {
    if (nameProblem) {
      setNameErr(nameProblem)
      return false
    }
    const name = draftName.trim()
    setNameErr(null)
    setDraftName(name)
    if (name !== draft.name) setDraft((d) => ({ ...d, name }))
    if (onRename && name !== savedName.current) {
      savedName.current = name
      onRename(name)
    }
    return true
  }

  const commitName = () => {
    if (!keepName()) return
    setRenaming(false)
    focusRename()
  }

  const cancelName = () => {
    setDraftName(draft.name)
    setNameErr(null)
    setRenaming(false)
    focusRename()
  }

  /* The draft is validated, not the saved zone: the warnings are about what
     Save would commit. */
  const issues = validateZone(draft, otherNames)

  const blockedBy = issues.find((i) => i.level === 'error')
  const blockedReason =
    pending.unread > 0
      ? ROWS_NOT_ADDED
      : blockedBy
        ? (ZONE_BLOCKED[blockedBy.id] ?? `${blockedBy.title}.`)
        : null

  const commit = () => {
    onSave(draft)
    setResetKey((k) => k + 1)
  }

  /* The footer's Discard (owner, 23 Oct 2026). It throws away what Save would
     have kept, the same way: the draft and its name back to the zone, and the
     sections remounted so their half-typed and unreadable rows go too — those
     are not in the draft, and left behind they kept `pending.typed` above 0 and
     the footer up after the press. Undo in the toast, as the builder's Discard
     has one, puts the draft back; a half-typed row is not part of it. */
  const discard = () => {
    const was = { draft, name: draftName }
    setDraft(zone)
    setDraftName(zone.name)
    setPending({ typed: 0, unread: 0 })
    setResetKey((k) => k + 1)
    store.showToast('Changes discarded', {
      label: 'Undo',
      run: () => {
        setDraft(was.draft)
        setDraftName(was.name)
      },
    })
  }

  /* What saving it would do to the policies that name it, and to the saved
     sign-ins they decide (spec D.6): rows under Also changes in the review, and
     a save stopped where a Must pass or Protected sign-in would newly fail. A
     new zone is named by no rule yet, so it has nothing to check. */
  const library = useLibraryReview(zoneGuard, zone, draft, {
    on: libraryChecked({ kind: 'zone', isNew }),
    onFix: setDraft,
    restored: (z) => zoneRestored(zone, z),
  })

  const confirmLeave = useLeaveGuard({
    dirty,
    save: () => {
      if (blockedReason || library.stopped()) return false
      commit()
      return true
    },
    saveLabel: isNew ? 'Create zone' : 'Save',
    blocked: () => blockedReason ?? library.stopped(),
  })

  if (pending.typed > 0 && !changes.includes('IP networks')) changes.push('IP networks')

  const netCount = draft.ip.length + draft.asn.length
  const placeCount = locationEntries(draft.location).length

  /* Opens on the half that has something in it; an empty zone opens on IP networks. */
  const [tab, setTab] = useState<ZoneHalf>(netCount === 0 && placeCount > 0 ? 'place' : 'net')

  /* The side note's version, from the preview switch in the head. */
  const [noteStyle] = useNoteStyle()
  /* A paper note arrives — unrolls, clips on, points — once
     per visit to this page, tab and version, not on every tab switch back to
     it. Per version, while the switch is up: a version flipped to for the
     first time arrives as itself, or the owner would only ever see the first
     one he tried move. The inline tip's first-visit flag stood here too; the
     tip went on 1 Oct 2026. */
  const rolled = useRef(new Set<string>())
  const noteKey = `${tab}-${noteStyle}`

  return (
    <>
      <button type="button" className="bz7__back" onClick={() => confirmLeave(onBack)}>
        <ArrowLeft size={14} strokeWidth={2} aria-hidden />
        All zones
      </button>

      <header className="bz7__pagehead">
        <div className="bz7__namewrap">
          <div className={`bz7__titleline ${renaming ? 'is-renaming' : ''}`}>
            {renaming ? (
              /* The kit's rename chrome: the count under the field, and a cross and
                 a tick under its right edge for anyone who reaches for a pointer
                 rather than Enter or Escape. The commit rules stay this page's.
                 Focus leaving the field keeps a usable name and closes; a name
                 that cannot be used shows its error and the field stays open, as
                 the tick would leave it. When a leave counts is the kit's. */
              <NameField
                value={draftName}
                max={NAME_MAX}
                label="Zone name"
                errorId={nameErr ? 'bz7-name-err' : undefined}
                invalid={!!nameErr}
                onChange={(v) => {
                  setDraftName(v)
                  setNameErr(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    commitName()
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault()
                    cancelName()
                  }
                }}
                /* A bad name says so at close, not on leave. The error line sits
                   in the flow under the field; shown on the mousedown that left,
                   it pushed the tabs down under the pointer and the click that
                   left never landed. The kit runs the close after that click. */
                onLeave={() => {
                  if (!nameProblem) keepName()
                }}
                onClose={() => {
                  if (nameProblem) setNameErr(nameProblem)
                  else setRenaming(false)
                }}
                onApply={commitName}
                onCancel={cancelName}
              />
            ) : (
              <>
                <h1 tabIndex={-1}>{draft.name}</h1>
                {/* Beside the name it renames and always shown, not a hover reveal:
                    a control that only appears under a pointer is not there for
                    anyone reading the page, or moving through it with Tab. */}
                <span className="bz7__pencil" ref={renameSlot}>
                  <IconButton
                    icon={Pencil}
                    size="sm"
                    tone="ghost"
                    label="Rename"
                    onClick={() => {
                      setDraftName(draft.name)
                      setNameErr(null)
                      setRenaming(true)
                    }}
                  />
                </span>
              </>
            )}
            <ChangeState unsaved={dirty} />
          </div>
          {nameErr && (
            <p className="bz7__fielderr" id="bz7-name-err" role="alert">
              {nameErr}
            </p>
          )}
          {/* The summary line stood here — "2 networks · Bengaluru, Mumbai ·
              Within 25 km of Pune" (owner, 1 Oct 2026: "hide this, not needed,
              only heading is enough"). The tabs under it hold the same things,
              one per row, and the list row still sums them up. */}
        </div>
        {/* No action trail on the right. Rename is the pencil above; Duplicate,
            Used by and Delete are questions about a zone on the list, and live
            in its row menu there. What sits here is PREVIEW furniture, in the
            slot `PageHead` gives it: the side note's two versions (1 Oct to
            16 Oct 2026).
            Shown in the showcase build too, because it is a decision still
            open; it goes once the owner picks — see zone-notes.tsx. Gone
            where the owner hid it (25 Nov 2026, `NOTE_STYLE_SWITCH`). */}
        {NOTE_STYLE_SWITCH && (
          <div className="bpage__preview">
            <NoteStyleSwitch />
          </div>
        )}
      </header>

      <section className="bz7__build">
        <div
          className="bz7__buildtabs"
          role="tablist"
          aria-label="What this zone matches on"
          /* Arrow keys, Home and End move between the two tabs; Tab moves on to the panel. */
          onKeyDown={(e) => {
            const other = tab === 'net' ? 'place' : 'net'
            const to =
              e.key === 'Home'
                ? 'net'
                : e.key === 'End'
                  ? 'place'
                  : e.key === 'ArrowLeft' || e.key === 'ArrowRight'
                    ? other
                    : null
            if (!to) return
            e.preventDefault()
            setTab(to)
            document.getElementById(to === 'net' ? 'bz7-tab-net' : 'bz7-tab-place')?.focus()
          }}
        >
          <button
            type="button"
            role="tab"
            id="bz7-tab-net"
            tabIndex={tab === 'net' ? 0 : -1}
            aria-selected={tab === 'net'}
            aria-controls="bz7-panel-net"
            className={tab === 'net' ? 'is-on' : ''}
            onClick={() => setTab('net')}
          >
            {!TAB_ICONLESS && <Network size={14} strokeWidth={1.9} aria-hidden />}
            IP networks
          </button>
          <button
            type="button"
            role="tab"
            id="bz7-tab-place"
            tabIndex={tab === 'place' ? 0 : -1}
            aria-selected={tab === 'place'}
            aria-controls="bz7-panel-place"
            className={tab === 'place' ? 'is-on' : ''}
            onClick={() => setTab('place')}
          >
            {!TAB_ICONLESS && <Globe size={14} strokeWidth={1.9} aria-hidden />}
            Locations
          </button>
        </div>

        <div className="bz7__cols">
          <div className="bz7__work">
            {/* Both panels stay mounted, so a half-typed row survives a tab switch. */}
            <div role="tabpanel" id="bz7-panel-net" aria-labelledby="bz7-tab-net" hidden={tab !== 'net'}>
              {/* `saving`: while the footer is up it holds the view's one orange
                  button, so an empty section's Add turns secondary. */}
              <AddressSection key={`net-${resetKey}`} draft={draft} onChange={ZONE_BLACKLIST ? (z) => setDraft(pruneDeny(z)) : setDraft} onPending={setPending} saving={dirty} />
              {/* The Inline tip's fold stood under each section (1 Oct 2026);
                  every note is in the aside again. */}
            </div>
            <div role="tabpanel" id="bz7-panel-place" aria-labelledby="bz7-tab-place" hidden={tab !== 'place'}>
              <PlaceSection key={`place-${resetKey}`} draft={draft} onChange={ZONE_BLACKLIST ? (z) => setDraft(pruneDeny(z)) : setDraft} saving={dirty} />
            </div>
          </div>

          <aside className="bz7__aside">
            {/* Keyed by tab and version, so a newly shown note arrives as itself
                — the sticky note unrolls, the clipboard drops — rather than
                morphing out of the last. */}
            <ZoneNote
              key={noteKey}
              half={tab}
              style={noteStyle}
              rollOut={!rolled.current.has(noteKey)}
              onRolled={() => rolled.current.add(noteKey)}
            />

            {issues.length > 0 && (
              <div className="bz7__issues">
                {issues.map((i) => (
                  <p key={i.id} className={`bz7__issue is-${i.level}`}>
                    <AlertTriangle size={14} strokeWidth={1.9} aria-hidden />
                    <span>
                      <strong>{i.title}.</strong> {i.detail}
                    </span>
                  </p>
                ))}
              </div>
            )}
          </aside>
        </div>
      </section>

      {/* Blocked while the draft has an error. The footer has no words (23 Oct
          2026): the reason is the aside's issue or the row's own line. */}
      <SaveBar
        open={dirty}
        changes={isNew ? ['New zone'] : changes}
        saveLabel={isNew ? 'Create zone' : 'Save changes'}
        onSave={commit}
        blocked={!!blockedReason}
        blockedReason={blockedReason ?? undefined}
        onDiscard={discard}
        review={zoneReviewRows(isNew ? { ...zone, name: '' } : zone, draft)}
        guard={library.guard}
      />
    </>
  )
}

const blank = (): Zone => ({
  id: '',
  name: '',
  /* Nothing on this page surfaces the classification, so everything it makes is custom. */
  kind: 'custom',
  ip: [],
  asn: [],
  location: emptyLocation(),
  usedIn: 0,
})

/* --- Duplicating -----------------------------------------------------------------
   Asks for the name with the next free one typed in, and says what the copy
   takes with it. */
function DuplicateZoneModal({
  zone,
  names,
  onClose,
  onDuplicate,
}: {
  zone: Zone | null
  names: string[]
  onClose: () => void
  onDuplicate: (from: Zone, name: string) => void
}) {
  const [name, setName] = useState('')

  /* Seeded on the way in, so reopening on a different zone does not offer the
     last one's name. `names` is read, not watched: the list does not change
     while the dialog is open. */
  useEffect(() => {
    if (zone) setName(uniqueName(zone.name, names, NAME_MAX))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zone])

  if (!zone) return null

  const nets = zone.ip.length + zone.asn.length
  const places = locationEntries(zone.location).length
  const parts = [
    nets > 0 && `${nets} network ${nets === 1 ? 'entry' : 'entries'}`,
    places > 0 && `${places} ${places === 1 ? 'location' : 'locations'}`,
  ].filter(Boolean) as string[]
  /* A zone with nothing in it matches everything; copying one would make a second. */
  const empty = parts.length === 0

  const clean = name.trim()
  const taken = nameTaken(clean, names)
  const ok = !!clean && !taken && !empty
  const go = () => ok && onDuplicate(zone, clean)

  return (
    <Modal
      open
      onClose={onClose}
      title="Duplicate zone"
      width={480}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="brand" disabled={!ok} onClick={go}>
            Duplicate
          </Button>
        </>
      }
    >
      <div className="bz7__form">
        <label className="bz7__field">
          <span>Name</span>
          <input
            type="text"
            value={name}
            autoFocus
            maxLength={NAME_MAX}
            aria-invalid={taken ? true : undefined}
            aria-describedby={taken ? 'bz7-dup-err' : undefined}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                go()
              }
            }}
          />
          {/* The count under the name (owner, 25 Nov 2026: "Add character limit to all of the needed places"). */}
          <CharCount value={name} max={NAME_MAX} />
          {taken && (
            <span className="bz7__fielderr" id="bz7-dup-err">
              {NAME_IN_USE}
            </span>
          )}
        </label>

        <p className="bz7__dupnote">
          <Copy size={14} strokeWidth={1.9} aria-hidden />
          <span>
            {empty
              ? 'This zone has no networks or locations.'
              : `Copies ${parts.join(' and ')}. No policy rule uses the copy until you add it to one.`}
          </span>
        </p>
      </div>
    </Modal>
  )
}

/* --- New zone ------------------------------------------------------------------------
   One field, then the zone page. The zone is stored when that page first saves. */
function NameOnlyModal({
  open,
  names,
  onClose,
  onCreate,
}: {
  open: boolean
  names: string[]
  onClose: () => void
  onCreate: (name: string) => void
}) {
  const [name, setName] = useState('')

  /* Cleared when it opens: the Modal only unmounts its children, so this state
     would otherwise keep the last name. */
  useEffect(() => {
    if (open) setName('')
  }, [open])

  const clean = name.trim()
  const taken = nameTaken(clean, names)
  const ok = !!clean && !taken
  const go = () => ok && onCreate(clean)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New zone"
      width={480}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="brand" disabled={!ok} onClick={go}>
            Continue
          </Button>
        </>
      }
    >
      <label className="bz7__field">
        <span>Name</span>
        <input
          type="text"
          value={name}
          autoFocus
          maxLength={NAME_MAX}
          placeholder="Pune office"
          aria-invalid={taken ? true : undefined}
          aria-describedby={taken ? 'bz7-new-err' : undefined}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              go()
            }
          }}
        />
        {/* The count under the name (owner, 25 Nov 2026: "Add character limit to all of the needed places"). */}
        <CharCount value={name} max={NAME_MAX} />
        {taken && (
          <span className="bz7__fielderr" id="bz7-new-err">
            {NAME_IN_USE}
          </span>
        )}
      </label>
    </Modal>
  )
}

/* --- IP networks ---------------------------------------------------------------------
   One field for addresses, blocks, ranges and ASNs. */

/* `CURRENT_IP` stood here; it is in zone-entries.ts now, where the Locations
   tab's Quick add reads the same address to find where this session is. */

const QUICK: { label: string; value: string; hint: string }[] = [
  { label: 'My current IP', value: CURRENT_IP, hint: 'The address this session comes from' },
]

/* `AcceptsNote` and `PlacesNote` stood here: "What you can add", one example
   per line in monospace — India, Maharashtra, Pune, Within 25 km of Pune. They
   moved to zone-notes.tsx as the Classic version of `ZoneNote` (owner, 1 Oct
   2026: "have the old one as a classic as we used to have"), and on 16 Oct
   2026 Classic and Blue became the kit's one `Note` there, beside the sticky
   note behind the head's Note style switch. */

/* Focus the item now at `index` in a section's list, or the one before it, or
   the section's add control. Used after a remove takes the focused row away.
   Takes the ref, not the element: removing the last row swaps the section for
   its empty state, and the element the remove started in is gone by then. */
function focusInSection(sectionRef: RefObject<HTMLElement | null>, selector: string, index: number) {
  window.setTimeout(() => {
    const section = sectionRef.current
    if (!section?.isConnected) return
    const items = section.querySelectorAll<HTMLElement>(selector)
    const target =
      items[index] ?? items[index - 1] ?? section.querySelector<HTMLElement>('.bz7__addrow, .bempty__action button')
    target?.focus({ preventScroll: true })
  }, 0)
}

/* One line of the IP networks list: a field, and the draft entry it stands for. */
interface NetRow {
  key: number
  /** What the field shows: the entry as stored, or what is being typed over it. */
  text: string
  /** The draft entry this row holds, or null while it holds nothing yet. */
  value: string | null
  err: string | null
  /** The Access pick of a row not yet in the zone (rollout `zoneBlacklist`): set while typing, applied when it commits. */
  deny?: boolean
}

let netRowSeq = 0
const netRow = (value: string): NetRow => ({ key: ++netRowSeq, text: value, value, err: null })

const ALREADY_IN = 'Already in this zone.'
/* An address or network inside one the zone already holds is refused, as a
   place inside a listed country is; a wider one added later keeps the narrower
   rows, each with a quiet "In …" pill (testers' sheet, 28 Nov; the 23 Sep
   locations ruling). */
const IP_COVERED: boolean = shows('ipCoveredByRange')
const coveredByText = (entry: string) => `Already covered by ${entry}.`

const unreadMessage = (bad: string[]) =>
  bad.length === 1 ? explainBadEntry(bad[0]) : `${bad.length} entries could not be read.`

export function AddressSection({
  draft,
  onChange,
  onPending,
  saving = false,
}: {
  draft: Zone
  onChange: (z: Zone) => void
  /** Told how many rows hold text that is not in the draft, and how many of those failed. */
  onPending?: (p: Pending) => void
  /** The page's own save footer is up and holds the view's one orange button. */
  saving?: boolean
}) {
  const sectionRef = useRef<HTMLElement | null>(null)
  const [filter, setFilter] = useState('')
  /* Rows committed while a filter was on. They stay shown until the filter
     changes, whether or not their new entry matches it: a fixed entry that no
     longer matches would otherwise vanish from under the caret, and take focus
     with it, the moment Enter or a blur commits it. */
  const [stay, setStay] = useState<ReadonlySet<number>>(() => new Set())
  const changeFilter = (next: string) => {
    setFilter(next)
    setStay(new Set())
  }
  /* What the last add did, so a large paste reports how much landed. */
  const [note, setNote] = useState<string | null>(null)

  /* Every entry is a field, all the time. There was a display row that opened
     into an editor on click, a pencil that appeared on hover, and a tick to
     confirm; for a list of short strings that was three states to learn where
     one does. Click a row and you are typing in it. A row commits when it is
     left or on Enter, and one that cannot be read keeps its text and says why
     under it. Addresses first, then ASNs, as the draft files them. */
  const [rows, setRows] = useState<NetRow[]>(() => [...draft.ip, ...draft.asn].map(netRow))

  /* Kept level with the draft when something else changes it: Quick add, or
     Remove all. A row whose entry left the draft goes; an entry with no row gets
     one at the end. A row that holds nothing yet is somebody typing, and stays. */
  useEffect(() => {
    setRows((rs) => {
      const entries = [...draft.ip, ...draft.asn]
      const inDraft = new Set(entries)
      const kept = rs.filter((r) => r.value === null || inDraft.has(r.value))
      const held = new Set(kept.map((r) => r.value))
      const missing = entries.filter((v) => !held.has(v))
      return kept.length === rs.length && missing.length === 0 ? rs : [...kept, ...missing.map(netRow)]
    })
  }, [draft.ip, draft.asn])

  const typed = rows.filter((r) => r.text.trim() !== '' && r.text !== r.value).length
  const unread = rows.filter((r) => r.text.trim() !== '' && r.err !== null).length
  useEffect(() => {
    onPending?.({ typed, unread })
  }, [typed, unread, onPending])
  /* A section that unmounts takes its rows with it. */
  useEffect(() => () => onPending?.({ typed: 0, unread: 0 }), [onPending])

  const patchRow = (key: number, patch: Partial<NetRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const addRow = () => {
    /* It starts on the last pick made, so a run of blacklisted addresses is typed without picking Deny each time. */
    const row: NetRow = { key: ++netRowSeq, text: '', value: null, err: null, ...(ZONE_BLACKLIST && nextDeny ? { deny: true } : {}) }
    setRows((rs) => [...rs, row])
    /* Scrolled to, not only focused: in a long list the new row is below the fold. */
    window.setTimeout(() => sectionRef.current?.querySelector<HTMLElement>(`[data-row="${row.key}"]`)?.focus(), 0)
  }

  /* The draft's two lists without one entry. */
  const without = (value: string | null) =>
    value === null
      ? { ip: draft.ip, asn: draft.asn }
      : { ip: draft.ip.filter((x) => x !== value), asn: draft.asn.filter((x) => x !== value) }

  /* Only while a filter narrows the list: without one every row shows anyway. */
  const keepShown = (keys: number[]) => {
    if (filter.trim()) setStay((s) => new Set([...s, ...keys]))
  }

  /* Commits one row into the draft. Says whether it landed, failed and kept its
     text, or took the row away with it. */
  const commitRow = (key: number, denyNow?: boolean): 'clean' | 'error' | 'dropped' => {
    const row = rows.find((r) => r.key === key)
    if (!row) return 'dropped'
    /* A new row's Access pick goes in with its entries (owner, 1 Dec 2026: "let the user see and activate it when they
       start adding the IP"). */
    const wantDeny = ZONE_BLACKLIST && row.value === null && (denyNow ?? row.deny ?? false)
    const denied = (z: Zone, entries: string[]) => (wantDeny ? entries.reduce((acc, e) => withDeny(acc, denyKey.net(e), true), z) : z)
    const raw = row.text.trim()
    const base = without(row.value)
    /* Split the way a paste is split, so "10.0.0.1," is one entry and not a typo. */
    const parsed = parseEntries(raw, [], [])
    const tokens = parsed.ip.length + parsed.asn.length + parsed.bad.length

    /* Emptied: a new row goes, and an entry cleared out of its row leaves the zone. */
    if (tokens === 0) {
      if (row.value !== null) onChange({ ...draft, ...base })
      setRows((rs) => rs.filter((r) => r.key !== key))
      return 'dropped'
    }

    const single = tokens === 1 ? (parsed.ip[0] ?? parsed.asn[0] ?? null) : null

    /* The same entry, give or take case and spacing. Nothing to commit, and the
       row shows it as stored, so a click in and out never reads as an edit. */
    if (row.value !== null && single !== null && single === normaliseEntry(row.value)) {
      if (row.text !== row.value || row.err) patchRow(key, { text: row.value, err: null })
      return 'clean'
    }

    if (tokens === 1) {
      /* Not readable: the text stays to be fixed, and the draft keeps what this row held. */
      if (single === null) {
        patchRow(key, { err: explainBadEntry(parsed.bad[0]) })
        return 'error'
      }
      if (hasEntry([...base.ip, ...base.asn], single)) {
        patchRow(key, { err: ALREADY_IN })
        return 'error'
      }
      const cover = IP_COVERED ? coveringEntry(base.ip, single) : null
      if (cover) {
        patchRow(key, { err: coveredByText(cover) })
        return 'error'
      }
      const asAsn = parsed.asn.length === 1
      const wasAsn = row.value !== null && draft.asn.includes(row.value)
      let { ip, asn } = base
      if (row.value !== null && asAsn === wasAsn) {
        /* Same kind: replaced where it stood, so a fixed typo is not a remove and a re-add. */
        if (asAsn) asn = draft.asn.map((x) => (x === row.value ? single : x))
        else ip = draft.ip.map((x) => (x === row.value ? single : x))
      } else if (asAsn) {
        asn = [...base.asn, single]
      } else {
        ip = [...base.ip, single]
      }
      const next = { ...draft, ip, asn }
      onChange(row.value !== null && asAsn === wasAsn ? renameDeny(next, denyKey.net(row.value), denyKey.net(single)) : denied(next, [single]))
      patchRow(key, { text: single, value: single, err: null, deny: undefined })
      keepShown([key])
      setNote(null)
      return 'clean'
    }

    /* Several at once, pasted or typed. What reads joins the zone in place of
       what this row held; what does not stays in the row, with the reason. */
    const res = parseEntries(raw, base.ip, base.asn)
    const added = [...res.ip.slice(base.ip.length), ...res.asn.slice(base.asn.length)]
    if (added.length === 0) {
      patchRow(key, res.bad.length > 0 ? { text: res.bad.join(' '), err: unreadMessage(res.bad) } : { err: ALREADY_IN })
      setNote(null)
      return 'error'
    }

    onChange(denied({ ...draft, ip: res.ip, asn: res.asn }, added))
    setNote(`${added.length} ${added.length === 1 ? 'entry' : 'entries'} added`)
    if (res.bad.length > 0) {
      /* The added ones land above the row still being fixed, which stays where the caret is. */
      const fresh = added.map(netRow)
      const left = { text: res.bad.join(' '), value: null, err: unreadMessage(res.bad) }
      setRows((rs) => rs.flatMap((r) => (r.key === key ? [...fresh, { ...r, ...left }] : [r])))
      keepShown(fresh.map((r) => r.key))
      return 'error'
    }
    const [first, ...rest] = added
    const fresh = rest.map(netRow)
    setRows((rs) => rs.flatMap((r) => (r.key === key ? [{ ...r, text: first, value: first, err: null }, ...fresh] : [r])))
    keepShown([key, ...fresh.map((r) => r.key)])
    return 'clean'
  }

  /* The filter only exists once the list is long enough to lose something in,
     and it only applies while its box is on screen. */
  const filterOn = draft.ip.length + draft.asn.length > 8
  useEffect(() => {
    if (!filterOn && filter) setFilter('')
  }, [filterOn, filter])
  const needle = filterOn ? filter.trim().toLowerCase() : ''
  /* Matched on the field's text or on the entry it holds, so a row being retyped
     does not vanish under the caret, and a row committed under this filter stays
     (see `stay`). A row that holds nothing yet always shows. */
  const shown = needle
    ? rows.filter(
        (r) =>
          r.value === null ||
          stay.has(r.key) ||
          r.text.toLowerCase().includes(needle) ||
          r.value.toLowerCase().includes(needle),
      )
    : rows
  /* Counted without the empty row that always shows, which removes nothing. */
  const shownCount = shown.filter((r) => r.value !== null || r.text.trim() !== '').length

  const removeRow = (key: number) => {
    const row = rows.find((r) => r.key === key)
    if (!row) return
    const at = shown.findIndex((r) => r.key === key)
    if (row.value !== null) onChange({ ...draft, ...without(row.value) })
    setRows((rs) => rs.filter((r) => r.key !== key))
    /* The next row's field, else the one before, else Add IP. */
    focusInSection(sectionRef, '.bz7__rowin', Math.max(at, 0))
  }

  /* The field now at `index`, else the add control: forward only, unlike
     focusInSection, because this follows a Tab and Tab does not go back up. */
  const focusForward = (index: number) =>
    window.setTimeout(() => {
      const section = sectionRef.current
      if (!section?.isConnected) return
      const target =
        section.querySelectorAll<HTMLElement>('.bz7__rowin')[index] ??
        section.querySelector<HTMLElement>('.bz7__addrow, .bempty__action button')
      target?.focus({ preventScroll: true })
    }, 0)

  /* With a filter on, only the rows shown are removed. */
  const removeShown = () => {
    const keys = new Set(shown.map((r) => r.key))
    const gone = new Set(shown.flatMap((r) => (r.value === null ? [] : [r.value])))
    onChange({ ...draft, ip: draft.ip.filter((x) => !gone.has(x)), asn: draft.asn.filter((x) => !gone.has(x)) })
    setRows((rs) => rs.filter((r) => !keys.has(r.key)))
    changeFilter('')
    setNote(null)
    focusInSection(sectionRef, '.bz7__rowin', 0)
  }

  const quick = (
    <div className="bz7__quick">
      <span>Quick add</span>
      {QUICK.map((q) => {
        const already = hasEntry(draft.ip, q.value)
        return (
          <button
            key={q.value}
            type="button"
            className={`bz7__quickbtn ${already ? 'is-in' : ''}`}
            disabled={already}
            title={q.hint}
            /* Keeps a row being typed from committing, and moving the button, before the click lands. */
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange({ ...draft, ip: [...draft.ip, q.value] })}
          >
            {already ? (
              <Check size={12} strokeWidth={2.6} aria-hidden />
            ) : (
              <Plus size={12} strokeWidth={2.4} aria-hidden />
            )}
            {q.label}
            <code>{q.value}</code>
          </button>
        )
      })}
    </div>
  )

  if (draft.ip.length + draft.asn.length === 0 && rows.length === 0) {
    return (
      <section className="bz7__sec bz7__sec--empty" ref={sectionRef}>
        <EmptyState
          compact
          icon={Network}
          title="No IP networks yet"
          blurb="Add addresses, CIDR blocks, ranges or ASNs. Left empty, any network matches."
          action={
            <>
              <Button variant={saving ? 'secondary' : 'brand'} icon={Plus} onClick={addRow}>
                Add IP
              </Button>
              {quick}
            </>
          }
        />
      </section>
    )
  }

  return (
    <section className={ZONE_BLACKLIST ? 'bz7__sec bz7__sec--access' : 'bz7__sec'} ref={sectionRef}>
      {filterOn && (
        <div className="bz7__listbar">
          <SearchBox block value={filter} onChange={changeFilter} placeholder="Filter entries…" label="Filter entries" />
          <Button variant="danger" size="sm" disabled={shownCount === 0} onClick={removeShown}>
            {needle ? `Remove ${shownCount} shown` : 'Remove all'}
          </Button>
        </div>
      )}

      {needle && shown.length === 0 ? (
        <NoMatches compact noun="entries" query={filter} onClear={() => changeFilter('')} />
      ) : (
        <ul className={`bz7__fields ${filterOn ? 'is-scroll' : ''}`}>
          {shown.map((r) => {
            const errId = `bz7-net-err-${r.key}`
            /* What the row holds, said inside it at the right as a Locations
               row says "City" — and read off the text, so it follows typing.
               Nothing while the row reads as no single entry. */
            const kind = entryKind(r.text)
            const kindId = `bz7-net-kind-${r.key}`
            /* Not a warning, as a covered place is not: the zone still matches what it says. */
            const inside =
              IP_COVERED && r.value !== null && !r.err && r.text === r.value
                ? coveringEntry(draft.ip.filter((x) => x !== r.value), r.value)
                : null
            const describedBy = [r.err ? errId : null, kind ? kindId : null].filter(Boolean).join(' ')
            /* The Access pick waits for an entry the zone can hold: nothing typed, a typo or a refused entry keeps it off. */
            const typed = parseEntries(r.text.trim(), [], [])
            const valid = !r.err && typed.bad.length === 0 && typed.ip.length + typed.asn.length > 0
            return (
              <li key={r.key}>
                <div className="bz7__fieldline">
                  <span className="bz7__inwrap">
                    <input
                      type="text"
                      className="bz7__rowin"
                      data-row={r.key}
                      value={r.text}
                      placeholder={r.value === null ? '10.0.0.1, 192.168.0.0/24, AS15169' : undefined}
                      aria-label="IP address, network or ASN"
                      aria-invalid={r.err ? true : undefined}
                      aria-describedby={describedBy || undefined}
                      autoComplete="off"
                      spellCheck={false}
                      onChange={(e) => patchRow(r.key, { text: e.target.value, err: null })}
                      /* A one-line field drops the line breaks out of a pasted list,
                         which glues "10.0.0.1" and "10.0.0.2" into one unreadable
                         entry. Each line becomes a comma instead. */
                      onPaste={(e) => {
                        const pasted = e.clipboardData.getData('text')
                        if (!/[\r\n]/.test(pasted)) return
                        e.preventDefault()
                        const el = e.currentTarget
                        const from = el.selectionStart ?? el.value.length
                        const to = el.selectionEnd ?? from
                        const flat = pasted.trim().replace(/\s*[\r\n]+\s*/g, ', ')
                        patchRow(r.key, { text: el.value.slice(0, from) + flat + el.value.slice(to), err: null })
                      }}
                      /* Committed on the way out: a filled row left behind is an
                         entry somebody believes they added.
                         Tab out of an empty row lands on that row's own trash
                         button, and the commit then drops the row and the button
                         with it, which leaves focus on the page body. So when the
                         row goes and focus was headed into it, focus carries on
                         forward: the row that took its place, else Add IP. */
                      onBlur={(e) => {
                        const to = e.relatedTarget
                        /* Into the row's own Access pick: the row stays open, so an empty row is not dropped under it. */
                        if (to instanceof Element && to.closest('.bz7__accesscol') && e.currentTarget.closest('li')?.contains(to)) return
                        const within = to instanceof Node && !!e.currentTarget.closest('li')?.contains(to)
                        const at = shown.findIndex((x) => x.key === r.key)
                        if (commitRow(r.key) === 'dropped' && within) focusForward(at)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          /* An empty new row is already the next row. */
                          if (r.value === null && !r.text.trim()) return
                          const at = shown.findIndex((x) => x.key === r.key)
                          const last = at === shown.length - 1
                          const done = commitRow(r.key)
                          if (done === 'clean' && last) addRow()
                          else if (done === 'dropped') focusInSection(sectionRef, '.bz7__rowin', at)
                        }
                        if (e.key === 'Escape') {
                          if (r.value === null && !r.text.trim()) {
                            e.preventDefault()
                            removeRow(r.key)
                          } else if (r.value !== null && r.text !== r.value) {
                            /* Back to the entry as stored. */
                            e.preventDefault()
                            patchRow(r.key, { text: r.value, err: null })
                          }
                        }
                      }}
                    />
                    {kind && (
                      <span className="bz7__placekind bz7__netkind" id={kindId}>
                        {kind}
                      </span>
                    )}
                  </span>
                  {ZONE_BLACKLIST &&
                    (!valid ? (
                      <AccessOff deny={r.value !== null ? isDenied(draft, denyKey.net(r.value)) : !!r.deny} why="Enter a valid address, network or ASN first" />
                    ) : r.value !== null ? (
                      <AccessPick draft={draft} entryKey={denyKey.net(r.value)} name={r.value} onChange={onChange} />
                    ) : (
                      <span className={accessClass(!!r.deny)}>
                        <Picker
                          size="md"
                          label={`Access for ${r.text.trim() || 'the new entry'}`}
                          value={r.deny ? 'deny' : 'allow'}
                          options={ACCESS_OPTIONS}
                          onChange={(v) => {
                            const deny = v === 'deny'
                            rememberAccess(deny)
                            patchRow(r.key, { deny })
                            /* A filled row goes in with its pick at once; an empty one keeps the pick for what is typed. */
                            if (r.text.trim()) commitRow(r.key, deny)
                          }}
                        />
                      </span>
                    ))}
                  {/* The mousedown would blur the field first, and a blur commits:
                      an empty row would unmount this button before the click. */}
                  <span className="bz7__rowdel" onMouseDown={(e) => e.preventDefault()}>
                    <IconButton
                      icon={Trash2}
                      tone="danger"
                      size="sm"
                      label={`Remove ${r.text.trim() || 'this row'}`}
                      onClick={() => removeRow(r.key)}
                    />
                  </span>
                </div>
                {r.err && (
                  <p className="bz7__rowerr" id={errId}>
                    {r.err}
                  </p>
                )}
                {/* Under the field, where a reason goes: beside it, a range's name pushed the address out of view. */}
                {inside && <p className="bz7__rownote">In {inside}</p>}
              </li>
            )
          })}
        </ul>
      )}

      <button type="button" className="bz7__addrow" onMouseDown={(e) => e.preventDefault()} onClick={addRow}>
        <CirclePlus size={16} strokeWidth={1.9} aria-hidden />
        Add IP
      </button>

      {quick}

      {note && (
        <p className="bz7__note" role="status">
          {note}
          <button type="button" onClick={() => setNote(null)} aria-label="Dismiss">
            <X size={12} strokeWidth={2.2} />
          </button>
        </p>
      )}
    </section>
  )
}

/* --- Locations -----------------------------------------------------------------------
   The same list as IP networks: a field per place, the same remove beside each,
   and Add location under them, so the two tabs read as one kind of list.

   A place is chosen from the catalogue rather than typed, so its field is a
   search. Add location opens an empty one at the end; clicking a place's field
   turns that field into a search for the place to put in its stead. A search
   that is left without a pick leaves the zone as it was.

   A range is a city and a distance around it, "25 km around Pune" — and it is
   not a second kind of row any more (owner, 22 Sep 2026: "no need for two
   buttons: whenever the user adds a location, add a dedicated range field with
   it, set to zero by default"). Every city row carries a Range field. At 0 it
   is the city; any distance makes it "Within N km of" the city, and 0 again
   makes it the city once more. Countries and states have no range: a circle
   is drawn around a point, and a country is not one. */

/** One row of the list. A place's id is its kind and name: a state and a city
    can share a name (Berlin). A range's is its centre and not its distance, so
    a new distance keeps the row, and the focus in its distance field. */
type PlaceRow = { id: string; kind: PlaceList; v: string; label: string }
type RangeRow = { id: string; kind: 'range'; v: string; range: ZoneRange }
type Chosen = PlaceRow | RangeRow

/* `LIST_OF`, `Refusal` and `placeRefusal` are in zone-entries.ts now (1 Oct
   2026), beside the current-location Quick add that asks the same question. */

/** What a search adds. One kind now: a range is a city's distance field, not a search. */
type SearchMode = 'place'

/** The one open search row: a new place or range at the end, or a stand-in for a chosen one. */
interface PlaceSearch {
  key: number
  mode: SearchMode
  /** The id of the row this search would replace, or null for a new one. */
  replacing: string | null
  q: string
}

let placeSearchSeq = 0

const rangeId = (r: ZoneRange) => `range:${r.placeId ?? `${r.lat},${r.lon}`}`

function chosenPlaces(l: ZoneLocation): Chosen[] {
  const rows = (kind: PlaceList, label: string) => l[kind].map((v): PlaceRow => ({ id: `${kind}:${v}`, kind, v, label }))
  const cityRows: Chosen[] = rows('cities', 'City')
  const seen = new Set<string>()
  for (const r of l.ranges) {
    /* Two ranges on one centre cannot be added here, but a zone made elsewhere may hold them. */
    let id = rangeId(r)
    for (let n = 2; seen.has(id); n += 1) id = `${rangeId(r)}#${n}`
    seen.add(id)
    cityRows.push({ id, kind: 'range', v: r.label, range: r })
  }
  /* A city with a distance and one without are ONE list, by name: giving a city
     a distance moves it from `cities` to `ranges`, and a list in storage order
     would move the row out from under the number being typed. */
  cityRows.sort((a, b) => a.v.localeCompare(b.v))
  return [...rows('countries', 'Country'), ...rows('states', 'State'), ...cityRows]
}

/* One city row, whichever list it is stored in — so the field being typed in
   survives the move between them. */
const cityKey = (c: Chosen) => (c.kind === 'range' || c.kind === 'cities' ? `city:${c.v}` : c.id)

/* The catalogue city of this name, for a range drawn around it. */
const cityNamed = (name: string) => PLACES.find((p) => p.kind === 'city' && p.name === name) ?? null

/* The location without one of its rows. */
function withoutPlace(l: ZoneLocation, c: Chosen): ZoneLocation {
  if (c.kind === 'range') return { ...l, ranges: l.ranges.filter((r) => r !== c.range) }
  return { ...l, [c.kind]: l[c.kind].filter((x) => x !== c.v) }
}

const REFUSAL: Record<SearchMode, (p: Place, l: ZoneLocation) => Refusal> = {
  place: placeRefusal,
}

const findPlaces = (q: string, _mode: SearchMode) => searchPlaces(q, 12)

/* `p` added to the location, or put in place of `replacing`. The caller has
   checked `placeRefusal` against the location without `replacing`. */
function withPlace(l: ZoneLocation, p: Place, replacing: Chosen | null): ZoneLocation {
  const list = LIST_OF[p.kind]
  let next: ZoneLocation
  if (replacing?.kind === list) {
    /* The same kind: swapped where it stood, so the list does not reorder under the edit. */
    next = { ...l, [list]: l[list].map((x) => (x === replacing.v ? p.name : x)) }
  } else {
    const base = replacing ? withoutPlace(l, replacing) : l
    next = { ...base, [list]: [...base[list], p.name] }
  }
  /* Nothing is swept away. Adding India used to delete every Indian city and
     state in the list (owner, 23 Sep 2026: "don't remove the things I added —
     twelve cities and then India, and undoing it means adding twelve cities
     again"). They stay, each marked as covered by the wider place, so removing
     the country leaves them exactly as they were. A covered row changes
     nothing about what the zone matches: the country already matches it. */
  return next
}

/* The first hit that can be picked, so Enter on a fresh query does not land on "Added". */
const firstOpenHit = (hits: Place[], l: ZoneLocation, mode: SearchMode) =>
  Math.max(0, hits.findIndex((p) => !REFUSAL[mode](p, l)))

/* What brings a search of this mode back: its add control under the list, or
   its button in the empty state. */
const addSel = (mode: SearchMode) => `button[data-add="${mode}"], [data-add="${mode}"] button`

/* The place this session's address is in, for Locations' Quick add (owner,
   1 Oct 2026: "add an option for add my current location"). The SAME address
   the IP networks tab offers, put through the same lookup zone matching uses
   for a sign-in's place — so the place offered here is the place a sign-in
   from this session would be matched at. Constant, as the address is. */
const HERE: Place | null = placeAtAddress(CURRENT_IP)

export function PlaceSection({
  draft,
  onChange,
  saving = false,
}: {
  draft: Zone
  onChange: (z: Zone) => void
  /** The page's own save footer is up and holds the view's one orange button. */
  saving?: boolean
}) {
  const sectionRef = useRef<HTMLElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const kmUid = useId()
  const [search, setSearch] = useState<PlaceSearch | null>(null)
  const [cursor, setCursor] = useState(0)
  const l = draft.location
  const chosen = chosenPlaces(l)

  /* A search standing in for a row that has since gone is no search at all. */
  const replacing = search?.replacing ? (chosen.find((c) => c.id === search.replacing) ?? null) : null
  const open = search && (search.replacing === null || replacing) ? search : null
  const q = open?.q ?? ''
  const mode: SearchMode = open?.mode ?? 'place'
  const hits = useMemo(() => findPlaces(q, mode), [q, mode])
  const refusal = REFUSAL[mode]
  /* Hits are checked against the zone without the row being replaced, so that
     place is offered back, and a place inside it is not refused as covered by it. */
  const base = replacing ? withoutPlace(l, replacing) : l

  /* The list shows about six of its twelve hits, so a cursor moved by the keyboard,
     or reset by typing, is scrolled into view: Enter must not add a place the user
     cannot see. Not one moved by the pointer, which is already over what it
     points at, and scrolling under a resting pointer would move the cursor again.
     Before the empty state's return, so the hooks run in the same order. */
  const cursorByPointer = useRef(false)
  const openKey = open?.key
  useEffect(() => {
    if (cursorByPointer.current) {
      cursorByPointer.current = false
      return
    }
    if (openKey === undefined) return
    document.getElementById(`bz7-place-hits-${openKey}-${cursor}`)?.scrollIntoView({ block: 'nearest' })
  }, [cursor, openKey, q])

  const put = (next: ZoneLocation) => onChange({ ...draft, location: next })

  /* After the render that moved things: the element a selector names in this section. */
  const focusLater = (selector: string) =>
    window.setTimeout(() => sectionRef.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }), 0)

  /* The row now at `index`, else the one before it, else Add location, or the
     empty state's button once the last place has gone. A row's field: the
     place's button, a range's city, or the search's input. */
  const focusRow = (index: number) =>
    window.setTimeout(() => {
      const section = sectionRef.current
      if (!section?.isConnected) return
      const rows = section.querySelectorAll<HTMLElement>('.bz7__fields > li')
      const row = rows[index] ?? rows[index - 1]
      const target = row
        ? (row.querySelector<HTMLElement>('button.bz7__place, input') ??
          row.querySelector<HTMLElement>('button'))
        : section.querySelector<HTMLElement>('.bz7__addrow, .bempty__action button')
      target?.focus({ preventScroll: true })
    }, 0)

  const openNew = (m: SearchMode) => {
    /* One search at a time: a second Add location goes back to the one already open. */
    if (open && open.replacing === null && open.mode === m) {
      inputRef.current?.focus()
      return
    }
    setSearch({ key: ++placeSearchSeq, mode: m, replacing: null, q: '' })
    setCursor(0)
  }

  const openReplace = (c: Chosen) => {
    const m: SearchMode = 'place'
    setSearch({ key: ++placeSearchSeq, mode: m, replacing: c.id, q: c.v })
    setCursor(firstOpenHit(findPlaces(c.v, m), withoutPlace(l, c), m))
  }

  /* Closes the search with this key, if it is still the open one: the blur from a
     field that a pick has already replaced must not close the next one. */
  const close = (key: number) => setSearch((s) => (s?.key === key ? null : s))

  const pick = (p: Place, via: 'enter' | 'click') => {
    if (!open || refusal(p, base)) return
    /* A city with a distance, changed to another city, keeps its distance. */
    if (replacing?.kind === 'range' && p.kind === 'city') {
      const next = withRange(l, p, replacing.range)
      /* Its own city picked again is no edit, so the draft is left as it was. */
      if (next !== l) put(next)
      setSearch(null)
      focusLater(`[data-place="${CSS.escape(next === l ? replacing.id : rangeId(rangeAt(p, replacing.range.km)))}"]`)
      return
    }
    /* A new place starts on the last pick made, as a new IP row does. A place being changed keeps its own. */
    const placed = withPlace(l, p, replacing)
    if (ZONE_BLACKLIST && nextDeny && open.replacing === null) onChange(withDeny({ ...draft, location: placed }, denyKey.place(p.kind, p.name), true))
    else put(placed)
    if (via === 'enter' && open.replacing === null) {
      /* As Enter on the last IP row: the next row, ready, so four countries are four Returns. */
      setSearch({ key: ++placeSearchSeq, mode: 'place', replacing: null, q: '' })
      setCursor(0)
    } else {
      setSearch(null)
      /* The field became the place: focus stays on that row. */
      focusLater(`[data-place="${CSS.escape(`${LIST_OF[p.kind]}:${p.name}`)}"]`)
    }
  }

  const remove = (c: Chosen) => {
    const at = chosen.findIndex((x) => x.id === c.id)
    put(withoutPlace(l, c))
    if (search?.replacing === c.id) setSearch(null)
    focusRow(at)
  }

  /* A city's distance. From 0 it becomes a range around the city; back to 0 it
     is the city again. Stored in whichever list says what it now is. */
  /* The distance and its unit are one answer, so both arrive together: the
     number box sends the unit it is showing, the unit dropdown sends the
     number already there. Zero still means "the city itself", whichever unit
     is on screen, and the row goes back to being a plain city. */
  const setCityKm = (c: Chosen, km: number, unit: DistanceUnit = 'km') => {
    /* Under CITY_RANGE_ONE nothing goes under 1, so a range never turns back into a plain city; and a plain city,
       which already reads "1 km", is left as it is until the number or the unit really changes. */
    if (CITY_RANGE_ONE) {
      km = Math.max(km, CITY_RANGE_MIN)
      if (c.kind === 'cities' && km === CITY_RANGE_MIN && unit === 'km') return
    }
    if (c.kind === 'range') {
      if (km > 0) put({ ...l, ranges: l.ranges.map((r) => (r === c.range ? { ...r, km, unit } : r)) })
      else put({ ...l, ranges: l.ranges.filter((r) => r !== c.range), cities: [...l.cities, c.range.label] })
      return
    }
    if (c.kind !== 'cities' || km <= 0) return
    const p = cityNamed(c.v)
    if (!p) return
    put({ ...l, cities: l.cities.filter((x) => x !== c.v), ranges: [...l.ranges, { ...rangeAt(p, km), unit }] })
  }

  /* Quick add, as on IP networks: one chip, "My current location Pune". It
     adds the place as Add location would — a city at range 0 — and focus goes
     to its new row. Already in the zone (Pune with a distance is still Pune),
     or inside a wider place that is, it says so and adds nothing, as the IP
     chip does for an address already listed. No chip when the lookup names no
     place for the address. */
  const hereNo = HERE ? placeRefusal(HERE, l) : null
  const quickHere = HERE && (
    <div className="bz7__quick">
      <span>Quick add</span>
      <button
        type="button"
        className={`bz7__quickbtn ${hereNo ? 'is-in' : ''}`}
        disabled={!!hereNo}
        title={
          hereNo?.kind === 'added'
            ? 'Already in this zone'
            : hereNo?.kind === 'covered'
              ? `Covered by ${hereNo.by}`
              : "Where this session's IP address is"
        }
        /* Keeps an open search from closing, and moving this, before the click lands. */
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          const next = withCurrentPlace(l, HERE)
          if (!next) return
          put(next)
          focusLater(`[data-place="${CSS.escape(`${LIST_OF[HERE.kind]}:${HERE.name}`)}"]`)
        }}
      >
        {hereNo ? <Check size={12} strokeWidth={2.6} aria-hidden /> : <Plus size={12} strokeWidth={2.4} aria-hidden />}
        My current location
        <span className="bz7__quickval">{hereNo?.kind === 'covered' ? `${HERE.name}, in ${hereNo.by}` : HERE.name}</span>
      </button>
    </div>
  )

  if (chosen.length === 0 && !open) {
    return (
      <section className="bz7__sec bz7__sec--empty" ref={sectionRef}>
        <EmptyState
          compact
          icon={Globe}
          title="No locations yet"
          blurb="Add countries, states or cities, and give a city a range to cover the area around it. Left empty, any location matches."
          action={
            /* A span, because the kit's Button takes no data attributes and Escape
               from a search comes back to the button that opened it. */
            <>
              <span className="bz7__emptyadds">
                <span data-add="place">
                  <Button variant={saving ? 'secondary' : 'brand'} icon={Plus} onClick={() => openNew('place')}>
                    Add location
                  </Button>
                </span>
              </span>
              {quickHere}
            </>
          }
        />
      </section>
    )
  }

  /* The search field, in a new row at the end or in the row it would replace. */
  const searchLine = (s: PlaceSearch, c: Chosen | null) => {
    const listId = `bz7-place-hits-${s.key}`
    const showHits = s.q.trim() !== ''
    return (
      <div className="bz7__fieldline">
        <div className={HITS_OVER_BAR ? 'bz7__combo is-over-bar' : 'bz7__combo'}>
          {/* The whole label reads as the field, but only the input takes focus: a
              mousedown on the icon or the padding would blur the input, and a blur
              closes the search before the label's click could hand focus back. */}
          <label
            className="bz7__rowin bz7__place bz7__placesearch"
            onMouseDown={(e) => {
              if (e.target !== inputRef.current) e.preventDefault()
            }}
          >
            <Search size={14} strokeWidth={1.9} aria-hidden />
            <input
              ref={inputRef}
              type="text"
              value={s.q}
              /* The row or the button that opened this search is gone in the same render. */
              autoFocus
              placeholder="Search a country, state or city"
              aria-label={c ? `Replace ${c.v}` : 'Search places'}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={showHits}
              aria-controls={showHits ? listId : undefined}
              aria-activedescendant={showHits && hits.length > 0 ? `${listId}-${cursor}` : undefined}
              autoComplete="off"
              spellCheck={false}
              /* Selected, so typing replaces the name and an arrow key keeps it. */
              onFocus={(e) => {
                if (c) e.currentTarget.select()
              }}
              onChange={(e) => {
                const text = e.target.value
                setSearch((cur) => (cur?.key === s.key ? { ...cur, q: text } : cur))
                setCursor(firstOpenHit(findPlaces(text, s.mode), base, s.mode))
              }}
              /* Left without a pick, nothing is half added: a new row goes, and a
                 row being replaced shows its place again. Tab from a new row lands
                 on its own remove, which goes with the row, so focus carries on to
                 the add control that opened it. */
              onBlur={(e) => {
                const to = e.relatedTarget
                const within = to instanceof Node && !!e.currentTarget.closest('li')?.contains(to)
                close(s.key)
                if (within && !c) focusLater(addSel(s.mode))
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  close(s.key)
                  /* Back to the place this stood in for, or on to what brings the search back. */
                  focusLater(c ? `[data-place="${CSS.escape(c.id)}"]` : addSel(s.mode))
                  return
                }
                if (!hits.length) return
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setCursor((i) => (i + 1) % hits.length)
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setCursor((i) => (i - 1 + hits.length) % hits.length)
                } else if (e.key === 'Enter') {
                  e.preventDefault()
                  const p = hits[cursor]
                  if (p) pick(p, 'enter')
                }
              }}
            />
          </label>

          {showHits && (
            <ul
              className="bz7__hits"
              id={listId}
              role="listbox"
              aria-label="Place results"
              /* Keeps focus in the field, which closes on blur, through a click on
                 the list's own scrollbar or padding. */
              onMouseDown={(e) => e.preventDefault()}
            >
              {hits.length === 0 && (
                <li className="bz7__nohit">
                  No place matches “{s.q.trim()}”.
                </li>
              )}
              {hits.map((p, i) => {
                const no = refusal(p, base)
                return (
                  <li key={p.id} role="presentation">
                    <button
                      type="button"
                      role="option"
                      id={`${listId}-${i}`}
                      tabIndex={-1}
                      aria-selected={i === cursor}
                      aria-disabled={no ? true : undefined}
                      className={`bz7__hit ${i === cursor ? 'is-cursor' : ''} ${no ? 'is-off' : ''}`}
                      /* A move, not an enter: a keyboard scroll slides options under a
                         resting pointer, and that must not take the cursor back. */
                      onMouseMove={() => {
                        if (i === cursor) return
                        cursorByPointer.current = true
                        setCursor(i)
                      }}
                      onClick={() => pick(p, 'click')}
                    >
                      <MapPin size={13} strokeWidth={1.9} aria-hidden />
                      <span className="bz7__hitname">{p.name}</span>
                      <span className="bz7__hitctx">{placeContext(p)}</span>
                      {no?.kind === 'added' && (
                        <i className="bz7__hitnote">
                          <Check size={12} strokeWidth={2.6} aria-hidden /> Added
                        </i>
                      )}
                      {no?.kind === 'covered' && <i className="bz7__hitnote is-warn">Covered by {no.by}</i>}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <SearchRange {...searchRangeOf(c)} />
        {/* The Access pick, off until a place is chosen, as the Range beside it is. A place being changed shows its own pick. */}
        {ZONE_BLACKLIST && <AccessOff deny={c ? isDenied(draft, placeDenyKey(c)) : nextDeny} why="Choose a place first" />}
        {/* The mousedown would blur the field first, and a blur closes the search. */}
        <span className="bz7__rowdel" onMouseDown={(e) => e.preventDefault()}>
          <IconButton
            icon={Trash2}
            tone="danger"
            size="sm"
            label={c ? `Remove ${c.v}` : 'Remove this row'}
            onClick={() => {
              if (c) {
                remove(c)
              } else {
                setSearch(null)
                /* The row above, or with none, the button that opened this search,
                   as Escape and Tab from it do. */
                if (chosen.length > 0) focusRow(chosen.length)
                else focusLater(addSel(s.mode))
              }
            }}
          />
        </span>
      </div>
    )
  }

  /* Every row the same three parts (owner, 22 Sep 2026: "it's not visually
     balanced — add the range to states and countries as well; if we don't allow
     it, make it disabled"): the place and its kind, a Range column, the remove.
     A city's Range is live — 0 is the city, any distance the area around it. A
     country's or a state's is shown and disabled at 0: a circle is drawn around
     a point, and a country is not one. Its own column beside the place, not
     inside it, so every row's range lines up. */
  /* "In India", where a wider place in the same list already covers this one.
     Read from the location as it stands, so it appears and goes as the country
     is added and removed. */
  const coverNote = (c: Chosen): string | null => {
    const kind: Place['kind'] = c.kind === 'range' || c.kind === 'cities' ? 'city' : c.kind === 'states' ? 'state' : 'country'
    if (kind === 'country') return null
    const p = PLACES.find((x) => x.kind === kind && x.name === c.v)
    return p ? coveredBy(p, l) : null
  }

  const placeLine = (c: Chosen) => {
    const city = c.kind === 'range' || c.kind === 'cities'
    const key = cityKey(c)
    /* A city with no range reads the least a range can be: 0 where that is "the city itself", 1 under CITY_RANGE_ONE. */
    const km = c.kind === 'range' ? c.range.km : city ? CITY_RANGE_MIN : 0
    const unit: DistanceUnit = c.kind === 'range' ? unitOf(c.range) : 'km'
    const kind = city ? 'City' : (c as PlaceRow).label
    const covered = coverNote(c)
    return (
      <div className="bz7__fieldline">
        <button
          type="button"
          className="bz7__rowin bz7__place"
          data-place={c.id}
          aria-label={`Change ${c.v} (${kind.toLowerCase()})`}
          onClick={() => openReplace(c)}
        >
          <span className="bz7__placename">{c.v}</span>
          {/* Not a warning: the zone still matches exactly what it says. */}
          {covered && <span className="bz7__covered">In {covered}</span>}
          <span className="bz7__placekind">{kind}</span>
        </button>
        <fieldset
          className="bz7__rangecol"
          data-km={key}
          disabled={!city}
          title={city ? undefined : 'A range is drawn around a city'}
        >
          {/* The product's control (owner, 23 Sep 2026): the number typed in a
              plain box, the unit chosen beside it. It was a stepper with "km"
              printed inside, which offered no other unit and spent two arrows
              on a number nobody nudges one at a time. */}
          {CITY_RANGE_ONE && city ? (
            <RangeNumber
              id={`${kmUid}-${key}`}
              label={`Range around ${c.v}`}
              km={km}
              max={RANGE_MAX[unit]}
              onKm={(n) => setCityKm(c, n, unit)}
            />
          ) : (
            <input
              id={`${kmUid}-${key}`}
              className="bz7__rangenum"
              inputMode="numeric"
              aria-label={`Range around ${c.v}`}
              value={String(km)}
              onChange={(e) => {
                const digits = e.target.value.replace(/[^0-9]/g, '').slice(0, 4)
                setCityKm(c, Math.min(Number(digits || 0), RANGE_MAX[unit]), unit)
              }}
            />
          )}
          <Picker
            size="md"
            label={`Range unit for ${c.v}`}
            value={unit}
            options={DISTANCE_UNITS}
            onChange={(v) => setCityKm(c, km, v as DistanceUnit)}
          />
        </fieldset>
        {ZONE_BLACKLIST && <AccessPick draft={draft} entryKey={placeDenyKey(c)} name={c.v} onChange={onChange} />}
        {/* The same remove as an IP network row. Its mousedown keeps an open
            search from closing, and moving this row, before the click lands. */}
        <span className="bz7__rowdel" onMouseDown={(e) => e.preventDefault()}>
          <IconButton icon={Trash2} tone="danger" size="sm" label={`Remove ${c.v}`} onClick={() => remove(c)} />
        </span>
      </div>
    )
  }

  return (
    <section className={`bz7__sec bz7__sec--places${ZONE_BLACKLIST ? ' bz7__sec--access' : ''}`} ref={sectionRef}>
      {/* The columns' names, as a device profile's list has them. */}
      <div className="bz7__fieldline bz7__colhead" aria-hidden>
        <span className="bz7__colhead__place">Location</span>
        <span className="bz7__rangecol">Range</span>
        {ZONE_BLACKLIST && <span className="bz7__accesscol">Access</span>}
        <span className="bz7__rowdel bz7__colhead__del" />
      </div>
      <ul className="bz7__fields">
        {chosen.map((c) => (
          <li key={cityKey(c)}>{open && replacing?.id === c.id ? searchLine(open, c) : placeLine(c)}</li>
        ))}
        {open && open.replacing === null && <li key={`search-${open.key}`}>{searchLine(open, null)}</li>}
      </ul>

      {/* One way in: a range is a city's own field now. The mousedown keeps an
          open search's field focused. */}
      <div className="bz7__addrows">
        <button
          type="button"
          className="bz7__addrow"
          data-add="place"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => openNew('place')}
        >
          <CirclePlus size={16} strokeWidth={1.9} aria-hidden />
          Add location
        </button>
      </div>

      {quickHere}
    </section>
  )
}

/* The Range column on the row being searched, before there is a place to draw
   a range round (owner, 1 Oct 2026: "don't make the range empty, add a disabled
   state anyway"). It was an empty gap the control's width, there only so the
   row kept its neighbours' edges, and the row read as unfinished. Now it is the
   place rows' own control — the number, the unit — at 0 km and disabled, the
   way a country's is, so every row in the list has the same three parts.

   Disabled for real: a fieldset, so neither half takes focus or a click, and
   nothing in it can change the draft; Tab from the search goes on to the
   row's remove, as before. Its mousedown is held, as the remove's is, so a
   click on it does not blur the search — the blur that closes it — and pull
   the row out from under the pointer. That needs the stylesheet's help: a
   disabled control gets no mousedown at all, so its halves let the pointer
   through to the fieldset (`.bz7__rangecol:disabled > *`). When a place is
   picked, the row becomes that place's row, with its live Range.

   What it shows is what the pick will keep (browser pass, 2 Oct 2026). A new
   row, or a country or a state being changed, is at 0 km. A city with a range
   being changed shows that range: a city picked in its place keeps it (`pick`,
   `withRange`), and the row read "0 km" while Pune's 25 km was carried over
   to Chennai. */
const noRange = () => {}

const searchRangeOf = (c: Chosen | null): { km: number; unit: DistanceUnit } =>
  c?.kind === 'range' ? { km: c.range.km, unit: unitOf(c.range) } : { km: 0, unit: 'km' }

export function SearchRange({ km = 0, unit = 'km' }: { km?: number; unit?: DistanceUnit }) {
  return (
    <fieldset
      className="bz7__rangecol"
      disabled
      title="Choose a place first"
      onMouseDown={(e) => e.preventDefault()}
    >
      <input className="bz7__rangenum" inputMode="numeric" aria-label="Range" value={String(km)} readOnly />
      <Picker size="md" label="Range unit" value={unit} options={DISTANCE_UNITS} onChange={noRange} />
    </fieldset>
  )
}

/* --- Helpers --------------------------------------------------------------------- */

/* `inCountry` and `inState` stood here: the tests a wider place used to sweep
   the narrower ones out of the list with. Nothing sweeps any more (23 Sep
   2026) — a covered row stays and says "In India" — and `coveredBy` in
   places.ts answers the same question for the note. */

/* A city's Range under CITY_RANGE_ONE (owner, 25 Nov 2026: "can't have zero"). The box holds what is typed while it has
   focus, so clearing it to type 5 is not 1 then 15; only a whole number of 1 or more is stored. Left empty or at 0, it
   stores 1 and shows it. */
function RangeNumber({ id, label, km, max, onKm }: { id: string; label: string; km: number; max: number; onKm: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <input
      id={id}
      className="bz7__rangenum"
      inputMode="numeric"
      aria-label={label}
      value={text ?? String(km)}
      onFocus={() => setText(String(km))}
      onChange={(e) => {
        const digits = e.target.value.replace(/[^0-9]/g, '').slice(0, 4)
        setText(digits)
        const n = Math.min(Number(digits || 0), max)
        if (n >= CITY_RANGE_MIN) onKm(n)
      }}
      onBlur={() => {
        if (text !== null && Number(text || 0) < CITY_RANGE_MIN) onKm(CITY_RANGE_MIN)
        setText(null)
      }}
    />
  )
}
