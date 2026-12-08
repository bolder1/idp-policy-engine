import { Building2, CircleDashed, Gauge, House, Laptop, ShieldBan, Smartphone, UserRound, Users, VenetianMask, type LucideIcon } from 'lucide-react'
import type { JSX } from 'react'

import type { CaseGlyph } from '../check-cases'

/* -----------------------------------------------------------------------------
   The example sign-in's glyph (spec 5 Dec, 2.2): the mark at the head of a case card, and of its ghost pill while it
   morphs. One lucide mark per kind of example, the one the family already draws for the same thing where it has one:

     office   Building2      the office origin (SignInCard, SignInSentence)
     home     House          the home origin (the same two)
     tor      VenetianMask   the Tor origin (the same two)
     gauge    Gauge          device risk (PeekViews' PEEK_ICON)
     people   Users          a group (card-peek-content)
     named    UserRound      a person (card-peek-content)
     blocked  ShieldBan      an address on a deny list
     laptop   Laptop         a computer
     phone    Smartphone     a phone
     none     CircleDashed   no policy covers it

   Decorative: the title beside it says the case. The holder sets its colour (the card's --text-tertiary).
   -------------------------------------------------------------------------- */

const GLYPH: Record<CaseGlyph, LucideIcon> = {
  office: Building2,
  home: House,
  blocked: ShieldBan,
  tor: VenetianMask,
  laptop: Laptop,
  phone: Smartphone,
  gauge: Gauge,
  people: Users,
  named: UserRound,
  none: CircleDashed,
}

/** The card's glyph (design: lucide, 16 px). */
const GLYPH_PX = 16

/** The case's mark, decorative beside its words. */
export function CaseGlyphIcon({ glyph, className }: { glyph: CaseGlyph; className?: string }): JSX.Element {
  const Icon = GLYPH[glyph]
  return <Icon className={className} size={GLYPH_PX} strokeWidth={2} aria-hidden />
}
