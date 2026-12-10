/* Several IP addresses and places in Test sign-in's Network (rollout `multiNetwork`, Design only; owner, 10 Dec 2026:
   "you can add pills inside it, multiple… remove From IP address from the list and make it multiselect like zones").

   Each value a pill inside the field, with its remove; the IP field takes a typed address on Enter, comma, space or
   leaving it. No place is the product's own lookup: the place comes from each IP address, said in the empty field. */
import { Check, Plus, X } from 'lucide-react'
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Picker } from '../../picker'
import { ipInEntry, isAddress } from '../zone-validation'
import { RANGE_LIST, addressesIn, isIpv4Range, rangeStandIn } from './range-addresses'
import { addressInside } from '../board/try-sign-in'
import { ADDRESS_ERROR, type FormPlace } from '../testing/sign-in-form'
import { placeOptions, FROM_ADDRESS } from '../testing/sign-in-fields'
import { placeKey, placeLabel } from './network-places'

const RANGE_PAGE = 32

/** A range's addresses to pick from (rollout `rangeAddresses`): each a chip, ticked when in the test; more on request. */
export function RangeList({
  range,
  head,
  has,
  onToggle,
  whole,
}: {
  range: string
  head?: ReactNode
  has: (address: string) => boolean
  onToggle: (address: string) => void
  /** The whole range as one sign-in (owner, 10 Dec 2026: "an option where the user can add the whole range together"). */
  whole?: { on: boolean; toggle: () => void }
}) {
  const [shown, setShown] = useState(RANGE_PAGE)
  const { list, total } = addressesIn(range, shown)
  return (
    <div className="tcd__range" role="group" aria-label={`Addresses in ${range}`}>
      {head}
      {whole && (
        <label className="tcd__rangewhole">
          <input type="checkbox" checked={whole.on} onChange={whole.toggle} />
          Whole range
        </label>
      )}
      {!whole?.on && (
      <>
      <span className="tcd__rangegrid">
        {list.map((a) => (
          <button key={a} type="button" className={`bz7__quickbtn tcd__chip${has(a) ? ' is-in' : ''}`} aria-pressed={has(a)} onClick={() => onToggle(a)}>
            {has(a) ? <Check size={12} strokeWidth={2.6} aria-hidden /> : <Plus size={12} strokeWidth={2.4} aria-hidden />}
            <code>{a}</code>
          </button>
        ))}
      </span>
      {total > list.length && (
        <button type="button" className="tcd__rangemore" onClick={() => setShown((n) => n + RANGE_PAGE * 2)}>
          Show more
        </button>
      )}
      </>
      )}
    </div>
  )
}

function Pill({ text, code, onRemove }: { text: string; code?: boolean; onRemove: () => void }) {
  return (
    <span className="tcd__pill">
      {code ? <code>{text}</code> : <span>{text}</span>}
      <button type="button" className="tcd__pillx" aria-label={`Remove ${text}`} onClick={onRemove}>
        <X size={12} strokeWidth={2.4} aria-hidden />
      </button>
    </span>
  )
}

export function AddressPills({ id, list, onChange }: { id: string; list: readonly string[]; onChange: (next: string[]) => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const errorId = useId()
  const commit = () => {
    const v = text.trim()
    if (!v) return
    if (!isAddress(v)) {
      setError(ADDRESS_ERROR)
      return
    }
    setError(null)
    setText('')
    if (!list.includes(v)) onChange([...list, v])
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault()
      commit()
    } else if (e.key === 'Backspace' && text === '' && list.length > 0) onChange(list.slice(0, -1))
  }
  return (
    <>
      <div className={`tcd__pillfield${error ? ' is-invalid' : ''}`}>
        {list.map((a) => (
          <Pill key={a} text={a} code onRemove={() => onChange(list.filter((x) => x !== a))} />
        ))}
        <input
          id={id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder={list.length === 0 ? 'IPv4 or IPv6 address' : 'Add another'}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (error) setError(null)
          }}
          onKeyDown={onKey}
          onBlur={commit}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
      </div>
      {error && (
        <span id={errorId} className="tcd__pillerr" role="alert">
          {error}
        </span>
      )}
    </>
  )
}

/* The addresses, with their ranges and places (rollout `networkApart`; owner, 10 Dec 2026: "the user added a range but
   they want to pick values from this range"). A sign-in comes from one address, so a range, from a zone or typed,
   adds one address inside it, the pill tagged with the range it came from. Pressing the address edits it in place;
   an address moved outside its range keeps working, and the field says it is no longer in that range. Each pill says
   the place its lookup gives, so an address that has no place says so before Run. */
export function RangePills({
  id,
  list,
  ranges,
  placeOf,
  whole = [],
  onChange,
}: {
  id: string
  list: readonly string[]
  ranges: Readonly<Record<string, string>>
  placeOf: (address: string) => string
  /** The addresses standing for their whole range (rollout `rangeAddresses`). */
  whole?: readonly string[]
  onChange: (next: string[], ranges: Record<string, string>, whole?: string[]) => void
}) {
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [warn, setWarn] = useState<string | null>(null)
  /* The range whose addresses are open under the field (rollout `rangeAddresses`). */
  const [open, setOpen] = useState<string | null>(null)
  const errorId = useId()
  const without = (r: Readonly<Record<string, string>>, a: string) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== a))
  /* One address of the open range in or out, tagged with its range. */
  const toggleIn = (range: string, a: string) => {
    /* One address in: the whole range it was in steps out. */
    const stand = whole.filter((w) => ranges[w] === range)
    const keep = list.filter((x) => !stand.includes(x))
    const rs = Object.fromEntries(Object.entries(ranges).filter(([k]) => !stand.includes(k)))
    const ws = whole.filter((w) => !stand.includes(w))
    if (keep.includes(a)) onChange(keep.filter((x) => x !== a), without(rs, a), ws)
    else onChange([...keep, a], { ...rs, [a]: range }, ws)
  }
  /* The whole range in, as one sign-in from inside it, in place of its single addresses; or out. */
  const wholeOn = (range: string) => whole.some((w) => ranges[w] === range)
  const toggleWhole = (range: string) => {
    const mine = list.filter((x) => ranges[x] === range)
    const keep = list.filter((x) => !mine.includes(x))
    const rs = Object.fromEntries(Object.entries(ranges).filter(([k]) => !mine.includes(k)))
    const ws = whole.filter((w) => !mine.includes(w))
    if (wholeOn(range)) return onChange(keep, rs, ws)
    const stand = rangeStandIn(range)
    if (!stand || keep.includes(stand)) return
    onChange([...keep, stand], { ...rs, [stand]: range }, [...ws, stand])
  }
  /* A typed value: an address as it is; a range or CIDR as one address inside it, tagged. */
  const add = (raw: string): string | null => {
    const v = raw.trim()
    if (!v) return null
    /* A range opens its addresses to pick from, and adds none by itself (rollout `rangeAddresses`). */
    if (RANGE_LIST && isIpv4Range(v)) {
      setOpen(v.replace(/\s*[–—]\s*/g, '-'))
      return null
    }
    const single = isAddress(v)
    const inside = single ? v : addressInside(v)
    if (!inside) return ADDRESS_ERROR_RANGE
    if (list.includes(inside)) return `${inside} is already in the list.`
    onChange([...list, inside], single ? { ...ranges } : { ...ranges, [inside]: v })
    return null
  }
  const commit = () => {
    const e = add(text)
    setError(e)
    if (!e) {
      setText('')
      setWarn(null)
    }
  }
  const saveEdit = (from: string) => {
    const v = draft.trim()
    setEditing(null)
    if (!v || v === from) return
    if (!isAddress(v)) return setError(ADDRESS_ERROR)
    if (list.includes(v)) return setError(`${v} is already in the list.`)
    setError(null)
    const range = ranges[from]
    const next = list.map((a) => (a === from ? v : a))
    const kept = without(ranges, from)
    if (range && ipInEntry(v, range) === true) return onChange(next, { ...kept, [v]: range }), setWarn(null)
    if (range) setWarn(`${v} is outside ${range}. It is tested as typed.`)
    onChange(next, kept)
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault()
      commit()
    } else if (e.key === 'Backspace' && text === '' && list.length > 0) {
      const last = list[list.length - 1]
      onChange(list.slice(0, -1), without(ranges, last), whole.filter((w) => w !== last))
    }
  }
  return (
    <>
      <div className={`tcd__pillfield is-tall${error ? ' is-invalid' : ''}`}>
        {list.map((a) =>
          editing === a ? (
            <input
              key={a}
              className="tcd__pilledit"
              aria-label={`Edit ${a}`}
              value={draft}
              autoFocus
              spellCheck={false}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  saveEdit(a)
                } else if (e.key === 'Escape') setEditing(null)
              }}
              onBlur={() => saveEdit(a)}
            />
          ) : (
            <span key={a} className="tcd__pill is-ip">
              <button
                type="button"
                className="tcd__pilltext"
                title={RANGE_LIST && ranges[a] ? `Pick from ${ranges[a]}` : ranges[a] ? `Change the address, inside ${ranges[a]}` : 'Change the address'}
                onClick={() => {
                  if (RANGE_LIST && ranges[a]) return setOpen(open === ranges[a] ? null : ranges[a])
                  setDraft(a)
                  setEditing(a)
                }}
              >
                {/* A whole range reads as the range (rollout `rangeAddresses`). */}
                <code>{RANGE_LIST && whole.includes(a) && ranges[a] ? ranges[a] : a}</code>
                {!RANGE_LIST && <span className="tcd__pillsub">{[ranges[a] ? `from ${ranges[a]}` : null, placeOf(a)].filter(Boolean).join(' · ')}</span>}
              </button>
              <button type="button" className="tcd__pillx" aria-label={`Remove ${RANGE_LIST && whole.includes(a) && ranges[a] ? ranges[a] : a}`} onClick={() => onChange(list.filter((x) => x !== a), without(ranges, a), whole.filter((w) => w !== a))}>
                <X size={12} strokeWidth={2.4} aria-hidden />
              </button>
            </span>
          ),
        )}
        <input
          id={id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder={list.length === 0 ? 'An address, range or CIDR' : 'Add another'}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (error) setError(null)
          }}
          onKeyDown={onKey}
          onBlur={commit}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || warn ? errorId : undefined}
        />
      </div>
      {(error || warn) && (
        <span id={errorId} className={error ? 'tcd__pillerr' : 'tcd__pillwarn'} role={error ? 'alert' : 'status'}>
          {error ?? warn}
        </span>
      )}
      {RANGE_LIST && open && (
        <RangeList
          key={open}
          range={open}
          has={(a) => list.includes(a) && !whole.includes(a)}
          onToggle={(a) => toggleIn(open, a)}
          whole={{ on: wholeOn(open), toggle: () => toggleWhole(open) }}
          head={
            <span className="tcd__rangehead">
              <code>{open}</code>
              <button type="button" className="tcd__pillx" aria-label={`Close ${open}`} onClick={() => setOpen(null)}>
                <X size={12} strokeWidth={2.4} aria-hidden />
              </button>
            </span>
          }
        />
      )}
    </>
  )
}

const ADDRESS_ERROR_RANGE = 'Enter an IPv4 or IPv6 address, a range (10.0.0.1-10.0.0.9) or a CIDR (10.0.0.0/24).'

export function PlacePills({ list, onChange, lookedUp }: { list: readonly FormPlace[]; onChange: (next: FormPlace[]) => void; lookedUp: string }) {
  const options = placeOptions().filter((o) => o.value !== FROM_ADDRESS)
  const keys = list.map(placeKey)
  const toggle = (value: string) => {
    const place: FormPlace = { kind: 'stated', placeId: value.replace(/^place:/, '') }
    const k = placeKey(place)
    onChange(keys.includes(k) ? list.filter((p) => placeKey(p) !== k) : [...list, place])
  }
  return (
    <div className="tcd__pillfield is-pick">
      {list.map((p) => (
        <Pill key={placeKey(p)} text={placeLabel(p)} onRemove={() => onChange(list.filter((x) => placeKey(x) !== placeKey(p)))} />
      ))}
      <Picker
        label="Location"
        multiple
        value={keys.filter((k) => k.startsWith('place:'))}
        options={options}
        onChange={toggle}
        searchable
        noun="places"
        width="fill"
        size="sm"
        summary={list.length === 0 ? lookedUp : 'Add another'}
      />
    </div>
  )
}
