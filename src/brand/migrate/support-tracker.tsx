import { useEffect, useId, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronRight, Headset, ShieldCheck, Undo2 } from 'lucide-react'

import { Button, Modal } from '../kit'
import type { Policy } from '../data'
import { useBrand } from '../store'
import { AppLogo } from '../logos/AppLogo'
import { clearRejected, sendToSupport, supportRows, useReviewFacts, type ReviewFact } from './experience'
import { shows } from '../rollout'
import './support-tracker.css'

/* Each reason folded away, one open at a time (rollout `supportReasonFold`, Design only). */
const REASON_FOLD = shows('supportReasonFold')

/* -----------------------------------------------------------------------------
   CONTACT SUPPORT, AS ONE CONFIRM THAT PREVIEWS WHAT GOES (rollout.ts `supportAtReject`, phase.ts `SUPPORT_AT_REJECT`).

   2 Dec 2026, owner, for the team: two list pop-ups were turned down ("not scalable"); then ideas A and D of four
   sketches (a Send to support tick in Reject, and a tracker strip) were built and dropped the same day ("they don't
   want this", "remove or hide"). What they asked for instead: "a list of the policies they want to send as a preview
   … all the rejected policies … the user can remove some of the policies based on need … say move back to review."

   So the Reject card's Contact support opens one confirm:
   · the rejected policies not sent yet, each in one row: the policy, its application, the reason given at the
     rejection, and Move to review, which takes it off this request AND back to To review (the rejection is undone);
   · one optional message;
   · Send to support: ONE request for what is left in the list.

   The table's own status column says which policies are with support afterwards (moved-status.tsx).
   -------------------------------------------------------------------------- */

const MESSAGE_MAX = 500

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const REJECTED_ON = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** Folded list (rollout `supportReasonFold`, Design only; owner, 14 Dec 2026: "remove the subheading … just have the name
    … have the date … rethink this experience"). A small table: a sticky head (Policy, Rejected), then one line per
    policy, chevron, logo, the name alone, the day it was rejected, and Move to review. The whole line opens its reason
    under it, one at a time; the application and request number go, since the logo says the one and support assigns
    the other. */
function FoldedList({ rows, facts, appOf, onBack }: Parameters<typeof SupportPreviewList>[0]) {
  const [open, setOpen] = useState<string | null>(null)
  const still = useReducedMotion()
  return (
    <div className="bst-fold" role="region" aria-label="Policies in this request" tabIndex={0}>
      <div className="bst-fold__head" aria-hidden>
        <span>Policy</span>
        <span>Rejected</span>
        <span />
      </div>
      <ul className="bst-fold__list">
        {rows.map((p) => {
          const app = appOf(p)
          const rejected = facts[p.id]?.rejected
          const isOpen = open === p.id
          return (
            <li key={p.id} className={`bst-fold__row${isOpen ? ' is-open' : ''}`}>
              <button
                type="button"
                className="bst-fold__line"
                aria-expanded={isOpen}
                aria-controls={`bst-why-${p.id}`}
                onClick={() => setOpen(isOpen ? null : p.id)}
              >
                <motion.span className="bst-fold__chev" animate={{ rotate: isOpen ? 90 : 0 }} transition={still ? { duration: 0 } : { duration: 0.18 }} aria-hidden>
                  <ChevronRight size={16} strokeWidth={2} />
                </motion.span>
                <span className="bst-fold__logo" aria-hidden>
                  {app ? <AppLogo appId={app.id} name={app.name} size={24} /> : <ShieldCheck size={16} strokeWidth={1.9} />}
                </span>
                <span className="bst-fold__name" title={p.name}>
                  {p.name}
                  <span className="u-sr-only">{isOpen ? ', hide reason' : ', show reason'}</span>
                </span>
                <span className="bst-fold__date">{rejected?.at ? REJECTED_ON.format(rejected.at) : '—'}</span>
              </button>
              <span className="bst-fold__act">
                <Button variant="ghost" size="sm" icon={Undo2} onClick={() => onBack(p)}>
                  Move to review
                </Button>
              </span>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    key="why"
                    id={`bst-why-${p.id}`}
                    className="bst-fold__why"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={still ? { duration: 0 } : { duration: 0.2, ease: [0.2, 0, 0, 1] }}
                  >
                    <p>
                      <span className="bst-fold__whyhead">Reason</span>
                      {rejected?.reason ?? 'Rejected'}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The preview list, one row per policy, roomy enough to read (owner, 2 Dec 2026: "can't read the message, feels very
    claustrophobic … give some space … add logos … the user can read their reason properly … easily scannable"). Each row:
    the application's logo, the policy and its application with the request number, Move to review at the end of that line, and
    the reason in full in a soft panel under them. Kept apart so a static render can draw it. On Design the folded
    table above draws instead. */
export function SupportPreviewList(props: {
  rows: readonly Policy[]
  facts: Readonly<Record<string, ReviewFact>>
  appOf: (p: Policy) => { id: string; name: string } | null
  onBack: (p: Policy) => void
}) {
  const { rows, facts, appOf, onBack } = props
  if (REASON_FOLD) return <FoldedList {...props} />
  return (
    <ul className="bst-list" aria-label="Policies in this request">
      {rows.map((p) => {
        const app = appOf(p)
        const rejected = facts[p.id]?.rejected
        return (
          <li key={p.id} className="bst-list__row">
            <span className="bst-list__logo" aria-hidden>
              {app ? <AppLogo appId={app.id} name={app.name} size={32} /> : <ShieldCheck size={18} strokeWidth={1.9} />}
            </span>
            <span className="bst-list__who">
              <b>{p.name}</b>
              <span>{[app?.name, rejected?.ref].filter(Boolean).join(' · ')}</span>
            </span>
            {/* On the name's line, at its end (owner, 2 Dec 2026: "the centre alignment with the move to review part looks off"). */}
            <span className="bst-list__act">
              <Button variant="ghost" size="sm" icon={Undo2} onClick={() => onBack(p)}>
                Move to review
              </Button>
            </span>
            {/* Headed, on a grey ground, so it reads as the thing being sent (owner, 2 Dec 2026). */}
            <div className="bst-list__why">
              <span className="bst-list__whyhead">Reason for rejection</span>
              <p>{rejected?.reason ?? 'Rejected'}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Contact support: the rejected policies not sent yet, previewed, each one movable back to review; then one request. */
export function SendToSupportConfirm({ policies, onClose }: { policies: readonly Policy[] | null; onClose: () => void }) {
  const store = useBrand()
  const facts = useReviewFacts()
  const uid = useId()
  const [message, setMessage] = useState('')
  const open = !!policies && policies.length > 0
  useEffect(() => {
    if (open) setMessage('')
  }, [open])
  const rows = policies ? supportRows(policies, facts) : []
  /* Moving the last one back leaves nothing to send: the confirm goes with it. */
  useEffect(() => {
    if (open && rows.length === 0) onClose()
  }, [open, rows.length, onClose])
  const appOf = (p: Policy) => (p.appIds[0] ? store.appById(p.appIds[0]) : null)
  const back = (p: Policy) => {
    clearRejected(p.id)
    store.reviewMoved(p.id, false)
    store.showToast(`${p.name} is back in To review`)
  }
  const send = () => {
    if (rows.length === 0) return
    const request = sendToSupport(rows.map((p) => p.id))
    store.showToast(`Sent to support · ${request}`)
    onClose()
  }
  return (
    <Modal
      open={open && rows.length > 0}
      onClose={onClose}
      title={`Send ${plural(rows.length, 'rejected policy', 'rejected policies')} to support?`}
      width={760}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="brand" icon={Headset} onClick={send}>
            Send to support
          </Button>
        </>
      }
    >
      <div className={`bst-ask${REASON_FOLD ? ' bst-ask--fold' : ''}`}>
        <p>miniOrange gets each policy with the reason you gave when you rejected it.</p>
        <SupportPreviewList rows={rows} facts={facts} appOf={appOf} onBack={back} />
        <label htmlFor={`${uid}-msg`}>Message</label>
        <textarea id={`${uid}-msg`} rows={3} maxLength={MESSAGE_MAX} value={message} placeholder="Anything else support should know" onChange={(e) => setMessage(e.target.value)} />
      </div>
    </Modal>
  )
}
