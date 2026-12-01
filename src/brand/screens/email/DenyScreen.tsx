import { useId, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { PreviewToggle } from './EmailEditor'
import { PREVIEWLESS_W, previewSlide } from './preview-motion'
import { Lightbulb, LifeBuoy, Monitor, PencilLine, RotateCcw, ShieldX, Smartphone } from 'lucide-react'

import { Badge, Button, Modal, TipDot, Toggle } from '../../kit'
import { ADDON_CLASS, DENY_ADDON_TIP, THEN_ADDONS } from '../board/then-addons'
import { CharCount } from '../../CharCount'
import { useBrand } from '../../store'
import { AppLogo } from '../../logos/AppLogo'
import { DENY_EXTRA_MAX, DENY_MESSAGE_MAX, type Rule } from '../../data'
import { Seg } from '../board/Section'
import {
  DENY_HEADLINE_MAX,
  denyPatchFrom,
  denyScreenDefault,
  denyScreenOf,
  type DenyScreen as Screen,
} from '../../deny-screen'
import './email.css'

/* -----------------------------------------------------------------------------
   The deny screen, drawn and edited (owner, 27 Nov 2026: preview card on the Then, a popup to edit, a tenant default
   with per-rule changes, the next step suggested from the rule's condition, no Ref code).
   -------------------------------------------------------------------------- */

type Draft = { headline: string; message: string; nextStep?: string; contact: string }

/** The sign-in screen as the refused person sees it. */
export function DenyPreview({ screen, phone = false }: { screen: Draft; phone?: boolean }) {
  return (
    <div className={`pds-page ${phone ? 'is-phone' : ''}`}>
      <div className="pds-card">
        <img className="pds-logo" src="/xecurify-logo.png" alt="" />
        <span className="pds-app">
          <AppLogo appId="salesforce" name="Salesforce" size={16} />
          Salesforce
        </span>
        <span className="pds-icon" aria-hidden>
          <ShieldX size={26} />
        </span>
        <h3 className="pds-headline">{screen.headline || 'No headline'}</h3>
        <p className="pds-message">{screen.message}</p>
        {screen.nextStep && (
          <div className="pds-step">
            <Lightbulb size={16} aria-hidden />
            <span>
              <b>What you can do</b>
              {screen.nextStep}
            </span>
          </div>
        )}
        <p className="pds-contact">
          <LifeBuoy size={15} aria-hidden />
          Need help? Contact {screen.contact}
        </p>
        <span className="pds-btn">Back to sign in</span>
        <p className="pds-user">ava.patel@acme.com · Not you?</p>
      </div>
      <p className="pds-foot">Powered by miniOrange</p>
    </div>
  )
}

/** The deny screen, small: for the Then card and the page. */
export function DenyThumb({ screen }: { screen: Draft }) {
  return (
    <span className="pds-thumb" aria-hidden>
      <span className="pds-thumb__icon">
        <ShieldX size={16} />
      </span>
      <span className="pds-thumb__headline">{screen.headline}</span>
      <span className="pds-thumb__message">{screen.message}</span>
      {screen.nextStep && (
        <span className="pds-thumb__step">
          <Lightbulb size={12} />
          {screen.nextStep}
        </span>
      )}
    </span>
  )
}

/* --- The editor ------------------------------------------------------------

   From a rule that follows the default, a change asks once, as the footer's two buttons: "Use for this rule only"
   stores it on the rule, "Update the default" changes it for every rule that follows. A rule already Custom, and the
   default itself, simply save. */
export interface DenyEditorOpen {
  rule?: Rule
  onRule?: (patch: Partial<Rule>) => void
}

export function DenyScreenEditor({ open, onClose }: { open: DenyEditorOpen | null; onClose: () => void }) {
  const [shown, setShown] = useState<DenyEditorOpen | null>(open)
  const [opening, setOpening] = useState(0)
  if (open && open !== shown) {
    setShown(open)
    setOpening(opening + 1)
  }
  if (!shown) return null
  return <EditorDialog key={opening} open={shown} visible={!!open} onClose={onClose} />
}

function EditorDialog({ open, visible, onClose }: { open: DenyEditorOpen; visible: boolean; onClose: () => void }) {
  const store = useBrand()
  const def = denyScreenDefault.use()
  const id = useId()
  const { rule, onRule } = open
  const start: Screen | null = rule ? denyScreenOf(rule, def) : null
  const initial: Draft = start ? { headline: start.headline, message: start.message, nextStep: start.nextStep, contact: start.contact } : { headline: def.headline, message: def.message, contact: def.contact, nextStep: def.nextStep ? 'Connect from the office network and try again.' : undefined }
  const [draft, setDraft] = useState<Draft>(initial)
  const [phone, setPhone] = useState(false)
  const [showPreview, setShowPreview] = useState(true)
  const reduce = useReducedMotion()
  const edit = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }))
  const changed = JSON.stringify(draft) !== JSON.stringify(initial)
  const blocked = !draft.headline.trim() || !draft.message.trim()

  const saveDefault = () => {
    denyScreenDefault.set({ headline: draft.headline, message: draft.message, contact: draft.contact, nextStep: draft.nextStep !== undefined })
    store.showToast('Default deny screen saved.')
    onClose()
  }
  const saveRule = () => {
    if (!rule || !onRule) return
    onRule(denyPatchFrom(draft, rule, def))
    store.showToast('Deny screen saved for this rule.')
    onClose()
  }

  const footer =
    rule && !start?.custom ? (
      <>
        <Button variant="secondary" onClick={saveRule} disabled={!changed || blocked}>
          Use for this rule only
        </Button>
        <Button variant="brand" onClick={saveDefault} disabled={!changed || blocked}>
          Update the default
        </Button>
      </>
    ) : (
      <>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="brand" onClick={rule ? saveRule : saveDefault} disabled={!changed || blocked}>
          Save
        </Button>
      </>
    )

  return (
    <Modal
      open={visible}
      onClose={onClose}
      title={rule ? 'Deny screen' : 'Default deny screen'}
      width={showPreview ? 1000 : PREVIEWLESS_W}
      padded={false}
      footer={footer}
      head={<PreviewToggle shown={showPreview} onToggle={() => setShowPreview(!showPreview)} />}
    >
      <div className={`pem-ed ${showPreview ? '' : 'is-solo'}`}>
        <div className="pem-ed__form">
          <div className="pem-ed__field">
            <label className="bb__thenlabel" htmlFor={`${id}-h`}>
              Headline
            </label>
            <input id={`${id}-h`} className="bb__input" value={draft.headline} maxLength={DENY_HEADLINE_MAX} onChange={(e) => edit({ headline: e.target.value })} />
          </div>
          <div className="pem-ed__field">
            <label className="bb__thenlabel" htmlFor={`${id}-m`}>
              Message
            </label>
            <textarea id={`${id}-m`} className="pem-ed__intro" rows={3} value={draft.message} maxLength={DENY_MESSAGE_MAX} onChange={(e) => edit({ message: e.target.value })} />
            <CharCount value={draft.message} max={DENY_MESSAGE_MAX} />
          </div>
          <div className="pem-ed__field">
            <div className="pem-ed__switch">
              <span>Next step</span>
              <Toggle size="sm" checked={draft.nextStep !== undefined} onChange={(v) => edit({ nextStep: v ? (start?.suggested ?? 'Connect from the office network and try again.') : undefined })} label="Next step" />
            </div>
            {draft.nextStep !== undefined && (
              <>
                <input className="bb__input" aria-label="Next step" value={draft.nextStep} maxLength={DENY_EXTRA_MAX} onChange={(e) => edit({ nextStep: e.target.value })} />
                {start && draft.nextStep !== start.suggested && (
                  <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => edit({ nextStep: start.suggested })}>
                    Use the suggestion for this rule
                  </Button>
                )}
              </>
            )}
          </div>
          <div className="pem-ed__field">
            <label className="bb__thenlabel" htmlFor={`${id}-c`}>
              Contact
            </label>
            <input id={`${id}-c`} className="bb__input" value={draft.contact} maxLength={DENY_EXTRA_MAX} onChange={(e) => edit({ contact: e.target.value })} />
          </div>
        </div>
        <AnimatePresence initial={false}>
          {showPreview && (
            <motion.div key="preview" className="pem-ed__preview" {...previewSlide(reduce)}>
              <div className="pem-pv">
                <div className="pem-pv__bar pem-pv__bar--end">
                  <Seg
                    label="Preview width"
                    value={phone ? 'phone' : 'desktop'}
                    onChange={(v) => setPhone(v === 'phone')}
                    options={[
                      { value: 'desktop', label: 'Desktop', icon: Monitor },
                      { value: 'phone', label: 'Phone', icon: Smartphone },
                    ]}
                  />
                </div>
                <DenyPreview screen={draft} phone={phone} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Modal>
  )
}

/* --- On the Then -----------------------------------------------------------

   The deny screen as a card: its picture, the words, Default or Custom, and a pencil. */
export function DenyScreenCard({ rule, onPatch }: { rule: Rule; onPatch: (p: Partial<Rule>) => void }) {
  const def = denyScreenDefault.use()
  const screen = denyScreenOf(rule, def)
  const [editing, setEditing] = useState<DenyEditorOpen | null>(null)
  const id = useId()

  return (
    <section className={`bb__dpanel${ADDON_CLASS}`} aria-labelledby={`${id}-t`}>
      <header className="bb__dpanel__head">
        <span className="bb__dpanel__ico" aria-hidden="true">
          <ShieldX size={16} />
        </span>
        <span className="bb__dpanel__title" id={`${id}-t`}>
          Deny screen
          {THEN_ADDONS && <TipDot text={DENY_ADDON_TIP} label="About Deny screen" />}
        </span>
        <Badge tone={screen.custom ? 'info' : 'neutral'}>{screen.custom ? 'Custom' : 'Default'}</Badge>
      </header>
      <div className="bb__dpanel__body">
        <button type="button" className="pds-row" onClick={() => setEditing({ rule, onRule: onPatch })} aria-label="Edit the deny screen">
          <DenyThumb screen={screen} />
          {THEN_ADDONS ? (
            <span className="pem-row__go" aria-hidden>
              <PencilLine size={13} />
              Edit
            </span>
          ) : (
            <PencilLine size={15} aria-hidden className="pem-row__edit" />
          )}
        </button>
      </div>
      <DenyScreenEditor open={editing} onClose={() => setEditing(null)} />
    </section>
  )
}
