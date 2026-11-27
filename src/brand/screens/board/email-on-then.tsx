import { useId, useMemo, useState } from 'react'
import { ChevronDown, Mail, PencilLine, ShieldCheck, UserRound, Users } from 'lucide-react'

import { Badge, CheckRow, Toggle } from '../../kit'
import { useBrand } from '../../store'
import type { EmailDelivery, Rule, RuleEmail } from '../../data'
import { Seg } from './Section'
import {
  AUDIENCE_LABEL,
  DELIVERY_LABEL,
  badAddresses,
  effectiveEmail,
  emailPatch,
  emailSetup,
  eventLabel,
  eventsOf,
  fillWords,
  outcomeOf,
  ruleEmailOf,
  sampleFor,
  signInEmails,
  splitAddresses,
  withSetup,
  type SignInEmail,
} from '../../policy-email'
import { EmailEditor, type EditorOpen } from '../email/EmailEditor'
import '../email/email.css'

/* -----------------------------------------------------------------------------
   Email, on every Then (rollout `emailOnThen`, round 2, 27 Nov 2026).

   Switched on, a rule follows the tenant's default setup and needs nothing else: the result picks the email, the
   default picks who and when. On the rule:
   - who: one answer, The user / Admins / Both (owner, 27 Nov 2026: "add a both option"; the 23 Nov ruling for a
     multi-recipient choice). Each recipient it names shows its email;
   - what lands: one inbox line per recipient, the subject filled in, with its pencil. It opens the email to edit, for
     every rule or for this rule only;
   - the setup, as one line ("Default setup · Every blocked sign-in …"). Opening it changes the events, the admin
     addresses and how admins get it; any change makes the rule Custom.
   "Apply to other rules", "Make this the default" and "Use the default" were here and are gone (owner, same day: "can
   remove all this").
   -------------------------------------------------------------------------- */

type Who = 'user' | 'admins' | 'both'
const WHO: { value: Who; label: string; icon: typeof UserRound }[] = [
  { value: 'user', label: AUDIENCE_LABEL.user, icon: UserRound },
  { value: 'admins', label: AUDIENCE_LABEL.admins, icon: ShieldCheck },
  { value: 'both', label: 'Both', icon: Users },
]

export function EmailOnThen({ rule, onPatch }: { rule: Rule; onPatch: (p: Partial<Rule>) => void }) {
  const store = useBrand()
  const all = signInEmails.use()
  const setup = emailSetup.use()
  const id = useId()
  const outcome = outcomeOf(rule.decision)
  const own = ruleEmailOf(rule)
  const eff = effectiveEmail(rule, setup, all)
  const [open, setOpen] = useState(false)
  const [editor, setEditor] = useState<EditorOpen | null>(null)
  const [typed, setTyped] = useState<string | null>(null)
  const home = useMemo(() => store.policies.find((p) => p.rules.some((r) => r.id === rule.id) || p.pendingDraft?.rules.some((r) => r.id === rule.id)), [store.policies, rule.id])

  const save = (next: RuleEmail | undefined) => onPatch(emailPatch(next))
  const change = (patch: Parameters<typeof withSetup>[1]) => own && save(withSetup(own, patch, setup, outcome))

  const sample = sampleFor(outcome, eff?.events[0], { policy: home?.name, rule: rule.name })
  const addresses = typed ?? (eff?.adminTo ?? []).join(', ')
  const bad = badAddresses(splitAddresses(addresses))
  const who: Who = eff?.user && eff?.admins ? 'both' : eff?.admins ? 'admins' : 'user'

  return (
    <section className="bb__dpanel pem-then" aria-labelledby={`${id}-title`}>
      <header className="bb__dpanel__head">
        <span className="bb__dpanel__ico" aria-hidden="true">
          <Mail size={16} />
        </span>
        <span className="bb__dpanel__title" id={`${id}-title`}>
          Email
        </span>
        <Toggle size="sm" checked={!!eff} onChange={(v) => save(v ? {} : undefined)} label="Email" />
      </header>

      {own && eff && (
        <div className="bb__dpanel__body">
          <Seg<Who> label="Send to" value={who} options={WHO} onChange={(v) => change({ user: v !== 'admins', admins: v !== 'user' })} block />

          {/* What lands, per recipient, each with its pencil. */}
          <div className="pem-lands">
            {(['user', 'admins'] as const)
              .filter((a) => eff[a])
              .map((a) => {
                const email = a === 'user' ? eff.userEmail : eff.adminEmail
                const digest = a === 'admins' && eff.delivery === 'daily'
                return (
                  <button
                    key={a}
                    type="button"
                    className="pem-row"
                    onClick={() => setEditor({ email, context: { ruleId: rule.id, ruleName: rule.name, policyName: home?.name, event: eff.events[0], delivery: eff.delivery } })}
                    aria-label={`Edit the email to ${AUDIENCE_LABEL[a].toLowerCase()}: ${email.name}`}
                  >
                    <span className={`pem-row__avatar is-${a}`} aria-hidden>
                      {a === 'user' ? <UserRound size={14} /> : <ShieldCheck size={14} />}
                    </span>
                    <span className="pem-row__text">
                      <span className="pem-row__from">
                        {AUDIENCE_LABEL[a]}
                        {email.variantOf && <span className="pem-row__own"> · this rule’s own</span>}
                      </span>
                      <span className="pem-row__subject">{digest ? 'Daily summary of sign-in alerts' : fillWords(email.subject, sample)}</span>
                    </span>
                    <PencilLine size={15} aria-hidden className="pem-row__edit" />
                  </button>
                )
              })}
          </div>

          {/* The setup, in one line until opened. */}
          <div className={`pem-setup ${open ? 'is-open' : ''}`}>
            <button type="button" className="pem-setup__line" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Badge tone={eff.custom ? 'info' : 'neutral'}>{eff.custom ? 'Custom' : 'Default setup'}</Badge>
              <span className="pem-setup__sum">
                {eff.events.map(eventLabel).join(', ')}
                {eff.admins && ` · Admins: ${eff.adminTo.length ? eff.adminTo.join(', ') : 'main administrator'}, ${DELIVERY_LABEL[eff.delivery].toLowerCase()}`}
              </span>
              <ChevronDown size={15} aria-hidden className="pem-setup__chev" />
            </button>
            {open && (
              <div className="pem-setup__body">
                <div className="bb__dpanel__group">
                  <span className="bb__thenlabel">Send when</span>
                  <div className="bb__opts">
                    {eventsOf(outcome).map((e) => {
                      const on = eff.events.includes(e.id)
                      return (
                        <CheckRow
                          key={e.id}
                          label={e.label}
                          checked={on}
                          disabled={on && eff.events.length === 1}
                          onChange={(v) => change({ events: eventsOf(outcome).map((x) => x.id).filter((x) => (x === e.id ? v : eff.events.includes(x))) })}
                        />
                      )
                    })}
                  </div>
                </div>
                {eff.admins && (
                  <>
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
                          if (typed === null) return
                          change({ adminTo: splitAddresses(typed) })
                          setTyped(null)
                        }}
                      />
                      {bad.length > 0 && <p className="bb__denyy__err">Enter a valid email address.</p>}
                    </div>
                    <div className="bb__dpanel__group">
                      <span className="bb__thenlabel">Admins get</span>
                      <Seg<EmailDelivery>
                        label="Admins get"
                        value={eff.delivery}
                        options={[
                          { value: 'instant', label: 'Each alert' },
                          { value: 'daily', label: 'Daily summary' },
                        ]}
                        onChange={(v) => change({ delivery: v })}
                        block
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <EmailEditor
        open={editor}
        onClose={() => setEditor(null)}
        onSaved={(e: SignInEmail, forRuleOnly) => {
          if (!forRuleOnly || !own) return
          save({ ...own, [e.audience === 'user' ? 'userEmail' : 'adminEmail']: e.id })
        }}
      />
    </section>
  )
}
