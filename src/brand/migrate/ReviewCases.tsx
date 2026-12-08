import { CantTell, DecisionBadge } from '../decision-badge'
import type { ReviewCase } from '../screens/sign-in-tests/review-sim'
import './review-cases.css'

/* -----------------------------------------------------------------------------
   "Example sign-ins", the third fact in Approve and publish (spec 2.5, rollout `simulatorReview`, Design only). Each
   row is an example case on the draft's applications and what the draft answers for it, run with the draft as the
   substitute (review-sim.ts). The policy's name is the note only when more than one policy is being published.
   The title carries the one number; rows carry none. No Live column: the old policy decides today, and nothing is
   invented for it.
   -------------------------------------------------------------------------- */

/** The rows: case title, then the draft's decision; the policy's name under the title when the list holds several. */
export function ReviewCaseRows({
  rows,
  names,
}: {
  rows: readonly ReviewCase[]
  /** Policy names by id, given only when the list holds more than one. */
  names?: Readonly<Record<string, string>>
}) {
  return (
    /* In a div, not straight in the fact's body: the other facts' list rules (`.bsm__factbody > ul > li span`) would
       grey the badge. */
    <div className="rvsim">
      <ul className="rvsim__list">
        {rows.map((r) => (
          <li key={`${r.policyId}-${r.caseId}`} className="rvsim__row" data-case={r.caseId}>
            <span className="rvsim__what">
              <b>{r.title}</b>
              {names && <span className="rvsim__note">{names[r.policyId]}</span>}
            </span>
            <span className="rvsim__says">{r.decision && r.decision !== 'depends' ? <DecisionBadge decision={r.decision} /> : <CantTell />}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
