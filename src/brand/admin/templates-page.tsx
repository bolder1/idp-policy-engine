import { useId, useRef, useState } from 'react'
import { ChevronRight, KeyRound, Mail, Send, UserPlus, Workflow, type LucideIcon } from 'lucide-react'

import { Badge, Button, Callout, Note, SaveBar, SearchBox, Tabs } from '../kit'
import { NoMatches } from '../empty'
import { useLeaveGuard } from '../leave-guard'
import { Picker } from '../picker'
import { Seg } from '../screens/board/Section'
import { PageBar } from '../screens/page-bar'
import { PageHead } from '../Shell'
import { shows } from '../rollout'
import { useBrand } from '../store'
import { useConsoleVersion } from '../console/version'
import { useDefaultSender } from '../console/sign-in-pages/stores'
import { FormRow, TextRow } from './FormSlider'
import {
  ADMIN_EMAIL,
  COUNTRY_CODES,
  EMAIL_GROUPS,
  emailTemplates,
  fillSample,
  smsTemplates,
  type EmailGroup,
  type EmailTemplate,
  type SmsTemplate,
  type Tag,
  type TemplateMode,
} from './seed3-custom'
import './admin-custom.css'

/* -----------------------------------------------------------------------------
   Customization > Email and SMS templates (read 26 Nov 2026): the live page's Email and SMS tabs, the email templates
   in their four groups and the SMS templates flat, each opening its editor.

   An editor is a settings page: system default or customized (a segmented control for the live page's two radios),
   the tags the template takes, the fields, a test send, and the SaveBar. The live email body is a rich-text editor;
   here it is plain text with the tags, beside a preview that reads the tags as a sample user. The live SMS page strips
   URLs on save, and so does this one.
   -------------------------------------------------------------------------- */

/* The Proposed console reads an email's From from the tenant's default sender. Design only (rollout.ts `consoleProposed`), read once. */
const PROPOSED_PAGES: boolean = shows('consoleProposed')

type Channel = 'email' | 'sms'
type View = { at: 'home' } | { at: 'email'; id: string } | { at: 'sms'; id: string }

const GROUP_ICON: Record<EmailGroup, LucideIcon> = {
  onboarding: UserPlus,
  password: KeyRound,
  workflow: Workflow,
  others: Mail,
}

export function TemplatesPage() {
  const [channel, setChannel] = useState<Channel>('email')
  const [view, setView] = useState<View>({ at: 'home' })
  const emails = emailTemplates.use()
  const smses = smsTemplates.use()
  const home = () => setView({ at: 'home' })
  if (view.at === 'email') {
    const t = emails.find((e) => e.id === view.id)
    if (t) return <EmailEditor key={t.id} template={t} onBack={home} />
  }
  if (view.at === 'sms') {
    const t = smses.find((e) => e.id === view.id)
    if (t) return <SmsEditor key={t.id} template={t} onBack={home} />
  }
  return <TemplatesHome channel={channel} onChannel={setChannel} onOpen={(at, id) => setView({ at, id })} />
}

/* --- The cards ----------------------------------------------------------------------------------------------------- */

interface Card {
  id: string
  title: string
  description: string
  isNew?: boolean
  mode: TemplateMode
}

function TemplatesHome({ channel, onChannel, onOpen }: { channel: Channel; onChannel: (c: Channel) => void; onOpen: (at: Channel, id: string) => void }) {
  const emails = emailTemplates.use()
  const smses = smsTemplates.use()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const match = (c: Card) => `${c.title} ${c.description}`.toLowerCase().includes(needle)
  const email = channel === 'email'
  const shownEmails = emails.filter(match)
  const shownSms = smses.filter(match)
  const none = email ? shownEmails.length === 0 : shownSms.length === 0

  return (
    <div className="bpage badm">
      <PageHead
        title={email ? 'Email templates' : 'SMS templates'}
        caption={email ? 'Customize and manage your email templates for consistent branding.' : 'Create and customize SMS templates for seamless interactions.'}
      />
      <Tabs
        className="bx-tabs--line badm__tabs"
        name="Template channels"
        value={channel}
        onChange={(c) => {
          onChannel(c)
          setQ('')
        }}
        options={[
          { value: 'email', label: 'Email' },
          { value: 'sms', label: 'SMS' },
        ]}
      />
      <PageBar
        left={
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder={email ? 'Search email template' : 'Search SMS template'}
            label={email ? 'Search email templates' : 'Search SMS templates'}
          />
        }
      />
      {none ? (
        <NoMatches noun="templates" query={q} onClear={() => setQ('')} />
      ) : email ? (
        <div className="badm-cus__groups">
          {EMAIL_GROUPS.map((g) => {
            const items = shownEmails.filter((t) => t.group === g.value)
            if (items.length === 0) return null
            const Icon = GROUP_ICON[g.value]
            return (
              <section key={g.value} className="badm-cus__group">
                <h2>
                  <Icon size={16} strokeWidth={1.9} aria-hidden />
                  {g.label}
                </h2>
                <Grid items={items} onOpen={(id) => onOpen('email', id)} />
              </section>
            )
          })}
        </div>
      ) : (
        <Grid items={shownSms} onOpen={(id) => onOpen('sms', id)} />
      )}
    </div>
  )
}

function Grid({ items, onOpen }: { items: Card[]; onOpen: (id: string) => void }) {
  return (
    <ul className="badm-cus__grid">
      {items.map((t) => (
        <li key={t.id}>
          <button type="button" className="badm-cus__tile" onClick={() => onOpen(t.id)}>
            <span>
              <strong>
                {t.title}
                {t.isNew && <Badge tone="info">New</Badge>}
                {t.mode === 'custom' && <Badge>Customized</Badge>}
              </strong>
              <small>{t.description}</small>
            </span>
            <ChevronRight size={16} strokeWidth={1.9} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  )
}

/* --- Shared editor pieces ------------------------------------------------------------------------------------------ */

function ModeRow({ value, onChange, noun }: { value: TemplateMode; onChange: (m: TemplateMode) => void; noun: 'email' | 'SMS' }) {
  return (
    <FormRow label="Template">
      <Seg
        label="Template"
        block
        value={value}
        options={[
          { value: 'default', label: `Use system default ${noun} template` },
          { value: 'custom', label: `Set customized ${noun} template` },
        ]}
        onChange={onChange}
      />
    </FormRow>
  )
}

/** The tags the template takes. Pressing one puts it where the cursor was in the field last typed in. */
function TagsNote({ tags, onInsert, extra }: { tags: Tag[]; onInsert?: (tag: string) => void; extra?: string }) {
  return (
    <Note title="Tags">
      {extra && <p>{extra}</p>}
      <ul className="badm-cus__tags">
        {tags.map((t) => (
          <li key={t.tag}>
            <button type="button" className="badm-cus__tag" disabled={!onInsert} onClick={() => onInsert?.(t.tag)} aria-label={`Insert ${t.tag}, ${t.means}`}>
              {t.tag}
            </button>
            {t.means}
          </li>
        ))}
      </ul>
    </Note>
  )
}

type Field = HTMLInputElement | HTMLTextAreaElement

/** Puts text at a field's cursor and gives back the new value. */
function insertAt(el: Field | null, value: string, text: string): { value: string; caret: number } {
  const start = el?.selectionStart ?? value.length
  const end = el?.selectionEnd ?? value.length
  return { value: value.slice(0, start) + text + value.slice(end), caret: start + text.length }
}

/* --- Email editor -------------------------------------------------------------------------------------------------- */

export function EmailEditor({ template, onBack }: { template: EmailTemplate; onBack: () => void }) {
  const store = useBrand()
  const [mode, setMode] = useState(template.mode)
  const [custom, setCustom] = useState(template.custom)
  const [to, setTo] = useState(ADMIN_EMAIL)
  const [tried, setTried] = useState(false)
  const [toError, setToError] = useState<string | null>(null)
  const bodyRef = useRef<HTMLTextAreaElement | null>(null)
  const subjectRef = useRef<HTMLInputElement | null>(null)
  const last = useRef<'subject' | 'body'>('body')
  const bodyId = useId()
  const subjectId = useId()

  const [consoleVersion] = useConsoleVersion()
  const defaultSender = useDefaultSender()
  const proposed = PROPOSED_PAGES && consoleVersion === 'proposed'

  const editing = mode === 'custom'
  const shown = editing ? custom : template.defaults
  /* Proposed: the default mode sends from the default sender, so that name is what From shows. */
  const from = proposed && !editing ? defaultSender.name : shown.from
  const fromTip = proposed
    ? editing
      ? 'Replaces the sender’s name for this email.'
      : 'The default sender’s name. A sign-in page with its own sender uses that page’s name.'
    : undefined
  const dirty = mode !== template.mode || JSON.stringify(custom) !== JSON.stringify(template.custom)
  const errors = {
    subject: editing && !custom.subject.trim() ? 'Enter a subject.' : null,
    body: editing && !custom.body.trim() ? 'Enter the email body.' : null,
  }

  const save = (): boolean => {
    if (errors.subject || errors.body) {
      setTried(true)
      return false
    }
    emailTemplates.update({ ...template, mode, custom })
    setTried(false)
    store.showToast(`${template.title} saved.`)
    return true
  }
  const confirmLeave = useLeaveGuard({ dirty, save })

  const insert = (tag: string) => {
    if (last.current === 'subject') {
      const r = insertAt(subjectRef.current, custom.subject, tag)
      setCustom((c) => ({ ...c, subject: r.value }))
      requestAnimationFrame(() => subjectRef.current?.setSelectionRange(r.caret, r.caret))
    } else {
      const r = insertAt(bodyRef.current, custom.body, tag)
      setCustom((c) => ({ ...c, body: r.value }))
      requestAnimationFrame(() => {
        bodyRef.current?.focus()
        bodyRef.current?.setSelectionRange(r.caret, r.caret)
      })
    }
  }

  const sendTest = () => {
    const problem = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim()) ? null : 'Enter an email address.'
    setToError(problem)
    if (!problem) store.showToast(`Test email sent to ${to.trim()}.`)
  }

  return (
    <div className="bpage badm">
      <PageHead title={`${template.title} template configuration`} crumb={{ label: 'Templates', onClick: () => confirmLeave(onBack) }} />
      <div className="badm-cus__split">
        {/* The save bar's buttons end with this column (footer-edge.ts, 15 Oct). */}
        <div className="bmc__fields badm-cus__readonly" data-footer-edge>
          <ModeRow
            noun="email"
            value={mode}
            onChange={(m) => {
              setMode(m)
              setTried(false)
            }}
          />
          <TextRow label="From" tip={fromTip} value={from} readOnly={!editing} onChange={(from) => setCustom((c) => ({ ...c, from }))} />
          <FormRow label="Subject" htmlFor={subjectId} required={editing} error={tried ? errors.subject : null}>
            <input
              id={subjectId}
              ref={subjectRef}
              type="text"
              value={shown.subject}
              readOnly={!editing}
              aria-invalid={tried && errors.subject ? true : undefined}
              onFocus={() => {
                last.current = 'subject'
              }}
              onChange={(e) => setCustom((c) => ({ ...c, subject: e.target.value }))}
            />
          </FormRow>
          <FormRow label="Body" htmlFor={bodyId} required={editing} error={tried ? errors.body : null}>
            <textarea
              id={bodyId}
              ref={bodyRef}
              rows={12}
              value={shown.body}
              readOnly={!editing}
              aria-invalid={tried && errors.body ? true : undefined}
              onFocus={() => {
                last.current = 'body'
              }}
              onChange={(e) => setCustom((c) => ({ ...c, body: e.target.value }))}
            />
          </FormRow>
          <section className="badm-cus__section">
            <h2 className="badm-cus__heading">Test email template configuration</h2>
            <TextRow label="To" type="email" value={to} onChange={setTo} error={toError} />
            <div className="badm-cus__actions">
              <Button variant="secondary" icon={Send} onClick={sendTest}>
                Send test email
              </Button>
            </div>
          </section>
        </div>
        <aside className="badm-cus__aside">
          <TagsNote tags={template.tags} onInsert={editing ? insert : undefined} />
          <div className="badm-cus__mail" aria-label="Email preview">
            <div className="badm-cus__mailhead">
              <strong>{fillSample(shown.subject) || 'No subject'}</strong>
              <span>From {from}</span>
            </div>
            <pre className="badm-cus__mailbody">{fillSample(shown.body)}</pre>
          </div>
        </aside>
      </div>
      <SaveBar
        open={dirty}
        onSave={() => void save()}
        saveLabel="Save"
        onDiscard={() => {
          setMode(template.mode)
          setCustom(template.custom)
          setTried(false)
        }}
        discardLabel="Cancel"
      />
    </div>
  )
}

/* --- SMS editor ---------------------------------------------------------------------------------------------------- */

const URLS = /\bhttps?:\/\/\S+|\bwww\.\S+/gi
/* The tags are not URLs, so a link tag survives the strip. */
const stripUrls = (text: string) => text.replace(URLS, '').replace(/ {2,}/g, ' ').trim()

function SmsEditor({ template, onBack }: { template: SmsTemplate; onBack: () => void }) {
  const store = useBrand()
  const [mode, setMode] = useState(template.mode)
  const [custom, setCustom] = useState(template.custom)
  const [tried, setTried] = useState(false)
  const [code, setCode] = useState('+1')
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const ref = useRef<HTMLTextAreaElement | null>(null)
  const textId = useId()
  const phoneId = useId()

  const editing = mode === 'custom'
  const text = editing ? custom : template.defaultText
  const dirty = mode !== template.mode || custom !== template.custom
  const error = !editing
    ? null
    : !custom.trim()
      ? 'Enter the SMS text.'
      : template.requires && !custom.includes(template.requires)
        ? `Write ${template.requires} where it goes in the message.`
        : null

  const save = (): boolean => {
    if (error) {
      setTried(true)
      return false
    }
    const clean = editing ? stripUrls(custom) : custom
    smsTemplates.update({ ...template, mode, custom: clean })
    setCustom(clean)
    setTried(false)
    store.showToast(clean !== custom ? `${template.title} saved. URLs were removed.` : `${template.title} saved.`)
    return true
  }
  const confirmLeave = useLeaveGuard({ dirty, save })

  const insert = (tag: string) => {
    const r = insertAt(ref.current, custom, tag)
    setCustom(r.value)
    requestAnimationFrame(() => {
      ref.current?.focus()
      ref.current?.setSelectionRange(r.caret, r.caret)
    })
  }

  const sendTest = () => {
    const problem = /^\d{6,14}$/.test(phone.replace(/[\s-]/g, '')) ? null : 'Enter a phone number.'
    setPhoneError(problem)
    if (!problem) store.showToast(`Test SMS sent to ${code} ${phone.trim()}.`)
  }

  return (
    <div className="bpage badm">
      <PageHead title={`${template.title} template configuration`} crumb={{ label: 'Templates', onClick: () => confirmLeave(onBack) }} />
      <div className="badm-cus__split">
        {/* The save bar's buttons end with this column (footer-edge.ts, 15 Oct). */}
        <div className="bmc__fields badm-cus__readonly" data-footer-edge>
          <ModeRow
            noun="SMS"
            value={mode}
            onChange={(m) => {
              setMode(m)
              setTried(false)
            }}
          />
          <Callout tone="notice">All URLs are removed from the SMS template on save. Send a test SMS to check it.</Callout>
          <FormRow label="SMS text" htmlFor={textId} required={editing} error={tried ? error : null}>
            <textarea
              id={textId}
              ref={ref}
              rows={5}
              value={text}
              readOnly={!editing}
              aria-invalid={tried && error ? true : undefined}
              onChange={(e) => setCustom(e.target.value)}
            />
            <p className="badm-cus__count">{text.length} characters</p>
          </FormRow>
          <section className="badm-cus__section">
            <h2 className="badm-cus__heading">Test SMS template configuration</h2>
            <FormRow label="Phone" htmlFor={phoneId} error={phoneError}>
              <div className="badm-cus__phone">
                <Picker label="Country code" width="fill" size="md" value={code} options={COUNTRY_CODES} summary={code} onChange={setCode} />
                <input
                  id={phoneId}
                  type="tel"
                  value={phone}
                  placeholder="Phone number"
                  aria-invalid={phoneError ? true : undefined}
                  onChange={(e) => {
                    setPhone(e.target.value)
                    setPhoneError(null)
                  }}
                />
              </div>
            </FormRow>
            <div className="badm-cus__actions">
              <Button variant="secondary" icon={Send} onClick={sendTest}>
                Send test SMS
              </Button>
            </div>
          </section>
        </div>
        <aside className="badm-cus__aside">
          <TagsNote
            tags={template.tags}
            onInsert={editing ? insert : undefined}
            extra={template.requires ? `Write ${template.requires} where it goes in the message.` : undefined}
          />
          <p className="badm-cus__bubble" aria-label="SMS preview">
            {fillSample(text)}
          </p>
        </aside>
      </div>
      <SaveBar
        open={dirty}
        onSave={() => void save()}
        saveLabel="Save"
        onDiscard={() => {
          setMode(template.mode)
          setCustom(template.custom)
          setTried(false)
        }}
        discardLabel="Cancel"
      />
    </div>
  )
}
