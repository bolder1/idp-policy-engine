import { useId, useState, type ReactNode } from 'react'
import { Check, Mail, ShieldCheck, Users, type LucideIcon } from 'lucide-react'
import { shows } from '../../rollout'
import { Badge, Button, CheckRow, Modal, Note } from '../../kit'
import { DENY_ALERT_EVENTS, type DenyAlertEvent, type Rule } from '../../data'
import { ALERTS_SPLIT } from '../../step-up-alerts'
import { EMAIL_ALERTS_START, MAX_ADDRESSES, POLICY_EVENTS, eventsFor, alertsLine, alertsOf, alertsProblem, asCustom, asPolicy, type EmailAlerts } from '../../email-alerts'
import { badAddresses, splitAddresses } from '../../policy-email'
import { useEmailAlertsScope } from './email-alerts-scope'
import './email-alerts.css'

/* -----------------------------------------------------------------------------
   Email alerts (rollout `emailAlerts`; owner, 4 Dec 2026).

   One setting for the whole policy, set from the builder's ⋯ ("as is common in general settings") or from any rule's
   card while it is not set up; a rule can keep its own. The card on a rule's Then is in one of three states: not set
   up (a heading, one line, Configure), the policy's (a heading and the line that says it is the whole policy's), or
   the rule's own.

   The pop-up is the live console's "Email Alerts and Custom Error Message" card, its fields, words and order: Send
   email alerts to, then Send email alerts when. An option that only matters when another is ticked opens under it
   (owner: "some options have their hidden option, club those"): the addresses under Additional administrators, the
   device-count event under End users. The deny message is not here: it stays on each Deny rule's own card.
   -------------------------------------------------------------------------- */

/* The heading says "Send email alerts to", so each row says only who (owner, 4 Dec 2026: "use the space properly"). */
const TO_LABEL = {
  admin: 'Administrator',
  endUsers: 'End users',
  altEmail: 'End user’s alternate email',
  moreAdmins: 'Additional administrators',
} as const

/* The recipients as cards (rollout `recipientCards`): mark, name, and who it reaches. */
const RECIPIENT_CARDS: boolean = shows('recipientCards')
const STATUS_PILL: boolean = shows('emailAlertsPill')
const LEDE_NOTE: boolean = shows('emailAlertsNote')
/* Two cards (owner, 7 Dec 2026: "can combine both"): Administrators holds the tenant's administrators and, ticked
   under it, more addresses; End users the person signing in. */
const WHO: Record<'admin' | 'endUsers', { icon: LucideIcon; name: string; reach: string }> = {
  admin: { icon: ShieldCheck, name: 'Administrators', reach: 'Tenant administrators' },
  endUsers: { icon: Users, name: 'End users', reach: 'The person signing in' },
}

/* Two cards only (owner, 7 Dec 2026: "go with the two card option and remove the dropdown"); yesterday's three
   tiles and the Send email alerts when list went with the Layout switch. */
type Layout = 'rows'

const POLICY_LINE = 'Set for the whole policy. Every rule sends these alerts unless it has its own.'

export function EmailAlertsCard({ rule, onPatch }: { rule: Rule; onPatch: (p: Partial<Rule>) => void }) {
  const scope = useEmailAlertsScope()
  const policy = scope?.policy
  const now = alertsOf(rule, policy)
  const custom = !!rule.emailAlerts?.custom
  const [open, setOpen] = useState(false)
  const id = useId()

  const line = custom ? 'This rule sends its own alerts, not the policy’s.' : now ? POLICY_LINE : 'Not set up for this policy yet.'

  /* One row (owner, 4 Dec 2026: "make the card better"): the mark, then the title with whose setting it is and one
     line under it, then Configure. Set up, the line is what is sent; not set up, it says so. */
  return (
    <section className={`bb__dpanel eal${now ? '' : ' is-unset'}`} aria-labelledby={`${id}-t`}>
      <div className="eal__row1">
        <span className="eal__mark" aria-hidden="true">
          <Mail size={18} />
        </span>
        <span className="eal__text">
          <span className="eal__titleline">
            <span className="eal__title" id={`${id}-t`}>
              Email alerts
            </span>
            {now &&
              (STATUS_PILL && !custom ? (
                <Badge tone="positive">Configured</Badge>
              ) : (
                <Badge tone={custom ? 'info' : 'neutral'}>{custom ? 'This rule only' : 'Policy setting'}</Badge>
              ))}
          </span>
          <span className="eal__sub" title={now ? line : undefined}>
            {now ? alertsLine(now) : line}
          </span>
        </span>
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
          {now ? 'Edit' : 'Configure'}
        </Button>
      </div>
      {open && (
        <EmailAlertsPopup
          start={now ?? EMAIL_ALERTS_START}
          /* Not set up: the first setup is the policy's, so the pop-up asks nothing about this rule. */
          mode={now || custom ? 'rule' : 'policy'}
          custom={custom}
          configured={!!policy}
          onClose={() => setOpen(false)}
          onSave={(alerts, to) => {
            if (to === 'rule') onPatch({ emailAlerts: asCustom(alerts) })
            else {
              if (to === 'policy') scope?.savePolicy(asPolicy(alerts))
              if (custom) onPatch({ emailAlerts: undefined })
            }
            setOpen(false)
          }}
        />
      )}
    </section>
  )
}

/**
 * The pop-up. `policy`: from the ⋯ or a rule while nothing is set up, one Save for the whole policy. `rule`: from a
 * rule's card once there is something to send, the whole policy or this rule only.
 */
export function EmailAlertsPopup({
  start,
  mode,
  custom = false,
  configured = true,
  onClose,
  onSave,
}: {
  start: EmailAlerts
  mode: 'policy' | 'rule'
  custom?: boolean
  configured?: boolean
  onClose: () => void
  /** `default`: the rule goes back to the policy's setting. */
  onSave: (alerts: EmailAlerts, to: 'policy' | 'rule' | 'default') => void
}) {
  const [a, setA] = useState<EmailAlerts>(start)
  const [typed, setTyped] = useState(start.addresses.join(', '))
  const [tried, setTried] = useState(false)
  const layout: Layout | null = RECIPIENT_CARDS ? 'rows' : null
  const id = useId()

  const addresses = splitAddresses(typed)
  /* What is saved holds only what can send: no addresses without Additional administrators, no device-count event without end users. */
  const more = a.moreAdmins && (layout !== 'rows' || a.admin)
  const next: EmailAlerts = { ...a, altEmail: a.endUsers && a.altEmail, moreAdmins: more, addresses: more ? addresses : [], on: a.on.filter((e) => eventsFor(a).includes(e)) }
  const problem = alertsProblem(next, more ? badAddresses(addresses) : [])
  const set = (p: Partial<EmailAlerts>) => setA((x) => ({ ...x, ...p }))
  const tick = (e: DenyAlertEvent, on: boolean) => set({ on: on ? DENY_ALERT_EVENTS.map((x) => x.id).filter((x) => x === e || a.on.includes(x)) : a.on.filter((x) => x !== e) })
  const save = (to: 'policy' | 'rule') => {
    setTried(true)
    if (!problem) onSave(next, to)
  }
  const allOn = POLICY_EVENTS.every((e) => (e.endUsers && !a.endUsers) || a.on.includes(e.id))
  /* The addresses, under Additional administrators. */
  const addressField = (
    <label className="eal__field">
                  <span className="eal__moretitle">Email addresses</span>
                  <input
                    className="bb__input"
                    type="text"
                    inputMode="email"
                    placeholder="Enter email address"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    aria-invalid={tried && !!problem}
                    autoFocus
                  />
                  <span className="eal__hint">Up to {MAX_ADDRESSES}, separated by commas.</span>
                </label>
  )
  const row = (key: keyof typeof TO_LABEL) => <CheckRow label={TO_LABEL[key]} checked={a[key]} onChange={(v) => set({ [key]: v })} />
  /* A recipient: a tick, as the Second factor panel's; what it needs opens under it on a guide line (owner, 4 Dec
     2026: "whatever we did for the second factor, utilize the same"). */
  const card = (key: 'admin' | 'endUsers' | 'moreAdmins', more?: ReactNode) => (
    <div className="eal__row">
      {row(key)}
      {a[key] && more && <div className="eal__nest">{more}</div>}
    </div>
  )

  return (
    <Modal
      open
      onClose={onClose}
      title="Email alerts"
      width={680}
      footer={
        mode === 'policy' ? (
          <div className="eal__foot">
            <span className="eal__foot__end">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => save('policy')}>
                Save
              </Button>
            </span>
          </div>
        ) : (
          <div className="eal__foot">
            {custom && configured && (
              <Button variant="link" onClick={() => onSave(next, 'default')}>
                Use policy setting
              </Button>
            )}
            <span className="eal__foot__end">
              <Button variant="secondary" onClick={() => save('rule')}>
                Apply to this rule only
              </Button>
              <Button variant="primary" onClick={() => save('policy')}>
                Save for the whole policy
              </Button>
            </span>
          </div>
        )
      }
    >
      <div className="eal__pop">
        {!LEDE_NOTE && <p className="eal__lede">{POLICY_LINE}</p>}
        <section className="eal__sec" aria-labelledby={`${id}-to`}>
          <div className="eal__sechead">
            <h3 id={`${id}-to`}>Send email alerts to</h3>
          </div>
          {layout === 'rows' ? (
            <>
              {/* Two cards side by side; a picked card's options under them (owner, 7 Dec 2026: "one row at a time …
                  inside admin the additional admin option, and for the end user the end user options"; the device-count
                  alert moved in with End users, so there is no "when" section). The head is the card's checkbox; the
                  options sit under it, so no control is inside another. */}
              <div className="eal__who">
                {(['admin', 'endUsers'] as const).map((k) => {
                  const W = WHO[k]
                  return (
                    <div key={k} className={`eal__whocard${a[k] ? ' is-picked' : ''}`}>
                      <button type="button" role="checkbox" aria-checked={a[k]} className={`eal__whohead${a[k] ? ' is-on' : ''}`} onClick={() => set({ [k]: !a[k] })}>
                        <span className="eal__whoico" aria-hidden="true">
                          <W.icon size={18} strokeWidth={1.8} />
                        </span>
                        <span className="eal__whotext">
                          <b className="eal__whoname">{W.name}</b>
                          <span className="eal__whoreach">{W.reach}</span>
                        </span>
                        <span className="bx-tick" aria-hidden="true">
                          <Check size={11} strokeWidth={3.2} />
                        </span>
                      </button>
                    </div>
                  )
                })}
              </div>
              {/* A picked card's options, under the cards in their order (owner, 7 Dec 2026: "this should move out of the
                  cards"). The device-count alert is the Trusted device profile's now (step-up-alerts.ts). */}
              {a.admin && (
                <div className="eal__whomore">
                  {row('moreAdmins')}
                  {a.moreAdmins && <div className="eal__nest">{addressField}</div>}
                </div>
              )}
              {a.endUsers && <div className="eal__whomore">{row('altEmail')}</div>}
            </>
          ) : (
            <>
          {/* One card a recipient, stacked; what a picked one needs opens inside it (owner, 4 Dec 2026: "one row and
              things inside the row itself"). */}
          <div className="eal__list">
            {card('admin')}
            {card('endUsers', row('altEmail'))}
            {card(
              'moreAdmins',
              addressField,
            )}
          </div>
            </>
          )}
        </section>

        {/* Hidden with the cards (owner, 7 Dec 2026: "can hide this"; "remove the send email alerts when part"). */}
        {layout !== 'rows' && (
        <section className="eal__sec" aria-labelledby={`${id}-when`}>
          <div className="eal__sechead">
            <h3 id={`${id}-when`}>Send email alerts when</h3>
            {/* Two rows need no Select all. */}
            {POLICY_EVENTS.length > 2 && (
              <Button size="sm" variant="link" onClick={() => set({ on: allOn ? [] : eventsFor(a) })}>
                {allOn ? 'Clear all' : 'Select all'}
              </Button>
            )}
          </div>
          <div className="eal__list">
            {/* Every event stays in its place; the device-count one is sent to end users only, so it waits for End users.
                The challenge ones live on the Trusted device profile once split (`ALERTS_SPLIT`). */}
            {POLICY_EVENTS.map((e) => (
              <div key={e.id} className={ALERTS_SPLIT && e.id === 'unknown' ? 'eal__row is-tagged' : 'eal__row'}>
                <CheckRow
                  label={e.label}
                  hint={e.endUsers ? (a.endUsers ? 'Only sends alert to users' : 'Needs End users') : undefined}
                  checked={a.on.includes(e.id) && (!e.endUsers || a.endUsers)}
                  disabled={!!e.endUsers && !a.endUsers}
                  onChange={(v) => tick(e.id, v)}
                />
                {/* Still being decided with the team (owner, 4 Dec 2026: "add a tag … to ask an open question"). */}
                {ALERTS_SPLIT && e.id === 'unknown' && <Badge tone="notice">Open question</Badge>}
              </div>
            ))}
          </div>
        </section>
        )}

        {tried && problem && (
          <p className="eal__problem" role="alert">
            {problem}
          </p>
        )}
        {LEDE_NOTE && (
          <Note title="Whole policy" as="h3" className="eal__note">
            Every rule sends these alerts unless it has its own.
          </Note>
        )}
      </div>
    </Modal>
  )
}
