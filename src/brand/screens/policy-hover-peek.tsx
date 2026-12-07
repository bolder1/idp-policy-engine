import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Badge, StatusPill } from '../kit'
import { appsOf, type Policy } from '../data'
import { useBrand } from '../store'
import { AppLogo } from '../logos/AppLogo'
import { AnchoredPopover } from './testing/AnchoredPopover'
import { DECISION_NAME } from './board/model'
import './board/card-peek.css'
import './policy-hover-peek.css'

/* -----------------------------------------------------------------------------
   A quick look at a policy from the Policies list (rollout `policyHoverPeek`; owner, 7 Dec 2026: "while hover, a quick
   peek of the policy … don't show while hover immediately, maybe the user wants to click, so add a small timer delay").

   The name stays the link: a click opens the policy as before and cancels the wait. Resting on it for a moment opens a
   peek beside it: the name and status, where it applies, and its rules in order with what each decides. The pointer
   may travel into the peek; it closes once the pointer leaves both. The look is the rule card's peek (card-peek.css).
   -------------------------------------------------------------------------- */

/** Long enough that a click, or a pass down the column, opens nothing. */
const SHOW_MS = 700
/** Time for the pointer to cross from the name into the peek. */
const HIDE_MS = 160
/** Rules listed before "n more". */
const RULES = 5
/** Applications named before "n more". */
const APPS = 3

export function PolicyHoverPeek({ policy, children }: { policy: Policy; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const [open, setOpen] = useState(false)
  const showT = useRef<number | undefined>(undefined)
  const hideT = useRef<number | undefined>(undefined)
  useEffect(
    () => () => {
      window.clearTimeout(showT.current)
      window.clearTimeout(hideT.current)
    },
    [],
  )

  const enter = () => {
    window.clearTimeout(hideT.current)
    if (!open) showT.current = window.setTimeout(() => setOpen(true), SHOW_MS)
  }
  const leave = () => {
    window.clearTimeout(showT.current)
    hideT.current = window.setTimeout(() => setOpen(false), HIDE_MS)
  }
  /* A click is the name's own (it opens the policy); the wait stops there. */
  const press = () => {
    window.clearTimeout(showT.current)
    setOpen(false)
  }

  return (
    <>
      <span ref={ref} className="bpolpk-t" onMouseEnter={enter} onMouseLeave={leave} onClickCapture={press}>
        {children}
      </span>
      <AnchoredPopover anchor={ref} open={open} onClose={() => setOpen(false)} label={`${policy.name}: a quick look`} width={340} focusFirst={false} beside className="bpeek bpolpk">
        <div className="bpeek__in" onMouseEnter={() => window.clearTimeout(hideT.current)} onMouseLeave={leave}>
          {open && <PolicyPeekBody policy={policy} />}
        </div>
      </AnchoredPopover>
    </>
  )
}

function PolicyPeekBody({ policy }: { policy: Policy }) {
  const { apps } = useBrand()
  const on = appsOf(policy, apps)
  const rules = policy.rules
  return (
    <>
      <div className="bpeek__head">
        <span className="bpeek__kicker">{policy.isSystem ? 'Default policy' : 'Policy'}</span>
        <h3 className="bpeek__title">{policy.name}</h3>
      </div>
      {/* The status only: the rules are counted by their own list below (numbers once). */}
      <div className="bpolpk__meta">
        <StatusPill status={policy.status} />
      </div>

      <section className="bpeek__sec">
        <h4 className="bpeek__sectitle">Applications</h4>
        {on.length === 0 ? (
          <p className="bpeek__line">Not on any application yet.</p>
        ) : (
          <ul className="bpeek__rows">
            {on.slice(0, APPS).map((a) => (
              <li key={a.id} className="bpeek__row">
                <span className="bpeek__ico">
                  <AppLogo appId={a.id} name={a.name} size={16} />
                </span>
                <span className="bpeek__name">{a.name}</span>
              </li>
            ))}
            {on.length > APPS && <li className="bpeek__more">{on.length - APPS} more</li>}
          </ul>
        )}
      </section>

      {rules.length > 0 && (
        <section className="bpeek__sec">
          <h4 className="bpeek__sectitle">Rules</h4>
          <ol className="bpeek__rows bpolpk__rules">
            {rules.slice(0, RULES).map((r, i) => (
              <li key={r.id} className="bpeek__row">
                <span className="bpolpk__n">{i + 1}</span>
                <span className="bpeek__name">{r.name}</span>
                <Badge tone={r.decision === 'deny' ? 'negative' : r.decision === '1fa' ? 'positive' : 'info'}>{DECISION_NAME[r.decision]}</Badge>
              </li>
            ))}
            {rules.length > RULES && <li className="bpeek__more">{rules.length - RULES} more</li>}
          </ol>
        </section>
      )}
    </>
  )
}
