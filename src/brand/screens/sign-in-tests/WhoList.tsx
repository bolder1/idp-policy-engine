import { motion } from 'motion/react'
import { useId, useMemo, type JSX } from 'react'

import { CantTell, DecisionBadge } from '../../decision-badge'
import { Face } from '../../faces'
import { Tip } from '../../kit'
import { EASE_OUT } from './layouts/focus-shared'
import { ACCESS_CHECK } from './names'
import type { WhoGroup, WhoGroupKey } from './who-gets-in'
import './who-list.css'

/* -----------------------------------------------------------------------------
   Everyone, by what they get (who-gets-in.ts `whoGroupsOf`; spec 5 Dec, 4.4): the groups stacked one under another,
   never in columns, so Allow and Deny never sit side by side. Each head says its decision once, as every testing
   surface says one (spec section 13): the kit's DecisionBadge, Can't tell's grey words, or "Not covered". Under it,
   a chip per person: a Face and the name. Pressing a chip puts that person in the form and focuses Run; nothing runs.

   Two people can share a name (the directory has two Nadia Haddads, in Contractors and in DevOps). Their chips then
   add each one's first group in quieter ink, and say it in the words the chip is read by ("Check access for Nadia
   Haddad, Contractors"), as Describe names each Nadia Haddad with her group. That holds wherever the two stand, so
   one name under two answers reads apart too. Everyone else's chip is the name alone.

   Motion (Motion props only): the groups rise at a 40 ms stagger and the chips scale from .96. Reduced motion draws
   them in place.
   -------------------------------------------------------------------------- */

/** The head of the people no policy covers here. */
export const NOT_COVERED = 'Not covered'

/* The design's motion: each group 40 ms after the one above it, rising 8 px; a chip grows from .96. */
const STAGGER_S = 0.04
const RISE_S = 0.24
const RISE_PX = 8
const CHIP_FROM = 0.96

/* What pressing a chip does, in the surface's own name (names.ts), so a rename follows here too. */
const checkFor = (name: string) => `${ACCESS_CHECK} for ${name}`

/** The names two or more people on the view share (counted by person, so one person is never their own namesake). */
function sharedNames(groups: readonly WhoGroup[]): Set<string> {
  const ids = new Map<string, Set<string>>()
  for (const g of groups) for (const p of g.people) ids.set(p.name, (ids.get(p.name) ?? new Set<string>()).add(p.id))
  return new Set([...ids].filter(([, of]) => of.size > 1).map(([name]) => name))
}

function GroupHead({ group }: { group: WhoGroupKey }) {
  if (group === 'cant-tell') return <CantTell />
  if (group === 'not-covered') return <>{NOT_COVERED}</>
  return <DecisionBadge decision={group} />
}

export function WhoList({ groups, onCheck, reduced }: { groups: readonly WhoGroup[]; onCheck: (personId: string) => void; reduced: boolean }): JSX.Element {
  const id = useId()
  const shared = useMemo(() => sharedNames(groups), [groups])
  return (
    <div className="chk-who">
      {groups.map((g, i) => {
        const arrive = { duration: reduced ? 0 : RISE_S, ease: EASE_OUT, delay: reduced ? 0 : i * STAGGER_S }
        return (
          <motion.section
            key={g.key}
            className={`chk-who__group is-${g.key}`}
            aria-labelledby={`${id}-${g.key}`}
            initial={reduced ? false : { opacity: 0, y: RISE_PX }}
            animate={{ opacity: 1, y: 0 }}
            transition={arrive}
          >
            <h3 id={`${id}-${g.key}`} className="chk-who__head">
              <GroupHead group={g.key} />
            </h3>
            <ul className="chk-who__people">
              {g.people.map((p) => {
                /* A namesake's first group tells the two apart; a person with no group has nothing to add. */
                const detail = shared.has(p.name) ? p.groups[0] : undefined
                const said = checkFor(detail ? `${p.name}, ${detail}` : p.name)
                return (
                  <motion.li key={p.id} className="chk-who__item" initial={reduced ? false : { opacity: 0, scale: CHIP_FROM }} animate={{ opacity: 1, scale: 1 }} transition={arrive}>
                    <Tip text={said} placement="top">
                      <button type="button" className="chk-who__person" aria-label={said} onClick={() => onCheck(p.id)}>
                        <Face kind="user" name={p.name} size="sm" decorative />
                        <span className="chk-who__name">{p.name}</span>
                        {detail && <span className="chk-who__detail">{detail}</span>}
                      </button>
                    </Tip>
                  </motion.li>
                )
              })}
            </ul>
          </motion.section>
        )
      })}
    </div>
  )
}
