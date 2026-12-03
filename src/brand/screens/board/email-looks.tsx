import { Check, Mail, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { LookPick } from './mfa-looks'
import { EMAIL_LOOKS, setEmailLook, useEmailLook, useLooksShown, type EmailLook } from './panel-looks'
import { Seg } from './Section'
import './panel-looks.css'

/* Who gets the email, in five looks (panel-looks.ts; owner, 2 Dec 2026, round 2: "full creative freedom to rethink
   the email … five more"). Every look has the same two recipients with their names, lines, subjects and Preview;
   "one always stays on" is the caller's. */

export type EmailItem = {
  value: 'user' | 'admins'
  label: string
  desc: string
  icon: LucideIcon
  on: boolean
  subject: string
  toggle: () => void
  preview: () => void
  previewLabel: string
  previewIcon: ReactNode
  previewAria: string
}

type Props = { items: EmailItem[]; setWho: (user: boolean, admins: boolean) => void }

export function EmailRecipients(props: Props) {
  const look = useEmailLook()
  const shown = useLooksShown()
  return (
    <div className={`plk plk-email is-${look}`}>
      {shown && <LookPick label="Email look" value={look} options={EMAIL_LOOKS} onChange={(v) => setEmailLook(v as EmailLook)} />}
      {look === 'header' && <Header {...props} />}
      {look === 'seg' && <OneChoice {...props} />}
      {look === 'columns' && <Columns {...props} />}
      {look === 'summary' && <Summary {...props} />}
      {look === 'rows' && <Rows {...props} />}
    </div>
  )
}

const Tick = () => (
  <span className="bx-tick" aria-hidden>
    <Check size={11} strokeWidth={3.2} />
  </span>
)

function PreviewLink({ i }: { i: EmailItem }) {
  return (
    <button type="button" className="pem-plain__link" onClick={i.preview} aria-label={i.previewAria}>
      {i.previewIcon}
      {i.previewLabel}
    </button>
  )
}

/* A. The top of an email being written: a To line of two buttons, then each subject with its Preview. */
function Header({ items }: Props) {
  const out = items.filter((i) => i.on)
  return (
    <div className="plk-mail">
      <div className="plk-mail__row">
        <span className="plk-mail__key">To</span>
        <span className="plk-mail__to" role="group" aria-label="Send to">
          {items.map((i) => (
            <button key={i.value} type="button" role="checkbox" aria-checked={i.on} className={`plk-to${i.on ? ' is-on' : ''}`} onClick={i.toggle}>
              {i.on ? <Check size={13} strokeWidth={2.6} aria-hidden /> : <i.icon size={13} aria-hidden />}
              {i.label}
            </button>
          ))}
        </span>
      </div>
      <div className="plk-mail__row is-top">
        <span className="plk-mail__key">Subject</span>
        <span className="plk-mail__subjects">
          {out.map((i) => (
            <span key={i.value} className="plk-mail__subject">
              {out.length > 1 && <span className="plk-desc">{i.label}</span>}
              <span className="pem-plain__subject" title={i.subject}>
                {i.subject}
              </span>
              <PreviewLink i={i} />
            </span>
          ))}
        </span>
      </div>
    </div>
  )
}

/* B. One answer, End user / Admins / Both, then one line per recipient it names. */
type Who = 'user' | 'admins' | 'both'
function OneChoice({ items, setWho }: Props) {
  const user = items.find((i) => i.value === 'user')
  const admins = items.find((i) => i.value === 'admins')
  const who: Who = user?.on && admins?.on ? 'both' : admins?.on ? 'admins' : 'user'
  return (
    <div className="plk-one">
      <Seg<Who>
        label="Send to"
        value={who}
        block
        options={[
          { value: 'user', label: user?.label ?? '', icon: user?.icon },
          { value: 'admins', label: admins?.label ?? '', icon: admins?.icon },
          { value: 'both', label: 'Both' },
        ]}
        onChange={(v) => setWho(v !== 'admins', v !== 'user')}
      />
      <div className="plk-one__lines">
        {items
          .filter((i) => i.on)
          .map((i) => (
            <div key={i.value} className="plk-one__line">
              <span className="plk-ico" aria-hidden>
                <i.icon size={14} />
              </span>
              <span className="plk-text">
                <span className="plk-desc">{i.label}</span>
                <span className="pem-plain__subject" title={i.subject}>
                  {i.subject}
                </span>
              </span>
              <PreviewLink i={i} />
            </div>
          ))}
      </div>
    </div>
  )
}

/* C. A column per recipient, as a permissions table: Send, Email, Preview. */
function Columns({ items }: Props) {
  return (
    <div className="plk-grid" role="group" aria-label="Send to">
      <span className="plk-grid__corner" />
      {items.map((i) => (
        <span key={i.value} className="plk-grid__head">
          <span className="plk-ico" aria-hidden>
            <i.icon size={14} />
          </span>
          <span className="plk-text">
            <b className="plk-name">{i.label}</b>
            <span className="plk-desc">{i.desc}</span>
          </span>
        </span>
      ))}
      <span className="plk-grid__key">Send</span>
      {items.map((i) => (
        <span key={i.value} className="plk-grid__cell">
          <button type="button" role="checkbox" aria-checked={i.on} aria-label={`Send to ${i.label.toLowerCase()}`} className={`plk-grid__tick${i.on ? ' is-on' : ''}`} onClick={i.toggle}>
            <Tick />
          </button>
        </span>
      ))}
      <span className="plk-grid__key">Email</span>
      {items.map((i) => (
        <span key={i.value} className="plk-grid__cell is-subject">
          {i.on ? (
            <>
              <span className="pem-plain__subject" title={i.subject}>
                {i.subject}
              </span>
              <PreviewLink i={i} />
            </>
          ) : (
            <span className="plk-muted">—</span>
          )}
        </span>
      ))}
    </div>
  )
}

/* D. One calm line: who gets it and what it is called; Edit opens the rows under it. */
function Summary(props: Props) {
  const [open, setOpen] = useState(false)
  const out = props.items.filter((i) => i.on)
  return (
    <div className={`plk-sum${open ? ' is-open' : ''}`}>
      {open ? (
        <>
          <Rows {...props} />
          <div className="plk-sum__foot">
            <button type="button" className="plk-link" aria-expanded onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </>
      ) : (
        <div className="plk-sum__line">
          <span className="plk-ico" aria-hidden>
            <Mail size={16} />
          </span>
          <span className="plk-text">
            <b className="plk-name">{out.map((i) => i.label).join(' and ')}</b>
            <span className="plk-desc pem-plain__subject">{out.map((i) => i.subject).join(' · ')}</span>
          </span>
          <button type="button" className="plk-link" aria-expanded={false} onClick={() => setOpen(true)}>
            Edit
          </button>
        </div>
      )}
    </div>
  )
}

/* E. The Settings rows' shape: icon, name and line, a square tick at the row's end; a ticked row holds its subject. */
function Rows({ items }: Props) {
  return (
    <div className="plk-rows is-email" role="group" aria-label="Send to">
      {items.map((i) => (
        <div key={i.value} className={`plk-row${i.on ? ' is-ticked' : ''}`}>
          <button type="button" role="checkbox" aria-checked={i.on} className={`plk-row__head${i.on ? ' is-on' : ''}`} onClick={i.toggle}>
            <span className="plk-ico is-plain" aria-hidden>
              <i.icon size={15} />
            </span>
            <span className="plk-text">
              <b className="plk-name">{i.label}</b>
              <span className="plk-desc">{i.desc}</span>
            </span>
            <span className="plk-row__tick">
              <Tick />
            </span>
          </button>
          {i.on && (
            <div className="plk-row__body is-line is-mail">
              <Mail size={14} className="plk-mail__ico" aria-hidden />
              <span className="pem-plain__subject" title={i.subject}>
                {i.subject}
              </span>
              <PreviewLink i={i} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
