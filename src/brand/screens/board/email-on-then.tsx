import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Eye, Mail, PencilLine, ShieldCheck, UserRound, Users } from 'lucide-react'

import { Badge, Button, CheckRow, Modal, Note, TipDot, Toggle } from '../../kit'
import { shows } from '../../rollout'
import { ADDON_CLASS, EMAIL_ADDON, THEN_ADDONS } from './then-addons'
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
import { MailPreview } from '../email/MailPreview'
import '../email/email.css'
import { useEmailInPanel } from './who-place'
import { EmailRecipients } from './email-looks'
import { EmailAlertsCard } from './email-alerts-card'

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

/* The email opens in a pop-up, or in the rule panel itself when the bar's "Open in" says Panel (who-place.ts, rollout
   `emailInPanel`; owner, 28 Nov 2026: "in popup mode move all to popups"). */

/* The email on a rule is the default one, to look at and not to change (rollout `emailViewOnly`; owner, 1 Dec 2026:
   "this is a view-only default. The user can't edit, only see"). The row opens the mail as it will land, with Close;
   the words are changed on the Sign-in Messages page, for every rule that sends it. */
const EMAIL_VIEW_ONLY: boolean = shows('emailViewOnly')

/* THE SIMPLE VERSION (rollout `emailSimple`; owner, 1 Dec 2026: "add a better version here by saying 'just send email
   notification', and a checkbox … on click on the checkbox, you can just add a basic 'View email' … this can be
   simplified with the users and all").

   One checkbox, "Send an email notification". Ticked, it asks who gets it and offers the mail to look at; nothing
   else. When it is sent, the admins' addresses and the daily summary follow the tenant's default setup, and that
   setup's own fold is not drawn here (it is kept for the fuller version). */
const EMAIL_SIMPLE: boolean = shows('emailSimple')

/* The simple version in the console's plain controls (rollout `emailPlain`, Design only; owner, 2 Dec 2026, of the
   icon cards and the inbox rows: "feels very AI generic"). The same grey panel as Second factor settings just above it:
   "Send to" with two ticks, then one line per recipient, the subject and a Preview link. No icons, avatars or cards. */
const EMAIL_PLAIN: boolean = EMAIL_SIMPLE && shows('emailPlain')
/* Email is the policy's, not the rule's (owner, 3 Dec 2026: "we don't allow user to set per rule notification … it's a
   policy based thing … based on the policy decision the user will receive a generic mail"; managed "from the general
   settings"). The rule shows one note in place of the tick and its recipients. */
const EMAIL_NOTE_ONLY: boolean = EMAIL_SIMPLE && shows('emailNoteOnly')

/* The console's email alerts, set from a pop-up, policy default or the rule's own (rollout `emailAlerts`; owner, 4 Dec
   2026). In place of the note. email-alerts-card.tsx. */
const EMAIL_ALERTS: boolean = shows('emailAlerts')

/* In the plain version the person signing in is the "End user" (owner, 2 Dec 2026: "call it end user"). */
const PLAIN_LABEL = { user: 'End user', admins: AUDIENCE_LABEL.admins } as const
const PLAIN_DESC = { user: 'The person signing in, at their account email.', admins: 'The main administrator and any admin addresses in the default setup.' } as const

/* The two who can get the email, as the simple version's cards say them. */
/* A name and a mark each, and no line under the name (owner, 1 Dec 2026, of "The person signing in" and "Your
   administrators": "remove this"). */
const SEND_TO: { value: 'user' | 'admins'; label: string; icon: typeof UserRound }[] = [
  { value: 'user', label: AUDIENCE_LABEL.user, icon: UserRound },
  { value: 'admins', label: AUDIENCE_LABEL.admins, icon: ShieldCheck },
]

type Who = 'user' | 'admins' | 'both'
const WHO: { value: Who; label: string; icon: typeof UserRound }[] = [
  { value: 'user', label: AUDIENCE_LABEL.user, icon: UserRound },
  { value: 'admins', label: AUDIENCE_LABEL.admins, icon: ShieldCheck },
  { value: 'both', label: 'Both', icon: Users },
]

/* Phase one: Email alerts on a Deny rule only (rollout `emailDenyOnly`). */
const EMAIL_DENY_ONLY: boolean = shows('emailDenyOnly')

export function EmailOnThen(props: { rule: Rule; onPatch: (p: Partial<Rule>) => void }) {
  if (EMAIL_ALERTS) return EMAIL_DENY_ONLY && props.rule.decision !== 'deny' ? null : <EmailAlertsCard {...props} />
  if (EMAIL_NOTE_ONLY) {
    return (
      <section className="bb__dpanel pem-then is-note" aria-label="Email notification">
        <Note title="Email notification">
          The user and admins get an email based on the policy's decision. Recipients are set in Settings, under
          Notifications.
        </Note>
      </section>
    )
  }
  return <EmailOnThenFull {...props} />
}

function EmailOnThenFull({ rule, onPatch }: { rule: Rule; onPatch: (p: Partial<Rule>) => void }) {
  const store = useBrand()
  const all = signInEmails.use()
  const setup = emailSetup.use()
  const id = useId()
  const outcome = outcomeOf(rule.decision)
  const own = ruleEmailOf(rule)
  const eff = effectiveEmail(rule, setup, all)
  const [open, setOpen] = useState(false)
  const [editor, setEditor] = useState<EditorOpen | null>(null)
  const [viewing, setViewing] = useState<SignInEmail | null>(null)
  const [typed, setTyped] = useState<string | null>(null)
  const home = useMemo(() => store.policies.find((p) => p.rules.some((r) => r.id === rule.id) || p.pendingDraft?.rules.some((r) => r.id === rule.id)), [store.policies, rule.id])

  const save = (next: RuleEmail | undefined) => onPatch(emailPatch(next))
  const change = (patch: Parameters<typeof withSetup>[1]) => own && save(withSetup(own, patch, setup, outcome))

  const sample = sampleFor(outcome, eff?.events[0], { policy: home?.name, rule: rule.name })
  const addresses = typed ?? (eff?.adminTo ?? []).join(', ')
  const bad = badAddresses(splitAddresses(addresses))
  const who: Who = eff?.user && eff?.admins ? 'both' : eff?.admins ? 'admins' : 'user'

  /* In the panel, the editor is portalled over the WHOLE rule panel (.bb__insp) while it is open. */
  const box = useRef<HTMLElement>(null)
  const EMAIL_IN_PANEL = useEmailInPanel()
  const inPanel = EMAIL_IN_PANEL && editor !== null
  const [host, setHost] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setHost(inPanel ? (box.current?.closest<HTMLElement>('.bb__insp') ?? null) : null)
  }, [inPanel])

  const editorEl = (
    <EmailEditor
      open={editor}
      inline={EMAIL_IN_PANEL}
      onClose={() => setEditor(null)}
      onSaved={(e: SignInEmail, forRuleOnly) => {
        if (!forRuleOnly || !own) return
        save({ ...own, [e.audience === 'user' ? 'userEmail' : 'adminEmail']: e.id })
      }}
    />
  )

  return (
    <section className={`bb__dpanel pem-then${ADDON_CLASS}`} aria-labelledby={`${id}-title`} ref={box}>
      <header className="bb__dpanel__head">
        {EMAIL_SIMPLE ? (
          /* The tick IS the setup's head: its box stands where the other setups' marks do, its words are the name,
             and the ⓘ follows them (owner, 1 Dec 2026, of a tick on a line of its own under "Email notification":
             "this alignment looks off and feels like it's very unnecessary"). */
          <>
            <span id={`${id}-title`} className="u-sr-only">
              {EMAIL_ADDON.name}
            </span>
            <CheckRow label="Send an email notification" more={EMAIL_ADDON.tip} checked={!!eff} onChange={(v) => save(v ? {} : undefined)} />
          </>
        ) : (
          <>
            <span className="bb__dpanel__ico" aria-hidden="true">
              <Mail size={16} />
            </span>
            <span className="bb__dpanel__title" id={`${id}-title`}>
              {EMAIL_ADDON.name}
              {THEN_ADDONS && <TipDot text={EMAIL_ADDON.tip} label={`About ${EMAIL_ADDON.name}`} />}
            </span>
            <Toggle size="sm" checked={!!eff} onChange={(v) => save(v ? {} : undefined)} label={EMAIL_ADDON.name} />
          </>
        )}
      </header>

      {/* Under the tick, who gets it and the email itself, each with View (owner, 1 Dec 2026, of two bare View
          buttons: "add the email part, at least"). The setup's own fold is left out of the simple version. */}
      {own && eff && EMAIL_PLAIN && (
        <div className="bb__dpanel__body">
          {/* Who gets it: one card holding two ticked rows, so it reads as pick any (owner, 2 Dec 2026, of one-a-row
              cards like Second factor settings': "this is a multi-selector, so this cannot happen"). A ticked row holds
              its email's subject and Preview. One always stays on, since an email to nobody is the tick above, off. */}
          <EmailRecipients
            items={SEND_TO.map((o) => {
              const a = o.value
              const on = eff[a]
              const email = a === 'user' ? eff.userEmail : eff.adminEmail
              const digest = a === 'admins' && eff.delivery === 'daily'
              return {
                value: a,
                label: PLAIN_LABEL[a],
                desc: PLAIN_DESC[a],
                icon: o.icon,
                on,
                subject: digest ? 'Daily summary of sign-in alerts' : fillWords(email.subject, sample),
                toggle: () => {
                  const next = { user: a === 'user' ? !on : eff.user, admins: a === 'admins' ? !on : eff.admins }
                  if (next.user || next.admins) change(next)
                },
                preview: () =>
                  EMAIL_VIEW_ONLY
                    ? setViewing(email)
                    : setEditor({ email, context: { ruleId: rule.id, ruleName: rule.name, policyName: home?.name, event: eff.events[0], delivery: eff.delivery } }),
                previewLabel: EMAIL_VIEW_ONLY ? 'Preview' : 'Edit',
                previewIcon: EMAIL_VIEW_ONLY ? <Eye size={14} aria-hidden /> : <PencilLine size={14} aria-hidden />,
                previewAria: `${EMAIL_VIEW_ONLY ? 'Preview' : 'Edit'} the email to ${PLAIN_LABEL[a].toLowerCase()}`,
              }
            })}
            setWho={(user, admins) => change({ user, admins })}
          />
        </div>
      )}

      {own && eff && !EMAIL_PLAIN && (
        <div className="bb__dpanel__body">
          {EMAIL_SIMPLE ? (
            /* Who gets it: two cards in the Allow / Deny tiles' shape, each ticked on or off (owner, 1 Dec 2026: "either
               like the allow and deny … card style, or a dropdown with multi-selection"; the dropdown was built first
               and refused: "I don't like this, use other approach"). One of the two always stays on: an email to nobody
               is the tick above, off. */
            <div className="pem-sendto" role="group" aria-label="Send to">
              {SEND_TO.map((o) => {
                const on = eff[o.value]
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    className={`pem-sendto__card${on ? ' is-on' : ''}`}
                    onClick={() => {
                      const next = { user: o.value === 'user' ? !eff.user : eff.user, admins: o.value === 'admins' ? !eff.admins : eff.admins }
                      if (next.user || next.admins) change(next)
                    }}
                  >
                    <span className="pem-sendto__ico" aria-hidden>
                      <o.icon size={16} />
                    </span>
                    <span className="pem-sendto__text">
                      <b>{o.label}</b>
                    </span>
                    {on && <Check className="pem-sendto__check" size={15} strokeWidth={2.4} aria-hidden />}
                  </button>
                )
              })}
            </div>
          ) : (
            <Seg<Who> label="Send to" value={who} options={WHO} onChange={(v) => change({ user: v !== 'admins', admins: v !== 'user' })} block />
          )}

          {/* What lands, per recipient, each with its pencil. */}
          {/* Under `thenAddons`, an inbox: who it goes to, the subject, the message's first line (owner, 28 Nov 2026:
              "this card looks very generic"). */}
          <div className={`pem-lands${THEN_ADDONS ? ' is-inbox' : ''}`}>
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
                    onClick={() =>
                      EMAIL_VIEW_ONLY
                        ? setViewing(email)
                        : setEditor({ email, context: { ruleId: rule.id, ruleName: rule.name, policyName: home?.name, event: eff.events[0], delivery: eff.delivery } })
                    }
                    aria-label={`${EMAIL_VIEW_ONLY ? 'View' : 'Edit'} the email to ${AUDIENCE_LABEL[a].toLowerCase()}: ${email.name}`}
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
                      {THEN_ADDONS && !digest && <span className="pem-row__snip">{fillWords(email.intro, sample)}</span>}
                    </span>
                    {THEN_ADDONS ? (
                      <span className="pem-row__go" aria-hidden>
                        {EMAIL_VIEW_ONLY ? <Eye size={13} /> : <PencilLine size={13} />}
                        {EMAIL_VIEW_ONLY ? 'View' : 'Edit'}
                      </span>
                    ) : (
                      <PencilLine size={15} aria-hidden className="pem-row__edit" />
                    )}
                  </button>
                )
              })}
          </div>

          {/* The setup, in one line until opened. */}
          {!EMAIL_SIMPLE && (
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
          )}
        </div>
      )}

      {EMAIL_IN_PANEL ? inPanel && host && createPortal(editorEl, host) : editorEl}
      {/* View only: the mail as it lands, and nothing to change. */}
      {(EMAIL_VIEW_ONLY || EMAIL_SIMPLE) && (
        <Modal
          open={viewing !== null}
          onClose={() => setViewing(null)}
          title={viewing ? `Email to ${(EMAIL_PLAIN ? PLAIN_LABEL : AUDIENCE_LABEL)[viewing.audience].toLowerCase()}` : 'Email'}
          width={760}
          padded={false}
          footer={
            <Button variant="secondary" onClick={() => setViewing(null)}>
              Close
            </Button>
          }
        >
          {/* On the editor's own preview ground, with its room round the mail (owner, 1 Dec 2026, of the first pass,
              flush to the popup's edges: "fix this whole view experience, looks very bad"). */}
          {viewing && eff && (
            <div className="pem-view">
              <MailPreview bare email={viewing} sample={sample} look={setup.look} delivery={viewing.audience === 'admins' ? eff.delivery : 'instant'} />
            </div>
          )}
        </Modal>
      )}
    </section>
  )
}
