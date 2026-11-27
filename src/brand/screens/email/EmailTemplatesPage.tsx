import { useId, useState } from 'react'
import { AlignLeft, KeyRound, LayoutTemplate, ShieldAlert, ShieldCheck, ShieldX, UserCheck, UserRound, Users } from 'lucide-react'

import { PageHead } from '../../Shell'
import { Button, CheckRow, DeleteButton } from '../../kit'
import { useBrand } from '../../store'
import { Seg } from '../board/Section'
import { EmailEditor, type EditorOpen } from './EmailEditor'
import { SenderMark, Status } from './MailPreview'
import { DenyPreview, DenyScreenEditor, type DenyEditorOpen } from './DenyScreen'
import { denyScreenDefault, denyScreenOf } from '../../deny-screen'
import {
  AUDIENCE_LABEL,
  OUTCOMES,
  OUTCOME_LABEL,
  badAddresses,
  emailSetup,
  eventsOf,
  fillWords,
  rulesFollowing,
  rulesSending,
  plainTextOf,
  sampleFor,
  signInEmails,
  signInRules,
  type EmailLook,
  splitAddresses,
  standardId,
  type EmailOutcome,
  type SignInEmail,
} from '../../policy-email'
import type { EmailAudience, EmailDelivery } from '../../data'
import './email.css'

/* -----------------------------------------------------------------------------
   Sign-in emails, under Policies (rollout `emailOnThen`, round 2, 27 Nov 2026).

   One page for everything a rule's Email sends, the way Okta's notification emails and Stripe's customer emails keep
   it: a fixed set, nothing to create.
   - The default setup: who is emailed, which events of each result send, the admin addresses and how admins get it.
     Every rule that switches Email on follows it until it changes something.
   - The emails: for each result, the one to the user and the one to admins, drawn as they land. A rule's own version
     sits under the email it came from.
   -------------------------------------------------------------------------- */

const OUTCOME_ICON: Record<EmailOutcome, typeof UserCheck> = { allow: UserCheck, mfa: KeyRound, deny: ShieldAlert }
const AUDIENCE_ICON: Record<EmailAudience, typeof UserRound> = { user: UserRound, admins: ShieldCheck }
const count = (n: number) => (n === 0 ? 'Not sent by a rule' : n === 1 ? 'Sent by 1 rule' : `Sent by ${n} rules`)

export function EmailTemplatesPage() {
  const store = useBrand()
  const all = signInEmails.use()
  const setup = emailSetup.use()
  const id = useId()
  const [editor, setEditor] = useState<EditorOpen | null>(null)
  const [typed, setTyped] = useState<string | null>(null)
  const following = rulesFollowing(store.policies, setup, all).length
  const denyDef = denyScreenDefault.use()
  const [denyEditor, setDenyEditor] = useState<DenyEditorOpen | null>(null)
  const denyFollowing = signInRules(store.policies).filter(({ rule }) => rule.decision === 'deny' && !denyScreenOf(rule, denyDef).custom).length
  const addresses = typed ?? setup.adminTo.join(', ')
  const bad = badAddresses(splitAddresses(addresses))

  const remove = (e: SignInEmail) => {
    const before = signInEmails.remove([e.id])
    store.showToast(`${e.name} deleted.`, { label: 'Undo', run: () => signInEmails.restore(before) })
  }

  return (
    <div className="bpage pem-lib">
      <PageHead title="Sign-in messages" caption="The screen a refused person sees, and the emails rules send." />

      {/* The deny screen: the default every Deny rule shows until it changes it (deny-screen.ts). */}
      <section className="pem-lib__group" aria-labelledby={`${id}-deny`}>
        <h2 className="pem-lib__head" id={`${id}-deny`}>
          <ShieldX size={15} aria-hidden />
          Deny screen
        </h2>
        <article className="pem-card pds-lib">
          <button type="button" className="pem-card__face pds-lib__face" onClick={() => setDenyEditor({})} aria-label="Edit the default deny screen">
            <DenyPreview screen={{ headline: denyDef.headline, message: denyDef.message, contact: denyDef.contact, nextStep: denyDef.nextStep ? 'Connect from the office network and try again.' : undefined }} />
          </button>
          <div className="pem-card__foot">
            <span className="pem-card__name">
              Default deny screen
              <span className="pem-lib__meta">
                {denyFollowing === 1 ? 'Shown by 1 Deny rule' : `Shown by ${denyFollowing} Deny rules`}
                {denyDef.nextStep && ' · next step suggested per rule'}
              </span>
            </span>
            <Button variant="secondary" size="sm" onClick={() => setDenyEditor({})}>
              Edit
            </Button>
          </div>
        </article>
      </section>
      <DenyScreenEditor open={denyEditor} onClose={() => setDenyEditor(null)} />

      <h2 className="pem-lib__section">Emails</h2>

      <section className="pem-lib__setup" aria-labelledby={`${id}-setup`}>
        <header className="pem-lib__setuphead">
          <h2 id={`${id}-setup`}>Default setup</h2>
          <span className="pem-lib__meta">{following === 1 ? 'Followed by 1 rule' : `Followed by ${following} rules`}</span>
        </header>
        <div className="pem-lib__setupgrid">
          <div className="bb__dpanel__group">
            <span className="bb__thenlabel">Send to</span>
            {/* One answer with a Both, as on the rule (owner, 27 Nov 2026: "add a both option"). */}
            <Seg<'user' | 'admins' | 'both'>
              label="Send to"
              value={setup.user && setup.admins ? 'both' : setup.admins ? 'admins' : 'user'}
              options={[
                { value: 'user', label: AUDIENCE_LABEL.user, icon: AUDIENCE_ICON.user },
                { value: 'admins', label: AUDIENCE_LABEL.admins, icon: AUDIENCE_ICON.admins },
                { value: 'both', label: 'Both', icon: Users },
              ]}
              onChange={(v) => emailSetup.set({ ...setup, user: v !== 'admins', admins: v !== 'user' })}
              block
            />
          </div>
          <div className="bb__dpanel__group">
            <label className="bb__thenlabel" htmlFor={`${id}-to`}>
              Admin addresses
            </label>
            <input
              id={`${id}-to`}
              className="bb__input"
              value={addresses}
              placeholder="Main administrator"
              aria-invalid={bad.length > 0}
              onChange={(e) => setTyped(e.target.value)}
              onBlur={() => {
                /* A bad address stays as typed, under its error, and is not saved. */
                if (typed === null || badAddresses(splitAddresses(typed)).length > 0) return
                emailSetup.set({ ...setup, adminTo: splitAddresses(typed) })
                setTyped(null)
              }}
            />
            {bad.length > 0 && <p className="bb__denyy__err">Enter a valid email address.</p>}
          </div>
          <div className="bb__dpanel__group">
            <span className="bb__thenlabel">Admins get</span>
            <Seg<EmailDelivery>
              label="Admins get"
              value={setup.delivery}
              options={[
                { value: 'instant', label: 'Each alert' },
                { value: 'daily', label: 'Daily summary' },
              ]}
              onChange={(v) => emailSetup.set({ ...setup, delivery: v })}
              block
            />
          </div>
          {/* Designed, or plain text as the console's own templates are (owner, 27 Nov 2026: "a basic, simple version"). */}
          <div className="bb__dpanel__group">
            <span className="bb__thenlabel">Look</span>
            <Seg<EmailLook>
              label="Look"
              value={setup.look}
              options={[
                { value: 'quiet', label: 'Quiet', icon: LayoutTemplate },
                { value: 'secure', label: 'Security', icon: ShieldCheck },
                { value: 'plain', label: 'Plain text', icon: AlignLeft },
              ]}
              onChange={(v) => emailSetup.set({ ...setup, look: v })}
              block
            />
          </div>
        </div>
        <div className="pem-lib__events">
          {OUTCOMES.map((o) => (
            <div key={o} className="pem-lib__eventcol">
              <span className="bb__thenlabel">{OUTCOME_LABEL[o]} sends when</span>
              <div className="bb__opts">
                {eventsOf(o).map((e) => {
                  const on = setup.events[o].includes(e.id)
                  return (
                    <CheckRow
                      key={e.id}
                      label={e.label}
                      checked={on}
                      disabled={on && setup.events[o].length === 1}
                      onChange={(v) =>
                        emailSetup.set({ ...setup, events: { ...setup.events, [o]: eventsOf(o).map((x) => x.id).filter((x) => (x === e.id ? v : setup.events[o].includes(x))) } })
                      }
                    />
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {OUTCOMES.map((o) => {
        const Icon = OUTCOME_ICON[o]
        return (
          <section key={o} className="pem-lib__group" aria-labelledby={`${id}-${o}`}>
            <h2 className="pem-lib__head" id={`${id}-${o}`}>
              <Icon size={15} aria-hidden />
              {OUTCOME_LABEL[o]}
            </h2>
            <div className="pem-lib__cards">
              {(['user', 'admins'] as const).map((a) => {
                const std = all.find((e) => e.id === standardId(o, a))!
                const variants = all.filter((e) => e.variantOf === std.id)
                return (
                  <article key={a} className="pem-card">
                    <button type="button" className="pem-card__face" onClick={() => setEditor({ email: std })} aria-label={`Edit ${std.name}`}>
                      <Thumb email={std} plain={setup.look === 'plain'} />
                    </button>
                    <div className="pem-card__foot">
                      <span className="pem-card__name">
                        {std.name}
                        <span className="pem-lib__meta">
                          {AUDIENCE_LABEL[a]} · {count(rulesSending(std.id, store.policies, setup, all).length)}
                        </span>
                      </span>
                      <Button variant="secondary" size="sm" onClick={() => setEditor({ email: std })}>
                        Edit
                      </Button>
                    </div>
                    {variants.length > 0 && (
                      <ul className="pem-card__variants">
                        {variants.map((v) => {
                          const used = rulesSending(v.id, store.policies, setup, all).length
                          return (
                            <li key={v.id}>
                              <span className="pem-card__vname">
                                {v.name}
                                <span className="pem-lib__meta">{count(used)}</span>
                              </span>
                              <Button variant="ghost" size="sm" onClick={() => setEditor({ email: v })}>
                                Edit
                              </Button>
                              <DeleteButton disabled={used > 0} title={used > 0 ? 'A rule sends it' : undefined} onClick={() => remove(v)} />
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}
      <EmailEditor open={editor} onClose={() => setEditor(null)} />
    </div>
  )
}

/* The email as it lands, small: status, headline, the first facts and the button. Not interactive. */
function Thumb({ email, plain }: { email: SignInEmail; plain: boolean }) {
  const s = sampleFor(email.outcome)
  if (plain)
    return (
      <span className="pem-thumb is-plain" aria-hidden>
        <span className="pem-thumb__subject">{fillWords(email.subject, s)}</span>
        <span className="pem-thumb__text">{fillWords(plainTextOf(email), s)}</span>
      </span>
    )
  return (
    <span className="pem-thumb" aria-hidden>
      <span className="pem-thumb__brand">
        <SenderMark size={22} />
        <span className="pem-thumb__subject">{fillWords(email.subject, s)}</span>
      </span>
      <Status outcome={email.outcome} />
      <span className="pem-thumb__headline">{fillWords(email.headline, s)}</span>
      <span className="pem-thumb__intro">{fillWords(email.intro, s)}</span>
      <span className="pem-thumb__lines">
        <span />
        <span />
        <span />
      </span>
    </span>
  )
}
