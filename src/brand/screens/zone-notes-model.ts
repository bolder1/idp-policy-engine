import { useSyncExternalStore } from 'react'

import { shows } from '../rollout'

/* -----------------------------------------------------------------------------
   What the zone page's side note says, and which version shows — the parts of
   zone-notes.tsx that are not drawing, in their own module so that one exports
   only components (fast refresh) and the tests can read these without a page.
   See zone-notes.tsx for why there are two versions (owner, 1 Oct to 16 Oct 2026).
   -------------------------------------------------------------------------- */

export type NoteStyle = 'note' | 'sticky'

/* Note first and the default: the kit's one note (owner, 16 Oct 2026: "use this as a common note component …
   change this globally"), which Classic and Blue both became. Blue had been the default since 9 Oct 2026 ("the
   blue should be by default"); Clipboard and Pointer went that day, and Note pile and Index card on 2 Oct 2026
   ("Remove Note pile, Index card"). */
export const NOTE_STYLES: { value: NoteStyle; label: string }[] = [
  { value: 'note', label: 'Note' },
  { value: 'sticky', label: 'Sticky note' },
]

export const NOTE_STYLE_KEY = 'idp.zones.noteStyle'

/** Only a stored value that names a version picks it; anything else is the Note.
    That covers every version withdrawn — 'colours', 'rows' and 'tip' on 1 Oct
    2026, 'pile' and 'card' on 2 Oct, 'clip' and 'pointer' on 9 Oct, 'classic'
    and 'blue' on 16 Oct — so a viewer who had one on lands on the Note, not on
    a blank. */
export function parseNoteStyle(value: unknown): NoteStyle {
  return NOTE_STYLES.find((o) => o.value === value)?.value ?? 'note'
}

function readNoteStyle(): NoteStyle {
  try {
    return parseNoteStyle(window.localStorage.getItem(NOTE_STYLE_KEY))
  } catch {
    /* No window (tests), a private window, or storage blocked by policy. */
    return 'note'
  }
}

/* One value for every zone page, remembered per viewer, so the version flipped
   on one zone is the version on the next. Read on first use, not at import. */
let current: NoteStyle | null = null
const listeners = new Set<() => void>()

export function applyNoteStyle(style: NoteStyle): void {
  current = style
  try {
    window.localStorage.setItem(NOTE_STYLE_KEY, style)
  } catch {
    /* It still applies for this visit; it just will not be remembered. */
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/* The switch goes where the owner hid it (25 Nov 2026: "Hide this completely, this is not the part of the build"), and
   with it any Sticky note a viewer had picked: the Note is the one drawn. The rollout table's `hideNoteStyle`; the
   stored pick is left alone, so a line with the switch still has it. */
export const NOTE_STYLE_SWITCH: boolean = !shows('hideNoteStyle')

export function useNoteStyle(): [NoteStyle, (s: NoteStyle) => void] {
  const style = useSyncExternalStore(
    subscribe,
    () => (current ??= readNoteStyle()),
    () => 'note' as NoteStyle,
  )
  return [NOTE_STYLE_SWITCH ? style : 'note', applyNoteStyle]
}

/* --- The examples --------------------------------------------------------------
   One set, read by both versions (Classic's own India, Maharashtra and Pune
   went with it on 16 Oct 2026). Each is the example and what kind of thing it
   is. The tone, the chip kind and the ghost row's own words that the
   withdrawn versions needed went with them (1 Oct 2026). */

export type ZoneHalf = 'net' | 'place'

export interface Example {
  /** What the example is: "Japan", "Within 50 km of Berlin". */
  text: string
  /** The kind, as a gloss after the example: "a country". */
  gloss: string
}

/* Plainly someone else's: far from the Indian offices the showcase tenant's
   zones hold, and named by none of them. */
export const PLACE_EXAMPLES: Example[] = [
  { text: 'Japan', gloss: 'a country' },
  { text: 'California', gloss: 'a state or region' },
  { text: 'Toronto', gloss: 'a city' },
  { text: 'Within 50 km of Berlin', gloss: 'a city with a range' },
]

/* The IP examples were never the zone's own: private, documentation and
   well-known values.

   The kinds are in the row tags' words — IPv4, IPv6, network, range, ASN — so
   the note and the list beside it name a kind one way. They read "Address",
   "Network", "Range" and "a CIDR block" first, while the rows said "IPv4" and
   "IPv4 network". Where the field takes both families the gloss says so, and
   the two examples show one of each: an IPv4 address, an IPv6 network. A
   range is IPv4 only, as the field's is. */
export const NET_EXAMPLES: Example[] = [
  { text: '10.0.0.1', gloss: 'an IPv4 or IPv6 address' },
  { text: '2001:db8::/32', gloss: 'an IPv4 or IPv6 network' },
  { text: '10.1.0.1-10.1.0.99', gloss: 'an IPv4 range' },
  { text: 'AS15169', gloss: 'an ASN' },
]

/* Each family on its own row with its own example (owner, 25 Nov 2026: "IPv4 and IPv6 can have their own examples,
   don't merge"): an address and a network for each, IPv4 first, then the range (IPv4 only) and the ASN. The IPv6
   values are from the documentation block (RFC 3849); the IPv4 ones private, as above. The rollout table's
   `zoneIpExamples` entry; a line without it keeps the merged rows. */
export const NET_EXAMPLES_SPLIT: Example[] = [
  { text: '10.0.0.1', gloss: 'an IPv4 address' },
  { text: '2001:db8::1', gloss: 'an IPv6 address' },
  { text: '192.168.1.0/24', gloss: 'an IPv4 network' },
  { text: '2001:db8::/32', gloss: 'an IPv6 network' },
  { text: '10.1.0.1-10.1.0.99', gloss: 'an IPv4 range' },
  { text: 'AS15169', gloss: 'an ASN' },
]
const ZONE_IP_EXAMPLES: boolean = shows('zoneIpExamples')

/* The two facts the Locations note always carried, in fewer words. The IP
   note has none: its paste line was removed on 23 Sep 2026. */
export const PLACE_FACTS = [
  'A country covers its states and cities; a state covers its cities. Narrower places stay, marked covered.',
  "Matched on the sign-in's IP, so a VPN shows where it exits.",
]

/* How the two halves combine, said on both notes (testers' sheet, 28 Nov: "descriptions under zones should be easier
   to understand"), and the IP note's own covered rule, which mirrors the places one. */
const ZONES_COPY: boolean = shows('zonesCopy')
export const BOTH_HALVES_FACT = 'A sign-in matches when it is in a listed network and a listed location. A tab left empty matches any.'
export const NET_FACTS = [
  'A network inside one already listed is refused. A wider one added later keeps the narrower, marked covered.',
  BOTH_HALVES_FACT,
]

export const examplesOf = (half: ZoneHalf) => (half === 'net' ? (ZONE_IP_EXAMPLES ? NET_EXAMPLES_SPLIT : NET_EXAMPLES) : PLACE_EXAMPLES)
export const factsOf = (half: ZoneHalf) =>
  half === 'net' ? (ZONES_COPY ? NET_FACTS : []) : ZONES_COPY ? [...PLACE_FACTS, BOTH_HALVES_FACT] : PLACE_FACTS

/* `TIP_SEEN_KEY`, `readTipSeen` and `markTipSeen` stood here: whether the
   withdrawn Inline tip opened folded. The tip went on 1 Oct 2026 (owner: "I
   only like the sticky note … remove the rest of them"). */
