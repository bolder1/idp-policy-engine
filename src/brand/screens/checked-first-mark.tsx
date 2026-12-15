import { ArrowRight, Ban, Info, KeyRound, ShieldCheck, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Badge } from '../kit'
import { useBrand } from '../store'
import { checkedFirst, type FirstCheck } from '../checked-first'
import { shows } from '../rollout'
import './checked-first.css'

/** The note at the body's size and colour, not a helper line's (rollout.ts noteReadable). */
const READABLE: boolean = shows('noteReadable')
const ON_RULE: boolean = shows('checkedFirstOnRule')
/** Design only (rollout `checkedFirstInFoot`): off the head, an amber note at the open card's foot. */
const IN_FOOT: boolean = shows('checkedFirstInFoot')

/* What a zone or device profile does before the rule, as a note under the condition that names it (rollout
   `checkedFirst`).

   Six shapes in a day, each the owner's correction (1 Dec 2026):
   · an ⓘ at the end of the row, read on hover: "I don't like the placement … it should be something that the user
     should read";
   · the common Note with two sentences: "Looks too big. Simplify this";
   · a slim blue-tinted line: "This looks very AI-generated … not add colors like this. The old one is way better";
   · the common Note with a short line naming the entry or the profile, and a list behind Show all: "This can be a
     single oneliner, a common general messages, not anything in detailed";
   · that Note with its heading and one general sentence on one line: "Remove this [the heading] and the box as well";
   · so: a hint under the row, as a field's helper line is. The ⓘ and ONE general sentence: no heading, no box, no
     ground, no names, no list, no fold. What exactly is blacklisted, and what each risk level gets, is in the
     card's peek.

   Shown only when the zone or profile has something of its own set (`quiet` otherwise): a note under every condition
   would train people to skip it. */

const MARK: Record<FirstCheck['rows'][number]['tone'], LucideIcon | null> = {
  deny: Ban,
  mfa: ShieldCheck,
  register: KeyRound,
  pass: ArrowRight,
  plain: null,
}

/** The entries or levels, each with what it gets: the peek's list (card-peek-content.tsx). */
export function FirstRows({ check }: { check: FirstCheck }) {
  return (
    <div className="cfn__rows" role="list">
      {check.rows.map((r) => {
        const Icon = MARK[r.tone]
        return (
          <div key={`${r.name}|${r.then}`} className="cfn__row" role="listitem">
            <span className="cfn__when">{r.level ? <Badge tone={r.level}>{r.name}</Badge> : <span className="cfn__name">{r.name}</span>}</span>
            <span className={`cfn__then is-${r.tone}`}>
              {Icon && <Icon size={13} strokeWidth={2} aria-hidden />}
              {r.then}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** The one setting behind it (checked-first.ts `setting`): its label and the admin's answer, then when it is used. */
export function FirstSetting({ setting }: { setting: NonNullable<FirstCheck['setting']> }) {
  return (
    <div className="cfn__setting">
      <span className="cfn__setlabel">{setting.label}</span>
      <span className="cfn__setvalue">
        <KeyRound size={13} strokeWidth={2} aria-hidden />
        {setting.value}
      </span>
      <p className="cfn__setline">{setting.line}</p>
    </div>
  )
}

export function CheckedFirstNote({ c }: { c: { typeId: string; key?: string; values: readonly string[] } }) {
  const { zones, fingerprints } = useBrand()
  const check = checkedFirst(c, { zones, fingerprints })
  if (!check || check.quiet) return null
  return (
    <div className={READABLE ? 'cfn is-readable' : 'cfn'} role="note">
      <Info className="cfn__mark" size={READABLE ? 16 : 14} strokeWidth={2} aria-hidden />
      <span>{check.brief}</span>
    </div>
  )
}

/** One line on the rule card for all its conditions: what runs before it, each named once. The full sentences are on
    hover. Nothing when no condition has a setting of its own, and nothing for time to fix, which changes what matches
    rather than running first. */
/** What runs before the rule, each named once, and the full sentences: nothing when no condition has a setting of its
    own, and nothing for time to fix, which changes what matches rather than running first. */
function useFirstSays(conditions: Parameters<typeof checkedFirst>[0][]): { says: string[]; full: string } | null {
  const { zones, fingerprints } = useBrand()
  const checks = conditions
    .map((c) => checkedFirst(c, { zones, fingerprints }))
    .filter((k): k is FirstCheck => !!k && !k.quiet && k.title !== 'Time to fix')
  if (checks.length === 0) return null
  const says = [...new Set(checks.map((k) => (k.title === 'Zone blacklist' ? 'blacklisted IPs and locations are denied' : 'MFA or deny by device risk')))]
  return { says, full: [...new Set(checks.map((k) => k.brief))].join(' ') }
}

/** One line on the rule card for all its conditions, under its name. The full sentences are on hover. */
export function CheckedFirstOnRule({ conditions }: { conditions: Parameters<typeof checkedFirst>[0][] }) {
  const first = useFirstSays(conditions)
  if (!ON_RULE || IN_FOOT || !first) return null
  return (
    <p className="cfn-rule" title={first.full}>
      <Info size={13} strokeWidth={2} aria-hidden />
      <span>Before this rule: {first.says.join(', ')}</span>
    </p>
  )
}

/** The same fact at the open card's foot: one amber line, shaped like the card's red foot line (rule-gaps.css
    `.bb__gapline`), since it is an action taken before the rule is read (rollout `checkedFirstInFoot`; owner, 15 Dec
    2026: "not this bold, just a one-liner with colour like deny"). The card's fold holds it, so a closed card does not
    show it. */
export function CheckedFirstFoot({ conditions }: { conditions: Parameters<typeof checkedFirst>[0][] }) {
  const first = useFirstSays(conditions)
  if (!ON_RULE || !IN_FOOT || !first) return null
  return (
    <p className="cfn-foot" title={first.full}>
      <TriangleAlert size={14} strokeWidth={2.2} aria-hidden />
      <span>Before this rule: {first.says.join(', ')}</span>
    </p>
  )
}

/** On a closed card, the head says it with one amber mark after the state pill; the sentence is its tip (rollout
    `checkedFirstInFoot`; owner, 15 Dec 2026: "in this state we can add icon… so the user should know about it in
    collapsed state"). */
export function CheckedFirstHeadMark({ conditions }: { conditions: Parameters<typeof checkedFirst>[0][] }) {
  const first = useFirstSays(conditions)
  if (!ON_RULE || !IN_FOOT || !first) return null
  const line = `Before this rule: ${first.says.join(', ')}`
  return (
    <span className="cfn-headmark" role="img" aria-label={line} title={line}>
      <TriangleAlert size={14} strokeWidth={2.2} aria-hidden />
    </span>
  )
}
