import { useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AlignLeft, ArrowLeft, ChevronDown, LayoutTemplate, PanelRightClose, PanelRightOpen, Plus, RotateCcw, Send, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { Seg } from '../board/Section'

import { Button, CheckRow, IconButton, MenuButton, Modal, Toggle } from '../../kit'
import { CharCount } from '../../CharCount'
import { useBrand } from '../../store'
import { LINE_EMAIL } from '../../lines'
import { MailPreview } from './MailPreview'
import { PREVIEWLESS_W, previewSlide } from './preview-motion'
import {
  AUDIENCE_LABEL,
  HEADLINE_MAX,
  INTRO_MAX,
  OUTCOME_LABEL,
  SUBJECT_MAX,
  WORD_TAGS,
  FACT_WORDS,
  buttonLabel,
  emailSetup,
  fieldsFor,
  forbiddenWords,
  type EmailLook,
  rulesSending,
  sampleFor,
  signInEmails,
  type EmailBlocks,
  type SignInEmail,
} from '../../policy-email'
import type { EmailDelivery, EmailEvent } from '../../data'
import './email.css'
import { shows } from '../../rollout'

/* More options in the head, and no fixed height without the preview (rollout `emailEditorCompact`). */
const EDITOR_COMPACT: boolean = shows('emailEditorCompact')

/* -----------------------------------------------------------------------------
   The email editor: one centred popup, the blocks on the left and the mail preview on the right (owner, 27 Nov 2026:
   "blocks with set slots").

   The look is fixed, so an email cannot come out broken: the admin writes the subject, the headline and one intro line,
   ticks what the details card shows, and says whether it carries its one button. Words in braces fill from the sign-in.

   THE SAVE. From a rule, a standard email that other rules also send asks once, as the footer's two buttons (the
   23 Oct two-button rule): "Use for this rule only" makes a variant for this rule, "Update for all n rules" changes it
   for everyone. Anywhere else it simply saves.
   -------------------------------------------------------------------------- */

/** Show / hide the preview, in the popup's head (preview-motion.ts has its motion). */
export function PreviewToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <Button variant="ghost" size="sm" icon={shown ? PanelRightClose : PanelRightOpen} onClick={onToggle} pressed={shown}>
      {shown ? 'Hide preview' : 'Show preview'}
    </Button>
  )
}

export interface EditorContext {
  ruleId: string
  ruleName: string
  policyName?: string
  event?: EmailEvent
  delivery?: EmailDelivery
}

export interface EditorOpen {
  email: SignInEmail
  context?: EditorContext
}

export function EmailEditor({
  open,
  onClose,
  onSaved,
  inline = false,
}: {
  open: EditorOpen | null
  onClose: () => void
  onSaved?: (e: SignInEmail, forRuleOnly: boolean) => void
  /** Drawn in the rule panel instead of a popup (rollout `emailInPanel`): the caller portals it into the panel. */
  inline?: boolean
}) {
  /* The last thing opened stays drawn while the popup closes; each opening starts a fresh draft. */
  const [shown, setShown] = useState<EditorOpen | null>(open)
  const [opening, setOpening] = useState(0)
  if (open && open !== shown) {
    setShown(open)
    setOpening(opening + 1)
  }
  if (!shown) return null
  return <EditorDialog key={opening} open={shown} visible={!!open} onClose={onClose} onSaved={onSaved} inline={inline} />
}

/* --- The dialog ------------------------------------------------------------

   SIMPLE FIRST (owner, 28 Nov 2026: "think for a 40 year old man who wants to use it, and then a 24 year old … by
   default it will show a simple one with a subject and the text box, and hide all as pro user"). The form opens on two
   fields, Subject and Message; the sign-in's details go in from one Insert menu beside the Message label rather than a
   row of chips. Everything else waits under More options: the look (Designed / Plain text), the headline, the details
   card, the button, and Reset to default. One message serves both looks: plain text writes the headline, the message
   and the details out as lines. */
function EditorDialog({
  open,
  visible,
  onClose,
  onSaved,
  inline,
}: {
  open: EditorOpen
  visible: boolean
  onClose: () => void
  onSaved?: (e: SignInEmail, forRuleOnly: boolean) => void
  inline: boolean
}) {
  const store = useBrand()
  const all = signInEmails.use()
  const setup = emailSetup.use()
  const id = useId()
  const reduce = useReducedMotion()
  const { email, context } = open
  const start: EmailBlocks = { subject: email.subject, headline: email.headline, intro: email.intro, fields: email.fields, button: email.button }
  const [blocks, setBlocks] = useState<EmailBlocks>(start)
  const [tried, setTried] = useState(false)
  /* The panel is narrow: there the preview waits for Show preview and stacks under the form. */
  const [showPreview, setShowPreview] = useState(!inline)
  const [more, setMore] = useState(false)
  const refs = { subject: useRef<HTMLInputElement>(null), intro: useRef<HTMLTextAreaElement>(null) }
  const last = useRef<'subject' | 'intro'>('intro')
  const plain = setup.look === 'plain'

  const edit = (patch: Partial<EmailBlocks>) => setBlocks((b) => ({ ...b, ...patch }))
  const insert = (word: string) => {
    const field = last.current
    const el = refs[field].current
    const value = blocks[field]
    const startAt = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    /* A word never runs into the one before it: "do.{name}" reads as a mistake in the email. */
    const piece = startAt > 0 && !/\s/.test(value[startAt - 1]) ? ` ${word}` : word
    edit({ [field]: value.slice(0, startAt) + piece + value.slice(end) })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(startAt + piece.length, startAt + piece.length)
    })
  }

  const senders = rulesSending(email.id, store.policies, setup, all)
  const others = senders.filter((s) => s.rule.id !== context?.ruleId)
  const askShared = !!context && !!email.standard && others.length > 0
  const total = others.length + 1
  const changed = JSON.stringify(blocks) !== JSON.stringify(start)
  const resettable = email.defaults && JSON.stringify(blocks) !== JSON.stringify(email.defaults)
  const forbidden = forbiddenWords(`${blocks.subject} ${blocks.intro}`, email.audience)
  const problems = {
    subject: !blocks.subject.trim() ? 'Write a subject.' : undefined,
    intro: forbidden.length ? `${forbidden.join(', ')} is for admins only.` : undefined,
    headline: !blocks.headline.trim() ? 'Write a headline.' : undefined,
  }
  const blocked = Object.values(problems).some(Boolean)

  const done = (e: SignInEmail, forRuleOnly: boolean, toast: string) => {
    onSaved?.(e, forRuleOnly)
    store.showToast(toast)
    onClose()
  }
  const save = () => {
    setTried(true)
    if (blocked) {
      if (problems.headline) setMore(true)
      return
    }
    const next = { ...email, ...blocks, text: undefined }
    signInEmails.update(next)
    done(next, false, askShared ? `${email.name} updated on ${total} rules.` : `${email.name} saved.`)
  }
  const forThisRule = () => {
    setTried(true)
    if (blocked || !context) return
    const made = signInEmails.add({ outcome: email.outcome, audience: email.audience, name: `For “${context.ruleName}”`, variantOf: email.id, ...blocks })
    done(made, true, `${made.name} saved for this rule.`)
  }

  const sample = sampleFor(email.outcome, context?.event, { policy: context?.policyName, rule: context?.ruleName })
  const err = (k: keyof typeof problems) => tried && problems[k]
  const preview: SignInEmail = { ...email, ...blocks, text: undefined }

  /* "Send a test to me" sits at the footer's left, apart from the two that save (owner, 27 Nov 2026: "move this to footer"). */
  const sendTest = (
    <span className="pem-foot__left">
      <Button variant="ghost" size="sm" icon={Send} onClick={() => store.showToast(`Test email sent to ${LINE_EMAIL || 'you'}.`)}>
        Send a test to me
      </Button>
    </span>
  )
  /* In the panel, the panel's Save rule is the one orange button; the editor's own save is secondary, as the Who
     picker's is (one orange button per view). */
  const size = inline ? 'sm' : undefined
  const footer = askShared ? (
    <>
      {sendTest}
      <Button variant={inline ? 'ghost' : 'secondary'} size={size} onClick={forThisRule}>
        Use for this rule only
      </Button>
      <Button variant={inline ? 'secondary' : 'brand'} size={size} onClick={save} disabled={!changed}>
        Update for all {total} rules
      </Button>
    </>
  ) : (
    <>
      {sendTest}
      <Button variant={inline ? 'ghost' : 'secondary'} size={size} onClick={onClose}>
        Cancel
      </Button>
      <Button variant={inline ? 'secondary' : 'brand'} size={size} onClick={save} disabled={!changed}>
        Save
      </Button>
    </>
  )

  const words = [...WORD_TAGS, ...FACT_WORDS.filter((w) => email.audience === 'admins' || !w.adminOnly)]

  /* Compact (rollout `emailEditorCompact`; owner, 28 Nov 2026: "because the More option is down, we have to give it a
     lot of empty space … make a better option for this layout"). More options is a toggle in the head beside Show
     preview — both change what the dialog shows — and opens under the message. Without the preview the dialog is as
     tall as its form, so nothing empty waits for a section that is shut. */
  const optionsToggle = EDITOR_COMPACT ? (
    <Button variant="ghost" size="sm" icon={SlidersHorizontal} pressed={more} onClick={() => setMore(!more)}>
      More options
    </Button>
  ) : null
  const toggle = (
    <>
      {optionsToggle}
      <PreviewToggle shown={showPreview} onToggle={() => setShowPreview(!showPreview)} />
    </>
  )
  const body = (
      <div className={`pem-ed ${showPreview ? '' : 'is-solo'}${EDITOR_COMPACT ? ' is-compact' : ''}`}>
        <div className="pem-ed__form">
          <p className="pem-ed__kind">
            {OUTCOME_LABEL[email.outcome]} · to {AUDIENCE_LABEL[email.audience].toLowerCase()}
          </p>

          <div className="pem-ed__field">
            <label className="bb__thenlabel" htmlFor={`${id}-subject`}>
              Subject
            </label>
            <input
              ref={refs.subject}
              id={`${id}-subject`}
              className="bb__input"
              value={blocks.subject}
              maxLength={SUBJECT_MAX}
              aria-invalid={!!err('subject')}
              onFocus={() => (last.current = 'subject')}
              onChange={(e) => edit({ subject: e.target.value })}
            />
            {err('subject') && <p className="bb__denyy__err">{problems.subject}</p>}
          </div>

          <div className="pem-ed__field">
            <div className="pem-ed__labelrow">
              <label className="bb__thenlabel" htmlFor={`${id}-intro`}>
                Message
              </label>
              {/* The sign-in's details, one menu away: name, app, time… (and the admin-only facts on an admin's email). */}
              <MenuButton label="Insert" icon={Plus} variant="ghost" size="sm" items={words.map((w) => ({ id: w.tag, label: w.means, hint: w.tag }))} onSelect={insert} />
            </div>
            <textarea
              ref={refs.intro}
              id={`${id}-intro`}
              className="pem-ed__intro pem-ed__message"
              rows={6}
              value={blocks.intro}
              maxLength={INTRO_MAX}
              aria-invalid={!!problems.intro}
              onFocus={() => (last.current = 'intro')}
              onChange={(e) => edit({ intro: e.target.value })}
            />
            <CharCount value={blocks.intro} max={INTRO_MAX} />
            {problems.intro && <p className="bb__denyy__err">{problems.intro}</p>}
          </div>

          {/* More options: for the admin who wants them, out of the way of the one who does not. */}
          <div className={`pem-more ${more ? 'is-open' : ''}${EDITOR_COMPACT ? ' is-headless' : ''}`}>
            {!EDITOR_COMPACT && (
              <button type="button" className="pem-more__toggle" aria-expanded={more} onClick={() => setMore(!more)}>
                <SlidersHorizontal size={15} aria-hidden />
                More options
                <ChevronDown size={15} aria-hidden className="pem-setup__chev" />
              </button>
            )}
            <AnimatePresence initial={false}>
              {more && (
                <motion.div
                  key="more"
                  className="pem-more__body"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  animate={reduce ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="pem-more__inner">
                    <div className="pem-ed__field">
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
                    <div className="pem-ed__field">
                      <label className="bb__thenlabel" htmlFor={`${id}-headline`}>
                        Headline
                      </label>
                      <input
                        id={`${id}-headline`}
                        className="bb__input"
                        value={blocks.headline}
                        maxLength={HEADLINE_MAX}
                        aria-invalid={!!err('headline')}
                        onChange={(e) => edit({ headline: e.target.value })}
                      />
                      {err('headline') && <p className="bb__denyy__err">{problems.headline}</p>}
                    </div>
                    <div className="pem-ed__field">
                      <span className="bb__thenlabel">Sign-in details</span>
                      <div className="pem-ed__fields">
                        {fieldsFor(email.audience).map((f) => (
                          <CheckRow
                            key={f.id}
                            label={f.label}
                            checked={blocks.fields.includes(f.id)}
                            onChange={(v) => edit({ fields: v ? [...blocks.fields, f.id] : blocks.fields.filter((x) => x !== f.id) })}
                          />
                        ))}
                      </div>
                    </div>
                    {!plain && (
                      <div className="pem-ed__switch">
                        <span>
                          Button <span className="pem-ed__btnname">“{buttonLabel(email.outcome, email.audience)}”</span>
                        </span>
                        <Toggle size="sm" checked={blocks.button} onChange={(v) => edit({ button: v })} label="Button" />
                      </div>
                    )}
                    {resettable && (
                      <div className="pem-ed__actions">
                        <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => setBlocks({ ...email.defaults! })}>
                          Reset to default
                        </Button>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {showPreview && (
            <motion.div key="preview" className="pem-ed__preview" {...previewSlide(reduce)}>
              <MailPreview email={preview} sample={sample} look={setup.look} delivery={context?.delivery ?? (email.audience === 'admins' ? setup.delivery : 'instant')} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
  )

  /* In the rule panel (rollout `emailInPanel`): the whole panel, like the Who picker — Back, the title, the form,
     and the footer. Same draft, same checks, same saves. */
  if (inline)
    return visible ? (
      <section className="bb__whoinline pem-inline" aria-label={email.name}>
        <header className="bb__whoinline__head">
          <IconButton icon={ArrowLeft} size="sm" tone="ghost" label="Back to the rule" onClick={onClose} />
          <b>{email.name}</b>
          <span className="pem-inline__extra">{toggle}</span>
        </header>
        <div className="pem-inline__body">{body}</div>
        <footer className="bb__whoinline__foot">{footer}</footer>
      </section>
    ) : null

  return (
    <Modal open={visible} onClose={onClose} title={email.name} width={showPreview ? 1000 : PREVIEWLESS_W} padded={false} footer={footer} head={toggle}>
      {body}
    </Modal>
  )
}
