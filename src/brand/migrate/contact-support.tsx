import { useEffect, useId, useState } from 'react'
import { ChevronDown, Headset } from 'lucide-react'

import { Badge, Button, Modal } from '../kit'
import type { Policy } from '../data'
import { useBrand } from '../store'
import { DECISION_NAME } from '../screens/board/model'
import { DEFAULT_GROUP, DEFAULT_METHOD, type LegacyPolicy } from './legacy'
import { fixByMiniOrange, sendToSupport, useReviewFacts, type ReviewFact } from './experience'
import './contact-support.css'

/* -----------------------------------------------------------------------------
   SEND REJECTED POLICIES TO SUPPORT (rollout.ts `contactSupport`, phase.ts `CONTACT_SUPPORT`; owner, 1 Dec 2026).

   "While contact support, they need a showcase of … rejected policies, in a table or somehow, or maybe in a review way.
   Add an option to send it to our contact support."

   Round one was a wide pop-up: ticks on every row, a Reply to address, and the policy in focus in a panel beside the
   list. He cut it back the same day: "Simplify it, make it read-only. Everything will be captured … just any message
   will be enough. Details are not sure, they might reject this idea … maybe as an accordion … otherwise I don't think
   they might want anything else."

   So the pop-up is now one narrow column and there is nothing to choose:
   · the rejected policies as a read-only list: the policy and its application, the reason given when it was rejected,
     where it stands. The reason was captured at the rejection; it is not asked for again;
   · a row opens in place, one at a time, to preview what support will see: the old policies it came from and the rules
     it became. Closed to start with, so the detail is there only for whoever wants it;
   · one optional message;
   · Send to support: ONE request for every rejected policy that has not gone yet. They then read "With support" with
     the request number, here and wherever the policy's status is shown, until a fix sends them back to To review.

   "Simulate fix" stands in for miniOrange, as it does on the migration page: this prototype has no other side.
   -------------------------------------------------------------------------- */

const MESSAGE_MAX = 500

/** An old policy as one line of what it asked for. */
function oldLine(lp: LegacyPolicy): string {
  const second = lp.mfa ? (lp.mfa.method === DEFAULT_METHOD ? 'the default MFA method' : lp.mfa.method) : null
  return [lp.firstFactor, second ? `then ${second}` : 'no second factor', lp.adaptive ? 'adaptive checks' : null].filter(Boolean).join(', ')
}

export function ContactSupportDialog({ open, onClose, policies }: { open: boolean; onClose: () => void; policies: readonly Policy[] }) {
  const store = useBrand()
  const facts = useReviewFacts()
  const uid = useId()
  const [openId, setOpenId] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  /* Each opening starts closed and blank. */
  useEffect(() => {
    if (!open) return
    setOpenId(null)
    setMessage('')
  }, [open])

  /* Everything rejected goes, except what is already with support. */
  const toSend = policies.filter((p) => !facts[p.id]?.support).map((p) => p.id)

  const send = () => {
    if (toSend.length === 0) return
    const request = sendToSupport(toSend)
    store.showToast(`Sent to support · ${request}`)
    onClose()
  }

  const footer = (
    <>
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button variant="brand" icon={Headset} onClick={send} disabled={toSend.length === 0} title={toSend.length === 0 ? 'Already with support' : undefined}>
        Send to support
      </Button>
    </>
  )

  return (
    <Modal open={open} onClose={onClose} title="Send rejected policies to support" width={760} padded={false} footer={footer}>
      <div className="bcs">
        <SupportList policies={policies} facts={facts} openId={openId} onOpen={setOpenId} />
        <div className="bcs__form">
          <label htmlFor={`${uid}-msg`}>Message</label>
          <textarea
            id={`${uid}-msg`}
            rows={3}
            maxLength={MESSAGE_MAX}
            value={message}
            placeholder="Anything else support should know"
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
      </div>
    </Modal>
  )
}

/** The rejected policies, read-only. A row opens in place to preview the policy; one is open at a time. The review
    facts come in from the pop-up: a static render reads none of its own (experience.ts, `useReviewFacts`). */
export function SupportList({
  policies,
  facts,
  openId,
  onOpen,
}: {
  policies: readonly Policy[]
  facts: Readonly<Record<string, ReviewFact>>
  openId: string | null
  onOpen: (id: string | null) => void
}) {
  const store = useBrand()
  const uid = useId()
  return (
    <>
      <div className="bcs__head">
        <span className="bcs__col">Policy</span>
        <span className="bcs__col">Reason</span>
        <span className="bcs__col is-end">Status</span>
      </div>
      <ul className="bcs__rows">
        {policies.map((p) => {
          const fact = facts[p.id]
          const sent = fact?.support
          const app = p.appIds[0] ? store.appById(p.appIds[0]) : null
          const isOpen = openId === p.id
          return (
            <li key={p.id} className={`bcs__row${isOpen ? ' is-open' : ''}`}>
              <button type="button" className="bcs__open" aria-expanded={isOpen} aria-controls={`${uid}-${p.id}`} onClick={() => onOpen(isOpen ? null : p.id)}>
                <span className="bcs__who">
                  <b>{p.name}</b>
                  {app && <span>{app.name}</span>}
                </span>
                <span className="bcs__reason">{fact?.rejected?.reason ?? 'Rejected'}</span>
                <span className="bcs__status">
                  {sent ? <Badge tone="notice">With support</Badge> : <Badge tone="negative">Rejected</Badge>}
                  <span className="bcs__ref">{sent ? sent.request : fact?.rejected?.ref}</span>
                </span>
                <ChevronDown className="bcs__chev" size={16} strokeWidth={2} aria-hidden />
              </button>
              {isOpen && (
                <div className="bcs__more" id={`${uid}-${p.id}`}>
                  <SupportPreview policy={p} fact={fact} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** What support sees of one policy: what the old console had, and what it became. */
export function SupportPreview({ policy, fact }: { policy: Policy; fact: ReviewFact | undefined }) {
  const store = useBrand()
  const old = (policy.movedFrom ?? []).map((name) => ({ name, lp: store.legacy.policies.find((x) => x.name === name) }))
  const groupName = (id: string) => (id === DEFAULT_GROUP ? 'Default' : (store.groups.find((g) => g.id === id)?.name ?? id))
  return (
    <div className="bcs__preview">
      {old.length > 0 && (
        <section className="bcs__sec">
          <h4>Old policy</h4>
          <ul className="bcs__facts is-stack">
            {old.map(({ name, lp }) => (
              <li key={name}>
                <b>{name}</b>
                {lp && (
                  <span>
                    {groupName(lp.groupId)} · {oldLine(lp)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bcs__sec">
        <h4>Moved as</h4>
        <ul className="bcs__facts">
          {policy.rules.map((r) => (
            <li key={r.id}>
              <b>{r.name}</b>
              <Badge tone={r.decision === 'deny' ? 'negative' : 'positive'}>{DECISION_NAME[r.decision]}</Badge>
            </li>
          ))}
        </ul>
      </section>

      {/* The prototype stands in for miniOrange: the fix comes back and the policy returns to To review. */}
      {fact?.support && (
        <div className="bcs__sim">
          <Button variant="ghost" size="sm" onClick={() => fixByMiniOrange(policy.id)}>
            Simulate fix
          </Button>
        </div>
      )}
    </div>
  )
}
